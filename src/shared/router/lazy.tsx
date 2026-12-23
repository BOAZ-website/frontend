import { lazy } from 'react';

import { loadPage } from '@/shared/lib/chunk-reload';

export const HomePage = lazy(() => loadPage(() => import('@/pages/home-page')));
export const CurriculumPage = lazy(() => loadPage(() => import('@/pages/curriculum-page')));
export const ArchivePage = lazy(() => loadPage(() => import('@/pages/archive-page')));
export const FAQPage = lazy(() => loadPage(() => import('@/pages/faq-page')));
export const RecruitingPage = lazy(() => loadPage(() => import('@/pages/recruiting-page')));
export const PrivacyPage = lazy(() => loadPage(() => import('@/pages/privacy-page')));
export const ApplyPage = lazy(() => loadPage(() => import('@/pages/apply-page')));
