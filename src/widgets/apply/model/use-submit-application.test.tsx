import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { AccountChangedError } from '@/shared/api/client';
import { submitApplication } from '@/shared/api/recruitment';

import { useSubmitApplication } from './use-submit-application';

const navigate = vi.hoisted(() => vi.fn());

vi.mock('@/shared/api/recruitment');
vi.mock('react-router', () => ({ useNavigate: () => navigate }));

const form = {} as Parameters<typeof submitApplication>[1];
const alertMock = vi.fn();

const renderSubmit = (onSubmitted?: () => void) => {
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useSubmitApplication(5, '1', onSubmitted), { wrapper });
};

beforeEach(() => {
  alertMock.mockReset();
  navigate.mockReset();
  vi.mocked(submitApplication).mockReset();
  vi.stubGlobal('alert', alertMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useSubmitApplication', () => {
  it('공고 ID와 계정을 넘겨 제출한다', async () => {
    vi.mocked(submitApplication).mockResolvedValue({} as never);
    const { result } = renderSubmit();

    result.current.mutate(form);

    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(submitApplication).toHaveBeenCalledWith(5, form, '1');
  });

  it('성공하면 onSubmitted, alert, navigate 순서로 실행한다', async () => {
    vi.mocked(submitApplication).mockResolvedValue({} as never);
    const order: string[] = [];
    alertMock.mockImplementation(() => order.push('alert'));
    navigate.mockImplementation(() => order.push('navigate'));
    const { result } = renderSubmit(() => order.push('onSubmitted'));

    result.current.mutate(form);

    await waitFor(() => expect(order).toEqual(['onSubmitted', 'alert', 'navigate']));
    expect(alertMock).toHaveBeenCalledWith('지원서 제출이 성공적으로 완료되었습니다.');
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('AccountChangedError이면 alert를 띄우지 않는다', async () => {
    vi.mocked(submitApplication).mockRejectedValue(new AccountChangedError());
    const { result } = renderSubmit();

    result.current.mutate(form);

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(alertMock).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('그 밖의 오류이면 실패 alert를 띄우고 이동하지 않는다', async () => {
    vi.mocked(submitApplication).mockRejectedValue(new Error('500'));
    const { result } = renderSubmit();

    result.current.mutate(form);

    await waitFor(() => expect(alertMock).toHaveBeenCalledWith('지원서 제출에 실패했습니다.'));
    expect(navigate).not.toHaveBeenCalled();
  });
});
