import { createContext, useContext, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { clearAllLocalDrafts } from '@/shared/auth/local-draft-storage';
import { tokenStorage } from '@/shared/auth/token-storage';

interface AuthContextValue {
  isLoggedIn: boolean;
  isLoginOpen: boolean;
  login: (token: string) => void;
  logout: () => void;
  openLogin: () => void;
  closeLogin: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const [isLoggedIn, setIsLoggedIn] = useState(() => !!tokenStorage.get());
  const [isLoginOpen, setIsLoginOpen] = useState(false);

  const login = (token: string) => {
    tokenStorage.set(token);
    setIsLoggedIn(true);
    setIsLoginOpen(false);
  };

  const logout = () => {
    // 토큰을 지우면 초안 키의 사용자를 알 수 없으므로 먼저 지움
    clearAllLocalDrafts();
    tokenStorage.remove();
    // 내 지원서 조회 캐시가 남으면 다음 로그인 사용자에게 이전 사용자의 초안이 보일 수 있음
    queryClient.removeQueries({ queryKey: ['recruitment', 'my-application'] });
    setIsLoggedIn(false);
  };

  const openLogin = () => setIsLoginOpen(true);
  const closeLogin = () => setIsLoginOpen(false);

  return (
    <AuthContext.Provider value={{ isLoggedIn, isLoginOpen, login, logout, openLogin, closeLogin }}>
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth는 AuthProvider 내에서 사용해야 합니다.');
  }
  return context;
};
