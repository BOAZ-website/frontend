#!/usr/bin/env bash
# 업로드·무효화 뒤 운영 도메인에서 새로고침 파일이 제대로 나가는지 확인한다 (#234)
# 사용: ./verify-stubs.sh targets-9a81fe6.txt   (200만으로는 판단할 수 없어 MIME·본문·캐시 헤더를 함께 본다)
set -euo pipefail
list="${1:?대상 목록이 필요합니다}"
base=https://www.bigdataboaz.com
bad=0
while read -r f; do
  [ -z "$f" ] && continue
  h=$(curl -s -D - -o /tmp/stub-body "$base/$f")
  ct=$(grep -i '^content-type:' <<< "$h" | tr -d '\r' | cut -d' ' -f2)
  cc=$(grep -i '^cache-control:' <<< "$h" | tr -d '\r' | cut -d' ' -f2-)
  case "$f" in
    *.js) ok=$([ "$ct" = text/javascript ] && grep -q '#234' /tmp/stub-body && echo y || echo n) ;;
    *.css) ok=$([ "$ct" = text/css ] && echo y || echo n) ;;
  esac
  [ "$cc" = no-cache ] || ok=n
  echo "$ok $f ($ct, $cc)"; [ "$ok" = y ] || bad=$((bad + 1))
done < "$list"
for p in / /curriculum /archive /faq /recruiting; do
  printf "%s → %s\n" "$p" "$(curl -s "$base$p" | grep -oE '/assets/index-[^"]+\.js' | head -1)"
done
echo "실패 ${bad}개"; [ "$bad" -eq 0 ]
