import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';

import { AccountChangedError, instance } from './client';
import { submitApplication } from './recruitment';

type Data = Parameters<typeof submitApplication>[1];

const token = `h.${btoa(JSON.stringify({ sub: '1' }))}.s`;
const data = { answers: [] } as unknown as Data;

let adapter: ReturnType<
  typeof vi.fn<(config: InternalAxiosRequestConfig) => Promise<AxiosResponse>>
>;

beforeEach(() => {
  localStorage.clear();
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
});
