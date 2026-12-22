import { tokenStorage } from './token-storage';

const toBase64Url = (json: string) =>
  btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tokenOf = (payload: string) => `h.${payload}.s`;
const tokenWithSub = (sub: unknown) => tokenOf(toBase64Url(JSON.stringify({ sub })));

beforeEach(() => {
  localStorage.clear();
});

describe('getUserIdOf', () => {
  it('문자열 sub를 그대로 돌려준다', () => {
    expect(tokenStorage.getUserIdOf(tokenWithSub('42'))).toBe('42');
  });

  it('숫자 sub는 문자열로 바꿔 돌려준다', () => {
    expect(tokenStorage.getUserIdOf(tokenWithSub(7))).toBe('7');
  });

  it('base64url 문자(-, _)와 패딩 없는 payload도 읽는다', () => {
    const json = JSON.stringify({ sub: '1', x: '???~~~~' });
    expect(btoa(json)).toMatch(/[+/]/);
    expect(btoa(json)).toMatch(/=$/);
    const payload = toBase64Url(json);
    expect(payload).toMatch(/[-_]/);
    expect(payload).not.toContain('=');

    expect(tokenStorage.getUserIdOf(tokenOf(payload))).toBe('1');
  });

  it('단어 문자가 아닌 sub는 null이다', () => {
    expect(tokenStorage.getUserIdOf(tokenWithSub('a/b'))).toBeNull();
  });

  it('sub가 없으면 null이다', () => {
    expect(tokenStorage.getUserIdOf(tokenOf(toBase64Url('{}')))).toBeNull();
  });

  it('점이 없는 문자열은 null이다', () => {
    expect(tokenStorage.getUserIdOf('no-dot-token')).toBeNull();
  });

  it('JSON이 깨진 payload는 null이다', () => {
    expect(tokenStorage.getUserIdOf(tokenOf(btoa('{broken')))).toBeNull();
  });

  it('토큰이 null이면 null이다', () => {
    expect(tokenStorage.getUserIdOf(null)).toBeNull();
  });
});

describe('저장소', () => {
  it('set은 access_token 키에 저장한다', () => {
    tokenStorage.set('abc');
    expect(localStorage.getItem('access_token')).toBe('abc');
  });

  it('get은 access_token 키의 값을 읽는다', () => {
    localStorage.setItem('access_token', 'xyz');
    expect(tokenStorage.get()).toBe('xyz');
  });

  it('remove는 access_token 키를 지운다', () => {
    localStorage.setItem('access_token', 'xyz');
    tokenStorage.remove();
    expect(localStorage.getItem('access_token')).toBeNull();
  });

  it('getUserId는 저장된 토큰에서 계정을 읽는다', () => {
    tokenStorage.set(tokenWithSub('9'));
    expect(tokenStorage.getUserId()).toBe('9');
  });
});
