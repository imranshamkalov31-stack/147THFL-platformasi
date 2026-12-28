import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  Mail,
  Menu,
  Moon,
  Phone,
  ShieldCheck,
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
    <header className="no-print sticky top-0 z-40 w-full">
      {/* Official Institutional Top Utility Bar */}
      <div className="bg-[#0B1F3A] text-slate-200 border-b border-[#B48A2D]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4 text-[11px] sm:text-xs">
          <div className="flex items-center gap-4 min-w-0">
            <span className="font-medium text-slate-100 truncate">
              {t('ministryName')}
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <a
              href="tel:+994124901470"
              className="hidden md:inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
            >
              <Phone className="w-3 h-3 text-[#D4AE53]" />
              <span className="font-mono">+994 12 490 14 70</span>
            </a>
            <a
              href="mailto:info@147thfl.edu.az"
              className="hidden lg:inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
            >
              <Mail className="w-3 h-3 text-[#D4AE53]" />
              <span>info@147thfl.edu.az</span>
            </a>

            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center divide-x divide-white/20"
            >
              {langs.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                    lang === code
                      ? 'text-[#E3C26E]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Corporate Navigation Bar */}
      <div className="corp-header-bar w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          {/* Left: Official Emblem + Lyceum Name */}
          <Link
            to={PUBLIC_PATHS.home}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onNavigatePage('home', 'hero');
            }}
            className="flex items-center gap-3 text-left shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F3A]"
          >
            <SchoolEmblem size="md" />
            <div className="leading-tight">
              <div className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0B1F3A] dark:text-white whitespace-nowrap">
                {t('brandShort')}
              </div>
              <div className="hidden sm:block text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {tr(
                  lang,
                  'Texniki-Humanitar Fənlər Liseyi',
                  'Технико-гуманитарный лицей',
                  'Technical-Humanitarian Lyceum'
                )}
              </div>
            </div>
          </Link>

          {/* Center: Clean Horizontal Corporate Navigation */}
          <nav className="hidden md:flex items-center h-full gap-1 lg:gap-2">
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
                  className={`relative h-full inline-flex items-center px-3 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#0B1F3A] dark:text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1F3A] dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#0B1F3A] dark:bg-[#D4AE53]" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Controls & Portal Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
              className="w-9 h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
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
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#0B1F3A] hover:bg-[#142F54] dark:bg-white dark:hover:bg-slate-100 text-white dark:text-[#0B1F3A] text-xs font-semibold transition-colors"
              >
                <span className="w-5 h-5 rounded flex items-center justify-center bg-white/15 dark:bg-[#0B1F3A]/10 shrink-0">
                  {currentUser.role === 'admin' && <ShieldCheck className="w-3.5 h-3.5" />}
                  {currentUser.role === 'teacher' && <BookOpenCheck className="w-3.5 h-3.5" />}
                  {currentUser.role === 'student' && <GraduationCap className="w-3.5 h-3.5" />}
                  {currentUser.role === 'parent' && <Users className="w-3.5 h-3.5" />}
                </span>
                <span className="hidden sm:inline max-w-[130px] truncate">{currentUser.fullName}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>
            ) : (
              <Link
                to={portalHref}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onOpenPortal();
                }}
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0B1F3A] hover:bg-[#142F54] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t('portalLogin')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((p) => !p)}
              aria-label="Toggle menu"
              className="md:hidden w-9 h-9 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 shadow-lg px-4 py-4 space-y-2">
          {currentUser && (
            <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center gap-3 mb-2">
              <div className="w-8 h-8 rounded bg-[#0B1F3A] text-white flex items-center justify-center shrink-0">
                {currentUser.role === 'admin' && <ShieldCheck className="w-4 h-4" />}
                {currentUser.role === 'teacher' && <BookOpenCheck className="w-4 h-4" />}
                {currentUser.role === 'student' && <GraduationCap className="w-4 h-4" />}
                {currentUser.role === 'parent' && <Users className="w-4 h-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                  {currentUser.fullName}
                </div>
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

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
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
                  className={`block w-full text-left px-4 py-3 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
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
            className="w-full mt-2 px-4 py-3 rounded-md bg-[#0B1F3A] hover:bg-[#142F54] text-white text-sm font-semibold text-center flex items-center justify-center gap-2"
          >
            <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </header>
  );
};
