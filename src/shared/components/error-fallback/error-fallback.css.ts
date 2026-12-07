import { style } from '@vanilla-extract/css';

import { media } from '@/shared/styles/breakpoints';

import { themeVars } from '@/shared/styles/theme.css';
import { typography } from '@/shared/styles/typography.css';

export const container = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '2.4rem',
  minHeight: '60vh',
  padding: '0 2.4rem',
  textAlign: 'center',
  backgroundColor: themeVars.color.grayscale.black,
});

export const title = style({
  ...typography.h3_bd_28,
  color: themeVars.color.grayscale.white,
  '@media': {
    [media.mobile]: {
      ...typography.h4_bd_24,
    },
  },
});

export const body = style({
  ...typography.body4_rg_18,
  color: themeVars.color.grayscale[300],
  '@media': {
    [media.mobile]: {
      ...typography.body5_rg_16,
    },
  },
});

export const actions = style({
  display: 'flex',
  gap: '1.2rem',
});
