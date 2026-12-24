import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Moon, Sun, X, ArrowRight, ShieldCheck, BookOpenCheck, GraduationCap, Users } from 'lucide-react';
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
  const { theme, toggleTheme, currentUser, lang, setLang, t } = useSchool();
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
    // Allow modified clicks (new tab/window) to behave as native anchor links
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
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B1120]/85 backdrop-blur-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Brand mark + single-line wordmark */}
        <Link
          to={PUBLIC_PATHS.home}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onNavigatePage('home', 'hero');
          }}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
        >
          <SchoolEmblem size="sm" />
          <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap shrink-0">
            147 THFL
          </span>
        </Link>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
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
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#1E3A8A] dark:hover:text-white ${
                  isActive ? 'text-[#2563EB] dark:text-blue-400 font-semibold' : ''
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Language switcher + Theme toggle + Primary Action / User Profile */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Language"
            className="hidden sm:inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
          >
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold uppercase transition-colors whitespace-nowrap ${
                  lang === code
                    ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
            className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <PWAInstallButton />

          {currentUser ? (
            <Link
              to={portalHref}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpenPortal();
              }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs font-semibold transition-all shadow-2xs"
            >
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 ${
                currentUser.role === 'admin'
                  ? 'bg-amber-600'
                  : currentUser.role === 'teacher'
                  ? 'bg-blue-600'
                  : currentUser.role === 'student'
                  ? 'bg-emerald-600'
                  : 'bg-indigo-600'
              }`}>
                {currentUser.role === 'admin' && <ShieldCheck className="w-4 h-4" />}
                {currentUser.role === 'teacher' && <BookOpenCheck className="w-4 h-4" />}
                {currentUser.role === 'student' && <GraduationCap className="w-4 h-4" />}
                {currentUser.role === 'parent' && <Users className="w-4 h-4" />}
              </div>
              <div className="text-left hidden sm:block max-w-[140px]">
                <div className="font-bold truncate">{currentUser.fullName}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal truncate">
                  {currentUser.role === 'admin'
                    ? t('roleAdmin')
                    : currentUser.role === 'teacher'
                    ? tr(lang, 'Müəllim', 'Учитель', 'Teacher')
                    : currentUser.role === 'student'
                    ? tr(lang, 'Şagird', 'Ученик', 'Student')
                    : t('roleParent')}
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 ml-0.5 shrink-0" />
            </Link>
          ) : (
            <Link
              to={portalHref}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpenPortal();
              }}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A8A] hover:bg-[#172E6E] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              <span>{t('portalLogin')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle menu"
            className="md:hidden w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] px-4 py-4 space-y-2">
          <div className="flex items-center gap-1.5 pb-2">
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`flex-1 py-2 rounded-lg text-xs font-bold uppercase border transition-colors ${
                  lang === code
                    ? 'bg-[#1E3A8A] dark:bg-[#2563EB] border-transparent text-white'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          {currentUser && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center gap-3 mb-2">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-white shrink-0 ${
                currentUser.role === 'admin'
                  ? 'bg-amber-600'
                  : currentUser.role === 'teacher'
                  ? 'bg-blue-600'
                  : currentUser.role === 'student'
                  ? 'bg-emerald-600'
                  : 'bg-indigo-600'
              }`}>
                {currentUser.role === 'admin' && <ShieldCheck className="w-5 h-5" />}
                {currentUser.role === 'teacher' && <BookOpenCheck className="w-5 h-5" />}
                {currentUser.role === 'student' && <GraduationCap className="w-5 h-5" />}
                {currentUser.role === 'parent' && <Users className="w-5 h-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{currentUser.fullName}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {currentUser.role === 'admin'
                    ? t('roleAdmin')
                    : currentUser.role === 'teacher'
                    ? tr(lang, 'Müəllim', 'Учитель', 'Teacher')
                    : currentUser.role === 'student'
                    ? tr(lang, 'Şagird', 'Ученик', 'Student')
                    : t('roleParent')}
                </div>
              </div>
            </div>
          )}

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
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400 font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            to={portalHref}
            onClick={(e) => {
              setMobileOpen(false);
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onOpenPortal();
            }}
            className="w-full mt-2 px-4 py-3 rounded-lg bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold text-center flex items-center justify-center gap-2"
          >
            <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </header>
  );
};
