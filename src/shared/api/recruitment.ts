import { get, post, put } from '@/shared/api/client';
import { END_POINT } from '@/shared/api/end-point';
import type {
  ApplicationRequest,
  ApplicationResponse,
  DeadlineResponse,
  DraftRequest,
  MyApplicationResponse,
  QuestionResponse,
  SubscriptionRequest,
  SubscriptionResponse,
} from '@/shared/api/types';

export const getDeadline = async (): Promise<DeadlineResponse> =>
  get<DeadlineResponse>(END_POINT.RECRUITMENT.GET_DEADLINE);

export const getQuestions = async (
  recruitmentId: number,
  track: ApplicationRequest['track']
): Promise<QuestionResponse[]> =>
  get<QuestionResponse[]>(END_POINT.RECRUITMENT.GET_QUESTIONS, {
    params: { recruitmentId, track },
  });

export const submitApplication = async (
  recruitmentId: number,
  data: ApplicationRequest,
  ownerId: string | null
): Promise<ApplicationResponse> =>
  post<ApplicationResponse>(
    END_POINT.RECRUITMENT.POST_APPLICATION.replace('{recruitmentId}', String(recruitmentId)),
    data,
    { _ownerId: ownerId, _ownerRequired: true }
  );
export const getMyApplication = async (
  recruitmentId: number,
  ownerId: string | null
): Promise<MyApplicationResponse> =>
  get<MyApplicationResponse>(
    END_POINT.RECRUITMENT.GET_MY_APPLICATION.replace('{recruitmentId}', String(recruitmentId)),
    { _ownerId: ownerId, _ownerRequired: true }
  );

export const postSubscription = async (data: SubscriptionRequest): Promise<SubscriptionResponse> =>
  post<SubscriptionResponse>(END_POINT.RECRUITMENT.POST_SUBSCRIPTION, data);

export const saveDraftApi = async (
  recruitmentId: number,
  data: DraftRequest,
  ownerId: string | null
): Promise<{ applicant_id: number }> =>
  put<{ applicant_id: number }>(
    END_POINT.RECRUITMENT.PUT_DRAFT.replace('{recruitmentId}', String(recruitmentId)),
    data,
    { _ownerId: ownerId, _ownerRequired: true }
  );
