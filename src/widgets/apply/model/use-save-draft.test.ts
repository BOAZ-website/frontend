import { act, renderHook } from '@testing-library/react';

import { tokenStorage } from '@/shared/auth/token-storage';

import { saveLocalDraft } from './apply-draft';
import type { PersonalInfoForm } from './use-personal-info-form';
import { useSaveDraft } from './use-save-draft';

vi.mock('./apply-draft');

const DEBOUNCE_MS = 500;
const OWNER = '1';
const personalInfo = {} as PersonalInfoForm;

const renderSaveDraft = (answer: string) =>
  renderHook(
    (props: { answers: Record<string, string> }) =>
      useSaveDraft({
        recruitmentId: 5,
        personalInfo,
        answers: props.answers,
        enabled: true,
        ownerId: OWNER,
      }),
    { initialProps: { answers: { q1: answer } } }
  );

const savedAnswers = () =>
  vi.mocked(saveLocalDraft).mock.calls.map(([, , draft]) => draft.answers.q1);

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(saveLocalDraft).mockReset();
  vi.spyOn(tokenStorage, 'getUserId').mockReturnValue(OWNER);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useSaveDraft', () => {
  it('입력이 0.5초 멈추면 마지막 값만 저장한다', () => {
    const { rerender } = renderSaveDraft('가');
    vi.advanceTimersByTime(DEBOUNCE_MS - 1);
    rerender({ answers: { q1: '가나' } });
    vi.advanceTimersByTime(DEBOUNCE_MS);

    expect(savedAnswers()).toEqual(['가나']);
  });

  it('대기 중에 페이지를 떠나면 바로 저장하고 두 번 저장하지 않는다', () => {
    renderSaveDraft('가');

    act(() => void window.dispatchEvent(new Event('pagehide')));
    vi.advanceTimersByTime(DEBOUNCE_MS);

    expect(savedAnswers()).toEqual(['가']);
  });

  it('대기 중에 다른 화면으로 옮기면(언마운트) 바로 저장한다', () => {
    const { unmount } = renderSaveDraft('가');

    unmount();

    expect(savedAnswers()).toEqual(['가']);
  });

  it('제출 성공으로 버린 뒤에는 저장하지 않는다', () => {
    const { result, unmount } = renderSaveDraft('가');

    result.current.discard();
    vi.advanceTimersByTime(DEBOUNCE_MS);
    unmount();

    expect(saveLocalDraft).not.toHaveBeenCalled();
  });

  it('다른 탭에서 계정이 바뀌면 저장하지 않는다', () => {
    vi.mocked(tokenStorage.getUserId).mockReturnValue('2');
    renderSaveDraft('가');

    vi.advanceTimersByTime(DEBOUNCE_MS);

    expect(saveLocalDraft).not.toHaveBeenCalled();
  });
});
