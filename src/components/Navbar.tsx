import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  GraduationCap,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { tr } from '../i18n/localize';
import { cn } from '../lib/utils';
import { buttonVariants } from './ui/button';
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

const isPlainClick = (e: React.MouseEvent) =>
  !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);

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
    if (!isPlainClick(e)) return;
    e.preventDefault();
    onNavigatePage(item.page, item.sectionId);
  };

  const portalHref = currentUser ? getCabinetUrl(currentUser.role) : PUBLIC_PATHS.login;
  const langs: AppLanguage[] = ['az', 'ru', 'en'];

  const isItemActive = (item: (typeof navItems)[number]) =>
    item.page === 'timetable'
      ? activePage === 'timetable'
      : activePage === 'home' && (activeSectionId || 'hero') === item.sectionId;

  const roleIcon = (className: string) => {
    if (!currentUser) return null;
    switch (currentUser.role) {
      case 'admin':
        return <ShieldCheck className={className} />;
      case 'teacher':
        return <BookOpenCheck className={className} />;
      case 'student':
        return <GraduationCap className={className} />;
      default:
        return <Users className={className} />;
    }
  };

  const onPortalClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setMobileOpen(false);
    if (!isPlainClick(e)) return;
    e.preventDefault();
    onOpenPortal();
  };

  const langSwitch = (extra?: string) => (
    <div
      role="group"
      aria-label="Language"
      className={cn('inline-flex items-center divide-x divide-border text-xs font-semibold', extra)}
    >
      {langs.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          className={cn(
            'px-2.5 uppercase tracking-wide transition-colors',
            lang === code ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {code}
        </button>
      ))}
    </div>
  );

  return (
    <header className="no-print sticky top-0 z-40 w-full bg-card">
      <div className="flag-rule" aria-hidden="true" />

      <div className="hidden border-b border-border bg-muted/60 md:block">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4 text-[0.8125rem] text-muted-foreground sm:px-6 lg:px-8">
          <span className="truncate font-medium">{t('ministryName')}</span>
          {langSwitch()}
        </div>
      </div>

      <div className="border-b border-border">
        <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to={PUBLIC_PATHS.home}
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              onNavigatePage('home', 'hero');
            }}
            className="flex shrink-0 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SchoolEmblem size="md" />
            <div className="leading-tight">
              <div className="whitespace-nowrap font-display text-lg font-bold text-foreground">
                {t('brandShort')}
              </div>
              <div className="hidden whitespace-nowrap text-[0.8125rem] text-muted-foreground xl:block">
                {tr(
                  lang,
                  'Texniki-Humanitar Fənlər Liseyi',
                  'Технико-гуманитарный лицей',
                  'Technical-Humanitarian Lyceum'
                )}
              </div>
            </div>
          </Link>

          <nav className="hidden h-full items-stretch gap-1 lg:flex" aria-label="Primary">
            {navItems.map((item) => {
              const active = isItemActive(item);
              return (
                <Link
                  key={item.label}
                  to={getPublicPath(item.page, item.sectionId)}
                  onClick={(e) => handleLinkClick(e, item)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex shrink-0 items-center whitespace-nowrap px-3.5 text-[0.9375rem] font-semibold transition-colors',
                    active
                      ? 'text-primary after:absolute after:inset-x-3.5 after:bottom-0 after:h-0.5 after:bg-primary'
                      : 'text-foreground/75 hover:text-foreground'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
              className={buttonVariants({ variant: 'outline', size: 'icon' })}
            >
              {theme === 'light' ? <Moon /> : <Sun />}
            </button>

            <PWAInstallButton />

            {currentUser ? (
              <Link
                to={portalHref}
                onClick={onPortalClick}
                className={cn(buttonVariants({ variant: 'default' }), 'gap-2')}
              >
                {roleIcon('h-4 w-4')}
                <span className="hidden max-w-[130px] truncate sm:inline">
                  {currentUser.fullName}
                </span>
                <ArrowRight />
              </Link>
            ) : (
              <Link
                to={portalHref}
                onClick={onPortalClick}
                className={cn(buttonVariants({ variant: 'default' }), 'hidden sm:inline-flex')}
              >
                <span>{t('portalLogin')}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((p) => !p)}
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
              className={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'lg:hidden')}
            >
              {mobileOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="space-y-4 border-b border-border bg-card px-4 pb-6 pt-4 lg:hidden">
          {currentUser && (
            <div className="flex items-center gap-3 rounded-md border border-border bg-muted/60 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                {roleIcon('h-4 w-4')}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{currentUser.fullName}</div>
                <div className="truncate text-xs text-muted-foreground">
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

          <div className="flex flex-col divide-y divide-border border-y border-border">
            {navItems.map((item) => {
              const active = isItemActive(item);
              return (
                <Link
                  key={item.label}
                  to={getPublicPath(item.page, item.sectionId)}
                  onClick={(e) => handleLinkClick(e, item)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'block w-full px-1 py-3 text-left text-base font-semibold transition-colors',
                    active ? 'text-primary' : 'text-foreground/80 hover:text-foreground'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          {langSwitch('-ml-2.5 md:hidden')}

          <Link
            to={portalHref}
            onClick={onPortalClick}
            className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'w-full')}
          >
            <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
            <ArrowRight />
          </Link>
        </div>
      )}
    </header>
  );
};
