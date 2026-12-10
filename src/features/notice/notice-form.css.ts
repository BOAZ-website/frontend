import { globalStyle, style } from '@vanilla-extract/css';

import { media } from '@/shared/styles/breakpoints';

import { themeVars } from '@/shared/styles/theme.css';
import { typography } from '@/shared/styles/typography.css';

export const wrapper = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '1.2rem',
  '@media': {
    [media.mobile]: {
      width: '100%',
    },
  },
});

export const container = style({
  display: 'flex',
  alignItems: 'center',
  width: '70.6rem',
  height: '6.5rem',
  padding: '2rem 1rem 2rem 3rem',
  backgroundColor: themeVars.color.grayscale.white,
  boxSizing: 'border-box',
  overflow: 'hidden',
  borderRadius: '40px',
  selectors: {
    // 링이 overflow: hidden에 잘리지 않도록 컨테이너 바깥선에 그림. 흰 배경이라 focus-inverse(#7A64F9, 4.18)
    '&:has(input:focus-visible)': {
      outline: `2px solid ${themeVars.color.primary[100]}`,
      outlineOffset: '2px',
    },
  },
  '@media': {
    [media.mobile]: {
      width: '100%',
      flex: 1,
      height: '4.4rem',
      padding: '0.4rem 0.4rem 0.4rem 0.8rem',
    },
  },
});

// 보라 버튼은 안쪽에 흰 링(4.18)
globalStyle(`${container} button:focus-visible`, {
  outlineColor: themeVars.color.grayscale.white,
  outlineOffset: '-4px',
});

export const inputField = style({
  flex: 1,
  backgroundColor: 'transparent',
  color: themeVars.color.grayscale.black,
  ...typography.body4_rg_18,

  ':focus-visible': {
    outline: 'none',
  },

  '::placeholder': {
    color: themeVars.color.grayscale[400],
  },
  '@media': {
    [media.mobile]: {
      ...typography.body6_rg_10,
    },
  },
});
