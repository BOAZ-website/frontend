import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { AccountChangedError } from '@/shared/api/client';
import { submitApplication } from '@/shared/api/recruitment';

export const useSubmitApplication = (
  recruitmentId: number,
  ownerId: string | null,
  onSubmitted?: () => void
) => {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: (data: Parameters<typeof submitApplication>[1]) =>
      submitApplication(recruitmentId, data, ownerId),
    onSuccess: () => {
      // navigate 전에 호출함. mutate의 콜백은 화면이 언마운트되면 실행되지 않음
      onSubmitted?.();
      // TODO: 모달로 변경
      alert('지원서 제출이 성공적으로 완료되었습니다.');
      navigate('/');
    },
    onError: (error) => {
      // 계정이 바뀐 경우의 안내는 호출한 화면에서 따로 보여 줌
      if (error instanceof AccountChangedError) {
        return;
      }
      alert('지원서 제출에 실패했습니다.');
    },
  });
};
