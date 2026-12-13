import fs from 'node:fs';

const commitMsgFilePath = process.argv[2];
if (!commitMsgFilePath) {
  process.exit(1);
}

const commitMessage = fs.readFileSync(commitMsgFilePath, 'utf8').trim();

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

const firstLine = commitMessage.split('\n')[0] ?? '';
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

console.log('커밋 성공!');
