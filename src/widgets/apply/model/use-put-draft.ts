import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';

import { instance, IS_MOCK_API } from '@/shared/api/client';
import { END_POINT } from '@/shared/api/end-point';
import { saveDraftApi } from '@/shared/api/recruitment';
import type { DraftRequest } from '@/shared/api/types';
import { tokenStorage } from '@/shared/auth/token-storage';

const SYNC_INTERVAL_MS = 15000; // 15초마다 동기화
const DRAFT_WAIT_LIMIT_MS = 10000; // 제출 전 임시저장 대기 상한
const KEEPALIVE_BODY_LIMIT = 60000; // keepalive 요청 본문 한도(64KiB)보다 조금 낮게 둠
const KEEPALIVE_TRACK_LIMIT_MS = 30000; // 응답 없는 이탈 저장을 추적 목록에서 빼는 시간

// 이탈 시 keepalive 요청과 자동 저장 요청을 함께 추적해 제출·초안 조회가 모두 기다리게 함
const pendingDraftSaves = new Set<Promise<unknown>>();

// React Compiler가 훅 안에서 모듈 변수를 바꾸는 것을 막으므로 일반 함수로 분리
const trackDraftSave = <T extends Promise<unknown>>(request: T): T => {
  pendingDraftSaves.add(request);
  const remove = () => {
    pendingDraftSaves.delete(request);
  };
  request.then(remove, remove);
  return request;
};

// 진행 중인 저장이 모두 끝날 때까지 기다림. 대기 중 새로 추가된 요청도 포함하며 상한을 넘기면 false
export const waitForPendingDraftSaves = async (
  limitMs: number = DRAFT_WAIT_LIMIT_MS
): Promise<boolean> => {
  const deadline = Date.now() + limitMs;
  while (pendingDraftSaves.size > 0) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      return false;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), remaining);
    });
    const result = await Promise.race([
      Promise.allSettled([...pendingDraftSaves]).then(() => true as const),
      timeout,
    ]);
    clearTimeout(timer);
    if (!result) {
      return false;
    }
  }
  return true;
};

interface UsePutDraftParams {
  recruitmentId: number;
  draft: DraftRequest;
  enabled: boolean;
  /** 이 화면을 연 사용자. 다른 탭에서 계정이 바뀌면 이전 사용자의 초안을 새 계정으로 보내지 않는다. */
  ownerId: string | null;
  onSuccess?: () => void;
  onError?: () => void;
}

export const usePutDraft = ({
  recruitmentId,
  draft,
  enabled,
  ownerId,
  onSuccess,
  onError,
}: UsePutDraftParams) => {
  const draftRef = useRef<DraftRequest>(draft);
  const lastSavedRef = useRef<string | null>(null);
  const [isSaveSuccess, setIsSaveSuccess] = useState(false);
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 제출 중에는 자동 저장을 멈춤. 늦게 끝난 임시저장이 제출한 답변을 덮어쓰지 않게 함
  const pausedRef = useRef(false);
  const inflightRef = useRef<Promise<unknown> | null>(null);
  const enabledRef = useRef(enabled);
  // pagehide와 visibilitychange가 닫을 때 연달아 발생하고 탭 전환마다 hidden이 오므로 같은 본문을 다시 보내지 않음
  const lastFlushedRef = useRef<string | null>(null);

  // 항상 최신 draft를 참조하도록 업데이트
  useEffect(() => {
    draftRef.current = draft;
    enabledRef.current = enabled;
  }, [draft, enabled]);

  // 페이지를 떠나는 중에도 요청이 끝까지 나가도록 keepalive fetch로 보냄
  // sendBeacon은 POST만 보내고 Authorization 헤더를 못 실어 PUT API에 쓸 수 없음
  const flushDraft = useCallback(() => {
    const token = tokenStorage.get();
    if (
      !enabledRef.current ||
      recruitmentId === 0 ||
      pausedRef.current ||
      IS_MOCK_API ||
      !token ||
      tokenStorage.getUserId() !== ownerId
    ) {
      return;
    }
    const body = JSON.stringify(draftRef.current);
    // 이미 저장한 내용이면 다시 보내지 않음. 크기를 넘으면 keepalive가 거부되므로 보내지 않음(로컬 초안은 남음)
    if (
      lastSavedRef.current === body ||
      lastFlushedRef.current === body ||
      new Blob([body]).size > KEEPALIVE_BODY_LIMIT
    ) {
      return;
    }
    lastFlushedRef.current = body;
    // 서버가 방금 보낸 본문을 들고 있을 수 있어 "이미 저장함" 표시를 믿을 수 없음(A로 되돌린 뒤 이탈할 때 건너뛰지 않게)
    lastSavedRef.current = null;
    const base = (instance.defaults.baseURL ?? '').replace(/\/$/, '');
    const path = END_POINT.RECRUITMENT.PUT_DRAFT.replace('{recruitmentId}', String(recruitmentId));
    try {
      // 전송 성공 여부를 알 수 없어 lastSavedRef는 갱신하지 않음(다음 주기 저장이 다시 보냄)
      // 요청은 끊지 않고, 응답이 오지 않아도 추적 목록에서는 일정 시간 뒤 빠지게 함
      // 대기 상한(10초)보다 길게 두어 대기 중에는 끝나지 않은 요청으로 남음
      trackDraftSave(
        Promise.race([
          fetch(`${base}/${path}`, {
            method: 'PUT',
            keepalive: true,
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body,
          }).catch(() => {}),
          new Promise<void>((resolve) => setTimeout(resolve, KEEPALIVE_TRACK_LIMIT_MS)),
        ])
      );
    } catch {
      // 이탈 중 실패는 로컬 초안이 대신함
    }
  }, [recruitmentId, ownerId]);

  // 같은 앱 안의 화면 이동은 pagehide가 없어 언마운트 때 보냄
  useEffect(() => flushDraft, [flushDraft]);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  const { mutateAsync: putDraft, isPending: isPutDraftPending } = useMutation({
    mutationFn: (data: DraftRequest) => saveDraftApi(recruitmentId, data),
    onSuccess: (_, data) => {
      lastSavedRef.current = JSON.stringify(data);
      // 정상 저장이 서버 내용을 바꿨으므로 이전 이탈 전송 기록은 더 이상 서버 상태가 아님
      lastFlushedRef.current = null;
      setIsSaveSuccess(true);
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
      successTimerRef.current = setTimeout(() => setIsSaveSuccess(false), 2000);
      onSuccess?.();
    },
    onError: () => {
      onError?.();
    },
  });

  const putDraftIfChanged = useCallback(
    (data: DraftRequest) => {
      // 진행 중인 저장이 있으면 보내지 않음. 동시에 두 요청이 나가면 제출이 먼저 나간 요청을 기다리지 못함(다음 주기에 다시 저장)
      if (
        pausedRef.current ||
        inflightRef.current ||
        tokenStorage.getUserId() !== ownerId ||
        lastSavedRef.current === JSON.stringify(data)
      ) {
        return;
      }
      const request: Promise<unknown> = trackDraftSave(
        putDraft(data)
          .catch(() => undefined)
          .finally(() => {
            if (inflightRef.current === request) {
              inflightRef.current = null;
            }
          })
      );
      inflightRef.current = request;
    },
    [putDraft, ownerId]
  );

  // 주기적 서버 동기화
  useEffect(() => {
    if (!enabled || recruitmentId === 0) {
      return;
    }

    const timer = setInterval(() => {
      putDraftIfChanged(draftRef.current);
    }, SYNC_INTERVAL_MS);

    // beforeunload는 모바일과 bfcache에서 불안정해 pagehide와 탭 숨김 때 보냄
    const handleHidden = () => {
      if (document.visibilityState === 'hidden') {
        flushDraft();
      } else {
        // 다시 보이면 새로운 이탈이므로 같은 본문이어도 다시 보낼 수 있게 함
        lastFlushedRef.current = null;
      }
    };

    window.addEventListener('pagehide', flushDraft);
    document.addEventListener('visibilitychange', handleHidden);

    return () => {
      clearInterval(timer);
      window.removeEventListener('pagehide', flushDraft);
      document.removeEventListener('visibilitychange', handleHidden);
    };
  }, [enabled, recruitmentId, putDraftIfChanged, flushDraft]);

  // 임시저장 버튼 클릭 시 수동 저장
  const handleClickSaveDraft = () => {
    putDraftIfChanged(draft);
  };

  // 제출 직전에 호출: 자동 저장을 멈추고 진행 중인 임시저장이 끝날 때까지 기다림
  // 응답이 오지 않는 임시저장에 제출이 묶이지 않게 기다리는 시간에 상한을 둠. 상한을 넘기면 false를 반환하고 제출하지 않음(늦게 끝난 저장이 덮어쓸 수 있어 그대로 제출하지 않음)
  const pauseAndWaitForDraft = useCallback((): Promise<boolean> => {
    pausedRef.current = true;
    return waitForPendingDraftSaves();
  }, []);

  // 제출이 실패하면 자동 저장을 다시 켬
  const resumeDraft = useCallback(() => {
    pausedRef.current = false;
  }, []);

  return {
    handleClickSaveDraft,
    isPutDraftPending,
    isSaveSuccess,
    pauseAndWaitForDraft,
    resumeDraft,
  };
};
