import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import svgr from 'vite-plugin-svgr';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: [
          ['babel-plugin-react-compiler', { target: '19' }], 
        ],
      },
    }),
    vanillaExtractPlugin(),
    svgr(),
  ],

  build: {
    // vite 8 기본 CSS 압축기(Lightning CSS)는 backdrop-filter와 -webkit-backdrop-filter를 함께 쓰면
    // 표준 속성을 빼 버려 Chrome·Firefox에서 흐림이 사라짐(#340). esbuild는 두 속성을 모두 남김
    cssMinify: 'esbuild',
  },

  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      '@/app': path.resolve(import.meta.dirname, './src/app'),
      '@/pages': path.resolve(import.meta.dirname, './src/pages'),
      '@/widgets': path.resolve(import.meta.dirname, './src/widgets'),
      '@/entities': path.resolve(import.meta.dirname, './src/entities'),
      '@/features': path.resolve(import.meta.dirname, './src/features'),
      '@/shared': path.resolve(import.meta.dirname, './src/shared'),
    },
  },
});