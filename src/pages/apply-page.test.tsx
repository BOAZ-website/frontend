import { StrictMode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router';

import { getMyApplication } from '@/shared/api/recruitment';

import ApplyPage from './apply-page';

vi.mock('@/shared/api/recruitment');
vi.mock('@/widgets/recruiting/api/recruitment');
vi.mock('@/shared/queries/use-recruitment-deadline', () => ({
  useRecruitmentDeadline: () => ({ data: { recruitment_id: 5 }, isError: false }),
}));
vi.mock('@/shared/queries/use-recruitment-status', () => ({
  useRecruitmentStatus: () => ({ data: { is_active: true, term: 29 } }),
}));

it('이미 제출한 사람(403)에게는 한 번만 알리고 홈으로 보낸다', async () => {
  const alertMock = vi.fn();
  vi.stubGlobal('alert', alertMock);
  vi.stubGlobal('scrollTo', vi.fn());
  vi.mocked(getMyApplication).mockRejectedValue(
    new AxiosError('403', undefined, undefined, null, { status: 403 } as AxiosResponse)
  );

  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/apply']}>
          <Routes>
            <Route path="/" element={<p>홈</p>} />
            <Route path="/apply" element={<ApplyPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </StrictMode>
  );

  expect(await screen.findByText('홈')).toBeInTheDocument();
  expect(alertMock.mock.calls).toEqual([['이미 제출된 지원서가 있습니다.']]);
});
