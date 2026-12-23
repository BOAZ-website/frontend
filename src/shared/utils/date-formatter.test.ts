import { formatKoreanDate, formatRecruitDate } from './date-formatter';

describe('formatKoreanDate', () => {
  it('날짜를 요일과 함께 한국어로 바꾼다', () => {
    expect(formatKoreanDate('2026-12-22')).toBe('2026년 12월 22일 (화)');
  });

  it('ISO 시간이 붙어 있어도 허용한다', () => {
    expect(formatKoreanDate('2026-12-22T09:30:00+09:00')).toBe('2026년 12월 22일 (화)');
  });

  it('없는 날짜나 형식 오류는 빈 문자열', () => {
    expect(formatKoreanDate('2026-02-30')).toBe('');
    expect(formatKoreanDate('abc')).toBe('');
  });
});

describe('formatRecruitDate', () => {
  it('모집 기간을 줄여서 표시한다', () => {
    expect(formatRecruitDate('2026-12-01', '2026-12-31')).toBe('2026.12.01 - 12.31');
  });

  it('형식이 틀리면 throw', () => {
    expect(() => formatRecruitDate('abc', '2026-12-31')).toThrow('Invalid date format');
  });

  it('해가 넘어가도 시작 연도만 표시한다(현재 동작)', () => {
    expect(formatRecruitDate('2026-12-20', '2027-01-10')).toBe('2026.12.20 - 01.10');
  });
});
