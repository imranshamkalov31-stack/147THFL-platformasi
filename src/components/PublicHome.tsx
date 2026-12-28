import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  ChevronDown,
  Mail,
  MapPin,
  Newspaper,
  Phone,
  Search,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSchool } from '../context/SchoolContext';
import { NewsCategory, NewsItem } from '../types/school';
import { LiveBellWidget } from './LiveBellWidget';
import { AnimatedCounter, RevealSection, SchoolEmblem } from './MotionPrimitives';
import { PublicPage } from './Navbar';
import { lazyWithRetry, PanelLoaderFallback } from '../utils/lazyWithRetry';
import { sanitizePlainText, sanitizeSafeImageUrl } from '../utils/sanitize';
import { localizeHonorCategory, localizeNews, tr } from '../i18n/localize';
import { LIBRARY_IMAGE } from '../data/publicSeed';

const OlympiadStemLeague = lazyWithRetry(() =>
  import('./OlympiadStemLeague').then((m) => ({ default: m.OlympiadStemLeague }))
);

interface PublicHomeProps {
  onNavigatePage: (page: PublicPage, sectionId?: string) => void;
  onOpenPortal: () => void;
}

export const PublicHome: React.FC<PublicHomeProps> = ({
  onNavigatePage,
  onOpenPortal,
}) => {
  const { state, currentUser, lang, t } = useSchool();
  const [newsCategory, setNewsCategory] = useState<'Hamısı' | NewsCategory>('Hamısı');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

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

  const leadNews = filteredNews[0] || null;
  const remainingNews = filteredNews.slice(1);
  const hasLeagueData = state.olympiads.length > 0 || state.stemProjects.length > 0;

  return (
    <div className="overflow-x-clip bg-[#F5F6F8] dark:bg-[#0B111E]">
      {/* 1. OFFICIAL CORPORATE INSTITUTIONAL HERO */}
      <section
        id="hero"
        className="w-full bg-[#0B1F3A] text-white border-b-2 border-[#B48A2D]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left: Official Title, Mission & Direct Actions */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#E3C26E]">
                <span className="w-6 h-[1px] bg-[#E3C26E]" aria-hidden="true" />
                <span>{t('sinceYear')}</span>
              </div>

              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.12]"
                style={{
                  fontSize: 'clamp(2rem, 3.8vw, 3.15rem)',
                  textWrap: 'balance',
                }}
              >
                {tr(
                  lang,
                  '147 nömrəli Texniki-Humanitar Fənlər Liseyi',
                  'Технико-гуманитарный лицей № 147',
                  'Technical-Humanitarian Lyceum No. 147'
                )}
              </h1>

              <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                {tr(
                  lang,
                  'Azərbaycan və rus bölmələri üzrə 5–11-ci siniflərdə texniki və humanitar istiqamətli ümumi təhsil, elmi-tədqiqat və olimpiada hazırlığı.',
                  'Общее образование технической и гуманитарной направленности для 5–11 классов на азербайджанском и русском языках, подготовка к олимпиадам.',
                  'Technical and humanities secondary education for grades 5–11 across Azerbaijani and Russian tracks, academic research, and olympiad preparation.'
                )}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="inline-flex items-center gap-2.5 px-6 py-3 rounded-md bg-white hover:bg-slate-100 text-[#0B1F3A] text-sm font-bold transition-colors whitespace-nowrap"
                >
                  <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigatePage('timetable')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-md border border-white/30 hover:bg-white/10 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4 text-[#E3C26E]" />
                  <span>{t('viewTimetable')}</span>
                </button>
              </div>

              <div className="pt-6 border-t border-white/15 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs sm:text-sm text-slate-300">
                <div className="inline-flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#E3C26E] shrink-0" />
                  <span>{t('addressText')}</span>
                </div>
                <div className="inline-flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#E3C26E] shrink-0" />
                  <span className="font-mono">+994 12 490 14 70</span>
                </div>
              </div>
            </div>

            {/* Right: Authentic Framed School Photograph */}
            <div className="lg:col-span-5">
              <div className="rounded-lg overflow-hidden border border-white/15 bg-[#142F54] shadow-xl">
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img
                    src={LIBRARY_IMAGE}
                    alt={tr(
                      lang,
                      '147 nömrəli Texniki-Humanitar Fənlər Liseyinin kitabxanası',
                      'Библиотека Технико-гуманитарного лицея № 147',
                      'Library of Technical-Humanitarian Lyceum No. 147'
                    )}
                    loading="eager"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="px-5 py-3.5 bg-[#08172B] border-t border-white/10 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-200 truncate">
                    {tr(
                      lang,
                      'Tədris mühiti və akademik kitabxana',
                      'Учебная среда и академическая библиотека',
                      'Academic environment and lyceum library'
                    )}
                  </span>
                  <span className="text-[11px] font-mono text-[#E3C26E] shrink-0">
                    147 THFL
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. OFFICIAL LIVE BELL SCHEDULE BAR */}
      <LiveBellWidget />

      {/* 3. OFFICIAL NEWS & ANNOUNCEMENTS */}
      <section
        id="news"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16"
      >
        <RevealSection>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-5 border-b border-slate-200 dark:border-slate-800 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A] dark:text-white tracking-tight">
                {t('newsHeading')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                {t('newsSubheading')}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Corporate Underline Tabs */}
              <div className="inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-md p-1 overflow-x-auto">
                {(['Hamısı', 'Xəbərlər', 'Elanlar', 'Nailiyyətlər'] as const).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewsCategory(cat)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        newsCategory === cat
                          ? 'bg-[#0B1F3A] dark:bg-white text-white dark:text-[#0B1F3A]'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {categoryLabels[cat]}
                    </button>
                  )
                )}
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={120}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('searchNewsPlaceholder')}
                  className="w-full sm:w-56 pl-9 pr-8 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F3A] dark:focus:border-blue-500"
                />
                {searchQuery.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={t('clearSearchLabel')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredNews.length === 0 ? (
            <div className="corp-card px-6 py-8 flex items-center gap-4 text-slate-600 dark:text-slate-400">
              <div className="w-10 h-10 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                <Newspaper className="w-5 h-5 text-slate-500 dark:text-slate-400" />
              </div>
              <div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white">
                  {t('noNewsFound')}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('noNewsHint')}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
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
                      className={`group cursor-pointer corp-card overflow-hidden flex flex-col transition-colors hover:border-slate-400 dark:hover:border-slate-600 ${
                        remainingNews.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
                      }`}
                    >
                      <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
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
                          <div className="w-full h-full min-h-[220px] flex items-center justify-center bg-[#0B1F3A] text-white">
                            <Newspaper className="w-10 h-10 text-[#E3C26E]" />
                          </div>
                        )}
                      </div>
                      <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium mb-2.5">
                            <span className="px-2 py-0.5 rounded bg-[#0B1F3A]/8 dark:bg-blue-950/60 text-[#0B1F3A] dark:text-blue-300 font-semibold">
                              {categoryLabels[leadNews.category] || locLead.category}
                            </span>
                            <span>{leadNews.date}</span>
                            <span aria-hidden="true">·</span>
                            <span>{locLead.author}</span>
                          </div>
                          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F3A] dark:text-white leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                            {locLead.title}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2.5 leading-relaxed">
                            {locLead.summary}
                          </p>
                        </div>
                        <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1F3A] dark:text-blue-400">
                          <span>{t('readMore')}</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </div>
                    </article>
                  );
                })()}

                {remainingNews.length > 0 && (
                  <div className="lg:col-span-5 flex flex-col gap-4">
                    {remainingNews.slice(0, 3).map((item) => {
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
                          className="group flex-1 cursor-pointer corp-card p-5 flex flex-col justify-between transition-colors hover:border-slate-400 dark:hover:border-slate-600"
                        >
                          <div>
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium mb-2">
                              <span className="text-[#0B1F3A] dark:text-blue-300 font-semibold">
                                {categoryLabels[item.category] || locItem.category}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.date}</span>
                            </div>
                            <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1F3A] dark:text-white leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                              {locItem.title}
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                              {locItem.summary}
                            </p>
                          </div>
                          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
                            <span className="text-slate-500 dark:text-slate-400">{locItem.author}</span>
                            <span className="inline-flex items-center gap-1 text-[#0B1F3A] dark:text-blue-400">
                              {t('readMore')} <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {remainingNews.length > 3 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {remainingNews.slice(3).map((item) => {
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
                        className="group cursor-pointer corp-card overflow-hidden flex flex-col transition-colors hover:border-slate-400 dark:hover:border-slate-600"
                      >
                        <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                          {sanitizeSafeImageUrl(item.imageUrl) ? (
                            <img
                              src={sanitizeSafeImageUrl(item.imageUrl)}
                              alt={locItem.title}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[#0B1F3A] text-white text-center">
                              <Newspaper className="w-7 h-7 text-[#E3C26E] mb-2" />
                              <span className="text-xs font-semibold tracking-wide">147 THFL</span>
                            </div>
                          )}
                        </div>
                        <div className="p-5 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium mb-2">
                              <span className="text-[#0B1F3A] dark:text-blue-300 font-semibold">
                                {categoryLabels[item.category] || locItem.category}
                              </span>
                              <span>·</span>
                              <span>{item.date}</span>
                            </div>
                            <h3 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                              {locItem.title}
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                              {locItem.summary}
                            </p>
                          </div>
                          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
                            <span className="text-slate-500 dark:text-slate-400">{locItem.author}</span>
                            <span className="inline-flex items-center gap-1 text-[#0B1F3A] dark:text-blue-400">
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
      </section>

      {/* 4. HONORS & OLYMPIAD ACHIEVEMENTS */}
      <section
        id="honors"
        className="w-full bg-white dark:bg-[#0F172A] border-y border-[#E2E6EC] dark:border-slate-800"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <RevealSection>
            <div className="pb-5 border-b border-slate-200 dark:border-slate-800 mb-8">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A] dark:text-white tracking-tight">
                {t('honorsHeading')}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                {t('honorsSubheading')}
              </p>
            </div>

            {state.honors.length === 0 ? (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F5F6F8] dark:bg-slate-900 px-6 py-8 flex items-center gap-4">
                <div className="w-10 h-10 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 text-[#B48A2D]" />
                </div>
                <div>
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">
                    {tr(
                      lang,
                      'Şərəf lövhəsi üzrə hələlik qeyd əlavə edilməyib',
                      'На доске почёта пока нет записей',
                      'No entries on the honor board yet'
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {tr(
                      lang,
                      'Rəhbərlik tərəfindən yeni nailiyyətlər dərc edildikdə burada göstəriləcək.',
                      'Достижения появятся здесь после публикации администрацией.',
                      'Achievements will appear here once published by administration.'
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {state.honors.map((student) => (
                  <div
                    key={student.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 border-t-2 border-t-[#0B1F3A] dark:border-t-[#D4AE53] bg-[#F9FAFB] dark:bg-slate-900 p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
                        <span>
                          {student.className} · {localizeHonorCategory(student.category, lang)}
                        </span>
                        <Award className="w-4 h-4 text-[#B48A2D] shrink-0" />
                      </div>
                      <h3 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
                        {student.fullName}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                        {student.achievement}
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      {student.metric}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {hasLeagueData && (
              <div className="mt-10 pt-8 border-t border-slate-200 dark:border-slate-800">
                <Suspense fallback={<PanelLoaderFallback />}>
                  <OlympiadStemLeague mode="public" onOpenPortal={onOpenPortal} />
                </Suspense>
              </div>
            )}
          </RevealSection>
        </div>
      </section>

      {/* 5. ABOUT 147 THFL, KEY FIGURES & FAQ */}
      <section
        id="about"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 space-y-12"
      >
        <RevealSection>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {/* Official Dark Navy Profile Block */}
            <div className="lg:col-span-5 bg-[#0B1F3A] text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  {t('aboutHeading')}
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {t('aboutDesc')}
                </p>
              </div>
              <div className="flex flex-col gap-2.5 text-sm text-slate-200 pt-6 border-t border-white/15">
                <div className="inline-flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-[#E3C26E] shrink-0" />
                  <span>{t('addressText')}</span>
                </div>
                <div className="inline-flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#E3C26E] shrink-0" />
                  <span className="font-mono">+994 12 490 14 70</span>
                </div>
                <div className="inline-flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#E3C26E] shrink-0" />
                  <span>info@147thfl.edu.az</span>
                </div>
              </div>
            </div>

            {/* Structured Institutional Figures Grid */}
            <div className="lg:col-span-7 grid grid-cols-2 divide-x divide-y divide-slate-200 dark:divide-slate-800">
              {[
                { label: t('statStudents'), value: 1450, suffix: '+' },
                { label: t('statTeachers'), value: 95, suffix: '+' },
                { label: t('statAdmission'), value: 98, suffix: '%' },
                { label: t('statMedals'), value: 45, suffix: '+' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-7 sm:p-10 flex flex-col justify-between bg-white dark:bg-slate-900"
                >
                  <div className="font-display text-3xl sm:text-5xl font-bold text-[#0B1F3A] dark:text-white tracking-tight">
                    <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

        {/* Frequently Asked Questions */}
        <RevealSection>
          <div className="pb-4 border-b border-slate-200 dark:border-slate-800 mb-6">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F3A] dark:text-white tracking-tight">
              {t('faqHeading')}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqItems.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx} className="corp-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-display font-semibold text-sm sm:text-base text-[#0B1F3A] dark:text-white"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </RevealSection>
      </section>

      {/* 6. OFFICIAL FULL-WIDTH CORPORATE FOOTER */}
      <footer
        id="contact"
        className="w-full bg-[#0B1F3A] text-slate-300 border-t-2 border-[#B48A2D]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 items-start">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <SchoolEmblem size="sm" />
                <div>
                  <div className="font-display text-base font-bold text-white leading-tight">
                    {t('brandShort')}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {tr(
                      lang,
                      'Texniki-Humanitar Fənlər Liseyi',
                      'Технико-гуманитарный лицей',
                      'Technical-Humanitarian Lyceum'
                    )}
                  </div>
                </div>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed max-w-xs">
                {t('footerTagline')}
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="font-semibold text-white uppercase tracking-wider text-xs mb-3">
                {t('footerLinks')}
              </div>
              <div className="grid grid-cols-2 gap-y-2 gap-x-4">
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'news')}
                  className="text-left text-slate-300 hover:text-white transition-colors"
                >
                  {t('navNews')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('timetable')}
                  className="text-left text-slate-300 hover:text-white transition-colors"
                >
                  {t('ttHeading')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'honors')}
                  className="text-left text-slate-300 hover:text-white transition-colors"
                >
                  {t('navHonors')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'about')}
                  className="text-left text-slate-300 hover:text-white transition-colors"
                >
                  {t('navAbout')}
                </button>
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="text-left text-[#E3C26E] hover:text-white font-semibold transition-colors"
                >
                  {t('portalLogin')}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="font-semibold text-white uppercase tracking-wider text-xs mb-3">
                {t('footerContact')}
              </div>
              <div className="flex items-center gap-2.5 text-slate-300">
                <Mail className="w-4 h-4 shrink-0 text-[#E3C26E]" />
                <span>info@147thfl.edu.az</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-300">
                <Phone className="w-4 h-4 shrink-0 text-[#E3C26E]" />
                <span className="font-mono">+994 12 490 14 70</span>
              </div>
              <div className="flex items-center gap-2.5 text-slate-300">
                <MapPin className="w-4 h-4 shrink-0 text-[#E3C26E]" />
                <span>{t('addressText')}</span>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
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
              className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
              onClick={() => setSelectedNews(null)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.98, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: 8 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => e.stopPropagation()}
                className="max-w-2xl w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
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
                      <span className="px-2 py-0.5 rounded bg-[#0B1F3A]/8 dark:bg-blue-950/60 text-[#0B1F3A] dark:text-blue-300 font-semibold">
                        {categoryLabels[selectedNews.category] || locModal.category}
                      </span>
                      <span>{selectedNews.date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{locModal.author}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedNews(null)}
                      className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      aria-label={t('closeBtn')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F3A] dark:text-white leading-snug">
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
