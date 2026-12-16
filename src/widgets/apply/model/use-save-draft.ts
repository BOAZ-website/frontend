import { useCallback, useEffect, useRef } from 'react';

import { tokenStorage } from '@/shared/auth/token-storage';

import { saveLocalDraft } from './apply-draft';
import type { PersonalInfoForm } from './use-personal-info-form';

const DEBOUNCE_MS = 500;

interface UseSaveDraftParams {
  recruitmentId: number;
  personalInfo: PersonalInfoForm;
  answers: Record<string, string>;
  enabled: boolean;
  /** 이 화면을 연 사용자. 다른 탭에서 계정이 바뀌면 저장하지 않는다. */
  ownerId: string | null;
}

export const useSaveDraft = ({
  recruitmentId,
  personalInfo,
  answers,
  enabled,
  ownerId,
}: UseSaveDraftParams) => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string>('');
  // 제출 성공 뒤 대기 중이던 저장이 방금 지운 초안을 다시 쓰지 않게 함
  const discardedRef = useRef(false);
  const latestRef = useRef({ recruitmentId, personalInfo, answers });

  useEffect(() => {
    latestRef.current = { recruitmentId, personalInfo, answers };
  }, [recruitmentId, personalInfo, answers]);

  const flush = useCallback(() => {
    timerRef.current = null;
    if (discardedRef.current || tokenStorage.getUserId() !== ownerId) {
      return;
    }
    const { recruitmentId: id, personalInfo: info, answers: latestAnswers } = latestRef.current;
    const draft = {
      personalInfo: info as unknown as Record<string, unknown>,
      answers: latestAnswers,
    };
    const serialized = JSON.stringify({ recruitmentId: id, ...draft });

    // 이전에 저장한 값과 동일하면 스킵
    if (serialized === lastSavedRef.current) {
      return;
    }

    saveLocalDraft(id, ownerId, draft);
    lastSavedRef.current = serialized;
  }, [ownerId]);

  const discard = useCallback(() => {
    discardedRef.current = true;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // 대기 중인 디바운스 저장이 있으면 버리지 않고 즉시 저장함
  const flushPending = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      flush();
    }
  }, [flush]);

  // 입력 직후 탭을 닫거나 화면을 옮기면 0.5초 대기 중인 값이 사라지므로 이탈 때 바로 저장함
  // 언마운트 정리는 선언 순서대로 돌므로 타이머를 비우는 아래 effect보다 먼저 선언해야 대기 값이 남아 있음
  useEffect(() => {
    const handleHidden = () => {
      if (document.visibilityState === 'hidden') {
        flushPending();
      }
    };
    window.addEventListener('pagehide', flushPending);
    document.addEventListener('visibilitychange', handleHidden);
    return () => {
      window.removeEventListener('pagehide', flushPending);
      document.removeEventListener('visibilitychange', handleHidden);
      flushPending();
    };
  }, [flushPending]);

  useEffect(() => {
    if (!enabled || recruitmentId === 0) {
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(flush, DEBOUNCE_MS);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [recruitmentId, personalInfo, answers, enabled, flush]);

  return { discard };
};
