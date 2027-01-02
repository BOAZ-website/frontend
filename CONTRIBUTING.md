# 기여 가이드

BOAZ 공식 홈페이지(`www`)의 프론트엔드입니다(React 19, TypeScript, Vite, pnpm).

## 규칙

브랜치, 커밋, 이슈, PR, 리뷰 규칙은 [engineering-playbook](https://github.com/BOAZ-website/engineering-playbook)을 따릅니다. 이 문서와 playbook이 다르면 playbook이 우선합니다.

- 이슈는 playbook의 `tools/new-issue.sh`로 만듭니다.
- 기능 PR은 `dev`로 올립니다. `main` 대상 PR은 릴리스(`dev` → `main`)와 `hotfix/*`만 허용합니다.
- 커밋 메시지는 `type: 설명 (#이슈번호)` 형식입니다(type 11종: feat fix docs style refactor test chore ci build perf revert).
- PR 제목은 `[Type] 내용`, 본문은 PR 템플릿을 쓰고 `Closes #번호` 1개로 이슈를 연결합니다.

## 개발 환경과 PR 전 확인

- Node.js 24(`.nvmrc`)와 pnpm이 필요합니다. 설치와 실행은 [README](README.md)를 봅니다.
- `pnpm install`을 실행하면 lefthook 훅이 설치되어 커밋 전에 포맷·lint, 커밋 메시지 형식, 푸시 전에 타입 검사를 실행합니다. 포맷 변경이 커밋에 함께 들어갈 수 있습니다.
- PR 전에 CI와 같은 검사를 통과시킵니다.

  ```bash
  pnpm lint
  pnpm lint:css
  pnpm check-types
  pnpm test
  pnpm build
  scripts/check-dist-files.sh dist
  ```

- UI를 바꿨다면 스크린샷(동적 변화는 GIF)을 PR 본문의 "참고"에 첨부합니다.
