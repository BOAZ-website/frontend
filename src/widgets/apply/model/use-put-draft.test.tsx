import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';

import { saveDraftApi } from '@/shared/api/recruitment';
import type { DraftRequest } from '@/shared/api/types';
import { tokenStorage } from '@/shared/auth/token-storage';

import { usePutDraft } from './use-put-draft';

vi.mock('@/shared/api/recruitment');
vi.mock('@/shared/api/client', () => ({
  IS_MOCK_API: false,
  instance: { defaults: { baseURL: 'https://api.test/' } },
}));

const SYNC_INTERVAL_MS = 15000;
const OWNER = '1';
const draftOf = (name: string) => ({ name }) as unknown as DraftRequest;
const A = draftOf('A');
const B = draftOf('B');

const fetchMock = vi.fn();

const createDeferred = () => {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<{ applicant_id: number }>((res, rej) => {
    resolve = () => res({ applicant_id: 1 });
    reject = rej;
  });
  return { promise, resolve, reject };
};

const renderPutDraft = (draft: DraftRequest) => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(
    (props: { draft: DraftRequest }) =>
      usePutDraft({ recruitmentId: 5, draft: props.draft, enabled: true, ownerId: OWNER }),
    { wrapper, initialProps: { draft } }
  );
};

const tick = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const leavePage = () => act(() => void window.dispatchEvent(new Event('pagehide')));
const flushedBodies = () =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string));

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset().mockResolvedValue(new Response());
  vi.stubGlobal('fetch', fetchMock);
  vi.mocked(saveDraftApi).mockReset().mockResolvedValue({ applicant_id: 1 });
  vi.spyOn(tokenStorage, 'get').mockReturnValue('token');
  vi.spyOn(tokenStorage, 'getUserId').mockReturnValue(OWNER);
  vi.spyOn(tokenStorage, 'getUserIdOf').mockReturnValue(OWNER);
});

afterEach(async () => {
  // 모듈에 남은 저장 추적(최대 60초)을 비워 다음 테스트에 영향을 주지 않게 함
  await vi.advanceTimersByTimeAsync(60000);
  vi.useRealTimers();
});

describe('usePutDraft 주기 저장', () => {
  it('15초마다 저장하고, 저장한 내용과 같으면 다시 보내지 않는다', async () => {
    const { rerender } = renderPutDraft(A);

    await tick(SYNC_INTERVAL_MS);
    await tick(SYNC_INTERVAL_MS);
    expect(saveDraftApi).toHaveBeenCalledTimes(1);

    rerender({ draft: B });
    await tick(SYNC_INTERVAL_MS);
    expect(saveDraftApi).toHaveBeenCalledTimes(2);
    expect(saveDraftApi).toHaveBeenLastCalledWith(5, B, OWNER);
  });

  it('앞선 저장이 끝나지 않았으면 새 저장을 보내지 않는다', async () => {
    const save = createDeferred();
    vi.mocked(saveDraftApi).mockReturnValueOnce(save.promise);
    const { rerender } = renderPutDraft(A);

    await tick(SYNC_INTERVAL_MS);
    rerender({ draft: B });
    await tick(SYNC_INTERVAL_MS);
    expect(saveDraftApi).toHaveBeenCalledTimes(1);

    save.resolve();
    await tick(SYNC_INTERVAL_MS);
    expect(saveDraftApi).toHaveBeenLastCalledWith(5, B, OWNER);
  });

  it('다른 탭에서 계정이 바뀌면 저장도 이탈 전송도 하지 않는다', async () => {
    vi.mocked(tokenStorage.getUserId).mockReturnValue('2');
    vi.mocked(tokenStorage.getUserIdOf).mockReturnValue('2');
    renderPutDraft(A);

    await tick(SYNC_INTERVAL_MS);
    leavePage();

    expect(saveDraftApi).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('usePutDraft 이탈 저장', () => {
  it('저장하지 않은 내용을 keepalive로 한 번만 보낸다', () => {
    renderPutDraft(A);

    leavePage();
    leavePage();

    expect(flushedBodies()).toEqual([A]);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'PUT', keepalive: true });
  });

  it('이미 저장한 내용이면 보내지 않는다', async () => {
    renderPutDraft(A);
    await tick(SYNC_INTERVAL_MS);

    leavePage();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('B를 저장하는 중에 A로 되돌리고 떠나면 A를 보낸다', async () => {
    const { rerender } = renderPutDraft(A);
    await tick(SYNC_INTERVAL_MS);

    const save = createDeferred();
    vi.mocked(saveDraftApi).mockReturnValueOnce(save.promise);
    rerender({ draft: B });
    await tick(SYNC_INTERVAL_MS);
    rerender({ draft: A });
    leavePage();

    expect(flushedBodies()).toEqual([A]);
    save.resolve();
  });

  it('B 저장이 실패한 뒤 A로 되돌리면 A를 다시 저장한다', async () => {
    const { rerender } = renderPutDraft(A);
    await tick(SYNC_INTERVAL_MS);

    // 응답만 실패하고 서버에는 B가 저장됐을 수 있음
    vi.mocked(saveDraftApi).mockRejectedValueOnce(new Error('timeout'));
    rerender({ draft: B });
    await tick(SYNC_INTERVAL_MS);
    rerender({ draft: A });
    await tick(SYNC_INTERVAL_MS);

    expect(saveDraftApi).toHaveBeenCalledTimes(3);
    expect(saveDraftApi).toHaveBeenLastCalledWith(5, A, OWNER);
  });
});

describe('usePutDraft 제출 전 대기', () => {
  it('진행 중인 저장이 끝나면 true를 주고, 그동안 새 저장을 보내지 않는다', async () => {
    const save = createDeferred();
    vi.mocked(saveDraftApi).mockReturnValueOnce(save.promise);
    const { result, rerender } = renderPutDraft(A);
    await tick(SYNC_INTERVAL_MS);

    const waiting = result.current.pauseAndWaitForDraft();
    rerender({ draft: B });
    leavePage();
    save.resolve();

    await expect(waiting).resolves.toBe(true);
    await tick(SYNC_INTERVAL_MS);
    expect(saveDraftApi).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('10초 안에 끝나지 않으면 false를 준다', async () => {
    const save = createDeferred();
    vi.mocked(saveDraftApi).mockReturnValueOnce(save.promise);
    const { result } = renderPutDraft(A);
    await tick(SYNC_INTERVAL_MS);

    const waiting = result.current.pauseAndWaitForDraft();
    await tick(10000);

    await expect(waiting).resolves.toBe(false);
    save.resolve();
  });

  it('제출이 실패해 다시 켜면 저장을 이어간다', async () => {
    const { result } = renderPutDraft(A);
    await result.current.pauseAndWaitForDraft();
    result.current.resumeDraft();

    await tick(SYNC_INTERVAL_MS);

    expect(saveDraftApi).toHaveBeenCalledTimes(1);
  });
});
