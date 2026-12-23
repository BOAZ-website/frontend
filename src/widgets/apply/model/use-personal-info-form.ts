import { useState } from 'react';

import {
  ACADEMIC_GRADES,
  BIRTH_YEARS,
  DAYS,
  GRADUATION_YEARS,
  MONTHS,
  SEMESTERS,
} from '@/widgets/apply/apply-dropdown';
import type { MilitaryStatus, Track } from '@/shared/api/types';

export interface PersonalInfoForm {
  track: Track | null;
  name: string;
  birthYear: string;
  birthMonth: string;
  birthDay: string;
  email: string;
  phone: string;
  university: string;
  major: string;
  additionalDegrees: string[];
  academicGrade: string;
  semester: string;
  graduationYear: string;
  graduationMonth: string;
  militaryStatus: MilitaryStatus | null;
  gradSchoolPlan: boolean | null;
}

const INITIAL_FORM: PersonalInfoForm = {
  track: null,
  name: '',
  birthYear: '',
  birthMonth: '',
  birthDay: '',
  email: '',
  phone: '',
  university: '',
  major: '',
  additionalDegrees: [],
  academicGrade: '',
  semester: '',
  graduationYear: '',
  graduationMonth: '',
  militaryStatus: null,
  gradSchoolPlan: null,
};

const computeLastSemester = (grade: string, semester: string): number | undefined => {
  const gradeIndex = ACADEMIC_GRADES.indexOf(grade);
  const semesterIndex = SEMESTERS.indexOf(semester);
  if (gradeIndex < 0 || semesterIndex < 0) {
    return undefined;
  }
  return gradeIndex * 2 + semesterIndex + 1;
};

const stripKoreanUnit = (value: string): string => value.replace(/[년월일]/g, '').trim();
const padTwo = (n: number): string => String(n).padStart(2, '0');

// 2월 30일처럼 드롭다운에는 있지만 달력에 없는 날짜를 거르기 위해 Date로 되돌려 비교함
// 기기 시간대에 따라 로컬 날짜가 밀리는 경우가 있어 UTC로 만들고 UTC로 읽음
const isRealDate = (year: number, month: number, day: number): boolean => {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
};

// 복원한 초안 값이 드롭다운 목록에 없으면 빈 값으로 돌려, 필수 오류가 해당 드롭다운을 가리키게 함
export const keepIfOption = (options: string[], value: string): string =>
  options.includes(value) ? value : '';

export const hasValidBirthDate = (f: PersonalInfoForm): boolean =>
  BIRTH_YEARS.includes(f.birthYear) &&
  MONTHS.includes(f.birthMonth) &&
  DAYS.includes(f.birthDay) &&
  isRealDate(
    parseInt(stripKoreanUnit(f.birthYear), 10),
    MONTHS.indexOf(f.birthMonth) + 1,
    parseInt(stripKoreanUnit(f.birthDay), 10)
  );

export const hasValidGraduationDate = (f: PersonalInfoForm): boolean =>
  GRADUATION_YEARS.includes(f.graduationYear) && MONTHS.includes(f.graduationMonth);

export const hasValidDates = (f: PersonalInfoForm): boolean =>
  hasValidBirthDate(f) && hasValidGraduationDate(f);

// 화면에 나오는 순서대로 잘못된 항목을 돌려줌. id는 personal-info-section의 apply-field-* 요소와 맞춤
export const getInvalidApplyFields = (f: PersonalInfoForm): { id: string; label: string }[] => {
  const fields = [
    { id: 'birth', label: '생년월일', valid: hasValidBirthDate(f) },
    {
      id: 'semester',
      label: '마지막 재학 학기',
      valid: computeLastSemester(f.academicGrade, f.semester) !== undefined,
    },
    { id: 'graduation', label: '졸업 예정시점', valid: hasValidGraduationDate(f) },
  ];
  return fields.filter((field) => !field.valid).map(({ id, label }) => ({ id, label }));
};

export const usePersonalInfoForm = (initialForm?: PersonalInfoForm) => {
  const [form, setForm] = useState<PersonalInfoForm>(initialForm ?? INITIAL_FORM);

  const setField = <K extends keyof PersonalInfoForm>(field: K, value: PersonalInfoForm[K]) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const addDegree = () =>
    setForm((prev) => ({ ...prev, additionalDegrees: [...prev.additionalDegrees, ''] }));

  const setDegree = (index: number, value: string) =>
    setForm((prev) => {
      const next = [...prev.additionalDegrees];
      next[index] = value;
      return { ...prev, additionalDegrees: next };
    });

  const removeDegree = (index: number) =>
    setForm((prev) => ({
      ...prev,
      additionalDegrees: prev.additionalDegrees.filter((_, i) => i !== index),
    }));

  const toApiPayload = () => {
    const monthNum = MONTHS.indexOf(form.birthMonth) + 1;
    const dayNum = parseInt(stripKoreanUnit(form.birthDay));
    const gradMonthNum = MONTHS.indexOf(form.graduationMonth) + 1;

    return {
      track: form.track,
      name: form.name,
      email: form.email,
      phone: form.phone.replace(/-/g, ''),
      university: form.university,
      major: form.major,
      minor_double_major: form.additionalDegrees.filter(Boolean),
      birth_date: `${stripKoreanUnit(form.birthYear)}-${padTwo(monthNum)}-${padTwo(dayNum)}`,
      graduation_date: `${stripKoreanUnit(form.graduationYear)}-${padTwo(gradMonthNum)}`,
      last_semester: computeLastSemester(form.academicGrade, form.semester),
      military_status: form.militaryStatus,
      grad_school_plan: form.gradSchoolPlan,
    };
  };

  return { form, setField, addDegree, setDegree, removeDegree, toApiPayload };
};
