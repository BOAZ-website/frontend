import { IS_MOCK_API } from '@/shared/api/client';
import { DRAFT_KEY_PREFIX, removeLocalStorageKeys } from '@/shared/auth/local-draft-storage';

// 사람 구분 없이 공고 ID만 쓰던 이전 키. 공용 PC에서 다른 사람 초안이 보이던 원인이라 지운다.
const LEGACY_DRAFT_KEY = /^boaz-apply-draft-(mock-)?\d+$/;

// 임시 API와 실제 API의 공고 ID가 같아도 같은 브라우저에서 초안이 섞이지 않게 임시 API일 때만 키를 나눈다.
// 로그인한 사람마다 키를 나눠 같은 브라우저를 쓰는 다른 사람에게 초안이 보이지 않게 한다. 사용자를 알 수 없으면 null.
// 다른 탭에서 계정이 바뀌어도 이 화면을 연 사람의 키를 쓰도록 현재 토큰이 아니라 ownerId를 받는다.
const getDraftKey = (recruitmentId: number, ownerId: string | null): string | null =>
  ownerId ? `${DRAFT_KEY_PREFIX}${IS_MOCK_API ? 'mock-' : ''}u${ownerId}-${recruitmentId}` : null;

export const clearLegacyLocalDrafts = (): void =>
  removeLocalStorageKeys((key) => LEGACY_DRAFT_KEY.test(key));

export interface LocalDraft {
  personalInfo: Record<string, unknown>;
  answers: Record<string, string>;
}

export const loadLocalDraft = (
  recruitmentId: number,
  ownerId: string | null
): LocalDraft | null => {
  try {
    const key = getDraftKey(recruitmentId, ownerId);
    const raw = key ? localStorage.getItem(key) : null;
    return raw ? (JSON.parse(raw) as LocalDraft) : null;
  } catch {
    return null;
  }
};

export const saveLocalDraft = (
  recruitmentId: number,
  ownerId: string | null,
  draft: LocalDraft
): void => {
  try {
    const key = getDraftKey(recruitmentId, ownerId);
    if (key) {
      localStorage.setItem(key, JSON.stringify(draft));
    }
  } catch {
    // 논의 필요: 토스트 메세지?
  }
};

export const clearLocalDraft = (recruitmentId: number, ownerId: string | null): void => {
  // 제출 성공 뒤 알림과 이동이 끊기지 않도록 저장소 오류는 삼킨다.
  try {
    const key = getDraftKey(recruitmentId, ownerId);
    if (key) {
      localStorage.removeItem(key);
    }
  } catch {
    // 저장소를 쓸 수 없으면 지울 것도 없음
  }
};
