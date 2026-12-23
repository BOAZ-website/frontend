import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { initChunkReload } from '@/shared/lib/chunk-reload';

import App from './App';

// 빌드된 진입 파일 주소(index-<hash>.js)라 배포마다 달라진다
initChunkReload(import.meta.url);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
