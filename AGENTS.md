# AGENTS.md

사람과 AI 도구(Claude Code, Codex, Cursor 등)가 이 저장소에서 작업할 때 따르는 규칙.

<!-- playbook-block:start 2026-11-29d -->
## 필수: engineering-playbook 먼저 받기

- 이 저장소에서 작업하기 전에 이 저장소 폴더에서 아래 명령을 그대로 실행한다. engineering-playbook 공식 저장소의 `main`을 같은 상위 폴더(`../engineering-playbook`)에 받고 확인한다. 처음이면 클론하고, 이미 있으면 최신으로 맞춘다.
  ```bash
  (
    set -e
    P=../engineering-playbook
    [ -d "$P" ] || git clone https://github.com/BOAZ-website/engineering-playbook.git "$P"
    url=$(git -C "$P" remote get-url origin)
    [ "${url%.git}" = https://github.com/BOAZ-website/engineering-playbook ] || { echo "중단: origin이 공식 저장소가 아님($url)"; exit 1; }
    git -C "$P" fetch origin +refs/heads/main:refs/remotes/origin/main
    want=$(git -C "$P" rev-parse refs/remotes/origin/main)
    git -C "$P" switch -q main
    git -C "$P" merge -q --ff-only "$want"
    [ "$(git -C "$P" rev-parse HEAD)" = "$want" ] || { echo "중단: HEAD가 공식 main과 다름"; exit 1; }
    [ -z "$(git -C "$P" status --porcelain -uno)" ] || { echo "중단: 수정한 파일이 있음"; exit 1; }
    [ -z "$(git -C "$P" ls-files -v | grep '^[a-zS] ')" ] || { echo "중단: 변경을 숨기는 표시(assume-unchanged·skip-worktree)가 있음"; exit 1; }
    echo "확인 완료: $want"
  )
  ```
- 확인 기준: 명령이 `확인 완료`를 출력하고 종료 코드 0으로 끝났을 때만 그 내용을 따른다. 어느 단계든 실패하면 그 자리에서 멈추고 0이 아닌 종료 코드를 낸다(origin이 공식 저장소가 아니면 받기 전에 멈춰 기존 `main`을 바꾸지 않음).
- 브랜치·커밋·이슈·PR·리뷰·권한·문서 작성을 포함한 모든 개발 규칙은 engineering-playbook의 지침을 따른다. 이 파일과 playbook 내용이 다르면 playbook이 우선한다.
- AI 도구는 위 확인 기준을 만족하지 못하면 개발 작업(코드 수정, 커밋, 이슈·PR 생성)을 시작하지 않고 사용자에게 알린다. playbook 없이 AI로 개발할 수 없다.
<!-- playbook-block:end -->

## 협업 규칙

브랜치·이슈·PR·리뷰는 engineering-playbook을 따른다.
- 공통: conventions/issue-pr.md, conventions/git.md, conventions/code-review.md
- 이 저장소의 차이: conventions/repos.md의 frontend 행
- 이슈 생성: engineering-playbook 저장소의 tools/new-issue.sh(playbook을 클론해 실행, 필수 6값), PR은 Closes 1개
- AI 도구 사용: conventions/ai-usage.md
이 저장소 고유 규칙(여기에만 둠):
- 커밋: `type: 설명`(이슈 번호 선택. type은 feat fix refactor docs init style chore test deploy add del types), lefthook 훅 있음(`pre-commit`: lint·format·stylelint, `pre-push`: check-types, `commit-msg`: `commitlint.config.ts`로 커밋 메시지 검사)
- PR 저장소별 확인: lint·stylelint·check-types·build 통과, UI 변경 시 스크린샷

<!-- playbook-block:start 2026-11-29b -->
## 작업별로 먼저 읽을 playbook 문서

규칙은 아래 문서에만 있다. 이 파일에 기준을 복사하지 않는다. 해당 작업을 하기 전에 그 절을 읽고 따른다.

| 작업 | 먼저 읽을 곳(`../engineering-playbook/` 기준) |
|---|---|
| 이슈 만들기 | `conventions/issue-pr.md` "이슈", "분류 방식", "분류 기준". 이슈는 `gh issue create`가 아니라 `tools/new-issue.sh`로 만든다 |
| 브랜치·커밋 | `conventions/git.md`, 이 저장소 값은 `conventions/repos.md`의 이 저장소 행 |
| PR 올리기·머지 | `conventions/issue-pr.md` "PR 제목과 이슈 연결", "PR", "체크리스트 완료와 머지·종료" |
| 리뷰 | `conventions/code-review.md` |
| 문서 작성(README, 주석, 이슈·PR 본문 포함) | `conventions/doc-writing.md` |
| AI 도구 사용 | `conventions/ai-usage.md` |

- 이 저장소의 Project 기본값: 홈페이지 운영 & 유지보수
<!-- playbook-block:end -->
