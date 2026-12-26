import fs from 'node:fs';

const commitMsgFilePath = process.argv[2];
if (!commitMsgFilePath) {
  process.exit(1);
}

const commitMessage = fs.readFileSync(commitMsgFilePath, 'utf8').trim();

// AI 공동 작성자·생성 도구 표기 거부(engineering-playbook conventions/ai-usage.md). merge·revert 커밋도 검사함
// 줄 맨 앞의 표기만 봄. 도구를 언급한 문장, 이름이 같은 사람, git commit -v가 붙이는 diff는 통과
const aiTool =
  '((github|google|openai)[ \\t]+)?(claude|anthropic|openai|codex|chatgpt|copilot|cursor|gemini|antigravity|windsurf|kiro|aider|codeium|tabnine|devin)';
const aiName = `${aiTool}([ \\t-]+((code|ai|agent|assistant|cli|opus|sonnet|haiku|fable)([^a-z<\\n][^<\\n]*)?|[0-9(][^<\\n]*))?[ \\t\\r]*(<|$)`;
const aiMarks = [
  new RegExp(
    `^Co-Authored-By:([ \\t]*${aiName}|.*(\\[bot\\]|<noreply@anthropic\\.com>|<cursoragent@cursor\\.com>))`,
    'im'
  ),
  new RegExp(
    `^(🤖[ \\t]*)?(generated|created|written|assisted)[ \\t]+(with|by)[ \\t]+\\[?${aiTool}([^a-z]|$)`,
    'im'
  ),
  /^Claude-Session:/im,
];
if (aiMarks.some((pattern) => pattern.test(commitMessage))) {
  console.error(`
❌ 커밋 실패!
❗ AI 공동 작성자(Co-Authored-By)나 생성 도구 표기(Generated with 등)가 있습니다. 그 표기를 지워 주세요.
`);
  process.exit(1);
}

const mergePatterns = [
  /^Merge pull request #\d+/,
  /^Merge branch/,
  /^Merge remote-tracking branch/,
];
const isMergeCommit = mergePatterns.some((pattern) => pattern.test(commitMessage));

if (isMergeCommit) {
  console.log('🎉 Merge 성공!');
  process.exit(0);
}

// git이 만드는 메시지: git revert 기본 메시지, rebase --autosquash용 fixup!·squash!·amend!
const gitGeneratedPatterns = [/^Revert "/, /^(fixup|squash|amend)! /];
if (gitGeneratedPatterns.some((pattern) => pattern.test(commitMessage))) {
  console.log('커밋 성공!');
  process.exit(0);
}

// 결정 0022(engineering-playbook): type 11종, 소문자만 허용
const allowedTypes = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'test',
  'chore',
  'ci',
  'build',
  'perf',
  'revert',
];

const firstLine = commitMessage.split(/\r?\n/)[0] ?? '';
const commitRegex = /^(\w+):\s{1,}(.+)$/;
const match = firstLine.match(commitRegex);

if (!match) {
  console.error(`
❌ 커밋 실패!
❗ 형식은 반드시 "type: message" 형태여야 하며, type과 message 사이엔 공백이 1개 이상 있어야 합니다.
`);
  process.exit(1);
}

const type = match[1] ?? '';

if (!allowedTypes.includes(type)) {
  console.error(`
❌ 커밋 실패!
❗ "${type}"는 허용되지 않은 커밋 타입입니다.
허용된 타입: ${allowedTypes.join(', ')}${
    allowedTypes.includes(type.toLowerCase()) ? '\n❗ type은 소문자로 써야 합니다.' : ''
  }
`);
  process.exit(1);
}

// 2026-12-13부터 이슈 번호 필수(결정 0022). 이전 커밋은 다시 검사하지 않음
const message = match[2] ?? '';
const issueRegex = /\(#\d+\)\s*$/;
if (!issueRegex.test(message) || !message.replace(issueRegex, '').trim()) {
  console.error(`
❌ 커밋 실패!
❗ 형식은 "type: 설명 (#이슈번호)"입니다. 끝에 이슈 번호와 그 앞에 설명이 필요합니다.
예) feat: 지원서 임시 저장 추가 (#12)
`);
  process.exit(1);
}

console.log('커밋 성공!');
