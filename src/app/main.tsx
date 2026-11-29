import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';

const CHUNK_RELOAD_KEY = 'chunk-reload-build';

// 배포 전에 열린 탭은 이미 지워진 옛 chunk를 찾는다. 새로고침해 새 index.html을 받게 한다.
window.addEventListener('vite:preloadError', (event) => {
  // 네트워크가 끊긴 실패는 배포와 무관하므로, 빌드당 한 번뿐인 새로고침 기회를 쓰지 않는다
  if (!navigator.onLine) {
    return;
  }
  // 빌드된 진입 파일 주소(index-<hash>.js)라 배포마다 달라진다
  const currentBuild = import.meta.url;
  try {
    // 이 빌드에서 이미 새로고침했다면 다시 해도 같은 빌드가 오므로 오류 화면을 그대로 둔다
    if (sessionStorage.getItem(CHUNK_RELOAD_KEY) === currentBuild) {
      return;
    }
    sessionStorage.setItem(CHUNK_RELOAD_KEY, currentBuild);
  } catch {
    return; // sessionStorage를 못 쓰면 반복 방지를 보장할 수 없으므로 새로고침하지 않는다
  }
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
