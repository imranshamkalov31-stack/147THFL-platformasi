import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  MessageSquare,
  Newspaper,
  Pause,
  Phone,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSchool } from '../context/SchoolContext';
import { NewsCategory, NewsItem, UserRole } from '../types/school';
import { LiveBellWidget } from './LiveBellWidget';
import { AnimatedCounter, RevealSection, SchoolEmblem } from './MotionPrimitives';
import { PublicPage } from './Navbar';
import { lazyWithRetry, PanelLoaderFallback } from '../utils/lazyWithRetry';
import { useNavigate } from 'react-router-dom';

const OlympiadStemLeague = lazyWithRetry(() =>
  import('./OlympiadStemLeague').then((m) => ({ default: m.OlympiadStemLeague }))
);
import { sanitizePlainText, sanitizeSafeImageUrl } from '../utils/sanitize';
import { localizeHonorCategory, localizeNews, localizeSubject, tr } from '../i18n/localize';
import { getCabinetUrl } from '../utils/routes';

interface PublicHomeProps {
  onNavigatePage: (page: PublicPage, sectionId?: string) => void;
  onOpenPortal: () => void;
}

const CABINET_ROLES: UserRole[] = ['student', 'teacher', 'parent', 'admin'];

export const PublicHome: React.FC<PublicHomeProps> = ({
  onNavigatePage,
  onOpenPortal,
}) => {
  const { state, currentUser, quickLogin, lang, t } = useSchool();
  const navigate = useNavigate();
  const [newsCategory, setNewsCategory] = useState<'Hamısı' | NewsCategory>('Hamısı');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Featured Interactive Cabinet Showcase state
  const [activeRole, setActiveRole] = useState<UserRole>(
    () => currentUser?.role || 'student'
  );
  const [autoPlay, setAutoPlay] = useState(true);
  const [demoLoading, setDemoLoading] = useState(false);
  const isDemoLoginEnabled = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';

  // Auto-rotate Cabinet Choices every 5 seconds until paused or interacted
  useEffect(() => {
    if (!autoPlay) return;
    const id = setInterval(() => {
      setActiveRole((prev) => {
        const idx = CABINET_ROLES.indexOf(prev);
        return CABINET_ROLES[(idx + 1) % CABINET_ROLES.length];
      });
    }, 5000);
    return () => clearInterval(id);
  }, [autoPlay]);

  const faqItems = [
    { q: t('faq1Q'), a: t('faq1A') },
    { q: t('faq2Q'), a: t('faq2A') },
    { q: t('faq3Q'), a: t('faq3A') },
    { q: t('faq4Q'), a: t('faq4A') },
  ];

  const categoryLabels: Record<'Hamısı' | NewsCategory, string> = {
    Hamısı: t('catAll'),
    Xəbərlər: t('catNews'),
    Elanlar: t('catAnnouncements'),
    Nailiyyətlər: t('catAchievements'),
  };

  const filteredNews = useMemo(() => {
    const q = sanitizePlainText(searchQuery, { maxLength: 120 }).toLowerCase();
    return state.news.filter((item) => {
      const loc = localizeNews(item, lang);
      const catMatch = newsCategory === 'Hamısı' || item.category === newsCategory;
      const textMatch =
        !q ||
        loc.title.toLowerCase().includes(q) ||
        loc.summary.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [state.news, newsCategory, searchQuery, lang]);

  // Lock body scroll and listen for Escape key when selectedNews modal is open
  useEffect(() => {
    if (!selectedNews) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedNews(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedNews]);

  const handleEnterCabinetDemo = async (role: UserRole) => {
    if (!isDemoLoginEnabled || demoLoading) return;
    setDemoLoading(true);
    try {
      const ok = await quickLogin(role);
      if (ok) {
        navigate(getCabinetUrl(role));
      }
    } finally {
      setDemoLoading(false);
    }
  };

  const cabinetShowcase: Record<
    UserRole,
    {
      title: string;
      shortLabel: string;
      desc: string;
      Icon: React.ComponentType<{ className?: string }>;
      accentBg: string;
      accentText: string;
      modules: { label: string; icon: React.ComponentType<{ className?: string }> }[];
      previewTitle: string;
      previewSubtitle: string;
      rows: { left: string; sub: string; right: string; highlight?: boolean }[];
      footerMetricLabel: string;
      footerMetricValue: string;
    }
  > = {
    student: {
      title: t('cabinetStudent'),
      shortLabel: tr(lang, 'Şagird', 'Ученик', 'Student'),
      desc: t('cabinetStudentDesc'),
      Icon: GraduationCap,
      accentBg: 'bg-emerald-500/20 border-emerald-400/35',
      accentText: 'text-emerald-300',
      modules: [
        { label: t('tabJournal'), icon: FileText },
        { label: t('tabQuiz'), icon: ClipboardCheck },
        { label: t('tabHomework'), icon: CheckCircle2 },
        { label: t('tabDimSimulator'), icon: BarChart3 },
      ],
      previewTitle: t('cabinetStudent'),
      previewSubtitle: t('previewTerm'),
      rows: [
        {
          left: localizeSubject('Riyaziyyat', lang),
          sub: 'KSQ: 88.7 · BSQ: 90',
          right: '5 (89.5)',
          highlight: true,
        },
        {
          left: localizeSubject('İnformatika', lang),
          sub: 'KSQ: 96.0 · BSQ: 95',
          right: '5 (95.4)',
          highlight: true,
        },
        {
          left: localizeSubject('Fizika', lang),
          sub: 'KSQ: 83.5 · BSQ: 84',
          right: '5 (83.8)',
          highlight: true,
        },
      ],
      footerMetricLabel: t('previewGpa'),
      footerMetricValue: '4.83 / 5.00',
    },
    teacher: {
      title: t('cabinetTeacher'),
      shortLabel: tr(lang, 'Müəllim', 'Учитель', 'Teacher'),
      desc: t('cabinetTeacherDesc'),
      Icon: BookOpenCheck,
      accentBg: 'bg-blue-500/20 border-blue-400/35',
      accentText: 'text-blue-200',
      modules: [
        { label: t('tabTeacherJournal'), icon: FileText },
        { label: t('tabTeacherAtt'), icon: CheckCircle2 },
        { label: t('tabTeacherQuiz'), icon: ClipboardCheck },
        { label: t('tabTeacherChat'), icon: MessageSquare },
      ],
      previewTitle: t('cabinetTeacher'),
      previewSubtitle: `10A Az · ${localizeSubject('Riyaziyyat', lang)}`,
      rows: [
        {
          left: tr(lang, 'Əliyev Murad', 'Алиев Мурад', 'Murad Aliyev'),
          sub: 'KSQ 1: 88 · KSQ 2: 92',
          right: '5 (90.2)',
          highlight: true,
        },
        {
          left: tr(lang, 'Məmmədova Aysel', 'Мамедова Айсель', 'Aysel Mammadova'),
          sub: 'KSQ 1: 95 · KSQ 2: 94',
          right: '5 (94.6)',
          highlight: true,
        },
        {
          left: tr(lang, 'Həsənov Kənan', 'Гасанов Кенан', 'Kanan Hasanov'),
          sub: 'KSQ 1: 76 · KSQ 2: 79',
          right: '4 (77.8)',
        },
      ],
      footerMetricLabel: t('previewAttendance'),
      footerMetricValue: '24 / 25 (96%)',
    },
    parent: {
      title: t('cabinetParent'),
      shortLabel: t('roleParent'),
      desc: t('cabinetParentDesc'),
      Icon: Users,
      accentBg: 'bg-indigo-500/20 border-indigo-400/35',
      accentText: 'text-indigo-200',
      modules: [
        { label: t('tabParentDigest'), icon: BarChart3 },
        { label: t('tabParentGrades'), icon: FileText },
        { label: t('tabParentRequests'), icon: Calendar },
        { label: t('tabParentChat'), icon: MessageSquare },
      ],
      previewTitle: t('cabinetParent'),
      previewSubtitle: tr(lang, 'Əliyev Murad · 10A Az', 'Алиев Мурад · 10A Az', 'Murad Aliyev · 10A Az'),
      rows: [
        {
          left: t('digestStrongest'),
          sub: `${localizeSubject('İnformatika', lang)} · KSQ + BSQ`,
          right: '95.4',
          highlight: true,
        },
        {
          left: t('digestUpcomingExams'),
          sub: `${localizeSubject('Fizika', lang)} · KSQ-3`,
          right: '14.12.2026',
        },
        {
          left: t('digestPendingHw'),
          sub: `${localizeSubject('Kimya', lang)} · Lab #4`,
          right: '1',
        },
      ],
      footerMetricLabel: t('previewAttendance'),
      footerMetricValue: '97.2%',
    },
    admin: {
      title: t('cabinetAdmin'),
      shortLabel: t('roleAdmin'),
      desc: t('cabinetAdminDesc'),
      Icon: ShieldCheck,
      accentBg: 'bg-amber-500/20 border-amber-400/35',
      accentText: 'text-amber-200',
      modules: [
        { label: t('tabRiskRadar'), icon: ShieldAlert },
        { label: t('tabAdminUsers'), icon: Users },
        { label: t('tabAdminSchedule'), icon: Calendar },
        { label: t('tabAdminCms'), icon: Newspaper },
      ],
      previewTitle: t('cabinetAdmin'),
      previewSubtitle: '147 THFL · 2026–2027',
      rows: [
        { left: t('statStudents'), sub: 'Az / Rus · 5–11', right: '1,450+', highlight: true },
        {
          left: t('statAdmission'),
          sub: tr(lang, 'DİM 2025–2026', 'ГЭЦ (DİM) 2025–2026', 'SEC 2025–2026'),
          right: '98%',
          highlight: true,
        },
        { left: t('tabRiskRadar'), sub: t('riskStable'), right: '94.8%' },
      ],
      footerMetricLabel: t('statMedals'),
      footerMetricValue: '45+',
    },
  };

  const activeCabinet = cabinetShowcase[activeRole];
  const ActiveCabIcon = activeCabinet.Icon;

  const leadNews = filteredNews[0] || null;
  const remainingNews = filteredNews.slice(1);

  return (
    <div className="overflow-x-clip">
      {/* 1. FULL-WIDTH CABINET CENTERPIECE HERO (Replacing left hero column with prominent Cabinet Choices) */}
      <section
        id="hero"
        onMouseEnter={() => setAutoPlay(false)}
        onMouseLeave={() => setAutoPlay(true)}
        className="relative bg-gradient-to-br from-[#0B1120] via-[#101F44] to-[#1E3A8A] text-white pt-10 pb-16 sm:pt-14 sm:pb-20 overflow-hidden"
      >
        {/* Subtle architectural grid lines */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -top-32 right-0 w-[520px] h-[520px] rounded-full bg-[#2563EB]/20 blur-3xl pointer-events-none"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Compact School Header Bar + Controls */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-xs sm:text-sm text-blue-200 font-medium">
                <SchoolEmblem size="sm" />
                <span>
                  {t('ministryName')} · {t('sinceYear')}
                </span>
              </div>
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08]"
                style={{
                  fontSize: 'clamp(1.85rem, 3.2vw, 2.85rem)',
                  textWrap: 'balance',
                }}
              >
                {t('midCabHeading')}
              </h1>
              <p className="text-sm sm:text-base text-blue-100/85 max-w-2xl leading-relaxed">
                {t('midCabSubheading')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigatePage('timetable')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/15 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Calendar className="w-4 h-4" />
                <span>{t('viewTimetable')}</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoPlay((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-xs font-semibold text-blue-100 transition-colors whitespace-nowrap"
              >
                {autoPlay ? (
                  <Pause className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span>{autoPlay ? t('midCabAutoPlay') : t('midCabPaused')}</span>
              </button>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setActiveRole((prev) => {
                      const idx = CABINET_ROLES.indexOf(prev);
                      return CABINET_ROLES[(idx - 1 + CABINET_ROLES.length) % CABINET_ROLES.length];
                    });
                  }}
                  aria-label={t('prevCabinet')}
                  className="w-9 h-9 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setActiveRole((prev) => {
                      const idx = CABINET_ROLES.indexOf(prev);
                      return CABINET_ROLES[(idx + 1) % CABINET_ROLES.length];
                    });
                  }}
                  aria-label={t('nextCabinet')}
                  className="w-9 h-9 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 4 Prominent Top Cabinet Role Selector Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {CABINET_ROLES.map((role) => {
              const item = cabinetShowcase[role];
              const TabIcon = item.Icon;
              const isActive = activeRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setActiveRole(role);
                  }}
                  className={`relative overflow-hidden text-left p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex items-center gap-3.5 ${
                    isActive
                      ? 'border-white bg-white text-[#0F172A] shadow-xl scale-[1.01]'
                      : 'border-white/15 bg-white/10 hover:bg-white/15 text-white backdrop-blur-md'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#1E3A8A] text-white'
                        : 'bg-white/15 text-blue-100'
                    }`}
                  >
                    <TabIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm sm:text-base font-bold truncate ${
                        isActive ? 'text-[#0F172A]' : 'text-white'
                      }`}
                    >
                      {item.title}
                    </div>
                    <div
                      className={`text-xs truncate mt-0.5 ${
                        isActive ? 'text-slate-500' : 'text-blue-200/80'
                      }`}
                    >
                      {item.shortLabel}
                    </div>
                  </div>
                  {isActive && autoPlay && (
                    <motion.div
                      key={`hero-progress-${role}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 5, ease: 'linear' }}
                      style={{ transformOrigin: 'left' }}
                      className="absolute bottom-0 left-0 right-0 h-1 bg-[#2563EB]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Large Full-Width Dynamic Cabinet Stage */}
          <div className="rounded-3xl border border-white/15 bg-white/10 backdrop-blur-xl p-6 sm:p-8 lg:p-10 shadow-2xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeRole}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center"
              >
                {/* Left Details + 4 Core Modules + Big CTA */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${activeCabinet.accentBg}`}
                    >
                      <ActiveCabIcon className={`w-7 h-7 ${activeCabinet.accentText}`} />
                    </div>
                    <div>
                      <div className="text-xs font-bold tracking-wide text-blue-200">
                        {t('midCabModulesLabel')}
                      </div>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                        {activeCabinet.title}
                      </h2>
                      <p className="text-sm sm:text-base text-blue-100/85 mt-2 leading-relaxed max-w-2xl">
                        {activeCabinet.desc}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeCabinet.modules.map((mod) => {
                      const ModIcon = mod.icon;
                      return (
                        <div
                          key={mod.label}
                          className="flex items-center gap-3 p-3.5 rounded-xl border border-white/15 bg-slate-950/35"
                        >
                          <ModIcon className="w-4 h-4 text-blue-300 shrink-0" />
                          <span className="text-sm font-semibold text-white truncate">
                            {mod.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={onOpenPortal}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-950/50 transition-all whitespace-nowrap shrink-0"
                    >
                      <span>
                        {currentUser && currentUser.role === activeRole
                          ? t('cabinetMyBtn')
                          : t('cabinetEnterBtn')}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {isDemoLoginEnabled && (!currentUser || currentUser.role !== activeRole) && (
                      <button
                        type="button"
                        disabled={demoLoading}
                        onClick={() => void handleEnterCabinetDemo(activeRole)}
                        className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{t('cabinetDemoBtn')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Right Live Workspace Card */}
                <div className="lg:col-span-5">
                  <div className="rounded-2xl border border-white/15 bg-slate-950/55 p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                      <div>
                        <div className="text-[11px] font-semibold tracking-wide text-blue-300">
                          {t('midCabWorkspaceLabel')}
                        </div>
                        <div className="font-bold text-base text-white mt-0.5">
                          {activeCabinet.previewTitle}
                        </div>
                      </div>
                      <span className="text-xs font-medium text-blue-200/80">
                        {activeCabinet.previewSubtitle}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {activeCabinet.rows.map((row) => (
                        <div
                          key={row.left}
                          className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">
                              {row.left}
                            </div>
                            <div className="text-xs text-blue-200/75 truncate mt-0.5">
                              {row.sub}
                            </div>
                          </div>
                          <div
                            className={`text-xs sm:text-sm font-extrabold shrink-0 ${
                              row.highlight ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {row.right}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-blue-200 font-medium">
                        {activeCabinet.footerMetricLabel}
                      </span>
                      <span className="font-extrabold text-white">
                        {activeCabinet.footerMetricValue}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* 2. LIVE BELL SCHEDULE & REAL-TIME BAKU CLOCK */}
      <LiveBellWidget />

      {/* 4. NEWS & ANNOUNCEMENTS */}
      <section
        id="news"
        className="bg-white dark:bg-slate-900/60 border-y border-slate-200/80 dark:border-slate-800 py-16 sm:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealSection>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                  {t('newsHeading')}
                </h2>
                <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm sm:text-base">
                  {t('newsSubheading')}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                {/* Category segmented filter */}
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto">
                  {(['Hamısı', 'Xəbərlər', 'Elanlar', 'Nailiyyətlər'] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setNewsCategory(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          newsCategory === cat
                            ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {categoryLabels[cat]}
                      </button>
                    )
                  )}
                </div>

                {/* Search input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    maxLength={120}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('searchNewsPlaceholder')}
                    className="w-full sm:w-56 pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  {searchQuery.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={t('clearSearchLabel')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {filteredNews.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-12 text-center">
                <Newspaper className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                <div className="font-semibold text-[#0F172A] dark:text-white">
                  {t('noNewsFound')}
                </div>
                <p className="text-sm text-slate-500 mt-1">{t('noNewsHint')}</p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Lead News (Photo + Text Split) */}
                {leadNews && (() => {
                  const locLead = localizeNews(leadNews, lang);
                  return (
                    <article
                      onClick={() => setSelectedNews(leadNews)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedNews(leadNews);
                      }}
                      className="group cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md transition-all grid grid-cols-1 lg:grid-cols-12 items-stretch"
                    >
                      <div className="lg:col-span-6 aspect-[16/10] lg:aspect-auto w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                        {sanitizeSafeImageUrl(leadNews.imageUrl) ? (
                          <img
                            src={sanitizeSafeImageUrl(leadNews.imageUrl)}
                            alt={locLead.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="w-full h-full min-h-[220px] flex items-center justify-center bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] text-white">
                            <Newspaper className="w-12 h-12 opacity-60" />
                          </div>
                        )}
                      </div>
                      <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium mb-3">
                            <span className="text-[#2563EB] dark:text-blue-400 font-semibold">
                              {categoryLabels[leadNews.category] || locLead.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{leadNews.date}</span>
                            <span aria-hidden="true">·</span>
                            <span>{locLead.author}</span>
                          </div>
                          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white leading-snug group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors">
                            {locLead.title}
                          </h3>
                          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                            {locLead.summary}
                          </p>
                        </div>
                        <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] dark:text-blue-400">
                          <span>{t('readMore')}</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </div>
                    </article>
                  );
                })()}

                {/* Remaining News Grid */}
                {remainingNews.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {remainingNews.map((item) => {
                      const locItem = localizeNews(item, lang);
                      return (
                        <article
                          key={item.id}
                          onClick={() => setSelectedNews(item)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') setSelectedNews(item);
                          }}
                          className="group cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col"
                        >
                          <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 relative">
                            {sanitizeSafeImageUrl(item.imageUrl) ? (
                              <img
                                src={sanitizeSafeImageUrl(item.imageUrl)}
                                alt={locItem.title}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#1E3A8A] to-[#0F172A] text-white text-center">
                                <Newspaper className="w-8 h-8 opacity-75 mb-2" />
                                <span className="text-xs font-semibold opacity-80">
                                  147 THFL
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="p-5 flex-1 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium mb-2">
                                <span className="text-[#2563EB] dark:text-blue-400 font-semibold">
                                  {categoryLabels[item.category] || locItem.category}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{item.date}</span>
                              </div>

                              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white leading-snug group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors">
                                {locItem.title}
                              </h3>
                              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 line-clamp-3 leading-relaxed">
                                {locItem.summary}
                              </p>
                            </div>

                            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                              <span>{locItem.author}</span>
                              <span className="inline-flex items-center gap-1">
                                {t('readMore')} <ArrowRight className="w-3.5 h-3.5" />
                              </span>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </RevealSection>
        </div>
      </section>

      {/* 5. HONORS & OLYMPIAD/STEM LEAGUE */}
      <section id="honors" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <RevealSection>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                {t('honorsHeading')}
              </h2>
              <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm sm:text-base">
                {t('honorsSubheading')}
              </p>
            </div>
          </div>

          {state.honors.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
              <Award className="w-8 h-8 text-amber-500/80 mx-auto mb-3" />
              <div className="font-semibold text-[#0F172A] dark:text-white">
                {tr(
                  lang,
                  'Şərəf lövhəsi üzrə hələlik qeyd əlavə edilməyib',
                  'На доске почёта пока нет записей',
                  'No entries on the honor board yet'
                )}
              </div>
              <p className="text-sm text-slate-500 mt-1">
                {tr(
                  lang,
                  'Direktor və ya müəllimlər tərəfindən nailiyyətlər əlavə edildikdə burada görünəcək.',
                  'Достижения появятся здесь после добавления администрацией.',
                  'Achievements will appear here once published by administration.'
                )}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {state.honors.map((student) => (
                <div
                  key={student.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs hover:shadow-md transition-all"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium mb-3">
                    <span>
                      {student.className} · {localizeHonorCategory(student.category, lang)}
                    </span>
                    <Award className="w-4 h-4 text-amber-500 shrink-0" />
                  </div>
                  <h3 className="font-bold text-base text-[#0F172A] dark:text-white">
                    {student.fullName}
                  </h3>
                  <p className="text-sm text-[#2563EB] dark:text-blue-400 font-medium mt-1">
                    {student.achievement}
                  </p>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {student.metric}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-14 pt-12 border-t border-slate-200/80 dark:border-slate-800">
            <Suspense fallback={<PanelLoaderFallback />}>
              <OlympiadStemLeague mode="public" onOpenPortal={onOpenPortal} />
            </Suspense>
          </div>
        </RevealSection>
      </section>

      {/* 6. ABOUT 147 THFL & FAQ */}
      <section
        id="about"
        className="bg-white dark:bg-slate-900/60 border-t border-slate-200/80 dark:border-slate-800 py-16 sm:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <RevealSection>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-5 space-y-4">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                  {t('aboutHeading')}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t('aboutDesc')}
                </p>
                <div className="pt-2 flex flex-wrap gap-4 text-sm text-slate-700 dark:text-slate-300">
                  <div className="inline-flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#2563EB]" />
                    <span>{t('addressText')}</span>
                  </div>
                  <div className="inline-flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#2563EB]" />
                    <span>+994 12 490 14 70</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: t('statStudents'), value: 1450, suffix: '+' },
                  { label: t('statTeachers'), value: 95, suffix: '+' },
                  { label: t('statAdmission'), value: 98, suffix: '%' },
                  { label: t('statMedals'), value: 45, suffix: '+' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-5 text-center"
                  >
                    <div className="text-3xl font-bold text-[#1E3A8A] dark:text-blue-400">
                      <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 font-medium">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </RevealSection>

          {/* FAQ Accordion */}
          <RevealSection className="max-w-3xl mx-auto">
            <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight text-center mb-6">
              {t('faqHeading')}
            </h2>
            <div className="space-y-3">
              {faqItems.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-semibold text-sm sm:text-base text-[#0F172A] dark:text-white"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-slate-500 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </RevealSection>
        </div>
      </section>

      {/* 7. CLEAN FOOTER */}
      <footer id="contact" className="bg-[#0F172A] text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <SchoolEmblem size="sm" />
                <span className="font-display text-lg font-bold text-white">
                  {t('brandShort')}
                </span>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed max-w-xs">
                {t('footerTagline')}
              </p>
            </div>

            <div className="space-y-2 text-sm">
              <div className="font-semibold text-white mb-2">{t('footerLinks')}</div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'news')}
                  className="text-left hover:text-white transition-colors"
                >
                  {t('navNews')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('timetable')}
                  className="text-left hover:text-white transition-colors"
                >
                  {t('ttHeading')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'honors')}
                  className="text-left hover:text-white transition-colors"
                >
                  {t('navHonors')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'about')}
                  className="text-left hover:text-white transition-colors"
                >
                  {t('navAbout')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'contact')}
                  className="text-left hover:text-white transition-colors"
                >
                  {t('footerContact')}
                </button>
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="text-left hover:text-white transition-colors"
                >
                  {t('portalLogin')}
                </button>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="font-semibold text-white mb-2">{t('footerContact')}</div>
              <div className="flex items-center gap-2 text-slate-400">
                <Mail className="w-4 h-4 shrink-0 text-blue-400" />
                <span>info@147thfl.edu.az</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <Phone className="w-4 h-4 shrink-0 text-blue-400" />
                <span>+994 12 490 14 70</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <MapPin className="w-4 h-4 shrink-0 text-blue-400" />
                <span>{t('addressText')}</span>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>{t('footerRights')}</span>
            <span>{t('ministryName')}</span>
          </div>
        </div>
      </footer>

      {/* NEWS DETAIL MODAL */}
      <AnimatePresence>
        {selectedNews && (() => {
          const locModal = localizeNews(selectedNews, lang);
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setSelectedNews(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.2 }}
                onClick={(e) => e.stopPropagation()}
                className="max-w-2xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
              >
                {sanitizeSafeImageUrl(selectedNews.imageUrl) && (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                    <img
                      src={sanitizeSafeImageUrl(selectedNews.imageUrl)}
                      alt={locModal.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-6 sm:p-8 overflow-y-auto space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                      <span className="text-[#2563EB] dark:text-blue-400 font-semibold">
                        {categoryLabels[selectedNews.category] || locModal.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedNews.date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{locModal.author}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedNews(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      aria-label={t('closeBtn')}
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <h3 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white leading-snug">
                    {locModal.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {locModal.content}
                  </p>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
};
