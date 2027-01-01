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
    <header className="no-print sticky top-0 z-50 w-full bg-white dark:bg-[#152033] border-t-4 border-t-[#14233B] dark:border-t-[#A97B22] border-b border-b-[#DCE2EA] dark:border-b-[#293A57]">
      <nav className="max-w-[1380px] w-full mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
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
            <div className="font-display text-base font-bold text-[#14233B] dark:text-white whitespace-nowrap">
              147 THFL
            </div>
            <div className="hidden sm:block text-[11px] font-medium text-[#5C687D] dark:text-slate-400 whitespace-nowrap">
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
        <div className="hidden lg:flex self-stretch items-stretch gap-1">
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
                className={`inline-flex items-center px-3 border-b-[3px] text-sm font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-[#A97B22] text-[#14233B] dark:text-white'
                    : 'border-transparent text-[#556177] hover:text-[#14233B] dark:text-slate-300 dark:hover:text-white'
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
            className="hidden sm:inline-flex items-center p-1 rounded-lg bg-[#F4F6F9] dark:bg-[#111B2D] border border-[#DCE2EA] dark:border-[#293A57]"
          >
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase transition-colors ${
                  lang === code
                    ? 'bg-white text-[#1F4E8C] shadow-xs dark:bg-[#1E2E4A] dark:text-blue-200'
                    : 'text-[#5C687D] hover:text-[#14233B] dark:text-slate-400 dark:hover:text-white'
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
            className={`h-10 w-10 inline-flex items-center justify-center rounded-lg border transition-colors ${
              snowEnabled
                ? 'border-[#B5C5DC] bg-[#E8EEF6] text-[#163A6B] dark:border-sky-700/60 dark:bg-sky-950/50 dark:text-sky-300'
                : 'border-[#DCE2EA] bg-[#F4F6F9] text-[#8590A3] hover:text-[#1F4E8C] dark:bg-[#1B283F] dark:border-[#293A57] dark:text-slate-500'
            }`}
          >
            <Snowflake className="size-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
            className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-[#DCE2EA] bg-[#F4F6F9] text-[#556177] hover:text-[#1F4E8C] dark:bg-[#1B283F] dark:border-[#293A57] dark:text-slate-300 transition-colors"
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
            className="hidden sm:inline-flex items-center gap-x-2 bg-[#1F4E8C] hover:bg-[#163A6B] text-white text-sm font-semibold rounded-lg px-4 py-2.5 whitespace-nowrap transition-colors"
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
            className="lg:hidden h-10 w-10 inline-flex items-center justify-center rounded-lg border border-[#DCE2EA] bg-[#F4F6F9] text-[#14233B] dark:bg-[#1B283F] dark:border-[#293A57] dark:text-white"
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden max-w-[1380px] mx-auto mt-2 rounded-xl border border-[#DCE2EA] dark:border-[#293A57] bg-white dark:bg-[#152033] px-4 py-4 space-y-3 shadow-lg">
          <div className="flex items-center gap-1.5">
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`flex-1 py-1.5 rounded-md text-xs font-bold uppercase transition-colors ${
                  lang === code
                    ? 'bg-[#1F4E8C] text-white'
                    : 'bg-[#F4F6F9] text-[#5C687D] dark:bg-[#1B283F] dark:text-slate-300'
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
                  className={`px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#E8EEF6] text-[#163A6B] dark:bg-[#1F4E8C]/20 dark:text-blue-200'
                      : 'text-[#556177] hover:bg-[#F4F6F9] dark:text-slate-300 dark:hover:bg-[#1B283F]'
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
            className="w-full py-2.5 px-4 inline-flex justify-center items-center gap-x-2 text-sm font-semibold rounded-lg bg-[#1F4E8C] hover:bg-[#163A6B] text-white"
          >
            <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      )}
    </header>
  );
};
