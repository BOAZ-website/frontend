import axios from 'axios';

import { tokenStorage } from '@/shared/auth/token-storage';

declare module 'axios' {
  interface AxiosRequestConfig {
    // 호출자가 명시하는 요청 주인. 지원서 데이터 요청은 화면이 고정한 계정을 직접 넘김
    _ownerId?: string | null;
    // true이면 주인을 알 수 없을 때(null) 보내지 않음. 지원서 데이터가 계정 식별 없이 나가지 않게 함
    _ownerRequired?: boolean;
  }
  interface InternalAxiosRequestConfig {
    // 요청을 만든 시점의 로그인 계정. 키가 없으면 아직 고정 전, null이면 비로그인으로 고정
    _ownerId?: string | null;
    _ownerRequired?: boolean;
  }
}

// 요청을 만든 뒤 다른 계정으로 바뀌어 보내지 않았음을 알림. 로그아웃·세션 만료와 구분하려고 별도 클래스로 둠
export class AccountChangedError extends Error {
  constructor() {
    super('요청을 만든 계정과 현재 로그인 계정이 달라 요청을 보내지 않았습니다.');
    this.name = 'AccountChangedError';
  }
}

// 토큰 갱신에 실패해 세션이 끝났음을 알리는 window 이벤트
export const AUTH_EXPIRED_EVENT = 'auth:expired';

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const instance = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

/**
 * 개발 서버(pnpm dev)에서 VITE_API_BASE_URL이 없을 때만 임시 API(mock/)가 응답한다.
 * pnpm build(mode production)에서는 두 조건이 모두 false라 이 분기와 mock/ 코드가 번들에서 빠진다.
 * NODE_ENV=development로 빌드해도 MODE가 production이면 켜지지 않는다.
 * TODO: 백엔드 개발 서버로 확인할 수 있게 되면 mock/ 폴더와 함께 삭제
 */
export const IS_MOCK_API =
  import.meta.env.DEV && import.meta.env.MODE === 'development' && !BASE_URL;

if (IS_MOCK_API) {
  instance.defaults.adapter = async (config) => {
    const { mockAdapter } = await import('./mock/mock-adapter');
    return mockAdapter(config);
  };
}

instance.interceptors.request.use((config) => {
  // 토큰을 한 번만 읽어 계정 비교와 헤더에 같은 값을 씀
  const token = tokenStorage.get();
  const tokenOwner = tokenStorage.getUserIdOf(token);
  // 처음 만들 때 계정을 고정하고, 재시도를 포함해 매번 보내기 직전에 현재 계정과 비교함
  if (!('_ownerId' in config)) {
    config._ownerId = tokenOwner;
  }
  if (config._ownerRequired && config._ownerId == null) {
    return Promise.reject(new AccountChangedError());
  }
  if (config._ownerId != null && tokenOwner !== config._ownerId) {
    return Promise.reject(new AccountChangedError());
  }
  const isRefreshEndpoint = config.url?.includes('/auth/user/refresh');
  if (token && !isRefreshEndpoint) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

const flushQueue = (token: string | null, error: unknown = null) => {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (token) {
      resolve(token);
    } else {
      reject(error);
    }
  });
  pendingQueue = [];
};

instance.interceptors.response.use(
  (response) => response,
  async (error) => {
    // 요청 인터셉터가 막은 오류(계정 변경)는 config가 없어 아래 재시도 처리를 거치지 않고 그대로 넘김
    if (error instanceof AccountChangedError || !error?.config) {
      return Promise.reject(error);
    }
    const originalRequest = error.config;

    const isAuthEndpoint =
      originalRequest.url?.includes('/auth/user/refresh') ||
      originalRequest.url?.includes('/auth/user/logout');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      // 소유자가 있는 요청만 비교함. 이 검사는 토큰을 지우는 refresh 실패 처리 밖에 둠
      const ownerId: string | null = originalRequest._ownerId ?? null;
      const isOwnerChanged = () => ownerId !== null && tokenStorage.getUserId() !== ownerId;

      // 다른 계정이 된 뒤에는 새 토큰을 받아도 원래 요청을 보낼 수 없으므로 갱신하지 않음
      if (isOwnerChanged()) {
        return Promise.reject(new AccountChangedError());
      }

      // 토큰이 없으면 갱신할 세션이 없음. 다른 탭에서 로그아웃했을 수 있어 로그인 표시만 맞춤
      if (!tokenStorage.get()) {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((token) => {
          if (isOwnerChanged()) {
            throw new AccountChangedError();
          }
          originalRequest.headers['Authorization'] = `Bearer ${token}`;
          return instance(originalRequest);
        });
      }

      isRefreshing = true;
      // 갱신을 시작한 세션. 갱신 중 다른 탭에서 세션이 바뀌면 결과를 이 세션에 반영하지 않음
      const startToken = tokenStorage.get();

      try {
        const response = await instance.post<{ data: { access_token: string } }>(
          '/api/v1/auth/user/refresh'
        );
        const newToken = response.data.data.access_token;
        const startUser = tokenStorage.getUserIdOf(startToken);
        if (
          tokenStorage.get() !== startToken ||
          (startUser !== null && tokenStorage.getUserIdOf(newToken) !== startUser)
        ) {
          const changed = new AccountChangedError();
          flushQueue(null, changed);
          return Promise.reject(changed);
        }
        tokenStorage.set(newToken);
        flushQueue(newToken);
      } catch (refreshError) {
        flushQueue(null, refreshError);
        // 다른 세션으로 바뀐 뒤의 실패라면 그 세션의 토큰을 지우거나 만료를 알리지 않음
        if (tokenStorage.get() === startToken) {
          tokenStorage.remove();

          // 페이지를 다시 읽지 않아 공개 화면은 그대로 남음. /apply는 ProtectedRoute가 홈으로 보냄
          window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
        }

        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }

      // 갱신된 토큰의 계정이 원래 요청의 계정과 다르면 보내지 않음
      if (isOwnerChanged()) {
        return Promise.reject(new AccountChangedError());
      }
      originalRequest.headers['Authorization'] = `Bearer ${tokenStorage.get()}`;
      return instance(originalRequest);
    }

    return Promise.reject(error);
  }
);

export const get = async <T>(...args: Parameters<typeof instance.get>): Promise<T> => {
  const response = await instance.get<{ data: T }>(...args);
  return response.data.data;
};

export const post = async <T>(...args: Parameters<typeof instance.post>): Promise<T> => {
  const response = await instance.post<{ data: T }>(...args);
  return response.data.data;
};

export const put = async <T>(...args: Parameters<typeof instance.put>): Promise<T> => {
  const response = await instance.put<{ data: T }>(...args);
  return response.data.data;
};

export const patch = async <T>(...args: Parameters<typeof instance.patch>): Promise<T> => {
  const response = await instance.patch<{ data: T }>(...args);
  return response.data.data;
};

export const del = async <T>(...args: Parameters<typeof instance.delete>): Promise<T> => {
  const response = await instance.delete<{ data: T }>(...args);
  return response.data.data;
};
