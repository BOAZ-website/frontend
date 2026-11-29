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
bad=0
total=0

while read -r f || [ -n "$f" ]; do
  [ -z "$f" ] && continue
  total=$((total + 1))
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
    *.css) [ "$ct" = text/css ] || ok=n ;;
  esac
  echo "$ok $f ($code, ${ct:-content-type 없음}, ${cc:-cache-control 없음})"
  [ "$ok" = y ] || bad=$((bad + 1))
done < "$list"

for p in / /curriculum /archive /faq /recruiting; do
  entry=$(curl -sS --max-time 10 "$base$p" | grep -oE '/assets/index-[^"]+\.js' | head -1 || true)
  echo "$p → ${entry:-진입 파일을 찾지 못함}"
done

echo "대상 ${total}개 중 실패 ${bad}개"
[ "$bad" -eq 0 ] && [ "$total" -gt 0 ]
