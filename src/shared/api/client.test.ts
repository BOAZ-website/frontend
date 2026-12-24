import { QueryClient } from '@tanstack/react-query';
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

import { shouldRetry } from './query-config';

type Client = typeof import('./client');
type Adapter = (config: InternalAxiosRequestConfig) => Promise<AxiosResponse>;

const MAX_ADAPTER_CALLS = 20;
const REFRESH_URL = '/api/v1/auth/user/refresh';

const tokenOf = (sub: string, tag = 's') => `h.${btoa(JSON.stringify({ sub }))}.${tag}`;
const OLD = tokenOf('1', 'old');
const NEW = tokenOf('1', 'new');

const ok = (config: InternalAxiosRequestConfig, data: unknown): AxiosResponse => ({
  data,
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
});

const failure = (config: InternalAxiosRequestConfig, status: number) =>
  new AxiosError(`status ${status}`, 'ERR_BAD_REQUEST', config, null, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config,
  });

const authOf = (config: InternalAxiosRequestConfig) => config.headers['Authorization'];
const isRefresh = (config: InternalAxiosRequestConfig) => config.url === REFRESH_URL;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let client: Client;
let adapter: ReturnType<typeof vi.fn<Adapter>>;

const setup = async (impl: Adapter) => {
  vi.resetModules();
  client = await import('./client');
  // 재시도 방지(_retry)가 깨지면 401 재시도가 끝없이 이어지므로, 호출 수가 넘으면 config 없는 오류로 끊음
  adapter = vi.fn<Adapter>(async (config) => {
    if (adapter.mock.calls.length > MAX_ADAPTER_CALLS) {
      throw new Error('어댑터 호출이 상한을 넘었다(재시도 폭주)');
    }
    return impl(config);
  });
  client.instance.defaults.adapter = adapter;
};

const callsTo = (url: string) => adapter.mock.calls.filter(([config]) => config.url === url);

// 옛 토큰으로 보내면 401, 새 토큰으로 보내면 성공. 갱신 요청은 새 토큰을 줌
const expiringServer: Adapter = async (config) => {
  if (isRefresh(config)) {
    return ok(config, { data: { access_token: NEW } });
  }
  if (authOf(config) === `Bearer ${NEW}`) {
    return ok(config, { data: 'ok' });
  }
  throw failure(config, 401);
};

describe('요청 헤더', () => {
  it('토큰이 있으면 Authorization Bearer를 붙인다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => ok(config, { data: 1 }));

    await client.get('/x');

    expect(authOf(adapter.mock.calls[0][0])).toBe(`Bearer ${OLD}`);
  });

  it('refresh 요청에는 붙이지 않는다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => ok(config, { data: 1 }));

    await client.instance.post(REFRESH_URL);

    expect(authOf(adapter.mock.calls[0][0])).toBeUndefined();
  });

  it('토큰이 없으면 Authorization을 붙이지 않는다', async () => {
    await setup(async (config) => ok(config, { data: 1 }));

    await client.get('/x');

    expect(authOf(adapter.mock.calls[0][0])).toBeUndefined();
  });
});

describe('계정 확인', () => {
  it('_ownerRequired인데 토큰이 없으면 AccountChangedError이고 요청을 보내지 않는다', async () => {
    await setup(async (config) => ok(config, { data: 1 }));

    await expect(client.get('/x', { _ownerRequired: true })).rejects.toBeInstanceOf(
      client.AccountChangedError
    );
    expect(adapter).not.toHaveBeenCalled();
  });

  it('_ownerId와 현재 토큰의 계정이 다르면 AccountChangedError이고 요청을 보내지 않는다', async () => {
    localStorage.setItem('access_token', tokenOf('2'));
    await setup(async (config) => ok(config, { data: 1 }));

    await expect(client.get('/x', { _ownerId: '1' })).rejects.toBeInstanceOf(
      client.AccountChangedError
    );
    expect(adapter).not.toHaveBeenCalled();
  });

  it('_ownerId와 현재 토큰의 계정이 같으면 보낸다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => ok(config, { data: 1 }));

    await client.get('/x', { _ownerId: '1' });

    expect(adapter).toHaveBeenCalledTimes(1);
  });
});

describe('401 토큰 갱신', () => {
  it('refresh를 1회 호출하고 새 토큰을 저장한 뒤 새 헤더로 재시도한다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(expiringServer);

    await expect(client.get('/x')).resolves.toBe('ok');

    expect(callsTo(REFRESH_URL)).toHaveLength(1);
    expect(localStorage.getItem('access_token')).toBe(NEW);
    const sent = callsTo('/x');
    expect(sent).toHaveLength(2);
    expect(authOf(sent[1][0])).toBe(`Bearer ${NEW}`);
  });

  it('동시에 401이 나도 refresh는 1회이고 두 요청 모두 재시도한다', async () => {
    localStorage.setItem('access_token', OLD);
    let openGate!: () => void;
    const gate = new Promise<void>((resolve) => (openGate = resolve));
    await setup(async (config) => {
      if (isRefresh(config)) {
        await gate;
      }
      return expiringServer(config);
    });

    const results = Promise.all([client.get('/a'), client.get('/b')]);
    await vi.waitFor(() => expect(callsTo('/a').length + callsTo('/b').length).toBe(2));
    await flush();
    openGate();

    await expect(results).resolves.toEqual(['ok', 'ok']);
    expect(callsTo(REFRESH_URL)).toHaveLength(1);
    expect(callsTo('/a')).toHaveLength(2);
    expect(callsTo('/b')).toHaveLength(2);
  });

  it('refresh가 실패하면 토큰을 지우고 원 요청과 대기 요청을 모두 거부한다', async () => {
    localStorage.setItem('access_token', OLD);
    const refreshError = new Error('refresh down');
    let openGate!: () => void;
    const gate = new Promise<void>((resolve) => (openGate = resolve));
    await setup(async (config) => {
      if (isRefresh(config)) {
        await gate;
        throw refreshError;
      }
      throw failure(config, 401);
    });

    const first = client.get('/a');
    const second = client.get('/b');
    const settled = Promise.allSettled([first, second]);
    await vi.waitFor(() => expect(callsTo('/a').length + callsTo('/b').length).toBe(2));
    await flush();
    openGate();

    const [a, b] = await settled;
    expect(a).toMatchObject({ status: 'rejected', reason: refreshError });
    expect(b).toMatchObject({ status: 'rejected', reason: refreshError });
    expect(localStorage.getItem('access_token')).toBeNull();
  });

  it('refresh 중 다른 탭에서 토큰이 바뀌면 AccountChangedError이고 저장된 토큰을 덮지 않는다', async () => {
    localStorage.setItem('access_token', OLD);
    const otherTab = tokenOf('2');
    await setup(async (config) => {
      if (isRefresh(config)) {
        localStorage.setItem('access_token', otherTab);
        return ok(config, { data: { access_token: NEW } });
      }
      throw failure(config, 401);
    });

    await expect(client.get('/x')).rejects.toBeInstanceOf(client.AccountChangedError);

    expect(localStorage.getItem('access_token')).toBe(otherTab);
    expect(callsTo('/x')).toHaveLength(1);
  });

  it('401을 받은 시점에 이미 다른 계정이면 refresh 없이 AccountChangedError이다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => {
      localStorage.setItem('access_token', tokenOf('2'));
      throw failure(config, 401);
    });

    await expect(client.get('/x')).rejects.toBeInstanceOf(client.AccountChangedError);

    expect(callsTo(REFRESH_URL)).toHaveLength(0);
    expect(callsTo('/x')).toHaveLength(1);
  });

  it('대기하던 요청이 깨어났을 때 계정이 바뀌어 있으면 재시도하지 않는다', async () => {
    localStorage.setItem('access_token', OLD);
    let openGate!: () => void;
    const gate = new Promise<void>((resolve) => (openGate = resolve));
    await setup(async (config) => {
      if (isRefresh(config)) {
        await gate;
      }
      return expiringServer(config);
    });
    // 대기열에 들어간 요청(/b)의 계정 비교: 들어갈 때는 같은 계정, 깨어날 때는 다른 계정으로 돌려줌
    const { tokenStorage } = await import('@/shared/auth/token-storage');
    vi.spyOn(tokenStorage, 'getUserId').mockReturnValueOnce('1').mockReturnValueOnce('2');

    // /a는 계정을 고정하지 않아 갱신을 시작하고, /b는 계정 1로 고정해 대기열에 들어감
    const results = Promise.allSettled([
      client.get('/a', { _ownerId: null }),
      client.get('/b', { _ownerId: '1' }),
    ]);
    await vi.waitFor(() => expect(callsTo('/a').length + callsTo('/b').length).toBe(2));
    await flush();
    openGate();

    const [a, b] = await results;
    expect(a).toMatchObject({ status: 'fulfilled', value: 'ok' });
    expect(b).toMatchObject({ status: 'rejected' });
    expect((b as PromiseRejectedResult).reason).toBeInstanceOf(client.AccountChangedError);
    expect(callsTo('/b')).toHaveLength(1);
  });

  it('refresh로 받은 새 토큰의 계정이 원래 계정과 다르면 저장하지 않고 AccountChangedError이다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => {
      if (isRefresh(config)) {
        return ok(config, { data: { access_token: tokenOf('2') } });
      }
      throw failure(config, 401);
    });

    await expect(client.get('/x')).rejects.toBeInstanceOf(client.AccountChangedError);

    expect(localStorage.getItem('access_token')).toBe(OLD);
    expect(callsTo('/x')).toHaveLength(1);
  });

  it('refresh가 실패한 시점에 이미 다른 세션이면 그 세션의 토큰을 지우지 않는다', async () => {
    localStorage.setItem('access_token', OLD);
    const refreshError = new Error('refresh down');
    const otherTab = tokenOf('2');
    await setup(async (config) => {
      if (isRefresh(config)) {
        localStorage.setItem('access_token', otherTab);
        throw refreshError;
      }
      throw failure(config, 401);
    });

    await expect(client.get('/x')).rejects.toBe(refreshError);

    expect(localStorage.getItem('access_token')).toBe(otherTab);
  });

  it('로그아웃 요청이 401이어도 refresh를 시도하지 않는다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => {
      throw failure(config, 401);
    });

    await expect(client.instance.post('/api/v1/auth/user/logout')).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(callsTo(REFRESH_URL)).toHaveLength(0);
  });

  // location은 jsdom이 이동을 구현하지 않아 스텁으로 바꿔 이동하지 않음을 확인함
  it('refresh가 실패하면 토큰을 지우고 이동하지 않은 채 만료 이벤트를 1회 알린다', async () => {
    vi.stubEnv('DEV', false);
    vi.stubGlobal('location', { href: '/start' });
    const onExpired = vi.fn();
    window.addEventListener('auth:expired', onExpired);
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => {
      throw failure(config, 401);
    });

    await expect(client.get('/x')).rejects.toBeDefined();
    window.removeEventListener('auth:expired', onExpired);

    expect(localStorage.getItem('access_token')).toBeNull();
    expect(window.location.href).toBe('/start');
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('토큰이 없는 401은 갱신하지 않고 만료 이벤트만 알린다', async () => {
    const onExpired = vi.fn();
    window.addEventListener('auth:expired', onExpired);
    await setup(async (config) => {
      throw failure(config, 401);
    });

    await expect(client.get('/x')).rejects.toMatchObject({ response: { status: 401 } });
    window.removeEventListener('auth:expired', onExpired);

    expect(callsTo(REFRESH_URL)).toHaveLength(0);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('공개 GET은 갱신에 실패해도 토큰 없이 재시도해 성공한다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => {
      if (isRefresh(config) || authOf(config)) {
        throw failure(config, 401);
      }
      return ok(config, { data: 'public' });
    });
    const queryClient = new QueryClient();

    await expect(
      queryClient.fetchQuery({
        queryKey: ['public'],
        queryFn: () => client.get('/public'),
        retry: shouldRetry,
        retryDelay: 0,
      })
    ).resolves.toBe('public');

    expect(callsTo(REFRESH_URL)).toHaveLength(1);
    expect(callsTo('/public')).toHaveLength(2);
  });

  it('재시도 요청이 또 401이면 다시 재시도하지 않는다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => {
      if (isRefresh(config)) {
        return ok(config, { data: { access_token: NEW } });
      }
      throw failure(config, 401);
    });

    await expect(client.get('/x')).rejects.toMatchObject({ response: { status: 401 } });

    expect(callsTo(REFRESH_URL)).toHaveLength(1);
    expect(callsTo('/x')).toHaveLength(2);
  });

  it('refresh 자체가 401이어도 갱신을 반복하지 않는다', async () => {
    localStorage.setItem('access_token', OLD);
    await setup(async (config) => {
      throw failure(config, 401);
    });

    await expect(client.instance.post(REFRESH_URL)).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(callsTo(REFRESH_URL)).toHaveLength(1);
  });
});

describe('헬퍼', () => {
  it('get은 응답의 data.data를 돌려준다', async () => {
    await setup(async (config) => ok(config, { status: 'success', data: { id: 5 } }));

    await expect(client.get('/x')).resolves.toEqual({ id: 5 });
  });
});
