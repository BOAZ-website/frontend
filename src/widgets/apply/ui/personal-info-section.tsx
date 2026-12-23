import { useState } from 'react';

import {
  ACADEMIC_GRADES,
  BIRTH_YEARS,
  DAYS,
  GRADUATION_YEARS,
  MONTHS,
  SEMESTERS,
} from '@/widgets/apply/apply-dropdown';
import {
  hasValidBirthDate,
  hasValidDates,
  usePersonalInfoForm,
} from '@/widgets/apply/model/use-personal-info-form';
import TableQuestion from '@/widgets/apply/ui/table-question';
import type { MilitaryStatus, QuestionResponse, Track } from '@/shared/api/types';
import ArrowRight from '@/shared/assets/icons/ic_arrow_right.svg?react';
import WarningIcon from '@/shared/assets/icons/ic_warning.svg?react';
import RadioGroup from '@/shared/components/radio-button/radio-group';
import Select from '@/shared/components/select/select';
import Textfield from '@/shared/components/textfield/textfield';
import { getTrackFullLabel } from '@/shared/utils/track-label';

import * as styles from './personal-info-section.css';

const TRACKS: Track[] = ['ANALYSIS', 'VISUALIZATION', 'ENGINEERING'];

const MILITARY_OPTIONS = [
  { label: '필 또는 면제(여성)', value: 'COMPLETED_OR_EXEMPT' },
  { label: '미필', value: 'NOT_COMPLETED' },
];

const GRAD_SCHOOL_OPTIONS = [
  { label: '예', value: 'true' },
  { label: '아니오', value: 'false' },
];

const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const isValidPhone = (value: string) => /^01[0-9]{8,9}$/.test(value.trim());
const preventEnter = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
  if (e.key === 'Enter') {
    e.preventDefault();
  }
};

const FieldError = ({
  id,
  show,
  message = '필수 입력 항목입니다.',
}: {
  id?: string;
  show: boolean;
  message?: string;
}) =>
  show ? (
    <p id={id} className={styles.fieldError}>
      <WarningIcon width={16} height={16} />
      <span>{message}</span>
    </p>
  ) : null;

// 드롭다운 여러 칸이 한 줄인 항목: 첫 번째 빈 칸 아래에만 오류를 표시함
const RowFieldError = ({
  id,
  show,
  emptyColumns,
}: {
  id: string;
  show: boolean;
  emptyColumns: boolean[];
}) => {
  const firstEmpty = emptyColumns.indexOf(true);
  if (!show || firstEmpty === -1) {
    return null;
  }
  return (
    <div className={styles.row}>
      {emptyColumns.map((_, i) => (
        <div key={i} className={styles.dropdownWrapper}>
          <FieldError id={id} show={i === firstEmpty} />
        </div>
      ))}
    </div>
  );
};

const SelectField = ({
  label,
  options,
  value,
  errorId,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  errorId?: string;
  onChange: (value: string) => void;
}) => (
  <div className={styles.dropdownWrapper}>
    <Select
      variant="field"
      label={label}
      value={value}
      options={options.map((option) => ({ value: option, label: option }))}
      errorId={errorId}
      onChange={onChange}
    />
  </div>
);

interface PersonalInfoSectionProps {
  formContext: ReturnType<typeof usePersonalInfoForm>;
  onNext: (track: Track) => void;
  onTrackChange?: () => void;
  interviewQuestion?: QuestionResponse;
  interviewAnswer?: string;
  onInterviewAnswerChange?: (questionId: string, value: string) => void;
  interviewDescription?: string;
  /** 지원 중인 모집 공고의 기수. 부문 표시 이름을 정한다. */
  term?: number;
  /** true면 처음 열 때부터 필수 오류를 표시한다(제출 직전 검사에 걸려 돌아온 경우). */
  showErrorsOnMount?: boolean;
}

const PersonalInfoSection = ({
  formContext,
  onNext,
  onTrackChange,
  interviewQuestion,
  interviewAnswer = '',
  onInterviewAnswerChange,
  interviewDescription,
  term,
  showErrorsOnMount = false,
}: PersonalInfoSectionProps) => {
  const { form, setField, addDegree, setDegree, removeDegree } = formContext;
  const trackOptions = TRACKS.map((track) => ({
    label: getTrackFullLabel(track, term),
    value: track,
  }));
  const [submitted, setSubmitted] = useState(showErrorsOnMount);
  const [emailTouched, setEmailTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);

  const handleTrackChange = (value: string | null) => {
    const nextTrack = value as Track | null;

    if (form.track && form.track !== nextTrack) {
      const currentLabel = getTrackFullLabel(form.track, term);
      const confirmed = window.confirm(
        `부문을 변경할 경우 ${currentLabel} 부문의 기존 임시저장 내역이 사라지게 됩니다. 계속 진행하시겠습니까?`
        // TODO: 모달 컴포넌트로 교체
      );
      if (!confirmed) {
        return;
      }
      onTrackChange?.();
    }

    setField('track', nextTrack);
  };

  const emailError =
    submitted || emailTouched
      ? !form.email.trim()
        ? '필수 입력 항목입니다.'
        : !isValidEmail(form.email)
          ? '이메일 형식이 올바르지 않습니다.'
          : null
      : null;

  const phoneError =
    submitted || phoneTouched
      ? !form.phone.trim()
        ? '필수 입력 항목입니다.'
        : !isValidPhone(form.phone)
          ? '전화번호 형식이 올바르지 않습니다. (예: 01012345678)'
          : null
      : null;

  // 세 칸을 모두 골랐는데 달력에 없는 날짜(2월 30일 등)인 경우
  const isNonexistentBirthDate =
    !!form.birthYear && !!form.birthMonth && !!form.birthDay && !hasValidBirthDate(form);

  const handleNext = () => {
    setSubmitted(true);
    const hasEmptyRequired = [form.name, form.email, form.phone, form.university, form.major].some(
      (v) => !v.trim()
    );
    const hasFormatError =
      (form.email.trim() && !isValidEmail(form.email)) ||
      (form.phone.trim() && !isValidPhone(form.phone));

    const hasNoInterviewAnswer =
      interviewQuestion?.is_required &&
      (() => {
        if (!interviewAnswer) {
          return true;
        }
        try {
          const parsed = JSON.parse(interviewAnswer) as Record<string, string[]>;
          return !Object.values(parsed).some((arr) => arr.length > 0);
        } catch {
          return true;
        }
      })();

    if (
      !form.track ||
      hasEmptyRequired ||
      hasFormatError ||
      !form.birthYear ||
      !form.birthMonth ||
      !form.birthDay ||
      !form.graduationYear ||
      !form.graduationMonth ||
      form.militaryStatus === null ||
      form.gradSchoolPlan === null ||
      !form.academicGrade ||
      !form.semester ||
      !hasValidDates(form) ||
      hasNoInterviewAnswer
    ) {
      window.alert(
        '입력하지 않은 항목이 있거나 형식이 올바르지 않습니다.\n항목을 다시 확인해 주세요.'
      );
      return;
    }
    onNext(form.track);
  };

  return (
    <div className={styles.container}>
      {/* 지원 부문 */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>지원 부문</h2>
        <div className={styles.groupContainer}>
          <RadioGroup
            name="track"
            options={trackOptions}
            value={form.track}
            className={styles.radioButton}
            onChange={handleTrackChange}
          />
          <FieldError show={submitted && !form.track} />
        </div>
      </section>

      {/* 개인정보 */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>개인정보</h2>
        <div className={styles.groupContainer}>
          <Textfield
            placeholder="이름"
            value={form.name}
            isError={submitted && !form.name.trim()}
            onChange={(e) => setField('name', e.target.value)}
          />
          <FieldError show={submitted && !form.name.trim()} />
        </div>
        <div
          id="apply-field-birth"
          role="group"
          aria-label="생년월일"
          tabIndex={-1}
          className={styles.groupContainer}
        >
          <div className={styles.row}>
            <SelectField
              label="연도"
              options={BIRTH_YEARS}
              value={form.birthYear}
              errorId={submitted && !form.birthYear ? 'apply-error-birth' : undefined}
              onChange={(v) => setField('birthYear', v)}
            />
            <SelectField
              label="월"
              options={MONTHS}
              value={form.birthMonth}
              errorId={submitted && !form.birthMonth ? 'apply-error-birth' : undefined}
              onChange={(v) => setField('birthMonth', v)}
            />
            <SelectField
              label="일"
              options={DAYS}
              value={form.birthDay}
              errorId={
                submitted && (!form.birthDay || isNonexistentBirthDate)
                  ? 'apply-error-birth'
                  : undefined
              }
              onChange={(v) => setField('birthDay', v)}
            />
          </div>
          <RowFieldError
            id="apply-error-birth"
            show={submitted}
            emptyColumns={[!form.birthYear, !form.birthMonth, !form.birthDay]}
          />
          <FieldError
            id="apply-error-birth"
            show={submitted && isNonexistentBirthDate}
            message="존재하지 않는 날짜입니다."
          />
        </div>
      </section>

      {/* 연락처 */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>연락처</h2>
        <p className={styles.sectionDescription}>
          합격 결과가 전달될 예정이므로 정확하게 작성해 주세요.
        </p>
        <div className={styles.groupContainer}>
          <Textfield
            placeholder="이메일"
            value={form.email}
            isError={!!emailError}
            onChange={(e) => setField('email', e.target.value)}
            onBlur={() => setEmailTouched(true)}
            onKeyDown={preventEnter}
          />
          <FieldError show={!!emailError} message={emailError ?? undefined} />
        </div>
        <div className={styles.groupContainer}>
          <Textfield
            placeholder="01012345678"
            value={form.phone}
            isError={!!phoneError}
            onChange={(e) => setField('phone', e.target.value)}
            onBlur={() => setPhoneTouched(true)}
            onKeyDown={preventEnter}
          />
          <FieldError show={!!phoneError} message={phoneError ?? undefined} />
        </div>
      </section>

      {/* 병역 이수 여부 */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>병역 이수 여부</h2>
        <div className={styles.groupContainer}>
          <RadioGroup
            name="military"
            options={MILITARY_OPTIONS}
            value={form.militaryStatus}
            className={styles.radioButton}
            onChange={(value) => setField('militaryStatus', value as MilitaryStatus | null)}
          />
          <FieldError show={submitted && form.militaryStatus === null} />
        </div>
      </section>

      {/* 학력사항 */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>학력사항</h2>
        <div className={styles.groupContainer}>
          <Textfield
            placeholder="재학 학교명"
            value={form.university}
            isError={submitted && !form.university.trim()}
            onChange={(e) => setField('university', e.target.value)}
          />
          <FieldError show={submitted && !form.university.trim()} />
        </div>
        <div className={styles.groupContainer}>
          <Textfield
            placeholder="컴퓨터공학과"
            value={form.major}
            isError={submitted && !form.major.trim()}
            onChange={(e) => setField('major', e.target.value)}
          />
          <FieldError show={submitted && !form.major.trim()} />
        </div>
        {form.additionalDegrees.map((degree, index) => (
          <div key={index} className={styles.degreeRow}>
            <Textfield
              placeholder="학과명"
              value={degree}
              onChange={(e) => setDegree(index, e.target.value)}
            />
            <button
              type="button"
              className={styles.removeDegreeButton}
              onClick={() => removeDegree(index)}
            >
              삭제
            </button>
          </div>
        ))}
        {form.additionalDegrees.length < 3 && (
          <div className={styles.addDegree} onClick={addDegree}>
            + 복수/부전공
          </div>
        )}
      </section>

      {/* 마지막 재학 학기 */}
      <section className={styles.section}>
        <h2 id="apply-field-semester-title" className={styles.sectionTitle}>
          마지막 재학 학기
        </h2>
        <div
          id="apply-field-semester"
          role="group"
          aria-labelledby="apply-field-semester-title"
          tabIndex={-1}
          className={styles.groupContainer}
        >
          <div className={styles.row}>
            <SelectField
              label="학년"
              options={ACADEMIC_GRADES}
              value={form.academicGrade}
              errorId={submitted && !form.academicGrade ? 'apply-error-semester' : undefined}
              onChange={(v) => setField('academicGrade', v)}
            />
            <SelectField
              label="학기"
              options={SEMESTERS}
              value={form.semester}
              errorId={submitted && !form.semester ? 'apply-error-semester' : undefined}
              onChange={(v) => setField('semester', v)}
            />
          </div>
          <RowFieldError
            id="apply-error-semester"
            show={submitted}
            emptyColumns={[!form.academicGrade, !form.semester]}
          />
        </div>
      </section>

      {/* 졸업 예정시점 */}
      <section className={styles.section}>
        <h2 id="apply-field-graduation-title" className={styles.sectionTitle}>
          졸업 예정시점
        </h2>
        <div
          id="apply-field-graduation"
          role="group"
          aria-labelledby="apply-field-graduation-title"
          tabIndex={-1}
          className={styles.groupContainer}
        >
          <div className={styles.row}>
            <SelectField
              label="졸업년도"
              options={GRADUATION_YEARS}
              value={form.graduationYear}
              errorId={submitted && !form.graduationYear ? 'apply-error-graduation' : undefined}
              onChange={(v) => setField('graduationYear', v)}
            />
            <SelectField
              label="졸업월"
              options={MONTHS}
              value={form.graduationMonth}
              errorId={submitted && !form.graduationMonth ? 'apply-error-graduation' : undefined}
              onChange={(v) => setField('graduationMonth', v)}
            />
          </div>
          <RowFieldError
            id="apply-error-graduation"
            show={submitted}
            emptyColumns={[!form.graduationYear, !form.graduationMonth]}
          />
        </div>
      </section>

      {/* 대학원 진학 여부 */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>대학원 진학 여부</h2>
        <div className={styles.groupContainer}>
          <RadioGroup
            name="gradSchool"
            options={GRAD_SCHOOL_OPTIONS}
            value={form.gradSchoolPlan === null ? null : String(form.gradSchoolPlan)}
            className={styles.radioButton}
            onChange={(value) =>
              setField('gradSchoolPlan', value === null ? null : value === 'true')
            }
          />
          <FieldError show={submitted && form.gradSchoolPlan === null} />
        </div>
      </section>

      {interviewQuestion && onInterviewAnswerChange && (
        <section className={styles.interviewSection}>
          <h2 className={styles.sectionTitle}>{interviewQuestion.content}</h2>
          {interviewDescription && (
            <p className={styles.interviewDescription}>
              {interviewDescription.replace(/\\n/g, '\n')}
            </p>
          )}
          <TableQuestion
            question={interviewQuestion}
            answer={interviewAnswer}
            onChange={onInterviewAnswerChange}
          />
        </section>
      )}

      <div className={styles.footer} onClick={handleNext}>
        <div>다음페이지</div> <ArrowRight />
      </div>
    </div>
  );
};

export default PersonalInfoSection;
