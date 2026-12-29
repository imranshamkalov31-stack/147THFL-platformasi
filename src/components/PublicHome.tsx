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
import heroStudent from '../assets/images/hero_student.png';
import heroTeacher from '../assets/images/hero_teacher.png';
import heroParent from '../assets/images/hero_parent.png';
import heroPrincipal from '../assets/images/hero_principal.png';
import { useSchool } from '../context/SchoolContext';
import { NewsCategory, NewsItem } from '../types/school';
import { LiveBellWidget } from './LiveBellWidget';
import { AnimatedCounter, RevealSection, SchoolEmblem } from './MotionPrimitives';
import { PublicPage } from './Navbar';
import { lazyWithRetry, PanelLoaderFallback } from '../utils/lazyWithRetry';
import { sanitizePlainText, sanitizeSafeImageUrl } from '../utils/sanitize';
import { localizeHonorCategory, localizeNews, tr } from '../i18n/localize';
import { cn } from '../lib/utils';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';

const OlympiadStemLeague = lazyWithRetry(() =>
  import('./OlympiadStemLeague').then((m) => ({ default: m.OlympiadStemLeague }))
);

const Sparkle: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
    <path d="M12 0C12 7 17 12 24 12C17 12 12 17 12 24C12 17 7 12 0 12C7 12 12 7 12 0Z" />
  </svg>
);

const heroPortraits: {
  key: string;
  src: string;
  color: string;
  tall: boolean;
  alt: [string, string, string];
}[] = [
  { key: 'student', src: heroStudent, color: '#5B3BFF', tall: true, alt: ['Şagird', 'Ученик', 'Student'] },
  { key: 'teacher', src: heroTeacher, color: '#FF5CD1', tall: false, alt: ['Müəllim', 'Учитель', 'Teacher'] },
  { key: 'parent', src: heroParent, color: '#4A0A82', tall: false, alt: ['Valideyn', 'Родитель', 'Parent'] },
  { key: 'principal', src: heroPrincipal, color: '#B7F25B', tall: true, alt: ['Direktor', 'Директор', 'Principal'] },
];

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

  const sectionHeader = (title: string, desc: string, aside?: React.ReactNode) => (
    <div className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
      <div>
        <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {title}
        </h2>
        <p className="mt-2 text-base text-muted-foreground">{desc}</p>
      </div>
      {aside}
    </div>
  );

  const newsCardProps = (item: NewsItem) => ({
    onClick: () => setSelectedNews(item),
    role: 'button' as const,
    tabIndex: 0,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') setSelectedNews(item);
    },
  });

  const cardBase =
    'group cursor-pointer rounded-3xl border border-border bg-card transition-colors hover:border-primary/50 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <div className="overflow-x-clip bg-background">
      {/* 1. HERO */}
      <section
        id="hero"
        className="relative -mt-20 overflow-hidden bg-hero pt-20 text-hero-foreground"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -left-[44vw] -top-[38vw] h-[70vw] w-[70vw] rounded-full bg-hero-soft" />
          <div className="absolute -left-[24vw] top-[22vw] h-[46vw] w-[46vw] rounded-full bg-hero" />
          <div className="absolute -right-[18vw] top-[26vw] h-[44vw] w-[44vw] rounded-full bg-hero-soft" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14 lg:px-8">
          <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-hero-foreground/30 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
              {t('sinceYear')}
            </span>

            <h1
              className="mt-6 font-display font-bold leading-[1.05] tracking-tight"
              style={{ fontSize: 'clamp(2.25rem, 6vw, 4.5rem)', textWrap: 'balance' }}
            >
              {tr(
                lang,
                '147 nömrəli Texniki-Humanitar Fənlər Liseyi',
                'Технико-гуманитарный лицей № 147',
                'Technical-Humanitarian Lyceum No. 147'
              )}
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-hero-foreground/90 sm:text-lg">
              {tr(
                lang,
                'Azərbaycan və rus bölmələri üzrə 5–11-ci siniflərdə texniki və humanitar istiqamətli ümumi təhsil, elmi-tədqiqat və olimpiada hazırlığı.',
                'Общее образование технической и гуманитарной направленности для 5–11 классов на азербайджанском и русском языках, подготовка к олимпиадам.',
                'Technical and humanities secondary education for grades 5–11 across Azerbaijani and Russian tracks, academic research, and olympiad preparation.'
              )}
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" variant="lime" onClick={onOpenPortal}>
                <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
                <ArrowRight />
              </Button>
              <Button size="lg" variant="onHero" onClick={() => onNavigatePage('timetable')}>
                <Calendar />
                <span>{t('viewTimetable')}</span>
              </Button>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm text-hero-foreground/80">
              <div className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>{t('addressText')}</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0" />
                <span className="font-mono">+994 12 490 14 70</span>
              </div>
            </div>
          </div>

          <div className="relative mx-auto mt-12 flex max-w-5xl items-end justify-center gap-2 sm:mt-16 sm:gap-4 lg:gap-6">
            <Sparkle className="absolute -top-6 left-[2%] h-8 w-8 text-lime sm:h-10 sm:w-10" />
            <Sparkle className="absolute -top-2 left-[56%] h-6 w-6 text-[#FF5CD1] sm:h-8 sm:w-8" />
            {heroPortraits.map((portrait) => (
              <div
                key={portrait.key}
                className={cn(
                  'w-1/4 overflow-hidden rounded-t-full',
                  portrait.tall ? 'aspect-[3/5]' : 'aspect-[3/4.3]'
                )}
                style={{ backgroundColor: portrait.color }}
              >
                <img
                  src={portrait.src}
                  alt={tr(lang, portrait.alt[0], portrait.alt[1], portrait.alt[2])}
                  decoding="async"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. LIVE BELL SCHEDULE */}
      <LiveBellWidget />

      {/* 3. NEWS */}
      <section id="news" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <RevealSection>
          {sectionHeader(
            t('newsHeading'),
            t('newsSubheading'),
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <div
                role="tablist"
                className="inline-flex items-center gap-1 overflow-x-auto rounded-full border border-border bg-muted p-1"
              >
                {(['Hamısı', 'Xəbərlər', 'Elanlar', 'Nailiyyətlər'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={newsCategory === cat}
                    onClick={() => setNewsCategory(cat)}
                    className={cn(
                      'shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                      newsCategory === cat
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {categoryLabels[cat]}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  maxLength={120}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('searchNewsPlaceholder')}
                  className="w-full rounded-full pl-9 pr-8 sm:w-60"
                />
                {searchQuery.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={t('clearSearchLabel')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {filteredNews.length === 0 ? (
            <div className="flex items-center gap-4 rounded-3xl border border-border bg-card px-6 py-8">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted">
                <Newspaper className="h-5 w-5 text-muted-foreground" />
              </div>
              <div>
                <div className="text-sm font-medium text-foreground">{t('noNewsFound')}</div>
                <p className="mt-0.5 text-sm text-muted-foreground">{t('noNewsHint')}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
                {leadNews && (() => {
                  const locLead = localizeNews(leadNews, lang);
                  const leadImg = sanitizeSafeImageUrl(leadNews.imageUrl);
                  return (
                    <article
                      {...newsCardProps(leadNews)}
                      className={cn(
                        cardBase,
                        'flex flex-col overflow-hidden',
                        remainingNews.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
                      )}
                    >
                      <div className="aspect-[16/9] w-full overflow-hidden border-b border-border bg-muted">
                        {leadImg ? (
                          <img
                            src={leadImg}
                            alt={locLead.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="flex h-full min-h-[220px] w-full items-center justify-center bg-primary text-primary-foreground">
                            <Newspaper className="h-10 w-10 opacity-70" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                        <div>
                          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <Badge variant="secondary">
                              {categoryLabels[leadNews.category] || locLead.category}
                            </Badge>
                            <span>{leadNews.date}</span>
                            <span aria-hidden="true">·</span>
                            <span>{locLead.author}</span>
                          </div>
                          <h3 className="font-display text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
                            {locLead.title}
                          </h3>
                          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                            {locLead.summary}
                          </p>
                        </div>
                        <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                          <span>{t('readMore')}</span>
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </div>
                    </article>
                  );
                })()}

                {remainingNews.length > 0 && (
                  <div className="flex flex-col gap-4 lg:col-span-5">
                    {remainingNews.slice(0, 3).map((item) => {
                      const locItem = localizeNews(item, lang);
                      return (
                        <article
                          key={item.id}
                          {...newsCardProps(item)}
                          className={cn(cardBase, 'flex flex-1 flex-col justify-between p-5')}
                        >
                          <div>
                            <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                              <span className="font-medium text-primary">
                                {categoryLabels[item.category] || locItem.category}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.date}</span>
                            </div>
                            <h3 className="font-display text-base font-semibold leading-snug text-foreground sm:text-lg">
                              {locItem.title}
                            </h3>
                            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                              {locItem.summary}
                            </p>
                          </div>
                          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                            <span className="text-muted-foreground">{locItem.author}</span>
                            <span className="inline-flex items-center gap-1 font-medium text-primary">
                              {t('readMore')} <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {remainingNews.length > 3 && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {remainingNews.slice(3).map((item) => {
                    const locItem = localizeNews(item, lang);
                    const img = sanitizeSafeImageUrl(item.imageUrl);
                    return (
                      <article
                        key={item.id}
                        {...newsCardProps(item)}
                        className={cn(cardBase, 'flex flex-col overflow-hidden')}
                      >
                        <div className="aspect-[16/10] w-full overflow-hidden border-b border-border bg-muted">
                          {img ? (
                            <img
                              src={img}
                              alt={locItem.title}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center bg-primary p-6 text-center text-primary-foreground">
                              <Newspaper className="mb-2 h-7 w-7 opacity-70" />
                              <span className="text-xs font-medium tracking-wide">147 THFL</span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-1 flex-col justify-between p-5">
                          <div>
                            <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                              <span className="font-medium text-primary">
                                {categoryLabels[item.category] || locItem.category}
                              </span>
                              <span>·</span>
                              <span>{item.date}</span>
                            </div>
                            <h3 className="font-display text-base font-semibold leading-snug text-foreground">
                              {locItem.title}
                            </h3>
                            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                              {locItem.summary}
                            </p>
                          </div>
                          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                            <span className="text-muted-foreground">{locItem.author}</span>
                            <span className="inline-flex items-center gap-1 font-medium text-primary">
                              {t('readMore')} <ArrowRight className="h-3.5 w-3.5" />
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

      {/* 4. HONORS */}
      <section id="honors" className="w-full border-y border-border bg-card">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <RevealSection>
            {sectionHeader(t('honorsHeading'), t('honorsSubheading'))}

            {state.honors.length === 0 ? (
              <div className="flex items-center gap-4 rounded-3xl border border-border bg-background px-6 py-8">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-card">
                  <Award className="h-5 w-5 text-muted-foreground" />
                </div>
                <div>
                  <div className="text-sm font-medium text-foreground">
                    {tr(
                      lang,
                      'Şərəf lövhəsi üzrə hələlik qeyd əlavə edilməyib',
                      'На доске почёта пока нет записей',
                      'No entries on the honor board yet'
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-muted-foreground">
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
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {state.honors.map((student) => (
                  <div
                    key={student.id}
                    className="flex flex-col justify-between rounded-3xl border border-border bg-background p-5"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                          {student.className} · {localizeHonorCategory(student.category, lang)}
                        </span>
                        <Award className="h-4 w-4 shrink-0" />
                      </div>
                      <h3 className="font-display text-base font-semibold text-foreground">
                        {student.fullName}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">{student.achievement}</p>
                    </div>
                    <div className="mt-4 border-t border-border pt-3 text-sm font-semibold text-primary">
                      {student.metric}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {hasLeagueData && (
              <div className="mt-10 border-t border-border pt-8">
                <Suspense fallback={<PanelLoaderFallback />}>
                  <OlympiadStemLeague mode="public" onOpenPortal={onOpenPortal} />
                </Suspense>
              </div>
            )}
          </RevealSection>
        </div>
      </section>

      {/* 5. ABOUT, FIGURES & FAQ */}
      <section
        id="about"
        className="mx-auto max-w-7xl space-y-12 px-4 py-14 sm:px-6 sm:py-16 lg:px-8"
      >
        <RevealSection>
          <div className="grid grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card lg:grid-cols-12">
            <div className="flex flex-col justify-between gap-8 bg-hero p-8 text-hero-foreground sm:p-10 lg:col-span-5">
              <div className="space-y-4">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {t('aboutHeading')}
                </h2>
                <p className="text-sm leading-relaxed text-white/75 sm:text-base">
                  {t('aboutDesc')}
                </p>
              </div>
              <div className="flex flex-col gap-2.5 border-t border-white/15 pt-6 text-sm text-white/85">
                <div className="inline-flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-white/60" />
                  <span>{t('addressText')}</span>
                </div>
                <div className="inline-flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-white/60" />
                  <span className="font-mono">+994 12 490 14 70</span>
                </div>
                <div className="inline-flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-white/60" />
                  <span>info@147thfl.edu.az</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-border lg:col-span-7">
              {[
                { label: t('statStudents'), value: 1450, suffix: '+' },
                { label: t('statTeachers'), value: 95, suffix: '+' },
                { label: t('statAdmission'), value: 98, suffix: '%' },
                { label: t('statMedals'), value: 45, suffix: '+' },
              ].map((stat) => (
                <div key={stat.label} className="flex flex-col justify-between bg-card p-7 sm:p-10">
                  <div className="font-display text-4xl font-bold tracking-tight text-primary sm:text-6xl">
                    <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                  </div>
                  <div className="mt-3 border-t border-border pt-3 text-sm text-muted-foreground">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

        <RevealSection>
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t('faqHeading')}
            </h2>
          </div>
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {faqItems.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={idx} className="overflow-hidden rounded-3xl border border-border bg-card">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-sm font-medium text-foreground transition-colors hover:bg-accent/50 sm:text-base"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                        isOpen && 'rotate-180'
                      )}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border px-5 pb-4 pt-3 text-sm leading-relaxed text-muted-foreground">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </RevealSection>
      </section>

      {/* 6. FOOTER */}
      <footer id="contact" className="w-full bg-hero text-hero-foreground">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-10 md:grid-cols-3">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <SchoolEmblem size="sm" />
                <div>
                  <div className="font-display text-base font-semibold leading-tight text-white">
                    {t('brandShort')}
                  </div>
                  <div className="text-xs text-white/60">
                    {tr(
                      lang,
                      'Texniki-Humanitar Fənlər Liseyi',
                      'Технико-гуманитарный лицей',
                      'Technical-Humanitarian Lyceum'
                    )}
                  </div>
                </div>
              </div>
              <p className="max-w-xs text-sm leading-relaxed text-white/65">{t('footerTagline')}</p>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-white/55">
                {t('footerLinks')}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {[
                  { label: t('navNews'), onClick: () => onNavigatePage('home', 'news') },
                  { label: t('ttHeading'), onClick: () => onNavigatePage('timetable') },
                  { label: t('navHonors'), onClick: () => onNavigatePage('home', 'honors') },
                  { label: t('navAbout'), onClick: () => onNavigatePage('home', 'about') },
                ].map((link) => (
                  <button
                    key={link.label}
                    type="button"
                    onClick={link.onClick}
                    className="text-left text-white/80 transition-colors hover:text-white"
                  >
                    {link.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="text-left font-semibold text-lime underline underline-offset-4 transition-colors hover:text-lime/80"
                >
                  {t('portalLogin')}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="mb-3 text-xs font-medium uppercase tracking-wider text-white/55">
                {t('footerContact')}
              </div>
              <div className="flex items-center gap-2.5 text-white/80">
                <Mail className="h-4 w-4 shrink-0 text-white/55" />
                <span>info@147thfl.edu.az</span>
              </div>
              <div className="flex items-center gap-2.5 text-white/80">
                <Phone className="h-4 w-4 shrink-0 text-white/55" />
                <span className="font-mono">+994 12 490 14 70</span>
              </div>
              <div className="flex items-center gap-2.5 text-white/80">
                <MapPin className="h-4 w-4 shrink-0 text-white/55" />
                <span>{t('addressText')}</span>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-xs text-white/55 sm:flex-row">
            <span>{t('footerRights')}</span>
            <span>{t('ministryName')}</span>
          </div>
        </div>
      </footer>

      {/* NEWS DETAIL MODAL */}
      <AnimatePresence>
        {selectedNews && (() => {
          const locModal = localizeNews(selectedNews, lang);
          const modalImg = sanitizeSafeImageUrl(selectedNews.imageUrl);
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
              onClick={() => setSelectedNews(null)}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label={locModal.title}
                initial={{ opacity: 0, scale: 0.98, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: 8 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
              >
                {modalImg && (
                  <div className="aspect-[16/9] w-full shrink-0 overflow-hidden border-b border-border bg-muted">
                    <img
                      src={modalImg}
                      alt={locModal.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="space-y-4 overflow-y-auto p-6 sm:p-8">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="secondary">
                        {categoryLabels[selectedNews.category] || locModal.category}
                      </Badge>
                      <span>{selectedNews.date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{locModal.author}</span>
                    </div>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setSelectedNews(null)}
                      aria-label={t('closeBtn')}
                      className="h-8 w-8 shrink-0"
                    >
                      <X />
                    </Button>
                  </div>

                  <h3 className="font-display text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
                    {locModal.title}
                  </h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/80 sm:text-base">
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
