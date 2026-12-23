import { createContext, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { AUTH_EXPIRED_EVENT } from '@/shared/api/client';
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

  // 세션 만료는 logout()과 달리 로컬 초안을 지우지 않음(서버 초안이 없으면 다시 로그인할 때 복원됨)
  useEffect(() => {
    const handleExpired = () => {
      setIsLoggedIn(false);
      // 키에 계정이 없어 남겨 두면 다음 로그인 사용자에게 이전 이름이 보일 수 있음
      queryClient.removeQueries({ queryKey: ['user', 'me'] });
    };
    // storage 이벤트는 다른 탭이 저장소를 바꿨을 때만 옴
    const handleStorage = () => {
      if (!tokenStorage.get()) {
        handleExpired();
      }
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
      window.removeEventListener('storage', handleStorage);
    };
  }, [queryClient]);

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
