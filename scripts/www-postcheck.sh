#!/usr/bin/env bash
# www 배포 뒤 실제 사이트 응답 점검 (deploy-www.yml에서 실행, 로컬에서도 실행 가능)
#   DEPLOY_ID가 있으면 사이트 index.html의 boaz-deploy 값이 그 배포로 바뀔 때까지 최대 5분 기다린다
#   (CloudFront 무효화 완료를 기다리는 권한 없이 확인하기 위함)
# 점검: index.html no-cache, index.html이 참조하는 /assets/ 파일의 200과 MIME, 없는 /assets/ 파일 응답,
#   SPA 딥링크(/가 아닌 라우트)가 / 와 같은 index.html로 응답하는지
#   DEPLOY_ID가 있으면(워크플로에서 방금 올린 dist가 있으면) dist/assets의 지연 로딩 chunk까지 본다
# 하나라도 틀리면 실패로 끝난다. 배포는 이미 끝난 상태이므로 되돌릴지는 사람이 판단한다(Rollback WWW)
set -uo pipefail
base="${SITE_URL:-https://www.bigdataboaz.com}"
base="${base%/}"
fail=0
bad() { echo "::error::$*"; fail=1; }
work="$(mktemp -d)" || exit 1
trap 'rm -rf "$work"' EXIT

# 시간 예산: 워크플로 step 제한(8분) 안에서 실패 로그까지 남기고 끝나도록 단계마다 마감 시각(스크립트 시작 뒤 초)을 둔다.
#   / 대기 최대 5분 → 참조 파일·없는 파일 점검은 420초까지 → 딥링크 재확인은 450초까지
asset_end=420
deep_end=450

# 상태 코드와 Content-Type을 "200 text/html" 형태로 출력한다.
# curl이 실패하면(본문 도중 연결 끊김 포함) 이미 받은 헤더 값을 버리고 "000 -"만 출력한다. 마지막 curl 오류는 $work/err.txt에 남는다
probe() {
  # 연결 실패·408·429·5xx는 1초 뒤 최대 두 번 다시 요청한다(curl --retry 대신 직접 해 Retry-After 대기가 마감을 넘기지 않게).
  # 요청마다 asset_end까지 남은 시간을 다시 계산해 요청 시간을 줄이고, 마감이 지나면 요청하지 않고 실패로 돌려준다
  local out try left
  for try in 1 2 3; do
    left=$((asset_end - SECONDS))
    if [ "$left" -lt 3 ]; then echo "점검 시간(${asset_end}초)을 넘겨 요청하지 않음" > "$work/err.txt"; out="000 -"; break; fi
    out="$(curl -sS --max-time $((left < 15 ? left : 15)) -o /dev/null -w '%{http_code} %{content_type}' "$1" 2>"$work/err.txt")" || out="000 -"
    case "${out%% *}" in 000|408|429|5??) [ "$try" -lt 3 ] && sleep 1 ;; *) break ;; esac
  done
  echo "$out"
}
# 마지막 curl 오류(DNS·TLS·시간 초과 등)를 실패 메시지에 붙이기 위해 출력한다
curl_err() { [ -s "$work/err.txt" ] && echo " ($(tr '\n' ' ' < "$work/err.txt"))"; }

# 아래 헤더·본문 검사는 마지막 시도의 응답 하나로 한다 (200이 아닌 응답의 본문·헤더로 통과하지 않게)
# 횟수가 아니라 경과 시간으로 5분을 센다. 요청마다 남은 시간을 넘지 않게 --max-time을 줄여 5분을 넘기지 않는다
deadline=$((SECONDS + 300))
while :; do
  left=$((deadline - SECONDS))
  if [ "$left" -le 0 ]; then bad "5분이 지나도 사이트 index.html이 200으로 ${DEPLOY_ID:-새} 배포를 보여 주지 않음 (마지막 응답 ${status:-없음})$(curl_err)"
    # 새 배포를 못 받았으면 아래 검사는 옛 배포나 오류 응답을 보게 되므로 하지 않는다
    echo "점검 실패. 사이트를 확인하고 필요하면 Rollback WWW를 실행하세요"; exit 1
  fi
  : > "$work/h.txt"; : > "$work/index.html"
  status="$(curl -sS --max-time $((left < 15 ? left : 15)) -D "$work/h.txt" -o "$work/index.html" -w '%{http_code}' "$base/" 2>"$work/err.txt")" || status=000
  if [ "$status" = 200 ] && { [ -z "${DEPLOY_ID:-}" ] || grep -qF "name=\"boaz-deploy\" content=\"$DEPLOY_ID\"" "$work/index.html"; }; then break; fi
  left=$((deadline - SECONDS))
  [ "$left" -le 0 ] || sleep $((left < 15 ? left : 15))
done
echo "사이트 응답 $status, 배포 ID: $(grep -o 'name="boaz-deploy" content="[^"]*"' "$work/index.html" | cut -d'"' -f4)"

grep -qi '^content-type: *text/html' "$work/h.txt" || bad "index.html Content-Type이 text/html이 아님: $(grep -i '^content-type' "$work/h.txt")"
# Cache-Control 값을 쉼표로 나눠 지시자 이름이 정확히 no-cache인 것이 있는지 본다 (앞뒤 공백·탭은 지움. x-no-cache 같은 값은 인정하지 않음)
grep -i '^cache-control:' "$work/h.txt" | cut -d: -f2- | tr ',' '\n' | tr -d '\r' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//' | grep -qix 'no-cache' \
  || bad "index.html Cache-Control에 no-cache가 없음: $(grep -i '^cache-control' "$work/h.txt")"

# script src·link href 중 /assets/로 시작하는 참조 (태그가 여러 줄일 수 있어 줄바꿈을 없앤 뒤 뽑는다)
# 페이지는 lazy import로 불러오므로 index.html에는 진입점만 있다. 워크플로에서는 방금 올린 dist/assets 목록을 더한다
#   (로컬의 dist는 운영본과 다를 수 있어 DEPLOY_ID가 있을 때만)
{ tr '\n' ' ' < "$work/index.html" | grep -oE '(src|href)="/assets/[^"]+"' | cut -d'"' -f2
  if [ -n "${DEPLOY_ID:-}" ] && [ -d dist/assets ]; then (cd dist && find assets -maxdepth 1 -type f | sed 's|^|/|'); fi
} | sort -u > "$work/refs.txt"
grep -qE '\.js$' "$work/refs.txt" || bad "index.html에서 /assets/ JS 참조를 찾지 못함"
while read -r path; do
  read -r code type < <(probe "$base$path")
  label=''
  case "$path" in
    *.js) want='javascript' ;;
    *.css) want='text/css' ;;
    *.webp) want='image/webp' ;;
    *) want='.'; label='Content-Type 있음' ;;   # 확장자를 모르면 Content-Type이 비어 있지 않은지만 본다
  esac
  if [ "$code" = 200 ] && grep -qi "$want" <<< "$type" && ! grep -qi 'text/html' <<< "$type"; then
    echo "정상: $path $code $type"
  else
    bad "$path 응답 $code $type (기대: 200 ${label:-$want}, HTML 아님)$(curl_err)"
  fi
done < "$work/refs.txt"

# 없는 /assets/ 파일: 4xx이고 HTML이 아니어야 옛 chunk를 요청한 브라우저가 HTML을 JS로 받지 않는다.
# 11-29~30 장애 때는 index.html(200 text/html)로 응답했다. 2026-12-07 CloudFront 오류 응답 대체를 없앤 뒤(product-infra#160)
# S3 원본이 403 application/xml로 응답한다. 다시 200 HTML로 바뀌면 실패로 본다
read -r code type < <(probe "$base/assets/postcheck-missing-$RANDOM$RANDOM.js")
if [[ "$code" == 4?? ]] && ! grep -qi 'text/html' <<< "$type"; then
  echo "정상: 없는 /assets/ 파일 응답 $code $type"
else
  bad "없는 /assets/ 파일 응답 $code $type (기대: 4xx, HTML 아님. 200 HTML이면 옛 chunk를 요청한 브라우저가 HTML을 받음)$(curl_err)"
fi

# SPA 딥링크: /가 아닌 라우트로 바로 들어와도 / 와 같은 index.html(200 text/html)을 받아야 한다.
# 2026-12-07(product-infra#160)부터 CloudFront viewer-request 함수가 마지막 경로 조각에 .이 없는 요청을 /index.html로 바꾼다.
# 함수나 배포 설정이 잘못되면 /는 정상이고 딥링크만 403이 되므로 따로 본다(#271).
# 새 배포인지는 위의 / 대기가 확인하고, 여기서는 본문 전체를 / 응답과 비교해 같은 index.html인지 본다.
#   boaz-deploy 값이 없는 이전 배포본(로컬 실행, 되돌린 뒤 확인)에도 쓸 수 있고, 같은 값이면 본문도 같아야 한다.
# 무효화가 엣지마다 늦게 끝나 / 와 딥링크가 잠시 다른 응답을 줄 수 있으므로, 통과하지 못한 경로는 60초 동안 최대 10초 간격으로 다시 본다.
#   60초가 지나도 틀리면 경로별 마지막 응답을 실패로 남긴다. 워크플로 step 제한(8분)에 끊기기 전에 로그를 남기도록
#   재확인은 deep_end(450초)까지만 한다. 남은 시간은 이번 라운드에 남은 경로 수로 나눠 요청마다 3~10초를 주고,
#   경로마다 3초도 줄 수 없을 때만 끝낸다. 첫 라운드는 시간이 없어도 경로마다 3초는 준다(넘는 시간은 최대 9초).
# 경로는 src/shared/router/paths.ts의 ROUTE_PATH에서 골랐다. 라우트가 바뀌어도 함수 규칙만 보므로 이 점검은 깨지지 않고, 이 근거만 고치면 된다.
#   /apply: 지원서 화면(모집 기간 주요 진입 경로)  /auth/callback: 소셜 로그인 복귀(두 단계 경로)  /recruiting/: 끝에 /가 붙은 주소
pending='/apply /auth/callback /recruiting/'
deep_deadline=$((SECONDS + 60))
[ "$deep_deadline" -le "$deep_end" ] || deep_deadline=$deep_end
while :; do
  still=''; last=''
  set -- $pending
  for path in $pending; do
    mt=$(( (deep_deadline - SECONDS) / $# )); mt=$((mt < 3 ? 3 : (mt > 10 ? 10 : mt))); shift   # 남은 시간을 이번 라운드에 남은 경로 수로 나눈다
    : > "$work/deep.html"
    out="$(curl -sS --max-time "$mt" -o "$work/deep.html" -w '%{http_code} %{content_type}' "$base$path" 2>"$work/err.txt")" || out="000 -"
    read -r code type <<< "$out"
    if [ "$code" = 200 ] && grep -qi 'text/html' <<< "$type" && cmp -s "$work/deep.html" "$work/index.html"; then
      echo "정상: 딥링크 $path $code $type (/ 와 같은 index.html)"
      continue
    fi
    still="$still $path"
    if [ "$code" = 200 ] && grep -qi 'text/html' <<< "$type"; then
      last="$last
딥링크 $path 응답 $code $type 이지만 본문이 / 의 index.html과 다름 (다른 배포본이나 오류 페이지일 수 있음)"
    else
      last="$last
딥링크 $path 응답 $code $type (기대: 200 text/html, / 와 같은 index.html)$(curl_err)"
    fi
  done
  pending="$still"
  [ -n "$pending" ] || break
  # 경로마다 요청 10초를 남기고 남는 시간만큼(1~10초) 기다린다. 1초 기다린 뒤 경로마다 3초도 줄 수 없으면 여기서 끝낸다
  set -- $pending
  left=$((deep_deadline - SECONDS))
  if [ "$left" -lt $(($# * 3 + 1)) ]; then
    while IFS= read -r msg; do [ -z "$msg" ] || bad "$msg (재확인 시간 안에 정상이 되지 않음)"; done <<< "$last"
    break
  fi
  wait_s=$((left - $# * 10)); sleep $((wait_s < 1 ? 1 : (wait_s > 10 ? 10 : wait_s)))
done

[ "$fail" -eq 0 ] || echo "점검 실패. 사이트를 확인하고 필요하면 Rollback WWW를 실행하세요"
exit "$fail"
