import { globalStyle } from '@vanilla-extract/css';

import { themeVars } from './theme.css';

globalStyle('html', {
  fontSize: '62.5%',
  width: '100%',
  wordBreak: 'keep-all',
  WebkitTextSizeAdjust: '100%',
});

globalStyle('html, body', {
  height: '100%',
});

globalStyle('body', {
  fontFamily: "'Pretendard Variable', Pretendard, sans-serif",
  WebkitFontSmoothing: 'antialiased',

  // 다크모드 테마 기본값
  backgroundColor: themeVars.color.grayscale.black,
  color: themeVars.color.grayscale.white,
  transition: 'background-color 0.3s ease, color 0.3s ease',
});

globalStyle('#root', {
  width: '100%',
  minHeight: '100dvh',
  boxShadow: '0 0 24px rgba(0, 0, 0, 0.12)',
});

globalStyle('a', {
  color: 'inherit',
  textDecoration: 'none',
});

globalStyle('ul, ol', {
  listStyle: 'none',
  margin: 0,
  padding: 0,
});

globalStyle('button , input', {
  cursor: 'pointer',
  border: 'none',
  background: 'none',
  padding: 0,
  margin: 0,
});

// 키보드 포커스 표시. 검정 배경 위 stroke.focus(#68CBEC), 마우스 클릭에는 나타나지 않음
// 펼친 목록 항목은 링 대신 배경으로 포커스를 표시하므로 제외(전역 스타일 적용 순서와 무관하게)
globalStyle(':focus-visible:where(:not([role="option"]))', {
  outline: `2px solid ${themeVars.color.sub.lightblue_100}`,
  outlineOffset: '2px',
});

globalStyle('*, *::before, *::after', {
  '@media': {
    '(prefers-reduced-motion: reduce)': {
      animationDuration: '0.01ms !important',
      animationIterationCount: '1 !important',
      transitionDuration: '0.01ms !important',
      scrollBehavior: 'auto',
    },
  },
});
