import { parseBirthDate, parseGraduationDate, parseLastSemester } from './draft-parser';

describe('parseBirthDate', () => {
  it('YYYY-MM-DD를 연·월·일 표기로 나눈다', () => {
    expect(parseBirthDate('2001-03-09')).toEqual({
      birthYear: '2001년',
      birthMonth: '3월',
      birthDay: '9일',
    });
  });

  it('월이 00이면 월만 빈 값으로 돌린다', () => {
    expect(parseBirthDate('2001-00-09')).toEqual({
      birthYear: '2001년',
      birthMonth: '',
      birthDay: '9일',
    });
  });

  it.each(['', '2001-3-9', '20010309', 'abc'])('형식이 틀린 "%s"는 모두 빈 값이다', (value) => {
    expect(parseBirthDate(value)).toEqual({ birthYear: '', birthMonth: '', birthDay: '' });
  });
});

describe('parseGraduationDate', () => {
  it('YYYY-MM을 연·월 표기로 나눈다', () => {
    expect(parseGraduationDate('2027-02')).toEqual({
      graduationYear: '2027년',
      graduationMonth: '2월',
    });
  });

  it('월이 00이면 월만 빈 값으로 돌린다', () => {
    expect(parseGraduationDate('2027-00')).toEqual({
      graduationYear: '2027년',
      graduationMonth: '',
    });
  });

  it('형식이 틀리면 모두 빈 값이다', () => {
    expect(parseGraduationDate('2027')).toEqual({ graduationYear: '', graduationMonth: '' });
  });
});

describe('parseLastSemester', () => {
  it('1은 1학년 1학기다', () => {
    expect(parseLastSemester(1)).toEqual({ academicGrade: '1학년', semester: '1학기' });
  });

  it('2는 1학년 2학기다', () => {
    expect(parseLastSemester(2)).toEqual({ academicGrade: '1학년', semester: '2학기' });
  });

  it('8은 4학년 2학기다', () => {
    expect(parseLastSemester(8)).toEqual({ academicGrade: '4학년', semester: '2학기' });
  });

  it('9는 5학년 이상 1학기다', () => {
    expect(parseLastSemester(9)).toEqual({ academicGrade: '5학년 이상', semester: '1학기' });
  });

  it.each([0, 99])('범위 밖 값 %i는 학년이 빈 값이다', (value) => {
    expect(parseLastSemester(value).academicGrade).toBe('');
  });
});
