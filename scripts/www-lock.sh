#!/usr/bin/env bash
# 배포·되돌리기가 같은 버킷을 동시에 바꾸지 않도록 S3 객체(_deploys/lock)를 잠금으로 쓴다.
# 사용: BUCKET=... GITHUB_RUN_ID=... scripts/www-lock.sh acquire|release
# 조건부 쓰기(--if-none-match, --if-match)가 필요하므로 이를 지원하는 aws CLI(v2 최신)가 있어야 한다.
set -euo pipefail

: "${BUCKET:?BUCKET 필요}" "${GITHUB_RUN_ID:?GITHUB_RUN_ID 필요}"
# 재실행(Re-run)은 run id가 같으므로 시도 번호까지 붙여 실행 시도마다 다른 본문(=다른 ETag)을 쓴다
LOCK_TOKEN="$GITHUB_RUN_ID-${GITHUB_RUN_ATTEMPT:-1}"
KEY="_deploys/lock"
TRIES="${LOCK_TRIES:-156}"       # 156회 x 10초 = 26분 대기 (죽은 실행의 잠금이 STALE로 풀릴 때까지 기다려도 잡 제한 35분 안에 끝난다)
WAIT="${LOCK_WAIT:-10}"
STALE="${LOCK_STALE_SECONDS:-1500}"   # 25분. 정상 실행은 이보다 오래 걸리지 않는다. 이보다 오래된 잠금은 죽은 실행으로 보고 넘겨받는다
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

is_precondition() { grep -Eq 'PreconditionFailed|ConditionalRequestConflict|\(412\)' <<< "$1"; }

# put-object 조건부 쓰기. 성공 0, 조건 실패 10, 그 밖의 오류는 메시지를 찍고 1
put_lock() {
  local out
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
  local i rc out etag lm age holder
  for i in $(seq 1 "$TRIES"); do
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
    echo "다른 실행이 잠금 보유 중 ($i/$TRIES), ${WAIT}초 뒤 다시 시도"; sleep "$WAIT"
  done
  echo "::error::잠금을 얻지 못해 멈춥니다"; exit 1
}

# 내 잠금일 때만 지운다. ponytail: 읽기와 삭제 사이는 원자적이지 않다. 30분 이상 걸린 실행이 아니면 문제없다
release() {
  local out
  if ! out="$(aws s3api get-object --bucket "$BUCKET" --key "$KEY" "$TMP/held" 2>&1)"; then
    if grep -Eq '404|NoSuchKey' <<< "$out"; then echo "잠금 없음"; return 0; fi
    echo "::error::잠금 읽기 실패: $out"; exit 1
  fi
  if [ "$(cat "$TMP/held")" = "$LOCK_TOKEN" ]; then
    aws s3api delete-object --bucket "$BUCKET" --key "$KEY" > /dev/null
    echo "잠금 해제"
  else
    echo "잠금이 내 것이 아니라 그대로 둡니다 (보유: $(cat "$TMP/held"))"
  fi
}

case "${1:-}" in
  acquire) acquire ;;
  release) release ;;
  *) echo "사용: $0 acquire|release" >&2; exit 2 ;;
esac
