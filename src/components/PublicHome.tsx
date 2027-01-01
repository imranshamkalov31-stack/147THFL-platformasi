import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  Mail,
  MapPin,
  Newspaper,
  Phone,
  Pin,
  Search,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { HonorsStudent, NewsCategory, NewsItem } from '../types/school';
import { LiveBellWidget } from './LiveBellWidget';
import { SchoolEmblem } from './MotionPrimitives';
import { PublicPage } from './Navbar';
import { sanitizePlainText, sanitizeSafeImageUrl } from '../utils/sanitize';
import { localizeHonorCategory, localizeNews, tr } from '../i18n/localize';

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
  const [selectedHonor, setSelectedHonor] = useState<HonorsStudent | null>(null);
  const [showAllHonors, setShowAllHonors] = useState(false);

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

  // Pinned/Featured news: explicitly pinned item, or defaults to the latest news item
  const pinnedNews = useMemo(() => {
    const explicitlyPinned = state.news.find((n) => n.pinned || n.featured);
    if (explicitlyPinned) return explicitlyPinned;
    return state.news[0] || null;
  }, [state.news]);

  const regularNews = useMemo(() => {
    if (searchQuery.trim().length > 0 || newsCategory !== 'Hamısı') {
      return filteredNews;
    }
    if (!pinnedNews) return filteredNews;
    return filteredNews.filter((n) => n.id !== pinnedNews.id);
  }, [filteredNews, pinnedNews, searchQuery, newsCategory]);

  useEffect(() => {
    if (!selectedNews && !selectedHonor) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedNews(null);
        setSelectedHonor(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedNews, selectedHonor]);

  // 3 Signature Pastel Vertical Cards inspired by Academy "New Courses"
  const academyCards = [
    {
      title: t('cabinetStudent'),
      meta: tr(lang, 'Jurnal, tapşırıq və imtahanlar', 'Журнал, задания и экзамены', 'Grades, tasks & exams'),
      desc: t('cabinetStudentDesc'),
      icon: GraduationCap,
      cardBg: 'bg-white hover:bg-[#F4F6F9] dark:bg-[#152033] dark:hover:bg-[#1B283F]',
      iconBlock: 'bg-[#A97B22] text-white',
      arrowBtn: 'text-[#1F4E8C] dark:text-blue-300',
      onClick: onOpenPortal,
    },
    {
      title: t('cabinetTeacher'),
      meta: tr(lang, 'Qiymətləndirmə və siniflər', 'Оценивание и классы', 'Gradebook & classes'),
      desc: t('cabinetTeacherDesc'),
      icon: BookOpenCheck,
      cardBg: 'bg-white hover:bg-[#F4F6F9] dark:bg-[#152033] dark:hover:bg-[#1B283F]',
      iconBlock: 'bg-[#1F4E8C] text-white',
      arrowBtn: 'text-[#1F4E8C] dark:text-blue-300',
      onClick: onOpenPortal,
    },
    {
      title: t('cabinetParent'),
      meta: tr(lang, 'İzləmə və nəzarət', 'Контроль и отслеживание', 'Tracking & oversight'),
      desc: t('cabinetParentDesc'),
      icon: Users,
      cardBg: 'bg-white hover:bg-[#F4F6F9] dark:bg-[#152033] dark:hover:bg-[#1B283F]',
      iconBlock: 'bg-[#3D6E8F] text-white',
      arrowBtn: 'text-[#1F4E8C] dark:text-blue-300',
      onClick: onOpenPortal,
    },
  ];

  const newsIconStyles = [
    'bg-[#E8EEF6] text-[#1F4E8C] dark:bg-[#1F4E8C]/20 dark:text-blue-200',
    'bg-[#E7EFF4] text-[#3D6E8F] dark:bg-blue-500/20 dark:text-blue-200',
    'bg-[#F6EFDF] text-[#A97B22] dark:bg-amber-500/20 dark:text-amber-200',
    'bg-[#E6F1EC] text-[#2E7D62] dark:bg-emerald-500/20 dark:text-emerald-200',
  ];

  return (
    <div className="max-w-[1380px] mx-auto px-3 sm:px-6 py-4 sm:py-6">
      {/* Main Floating Soft Rounded White Shell */}
      <div className="rounded-xl bg-white dark:bg-[#152033] border border-[#DCE2EA] dark:border-[#293A57] p-5 sm:p-8 lg:p-12 space-y-12">
        {/* HERO + 3 PASTEL VERTICAL ACADEMY CARDS */}
        <section id="hero" className="grid lg:grid-cols-12 gap-10 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-7 space-y-6">
            <div className="border-l-4 border-[#A97B22] pl-3 text-sm font-semibold text-[#556177] dark:text-slate-300">
              {t('ministryName')} · {t('sinceYear')}
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#14233B] dark:text-white leading-[1.1] text-balance">
              {tr(
                lang,
                '147 nömrəli Texniki-Humanitar Fənlər Liseyi',
                'Лицей технических и гуманитарных наук № 147',
                'Technical & Humanitarian Lyceum No. 147'
              )}
            </h1>
            <p className="max-w-[60ch] text-base sm:text-lg text-[#556177] dark:text-slate-300 leading-relaxed">
              {tr(
                lang,
                'Şagird, müəllim, valideyn və rəhbər heyət üçün elektron jurnal, dərs cədvəli, imtahanlar və məktəb elanlarının rahat tədris platforması.',
                'Удобная учебная платформа электронного журнала, расписания, экзаменов и объявлений для учеников, учителей и родителей.',
                'A unified, friendly learning platform for gradebooks, timetables, exams, and official school updates.'
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenPortal}
                className="px-5 py-3 rounded-lg bg-[#1F4E8C] hover:bg-[#163A6B] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
                <ArrowRight className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigatePage('timetable')}
                className="px-5 py-3 rounded-lg bg-[#E8EEF6] hover:bg-[#D8E2F0] text-[#163A6B] dark:bg-[#1E2E4A] dark:text-blue-200 dark:hover:bg-[#26395B] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <Calendar className="size-4" />
                <span>{t('viewTimetable')}</span>
              </button>
            </div>
          </div>

          {/* Right: cabinet register */}
          <div id="about" className="lg:col-span-5 rounded-lg border border-[#DCE2EA] dark:border-[#293A57] divide-y divide-[#DCE2EA] dark:divide-[#293A57] overflow-hidden">
            {academyCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.title}
                  type="button"
                  onClick={card.onClick}
                  className={`group w-full text-left p-5 flex items-center gap-4 ${card.cardBg} transition-colors`}
                >
                  <span className={`h-12 w-12 shrink-0 rounded-full flex items-center justify-center ${card.iconBlock}`}>
                    <Icon className="w-6 h-6 stroke-[1.75]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <h2 className="font-display text-lg font-bold text-[#14233B] dark:text-white leading-snug">
                      {card.title}
                    </h2>
                    <p className="text-sm text-[#556177] dark:text-slate-300 mt-0.5">
                      {card.meta}
                    </p>
                  </span>
                  <span className={`shrink-0 inline-flex items-center gap-1 text-xs font-bold ${card.arrowBtn}`}>
                    {tr(lang, 'Daxil ol', 'Войти', 'Open')}
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* LIVE BELL SECTION ABOVE NEWS */}
        <section id="bell" className="pt-2 border-t border-[#DCE2EA] dark:border-[#293A57] space-y-3">
          <h2 className="font-display text-lg font-bold text-[#14233B] dark:text-white">
            {tr(lang, 'Canlı zəng cədvəli', 'Расписание звонков', 'Live Bell Status')}
          </h2>
          <LiveBellWidget />
        </section>

        {/* LOWER 2-COLUMN SECTION: NEWS LIST ("My Courses" style) + HONORS */}
        <div className="grid lg:grid-cols-12 gap-8 items-start pt-2 border-t border-[#DCE2EA] dark:border-[#293A57]">
          {/* Left: News & Announcements clean horizontal list */}
          <section id="news" className="lg:col-span-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#14233B] dark:text-white">
                  {t('newsHeading')}
                </h2>
                <p className="text-sm text-[#5C687D] dark:text-slate-400 mt-0.5">
                  {t('newsSubheading')}
                </p>
              </div>
              <div className="relative">
                <Search className="size-4 text-[#8590A3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={120}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('searchNewsPlaceholder')}
                  className="w-full sm:w-56 pl-10 pr-8 py-2 rounded-lg border border-[#DCE2EA] bg-[#F4F6F9] text-sm text-[#14233B] placeholder:text-[#8590A3] focus:outline-none focus:border-[#1F4E8C] dark:bg-[#111B2D] dark:border-[#293A57] dark:text-white"
                />
                {searchQuery.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={t('clearSearchLabel')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8590A3] hover:text-[#14233B] dark:hover:text-white"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Category filter row */}
            <div className="inline-flex items-center gap-1.5 p-1 rounded-lg bg-[#F4F6F9] dark:bg-[#111B2D] overflow-x-auto max-w-full">
              {(['Hamısı', 'Xəbərlər', 'Elanlar', 'Nailiyyətlər'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNewsCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    newsCategory === cat
                      ? 'bg-white text-[#1F4E8C] shadow-xs dark:bg-[#1E2E4A] dark:text-blue-200'
                      : 'text-[#5C687D] hover:text-[#14233B] dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {categoryLabels[cat]}
                </button>
              ))}
            </div>

            {/* LARGE FEATURED / PINNED NEWS CARD (Defaults to latest news) */}
            {pinnedNews && !searchQuery.trim() && newsCategory === 'Hamısı' && (() => {
              const locPinned = localizeNews(pinnedNews, lang);
              const imgUrl = sanitizeSafeImageUrl(pinnedNews.imageUrl);
              const isExplicit = Boolean(pinnedNews.pinned || pinnedNews.featured);

              return (
                <article
                  onClick={() => setSelectedNews(pinnedNews)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedNews(pinnedNews);
                  }}
                  className="group cursor-pointer rounded-xl border border-[#DCE2EA] dark:border-[#293A57] bg-[#F4F6F9] dark:bg-[#111B2D] hover:border-[#B5C5DC] dark:hover:border-[#1F4E8C]/40 p-4 sm:p-5 transition-all duration-200 shadow-xs hover:shadow-md grid sm:grid-cols-12 gap-5 items-center"
                >
                  <div className="sm:col-span-5 aspect-[16/10] sm:aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#E8EEF6] dark:bg-[#1B283F] shrink-0 relative">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={locPinned.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-[#1F4E8C] gap-2 p-4">
                        <Newspaper className="w-10 h-10" />
                        <span className="text-xs font-bold text-center opacity-70">147 THFL</span>
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/95 dark:bg-[#152033]/95 backdrop-blur-sm text-[11px] font-bold text-[#14233B] dark:text-white shadow-xs">
                      <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      <span>
                        {isExplicit
                          ? tr(lang, 'Sabitlənmiş xəbər', 'Закреплённая новость', 'Pinned news')
                          : tr(lang, 'Son xəbər', 'Свежая новость', 'Latest news')}
                      </span>
                    </div>
                  </div>

                  <div className="sm:col-span-7 flex flex-col justify-between gap-3 min-w-0">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#5C687D] dark:text-slate-400">
                        <span className="px-2.5 py-1 rounded-md bg-white dark:bg-[#1E2E4A] text-[#1F4E8C] dark:text-blue-200 shadow-xs">
                          {categoryLabels[pinnedNews.category] || locPinned.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{pinnedNews.date}</span>
                      </div>

                      <h3 className="font-display text-lg sm:text-xl font-bold text-[#14233B] dark:text-white group-hover:text-[#1F4E8C] dark:group-hover:text-blue-300 transition-colors line-clamp-2 leading-snug">
                        {locPinned.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-[#556177] dark:text-slate-300 line-clamp-3 leading-relaxed">
                        {locPinned.summary}
                      </p>
                    </div>

                    <div className="pt-2 flex items-center justify-between border-t border-[#DCE2EA] dark:border-[#293A57] text-xs">
                      <span className="text-[#5C687D] dark:text-slate-400 font-medium">
                        {locPinned.author || '147 THFL'}
                      </span>
                      <span className="font-bold text-[#1F4E8C] dark:text-blue-300 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        <span>{tr(lang, 'Ətraflı oxu', 'Читать далее', 'Read more')}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })()}

            {/* Clean List Header */}
            {regularNews.length > 0 && (
              <div className="hidden sm:grid grid-cols-12 gap-3 px-3 text-[11px] font-semibold text-[#8590A3] dark:text-slate-500 pt-1">
                <div className="col-span-7">{tr(lang, 'Digər yazılar', 'Другие материалы', 'Other articles')}</div>
                <div className="col-span-3">{tr(lang, 'Kateqoriya', 'Категория', 'Category')}</div>
                <div className="col-span-2 text-right">{tr(lang, 'Tarix', 'Дата', 'Date')}</div>
              </div>
            )}

            {regularNews.length === 0 && !pinnedNews ? (
              <div className="rounded-xl bg-[#F4F6F9] dark:bg-[#1B283F] p-8 text-center space-y-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[#E8EEF6] text-[#1F4E8C] dark:bg-[#1E2E4A]">
                  <Newspaper className="w-6 h-6" />
                </div>
                <div className="font-bold text-[#14233B] dark:text-white">{t('noNewsFound')}</div>
                <p className="text-sm text-[#5C687D] dark:text-slate-400">{t('noNewsHint')}</p>
              </div>
            ) : (
              <div className="space-y-2">
                {regularNews.map((item, idx) => {
                  const locItem = localizeNews(item, lang);
                  const imgUrl = sanitizeSafeImageUrl(item.imageUrl);
                  const tileStyle = newsIconStyles[idx % newsIconStyles.length];
                  return (
                    <article
                      key={item.id}
                      onClick={() => setSelectedNews(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedNews(item);
                      }}
                      className="group cursor-pointer grid grid-cols-1 sm:grid-cols-12 gap-3 items-center p-3 rounded-lg hover:bg-[#F4F6F9] dark:hover:bg-[#1B283F] border border-transparent hover:border-[#DCE2EA] dark:hover:border-[#293A57] transition-colors"
                    >
                      <div className="sm:col-span-7 flex items-center gap-3.5 min-w-0">
                        {imgUrl ? (
                          <img
                            src={imgUrl}
                            alt={locItem.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="h-12 w-12 rounded-lg object-cover shrink-0 bg-[#F4F6F9]"
                          />
                        ) : (
                          <div
                            className={`h-12 w-12 rounded-lg flex items-center justify-center shrink-0 ${tileStyle}`}
                          >
                            <Newspaper className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#14233B] dark:text-white group-hover:text-[#1F4E8C] dark:group-hover:text-blue-300 truncate transition-colors">
                            {locItem.title}
                          </h3>
                          <p className="text-xs text-[#5C687D] dark:text-slate-400 truncate mt-0.5">
                            {locItem.summary}
                          </p>
                        </div>
                      </div>

                      <div className="sm:col-span-3 flex items-center gap-2 text-xs font-semibold text-[#556177] dark:text-slate-300">
                        <span>{categoryLabels[item.category] || locItem.category}</span>
                      </div>

                      <div className="sm:col-span-2 text-left sm:text-right text-xs font-medium text-[#5C687D] dark:text-slate-400">
                        {item.date}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Rail: Honors Stack */}
          <div className="lg:col-span-4 space-y-6">
            {/* Honors Stack — Expanded student profiles */}
            <section id="honors" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#14233B] dark:text-white">
                    {t('honorsHeading')}
                  </h3>
                  <p className="text-[11px] text-[#5C687D] dark:text-slate-400 mt-0.5">
                    {tr(
                      lang,
                      'Şagirdlərin nailiyyətləri ilə ətraflı tanış olmaq üçün karta klikləyin',
                      'Нажмите на карточку для подробной информации о достижениях',
                      'Click a card to view full student achievements'
                    )}
                  </p>
                </div>
                <Award className="w-5 h-5 text-[#A97B22] shrink-0" />
              </div>

              {state.honors.length === 0 ? (
                <div className="rounded-lg border border-[#DCE2EA] dark:border-[#293A57] p-6 text-center text-xs text-[#5C687D] dark:text-slate-400 space-y-2">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[#F6EFDF] text-[#A97B22] dark:bg-amber-500/20">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div>{tr(lang, 'Hələlik qeyd yoxdur', 'Пока нет записей', 'No entries yet')}</div>
                </div>
              ) : (
                <div className="space-y-3">
                  {(showAllHonors ? state.honors : state.honors.slice(0, 6)).map((student) => {
                    const photoUrl = sanitizeSafeImageUrl(student.photoUrl);
                    const initials = student.fullName
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() || '')
                      .join('');
                    return (
                      <button
                        key={student.id}
                        type="button"
                        onClick={() => setSelectedHonor(student)}
                        className="w-full text-left group rounded-lg border border-[#DCE2EA] dark:border-[#293A57] bg-white dark:bg-[#1B283F] hover:border-[#A97B22]/50 hover:shadow-md transition-all duration-200 p-4 space-y-2.5"
                      >
                        <div className="flex items-start gap-3">
                          {photoUrl ? (
                            <img
                              src={photoUrl}
                              alt={student.fullName}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              className="h-12 w-12 rounded-lg object-cover shrink-0 bg-[#F6EFDF]"
                            />
                          ) : (
                            <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-[#F6EFDF] to-[#FDE68A] dark:from-amber-500/25 dark:to-amber-600/15 text-[#B45309] dark:text-amber-300 flex items-center justify-center shrink-0 font-display font-bold text-sm">
                              {initials || <Award className="w-5 h-5" />}
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-sm font-bold text-[#14233B] dark:text-white group-hover:text-[#1F4E8C] dark:group-hover:text-blue-300 transition-colors leading-snug">
                                {student.fullName}
                              </div>
                              <span className="text-[11px] font-bold text-[#B45309] dark:text-amber-300 bg-[#F6EFDF] dark:bg-amber-500/20 px-2 py-0.5 rounded-lg shrink-0">
                                {student.metric}
                              </span>
                            </div>
                            <div className="text-[11px] font-semibold text-[#5C687D] dark:text-slate-400 mt-0.5">
                              {student.className} · {localizeHonorCategory(student.category, lang)}
                              {student.year ? ` · ${student.year}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-xs font-bold text-[#14233B] dark:text-slate-100 leading-snug">
                            {student.achievement}
                          </div>
                          {student.description && (
                            <p className="text-[11.5px] text-[#556177] dark:text-slate-300 line-clamp-2 leading-relaxed">
                              {student.description}
                            </p>
                          )}
                        </div>

                        {(student.competition || student.mentorName) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5C687D] dark:text-slate-400">
                            {student.competition && (
                              <span className="inline-flex items-center gap-1 min-w-0">
                                <Trophy className="w-3 h-3 text-[#A97B22] shrink-0" />
                                <span className="truncate">{student.competition}</span>
                              </span>
                            )}
                            {student.mentorName && (
                              <span className="inline-flex items-center gap-1 min-w-0">
                                <UserCheck className="w-3 h-3 text-[#1F4E8C] shrink-0" />
                                <span className="truncate">{student.mentorName}</span>
                              </span>
                            )}
                          </div>
                        )}

                        <div className="pt-1.5 border-t border-[#EDF0F4] dark:border-[#293A57] flex items-center justify-between text-[11px] font-bold text-[#1F4E8C] dark:text-blue-300">
                          <span>{tr(lang, 'Ətraflı məlumat', 'Подробнее', 'View details')}</span>
                          <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </button>
                    );
                  })}

                  {state.honors.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowAllHonors((prev) => !prev)}
                      className="w-full py-2.5 rounded-lg border border-[#DCE2EA] dark:border-[#293A57] bg-[#F4F6F9] dark:bg-[#111B2D] hover:bg-[#E8EEF6] dark:hover:bg-[#1E2E4A] text-xs font-bold text-[#1F4E8C] dark:text-blue-300 transition-colors"
                    >
                      {showAllHonors
                        ? tr(lang, 'Daha az göstər', 'Показать меньше', 'Show less')
                        : tr(
                            lang,
                            `Hamısına bax (${state.honors.length})`,
                            `Показать все (${state.honors.length})`,
                            `View all (${state.honors.length})`
                          )}
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Minimal Footer Row Inside Floating Shell */}
        <footer
          id="contact"
          className="pt-6 border-t border-[#DCE2EA] dark:border-[#293A57] flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-[#5C687D] dark:text-slate-400"
        >
          <div className="flex items-center gap-2.5">
            <SchoolEmblem size="sm" />
            <div>
              <span className="font-bold text-[#14233B] dark:text-white">147 THFL</span>
              <span className="mx-2">·</span>
              <span>{t('footerRights')}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#1F4E8C]" />
              info@147thfl.edu.az
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#1F4E8C]" />
              +994 12 490 14 70
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#1F4E8C]" />
              {t('addressText')}
            </span>
          </div>
        </footer>
      </div>

      {/* News Detail Modal */}
      {selectedNews && (() => {
        const locModal = localizeNews(selectedNews, lang);
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setSelectedNews(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-2xl w-full rounded-xl border border-[#DCE2EA] bg-white dark:bg-[#152033] dark:border-[#293A57] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
            >
              {sanitizeSafeImageUrl(selectedNews.imageUrl) && (
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#F4F6F9] dark:bg-[#111B2D] shrink-0">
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
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C687D] dark:text-slate-400">
                    <span className="font-bold text-[#1F4E8C] dark:text-blue-300">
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
                    className="p-2 rounded-lg text-[#5C687D] hover:bg-[#F4F6F9] dark:hover:bg-[#1E2E4A]"
                    aria-label={t('closeBtn')}
                  >
                    <X className="size-5" />
                  </button>
                </div>

                <h3 className="font-display text-2xl font-bold text-[#14233B] dark:text-white leading-snug">
                  {locModal.title}
                </h3>
                <p className="text-sm sm:text-base text-[#556177] dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {locModal.content}
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Honor Student Detail Modal */}
      {selectedHonor && (() => {
        const photoUrl = sanitizeSafeImageUrl(selectedHonor.photoUrl);
        const initials = selectedHonor.fullName
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() || '')
          .join('');
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setSelectedHonor(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-lg w-full rounded-xl border border-[#DCE2EA] bg-white dark:bg-[#152033] dark:border-[#293A57] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
            >
              <div className="p-6 sm:p-7 overflow-y-auto space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={selectedHonor.fullName}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 rounded-lg object-cover shrink-0 bg-[#F6EFDF]"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-lg bg-gradient-to-br from-[#F6EFDF] to-[#FDE68A] dark:from-amber-500/25 dark:to-amber-600/15 text-[#B45309] dark:text-amber-300 flex items-center justify-center shrink-0 font-display font-bold text-xl">
                        {initials || <Award className="w-7 h-7" />}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-display text-xl font-bold text-[#14233B] dark:text-white leading-snug">
                        {selectedHonor.fullName}
                      </h3>
                      <div className="text-xs font-semibold text-[#5C687D] dark:text-slate-400 mt-0.5">
                        {selectedHonor.className} · {localizeHonorCategory(selectedHonor.category, lang)}
                      </div>
                      <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F6EFDF] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 text-xs font-bold">
                        <Trophy className="w-3.5 h-3.5" />
                        <span>{selectedHonor.metric}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedHonor(null)}
                    className="p-2 rounded-lg text-[#5C687D] hover:bg-[#F4F6F9] dark:hover:bg-[#1E2E4A] shrink-0"
                    aria-label={t('closeBtn')}
                  >
                    <X className="size-5" />
                  </button>
                </div>

                <div className="rounded-lg bg-[#F4F6F9] dark:bg-[#111B2D] border border-[#DCE2EA] dark:border-[#293A57] p-4 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#1F4E8C] dark:text-blue-300">
                    {tr(lang, 'Nailiyyət', 'Достижение', 'Achievement')}
                  </div>
                  <div className="text-sm sm:text-base font-bold text-[#14233B] dark:text-white leading-snug">
                    {selectedHonor.achievement}
                  </div>
                </div>

                {selectedHonor.description && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-[#14233B] dark:text-white">
                      {tr(lang, 'Şagird və uğur haqqında', 'О достижении и ученике', 'About the student & achievement')}
                    </div>
                    <p className="text-sm text-[#556177] dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {selectedHonor.description}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-[#DCE2EA] dark:border-[#293A57] p-3">
                    <div className="text-[#5C687D] dark:text-slate-400">
                      {tr(lang, 'Sinif', 'Класс', 'Class')}
                    </div>
                    <div className="font-bold text-[#14233B] dark:text-white mt-0.5">
                      {selectedHonor.className}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE2EA] dark:border-[#293A57] p-3">
                    <div className="text-[#5C687D] dark:text-slate-400">
                      {tr(lang, 'Kateqoriya', 'Категория', 'Category')}
                    </div>
                    <div className="font-bold text-[#14233B] dark:text-white mt-0.5">
                      {localizeHonorCategory(selectedHonor.category, lang)}
                    </div>
                  </div>
                  {selectedHonor.competition && (
                    <div className="rounded-lg border border-[#DCE2EA] dark:border-[#293A57] p-3">
                      <div className="text-[#5C687D] dark:text-slate-400">
                        {tr(lang, 'Yarış / Tədbir', 'Олимпиада / Мероприятие', 'Competition / Event')}
                      </div>
                      <div className="font-bold text-[#14233B] dark:text-white mt-0.5">
                        {selectedHonor.competition}
                      </div>
                    </div>
                  )}
                  {selectedHonor.mentorName && (
                    <div className="rounded-lg border border-[#DCE2EA] dark:border-[#293A57] p-3">
                      <div className="text-[#5C687D] dark:text-slate-400">
                        {tr(lang, 'Rəhbər müəllim', 'Наставник', 'Mentor teacher')}
                      </div>
                      <div className="font-bold text-[#14233B] dark:text-white mt-0.5">
                        {selectedHonor.mentorName}
                      </div>
                    </div>
                  )}
                  {selectedHonor.year && (
                    <div className="rounded-lg border border-[#DCE2EA] dark:border-[#293A57] p-3">
                      <div className="text-[#5C687D] dark:text-slate-400">
                        {tr(lang, 'Tədris ili', 'Учебный год', 'Year')}
                      </div>
                      <div className="font-bold text-[#14233B] dark:text-white mt-0.5">
                        {selectedHonor.year}
                      </div>
                    </div>
                  )}
                </div>

                {selectedHonor.highlights && selectedHonor.highlights.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[#14233B] dark:text-white">
                      {tr(lang, 'Əsas göstəricilər', 'Ключевые показатели', 'Highlights')}
                    </div>
                    <ul className="space-y-1.5">
                      {selectedHonor.highlights.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-xs text-[#556177] dark:text-slate-300"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
