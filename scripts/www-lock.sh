#!/usr/bin/env bash
# 배포·되돌리기가 같은 버킷을 동시에 바꾸지 않도록 S3 객체(_deploys/lock)를 잠금으로 쓴다.
# 사용: BUCKET=... GITHUB_RUN_ID=... scripts/www-lock.sh acquire|release
# 조건부 쓰기(--if-none-match, --if-match)가 필요하므로 이를 지원하는 aws CLI(v2 최신)가 있어야 한다.
# 운영 절차(실패 단계별 조치, 잠금 수동 삭제 등): .github/www-deploy-runbook.md. 동작을 바꾸면 이 문서도 함께 고친다
set -euo pipefail

: "${BUCKET:?BUCKET 필요}" "${GITHUB_RUN_ID:?GITHUB_RUN_ID 필요}"
# 재실행(Re-run)은 run id가 같으므로 시도 번호까지 붙여 실행 시도마다 다른 본문(=다른 ETag)을 쓴다
LOCK_TOKEN="$GITHUB_RUN_ID-${GITHUB_RUN_ATTEMPT:-1}"
KEY="_deploys/lock"
# 대기는 횟수가 아니라 경과 시간으로 센다(AWS 호출 시간까지 포함). 25분이 지나면 새로 시도하지 않고 멈춘다.
# 워크플로의 잠금 step 제한(26분)이 AWS 호출이 늘어지는 경우까지 막는 최종 상한이다
WAIT_SECONDS="${LOCK_WAIT_SECONDS:-1500}"
WAIT="${LOCK_WAIT:-10}"
# 60분. 잠금을 쥔 실행은 잡 제한 시간(배포 58분, 롤백 35분) 안에 반드시 끝나므로, 이보다 오래된 잠금만 죽은 실행으로 보고 넘겨받는다.
# 실행 중인 잠금을 넘겨받지 않는 것이 우선이라, 대기(최대 26분)보다 길다. 죽은 잠금이 덜 오래됐으면 대기 끝에 멈추고, 재실행하거나 수동으로 지운다
STALE="${LOCK_STALE_SECONDS:-3600}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

is_precondition() { grep -Eq 'PreconditionFailed|ConditionalRequestConflict|\(412\)' <<< "$1"; }

# put-object 조건부 쓰기. 성공 0, 조건 실패 10, 그 밖의 오류는 메시지를 찍고 1
put_lock() {
  local out
  # 마감이 있으면 쓰기 직전에 다시 본다. 대기 중 AWS 호출이 늦어져 마감을 넘겼으면 잠금을 쓰지 않는다
  if [ -n "${LOCK_DEADLINE:-}" ] && [ "$(date +%s)" -ge "$LOCK_DEADLINE" ]; then
    echo "::error::업로드 시작 마감이 지나 잠금을 잡지 않고 멈춥니다. 다시 실행하세요"; return 1
  fi
  printf '%s' "$LOCK_TOKEN" > "$TMP/body"
  if out="$(aws s3api put-object --bucket "$BUCKET" --key "$KEY" --body "$TMP/body" "$@" 2>&1)"; then
    return 0
  fi
  if is_precondition "$out"; then return 10; fi
  # 사전검사 대신 실제 오류로 CLI 미지원을 알린다
  if grep -Eqi 'unknown option|ParamValidation' <<< "$out"; then
    echo "::error::aws CLI가 S3 조건부 쓰기(--if-none-match/--if-match)를 지원하지 않습니다. CLI를 올리세요: $out"; return 1
  fi
  echo "::error::잠금 쓰기 실패: $out"; return 1
}

acquire() {
  aws --version
  # LOCK_DEADLINE(epoch 초)이 있으면 그 시각까지만 기다린다. 이미 지났으면 잠금을 잡지 않고 멈춘다 (배포의 업로드 시작 마감)
  if [ -n "${LOCK_DEADLINE:-}" ]; then
    local rem=$((LOCK_DEADLINE - $(date +%s)))
    if [ "$rem" -le 0 ]; then echo "::error::업로드 시작 마감이 지나 잠금을 잡지 않고 멈춥니다. 다시 실행하세요"; exit 1; fi
    [ "$rem" -ge "$WAIT_SECONDS" ] || WAIT_SECONDS=$rem
  fi
  local i=0 rc out etag lm age holder deadline=$((SECONDS + WAIT_SECONDS))
  while [ "$SECONDS" -lt "$deadline" ]; do
    i=$((i + 1))
    rc=0; put_lock --if-none-match '*' || rc=$?
    [ "$rc" -eq 0 ] && { echo "잠금 획득 ($LOCK_TOKEN)"; return 0; }
    [ "$rc" -eq 10 ] || exit 1

    # 잠금이 이미 있다. 너무 오래됐으면 넘겨받는다
    if out="$(aws s3api head-object --bucket "$BUCKET" --key "$KEY" --query '[ETag,LastModified]' --output text 2>&1)"; then
      etag="$(cut -f1 <<< "$out")"; lm="$(cut -f2 <<< "$out")"
      # 재실행(Re-run)이면 같은 run id의 이전 시도가 남긴 잠금이다. 기다리지 않고 바로 넘겨받는다.
      # etag를 먼저 읽고 그 etag로 쓰므로, 그 사이에 잠금이 바뀌었으면 조건 실패로 끝난다
      if aws s3api get-object --bucket "$BUCKET" --key "$KEY" "$TMP/holder" > /dev/null 2>&1; then
        holder="$(cat "$TMP/holder")"
        if [ "${holder%-*}" = "$GITHUB_RUN_ID" ] && [ "$holder" != "$LOCK_TOKEN" ]; then
          rc=0; put_lock --if-match "$etag" || rc=$?
          [ "$rc" -eq 0 ] && { echo "잠금 획득 (같은 run의 이전 잠금 인수)"; return 0; }
          [ "$rc" -eq 10 ] || exit 1
        fi
      fi
      age="$(python3 -c 'import sys,datetime as d;t=d.datetime.fromisoformat(sys.argv[1].replace("Z","+00:00"));print(int((d.datetime.now(d.timezone.utc)-t).total_seconds()))' "$lm")"
      if [ "$age" -gt "$STALE" ]; then
        echo "::warning::잠금이 ${age}초 지나 오래되어 넘겨받습니다"
        rc=0; put_lock --if-match "$etag" || rc=$?
        [ "$rc" -eq 0 ] && { echo "잠금 획득 (오래된 잠금 인수)"; return 0; }
        [ "$rc" -eq 10 ] || exit 1
      fi
    elif ! grep -Eq '404|Not Found|NoSuchKey' <<< "$out"; then
      echo "::error::잠금 확인 실패: $out"; exit 1
    else
      continue   # 그 사이에 풀렸다. 바로 다시 시도
    fi
    echo "다른 실행이 잠금 보유 중 (${i}번째 확인, ${SECONDS}/${WAIT_SECONDS}초), ${WAIT}초 뒤 다시 시도"
    [ $((SECONDS + WAIT)) -lt "$deadline" ] || break; sleep "$WAIT"
  done
  echo "::error::잠금을 얻지 못해 멈춥니다. 보유 중인 실행이 끝난 뒤 재실행하세요. 보유 실행이 이미 끝났는데 잠금이 남았다면 _deploys/lock을 확인하고 지운 뒤 재실행하세요"; exit 1
}

# 내 잠금일 때만 지운다. 읽은 응답의 ETag로 조건부 삭제하므로, 읽은 뒤 다른 실행이 넘겨받았으면 지우지 않는다
release() {
  local out etag
  if ! etag="$(aws s3api get-object --bucket "$BUCKET" --key "$KEY" "$TMP/held" --query ETag --output text 2>&1)"; then
    if grep -Eq '404|NoSuchKey' <<< "$etag"; then echo "잠금 없음"; return 0; fi
    echo "::error::잠금 읽기 실패: $etag"; exit 1
  fi
  if [ "$(cat "$TMP/held")" != "$LOCK_TOKEN" ]; then
    echo "잠금이 내 것이 아니라 그대로 둡니다 (보유: $(cat "$TMP/held"))"; return 0
  fi
  if out="$(aws s3api delete-object --bucket "$BUCKET" --key "$KEY" --if-match "$etag" 2>&1)"; then
    echo "잠금 해제"
  elif is_precondition "$out" || grep -Eq '404|NoSuchKey' <<< "$out"; then
    # 소유권이 바뀌었거나 이미 지워졌다. 다시 시도하면 남의 잠금을 지울 수 있으므로 그대로 둔다
    echo "::warning::읽은 뒤 잠금이 바뀌어 지우지 않습니다: $out"
  else
    echo "::error::잠금 해제 실패: $out"; exit 1
  fi
}

case "${1:-}" in
  acquire) acquire ;;
  release) release ;;
  *) echo "사용: $0 acquire|release" >&2; exit 2 ;;
esac
