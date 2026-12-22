import { clearAllLocalDrafts, removeLocalStorageKeys } from '@/shared/auth/local-draft-storage';

import {
  clearLegacyLocalDrafts,
  clearLocalDraft,
  loadLocalDraft,
  saveLocalDraft,
} from './apply-draft';

const draft = { personalInfo: { name: '홍길동' }, answers: { q1: '답변' } };

beforeEach(() => {
  localStorage.clear();
});

describe('초안 키', () => {
  it('계정과 공고 ID를 넣은 키로 저장한다', () => {
    saveLocalDraft(12, '7', draft);
    expect(JSON.parse(localStorage.getItem('boaz-apply-draft-u7-12')!)).toEqual(draft);
  });

  it('저장한 초안을 같은 계정과 공고로 불러온다', () => {
    saveLocalDraft(12, '7', draft);
    expect(loadLocalDraft(12, '7')).toEqual(draft);
  });

  it('다른 계정의 초안은 불러오지 않는다', () => {
    saveLocalDraft(12, '7', draft);
    expect(loadLocalDraft(12, '8')).toBeNull();
  });

  it('clearLocalDraft는 해당 초안만 지운다', () => {
    saveLocalDraft(12, '7', draft);
    saveLocalDraft(13, '7', draft);
    clearLocalDraft(12, '7');
    expect(loadLocalDraft(12, '7')).toBeNull();
    expect(loadLocalDraft(13, '7')).toEqual(draft);
  });
});

describe('ownerId가 null일 때', () => {
  it('저장하지 않는다', () => {
    saveLocalDraft(12, null, draft);
    expect(localStorage.length).toBe(0);
  });

  it('다른 키에 초안이 있어도 불러오지 않는다', () => {
    saveLocalDraft(12, '7', draft);
    expect(loadLocalDraft(12, null)).toBeNull();
  });

  it('아무것도 지우지 않는다', () => {
    saveLocalDraft(12, '7', draft);
    clearLocalDraft(12, null);
    expect(loadLocalDraft(12, '7')).toEqual(draft);
  });
});

describe('loadLocalDraft', () => {
  it('JSON이 깨져 있으면 null이다', () => {
    localStorage.setItem('boaz-apply-draft-u7-12', '{broken');
    expect(loadLocalDraft(12, '7')).toBeNull();
  });
});

describe('clearLegacyLocalDrafts', () => {
  it('계정 구분 없는 이전 키만 지운다', () => {
    localStorage.setItem('boaz-apply-draft-12', '{}');
    localStorage.setItem('boaz-apply-draft-mock-12', '{}');
    localStorage.setItem('boaz-apply-draft-u1-12', '{}');
    localStorage.setItem('access_token', 't');

    clearLegacyLocalDrafts();

    expect(localStorage.getItem('boaz-apply-draft-12')).toBeNull();
    expect(localStorage.getItem('boaz-apply-draft-mock-12')).toBeNull();
    expect(localStorage.getItem('boaz-apply-draft-u1-12')).toBe('{}');
    expect(localStorage.getItem('access_token')).toBe('t');
  });
});

describe('clearAllLocalDrafts', () => {
  it('초안 접두어 키만 지우고 로그인 토큰은 남긴다', () => {
    localStorage.setItem('boaz-apply-draft-u1-12', '{}');
    localStorage.setItem('boaz-apply-draft-12', '{}');
    localStorage.setItem('access_token', 't');

    clearAllLocalDrafts();

    expect(localStorage.getItem('boaz-apply-draft-u1-12')).toBeNull();
    expect(localStorage.getItem('boaz-apply-draft-12')).toBeNull();
    expect(localStorage.getItem('access_token')).toBe('t');
  });
});

describe('removeLocalStorageKeys', () => {
  it('연속으로 맞는 키가 여러 개여도 순회 중 삭제로 빠뜨리지 않는다', () => {
    for (let i = 0; i < 6; i++) {
      localStorage.setItem(`drop-${i}`, '1');
    }
    localStorage.setItem('keep', '1');

    removeLocalStorageKeys((key) => key.startsWith('drop-'));

    expect(Object.keys(localStorage)).toEqual(['keep']);
  });
});
