import { act, renderHook } from '@testing-library/react';

import { getInvalidApplyFields, usePersonalInfoForm } from './use-personal-info-form';

const lastSemesterOf = (academicGrade: string, semester: string) => {
  const { result } = renderHook(() => usePersonalInfoForm());
  act(() => {
    result.current.setField('academicGrade', academicGrade);
    result.current.setField('semester', semester);
  });
  return result.current.toApiPayload().last_semester;
};

describe('last_semester', () => {
  it.each([
    ['학년만 고르면', '3학년', ''],
    ['학기만 고르면', '', '1학기'],
    ['둘 다 비면', '', ''],
    ['목록에 없는 학년이면', '6학년', '2학기'],
  ])('%s 보내지 않는다', (_name, grade, semester) => {
    expect(lastSemesterOf(grade, semester)).toBeUndefined();
  });

  it('3학년 1학기는 5이다', () => {
    expect(lastSemesterOf('3학년', '1학기')).toBe(5);
  });

  it('목록에 없는 학년이 남아 있으면 제출 검사에 걸린다', () => {
    const { result } = renderHook(() => usePersonalInfoForm());
    const invalid = getInvalidApplyFields({
      ...result.current.form,
      academicGrade: '6학년',
      semester: '1학기',
    });
    expect(invalid.map((field) => field.id)).toContain('semester');
  });
});
