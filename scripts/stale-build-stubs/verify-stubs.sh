#!/usr/bin/env bash
# 업로드·무효화 뒤 운영 도메인에서 새로고침 파일이 제대로 나가는지 확인한다 (#234)
# 사용: ./verify-stubs.sh targets-9a81fe6.txt
# 없는 파일에도 CloudFront가 index.html을 200으로 주므로, 상태 코드·MIME·본문·캐시 헤더를 함께 본다
set -uo pipefail
list="${1:?대상 목록이 필요합니다}"
base="${BASE_URL:-https://www.bigdataboaz.com}"
body=$(mktemp)
headers=$(mktemp)
trap 'rm -f "$body" "$headers"' EXIT
[ -r "$list" ] || { echo "대상 목록을 읽을 수 없습니다: $list" >&2; exit 1; }
bad=0
total=0
files=0

while read -r f || [ -n "$f" ]; do
  [ -z "$f" ] && continue
  total=$((total + 1))
  files=$((files + 1))
  : > "$body"
  if ! code=$(curl -sS --max-time 10 -D "$headers" -o "$body" -w '%{http_code}' "$base/$f"); then
    echo "n $f (요청 실패)"; bad=$((bad + 1)); continue
  fi
  ct=$(grep -i '^content-type:' "$headers" | tr -d '\r' | cut -d' ' -f2 || true)
  cc=$(grep -i '^cache-control:' "$headers" | tr -d '\r' | cut -d' ' -f2- || true)
  ok=y
  [ "$code" = 200 ] || ok=n
  [ "$cc" = no-cache ] || ok=n
  case "$f" in
    *.js) { [ "$ct" = text/javascript ] && grep -q '#234' "$body"; } || ok=n ;;
    *.css) { [ "$ct" = text/css ] && [ ! -s "$body" ]; } || ok=n ;; # 새로고침용 CSS는 빈 파일
  esac
  echo "$ok $f ($code, ${ct:-content-type 없음}, ${cc:-cache-control 없음})"
  [ "$ok" = y ] || bad=$((bad + 1))
done < "$list"

# 직접 들어오는 주소의 HTML이 현행 진입 파일을 부르는지 본다. 요청 실패, 진입 파일 없음, 대상 목록의 예전 진입 파일은 실패
for p in / /curriculum /archive /faq /recruiting; do
  total=$((total + 1))
  if ! html=$(curl -sS --max-time 10 --fail "$base$p"); then
    echo "n $p (요청 실패)"; bad=$((bad + 1)); continue
  fi
  entry=$(grep -oE '/assets/index-[^"]+\.js' <<< "$html" | head -1 || true)
  if [ -z "$entry" ]; then
    echo "n $p (진입 파일을 찾지 못함)"; bad=$((bad + 1))
  elif grep -qxF "assets/${entry#/assets/}" "$list"; then
    echo "n $p → $entry (예전 진입 파일)"; bad=$((bad + 1))
  else
    echo "y $p → $entry"
  fi
done

echo "검사 ${total}개(대상 파일 ${files}개, 직접 진입 주소 5개) 중 실패 ${bad}개"
# 진입 주소만 통과하고 대상 파일을 하나도 확인하지 못한 경우는 성공이 아니다
[ "$files" -gt 0 ] || { echo "대상 파일을 하나도 확인하지 못했습니다" >&2; exit 1; }
[ "$bad" -eq 0 ]
