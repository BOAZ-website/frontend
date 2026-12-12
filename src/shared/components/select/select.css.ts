import { style, styleVariants } from '@vanilla-extract/css';

import { media } from '@/shared/styles/breakpoints';

import { themeVars } from '@/shared/styles/theme.css';
import { typography } from '@/shared/styles/typography.css';

export const container = style({ position: 'relative', zIndex: 100 });

export const backdrop = style({
  position: 'fixed',
  inset: 0,
  zIndex: 99,
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
});

export const trigger = style({
  display: 'flex',
  alignItems: 'center',
  gap: '0.6rem',
  height: '4.8rem',
  padding: '0 1.4rem',
  borderRadius: '20px',
  flexShrink: 0,
  WebkitAppearance: 'none',
  backgroundColor: themeVars.color.grayscale[900],
  border: `1px solid ${themeVars.color.grayscale[800]}`,
  color: themeVars.color.grayscale.white,
  cursor: 'pointer',
  ...typography.body4_rg_18,
  whiteSpace: 'nowrap',
  selectors: {
    '&:hover, &:focus-visible': { backgroundColor: themeVars.color.grayscale[800] },
    '&:focus-visible:not([aria-expanded="true"])': {
      outline: `2px solid ${themeVars.color.grayscale[100]}`,
      outlineOffset: '3px',
    },
  },
  '@media': {
    [media.mobile]: {
      ...typography.body6_rg_12,
      height: '3.2rem',
      padding: '0 0.4rem 0 0.8rem',
      gap: '0.4rem',
    },
    '(forced-colors: active)': {
      ':focus-visible': { outline: '2px solid Highlight', outlineOffset: '2px' },
    },
  },
});

const overlayBase = style({
  position: 'absolute',
  right: 0,
  zIndex: 100,
  display: 'flex',
  flexDirection: 'column',
  minWidth: '100%',
  maxHeight: '24rem',
  overflowY: 'auto',
  borderRadius: '20px',
  backgroundColor: themeVars.color.grayscale[900],
  border: `1px solid ${themeVars.color.grayscale[800]}`,
  '::-webkit-scrollbar': { width: '0.4rem' },
  '::-webkit-scrollbar-thumb': {
    backgroundColor: themeVars.color.grayscale[600],
    borderRadius: '20px',
  },
});

export const overlay = styleVariants({
  filter: [
    overlayBase,
    {
      top: 'calc(100% + 3.8rem)',
      '@media': { [media.mobile]: { top: 'calc(100% + 1rem)' } },
    },
  ],
  below: [overlayBase, { top: 'calc(100% + 0.8rem)' }],
});

export const option = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '1rem',
  padding: '1.2rem 1.6rem',
  flexShrink: 0,
  cursor: 'pointer',
  ...typography.body4_rg_18,
  color: themeVars.color.grayscale.white,
  whiteSpace: 'nowrap',
  outline: 'none',
  selectors: {
    '&[aria-selected="true"]': { color: themeVars.color.primary[100] },
    '&[data-active="true"]': {
      backgroundColor: themeVars.color.grayscale[600],
      color: themeVars.color.grayscale.white,
    },
  },
  '@media': {
    [media.mobile]: { ...typography.body6_rg_12, padding: '0.8rem 1.2rem' },
    '(forced-colors: active)': {
      ':focus-visible': { outline: '2px solid Highlight', outlineOffset: '-2px' },
    },
  },
});

export const chevronIcon = style({
  flexShrink: 0,
  width: '1.6rem',
  height: '1.6rem',
  selectors: { [`${trigger}[aria-expanded="true"] &`]: { transform: 'rotate(180deg)' } },
});
export const mobileHiddenLabel = style({ '@media': { [media.mobile]: { display: 'none' } } });
