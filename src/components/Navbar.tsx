import React, { useEffect, useState } from 'react';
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
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  const solid = scrolled || mobileOpen || activePage !== 'home';

  return (
    <header
      className={cn(
        'no-print sticky top-0 z-40 w-full text-hero-foreground transition-colors duration-200',
        solid ? 'bg-hero shadow-[0_1px_0_0_rgb(255_255_255/0.12)]' : 'bg-transparent'
      )}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to={PUBLIC_PATHS.home}
          onClick={(e) => {
            if (!isPlainClick(e)) return;
            e.preventDefault();
            onNavigatePage('home', 'hero');
          }}
          className="flex shrink-0 items-center gap-3 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
        >
          <SchoolEmblem size="md" />
          <div className="leading-tight">
            <div className="whitespace-nowrap font-display text-xl font-bold tracking-tight">
              {t('brandShort')}
            </div>
            <div className="hidden whitespace-nowrap text-xs text-hero-foreground/75 xl:block">
              {tr(
                lang,
                'Texniki-Humanitar Fənlər Liseyi',
                'Технико-гуманитарный лицей',
                'Technical-Humanitarian Lyceum'
              )}
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {navItems.map((item) => {
            const active = isItemActive(item);
            return (
              <Link
                key={item.label}
                to={getPublicPath(item.page, item.sectionId)}
                onClick={(e) => handleLinkClick(e, item)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[0.9375rem] font-medium transition-colors',
                  active
                    ? 'bg-hero-foreground/15 text-hero-foreground'
                    : 'text-hero-foreground/85 hover:bg-hero-foreground/10 hover:text-hero-foreground'
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div
            role="group"
            aria-label="Language"
            className="hidden items-center rounded-full border border-hero-foreground/25 p-0.5 sm:inline-flex"
          >
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={cn(
                  'rounded-full px-2.5 py-1 text-xs font-semibold uppercase transition-colors',
                  lang === code
                    ? 'bg-lime text-lime-foreground'
                    : 'text-hero-foreground/80 hover:text-hero-foreground'
                )}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
            className={cn(buttonVariants({ variant: 'onHero', size: 'icon' }))}
          >
            {theme === 'light' ? <Moon /> : <Sun />}
          </button>

          <PWAInstallButton />

          {currentUser ? (
            <Link
              to={portalHref}
              onClick={onPortalClick}
              className={cn(buttonVariants({ variant: 'lime' }), 'gap-2')}
            >
              {roleIcon('h-4 w-4')}
              <span className="hidden max-w-[130px] truncate sm:inline">{currentUser.fullName}</span>
              <ArrowRight />
            </Link>
          ) : (
            <Link
              to={portalHref}
              onClick={onPortalClick}
              className={cn(buttonVariants({ variant: 'lime' }), 'hidden sm:inline-flex')}
            >
              <span>{t('portalLogin')}</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            className={cn(buttonVariants({ variant: 'onHero', size: 'icon' }), 'lg:hidden')}
          >
            {mobileOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="space-y-4 border-t border-hero-foreground/15 bg-hero px-4 pb-6 pt-4 lg:hidden">
          {currentUser && (
            <div className="flex items-center gap-3 rounded-2xl border border-hero-foreground/20 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lime text-lime-foreground">
                {roleIcon('h-4 w-4')}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{currentUser.fullName}</div>
                <div className="truncate text-xs text-hero-foreground/75">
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

          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = isItemActive(item);
              return (
                <Link
                  key={item.label}
                  to={getPublicPath(item.page, item.sectionId)}
                  onClick={(e) => handleLinkClick(e, item)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'block w-full rounded-full px-4 py-3 text-left text-base font-medium transition-colors',
                    active
                      ? 'bg-hero-foreground/15'
                      : 'text-hero-foreground/90 hover:bg-hero-foreground/10'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center rounded-full border border-hero-foreground/25 p-0.5 sm:hidden"
          >
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-semibold uppercase',
                  lang === code ? 'bg-lime text-lime-foreground' : 'text-hero-foreground/80'
                )}
              >
                {code}
              </button>
            ))}
          </div>

          <Link
            to={portalHref}
            onClick={onPortalClick}
            className={cn(buttonVariants({ variant: 'lime', size: 'lg' }), 'w-full')}
          >
            <span>{currentUser ? t('portalGo') : t('portalLogin')}</span>
            <ArrowRight />
          </Link>
        </div>
      )}
    </header>
  );
};
