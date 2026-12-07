const KEY = 'chunk-reload-build';

let currentBuild = '';
let reloading = false;

// 빌드 식별자는 진입 파일(main.tsx)의 주소를 받아 쓴다. 공유 chunk는 배포 사이에 해시가 같을 수 있다.
export const initChunkReload = (build: string) => {
  currentBuild = build;
};

// 새로고침을 시작했으면 true. 빌드당 한 번만 시도하고, 오프라인이면 기회를 쓰지 않는다.
export const tryReload = (): boolean => {
  if (reloading) {
    return true;
  }
  if (!navigator.onLine) {
    return false;
  }
  try {
    // 이 빌드에서 이미 새로고침했다면 다시 해도 같은 빌드가 오므로 오류 화면을 그대로 둔다
    if (sessionStorage.getItem(KEY) === currentBuild) {
      return false;
    }
    sessionStorage.setItem(KEY, currentBuild);
  } catch {
    return false; // sessionStorage를 못 쓰면 반복 방지를 보장할 수 없으므로 새로고침하지 않는다
  }
  reloading = true;
  window.location.reload();
  return true;
};

// 페이지 chunk를 정상으로 받았으면 기록을 지운다. 계속 실패하는 chunk는 지우지 못하므로 무한 새로고침은 없다.
export const markPageLoaded = () => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // sessionStorage를 못 쓰면 지울 기록도 없다
  }
};

const never = () => new Promise<never>(() => {});

// lazy import를 감싸 chunk 실패 시 오류 화면 대신 새로고침을 기다린다(Suspense fallback 유지).
export const loadPage = <T>(factory: () => Promise<{ default: T }>) =>
  factory().then(
    (module) => {
      // preventDefault된 preloadError는 undefined로 resolve되므로 새로고침이 끝날 때까지 대기한다
      if (reloading || !module) {
        return never();
      }
      markPageLoaded();
      return module;
    },
    (error: unknown) => {
      if (tryReload()) {
        return never();
      }
      throw error;
    }
  );

// 브라우저별 동적 import 실패 문구와 Vite의 CSS 미리 불러오기 실패 문구
export const isChunkLoadError = (error: unknown): boolean => {
  if (!(error instanceof Error)) {
    return false;
  }
  return (
    error.name === 'ChunkLoadError' ||
    /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(
      error.message
    )
  );
};
