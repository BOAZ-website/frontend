# www 배포·되돌리기 런북

`deploy-www.yml`, `rollback-www.yml`, `scripts/www-lock.sh`, `scripts/www-postcheck.sh`로 www를 배포하고 되돌리는 절차. 워크플로나 스크립트 동작을 바꾸는 PR은 이 문서도 함께 고친다. 동작이 이 문서와 다르면 워크플로 코드와 주석이 맞음

- 적용 시점: 2026-12-24 릴리스(#333)로 이 방식(#212)이 운영에 반영됨. 첫 운영 배포가 끝났으므로 아래 "첫 운영 배포" 안내는 배포 기록(`_deploys/`)이 사라져 기준선부터 다시 배포할 때만 씀. 이때는 재배포 직전에 지금 운영 파일을 새로 백업해 수동 복구에 쓰고, 되돌릴 변경은 #333이 아니라 이번 재배포로 새로 나가는 변경으로 정함
- 사람이 판단할 기준(운영 배포 승인, 배포 금지 기간, 장애 판단)은 engineering-playbook이 기준임: [`process/release.md`](https://github.com/BOAZ-website/engineering-playbook/blob/main/process/release.md), [`process/incident.md`](https://github.com/BOAZ-website/engineering-playbook/blob/main/process/incident.md)
- 근거: 2026-12-10 dev 버킷 리허설(#225), engineering-playbook 런북 검토(BOAZ-website/engineering-playbook#184)

## 버킷에 남는 상태

| 키 | 뜻 |
|---|---|
| `_deploys/live.txt` | 전환이 끝까지 끝난 배포 ID |
| `_deploys/pending.txt` | 전환 중인 배포 ID. 끝나면 지움. 남아 있으면 배포나 되돌리기가 도중에 멈춘 것 |
| 루트 `index.html`의 `<meta name="boaz-deploy">` | 실제로 서비스 중인 배포 ID(브라우저에서 확인 가능) |
| `_deploys/<배포 ID>/` | 배포 기록: 공개 파일·`index.html` 사본, `prev.txt`(직전 서비스 배포), `manifest.txt`(해시 파일 목록, 마지막에 올려 기록 완료 표시) |
| `_deploys/lock` | 배포·되돌리기 잠금. 본문은 `<실행 ID>-<시도 번호>` |
| `_deploys/rollbacks/<실행 ID>.txt` | 되돌리기 실행 기록(from, to, pending) |

- 배포 순서: 덮어쓰기 검사 → 해시 파일 → 배포 기록 → pending → 체크섬 이력(`public-sums.txt`) → 공개 파일 → `index.html` → CloudFront 무효화(`/*`) → live → pending 삭제 → 배포 후 점검 → 정리
- 정리 단계는 최근 배포 3개, 7일 안의 배포, 이번 배포와 live·prev·pending 배포가 쓰는 해시 파일을 남김. 공개 파일은 지우지 않음
- 문제가 생기면 조치 전에 live, pending, 루트 `index.html`의 `boaz-deploy` 세 값을 먼저 확인함

## 평소 절차

| 상황 | 절차 |
|---|---|
| 평소 배포 | `main` push로 `deploy-www.yml` 실행(`production` 승인). 승인 전에 실행의 대상 커밋이 최신 `main`인지 확인함. 최신이 아니면 워크플로도 업로드 전에 멈춤 |
| 첫 운영 배포(기준선) | 운영에는 배포 기록과 체크섬 이력이 없어 그대로 실행하면 "기준선 배포라면 BOOTSTRAP…" 오류로 멈춤. 변수 `BOOTSTRAP_PUBLIC_SUMS=true`를 두고 한 번 배포한 뒤 바로 지움. 이 변수는 운영 공개 파일을 검증 없이 덮어쓰므로, 배포 전에 운영 버킷의 공개 파일과 빌드 결과(`dist`)의 공개 파일 차이를 확인함 |
| 첫 운영 배포가 잘못됐을 때 | 직전 기록이 없어 되돌리기 워크플로를 쓸 수 없으므로 되돌리기(revert) PR을 `main`에 머지해 되돌림(`main`에서 만든 `hotfix/*` 브랜치를 씀. GitHub의 Revert 버튼이 만드는 `revert-*` 브랜치는 대상 브랜치 검사에 막힘). 급하면 아래 "첫 운영 배포의 수동 복구"를 먼저 함. 첫 운영 배포는 `dev` 전체 릴리스로 함(결정 2026-12-10, #212만 먼저 내는 경로는 릴리스 규칙에 없음). 릴리스 머지를 통째로 revert하면 예전 `deploy-www.yml`이 돌아오는데, 그 워크플로의 `aws s3 sync --delete`는 `_deploys/`와 `media/`를 제외하지 않아 배포 기록·잠금·체크섬 이력과 직접 올린 사진(BOAZ-website/product-infra#300)을 지움. 같은 이유로 릴리스 #333 전의 배포 실행은 Re-run하지 않음. 그래서 기본은 화면 변경만 되돌리고 배포 방식 파일(`deploy-www.yml`, `rollback-www.yml`, `scripts/www-*.sh`, `scripts/check-dist-files.sh`)은 남기는 revert PR이며, 새 방식으로 예전 화면을 배포함. 되돌릴 화면 변경 목록은 릴리스 PR #333 본문의 "사용자에게 보이는 변화"에 있음. 배포 방식 자체가 문제라 예전 워크플로로 돌아가야 하면, revert PR에서 복원되는 `sync --delete` 명령에 `--exclude "_deploys/*" --exclude "media/*"`를 더한 뒤 머지함. 새 방식으로 되돌릴 때 릴리스가 공개 파일 내용을 바꿨다면 체크섬 이력에 막히므로 `ALLOW_PUBLIC_OVERWRITE=true`를 한 번 씀 |
| 첫 운영 배포에서 처음 확인하는 것 | CloudFront 무효화, 배포 후 점검, 배포 역할의 무효화 권한은 리허설에서 확인하지 못함. 첫 배포 뒤 아래 "첫 운영 배포 뒤 확인"을 함 |
| 되돌리기 | Actions에서 `Rollback WWW`를 수동 실행(`production` 승인, 승인 규칙과 승인자가 응답하지 않을 때의 규칙은 [`process/release.md`](https://github.com/BOAZ-website/engineering-playbook/blob/main/process/release.md) "운영 배포 승인"을 따르며 따로 대리자를 두지 않음). 배포 ID를 비우면 대상은 다음과 같음: pending이 있고 live와 다르면 live, 그 밖에는 live의 `prev.txt`(지금 버전 직전에 서비스 중이던 배포), live가 없으면 멈춤. 되돌린 뒤 더 이전 배포로 가려면 빈 입력으로 새 실행을 시작함(같은 실행의 Re-run은 처음 고른 대상을 다시 씀). 대상이 확실하면 `_deploys/` 아래 폴더 이름(예: `20261129T001500Z-abc1234`)을 직접 입력함. 직접 입력은 `manifest.txt`가 있는 배포면 서비스된 적 없는 배포도 받으므로 대상을 확인하고 입력함 |
| 되돌린 뒤 확인 | 되돌리기에는 배포 후 점검이 없음. 로컬에서 `scripts/www-postcheck.sh`를 실행하거나 `boaz-deploy` 값과 주요 페이지를 직접 확인함. 되돌리기는 공개 파일도 대상 배포의 사본으로 덮어쓰지만, 그 뒤 배포가 새로 추가한 공개 파일은 지우지 않고 체크섬 이력도 바꾸지 않음. 열린 탭 일부는 새로고침 안내 화면이 뜰 수 있으며 수동 새로고침으로 해결됨 |
| 배포와 되돌리기가 겹침 | 두 워크플로는 동시 실행 그룹이 달라 함께 승인될 수 있고, 잠금으로만 하나씩 실행됨. 뒤 실행은 최대 25분 기다림(잠금 step 제한 26분) |
| 공개 파일(`public/`) 변경 | 체크섬 이력과 내용이 다르면 배포가 막힘. 이미지는 새 이름으로 추가하고 참조(`landing.html`, `index.html`)를 바꾸는 것이 기본. `landing.html`은 홈 화면이 이 이름으로 불러오므로 이름을 바꿀 수 없어, 내용을 고칠 때마다 `ALLOW_PUBLIC_OVERWRITE=true`로 한 번 배포함. `public/`에서 지운 파일은 정리 단계가 지우지 않으므로 버킷에서 직접 지움. `public/media/`는 만들지 않음. 배포가 버킷에 직접 올린 같은 이름의 사진을 덮어씀 |
| 공개 파일을 바꾸는 PR | CI가 이 검사를 하지 않아 `main` 배포 때 처음 드러남. PR 본문에 `public/` 변경과 `ALLOW_PUBLIC_OVERWRITE` 필요 여부를 적고 배포 승인자에게 알림 |
| 공개 파일을 바꾼 배포를 되돌린 뒤 예전 내용으로 다시 배포 | 체크섬 이력은 바뀐 내용 그대로라 막힘(의도된 동작). `ALLOW_PUBLIC_OVERWRITE=true`를 한 번 씀 |
| 변수 두 개 | `BOOTSTRAP_PUBLIC_SUMS`, `ALLOW_PUBLIC_OVERWRITE`는 `production` 환경 변수로 두고 저장소 관리자가 설정·삭제함. 배포가 끝나면 바로 지우고 지웠는지 확인함. `ALLOW_PUBLIC_OVERWRITE`를 남기면 이후 배포의 공개 파일 검사가 경고로만 끝나고, `BOOTSTRAP_PUBLIC_SUMS`를 남기면 이력이 사라졌을 때 검증 없이 진행함 |
| 예전 방식으로 올린 해시 파일 | 어느 배포 기록에도 없어 정리 단계가 지우지 않음. 첫 운영 배포 뒤 한 번 수동으로 정리함(#225). 첫 운영 배포 뒤 3일 동안 문제가 없는지 확인한 다음에 지움. 먼저 지우면 예전 화면을 열어 둔 탭이 깨지고, 백업한 예전 `index.html`로 복구할 수 없음 |

## 실패 단계별 조치

배포 Re-run 조건(`Deploy WWW`에만 적용. `Rollback WWW`의 Re-run은 해당 없음)

- 같은 실행의 Re-run은 처음 커밋을 다시 배포하므로, 그 커밋이 아직 최신 `main`일 때만 함
- `main`이 바뀌었으면 Re-run하지 않고 최신 `main` 커밋의 `Deploy WWW` 실행을 승인함. 그 실행이 취소됐거나 실패했으면 그 실행을 Re-run함. 남은 pending은 새 배포가 처리하므로 먼저 지우지 않음
- 최신 커밋 확인 단계(#370)가 `main`에 들어가기 전 커밋의 실행은 Re-run해도 자동으로 멈추지 않으므로 승인자가 거절함

| 멈춘 곳 | 남는 상태 | 사용자 영향 | 조치 |
|---|---|---|---|
| 배포: 빌드, 잠금 획득, 업로드 전 검사(읽기 오류, 공개 파일 변경, 이력 없음, job 시작 뒤 38분 초과. 38분이 지나면 잠금도 새로 잡지 않음) | 바뀐 것 없음 | 없음 | 원인을 고치고 다시 배포. 잠금 획득 실패는 아래 "잠금이 남음" |
| 배포: 최신 `main` 커밋 확인 | 이번 시도로 바뀐 것 없음. 잠금은 풀림. 이전 시도가 남긴 pending과 파일은 그대로 남음 | 첫 실행: 없음. Re-run: 이전 시도의 영향이 그대로 이어짐 | 커밋이 다르다는 오류면 위 "배포 Re-run 조건"대로 최신 `main` 실행으로 배포. 최신 커밋을 확인하지 못했다는 오류면 잠시 뒤 같은 실행 Re-run |
| 배포: 해시 파일부터 공개 파일까지(`index.html` 교체 전) | 배포 기록까지 올린 뒤라면 pending=새 배포(그 전이면 pending 없음). live와 `index.html`은 그대로 | 거의 없음(새 해시 파일과 공개 파일만 추가됨). 단 `ALLOW_PUBLIC_OVERWRITE` 배포나 첫 운영 배포였다면 이미 덮어쓴 공개 파일(예: `landing.html`)은 새 내용으로 바로 보임 | 같은 실행 Re-run(위 "배포 Re-run 조건"). 평소에는 되돌리기 필요 없음. `ALLOW_PUBLIC_OVERWRITE` 배포라 바뀐 공개 파일이 문제인데 Re-run으로 끝나지 않으면, 빈 입력 되돌리기로 live에 복원함(pending이 live와 달라 대상이 live가 되고, 공개 파일도 live 사본으로 덮어씀). 첫 운영 배포는 live가 없어 복원할 수 없으므로 아래 "첫 운영 배포의 수동 복구"를 함 |
| 배포: `index.html` 교체 뒤, 무효화나 live 기록 전(업로드 step 시간 초과 8분 포함) | pending=새 배포, `index.html`=새 배포, live=예전 배포. 배포 후 점검은 이 경우에도 돎 | 새 버전이 서비스 중일 수 있고 캐시에 예전·새 버전이 섞임 | 같은 실행 Re-run이 기본(위 "배포 Re-run 조건"). `main`이 바뀌었는데 최신 `main`을 바로 배포할 수 없으면 빈 입력 되돌리기로 live에 복원함. 빈 입력 되돌리기는 live(예전 배포)로 가므로 예전 버전으로 돌리려 할 때만 씀. Re-run이나 최신 `main` 배포는 새 배포 ID로 배포하고, 그 배포의 prev는 실패한 배포(이미 서비스된 pending)가 됨. 그래서 다시 배포하기 전에 live ID(마지막 정상 배포)를 적어 두고, 나중에 정상 버전으로 돌아갈 때는 그 ID를 직접 입력함 |
| 첫 운영 배포: `index.html` 교체 뒤, live 기록 전 | pending=새 배포, `index.html`=새 배포, live 없음 | 새 버전이 서비스 중일 수 있고 캐시에 예전·새 버전이 섞임 | 새 화면에 문제가 없으면 같은 실행 Re-run(위 "배포 Re-run 조건"). 예전 화면으로 돌아가야 하면 Re-run하지 않고 위 "첫 운영 배포가 잘못됐을 때"를 따름. 빈 입력 되돌리기는 돌아갈 live가 없어 "배포 ID 형식이 아닙니다" 오류로 멈추고, Re-run이 성공한 뒤에도 prev가 첫 시도라 예전 화면으로 가지 못함 |
| 배포 후 점검 실패 | 업로드가 끝났으면 live=새 배포, pending 없음. 업로드가 `index.html` 교체 뒤 끊겼으면(위 행) pending=새 배포, live=예전 배포. 정리 단계는 건너뜀 | `index.html` 대기 5분 초과나 "점검 시간을 넘겨 요청하지 않음"은 CDN 지연일 수 있음. 참조 파일 404·MIME 오류는 빈 화면. 딥링크(`/apply` 등) 403은 `/`는 열려도 바로 들어오는 사용자만 막힘(CloudFront 함수·배포 설정 문제, #271) | 되돌리기 전에 `_deploys/live.txt`, `_deploys/pending.txt`, 루트 `index.html`의 배포 ID를 확인함. 빈 입력 되돌리기는 pending이 없으면 prev, pending이 live와 다르면 기존 live로 돌아감. 점검을 다시 해 봄. 로컬에서 실행한 `scripts/www-postcheck.sh`는 지연 로딩 chunk를 보지 않으므로, 실패 로그에 나온 경로를 직접 요청해 200인지 확인함. 참조 파일 오류가 계속되면 되돌리기(첫 운영 배포면 되돌릴 기록이 없으므로 위 "첫 운영 배포가 잘못됐을 때"를 따름), 딥링크 403이 계속되면 프론트 되돌리기로는 고쳐지지 않으므로 product-infra 담당에게 CloudFront 함수 연결을 확인 요청, 캐시 헤더만 틀리면 고쳐서 다시 배포. 화면이 계속 깨지면 [`process/incident.md`](https://github.com/BOAZ-website/engineering-playbook/blob/main/process/incident.md) 기준으로 장애 판단 |
| 배포: 정리 단계 실패 | 배포는 정상 | 없음 | 조치 없음. 다음 배포가 다시 정리함 |
| 되돌리기: 대상 형식 오류, `manifest.txt`·`index.html` 없음, 위험 파일 검사 실패(첫 실행과 Re-run 모두 같은 검사를 거침) | 첫 실행: 바뀐 것 없음. Re-run: 이번 시도로 추가 변경 없음. 이전 시도가 남긴 pending과 일부 복사된 파일은 그대로 남음 | 첫 실행: 없음. Re-run: 이전 시도의 영향이 그대로 이어짐 | 첫 실행은 배포 ID를 다시 입력. Re-run이면 이전 시도가 복사 도중 멈췄는지 확인하고, 그랬다면 아래 "되돌리기: 복사나 무효화 도중 실패" 행 대신 다른 배포 ID로 새 실행을 시작함(같은 대상은 검사에서 계속 막힘) |
| 되돌리기: 해시 파일 누락 | 첫 실행: 실행 기록만 남음. pending, live, 공개 파일은 그대로. Re-run: 이번 시도로 추가 변경 없음. 이전 시도가 남긴 pending과 복사된 파일은 남아 있을 수 있음 | 첫 실행: 없음. Re-run: 이전 시도의 영향이 그대로 이어짐 | 다른 배포 ID를 직접 입력해 새로 실행. pending이 남아 있으면 빈 입력은 지금 live로 "복원"되므로 원하는 결과가 아님 |
| 되돌리기: 복사나 무효화 도중 실패 | pending=대상. 공개 파일과 `index.html`이 일부 바뀌었을 수 있음 | 섞일 수 있음 | 같은 실행 Re-run(처음 기록을 다시 씀). 새 실행이 아님 |
| 되돌리기 Re-run이 "이 롤백 이후 다른 전환이 있었음"으로 멈춤 | 바뀐 것 없음 | 없음 | 새 실행으로 대상을 다시 고름 |
| 잠금이 남음(실행 강제 종료) | `_deploys/lock` 남음 | 다음 실행이 25분 기다린 뒤 멈춤 | 같은 실행 Re-run은 그 잠금을 바로 넘겨받음(배포는 위 "배포 Re-run 조건"). 60분이 지난 잠금은 다음 실행이 넘겨받음. 급하면 아래 수동 삭제 |

- 되돌리기 Re-run 로그의 "현재: A → B"에서 A는 지금 서비스 중인 배포가 아니라 처음 실행 기록의 출발 배포임(표시만 다름)

## 첫 운영 배포의 수동 복구

첫 배포 전에 받아 둔 운영 파일 백업으로 되돌리는 절차. 백업과 복구 명령은 서비스운영팀장이 보관함

- 수동 복구는 S3 잠금을 잡지 않으므로 복구하는 동안 새 배포와 되돌리기를 막음
  1. Actions에서 `deploy-www.yml`과 `rollback-www.yml`을 끔(Disable workflow)
  2. 승인 대기와 순서 대기(pending) 중인 실행을 모두 취소하고, 실행 중인 것은 끝나기를 기다린 뒤 남은 대기 실행이 없는지 다시 확인함. 워크플로를 꺼도 이미 만들어진 실행은 취소되지 않음
  3. 복구를 확인한 뒤, `main`을 revert하거나 고치는 PR을 머지하기 직전에 다시 켬. 꺼 둔 채 머지하면 배포가 시작되지 않음
- 복구 명령에 `--delete`를 쓰지 않음. `_deploys/`의 배포 기록·잠금·체크섬 이력과 `media/`의 사진이 지워짐. 버킷 버전 관리가 꺼져 있어 되살릴 수 없음
- 복구한 뒤 CloudFront를 무효화(`/*`)하고 주요 페이지를 확인함
- 복구한 뒤에는 실패한 배포를 Re-run하지 않음. 문제 있는 화면이 복구한 화면을 다시 덮어씀. 워크플로를 다시 켠 뒤에도 `main`을 revert하거나 고치기 전에는 새 배포도 승인하지 않음
- 예전 운영본은 배포 기록(ID)이 없어 `Rollback WWW`의 대상이 될 수 없음. 새 방식으로 정상 배포가 한 번 끝나기 전에는 되돌리기 워크플로를 쓰지 않고, 다음 배포도 실패하면 수동 복구를 다시 함
- 수동 복구는 `live.txt`와 `pending.txt`를 바꾸지 않음. 그래서 다음 배포의 `prev.txt`는 문제 있는 첫 배포이거나 비어 있음. 다음 배포가 정상으로 끝나도 그 배포에서 빈 입력 되돌리기를 하지 않음

## 잠금 수동 삭제

정상 해제와 같이 읽은 응답의 ETag로 조건부 삭제함. 조건 없이 지우면 그 사이 잠금을 잡은 새 실행의 잠금까지 지울 수 있음

1. Actions에서 실행 중이거나 승인 대기 중인 `deploy-www`, `Rollback WWW`가 없는지 확인
2. 관리자 자격 증명으로 잠금 본문과 ETag를 한 번에 읽음: `aws s3api get-object --bucket <운영 버킷> --key _deploys/lock held.txt --query ETag --output text`
3. `held.txt`의 실행 ID가 끝난 실행인지 Actions에서 확인
4. `aws s3api delete-object --bucket <운영 버킷> --key _deploys/lock --if-match <2의 ETag>`. 조건 실패(412)면 그 사이 다른 실행이 잡은 것이므로 지우지 않고 1부터 다시 함
5. 위 "버킷에 남는 상태"의 세 값을 확인한 뒤 Re-run(배포는 위 "배포 Re-run 조건") 또는 되돌리기

## 첫 운영 배포 뒤 확인

- 배포 후 점검(`scripts/www-postcheck.sh`) 통과와 CloudFront 무효화 완료
- 루트 `index.html`의 `boaz-deploy`가 `live.txt`와 같고 `pending.txt`가 없음
- CloudFront 4xx·5xx와 `/assets/` 403·404가 늘지 않음(홈페이지 CDN 4xx 경보)

- 운영 버킷 이름과 CloudFront 배포 ID는 공개 저장소에 적지 않음([`conventions/doc-writing.md`](https://github.com/BOAZ-website/engineering-playbook/blob/main/conventions/doc-writing.md)). 비공개 위치는 engineering-playbook [`conventions/record-locations.md`](https://github.com/BOAZ-website/engineering-playbook/blob/main/conventions/record-locations.md)
