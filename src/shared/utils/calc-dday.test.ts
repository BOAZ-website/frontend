import { calcDDay } from './calc-dday';

describe('시간대', () => {
  it('테스트 프로세스가 KST(UTC+9)로 고정된다', () => {
    expect(new Date().getTimezoneOffset()).toBe(-540);
  });
});

describe('calcDDay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T10:00:00+09:00'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('같은 날이면 0', () => {
    expect(calcDDay('2026-12-22T00:00:00+09:00')).toBe(0);
  });

  it('내일이면 1', () => {
    expect(calcDDay('2026-12-23T00:00:00+09:00')).toBe(1);
  });

  it('어제면 -1', () => {
    expect(calcDDay('2026-12-21T00:00:00+09:00')).toBe(-1);
  });

  it('현재가 23:59여도 내일은 1', () => {
    vi.setSystemTime(new Date('2026-12-22T23:59:00+09:00'));
    expect(calcDDay('2026-12-23T00:00:00+09:00')).toBe(1);
  });
});
