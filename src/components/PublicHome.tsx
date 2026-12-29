import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  Mail,
  MapPin,
  Newspaper,
  Phone,
  Search,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { NewsCategory, NewsItem } from '../types/school';
import { LiveBellWidget } from './LiveBellWidget';
import { AnimatedCounter, RevealSection, SchoolEmblem } from './MotionPrimitives';
import { PublicPage } from './Navbar';
import { LIBRARY_IMAGE } from '../data/publicSeed';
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

  const highlightCards = [
    {
      title: tr(lang, 'Şagird və Valideyn', 'Ученик и родитель', 'Students & Parents'),
      desc: tr(
        lang,
        'Qiymətlər, davamiyyət, ev tapşırıqları və yarımillik tabelə anlıq giriş.',
        'Мгновенный доступ к оценкам, посещаемости, заданиям и табелю.',
        'Direct access to grades, attendance, homework, and transcripts.'
      ),
      bg: 'bg-[#173F82] hover:bg-[#1E4B98]',
      action: onOpenPortal,
    },
    {
      title: tr(lang, 'Müəllim və İdarəetmə', 'Учитель и администрация', 'Teachers & Admin'),
      desc: tr(
        lang,
        'Elektron jurnal, KSQ/BSQ testləri, dərs materialları və məktəb statistikası.',
        'Электронный журнал, тесты МСО/БСО, материалы и аналитика школы.',
        'Digital gradebook, KSQ/BSQ exams, resources, and analytics.'
      ),
      bg: 'bg-[#12346E] hover:bg-[#194083]',
      action: onOpenPortal,
    },
    {
      title: tr(lang, 'Həftəlik Dərs Cədvəli', 'Расписание уроков', 'Weekly Timetable'),
      desc: tr(
        lang,
        'Azərbaycan və rus bölmələri üzrə bütün siniflərin aktual dərs cədvəli.',
        'Актуальное расписание всех классов для азербайджанского и русского секторов.',
        'Current schedules for every class across AZ and RU sections.'
      ),
      bg: 'bg-[#0D2857] hover:bg-[#14346C]',
      action: () => onNavigatePage('timetable'),
    },
  ];

  const leadNews = filteredNews[0] || null;
  const remainingNews = filteredNews.slice(1);

  return (
    <div className="overflow-x-clip bg-[#F4F6F9] dark:bg-gray-900">
      {/* 1. REFERENCE-STYLE SPLIT HERO (Campus Photo + 3 Stacked Deep-Blue Highlight Cards) */}
      <section id="hero" className="w-full bg-[#0D2857]">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Full Campus Photography + Bold Yellow/White Typography */}
          <div className="lg:col-span-8 xl:col-span-9 relative min-h-[380px] sm:min-h-[450px] lg:min-h-[490px] flex items-center overflow-hidden">
            <img
              src={LIBRARY_IMAGE}
              alt="147 THFL"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#091936]/90 via-[#091936]/60 to-[#091936]/20" />

            <div className="relative z-10 px-6 sm:px-10 lg:px-14 py-12 max-w-2xl space-y-4">
              <div className="space-y-1">
                <div className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight text-[#FACC15] leading-none">
                  147 THFL
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight text-white leading-[1.06]">
                  {tr(lang, 'Təhsil Portalı', 'Образовательный портал', 'Education Portal')}
                </h1>
              </div>

              <p className="text-sm sm:text-base text-blue-50/95 leading-relaxed max-w-lg font-medium">
                {tr(
                  lang,
                  'Azərbaycan Respublikası Elm və Təhsil Nazirliyi. Şagird, müəllim, valideyn və rəhbər heyət üçün vahid elektron tədris sistemi.',
                  'Министерство науки и образования Азербайджанской Республики. Единая электронная учебная система для учеников, учителей и родителей.',
                  'Ministry of Science and Education of Azerbaijan. Unified digital education portal for students, teachers, parents, and leadership.'
                )}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="inline-flex items-center gap-2.5 px-6 py-3 bg-[#FACC15] hover:bg-[#EAB308] text-[#0F172A] text-sm font-bold rounded-xs transition-colors shadow-sm"
                >
                  <span>
                    {currentUser
                      ? tr(lang, 'Kabinetə keçid', 'Перейти в кабинет', 'Go to Cabinet')
                      : t('portalLogin')}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('timetable')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-white underline underline-offset-4 hover:text-[#FACC15] transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{t('viewTimetable')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: 3 Stacked Deep-Blue Highlight Cards with Circular Arrow Buttons */}
          <div className="lg:col-span-4 xl:col-span-3 flex flex-col divide-y divide-white/15">
            {highlightCards.map((card) => (
              <button
                key={card.title}
                type="button"
                onClick={card.action}
                className={`group flex-1 text-left px-6 py-6 sm:py-7 text-white transition-colors flex flex-col justify-between gap-3 ${card.bg}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-base sm:text-lg font-bold leading-snug text-white">
                    {card.title}
                  </h2>
                  <span className="w-8 h-8 rounded-full border border-white/60 group-hover:border-[#FACC15] group-hover:text-[#FACC15] flex items-center justify-center shrink-0 transition-colors">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] text-blue-100/85 leading-relaxed">
                  {card.desc}
                </p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. REFERENCE-STYLE CRISP WHITE MOTTO BAND */}
      <section className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="font-display text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white tracking-tight">
            {tr(
              lang,
              'Gələcəyiniz düşündüyünüzdən daha yaxındır.',
              'Ваше будущее ближе, чем вы думаете.',
              'Your future is closer than you think.'
            )}
          </p>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#173F82] dark:text-blue-400">
            {t('sinceYear')} · {tr(lang, 'AZ / RU bölmələri', 'Секторы AZ / RU', 'AZ / RU sections')}
          </span>
        </div>
      </section>

      {/* 3. COMPACT LIVE BELL WIDGET */}
      <LiveBellWidget />

      {/* 4. NEWS & ANNOUNCEMENTS */}
      <section
        id="news"
        className="bg-white dark:bg-gray-800 border-y border-gray-200 dark:border-gray-700 py-14 sm:py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealSection>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 pb-4 border-b-2 border-[#173F82] dark:border-blue-500">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A5C] dark:text-white tracking-tight">
                  {t('newsHeading')}
                </h2>
                <p className="text-gray-600 dark:text-gray-400 mt-1 text-sm sm:text-base">
                  {t('newsSubheading')}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-xs bg-gray-100 dark:bg-gray-700 overflow-x-auto">
                  {(['Hamısı', 'Xəbərlər', 'Elanlar', 'Nailiyyətlər'] as const).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setNewsCategory(cat)}
                        className={`px-3 py-1.5 rounded-xs text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          newsCategory === cat
                            ? 'bg-[#102A5C] text-white dark:bg-blue-600'
                            : 'text-gray-700 dark:text-gray-300 hover:text-[#102A5C] dark:hover:text-white'
                        }`}
                      >
                        {categoryLabels[cat]}
                      </button>
                    )
                  )}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="news-search-input"
                    type="text"
                    maxLength={120}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('searchNewsPlaceholder')}
                    className="w-full sm:w-56 pl-9 pr-8 py-2 rounded-xs border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-[#173F82]"
                  />
                  {searchQuery.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={t('clearSearchLabel')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {filteredNews.length === 0 ? (
              <div className="border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 p-10 text-center rounded-xs">
                <Newspaper className="w-7 h-7 text-[#173F82] dark:text-blue-400 mx-auto mb-2.5" />
                <div className="font-semibold text-gray-900 dark:text-white">
                  {t('noNewsFound')}
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('noNewsHint')}</p>
              </div>
            ) : (
              <div className="space-y-6">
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
                      className="group cursor-pointer border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-xs hover:border-[#173F82] transition-colors"
                    >
                      <div className="lg:col-span-6 aspect-[16/10] lg:aspect-auto w-full overflow-hidden bg-gray-100 dark:bg-gray-700">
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
                          <div className="w-full h-full min-h-[220px] flex items-center justify-center bg-[#102A5C] text-white">
                            <Newspaper className="w-12 h-12 opacity-75" />
                          </div>
                        )}
                      </div>
                      <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400 font-medium mb-3">
                            <span className="px-2 py-0.5 bg-[#102A5C] text-white font-semibold uppercase tracking-wide rounded-xs">
                              {categoryLabels[leadNews.category] || locLead.category}
                            </span>
                            <span>{leadNews.date}</span>
                            <span>·</span>
                            <span>{locLead.author}</span>
                          </div>
                          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white leading-snug group-hover:text-[#173F82] dark:group-hover:text-blue-400 transition-colors">
                            {locLead.title}
                          </h3>
                          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mt-3 leading-relaxed">
                            {locLead.summary}
                          </p>
                        </div>
                        <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-[#173F82] dark:text-blue-400">
                          <span>{t('readMore')}</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </div>
                    </article>
                  );
                })()}

                {remainingNews.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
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
                          className="group cursor-pointer border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 overflow-hidden flex flex-col rounded-xs hover:border-[#173F82] transition-colors"
                        >
                          <div className="aspect-[16/10] w-full overflow-hidden bg-gray-100 dark:bg-gray-700">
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
                              <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[#102A5C] text-white text-center">
                                <Newspaper className="w-8 h-8 opacity-80 mb-2" />
                                <span className="text-xs font-semibold tracking-wider text-[#FACC15]">
                                  147 THFL
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="p-5 flex-1 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 font-medium mb-2.5">
                                <span className="font-semibold text-[#173F82] dark:text-blue-400 uppercase tracking-wide">
                                  {categoryLabels[item.category] || locItem.category}
                                </span>
                                <span>·</span>
                                <span>{item.date}</span>
                              </div>
                              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white leading-snug group-hover:text-[#173F82] dark:group-hover:text-blue-400 transition-colors">
                                {locItem.title}
                              </h3>
                              <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 line-clamp-3 leading-relaxed">
                                {locItem.summary}
                              </p>
                            </div>
                            <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between text-xs font-bold text-[#173F82] dark:text-blue-400">
                              <span className="text-gray-500 dark:text-gray-400 font-medium">
                                {locItem.author}
                              </span>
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

      {/* 5. HONORS */}
      <section id="honors" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <RevealSection>
          <div className="mb-8 pb-3 border-b-2 border-[#173F82] dark:border-blue-500 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A5C] dark:text-white tracking-tight">
                {t('honorsHeading')}
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mt-1 text-sm sm:text-base">
                {t('honorsSubheading')}
              </p>
            </div>
          </div>

          {state.honors.length === 0 ? (
            <div className="border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-10 text-center rounded-xs">
              <Award className="w-7 h-7 text-[#EAB308] mx-auto mb-2.5" />
              <div className="font-semibold text-gray-900 dark:text-white">
                {tr(lang, 'Hələlik qeyd yoxdur', 'Пока нет записей', 'No entries yet')}
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {tr(
                  lang,
                  'Nailiyyətlər əlavə edildikdə burada görünəcək.',
                  'Достижения появятся после публикации.',
                  'Achievements will appear here once published.'
                )}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {state.honors.map((student) => (
                <div
                  key={student.id}
                  className="border border-gray-200 dark:border-gray-700 border-t-4 border-t-[#173F82] bg-white dark:bg-gray-800 p-5 rounded-xs"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400 font-medium mb-3">
                    <span>
                      {student.className} · {localizeHonorCategory(student.category, lang)}
                    </span>
                    <Award className="w-4 h-4 text-[#EAB308] shrink-0" />
                  </div>
                  <h3 className="font-bold text-base text-[#0F172A] dark:text-white">
                    {student.fullName}
                  </h3>
                  <p className="text-sm text-[#173F82] dark:text-blue-400 font-medium mt-1">
                    {student.achievement}
                  </p>
                  <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700 text-xs font-bold text-[#2E7D5B] dark:text-emerald-400">
                    {student.metric}
                  </div>
                </div>
              ))}
            </div>
          )}
        </RevealSection>
      </section>

      {/* 6. ABOUT 147 THFL */}
      <section
        id="about"
        className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 py-14 sm:py-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealSection>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-4">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#102A5C] dark:text-white tracking-tight">
                  {t('aboutHeading')}
                </h2>
                <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 leading-relaxed">
                  {t('aboutDesc')}
                </p>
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
                    className="border border-gray-200 dark:border-gray-700 border-t-4 border-t-[#FACC15] bg-gray-50 dark:bg-gray-900 p-5 text-center rounded-xs"
                  >
                    <div className="text-2xl sm:text-3xl font-mono tabular-nums font-extrabold text-[#102A5C] dark:text-white">
                      <AnimatedCounter target={stat.value} suffix={stat.suffix} />
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-400 mt-1.5 font-medium">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </RevealSection>
        </div>
      </section>

      {/* 7. DEEP NAVY ACADEMIC FOOTER */}
      <footer id="contact" className="bg-[#0B214A] text-blue-100 border-t-4 border-[#FACC15]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <SchoolEmblem size="sm" />
                <div>
                  <div className="font-display text-lg font-extrabold text-white leading-none">
                    147 THFL
                  </div>
                  <div className="text-[11px] text-[#FACC15] font-medium mt-0.5">
                    {t('sinceYear')}
                  </div>
                </div>
              </div>
              <p className="text-sm text-blue-100/80 leading-relaxed max-w-xs">
                {t('footerTagline')}
              </p>
            </div>

            <div className="space-y-2 text-sm">
              <div className="font-bold text-white mb-2 uppercase text-xs tracking-wider">
                {t('footerLinks')}
              </div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'news')}
                  className="text-left hover:text-[#FACC15] transition-colors"
                >
                  {t('navNews')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('timetable')}
                  className="text-left hover:text-[#FACC15] transition-colors"
                >
                  {t('ttHeading')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'honors')}
                  className="text-left hover:text-[#FACC15] transition-colors"
                >
                  {t('navHonors')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigatePage('home', 'about')}
                  className="text-left hover:text-[#FACC15] transition-colors"
                >
                  {t('navAbout')}
                </button>
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="text-left font-semibold text-[#FACC15] hover:underline transition-colors"
                >
                  {t('portalLogin')}
                </button>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="font-bold text-white mb-2 uppercase text-xs tracking-wider">
                {t('footerContact')}
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 shrink-0 text-[#FACC15]" />
                <span>info@147thfl.edu.az</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 shrink-0 text-[#FACC15]" />
                <span>+994 12 490 14 70</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 shrink-0 text-[#FACC15]" />
                <span>{t('addressText')}</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-blue-200/75">
            <span>{t('footerRights')}</span>
            <span>{t('ministryName')}</span>
          </div>
        </div>
      </footer>

      {/* NEWS DETAIL MODAL */}
      {selectedNews && (() => {
        const locModal = localizeNews(selectedNews, lang);
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
            onClick={() => setSelectedNews(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-2xl w-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden shadow-2xl max-h-[90vh] flex flex-col rounded-xs"
            >
              {sanitizeSafeImageUrl(selectedNews.imageUrl) && (
                <div className="aspect-[16/9] w-full overflow-hidden bg-gray-100 dark:bg-gray-700 shrink-0">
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
                  <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400 font-medium">
                    <span className="px-2 py-0.5 bg-[#102A5C] text-white font-semibold uppercase tracking-wide rounded-xs">
                      {categoryLabels[selectedNews.category] || locModal.category}
                    </span>
                    <span>{selectedNews.date}</span>
                    <span>·</span>
                    <span>{locModal.author}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNews(null)}
                    className="p-1.5 text-gray-400 hover:text-gray-900 dark:hover:text-white"
                    aria-label={t('closeBtn')}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <h3 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white leading-snug">
                  {locModal.title}
                </h3>
                <p className="text-sm sm:text-base text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">
                  {locModal.content}
                </p>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
