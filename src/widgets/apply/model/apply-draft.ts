import { IS_MOCK_API } from '@/shared/api/client';
import { tokenStorage } from '@/shared/auth/token-storage';

const DRAFT_KEY_PREFIX = 'boaz-apply-draft-';
// 사람 구분 없이 공고 ID만 쓰던 이전 키. 공용 PC에서 다른 사람 초안이 보이던 원인이라 지운다.
const LEGACY_DRAFT_KEY = /^boaz-apply-draft-(mock-)?\d+$/;

// 임시 API와 실제 API의 공고 ID가 같아도 같은 브라우저에서 초안이 섞이지 않게 임시 API일 때만 키를 나눈다.
// 로그인한 사람마다 키를 나눠 같은 브라우저를 쓰는 다른 사람에게 초안이 보이지 않게 한다. 사용자를 알 수 없으면 null.
const getDraftKey = (recruitmentId: number): string | null => {
  const userId = tokenStorage.getUserId();
  return userId
    ? `${DRAFT_KEY_PREFIX}${IS_MOCK_API ? 'mock-' : ''}u${userId}-${recruitmentId}`
    : null;
};

const removeKeys = (match: (key: string) => boolean) => {
  // 삭제하면 인덱스가 밀리므로 키를 먼저 모은 뒤 지운다.
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && match(key)) {
      keys.push(key);
    }
  }
  keys.forEach((key) => localStorage.removeItem(key));
};

export const clearAllLocalDrafts = (): void => {
  try {
    removeKeys((key) => key.startsWith(DRAFT_KEY_PREFIX));
  } catch {
    // 저장소를 쓸 수 없으면 지울 것도 없음
  }
};

export const clearLegacyLocalDrafts = (): void => {
  try {
    removeKeys((key) => LEGACY_DRAFT_KEY.test(key));
  } catch {
    // 저장소를 쓸 수 없으면 지울 것도 없음
  }
};

export interface LocalDraft {
  personalInfo: Record<string, unknown>;
  answers: Record<string, string>;
}

export const loadLocalDraft = (recruitmentId: number): LocalDraft | null => {
  try {
    const key = getDraftKey(recruitmentId);
    const raw = key ? localStorage.getItem(key) : null;
    return raw ? (JSON.parse(raw) as LocalDraft) : null;
  } catch {
    return null;
  }
};

export const saveLocalDraft = (recruitmentId: number, draft: LocalDraft): void => {
  try {
    const key = getDraftKey(recruitmentId);
    if (key) {
      localStorage.setItem(key, JSON.stringify(draft));
    }
  } catch {
    // 논의 필요: 토스트 메세지?
  }
};

export const clearLocalDraft = (recruitmentId: number): void => {
  const key = getDraftKey(recruitmentId);
  if (key) {
    localStorage.removeItem(key);
  }
};
