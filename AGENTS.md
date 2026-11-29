# AGENTS.md

사람과 AI 도구(Claude Code, Codex, Cursor 등)가 이 저장소에서 작업할 때 따르는 규칙.

## 필수: engineering-playbook 먼저 받기

- 이 저장소에서 처음 작업하기 전에 engineering-playbook을 이 저장소와 같은 상위 폴더에 클론한다. 이미 있으면 작업 전에 최신으로 받는다.
  ```bash
  git clone https://github.com/BOAZ-website/engineering-playbook.git ../engineering-playbook
  git -C ../engineering-playbook pull --ff-only   # 이미 있을 때
  ```
- 브랜치·커밋·이슈·PR·리뷰·권한을 포함한 모든 개발 규칙은 engineering-playbook의 지침을 따른다. 이 파일과 playbook 내용이 다르면 playbook이 우선한다.
- AI 도구는 `../engineering-playbook`이 없거나 최신으로 받지 못하면 개발 작업(코드 수정, 커밋, 이슈·PR 생성)을 시작하지 않고 사용자에게 클론을 요청한다. playbook 없이 AI로 개발할 수 없다.

## 문서 작성 규칙

Notion 문서, PR·이슈 본문, 저장소 안 문서(README 등)를 쓰거나 고칠 때 적용한다. AI 도구에 문서 작성을 맡길 때도 이 절을 따르게 한다.

- 문서만 읽고 이해할 수 있게 쓴다. 작성 당시 맥락(회의, 대화)을 모르는 팀원이 처음 읽어도 뜻이 통해야 한다.
- 비유 표현을 쓰지 않는다. 뜻 그대로의 말로 쓴다.
- 팀에서 만들어 붙인 말은 쓰지 않는다. 써야 하면 무엇인지 풀어 쓴다. BOAZ 도메인 용어(기수, 트랙, BASE·ADV·스터디, HOST 계정 등)와 WBS 티켓 ID는 그대로 쓴다.
- 업계 표준 기술 용어는 그대로 쓴다(API, ERD, 스키마, PR, OIDC 등). 과하게 풀어 써서 산출물 이름이 사라지게 하지 않는다.
- 작성자만 뜻을 아는 식별자를 쓰지 않는다: 커밋 해시, 워크플로 실행 번호, 개인 GitHub 계정명. 팀원이 찾아갈 수 있는 대상(저장소·브랜치 이름, 파일 경로, PR·이슈 번호와 링크)은 써도 된다. 단, CI 장애·검증 기록처럼 추적이 목적인 기록에는 커밋 해시와 워크플로 실행 URL을 적을 수 있다.
- 담당은 실명 대신 역할로 쓴다. 예: 인프라 담당, 백엔드 리드, 운영진
- 날짜는 `2026-09-30` 형식의 절대 날짜로 쓴다. "다음 주", "금일" 같은 상대 표현을 쓰지 않는다.
- 영어 설정 이름은 무엇을 하는 설정인지 한국어로 풀고, 필요하면 괄호에 원래 이름을 적는다. 예: 관리자에게도 규칙 적용(enforce admins)
- PR·이슈 본문은 저장소 템플릿(`.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/`)의 섹션 이름과 순서를 그대로 지킨다. 템플릿이 내용이 없으면 삭제하라고 안내한 섹션만 지울 수 있다. 템플릿에 없는 섹션을 만들지 않고, 문서 작업 중에 템플릿 파일 자체를 고치지 않는다.
- 연결된 Notion 티켓이 있으면 템플릿의 첫 섹션(개요·Summary 등) 안에 링크를 적는다.
- 고치지 않는 것: 회의 발언 기록 원문, 외부 자료 인용, 코드 블록, 다른 문서가 링크하는 파일·폴더 이름

## 협업 규칙

브랜치·이슈·PR·리뷰는 engineering-playbook을 따른다.
- 공통: conventions/issue-pr.md, conventions/git.md, conventions/code-review.md
- 이 저장소의 차이: conventions/repos.md의 frontend 행
- 이슈 생성: engineering-playbook 저장소의 tools/new-issue.sh(playbook을 클론해 실행, 필수 6값), PR은 Closes 1개
- AI 도구 사용: conventions/ai-usage.md
이 저장소 고유 규칙(여기에만 둠):
- 커밋: `type: 설명`(이슈 번호 선택. type은 feat fix refactor docs init style chore test deploy add del types), lefthook 훅 있음(`pre-commit`: lint·format·stylelint, `pre-push`: check-types, `commit-msg`: `commitlint.config.ts`로 커밋 메시지 검사)
- PR 저장소별 확인: lint·stylelint·check-types·build 통과, UI 변경 시 스크린샷

## GitHub 이슈 생성 규칙 (BOAZ-website 공통)

사람과 AI 도구가 이 저장소에 이슈를 만들 때 따르는 규칙. 기준 문서는 engineering-playbook `conventions/issue-pr.md` "분류 방식"과 "분류 기준"이다.

- 이슈는 `gh issue create`가 아니라 engineering-playbook의 `tools/new-issue.sh`로 만든다. 필수 값 6개(Assignee, 작업 종류 라벨, Type, Priority, 보드 편입, Project)를 한 번에 지정하고, 하나라도 빠지면 이슈를 만들지 않는다. 로컬 클론 기준 경로는 `../engineering-playbook/tools/new-issue.sh`이고 `gh auth refresh -s project` 권한이 필요하다.
  ```bash
  bash ../engineering-playbook/tools/new-issue.sh -R <저장소> -t "[Type] 내용" -P <Urgent|High|Medium|Low> -j "<Project 값>" -b body.md [-p 상위이슈]
  ```
- 이유: 이슈 검사 워크플로(repo-rule-keeper)의 토큰은 조직 보드 필드를 쓸 수 없어 누락 알림만 남긴다. 값은 이슈를 만들 때 넣어야 한다.
- 작업 종류 라벨과 Type: 제목 접두어로 정해진다. `[Feat]`는 Feature, `[Fix]`·`[Hotfix]`는 Bug, 나머지(`[Docs]`·`[Refactor]`·`[Style]`·`[Test]`·`[Chore]`)는 Task.
- Priority: 아래 기준으로 정하고, 애매하면 PM에게 묻는다.
  - `Urgent`(긴급): 장애나 모집·운영이 막힌 경우만
  - `High`(높음): 이번 스프린트 목표. 중요성과 시급성이 둘 다 높음
  - `Medium`(중간): 다음 스프린트 대상. 중요성과 시급성 중 하나만 높거나 둘 다 중간
  - `Low`(낮음): 여유가 있을 때. 둘 다 낮음
- Project(보드 "BOAZ-website project"의 필드): 이 저장소 기본값은 홈페이지 운영 & 유지보수. 배포·CI/CD·운영 작업은 SRE & 장애 대응이고, 판정 순서는 기준 문서의 판정 표를 따른다.
- 보드 편입: 스크립트가 함께 처리한다. 이미 만든 이슈에 값이 비어 있으면 `-r <이슈 번호>`로 남은 값만 채운다.
- 작업이 PR 여러 개로 나뉘면 `-p <상위 이슈 번호>`로 하위 이슈를 만들고, PR마다 이슈 하나를 `Closes`로 닫는다.
