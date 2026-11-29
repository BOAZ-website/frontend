#!/usr/bin/env bash
# 새로고침 파일을 운영 S3에 "없을 때만" 올리고, 올린 경로만 CloudFront 무효화한다 (#234)
# 사용: BUCKET=<운영 www 버킷> DIST_ID=<www CloudFront 배포 ID> ./upload-stubs.sh <stub 폴더>
# 되돌리기: BUCKET=... DIST_ID=... ./upload-stubs.sh --rollback
# 필요: AWS CLI v2 중 조건부 쓰기(--if-none-match)를 지원하는 버전 (aws --version 으로 확인)
set -euo pipefail
: "${BUCKET:?BUCKET 환경 변수가 필요합니다}" "${DIST_ID:?DIST_ID 환경 변수가 필요합니다}"

# 지금까지 생성한 키 누적 목록(되돌리기용). 실행 위치와 무관하게 스크립트 폴더에 둔다
CREATED="$(cd "$(dirname "$0")" && pwd)/created-keys.txt"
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

if [ "${1:-}" = "--rollback" ]; then
  fail=0
  while read -r k || [ -n "$k" ]; do
    [ -z "$k" ] && continue
    if aws s3api delete-object --bucket "$BUCKET" --key "$k" > /dev/null; then
      echo "삭제: $k"
    else
      echo "삭제 실패: $k" >&2
      fail=$((fail + 1))
    fi
  done < "$CREATED"
  invalidate "$CREATED" || fail=$((fail + 1))
  [ "$fail" -eq 0 ] || { echo "실패 ${fail}건. $CREATED 를 지우지 않았습니다" >&2; exit 1; }
  rm "$CREATED"
  exit 0
fi

dir="${1:?stub 폴더가 필요합니다}"
[ -d "$dir/assets" ] || { echo "폴더에 assets/ 가 없습니다: $dir" >&2; exit 1; }
files=$(cd "$dir" && find assets -type f | sort)
[ -n "$files" ] || { echo "올릴 파일이 없습니다: $dir/assets" >&2; exit 1; }

# 이번 실행에서 생성한 키. 중간에 멈춰도 그때까지 올린 경로는 무효화한다
RUN_CREATED=$(mktemp)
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
  # 같은 키가 이미 있으면 S3가 412로 거절해 운영 파일을 덮어쓰지 않는다
  if out=$(aws s3api put-object --bucket "$BUCKET" --key "$f" --body "$dir/$f" \
      --content-type "$ct" --cache-control "no-cache" --if-none-match '*' 2>&1); then
    echo "$f" >> "$RUN_CREATED"
    grep -qxF "$f" "$CREATED" || echo "$f" >> "$CREATED"
    echo "생성: $f"
  elif grep -q "PreconditionFailed" <<< "$out"; then
    if grep -qxF "$f" "$CREATED"; then
      # 이전 실행이 올렸지만 무효화되지 않았을 수 있다(터미널 종료, kill -9 등). 다시 무효화 대상에 넣는다
      echo "$f" >> "$RUN_CREATED"
      echo "이미 있음(이전 실행이 올림), 다시 무효화: $f"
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
rm -f "$RUN_CREATED"
