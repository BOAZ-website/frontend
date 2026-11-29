#!/usr/bin/env bash
# 새로고침 파일을 운영 S3에 "없을 때만" 올리고, 올린 경로만 CloudFront 무효화한다 (#234)
# 사용: BUCKET=<운영 www 버킷> DIST_ID=<www CloudFront 배포 ID> ./upload-stubs.sh <stub 폴더>
# 되돌리기: BUCKET=... DIST_ID=... ./upload-stubs.sh --rollback
# 생성 기록(created-keys.txt)은 줄마다 `버킷<TAB>키<TAB>ETag`. 되돌리기는 기록의 버킷이 BUCKET과 같고,
# 지금 ETag가 기록과 같은(= 우리가 올린 그대로인) 키만 --if-match 조건부로 지운다. 운영 파일로 바뀐 키는 건너뛴다
# (조건부 삭제를 못 하면 조건 없이 지우지 않고 그 줄을 남긴 채 실패로 끝낸다). 지운 줄은 무효화가 성공한 뒤에만 기록에서 뺀다
# 올릴 때 --metadata stub-sha256=<로컬 sha256>을 붙인다. PUT 성공 뒤 응답 유실·중단으로 재실행이 412를 받아도
# 메타데이터가 로컬과 같으면 이번 작업이 올린 것으로 보고 기록·무효화한다
# 필요: AWS CLI v2 중 조건부 쓰기(--if-none-match)를 지원하는 버전 (aws --version 으로 확인)
set -euo pipefail
: "${BUCKET:?BUCKET 환경 변수가 필요합니다}" "${DIST_ID:?DIST_ID 환경 변수가 필요합니다}"

# 지금까지 생성한 `버킷<TAB>키<TAB>ETag` 누적 목록(되돌리기용). 실행 위치와 무관하게 스크립트 폴더에 둔다
CREATED="$(cd "$(dirname "$0")" && pwd)/created-keys.txt"
# 업로드·롤백이 겹치면 기록을 서로 덮어쓰므로 한 번에 하나만 실행한다(mkdir은 원자적)
LOCK="$CREATED.lock"
mkdir "$LOCK" 2>/dev/null || { echo "다른 업로드·롤백이 실행 중입니다. 끝난 뒤 다시 실행하세요 (멈춘 실행이 남긴 것이면 $LOCK 폴더를 지움)" >&2; exit 1; }
trap 'rmdir "$LOCK" 2>/dev/null || true' EXIT
touch "$CREATED"

invalidate() { # $1 = 키 목록 파일
  [ -s "$1" ] || { echo "무효화할 경로 없음"; return 0; }
  # shellcheck disable=SC2046
  id=$(aws cloudfront create-invalidation --distribution-id "$DIST_ID" \
    --paths $(sed 's|^|/|' "$1") --query Invalidation.Id --output text) || {
    echo "무효화 실패: 파일은 올라갔지만 엣지에 HTML 응답이 남아 있을 수 있습니다. $1 의 경로를 콘솔에서 직접 무효화하세요" >&2
    return 1
  }
  echo "무효화 요청: $id (배포 역할에 GetInvalidation 권한이 없으면 콘솔에서 Completed 확인)"
}

TAB=$'\t'
if [ "${1:-}" = "--rollback" ]; then
  fail=0
  # 임시 파일은 기록과 같은 폴더에 둔다(mv가 원자적이도록)
  KEEP=$(mktemp "$CREATED.XXXXXX"); NEW=$(mktemp "$CREATED.XXXXXX"); PEND=$(mktemp); KEYS=$(mktemp)
  while IFS= read -r line || [ -n "$line" ]; do
    [ -z "$line" ] && continue
    IFS=$TAB read -r b k etag <<< "$line"
    if [ -z "${k:-}" ] || [ -z "${etag:-}" ]; then
      echo "예전 형식(키만 있는 줄)이라 되돌리지 않음, 직접 확인 필요: $line" >&2
      echo "$line" >> "$KEEP"; fail=$((fail + 1)); continue
    fi
    if [ "$b" != "$BUCKET" ]; then
      echo "기록의 버킷($b)이 BUCKET($BUCKET)과 달라 거부: $k" >&2
      echo "$line" >> "$KEEP"; fail=$((fail + 1)); continue
    fi
    if ! cur=$(aws s3api head-object --bucket "$BUCKET" --key "$k" --query ETag --output text 2>&1); then
      if grep -qE "404|Not Found|NoSuchKey" <<< "$cur"; then
        # 이전 롤백이 지웠지만 무효화는 끝내지 못했을 수 있다. 다시 무효화 대상에 넣는다
        echo "이미 지워져 있음, 다시 무효화 대상에 넣음: $k"
        echo "$line" >> "$PEND"; echo "$k" >> "$KEYS"
      else
        echo "확인 실패: $k" >&2; echo "$cur" >&2
        echo "$line" >> "$KEEP"; fail=$((fail + 1))
      fi
      continue
    fi
    if [ "$cur" != "$etag" ]; then
      echo "운영 파일로 바뀌어 건너뜀: $k"
      continue
    fi
    # 조건부 삭제(--if-match)만 쓴다. 지원하지 않으면 조건 없이 지우지 않고 그 줄을 남긴다
    if out=$(aws s3api delete-object --bucket "$BUCKET" --key "$k" --if-match "$etag" 2>&1); then
      echo "삭제: $k"; echo "$line" >> "$PEND"; echo "$k" >> "$KEYS"
    elif grep -q "PreconditionFailed" <<< "$out"; then
      echo "운영 파일로 바뀌어 건너뜀: $k"
    else
      echo "삭제 실패(조건부 삭제를 못 했을 수 있음, AWS CLI·버킷의 --if-match 지원 확인): $k" >&2; echo "$out" >&2
      echo "$line" >> "$KEEP"; fail=$((fail + 1))
    fi
  done < "$CREATED"
  # 지운 줄은 무효화가 성공할 때까지 기록에 둔다(중단·실패 뒤 재실행하면 404 분기로 다시 무효화한다)
  cat "$KEEP" "$PEND" > "$NEW"; mv "$NEW" "$CREATED"
  if invalidate "$KEYS"; then
    mv "$KEEP" "$CREATED"
  else
    echo "무효화하지 못한 경로(기록에 남김, 재실행하면 다시 시도):" >&2; sed 's|^|/|' "$KEYS" >&2
    fail=$((fail + 1))
  fi
  rm -f "$KEEP" "$NEW" "$PEND" "$KEYS"
  [ "$fail" -eq 0 ] || { echo "실패·거부 ${fail}건. 해당 줄은 $CREATED 에 남겼습니다" >&2; exit 1; }
  exit 0
fi

sha256() { # $1 = 파일. 소문자 hex 출력
  if command -v sha256sum > /dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi
}
record() { # $1 = 키, $2 = 확인된 현재 ETag. 이 버킷·키의 줄을 교체(없으면 추가). 임시 파일 + mv로 원자적 갱신
  t=$(mktemp "$CREATED.XXXXXX")
  awk -F'\t' -v b="$BUCKET" -v k="$1" '!($1==b && $2==k)' "$CREATED" > "$t"
  printf '%s\t%s\t%s\n' "$BUCKET" "$1" "$2" >> "$t"
  mv "$t" "$CREATED"
}

dir="${1:?stub 폴더가 필요합니다}"
[ -d "$dir/assets" ] || { echo "폴더에 assets/ 가 없습니다: $dir" >&2; exit 1; }
files=$(cd "$dir" && find assets -type f | sort)
[ -n "$files" ] || { echo "올릴 파일이 없습니다: $dir/assets" >&2; exit 1; }

# 이번 실행에서 생성한 키. 중간에 멈춰도 그때까지 올린 경로는 무효화한다
RUN_CREATED=$(mktemp)
ERR=$(mktemp)
aborted=0
on_abort() { # 명령 실패(ERR)와 Ctrl+C·종료 신호(INT·TERM) 모두에서 한 번만 실행
  [ "$aborted" -eq 1 ] && return
  aborted=1
  trap - ERR INT TERM
  echo "중단됨: 이번 실행에서 올린 경로를 무효화합니다" >&2
  invalidate "$RUN_CREATED" || true
}
trap on_abort ERR
trap 'on_abort; exit 130' INT
trap 'on_abort; exit 143' TERM

count=0
while read -r f; do
  case "$f" in
    assets/*.js) ct=text/javascript ;;
    assets/*.css) ct=text/css ;;
    *) echo "예상 밖 파일: $f" >&2; false ;;
  esac
  count=$((count + 1))
  sha=$(sha256 "$dir/$f")
  # 같은 키가 이미 있으면 S3가 412로 거절해 운영 파일을 덮어쓰지 않는다
  # ETag는 stdout만 받는다(stderr는 실패 판별용으로 따로)
  if etag=$(aws s3api put-object --bucket "$BUCKET" --key "$f" --body "$dir/$f" \
      --content-type "$ct" --cache-control "no-cache" --if-none-match '*' \
      --metadata "stub-sha256=$sha" --query ETag --output text 2> "$ERR"); then
    echo "$f" >> "$RUN_CREATED"
    record "$f" "$etag"
    echo "생성: $f"
  elif out=$(cat "$ERR"); grep -q "PreconditionFailed" <<< "$out"; then
    # PUT 성공 뒤 응답 유실·중단일 수 있다. 메타데이터가 로컬과 같으면 이번 작업이 올린 것으로 본다
    head=$(aws s3api head-object --bucket "$BUCKET" --key "$f" \
      --query '[ETag,Metadata."stub-sha256"]' --output text)
    IFS=$TAB read -r cur_etag cur_sha <<< "$head"
    if [ "${cur_sha:-}" = "$sha" ]; then
      echo "$f" >> "$RUN_CREATED"
      record "$f" "$cur_etag"
      echo "이미 있음(이전 실행이 올림), 기록·무효화: $f"
    else
      echo "이미 있음, 건드리지 않음: $f"
    fi
  else
    echo "실패, 중단: $f" >&2; echo "$out" >&2; false
  fi
done <<< "$files"

echo "대상 ${count}개 중 이번에 무효화할 경로 $(wc -l < "$RUN_CREATED" | tr -d ' ')개 (누적 목록: $CREATED)"
# 무효화가 끝날 때까지 중단 처리를 유지한다. 그 사이 실패·신호가 오면 중단 처리가 다시 무효화한다(같은 경로라 중복돼도 무해)
invalidate "$RUN_CREATED"
aborted=1
trap - ERR INT TERM
rm -f "$RUN_CREATED" "$ERR"
