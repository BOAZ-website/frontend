const KEY = 'chunk-reload-build';
// 빌드당 자동 새로고침 상한. 기회를 돌려받아도 이 횟수를 넘지 않는다
const MAX_RELOADS_PER_BUILD = 2;

let currentBuild = '';
let reloading = false;

// 빌드 식별자는 진입 파일(main.tsx)의 주소를 받아 쓴다. 공유 chunk는 배포 사이에 해시가 같을 수 있다.
export const initChunkReload = (build: string) => {
  currentBuild = build;
};

// 기록 형식: `${build}\n${실패한 페이지 경로}\n${이 빌드에서 새로고침한 횟수}`. 경로 칸은 그 페이지가 열리면 비운다
const readRecord = () => {
  const [build = '', path = '', count] = sessionStorage.getItem(KEY)?.split('\n') ?? [];
  // 횟수 칸이 없는 이전 형식 기록은 1회로 본다
  return { build, path, count: Number(count) || 1 };
};

// 새로고침을 시작했으면 true. 오프라인이면 기회를 쓰지 않는다.
// 같은 빌드에서는 앞서 새로고침한 페이지가 열린 뒤에만 다시 시도하고, 빌드당 MAX_RELOADS_PER_BUILD회를 넘지 않는다.
export const tryReload = (path: string): boolean => {
  if (reloading) {
    return true;
  }
  if (!navigator.onLine) {
    return false;
  }
  try {
    const record = readRecord();
    const used = record.build === currentBuild ? record.count : 0;
    // 새로고침한 페이지가 아직 열리지 않았으면 다시 해도 같은 빌드가 오므로 오류 화면을 그대로 둔다
    if (used >= MAX_RELOADS_PER_BUILD || (used > 0 && record.path)) {
      return false;
    }
    // 실패한 페이지 경로도 함께 남긴다. 로딩 중 다른 페이지로 옮겨도 import를 시작한 경로를 쓴다
    sessionStorage.setItem(KEY, `${currentBuild}\n${path}\n${used + 1}`);
  } catch {
    return false; // sessionStorage를 못 쓰면 반복 방지를 보장할 수 없으므로 새로고침하지 않는다
  }
  reloading = true;
  window.location.reload();
  return true;
};

// 새로고침을 일으킨 바로 그 페이지를 정상으로 받았을 때만 경로 칸을 비운다(횟수는 남긴다).
// 다른 정상 페이지를 열어도 비우지 않으므로, 계속 실패하는 페이지가 새로고침을 반복하지 않는다.
// 연결이 안 된 채 기회를 썼더라도 연결 뒤 그 페이지가 열리면 기회가 돌아온다(상한 안에서).
export const markPageLoaded = (path: string) => {
  try {
    const record = readRecord();
    if (record.build === currentBuild && record.path === path) {
      sessionStorage.setItem(KEY, `${record.build}\n\n${record.count}`);
    }
  } catch {
    // sessionStorage를 못 쓰면 지울 기록도 없다
  }
};

const never = () => new Promise<never>(() => {});

// lazy import를 감싸 chunk 실패 시 오류 화면 대신 새로고침을 기다린다(Suspense fallback 유지).
// 기록에는 완료 시점이 아니라 import를 시작한 시점의 경로를 쓴다. 로딩 중 이동하면 두 값이 다르다.
// Vite의 preload 실패(vite:preloadError, CSS만 실패한 경우 포함)는 막지 않으므로 이 import의 실패로 들어와 여기서 함께 처리한다.
// 페이지 코드의 일반 오류도 같은 경로로 오므로, chunk 오류일 때만 새로고침한다.
export const loadPage = <T>(factory: () => Promise<{ default: T }>) => {
  const path = window.location.pathname;
  return factory().then(
    (module) => {
      if (reloading) {
        return never();
      }
      markPageLoaded(path);
      return module;
    },
    (error: unknown) => {
      if (isChunkLoadError(error) && tryReload(path)) {
        return never();
      }
      throw error;
    }
  );
};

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
