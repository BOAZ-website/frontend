import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { initChunkReload, tryReload } from '@/shared/lib/chunk-reload';

import App from './App';

// 빌드된 진입 파일 주소(index-<hash>.js)라 배포마다 달라진다
initChunkReload(import.meta.url);

// 배포 전에 열린 탭은 이미 지워진 옛 chunk를 찾는다. 새로고침해 새 index.html을 받게 한다.
// 새로고침이 시작된 경우에만 오류를 막고, 오프라인이거나 이미 시도한 빌드면 오류 화면을 보인다.
window.addEventListener('vite:preloadError', (event) => {
  if (tryReload()) {
    event.preventDefault();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
