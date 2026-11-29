// 사용: node make-stubs.mjs <예전 빌드 dist 폴더> <대상 목록> <출력 폴더(비어 있어야 함)>
// 목록의 assets/*.js 는 "한 번 새로고침" 파일로, assets/*.css 는 빈 파일로 만든다 (#234)
// JS는 예전 빌드의 같은 파일이 내보내던 이름을 그대로 내보낸다. 다른 파일이 이름으로 import할 때
// 연결 단계에서 실패하지 않고 새로고침 코드가 실행되게 하기 위함
import fs from 'node:fs';
import path from 'node:path';

const [distDir, listFile, outDir] = process.argv.slice(2);
if (!distDir || !listFile || !outDir) {
  console.error('사용: node make-stubs.mjs <예전 빌드 dist> <대상 목록> <출력 폴더>');
  process.exit(1);
}
if (fs.existsSync(outDir) && fs.readdirSync(outDir).length > 0) {
  console.error(`출력 폴더가 비어 있지 않습니다: ${outDir}`);
  process.exit(1);
}

const RELOAD_BODY = `// 예전 index.html을 캐시한 브라우저가 지워진 파일을 부를 때 한 번 새로고침해 새 index.html을 받게 한다 (#234)
(() => {
  // 캐시는 주소마다 따로 있으므로 새로고침 기록도 주소마다 둔다
  const key = 'stale-build-reload:' + location.pathname;
  let canReload = false;
  try {
    canReload = sessionStorage.getItem(key) === null;
    if (canReload) sessionStorage.setItem(key, '1');
  } catch {
    canReload = false; // 기록을 못 남기면 반복을 막을 수 없으므로 자동 새로고침하지 않는다
  }
  if (canReload) {
    location.reload();
    return;
  }
  // 이미 새로고침했는데도 예전 화면이면 빈 화면 대신 직접 새로고침하도록 안내한다
  if (document.getElementById('stale-build-notice')) return;
  const box = document.createElement('div');
  box.id = 'stale-build-notice';
  box.setAttribute('role', 'alert');
  box.style.cssText =
    'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;padding:16px;border-radius:12px;' +
    'background:#111;color:#fff;font:16px/1.5 system-ui,sans-serif;display:flex;gap:12px;align-items:center;justify-content:space-between';
  box.textContent = '새 버전이 배포되었습니다. 새로고침해 주세요.';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '새로고침';
  button.style.cssText = 'padding:8px 16px;border:0;border-radius:8px;background:#fff;color:#111;font:inherit;cursor:pointer';
  button.addEventListener('click', () => location.reload());
  box.append(button);
  (document.body || document.documentElement).append(box);
})();
export default function StaleBuild() {
  return null;
}
`;

const IDENT = /^[A-Za-z_$][\w$]*$/;

function exportNames(source, file) {
  // Vite(Rollup) 출력의 마지막 export{a as B,c as d} 목록에서 바깥 이름만 뽑는다
  const blocks = [...source.matchAll(/export\s*\{([^}]*)\}/g)];
  if (blocks.length === 0) return [];
  const names = blocks
    .at(-1)[1]
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (part.includes(' as ') ? part.split(' as ')[1].trim() : part));
  for (const name of names) {
    if (name !== 'default' && !IDENT.test(name))
      throw new Error(`${file}: 처리할 수 없는 export 이름 ${name}`);
  }
  return [...new Set(names.filter((name) => name !== 'default'))];
}

const list = fs
  .readFileSync(listFile, 'utf8')
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean);

fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
let js = 0;
let css = 0;
for (const file of list) {
  if (!/^assets\/[^/]+\.(js|css)$/.test(file))
    throw new Error(`목록에 assets/*.js, assets/*.css 가 아닌 항목: ${file}`);
  const out = path.join(outDir, file);
  if (file.endsWith('.css')) {
    fs.writeFileSync(out, '');
    css++;
    continue;
  }
  const original = path.join(distDir, file);
  if (!fs.existsSync(original))
    throw new Error(`예전 빌드에 없는 파일: ${file} (빌드가 맞는지 확인)`);
  const names = exportNames(fs.readFileSync(original, 'utf8'), file);
  const extra = names.length
    ? `export const ${names.map((n) => `${n} = void 0`).join(', ')};\n`
    : '';
  fs.writeFileSync(out, RELOAD_BODY + extra);
  js++;
}
console.log(`만든 파일: JS ${js}개, CSS ${css}개 (목록 ${list.length}줄)`);
if (js + css !== list.length) process.exit(1);
