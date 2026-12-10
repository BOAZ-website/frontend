import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router';

import { MONTHS } from '@/widgets/apply/apply-dropdown';
import { loadLocalDraft } from '@/widgets/apply/model/apply-draft';
import {
  parseBirthDate,
  parseGraduationDate,
  parseLastSemester,
} from '@/widgets/apply/model/draft-parser';
import { APPLY_QUERY_OPTIONS } from '@/widgets/apply/model/query-options';
import { useGetDraft } from '@/widgets/apply/model/use-get-draft';
import type { PersonalInfoForm } from '@/widgets/apply/model/use-personal-info-form';
import { usePersonalInfoForm } from '@/widgets/apply/model/use-personal-info-form';
import { usePutDraft } from '@/widgets/apply/model/use-put-draft';
import { useSaveDraft } from '@/widgets/apply/model/use-save-draft';
import { useSubmitApplication } from '@/widgets/apply/model/use-submit-application';
import type { DraftStatus } from '@/widgets/apply/ui/agreement-step/agreement-step';
import AgreementStep from '@/widgets/apply/ui/agreement-step/agreement-step';
import ApplyTitleSection from '@/widgets/apply/ui/apply-title-section';
import PersonalInfoSection from '@/widgets/apply/ui/personal-info-section';
import QuestionSection from '@/widgets/apply/ui/question-section/question-section';
import { RECRUITMENT_QUERY_OPTIONS } from '@/widgets/recruiting/model/recruitment.query-options';
import type { AnswerRequest, ApplicationRequest, DraftRequest, Track } from '@/shared/api/types';
import { useRecruitmentDeadline } from '@/shared/queries/use-recruitment-deadline';
import { useRecruitmentStatus } from '@/shared/queries/use-recruitment-status';
import { ROUTE_PATH } from '@/shared/router/paths';
import { formatKoreanDate } from '@/shared/utils/date-formatter';

import * as styles from './apply-page.css';

const STEPS = ['지원자 정보 입력', '공통 질문', '부문 질문', '추가 정보'] as const;
const LAST_STEP = STEPS.length;

const ApplyPage = () => {
  const {
    data: deadline,
    isError: isDeadlineError,
    refetch: refetchDeadline,
  } = useRecruitmentDeadline();
  const { data: status } = useRecruitmentStatus();
  const { data: recruitment } = useQuery(RECRUITMENT_QUERY_OPTIONS.DETAIL(status?.term));
  const recruitmentId = deadline?.recruitment_id ?? 0;

  const recruitPeriod =
    recruitment?.start_date && recruitment?.end_date
      ? `${formatKoreanDate(recruitment.start_date)} ~ ${formatKoreanDate(recruitment.end_date)}`
      : undefined;

  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  // 제출 직전 날짜 검사에 걸려 지원자 정보로 돌려보낼 때 빈 칸 오류를 바로 보여 주기 위함
  const [showPersonalInfoErrors, setShowPersonalInfoErrors] = useState(false);
  const personalInfo = usePersonalInfoForm();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [currentStep]);

  const draftQueryState = useGetDraft(recruitmentId);
  const draftRestoredRef = useRef(false);

  useEffect(() => {
    if (draftRestoredRef.current || recruitmentId === 0) {
      return;
    }
    if (draftQueryState.state === 'loading') {
      return;
    }

    if (draftQueryState.state === 'submitted') {
      return;
    }

    // 조회에 실패했으면 복원도 자동 저장도 시작하지 않고 재시도를 기다림
    if (draftQueryState.state === 'error') {
      return;
    }

    draftRestoredRef.current = true;

    if (draftQueryState.state === 'draft') {
      const d = draftQueryState.data;

      if (d.track && d.track !== 'ALL') {
        personalInfo.setField('track', d.track);
      }
      if (d.name) {
        personalInfo.setField('name', d.name);
      }
      if (d.email) {
        personalInfo.setField('email', d.email);
      }
      if (d.phone) {
        personalInfo.setField('phone', d.phone);
      }
      if (d.university) {
        personalInfo.setField('university', d.university);
      }
      if (d.major) {
        personalInfo.setField('major', d.major);
      }
      if (d.minor_double_major) {
        personalInfo.setField('additionalDegrees', d.minor_double_major);
      }
      if (d.military_status) {
        personalInfo.setField('militaryStatus', d.military_status);
      }
      if (d.grad_school_plan !== undefined && d.grad_school_plan !== null) {
        personalInfo.setField('gradSchoolPlan', d.grad_school_plan);
      }
      if (d.birth_date) {
        const { birthYear, birthMonth, birthDay } = parseBirthDate(d.birth_date);
        personalInfo.setField('birthYear', birthYear);
        personalInfo.setField('birthMonth', birthMonth);
        personalInfo.setField('birthDay', birthDay);
      }
      if (d.graduation_date) {
        const { graduationYear, graduationMonth } = parseGraduationDate(d.graduation_date);
        personalInfo.setField('graduationYear', graduationYear);
        personalInfo.setField('graduationMonth', graduationMonth);
      }
      if (d.last_semester) {
        const { academicGrade, semester } = parseLastSemester(d.last_semester);
        personalInfo.setField('academicGrade', academicGrade);
        personalInfo.setField('semester', semester);
      }
      if (d.answers && d.answers.length > 0) {
        const restoredAnswers: Record<string, string> = {};
        d.answers.forEach(({ question_id, answer }) => {
          if (question_id == null || answer == null) {
            return;
          }
          restoredAnswers[String(question_id)] =
            typeof answer === 'object' ? JSON.stringify(answer) : String(answer);
        });
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setAnswers(restoredAnswers);
      }
      return;
    }

    if (draftQueryState.state === 'empty') {
      const local = loadLocalDraft(recruitmentId);
      if (!local) {
        return;
      }

      const p = local.personalInfo as Partial<PersonalInfoForm>;
      if (p.track) {
        personalInfo.setField('track', p.track);
      }
      if (p.name) {
        personalInfo.setField('name', p.name);
      }
      if (p.email) {
        personalInfo.setField('email', p.email);
      }
      if (p.phone) {
        personalInfo.setField('phone', p.phone);
      }
      if (p.university) {
        personalInfo.setField('university', p.university);
      }
      if (p.major) {
        personalInfo.setField('major', p.major);
      }
      if (p.additionalDegrees) {
        personalInfo.setField('additionalDegrees', p.additionalDegrees);
      }
      if (p.militaryStatus) {
        personalInfo.setField('militaryStatus', p.militaryStatus);
      }
      if (p.gradSchoolPlan !== undefined && p.gradSchoolPlan !== null) {
        personalInfo.setField('gradSchoolPlan', p.gradSchoolPlan);
      }
      if (p.birthYear) {
        personalInfo.setField('birthYear', p.birthYear);
      }
      // 이전 버전이 저장한 로컬 초안에는 "0월"이 있을 수 있어, 1~12월이 아니면 빈 값으로 넣어 다시 고르게 함
      if (p.birthMonth) {
        personalInfo.setField('birthMonth', MONTHS.includes(p.birthMonth) ? p.birthMonth : '');
      }
      if (p.birthDay) {
        personalInfo.setField('birthDay', p.birthDay);
      }
      if (p.graduationYear) {
        personalInfo.setField('graduationYear', p.graduationYear);
      }
      if (p.graduationMonth) {
        personalInfo.setField(
          'graduationMonth',
          MONTHS.includes(p.graduationMonth) ? p.graduationMonth : ''
        );
      }
      if (p.academicGrade) {
        personalInfo.setField('academicGrade', p.academicGrade);
      }
      if (p.semester) {
        personalInfo.setField('semester', p.semester);
      }

      if (local.answers) {
        setAnswers(local.answers);
      }
    }
  }, [draftQueryState, personalInfo, recruitmentId]);

  // 마감 조회가 실패하면 공고 ID를 영영 알 수 없어 loading에 머물므로 error로 보고 다시 시도하게 함
  // (데이터 없이 다시 조회하면 쿼리가 pending으로 돌아가 loading 표시로 바뀜)
  const isDeadlineFailed = deadline ? !deadline.recruitment_id : isDeadlineError;
  const draftStatus: DraftStatus = isDeadlineFailed
    ? 'error'
    : recruitmentId === 0 || draftQueryState.state === 'loading'
      ? 'loading'
      : draftQueryState.state === 'error'
        ? 'error'
        : 'ready';

  const { form } = personalInfo;
  const track = form.track;

  const { data: allQuestions = [] } = useQuery({
    ...APPLY_QUERY_OPTIONS.QUESTIONS(recruitmentId, track ?? 'ANALYSIS'),
    enabled: recruitmentId > 0,
  });

  const buildAnswers = (): AnswerRequest[] => {
    const result: AnswerRequest[] = [];
    for (const [key, value] of Object.entries(answers)) {
      if (key.includes('__extra_')) {
        continue;
      }
      const question = allQuestions.find((q) => String(q.question_id) === key);
      let answer: unknown = value;
      if (question?.type === 'TABLE') {
        try {
          answer = JSON.parse(value);
        } catch {
          answer = value;
        }
      }
      result.push({ question_id: parseInt(key, 10), answer });
    }
    return result;
  };

  const draftPayload: DraftRequest = {
    track: track ?? undefined,
    name: form.name || undefined,
    email: form.email || undefined,
    phone: form.phone || undefined,
    university: form.university || undefined,
    major: form.major || undefined,
    minor_double_major: form.additionalDegrees.length > 0 ? form.additionalDegrees : undefined,
    military_status: form.militaryStatus ?? undefined,
    grad_school_plan: form.gradSchoolPlan ?? undefined,
    ...(() => {
      try {
        const payload = personalInfo.toApiPayload();
        // 월을 고르지 않으면 "-00"이 되므로 01~12월만 서버 임시저장으로 보낸다.
        const isValidDate = (s: string) => /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(s);
        const isValidMonth = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
        return {
          birth_date: isValidDate(payload.birth_date) ? payload.birth_date : undefined,
          graduation_date: isValidMonth(payload.graduation_date)
            ? payload.graduation_date
            : undefined,
          last_semester: payload.last_semester > 0 ? payload.last_semester : undefined,
        };
      } catch {
        return {};
      }
    })(),
    answers: buildAnswers(),
  };

  const isRestoredOrEmpty =
    // eslint-disable-next-line react-hooks/refs
    draftRestoredRef.current ||
    (draftQueryState.state !== 'loading' && draftQueryState.state === 'empty');

  useSaveDraft({
    recruitmentId,
    personalInfo: form,
    answers,
    enabled: isRestoredOrEmpty && currentStep > 0,
  });

  const {
    handleClickSaveDraft,
    isPutDraftPending,
    isSaveSuccess,
    pauseAndWaitForDraft,
    resumeDraft,
  } = usePutDraft({
    recruitmentId,
    draft: draftPayload,
    enabled: isRestoredOrEmpty && currentStep > 0,
  });

  const submitMutation = useSubmitApplication(recruitmentId);

  // 면접 가능 시간 질문: COMMON TABLE multiple=true 인 질문을 step 1에 표시
  const interviewQuestion = allQuestions.find(
    (q) =>
      q.category === 'COMMON' &&
      q.type === 'TABLE' &&
      (q.metadata as unknown as { multiple?: boolean })?.multiple === true
  );
  // order_num=99인 선택 공통 질문(공통6)은 마지막 별도 스텝으로 분리
  const optionalCommonQuestion = allQuestions.find(
    (q) => q.category === 'COMMON' && (q.order_num ?? 0) >= 99
  );
  const commonQuestions = allQuestions.filter(
    (q) => q.category === 'COMMON' && q !== interviewQuestion && q !== optionalCommonQuestion
  );
  const trackQuestions = allQuestions.filter((q) => q.category !== 'COMMON');

  const handleNext = () => setCurrentStep((prev) => Math.min(prev + 1, LAST_STEP));
  const handlePrev = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const setAnswer = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleTrackChange = () => {
    setAnswers({});
  };

  const handlePersonalInfoNext = (selectedTrack: Track) => {
    personalInfo.setField('track', selectedTrack);
    handleNext();
  };

  const isSubmittingRef = useRef(false);

  const handleSubmit = async () => {
    if (isSubmittingRef.current || submitMutation.isPending) {
      return;
    }
    // 1단계를 통과한 뒤 늦게 도착한 초안이 드롭다운 칸을 비우거나 잘못된 월로 덮을 수 있어 제출 직전에 다시 확인함
    // (학년·학기가 비면 last_semester가 음수로 계산됨)
    const hasInvalidField =
      !form.birthYear ||
      !MONTHS.includes(form.birthMonth) ||
      !form.birthDay ||
      !form.graduationYear ||
      !MONTHS.includes(form.graduationMonth) ||
      !form.academicGrade ||
      !form.semester;
    if (hasInvalidField) {
      alert('입력하지 않은 항목이 있거나 형식이 올바르지 않습니다.\n항목을 다시 확인해 주세요.');
      setShowPersonalInfoErrors(true);
      setCurrentStep(1);
      return;
    }
    const confirmed = window.confirm('제출하면 중복 제출이 불가합니다. 제출하시겠습니까?');
    if (!confirmed) {
      return;
    }
    isSubmittingRef.current = true;
    // 자동 임시저장과 제출이 겹치면 늦게 끝난 임시저장이 제출한 답변을 덮어쓸 수 있어, 저장을 멈추고 끝나기를 기다린 뒤 제출함
    const release = () => {
      isSubmittingRef.current = false;
      resumeDraft();
    };
    try {
      // 확인을 누른 시점의 답변을 제출함. 기다리는 동안 화면에서 고친 내용이 섞이지 않게 먼저 만듦
      const payload = {
        ...personalInfo.toApiPayload(),
        answers: buildAnswers(),
      } as ApplicationRequest;
      const draftSettled = await pauseAndWaitForDraft();
      if (!draftSettled) {
        release();
        alert('임시저장 응답이 늦어 제출하지 않았습니다. 잠시 후 다시 제출해 주세요.');
        return;
      }
      submitMutation.mutate(payload, { onError: release });
    } catch (error) {
      // 제출 요청을 만들기 전에 예외가 나면 제출 잠금과 자동 저장 정지를 풀어 다시 시도할 수 있게 함
      release();
      throw error;
    }
  };

  const trackSectionProps = {
    answers,
    onAnswerChange: setAnswer,
    onPrev: handlePrev,
    track: track ?? undefined,
    term: status?.term,
  };

  // 모집 기간이 아닐 때 접근 못하도록
  if (status && status.is_active === false) {
    return <Navigate to={ROUTE_PATH.HOME} replace />;
  }

  // 403 - 이미 제출된 경우
  // TODO: 제출 완료 전용 컴포넌트로 교체
  if (draftQueryState.state === 'submitted') {
    alert('이미 제출된 지원서가 있습니다.');
    return <Navigate to={ROUTE_PATH.HOME} replace />;
  }

  return (
    <main className={currentStep === 0 ? styles.containerAgreement : styles.container}>
      <ApplyTitleSection
        currentStep={currentStep - 1}
        showProgressBar={currentStep > 0}
        showSaveDraft={currentStep > 0}
        title={
          currentStep === 0
            ? `[BOAZ ${status?.term ?? ''}기] 신입 회원 모집`
            : `${STEPS[currentStep - 1]}`
        }
        subtitle={currentStep === 0 ? recruitPeriod : undefined}
        onSaveDraft={handleClickSaveDraft}
        isSavePending={isPutDraftPending}
        isSaveSuccess={isSaveSuccess}
      />

      <section className={styles.content}>
        {currentStep === 0 && (
          <AgreementStep
            term={status?.term}
            brochureUrl={recruitment?.brochure_url}
            draftStatus={draftStatus}
            onRetry={() => {
              if (isDeadlineFailed) {
                void refetchDeadline();
              } else if (draftQueryState.state === 'error') {
                draftQueryState.refetch();
              }
            }}
            onNext={() => {
              // 조회가 끝나기 전에 넘어가면 불러온 답변이 화면에 반영되지 않고 이후 저장이 덮어씀
              if (draftStatus === 'ready') {
                handleNext();
              }
            }}
          />
        )}
        {currentStep === 1 && (
          <PersonalInfoSection
            formContext={personalInfo}
            onNext={handlePersonalInfoNext}
            onTrackChange={handleTrackChange}
            interviewQuestion={interviewQuestion}
            interviewAnswer={
              interviewQuestion ? (answers[String(interviewQuestion.question_id)] ?? '') : ''
            }
            onInterviewAnswerChange={setAnswer}
            interviewDescription={
              (interviewQuestion as unknown as { description?: string })?.description
            }
            term={status?.term}
            showErrorsOnMount={showPersonalInfoErrors}
          />
        )}
        {currentStep === 2 && (
          <QuestionSection
            questions={commonQuestions}
            answers={answers}
            onAnswerChange={setAnswer}
            onPrev={handlePrev}
            onNext={handleNext}
            supportsTable
            track={track ?? undefined}
            term={status?.term}
          />
        )}
        {currentStep === 3 && (
          <QuestionSection
            {...trackSectionProps}
            questions={trackQuestions}
            onNext={handleNext}
            supportsTable={track === 'ENGINEERING' || track === 'VISUALIZATION'}
          />
        )}
        {currentStep === 4 && (
          <QuestionSection
            questions={optionalCommonQuestion ? [optionalCommonQuestion] : []}
            answers={answers}
            onAnswerChange={setAnswer}
            onPrev={handlePrev}
            onNext={() => void handleSubmit()}
            nextLabel="제출하기"
            track={track ?? undefined}
            term={status?.term}
          />
        )}
      </section>
    </main>
  );
};

export default ApplyPage;
