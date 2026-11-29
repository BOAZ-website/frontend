#!/usr/bin/env bash
# 새로고침 파일을 운영 S3에 "없을 때만" 올리고, 올린 경로만 CloudFront 무효화한다 (#234)
# 사용: BUCKET=<운영 www 버킷> DIST_ID=<www CloudFront 배포 ID> ./upload-stubs.sh <stub 폴더>
# 되돌리기: BUCKET=... DIST_ID=... ./upload-stubs.sh --rollback created-keys.txt
# 필요: AWS CLI v2 중 조건부 쓰기(--if-none-match)를 지원하는 버전 (aws --version 으로 확인)
set -euo pipefail
: "${BUCKET:?BUCKET 환경 변수가 필요합니다}" "${DIST_ID:?DIST_ID 환경 변수가 필요합니다}"

invalidate() { # $1 = 키 목록 파일
  [ -s "$1" ] || { echo "무효화할 경로 없음"; return; }
  # shellcheck disable=SC2046
  id=$(aws cloudfront create-invalidation --distribution-id "$DIST_ID" \
    --paths $(sed 's|^|/|' "$1") --query Invalidation.Id --output text) || {
    echo "무효화 실패: 파일은 올라갔지만 엣지에 HTML 응답이 남아 있을 수 있습니다. $1 의 경로를 콘솔에서 직접 무효화하세요" >&2
    exit 1
  }
  echo "무효화 요청: $id (배포 역할에 GetInvalidation 권한이 없으면 콘솔에서 Completed 확인)"
}

if [ "${1:-}" = "--rollback" ]; then
  keys="${2:?되돌릴 키 목록(created-keys.txt)이 필요합니다}"
  while read -r k; do [ -n "$k" ] && aws s3api delete-object --bucket "$BUCKET" --key "$k" && echo "삭제: $k"; done < "$keys"
  invalidate "$keys"
  exit 0
fi

dir="${1:?stub 폴더가 필요합니다}"
created=created-keys.txt
: > "$created"
count=0
while read -r f; do
  case "$f" in
    assets/*.js) ct=text/javascript ;;
    assets/*.css) ct=text/css ;;
    *) echo "예상 밖 파일: $f" >&2; exit 1 ;;
  esac
  count=$((count + 1))
  # 같은 키가 이미 있으면 S3가 412로 거절해 운영 파일을 덮어쓰지 않는다
  if out=$(aws s3api put-object --bucket "$BUCKET" --key "$f" --body "$dir/$f" \
      --content-type "$ct" --cache-control "no-cache" --if-none-match '*' 2>&1); then
    echo "$f" >> "$created"; echo "생성: $f"
  elif grep -q "PreconditionFailed" <<< "$out"; then
    echo "이미 있음, 건드리지 않음: $f"
  else
    echo "실패, 중단: $f" >&2; echo "$out" >&2; exit 1
  fi
done < <(cd "$dir" && find assets -type f | sort)

echo "대상 ${count}개 중 생성 $(wc -l < "$created" | tr -d ' ')개 (목록: $created, 되돌릴 때 사용)"
invalidate "$created"
