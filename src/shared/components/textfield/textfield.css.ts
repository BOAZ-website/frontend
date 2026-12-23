import { recipe } from '@vanilla-extract/recipes';

import { themeVars } from '@/shared/styles/theme.css';
import { typography } from '@/shared/styles/typography.css';

export const textFieldRecipe = recipe({
  base: {
    width: '100%',
    backgroundColor: 'transparent',
    color: themeVars.color.grayscale[100],
    ...typography.body4_rg_18,
    border: 'none',
    borderBottom: `1px solid ${themeVars.color.grayscale[400]}`,
    resize: 'none',

    '::placeholder': {
      color: themeVars.color.grayscale[400],
    },

    // 텍스트 입력은 클릭에도 포커스를 보여야 하므로 :focus 기준(text-field.md). 보더 1px + box-shadow 1px로 아래선 2px.
    // completed·error는 보더 색이 포커스 색과 같아 굵기 차이로 구분함
    ':focus': {
      borderColor: themeVars.color.primary[100],
      boxShadow: `0 1px 0 0 ${themeVars.color.primary[100]}`,
    },

    // 밑줄형 예외(design-system accessibility.md): outline 대신 보더 색 변화로 포커스를 표시
    ':focus-visible': {
      outline: 'none',
    },

    // 강제 색상 모드는 box-shadow를 지우므로 outline으로 포커스를 표시함
    '@media': {
      '(forced-colors: active)': {
        selectors: {
          '&:focus': {
            outline: '2px solid Highlight',
            outlineOffset: '2px',
          },
        },
      },
    },
  },

  variants: {
    error: {
      true: {
        borderColor: themeVars.color.error.red_100,
        backgroundColor: `color-mix(in srgb, ${themeVars.color.error.red_100} 10%, transparent)`,
        ':focus': {
          borderColor: themeVars.color.error.red_100,
          boxShadow: `0 1px 0 0 ${themeVars.color.error.red_100}`,
        },
      },
    },
    completed: {
      true: {
        borderColor: themeVars.color.primary[100],
      },
    },
  },
});
