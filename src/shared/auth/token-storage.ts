const ACCESS_TOKEN_KEY = 'access_token';

// 로컬 초안을 사람별로 나누려고 JWT의 sub만 읽음. 서명 검증은 서버 몫이라 여기서는 하지 않음
const readUserId = (token: string | null): string | null => {
  try {
    const payload = token?.split('.')[1];
    if (!payload) {
      return null;
    }
    // JWT는 base64url이라 atob에 넣기 전에 문자와 패딩을 되돌려야 함
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const { sub } = JSON.parse(atob(padded)) as { sub?: unknown };
    const id = typeof sub === 'number' ? String(sub) : sub;
    return typeof id === 'string' && /^\w+$/.test(id) ? id : null;
  } catch {
    return null;
  }
};

export const tokenStorage = {
  // 보내는 토큰 문자열에서 계정을 바로 읽어, 읽는 시점 사이에 저장소가 바뀌어도 어긋나지 않게 함
  getUserIdOf: readUserId,
  getUserId: () => readUserId(localStorage.getItem(ACCESS_TOKEN_KEY)),
  get: () => localStorage.getItem(ACCESS_TOKEN_KEY),
  set: (token: string) => localStorage.setItem(ACCESS_TOKEN_KEY, token),
  remove: () => localStorage.removeItem(ACCESS_TOKEN_KEY),
};
