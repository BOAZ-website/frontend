import { ACADEMIC_GRADES, SEMESTERS } from '@/widgets/apply/apply-dropdown';

// 월을 고르지 않고 저장된 초안("2027-00")이 "0월"로 복원되어 필수 검사를 통과하지 않게 빈 값으로 돌린다.
const toMonthLabel = (month: string) => {
  const monthNum = Number(month);
  return monthNum >= 1 && monthNum <= 12 ? `${monthNum}월` : '';
};

export const parseBirthDate = (birthDate: string) => {
  const match = birthDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return { birthYear: '', birthMonth: '', birthDay: '' };
  }
  const [, year, month, day] = match;
  return {
    birthYear: `${year}년`,
    birthMonth: toMonthLabel(month),
    birthDay: `${Number(day)}일`,
  };
};

export const parseGraduationDate = (graduationDate: string) => {
  const match = graduationDate.match(/^(\d{4})-(\d{2})$/);
  if (!match) {
    return { graduationYear: '', graduationMonth: '' };
  }
  const [, year, month] = match;
  return {
    graduationYear: `${year}년`,
    graduationMonth: toMonthLabel(month),
  };
};

export const parseLastSemester = (lastSemester: number) => {
  const gradeIndex = Math.floor((lastSemester - 1) / 2);
  const semesterIndex = (lastSemester - 1) % 2;
  return {
    academicGrade: ACADEMIC_GRADES[gradeIndex] ?? '',
    semester: SEMESTERS[semesterIndex] ?? '',
  };
};
