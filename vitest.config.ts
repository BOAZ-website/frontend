import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config';

// calc-dday 등이 로컬 시간대에 의존함. 사용자 기준(KST)으로 고정
process.env.TZ = 'Asia/Seoul';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      unstubGlobals: true,
      unstubEnvs: true,
      coverage: {
        provider: 'v8',
        reporter: ['text', 'lcov'],
        reportsDirectory: './coverage',
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          'src/**/*.d.ts',
          'src/**/*.test.{ts,tsx}',
          'src/test/**',
          'src/shared/api/mock/**',
          'src/**/*.css.ts',
          'src/app/main.tsx',
        ],
      },
    },
  })
);
