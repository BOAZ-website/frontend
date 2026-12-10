import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';

import { saveDraftApi } from '@/shared/api/recruitment';
import type { DraftRequest } from '@/shared/api/types';

const SYNC_INTERVAL_MS = 15000; // 15초마다 동기화
const DRAFT_WAIT_LIMIT_MS = 10000; // 제출 전 임시저장 대기 상한

// 화면을 벗어나도 진행 중인 임시저장 요청을 기억해 두기 위해 모듈 범위에 둠
// 바로 다시 들어왔을 때 저장이 끝나기 전의 예전 초안을 조회하지 않게 함
let pendingDraftSave: Promise<unknown> | null = null;

// 훅 안에서 모듈 변수를 직접 바꾸면 React Compiler가 막으므로 함수로 분리함
const trackDraftSave = (request: Promise<unknown>) => {
  pendingDraftSave = request;
};

const untrackDraftSave = (request: Promise<unknown>) => {
  if (pendingDraftSave === request) {
    pendingDraftSave = null;
  }
};

// 진행 중인 임시저장이 끝나기를 기다림. 상한을 넘으면 예외를 던짐
// 그대로 조회하면 저장 전의 예전 초안을 읽어 덮어쓸 수 있어, 조회 실패로 처리해 다시 시도하게 함
export const waitForPendingDraftSave = async (): Promise<void> => {
  const pending = pendingDraftSave;
  if (!pending) {
    return;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), DRAFT_WAIT_LIMIT_MS);
  });
  const result = await Promise.race([pending.then(() => 'settled' as const), timeout]);
  clearTimeout(timer);
  if (result === 'timeout') {
    throw new Error('임시저장 응답 대기 시간 초과');
  }
};

interface UsePutDraftParams {
  recruitmentId: number;
  draft: DraftRequest;
  enabled: boolean;
  onSuccess?: () => void;
  onError?: () => void;
}

export const usePutDraft = ({
  recruitmentId,
  draft,
  enabled,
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

  // 항상 최신 draft를 참조하도록 업데이트
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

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
        lastSavedRef.current === JSON.stringify(data)
      ) {
        return;
      }
      const request: Promise<unknown> = putDraft(data)
        .catch(() => undefined)
        .finally(() => {
          if (inflightRef.current === request) {
            inflightRef.current = null;
          }
          untrackDraftSave(request);
        });
      inflightRef.current = request;
      trackDraftSave(request);
    },
    [putDraft]
  );

  // 주기적 서버 동기화
  useEffect(() => {
    if (!enabled || recruitmentId === 0) {
      return;
    }

    const timer = setInterval(() => {
      putDraftIfChanged(draftRef.current);
    }, SYNC_INTERVAL_MS);

    // 페이지 이탈 시 즉시 flush
    const handleBeforeUnload = () => {
      if (pausedRef.current) {
        return;
      }
      const url = `/api/v1/recruitment/${recruitmentId}/applications/draft`;
      const blob = new Blob([JSON.stringify(draftRef.current)], {
        type: 'application/json',
      });
      navigator.sendBeacon(url, blob);
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [enabled, recruitmentId, putDraftIfChanged]);

  // 임시저장 버튼 클릭 시 수동 저장
  const handleClickSaveDraft = () => {
    putDraftIfChanged(draft);
  };

  // 제출 직전에 호출: 자동 저장을 멈추고 진행 중인 임시저장이 끝날 때까지 기다림
  // 응답이 오지 않는 임시저장에 제출이 묶이지 않게 기다리는 시간에 상한을 둠. 상한을 넘기면 false를 반환하고 제출하지 않음(늦게 끝난 저장이 덮어쓸 수 있어 그대로 제출하지 않음)
  const pauseAndWaitForDraft = useCallback(async (): Promise<boolean> => {
    pausedRef.current = true;
    if (!inflightRef.current) {
      return true;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), DRAFT_WAIT_LIMIT_MS);
    });
    const settled = await Promise.race([inflightRef.current.then(() => true as const), timeout]);
    clearTimeout(timer);
    return settled;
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
