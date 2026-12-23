import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';

import { AccountChangedError, instance } from './client';
import { getMyApplication, getQuestions, saveDraftApi, submitApplication } from './recruitment';

type Data = Parameters<typeof submitApplication>[1];

const token = `h.${btoa(JSON.stringify({ sub: '1' }))}.s`;
const data = { answers: [] } as unknown as Data;
const draft = {} as Parameters<typeof saveDraftApi>[1];
const tokenOf = (sub: string) => `h.${btoa(JSON.stringify({ sub }))}.s`;

let adapter: ReturnType<
  typeof vi.fn<(config: InternalAxiosRequestConfig) => Promise<AxiosResponse>>
>;

beforeEach(() => {
  adapter = vi.fn(async (config) => ({
    data: { data: { application_id: 9 } },
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  }));
  instance.defaults.adapter = adapter;
});

describe('submitApplication', () => {
  it('ownerId가 null이면 네트워크 요청 없이 AccountChangedError이다', async () => {
    localStorage.setItem('access_token', token);

    await expect(submitApplication(5, data, null)).rejects.toBeInstanceOf(AccountChangedError);
    expect(adapter).not.toHaveBeenCalled();
  });

  it('공고 ID를 넣은 주소로 POST하고 data를 돌려준다', async () => {
    localStorage.setItem('access_token', token);

    await expect(submitApplication(5, data, '1')).resolves.toEqual({ application_id: 9 });

    const config = adapter.mock.calls[0][0];
    expect(config.method).toBe('post');
    expect(config.url).toBe('api/v1/recruitment/5/applications');
    expect(JSON.parse(config.data)).toEqual(data);
  });

  it('소유자 ID와 저장된 토큰의 계정이 다르면 AccountChangedError이고 요청을 보내지 않는다', async () => {
    localStorage.setItem('access_token', tokenOf('2'));

    await expect(submitApplication(5, data, '1')).rejects.toBeInstanceOf(AccountChangedError);
    expect(adapter).not.toHaveBeenCalled();
  });
});

// 지원서 데이터를 다루는 함수는 모두 계정을 고정해 보내고, 주소의 {recruitmentId}를 치환한다
describe.each([
  [
    'getMyApplication',
    'get',
    'api/v1/recruitment/5/applications/me',
    (owner: string | null) => getMyApplication(5, owner),
  ],
  [
    'saveDraftApi',
    'put',
    'api/v1/recruitment/5/applications/draft',
    (owner: string | null) => saveDraftApi(5, draft, owner),
  ],
] as const)('%s', (_name, method, url, call) => {
  it('ownerId가 null이면 네트워크 요청 없이 AccountChangedError이다', async () => {
    localStorage.setItem('access_token', token);

    await expect(call(null)).rejects.toBeInstanceOf(AccountChangedError);
    expect(adapter).not.toHaveBeenCalled();
  });

  it('소유자 ID와 토큰의 계정이 다르면 요청을 보내지 않는다', async () => {
    localStorage.setItem('access_token', tokenOf('2'));

    await expect(call('1')).rejects.toBeInstanceOf(AccountChangedError);
    expect(adapter).not.toHaveBeenCalled();
  });

  it('공고 ID를 넣은 주소로 요청한다', async () => {
    localStorage.setItem('access_token', token);

    await call('1');

    const config = adapter.mock.calls[0][0];
    expect(config.method).toBe(method);
    expect(config.url).toBe(url);
  });
});

// 질문 목록은 공개 데이터라 계정 없이도 요청한다
describe('getQuestions', () => {
  it('토큰이 없어도 공고 ID와 트랙을 쿼리로 보낸다', async () => {
    await getQuestions(5, 'DATA_ANALYSIS' as never);

    const config = adapter.mock.calls[0][0];
    expect(config.url).toBe('api/v1/recruitment/questions');
    expect(config.params).toEqual({ recruitmentId: 5, track: 'DATA_ANALYSIS' });
  });
});
