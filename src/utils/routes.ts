import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { UserRole } from '../types/school';

export type PublicPage = 'home' | 'timetable';

export const PUBLIC_PATHS = {
  home: '/',
  news: '/xeberler',
  honors: '/fexrlerimiz',
  about: '/haqqimizda',
  contact: '/elaqe',
  timetable: '/ders-cedveli',
  login: '/giris',
} as const;

export function getPublicPath(page: PublicPage, sectionId?: string): string {
  if (page === 'timetable') return PUBLIC_PATHS.timetable;
  switch (sectionId) {
    case 'news':
      return PUBLIC_PATHS.news;
    case 'honors':
      return PUBLIC_PATHS.honors;
    case 'about':
      return PUBLIC_PATHS.about;
    case 'contact':
      return PUBLIC_PATHS.contact;
    default:
      return PUBLIC_PATHS.home;
  }
}

export function resolvePublicRoute(pathname: string): {
  page: PublicPage;
  sectionId?: string;
} {
  const clean = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  if (clean === '/ders-cedveli' || clean === '/cedvel' || clean === '/timetable') {
    return { page: 'timetable' };
  }
  if (
    clean === '/xeberler' ||
    clean === '/duyurular' ||
    clean === '/elanlar' ||
    clean === '/news'
  ) {
    return { page: 'home', sectionId: 'news' };
  }
  if (clean === '/fexrlerimiz' || clean === '/nailiyyetler' || clean === '/honors') {
    return { page: 'home', sectionId: 'honors' };
  }
  if (clean === '/haqqimizda' || clean === '/hakkimizda' || clean === '/about') {
    return { page: 'home', sectionId: 'about' };
  }
  if (clean === '/elaqe' || clean === '/iletisim' || clean === '/contact') {
    return { page: 'home', sectionId: 'contact' };
  }
  return { page: 'home', sectionId: 'hero' };
}

export const ROLE_TO_SLUG: Record<UserRole, string> = {
  student: 'sagird',
  teacher: 'muellim',
  parent: 'valideyn',
  admin: 'direktor',
};

export const SLUG_TO_ROLE: Record<string, UserRole> = {
  sagird: 'student',
  student: 'student',
  muellim: 'teacher',
  teacher: 'teacher',
  valideyn: 'parent',
  parent: 'parent',
  direktor: 'admin',
  admin: 'admin',
};

export const DEFAULT_CABINET_TAB: Record<UserRole, string> = {
  student: 'overview',
  teacher: 'dashboard',
  parent: 'summary',
  admin: 'dashboard',
};

const ROLE_TAB_SLUGS: Record<UserRole, Record<string, string>> = {
  student: {
    overview: 'icmal',
    schedule: 'cedvel',
    journal: 'jurnal',
    attendance: 'davamiyyet',
    exams: 'imtahanlar',
    quiz: 'testler',
    dimSimulator: 'dim-simulyator',
    studyPlanner: 'planlayici',
    homework: 'tapsiriqlar',
    library: 'kitabxana',
    portfolio: 'portfel',
    league: 'stem-liqa',
    chat: 'mesajlar',
  },
  teacher: {
    dashboard: 'icmal',
    risk: 'risk-radari',
    journal: 'jurnal',
    attendance: 'davamiyyet',
    mySchedule: 'cedvelim',
    tasks: 'tapsiriqlar',
    quiz: 'testler',
    library: 'kitabxana',
    approvalsResources: 'tesdiq-ve-bronu',
    homeroom: 'sinif-rehberliyi',
    league: 'stem-liqa',
    chat: 'mesajlar',
    security: 'tehlukesizlik',
  },
  parent: {
    summary: 'icmal',
    digest: 'heftelik-xulase',
    grades: 'qiymetler',
    attendance: 'davamiyyet',
    schedule: 'cedvel',
    homework: 'tapsiriqlar',
    discipline: 'nailiyyetler',
    messages: 'muraciet',
    directorAppeals: 'direktorla-gorus',
    chat: 'mesajlar',
    security: 'tehlukesizlik',
  },
  admin: {
    dashboard: 'statistika',
    approvals: 'tesdiq-merkezi',
    risk: 'risk-radari',
    calendar: 'imtahan-teqvimi',
    schedule: 'ders-cedveli',
    resources: 'kabinetler',
    teachers: 'muellim-yuku',
    transfers: 'kocurme-arxiv',
    users: 'istifadeciler',
    discipline: 'seref-lovhesi',
    league: 'stem-liqa',
    appeals: 'muraciet-elanlar',
    feedbacks: 'geri-bildirimler',
    cms: 'xeberler-cms',
    library: 'kitabxana',
    chat: 'mesajlar',
    proctoring: 'proktorinq',
    reports: 'hesabatlar',
  },
};

export function resolveCabinetTab(role: UserRole, tabParam?: string): string {
  const defaultTab = DEFAULT_CABINET_TAB[role];
  if (!tabParam) return defaultTab;

  const clean = tabParam.trim().toLowerCase();
  const mapping = ROLE_TAB_SLUGS[role];

  // Match by raw tabId (case-insensitive)
  const exactTab = Object.keys(mapping).find((id) => id.toLowerCase() === clean);
  if (exactTab) return exactTab;

  // Match by URL slug
  const bySlug = Object.entries(mapping).find(([, slug]) => slug === clean);
  if (bySlug) return bySlug[0];

  return defaultTab;
}

export function getCabinetUrl(role: UserRole, tabId?: string): string {
  const roleSlug = ROLE_TO_SLUG[role];
  const resolvedTab = resolveCabinetTab(role, tabId);
  const tabSlug = ROLE_TAB_SLUGS[role][resolvedTab] || resolvedTab;
  return `/kabinet/${roleSlug}/${tabSlug}`;
}

export function useCabinetTab(role: UserRole): [string, (tabId: string) => void] {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const activeTab = resolveCabinetTab(role, tab);

  useEffect(() => {
    const canonicalUrl = getCabinetUrl(role, activeTab);
    const expectedSlug = ROLE_TAB_SLUGS[role][activeTab];
    if (!tab || tab.toLowerCase() !== expectedSlug) {
      navigate(canonicalUrl, { replace: true });
    }
  }, [role, tab, activeTab, navigate]);

  const setActiveTab = (nextTabId: string) => {
    const targetUrl = getCabinetUrl(role, nextTabId);
    navigate(targetUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return [activeTab, setActiveTab];
}
