import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  Menu,
  Moon,
  ShieldCheck,
  Snowflake,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { tr } from '../i18n/localize';
import { SchoolEmblem } from './MotionPrimitives';
import { PWAInstallButton } from './PWAInstallButton';
import { getCabinetUrl, getPublicPath, PUBLIC_PATHS, PublicPage } from '../utils/routes';

export type { PublicPage };

interface NavbarProps {
  activePage: PublicPage;
  activeSectionId?: string;
  onNavigatePage: (page: PublicPage, sectionId?: string) => void;
  onOpenPortal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  activeSectionId = 'hero',
  onNavigatePage,
  onOpenPortal,
}) => {
  const { theme, toggleTheme, snowEnabled, toggleSnow, currentUser, lang, setLang, t } = useSchool();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; page: PublicPage; sectionId?: string }[] = [
    { label: t('navHome'), page: 'home', sectionId: 'hero' },
    { label: t('navNews'), page: 'home', sectionId: 'news' },
    { label: t('navTimetable'), page: 'timetable' },
    { label: t('navHonors'), page: 'home', sectionId: 'honors' },
    { label: t('navAbout'), page: 'home', sectionId: 'about' },
  ];

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    item: (typeof navItems)[number]
  ) => {
    setMobileOpen(false);
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigatePage(item.page, item.sectionId);
  };

  const portalHref = currentUser
    ? getCabinetUrl(currentUser.role)
    : PUBLIC_PATHS.login;

  const langs: AppLanguage[] = ['az', 'ru', 'en'];

  return (
    <header className="no-print sticky top-0 z-50 w-full px-3 sm:px-6 pt-3">
      <nav className="max-w-[1380px] w-full mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4 rounded-3xl bg-white/95 dark:bg-[#182032]/95 backdrop-blur-md border border-[#EEF0F6] dark:border-[#28324A] shadow-[0_14px_40px_-24px_rgba(30,41,59,0.16)]">
        {/* Left: School Emblem & Brand */}
        <Link
          to={PUBLIC_PATHS.home}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onNavigatePage('home', 'hero');
          }}
          className="flex items-center gap-3 shrink-0 focus:outline-none"
        >
          <SchoolEmblem size="sm" />
          <div className="leading-tight">
            <div className="font-display text-base font-extrabold text-[#1F2430] dark:text-white whitespace-nowrap">
              147 THFL
            </div>
            <div className="hidden sm:block text-[11px] font-medium text-[#7A8296] dark:text-slate-400 whitespace-nowrap">
              {tr(
                lang,
                'Texniki-Humanitar Fənlər Liseyi',
                'Лицей технических и гуманитарных наук',
                'Technical & Humanitarian Lyceum'
              )}
            </div>
          </div>
        </Link>

        {/* Center: Soft Navigation Pills */}
        <div className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const targetPath = getPublicPath(item.page, item.sectionId);
            const isActive =
              item.page === 'timetable'
                ? activePage === 'timetable'
                : activePage === 'home' && (activeSectionId || 'hero') === item.sectionId;
            return (
              <Link
                key={item.label}
                to={targetPath}
                onClick={(e) => handleLinkClick(e, item)}
                className={`px-3.5 py-2 rounded-2xl text-sm font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                    : 'text-[#636B82] hover:bg-[#F7F8FC] hover:text-[#1F2430] dark:text-slate-300 dark:hover:bg-[#1E273B] dark:hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Right: Utilities & Primary Soft CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Language"
            className="hidden sm:inline-flex items-center p-1 rounded-2xl bg-[#F7F8FC] dark:bg-[#151C2C] border border-[#E8ECF5] dark:border-[#28324A]"
          >
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold uppercase transition-colors ${
                  lang === code
                    ? 'bg-white text-[#5B6CF9] shadow-xs dark:bg-[#222A42] dark:text-indigo-200'
                    : 'text-[#7A8296] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleSnow}
            aria-label={snowEnabled ? 'Qar effektini söndür' : 'Qar effektini yandır'}
            title={snowEnabled ? 'Qar effektini söndür' : 'Qar effektini yandır'}
            aria-pressed={snowEnabled}
            className={`h-10 w-10 inline-flex items-center justify-center rounded-2xl border transition-colors ${
              snowEnabled
                ? 'border-[#C7D4FF] bg-[#ECEEFF] text-[#4656E8] dark:border-sky-700/60 dark:bg-sky-950/50 dark:text-sky-300'
                : 'border-[#E8ECF5] bg-[#F7F8FC] text-[#9AA3B5] hover:text-[#5B6CF9] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-500'
            }`}
          >
            <Snowflake className="size-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
            className="h-10 w-10 inline-flex items-center justify-center rounded-2xl border border-[#E8ECF5] bg-[#F7F8FC] text-[#5B6478] hover:text-[#5B6CF9] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300 transition-colors"
          >
            {theme === 'light' ? <Moon className="size-4" /> : <Sun className="size-4" />}
          </button>

          <div className="hidden sm:block">
            <PWAInstallButton />
          </div>

          <Link
            to={portalHref}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onOpenPortal();
            }}
            className="hidden sm:inline-flex items-center gap-x-2 bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-sm font-semibold rounded-2xl px-4 py-2.5 whitespace-nowrap shadow-[0_10px_24px_-10px_rgba(91,108,249,0.7)] transition-colors"
          >
            {currentUser ? (
              <>
                {currentUser.role === 'admin' && <ShieldCheck className="size-4" />}
                {currentUser.role === 'teacher' && <BookOpenCheck className="size-4" />}
                {currentUser.role === 'student' && <GraduationCap className="size-4" />}
                {currentUser.role === 'parent' && <Users className="size-4" />}
                <span className="max-w-[130px] truncate">{currentUser.fullName}</span>
              </>
            ) : (
              <>
                <span>{t('portalLogin')}</span>
                <ArrowRight className="size-4" />
              </>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle menu"
            className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-2xl border border-[#E8ECF5] bg-[#F7F8FC] text-[#1F2430] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-white"
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden max-w-[1380px] mx-auto mt-2 rounded-3xl border border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#182032] px-4 py-4 space-y-3 shadow-lg">
          <div className="flex items-center gap-1.5">
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold uppercase transition-colors ${
                  lang === code
                    ? 'bg-[#5B6CF9] text-white'
                    : 'bg-[#F7F8FC] text-[#7A8296] dark:bg-[#1E273B] dark:text-slate-300'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <div className="flex flex-col space-y-1">
            {navItems.map((item) => {
              const targetPath = getPublicPath(item.page, item.sectionId);
              const isActive =
                item.page === 'timetable'
                  ? activePage === 'timetable'
                  : activePage === 'home' && (activeSectionId || 'hero') === item.sectionId;
              return (
                <Link
                  key={item.label}
                  to={targetPath}
                  onClick={(e) => handleLinkClick(e, item)}
                  className={`px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                      : 'text-[#636B82] hover:bg-[#F7F8FC] dark:text-slate-300 dark:hover:bg-[#1E273B]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <Link
            to={portalHref}
            onClick={(e) => {
              setMobileOpen(false);
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onOpenPortal();
            }}
            className="w-full py-2.5 px-4 inline-flex justify-center items-center gap-x-2 text-sm font-semibold rounded-2xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white"
          >
            <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      )}
    </header>
  );
};
