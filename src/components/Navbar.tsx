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

  const portalHref = currentUser
    ? getCabinetUrl(currentUser.role)
    : PUBLIC_PATHS.login;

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

  return (
    <header className="no-print sticky top-0 z-40 w-full">
      {/* Institutional utility strip */}
      <div className="border-b border-border bg-secondary">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <span className="truncate font-medium text-foreground/80">{t('ministryName')}</span>

          <div className="flex shrink-0 items-center gap-5">
            <a
              href="tel:+994124901470"
              className="hidden items-center gap-1.5 transition-colors hover:text-foreground md:inline-flex"
            >
              <Phone className="h-3 w-3" />
              <span className="font-mono">+994 12 490 14 70</span>
            </a>
            <a
              href="mailto:info@147thfl.edu.az"
              className="hidden items-center gap-1.5 transition-colors hover:text-foreground lg:inline-flex"
            >
              <Mail className="h-3 w-3" />
              <span>info@147thfl.edu.az</span>
            </a>

            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center gap-0.5"
            >
              {langs.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={cn(
                    'rounded px-2 py-0.5 text-xs font-medium uppercase tracking-wide transition-colors',
                    lang === code
                      ? 'bg-card text-foreground ring-1 ring-border'
                      : 'hover:text-foreground'
                  )}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main navigation */}
      <div className="w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to={PUBLIC_PATHS.home}
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              onNavigatePage('home', 'hero');
            }}
            className="flex shrink-0 items-center gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SchoolEmblem size="md" />
            <div className="leading-tight">
              <div className="font-display text-base font-semibold tracking-tight text-foreground whitespace-nowrap">
                {t('brandShort')}
              </div>
              <div className="hidden whitespace-nowrap text-xs text-muted-foreground sm:block">
                {tr(
                  lang,
                  'Texniki-Humanitar Fənlər Liseyi',
                  'Технико-гуманитарный лицей',
                  'Technical-Humanitarian Lyceum'
                )}
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {navItems.map((item) => {
              const active = isItemActive(item);
              return (
                <Link
                  key={item.label}
                  to={getPublicPath(item.page, item.sectionId)}
                  onClick={(e) => handleLinkClick(e, item)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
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
              className={cn(buttonVariants({ variant: 'outline', size: 'icon' }))}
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
                <ArrowRight />
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((p) => !p)}
              aria-label="Toggle menu"
              aria-expanded={mobileOpen}
              className={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'md:hidden')}
            >
              {mobileOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="space-y-3 border-b border-border bg-card px-4 py-4 shadow-lg md:hidden">
          {currentUser && (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/60 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                {roleIcon('h-4 w-4')}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">
                  {currentUser.fullName}
                </div>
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

          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
            {navItems.map((item) => {
              const active = isItemActive(item);
              return (
                <Link
                  key={item.label}
                  to={getPublicPath(item.page, item.sectionId)}
                  onClick={(e) => handleLinkClick(e, item)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'block w-full px-4 py-3 text-left text-sm font-medium transition-colors',
                    active
                      ? 'bg-accent text-accent-foreground'
                      : 'text-foreground hover:bg-accent/60'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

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
