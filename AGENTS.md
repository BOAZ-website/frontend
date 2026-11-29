# AGENTS.md

사람과 AI 도구(Claude Code, Codex, Cursor 등)가 이 저장소에서 작업할 때 따르는 규칙.

<!-- playbook-block:start 2026-11-29c -->
## 필수: engineering-playbook 먼저 받기

- 이 저장소에서 작업하기 전에 engineering-playbook 공식 저장소의 `main`을 이 저장소와 같은 상위 폴더에 받아 둔다. 처음이면 클론하고, 이미 있으면 작업 전에 아래처럼 최신으로 맞춘다.
  ```bash
  git clone https://github.com/BOAZ-website/engineering-playbook.git ../engineering-playbook   # 처음 한 번
  git -C ../engineering-playbook fetch origin main \
    && git -C ../engineering-playbook switch main \
    && git -C ../engineering-playbook merge --ff-only origin/main   # 하나라도 실패하면 여기서 멈춤
  git -C ../engineering-playbook remote get-url origin            # https://github.com/BOAZ-website/engineering-playbook(.git)이어야 함
  git -C ../engineering-playbook rev-parse HEAD origin/main       # 두 줄이 같아야 함
  git -C ../engineering-playbook status --porcelain -uno          # 아무것도 나오지 않아야 함
  ```
- 확인 기준: 받기(`fetch`)가 성공했고, `origin`이 공식 저장소이고, `main` 브랜치이며, `HEAD`가 `origin/main`과 같은 커밋이고, 수정한 파일이 없을 때만 그 내용을 따른다. 받기에 실패했거나 포크, 다른 브랜치, 로컬 수정이 있는 상태의 playbook은 기준으로 쓰지 않는다.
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
