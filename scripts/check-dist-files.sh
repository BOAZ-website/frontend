#!/usr/bin/env bash
# 빌드 결과물에 올리면 안 되는 파일(DB 덤프·백업·환경 변수·압축 파일)이 있으면 멈춘다 (#279)
#   deploy-www.yml(업로드 전)과 ci.yml(PR 빌드 뒤)에서 실행. 로컬: scripts/check-dist-files.sh [폴더, 기본 dist]
set -euo pipefail

dir="${1:-dist}"
if [ ! -d "$dir" ]; then
  echo "::error::검사할 폴더 $dir 이(가) 없습니다. 먼저 빌드하세요"
  exit 1
fi

# 확장자는 대소문자를 구분하지 않는다. .env는 .env.production 같은 변형도 막는다
pattern='\.(sql|db|sqlite|sqlite3|dump|bak|zip|tar|gz|tgz|bz2|xz|7z|rar)$|(^|/|\.)env(\.[^/]*)?$'

files="$(cd "$dir" && find . -type f | sed 's|^\./||')"
blocked="$(printf '%s\n' "$files" | grep -iE "$pattern" || true)"

if [ -n "$blocked" ]; then
  while IFS= read -r f; do
    echo "::error file=$dir/$f::배포하면 안 되는 파일입니다: $dir/$f"
  done <<< "$blocked"
  echo "::error::위 파일을 빌드 결과물에서 빼고 다시 빌드하세요(public 폴더나 빌드 설정을 확인)"
  exit 1
fi

echo "빌드 결과물 위험 파일 검사 통과: 파일 $(printf '%s\n' "$files" | grep -c .)개"
