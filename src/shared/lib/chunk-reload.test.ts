const KEY = 'chunk-reload-build';

type ChunkReload = typeof import('./chunk-reload');

const load = async (build = 'build-A'): Promise<ChunkReload> => {
  vi.resetModules();
  const mod = await import('./chunk-reload');
  mod.initChunkReload(build);
  return mod;
};

const originalLocation = window.location;
let reload: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.spyOn(Navigator.prototype, 'onLine', 'get').mockReturnValue(true);
  // jsdom은 location.reload를 구현하지 않아 "Not implemented: navigation" 경고가 나므로 막아 두고 호출 여부를 검증함
  reload = vi.fn();
  Object.defineProperty(window, 'location', {
    value: { ...originalLocation, pathname: originalLocation.pathname, reload },
    configurable: true,
  });
});

afterEach(() => {
  Object.defineProperty(window, 'location', { value: originalLocation, configurable: true });
});

describe('isChunkLoadError', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://x/a.js',
    'error loading dynamically imported module: https://x/a.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/a.css',
  ])('브라우저 문구 "%s"는 chunk 오류다', async (message) => {
    const { isChunkLoadError } = await load();
    expect(isChunkLoadError(new TypeError(message))).toBe(true);
  });

  it('name이 ChunkLoadError이면 chunk 오류다', async () => {
    const { isChunkLoadError } = await load();
    const error = new Error('아무 문구');
    error.name = 'ChunkLoadError';
    expect(isChunkLoadError(error)).toBe(true);
  });

  it('일반 Error는 chunk 오류가 아니다', async () => {
    const { isChunkLoadError } = await load();
    expect(isChunkLoadError(new Error('boom'))).toBe(false);
  });

  it('Error가 아닌 값은 chunk 오류가 아니다', async () => {
    const { isChunkLoadError } = await load();
    expect(isChunkLoadError('Failed to fetch dynamically imported module')).toBe(false);
  });
});

describe('tryReload', () => {
  it('오프라인이면 false를 돌려주고 기록하지 않는다', async () => {
    vi.spyOn(Navigator.prototype, 'onLine', 'get').mockReturnValue(false);
    const { tryReload } = await load();

    expect(tryReload('/a')).toBe(false);
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it('첫 실패는 true를 돌려주고 빌드·경로·횟수를 기록한다', async () => {
    const { tryReload } = await load();

    expect(tryReload('/a')).toBe(true);
    expect(sessionStorage.getItem(KEY)).toBe('build-A\n/a\n1');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('새로고침한 페이지가 아직 열리지 않았으면 false이고 기록을 바꾸지 않는다', async () => {
    sessionStorage.setItem(KEY, 'build-A\n/a\n1');
    const { tryReload } = await load();

    expect(tryReload('/a')).toBe(false);
    expect(sessionStorage.getItem(KEY)).toBe('build-A\n/a\n1');
    expect(reload).not.toHaveBeenCalled();
  });

  it('markPageLoaded로 그 페이지가 열린 뒤에는 다시 허용하고 횟수를 2로 올린다', async () => {
    sessionStorage.setItem(KEY, 'build-A\n/a\n1');
    const { tryReload, markPageLoaded } = await load();

    markPageLoaded('/a');

    expect(sessionStorage.getItem(KEY)).toBe('build-A\n\n1');
    expect(tryReload('/a')).toBe(true);
    expect(sessionStorage.getItem(KEY)).toBe('build-A\n/a\n2');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('다른 페이지가 열려도 실패한 페이지의 기록은 비우지 않는다', async () => {
    sessionStorage.setItem(KEY, 'build-A\n/a\n1');
    const { markPageLoaded } = await load();

    markPageLoaded('/other');

    expect(sessionStorage.getItem(KEY)).toBe('build-A\n/a\n1');
  });

  it('같은 빌드에서 3번째 시도는 false이다', async () => {
    sessionStorage.setItem(KEY, 'build-A\n\n2');
    const { tryReload } = await load();

    expect(tryReload('/a')).toBe(false);
    expect(sessionStorage.getItem(KEY)).toBe('build-A\n\n2');
    expect(reload).not.toHaveBeenCalled();
  });

  it('빌드가 바뀌면 횟수를 처음부터 센다', async () => {
    sessionStorage.setItem(KEY, 'build-A\n/a\n2');
    const { tryReload } = await load('build-B');

    expect(tryReload('/a')).toBe(true);
    expect(sessionStorage.getItem(KEY)).toBe('build-B\n/a\n1');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('횟수 칸이 없는 이전 형식 기록은 1회로 본다', async () => {
    sessionStorage.setItem(KEY, 'build-A\n');
    const { tryReload } = await load();

    expect(tryReload('/a')).toBe(true);
    expect(sessionStorage.getItem(KEY)).toBe('build-A\n/a\n2');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('이미 새로고침을 시작했으면 다시 호출해도 true이고 기록은 그대로다', async () => {
    const { tryReload } = await load();
    tryReload('/a');

    expect(tryReload('/b')).toBe(true);
    expect(sessionStorage.getItem(KEY)).toBe('build-A\n/a\n1');
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('loadPage', () => {
  it('chunk 오류가 아니면 오류를 그대로 던진다', async () => {
    const { loadPage } = await load();
    const error = new Error('boom');

    await expect(loadPage(() => Promise.reject(error))).rejects.toBe(error);
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it('chunk 오류이고 새로고침이 허용되면 끝나지 않는 Promise를 돌려주고 복구 기록을 남긴다', async () => {
    const { loadPage } = await load();
    const error = new TypeError('Failed to fetch dynamically imported module: https://x/a.js');
    const settled = vi.fn();

    loadPage(() => Promise.reject(error)).then(settled, settled);
    // 거부 처리와 then 핸들러가 모두 끝나도록 마이크로태스크를 충분히 비움
    for (let i = 0; i < 10; i++) {
      await Promise.resolve();
    }

    expect(settled).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(KEY)).toBe(`build-A\n${window.location.pathname}\n1`);
  });

  it('chunk 오류라도 새로고침이 막혀 있으면 원래 오류를 던지고 기록을 바꾸지 않는다', async () => {
    sessionStorage.setItem(KEY, 'build-A\n\n2');
    const { loadPage } = await load();
    const error = new TypeError('Failed to fetch dynamically imported module: https://x/a.js');

    await expect(loadPage(() => Promise.reject(error))).rejects.toBe(error);
    expect(sessionStorage.getItem(KEY)).toBe('build-A\n\n2');
    expect(reload).not.toHaveBeenCalled();
  });

  it('chunk 오류이고 오프라인이면 원래 오류를 던진다', async () => {
    vi.spyOn(Navigator.prototype, 'onLine', 'get').mockReturnValue(false);
    const { loadPage } = await load();
    const error = new TypeError('Importing a module script failed.');

    await expect(loadPage(() => Promise.reject(error))).rejects.toBe(error);
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it('성공하면 모듈을 돌려주고 새로고침 기록의 경로 칸을 비운다', async () => {
    sessionStorage.setItem(KEY, `build-A\n${window.location.pathname}\n1`);
    const { loadPage } = await load();
    const module = { default: 'page' };

    await expect(loadPage(() => Promise.resolve(module))).resolves.toBe(module);
    expect(sessionStorage.getItem(KEY)).toBe('build-A\n\n1');
  });
});
