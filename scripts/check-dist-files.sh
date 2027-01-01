#!/usr/bin/env bash
# 공개 버킷에 올릴 파일이 정적 사이트 파일 형식인지 검사하고, 아니면 멈춘다 (#279)
#   DB 덤프·백업·환경 변수·압축 파일 등이 섞여 올라가는 것을 막는다. 막을 확장자를 나열하지 않고 허용할 형식만 둔다
#   - 폴더 검사: scripts/check-dist-files.sh [폴더, 기본 dist]   (deploy-www.yml 업로드 전, ci.yml 빌드 뒤)
#   - 키 목록 검사: ... | scripts/check-dist-files.sh --keys     (rollback-www.yml, 되돌릴 배포본의 S3 키를 한 줄에 하나씩)
#   새 형식(예: 글꼴 woff2는 이미 허용)이 필요하면 ALLOWED에 더한다
set -euo pipefail

# xml은 데이터 덤프일 수 있어 맨 위의 sitemap.xml만 허용한다 (#374)
ALLOWED='(^sitemap\.xml|\.(html|js|css|svg|webp|png|jpe?g|gif|ico|txt|woff2?))$'

blocked=()
count=0
check() {
  count=$((count + 1))
  # 줄바꿈이 든 이름은 로그에서 다른 이름처럼 보일 수 있어 형식과 상관없이 막는다
  if [[ "$1" == *$'\n'* ]] || ! grep -qiE "$ALLOWED" <<< "$1"; then
    blocked+=("$1")
  fi
}

if [ "${1:-}" = "--keys" ]; then
  while IFS= read -r key || [ -n "$key" ]; do
    [ -n "$key" ] && check "$key"
  done
  where="키 목록"
else
  dir="${1:-dist}"
  [ -d "$dir" ] || { echo "::error::검사할 폴더 $dir 이(가) 없습니다. 먼저 빌드하세요"; exit 1; }
  # 업로드(aws s3 cp/sync)는 심볼릭 링크를 따라가 폴더 밖 파일까지 올릴 수 있으므로 링크가 있으면 멈춘다
  links="$(find "$dir" -type l)" || { echo "::error::$dir 폴더를 읽지 못했습니다"; exit 1; }
  if [ -n "$links" ]; then
    printf '::error::심볼릭 링크는 올릴 수 없습니다: %s\n' "$links"
    exit 1
  fi
  list="$(mktemp)"
  find "$dir" -type f -print0 > "$list" || { echo "::error::$dir 폴더를 읽지 못했습니다"; exit 1; }
  while IFS= read -r -d '' f; do
    check "${f#"$dir"/}"
  done < "$list"
  rm -f "$list"
  where="$dir"
fi

if [ "${#blocked[@]}" -gt 0 ]; then
  for f in "${blocked[@]}"; do
    printf '::error::올릴 수 없는 파일입니다(%s): %q\n' "$where" "$f"
  done
  echo "::error::위 파일을 빼고 다시 실행하세요. 정적 사이트 파일이 맞다면 scripts/check-dist-files.sh의 ALLOWED에 형식을 더합니다"
  exit 1
fi

if [ "$count" -eq 0 ]; then
  echo "::error::검사할 파일이 없습니다($where)"
  exit 1
fi
echo "공개 파일 형식 검사 통과($where): 파일 ${count}개"
