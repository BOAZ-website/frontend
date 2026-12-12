import { globalStyle, style } from '@vanilla-extract/css';

import { media } from '@/shared/styles/breakpoints';

import { themeVars } from '@/shared/styles/theme.css';
import { typography } from '@/shared/styles/typography.css';

export const container = style({
  display: 'flex',
  flexDirection: 'column',
  gap: '10rem',
  width: '100%',
  '@media': {
    [media.mobile]: {
      gap: '6rem',
    },
  },
});

export const trackSection = style({
  display: 'flex',
  flexDirection: 'column',
  gap: '2.4rem',
});

export const trackTitle = style({
  ...typography.h2_bd_30,
  color: themeVars.color.grayscale.white,
});

export const trackOptions = style({
  display: 'flex',
  gap: '2rem',
});

export const trackCard = style({
  display: 'flex',
  alignItems: 'center',
  gap: '1.6rem',
  flex: 1,
  padding: '2.4rem',
  border: `1px solid ${themeVars.color.grayscale[800]}`,
  borderRadius: themeVars.radius.xs,
  cursor: 'pointer',
  transition: 'border-color 0.2s ease',
});

export const trackCardSelected = style({
  borderColor: themeVars.color.primary[100],
});

export const footer = style({
  display: 'flex',
  flexDirection: 'column',
  gap: '2.4rem',
  '@media': {
    [media.mobile]: {
      gap: '2.3rem',
    },
  },
});

export const loadError = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '1.6rem',
  ...typography.text_rg_14,
  color: themeVars.color.error.red_100,
});

export const retryButton = style({
  padding: 0,
  border: 'none',
  background: 'none',
  font: 'inherit',
  color: 'inherit',
  textDecoration: 'underline',
  cursor: 'pointer',
  selectors: {
    '&:disabled': {
      cursor: 'not-allowed',
      opacity: 0.5,
    },
  },
});

export const checkboxRow = style({
  display: 'flex',
  alignItems: 'center',
  gap: '1rem',
  cursor: 'pointer',
  '@media': {
    [media.mobile]: {
      gap: '1.6rem',
    },
  },
});

/** 체크박스와 동의 제목. '전문 보기' 버튼은 이 라벨 밖에 둬서 눌러도 체크가 바뀌지 않게 한다. */
export const checkboxLabelGroup = style({
  display: 'flex',
  alignItems: 'center',
  gap: '1rem',
  cursor: 'pointer',
  '@media': {
    [media.mobile]: {
      gap: '1.6rem',
    },
  },
});

export const checkbox = style({
  width: '2.4rem',
  height: '2.4rem',
  accentColor: '#7964F9',
  cursor: 'pointer',
  flexShrink: 0,
  '@media': {
    [media.mobile]: {
      width: '2rem',
      height: '2rem',
    },
  },
});

export const checkboxLabel = style({
  ...typography.body3_bd_18,
  color: themeVars.color.grayscale.white,
  '@media': {
    [media.mobile]: {
      ...typography.body5_rg_16,
    },
  },
});

export const viewFullButton = style({
  ...typography.text_rg_14,
  color: themeVars.color.grayscale[100],
  border: `1px solid ${themeVars.color.grayscale[400]}`,
  borderRadius: '8px',
  padding: '0.4rem 1.2rem',
  marginLeft: '1.6rem',
  flexShrink: 0,
  '@media': {
    [media.mobile]: {
      ...typography.body6_rg_10,
      padding: '0.4rem 0.8rem',
      marginLeft: 'auto',
    },
  },
});

export const consentWrapper = style({
  display: 'flex',
  flexDirection: 'column',
  gap: '1.6rem',
});

export const consentDetail = style({
  display: 'flex',
  flexDirection: 'column',
  gap: '1.2rem',
  padding: '0 2rem',
  backgroundColor: themeVars.color.grayscale[900],
  borderRadius: themeVars.radius.xs,
  overflow: 'hidden',
  maxHeight: 0,
  transition: 'max-height 0.35s ease, padding 0.35s ease',
});

export const consentDetailOpen = style({
  maxHeight: '100rem',
  padding: '2rem',
  border: `1px solid ${themeVars.color.grayscale[600]}`,
  '@media': {
    [media.mobile]: {
      padding: '1.4rem 1.2rem',
    },
  },
});

export const consentIntro = style({
  ...typography.body5_rg_16,
  color: themeVars.color.grayscale[200],
  lineHeight: '1.6',
  '@media': {
    [media.mobile]: {
      ...typography.body6_rg_10,
    },
  },
});

export const consentTable = style({
  width: '100%',
  borderCollapse: 'collapse',
  ...typography.text_rg_14,
  color: themeVars.color.grayscale[200],
  '@media': {
    [media.mobile]: {
      ...typography.body6_rg_10,
    },
  },
});

globalStyle(`${consentTable} th`, {
  padding: '0.8rem 1.2rem',
  backgroundColor: themeVars.color.grayscale[800],
  border: `1px solid ${themeVars.color.grayscale[600]}`,
  textAlign: 'left',
  fontWeight: themeVars.fontWeight.semibold,
  whiteSpace: 'nowrap',
  '@media': {
    [`screen and (max-width: 768px)`]: {
      whiteSpace: 'normal',
      padding: '0.6rem 0.8rem',
    },
  },
});

globalStyle(`${consentTable} td`, {
  padding: '0.8rem 1.2rem',
  border: `1px solid ${themeVars.color.grayscale[600]}`,
  lineHeight: '1.5',
  '@media': {
    [`screen and (max-width: 768px)`]: {
      padding: '0.6rem 0.8rem',
    },
  },
});

export const consentNote = style({
  ...typography.text_rg_14,
  color: themeVars.color.grayscale[400],
  lineHeight: '1.6',
  '@media': {
    [media.mobile]: {
      ...typography.body6_rg_10,
    },
  },
});

export const consentLink = style({
  color: themeVars.color.primary[100],
  textDecoration: 'underline',
});
