import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  Menu,
  Moon,
  Search,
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
  const [headerQuery, setHeaderQuery] = useState('');

  const navItems: { label: string; page: PublicPage; sectionId?: string }[] = [
    { label: t('navHome'), page: 'home', sectionId: 'hero' },
    { label: t('navNews'), page: 'home', sectionId: 'news' },
    { label: t('navTimetable'), page: 'timetable' },
    { label: t('navHonors'), page: 'home', sectionId: 'honors' },
    { label: t('navAbout'), page: 'home', sectionId: 'about' },
    { label: t('footerContact'), page: 'home', sectionId: 'contact' },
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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigatePage('home', 'news');
    const q = headerQuery.trim();
    if (q) {
      window.setTimeout(() => {
        const el = document.getElementById('news-search-input') as HTMLInputElement | null;
        if (el) {
          el.focus();
        }
      }, 150);
    }
  };

  const portalHref = currentUser
    ? getCabinetUrl(currentUser.role)
    : PUBLIC_PATHS.login;

  const langs: AppLanguage[] = ['az', 'ru', 'en'];

  return (
    <header className="no-print sticky top-0 z-40 w-full bg-[#102A5C] text-white shadow-md">
      {/* Upper Brand & Utility Tier (inspired by Reference 1) */}
      <div className="border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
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
            <div className="leading-none">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-2xl font-extrabold tracking-tight text-white">
                  147
                </span>
                <span className="font-display text-sm font-bold tracking-wider text-[#FACC15]">
                  THFL
                </span>
              </div>
              <div className="hidden sm:block text-[10px] font-medium uppercase tracking-[0.12em] text-blue-100/85 mt-1">
                {tr(
                  lang,
                  'Texniki-Humanitar Fənlər Liseyi',
                  'Лицей технических и гуманитарных наук',
                  'Technical & Humanitarian Lyceum'
                )}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-3 shrink-0">
            {/* Language Switcher */}
            <div
              role="group"
              aria-label="Language"
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide"
            >
              {langs.map((code, idx) => (
                <React.Fragment key={code}>
                  {idx > 0 && <span className="text-white/30">|</span>}
                  <button
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-1.5 py-0.5 rounded-xs transition-colors ${
                      lang === code
                        ? 'text-[#FACC15]'
                        : 'text-blue-100/80 hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {/* Subtle Search Box */}
            <form onSubmit={handleSearchSubmit} className="hidden md:flex relative">
              <input
                type="text"
                value={headerQuery}
                onChange={(e) => setHeaderQuery(e.target.value)}
                placeholder={tr(lang, 'Axtar...', 'Поиск...', 'Search...')}
                className="w-44 lg:w-52 pl-3 pr-8 py-1.5 rounded-xs bg-[#0A1E44] border border-white/20 text-xs text-white placeholder:text-blue-200/60 focus:outline-none focus:border-[#FACC15] transition-colors"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-200/80 hover:text-white"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </form>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
              className="p-2 rounded-xs text-blue-100 hover:text-white hover:bg-white/10 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((p) => !p)}
              aria-label="Toggle menu"
              className="md:hidden p-2 rounded-xs text-blue-100 hover:text-white hover:bg-white/10"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Lower Navigation Tier */}
      <div className="hidden md:block bg-[#0B214A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-between gap-4">
          <nav className="flex items-center gap-1 lg:gap-2 h-full">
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
                  className={`h-full inline-flex items-center px-3 text-xs lg:text-[13px] font-medium whitespace-nowrap border-b-2 transition-colors ${
                    isActive
                      ? 'text-white border-[#FACC15]'
                      : 'text-blue-100/90 border-transparent hover:text-white hover:border-white/40'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {currentUser ? (
            <Link
              to={portalHref}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpenPortal();
              }}
              className="h-full inline-flex items-center gap-2 px-4 bg-[#2E7D5B] hover:bg-[#25684B] text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              {currentUser.role === 'admin' && <ShieldCheck className="w-3.5 h-3.5" />}
              {currentUser.role === 'teacher' && <BookOpenCheck className="w-3.5 h-3.5" />}
              {currentUser.role === 'student' && <GraduationCap className="w-3.5 h-3.5" />}
              {currentUser.role === 'parent' && <Users className="w-3.5 h-3.5" />}
              <span className="max-w-[140px] truncate">{currentUser.fullName}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <Link
              to={portalHref}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpenPortal();
              }}
              className="h-full inline-flex items-center gap-1.5 px-5 bg-[#3B8263] hover:bg-[#2F6B51] text-white text-xs font-semibold tracking-wide whitespace-nowrap transition-colors"
            >
              <span>{t('portalLogin')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden bg-[#0B214A] border-t border-white/10 px-4 py-3 space-y-2">
          <div className="flex items-center gap-1.5 pb-2">
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`flex-1 py-1.5 rounded-xs text-xs font-semibold uppercase border transition-colors ${
                  lang === code
                    ? 'bg-[#FACC15] border-[#FACC15] text-[#0F172A]'
                    : 'border-white/20 text-blue-100'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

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
                className={`block w-full text-left px-3 py-2 rounded-xs text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white/15 text-[#FACC15]'
                    : 'text-blue-100 hover:bg-white/10 hover:text-white'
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
            className="w-full mt-2 px-4 py-2.5 rounded-xs bg-[#3B8263] hover:bg-[#2F6B51] text-white text-sm font-semibold text-center flex items-center justify-center gap-2"
          >
            <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </header>
  );
};
