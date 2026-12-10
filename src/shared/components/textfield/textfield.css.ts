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

    ':focus': {
      borderColor: themeVars.color.primary[100],
    },

    // 밑줄형 예외(design-system accessibility.md): outline 대신 보더 색 변화로 포커스를 표시
    ':focus-visible': {
      outline: 'none',
    },
  },

  variants: {
    error: {
      true: {
        borderColor: themeVars.color.error.red_100,
        backgroundColor: `color-mix(in srgb, ${themeVars.color.error.red_100} 10%, transparent)`,
        ':focus': {
          borderColor: themeVars.color.error.red_100,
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
