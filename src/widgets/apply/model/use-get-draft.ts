import { useQuery } from '@tanstack/react-query';

import { getMyApplication } from '@/shared/api/recruitment';
import type { MyApplicationResponse } from '@/shared/api/types';
import { HTTP_STATUS } from '@/shared/constant/http-status';
import { isAxiosError } from '@/shared/utils/is-axios-error';

import { waitForPendingDraftSaves } from './use-put-draft';

export const DRAFT_QUERY_KEY = {
  // 계정마다 캐시를 나눠 다른 계정의 초안이 섞이지 않게 함
  MY_APPLICATION: (recruitmentId: number, ownerId: string | null) =>
    ['recruitment', 'my-application', recruitmentId, ownerId] as const,
};

export type DraftQueryState =
  | { state: 'loading' }
  | { state: 'empty' } // apply-draft (로컬스토리지) fallback
  | { state: 'submitted' } // 제출 완료
  | { state: 'draft'; data: MyApplicationResponse } // draft 복원
  | { state: 'error'; refetch: () => void }; // 조회 실패: 빈 화면으로 시작하면 저장된 답변을 덮어쓸 수 있어 재시도하게 함

export const useGetDraft = (recruitmentId: number, ownerId: string | null): DraftQueryState => {
  const { data, isPending, error, refetch } = useQuery<MyApplicationResponse>({
    queryKey: DRAFT_QUERY_KEY.MY_APPLICATION(recruitmentId, ownerId),
    queryFn: async () => {
      if (!(await waitForPendingDraftSaves())) {
        throw new Error('임시저장 응답 대기 시간 초과');
      }
      return getMyApplication(recruitmentId, ownerId);
    },
    enabled: recruitmentId > 0,
    refetchOnWindowFocus: false,
    retry: false,
    // 화면에 다시 들어올 때 캐시된 예전 초안으로 복원하면 최신 서버 내용을 덮어쓰게 되므로 항상 새로 받음
    staleTime: 0,
    gcTime: 0,
  });

  // isLoading은 오프라인에서 멈춘(paused) 첫 조회를 로딩으로 보지 않아 isPending으로 첫 조회가 끝났는지 판단함
  if (isPending) {
    return { state: 'loading' };
  }

  if (error) {
    if (isAxiosError(error) && error.response) {
      if (error.response.status === HTTP_STATUS.NOT_FOUND) {
        return { state: 'empty' };
      }
      if (error.response.status === HTTP_STATUS.FORBIDDEN) {
        return { state: 'submitted' };
      }
    }
    return { state: 'error', refetch: () => void refetch() };
  }

  if (data) {
    return { state: 'draft', data };
  }

  return { state: 'empty' };
};
