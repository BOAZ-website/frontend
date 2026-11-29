#!/usr/bin/env bash
# 업로드·무효화 뒤 운영 도메인에서 새로고침 파일이 제대로 나가는지 확인한다 (#234)
# 사용: ./verify-stubs.sh <대상 목록> <stub 폴더>   예: ./verify-stubs.sh targets-9a81fe6.txt ./stub
# 없는 파일에도 CloudFront가 index.html을 200으로 주므로, 상태 코드·MIME·캐시 헤더와 함께
# 응답 본문을 로컬 <stub 폴더>/<경로> 와 대조한다 (JS·CSS 모두)
set -uo pipefail
list="${1:?사용: ./verify-stubs.sh <대상 목록> <stub 폴더>}"
stubdir="${2:?사용: ./verify-stubs.sh <대상 목록> <stub 폴더>}"
base="${BASE_URL:-https://www.bigdataboaz.com}"
[ -d "$stubdir" ] || { echo "stub 폴더가 없습니다: $stubdir" >&2; exit 1; }
[ -s "$list" ] || { echo "대상 목록이 없거나 비어 있습니다: $list" >&2; exit 1; }
body=$(mktemp)
headers=$(mktemp)
trap 'rm -f "$body" "$headers"' EXIT

# 목록을 한 번 읽어 둔다(CRLF·빈 줄 무시). 진입 주소 검사의 "예전 진입 파일" 비교에도 쓴다
targets=()
while read -r f || [ -n "$f" ]; do
  f="${f%$'\r'}"
  [ -n "$f" ] && targets+=("$f")
done < "$list"
[ "${#targets[@]}" -gt 0 ] || { echo "대상 목록에 파일이 없습니다: $list" >&2; exit 1; }

fetch() { # $1 = URL. 상태 코드를 출력하고, 본문은 $body, 헤더는 $headers 에 받는다
  : > "$body"
  curl -sS --max-time 10 -D "$headers" -o "$body" -w '%{http_code}' "$1"
}
header() { grep -i "^$1:" "$headers" | tr -d '\r' | cut -d' ' -f2- || true; }

file_bad=0
for f in "${targets[@]}"; do
  if ! code=$(fetch "$base/$f"); then
    echo "n $f (요청 실패)"; file_bad=$((file_bad + 1)); continue
  fi
  ct=$(header content-type); cc=$(header cache-control)
  ok=y
  [ "$code" = 200 ] || ok=n
  [ "$cc" = no-cache ] || ok=n
  case "$f" in
    *.js) [ "$ct" = text/javascript ] || ok=n ;;
    *.css) [ "$ct" = text/css ] || ok=n ;;
  esac
  # 본문이 로컬 새로고침 파일과 바이트 단위로 같은지(로컬 파일이 없거나 읽을 수 없어도 실패)(index.html 응답이면 다름)
  cmp -s "$body" "$stubdir/$f" || ok=n
  echo "$ok $f ($code, ${ct:-content-type 없음}, ${cc:-cache-control 없음})"
  [ "$ok" = y ] || file_bad=$((file_bad + 1))
done

# 직접 들어오는 주소의 HTML이 현행 진입 파일을 부르고, 그 파일이 실제 JS로 오는지 본다
entry_bad=0
root_entry=""
paths=(/ /curriculum /archive /faq /recruiting /apply /privacy)
for p in "${paths[@]}"; do
  if ! html=$(curl -sS --max-time 10 --fail "$base$p"); then
    echo "n $p (요청 실패)"; entry_bad=$((entry_bad + 1)); continue
  fi
  entry=$(grep -oE '/assets/index-[^"]+\.js' <<< "$html" | head -1 || true)
  if [ -z "$entry" ]; then
    echo "n $p (진입 파일을 찾지 못함)"; entry_bad=$((entry_bad + 1)); continue
  fi
  # "/"의 진입 파일을 기준으로 모든 경로가 같은 파일을 불러야 한다
  if [ "$p" = / ]; then root_entry=$entry
  elif [ "$entry" != "$root_entry" ]; then
    echo "n $p → $entry (/ 의 진입 파일 ${root_entry:-없음} 과 다름)"; entry_bad=$((entry_bad + 1)); continue
  fi
  for t in "${targets[@]}"; do
    if [ "/$t" = "$entry" ]; then
      echo "n $p → $entry (예전 진입 파일)"; entry_bad=$((entry_bad + 1)); continue 2
    fi
  done
  code=$(fetch "$base$entry" || echo "요청 실패")
  ct=$(header content-type)
  if [ "$code" = 200 ] && [ "$ct" = text/javascript ] && ! grep -q '#234' "$body"; then
    echo "y $p → $entry"
  else
    echo "n $p → $entry ($code, ${ct:-content-type 없음}, 현행 진입 파일이 정상으로 오지 않음)"
    entry_bad=$((entry_bad + 1))
  fi
done

echo "대상 파일 ${#targets[@]}개 중 실패 ${file_bad}개, 직접 진입 주소 ${#paths[@]}개 중 실패 ${entry_bad}개"
[ "$file_bad" -eq 0 ] && [ "$entry_bad" -eq 0 ]
