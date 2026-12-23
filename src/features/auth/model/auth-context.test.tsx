import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';

import { DRAFT_KEY_PREFIX } from '@/shared/auth/local-draft-storage';
import { tokenStorage } from '@/shared/auth/token-storage';

import { AuthProvider, useAuth } from './auth-context';

const Status = () => <p>{useAuth().isLoggedIn ? '로그인' : '로그아웃'}</p>;

it('만료 이벤트를 받으면 로그아웃으로 표시하고 로컬 초안은 남기되 내 정보 캐시는 지운다', () => {
  tokenStorage.set('token');
  localStorage.setItem(`${DRAFT_KEY_PREFIX}test`, 'draft');
  const queryClient = new QueryClient();
  queryClient.setQueryData(['user', 'me'], { name: '이전 사용자' });
  const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Status />
      </AuthProvider>
    </QueryClientProvider>
  );
  expect(screen.getByText('로그인')).toBeInTheDocument();

  act(() => {
    window.dispatchEvent(new Event('auth:expired'));
  });

  expect(screen.getByText('로그아웃')).toBeInTheDocument();
  expect(localStorage.getItem(`${DRAFT_KEY_PREFIX}test`)).toBe('draft');
  expect(removeItem).not.toHaveBeenCalled();
  expect(queryClient.getQueryData(['user', 'me'])).toBeUndefined();
});
