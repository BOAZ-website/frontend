// 로그아웃 때 features가 지원서 초안을 지워야 하는데 features는 widgets를 import할 수 없어 키 규칙을 shared에 둠
export const DRAFT_KEY_PREFIX = 'boaz-apply-draft-';

export const removeLocalStorageKeys = (match: (key: string) => boolean): void => {
  try {
    // 삭제하면 인덱스가 밀리므로 키를 먼저 모은 뒤 지운다.
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && match(key)) {
        keys.push(key);
      }
    }
    keys.forEach((key) => localStorage.removeItem(key));
  } catch {
    // 저장소를 쓸 수 없으면 지울 것도 없음
  }
};

export const clearAllLocalDrafts = (): void =>
  removeLocalStorageKeys((key) => key.startsWith(DRAFT_KEY_PREFIX));
