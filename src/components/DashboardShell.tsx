import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpenCheck,
  BrainCircuit,
  CheckCheck,
  GraduationCap,
  Home,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { localizeSubject, tr } from '../i18n/localize';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { cn } from '../lib/utils';
import { buttonVariants } from './ui/button';

const MindAiAssistant = lazyWithRetry(() =>
  import('./MindAiAssistant').then((m) => ({ default: m.MindAiAssistant }))
);

export interface SidebarItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group?: string;
  badge?: number;
}

interface DashboardShellProps {
  navItems: SidebarItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onBackHome: () => void;
  onOpenMessagesTab?: () => void;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  navItems,
  activeTab,
  onSelectTab,
  onBackHome,
  onOpenMessagesTab,
  children,
}) => {
  const {
    state,
    currentUser,
    theme,
    toggleTheme,
    lang,
    setLang,
    t,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
    unreadChatCount,
    isAssessmentLockActive,
    showToast,
  } = useSchool();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mindAiOpen, setMindAiOpen] = useState(false);

  useEffect(() => {
    if (isAssessmentLockActive && mindAiOpen) {
      setMindAiOpen(false);
    }
  }, [isAssessmentLockActive, mindAiOpen]);

  const langs: AppLanguage[] = ['az', 'ru', 'en'];

  const userRoleDescriptor = useMemo(() => {
    if (!currentUser) return '';
    if (currentUser.role === 'admin') return t('roleAdmin');
    if (currentUser.role === 'teacher') {
      const hrClass = currentUser.homeroomClassId
        ? state.classes.find((c) => c.id === currentUser.homeroomClassId)?.name
        : null;
      const subjLabel = localizeSubject(currentUser.subject, lang);
      return hrClass
        ? `${subjLabel} ${t('roleTeacherSuffix')} · ${hrClass} ${t('roleHomeroomSuffix')}`
        : `${subjLabel} ${t('roleTeacherSuffix')}`;
    }
    if (currentUser.role === 'student') {
      const clsName =
        state.classes.find((c) => c.id === currentUser.classId)?.name || '';
      return `${clsName} ${t('roleStudentSuffix')}`;
    }
    return t('roleParent');
  }, [currentUser, state.classes, lang, t]);

  const cabinetMeta = useMemo(() => {
    if (!currentUser || currentUser.role === 'admin') {
      return {
        title: currentUser ? t('cabinetAdmin') : t('brandShort'),
        Icon: ShieldCheck,
      };
    }
    if (currentUser.role === 'teacher') {
      return {
        title: t('cabinetTeacher'),
        Icon: BookOpenCheck,
      };
    }
    if (currentUser.role === 'student') {
      return {
        title: t('cabinetStudent'),
        Icon: GraduationCap,
      };
    }
    return {
      title: t('cabinetParent'),
      Icon: Users,
    };
  }, [currentUser, t]);

  const CabinetIcon = cabinetMeta.Icon;

  const userNotifications = useMemo(() => {
    if (!currentUser) return [];
    return state.notifications.filter(
      (n) =>
        n.targetRole === 'all' ||
        (n.targetUserId ? n.targetUserId === currentUser.id : n.targetRole === currentUser.role)
    );
  }, [state.notifications, currentUser]);

  const unreadCount = userNotifications.filter((n) => !n.read).length;

  const groupedItems = useMemo(() => {
    const groups: { name: string; items: SidebarItem[] }[] = [];
    navItems.forEach((item) => {
      const groupName = item.group || tr(lang, 'Bölmələr', 'Разделы', 'Sections');
      const existing = groups.find((g) => g.name === groupName);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.push({ name: groupName, items: [item] });
      }
    });
    return groups;
  }, [navItems, lang]);

  const iconBtn = cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'relative');

  const renderNavButton = (item: SidebarItem, onPick: () => void) => {
    const Icon = item.icon;
    const active = activeTab === item.id;
    const badgeCount =
      item.badge !== undefined ? item.badge : item.id === 'chat' ? unreadChatCount : 0;
    return (
      <button
        key={item.id}
        type="button"
        onClick={onPick}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex w-full items-center justify-between gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors',
          active
            ? 'bg-accent font-medium text-accent-foreground'
            : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} />
          <span className="truncate">{item.label}</span>
        </span>
        {badgeCount > 0 && (
          <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-medium text-primary-foreground">
            {badgeCount}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="no-print sticky top-0 z-40 w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="flex h-16 w-full items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('openMenuLabel')}
              className={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'shrink-0 lg:hidden')}
            >
              <Menu />
            </button>

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-accent text-primary">
              <CabinetIcon className="h-4 w-4" />
            </div>

            <div className="min-w-0 leading-tight">
              <div className="truncate font-display text-sm font-semibold text-foreground sm:text-base">
                {currentUser?.fullName || cabinetMeta.title}
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {cabinetMeta.title} · {userRoleDescriptor}
              </div>
            </div>
          </div>

          <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                if (isAssessmentLockActive) {
                  showToast(t('mindAiLockedTitle'), 'warning');
                  return;
                }
                setMindAiOpen(true);
              }}
              title={isAssessmentLockActive ? t('mindAiLockedTitle') : t('mindAiSubtitle')}
              className={cn(
                buttonVariants({ variant: 'outline', size: 'default' }),
                isAssessmentLockActive &&
                  'cursor-not-allowed border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-50 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300'
              )}
            >
              {isAssessmentLockActive ? <Lock /> : <BrainCircuit className="text-primary" />}
              <span className="hidden sm:inline">
                {isAssessmentLockActive ? t('mindAiLockedShort') : t('mindAiBtn')}
              </span>
            </button>

            <div
              role="group"
              aria-label="Language"
              className="hidden items-center gap-0.5 px-1 xl:inline-flex"
            >
              {langs.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={cn(
                    'rounded px-2 py-1 text-xs font-medium uppercase transition-colors',
                    lang === code
                      ? 'bg-secondary text-foreground ring-1 ring-border'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {code}
                </button>
              ))}
            </div>

            {onOpenMessagesTab && (
              <button
                type="button"
                onClick={onOpenMessagesTab}
                title={t('chatTitle')}
                aria-label={t('chatTitle')}
                className={iconBtn}
              >
                <MessageSquare />
                {unreadChatCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-xs font-medium text-primary-foreground">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label={t('notificationsTitle')}
                aria-expanded={notifOpen}
                className={iconBtn}
              >
                <Bell />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-xs font-medium text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 z-50 mt-2.5 w-80 overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg sm:w-96">
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <span className="font-display text-sm font-semibold">
                      {t('notificationsTitle')} ({unreadCount} {t('unreadWord')})
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      {t('markAllRead')}
                    </button>
                  </div>
                  <div className="max-h-80 divide-y divide-border overflow-y-auto">
                    {userNotifications.length === 0 ? (
                      <div className="p-8 text-center text-sm text-muted-foreground">
                        {t('noNotifications')}
                      </div>
                    ) : (
                      userNotifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className={cn(
                            'w-full px-4 py-3 text-left transition-colors hover:bg-accent/60',
                            !n.read && 'bg-accent/50'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-foreground">{n.title}</span>
                            <span className="shrink-0 text-xs text-muted-foreground">{n.date}</span>
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className={iconBtn}
            >
              {theme === 'light' ? <Moon /> : <Sun />}
            </button>

            <button
              type="button"
              onClick={onBackHome}
              title={t('navHome')}
              aria-label={t('navHome')}
              className={cn(iconBtn, 'hidden sm:inline-flex')}
            >
              <Home />
            </button>

            <button
              type="button"
              onClick={logout}
              className={cn(buttonVariants({ variant: 'destructive' }), 'hidden sm:inline-flex')}
            >
              <LogOut />
              <span>{t('logout')}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 w-full flex-1">
        <aside className="no-print custom-scrollbar sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 flex-col overflow-y-auto border-r border-border bg-card lg:flex xl:w-72">
          <nav className="flex-1 space-y-6 p-4" aria-label="Cabinet">
            {groupedItems.map((group) => (
              <div key={group.name}>
                <div className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {group.name}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => renderNavButton(item, () => onSelectTab(item.id)))}
                </div>
              </div>
            ))}
          </nav>

          <div className="shrink-0 space-y-0.5 border-t border-border p-3">
            <button
              type="button"
              onClick={onBackHome}
              className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              <Home className="h-4 w-4 shrink-0" />
              <span>{t('navHome')}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>{t('logout')}</span>
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="mx-auto max-w-[1360px] space-y-6"
          >
            {children}
          </motion.div>
        </main>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex bg-slate-950/50 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-80 max-w-[88vw] flex-col overflow-hidden border-r border-border bg-card shadow-2xl"
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-5 py-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-accent text-primary">
                    <CabinetIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-display text-sm font-semibold">
                      {cabinetMeta.title}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {currentUser?.fullName}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className={buttonVariants({ variant: 'ghost', size: 'icon' })}
                >
                  <X />
                </button>
              </div>

              <div className="custom-scrollbar flex-1 space-y-6 overflow-y-auto p-4">
                {groupedItems.map((group) => (
                  <div key={group.name}>
                    <div className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      {group.name}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) =>
                        renderNavButton(item, () => {
                          onSelectTab(item.id);
                          setMobileMenuOpen(false);
                        })
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="shrink-0 space-y-2.5 border-t border-border p-4">
                <div className="flex items-center gap-1.5">
                  {langs.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      aria-pressed={lang === code}
                      className={cn(
                        buttonVariants({
                          variant: lang === code ? 'default' : 'outline',
                          size: 'sm',
                        }),
                        'flex-1 uppercase'
                      )}
                    >
                      {code.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onBackHome}
                    className={buttonVariants({ variant: 'outline' })}
                  >
                    <Home />
                    <span>{t('navHome')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className={buttonVariants({ variant: 'destructive' })}
                  >
                    <LogOut />
                    <span>{t('logout')}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Role-Aware Mind AI Drawer (Lazy-loaded on demand) */}
      {mindAiOpen && !isAssessmentLockActive && (
        <Suspense fallback={null}>
          <MindAiAssistant
            open={mindAiOpen && !isAssessmentLockActive}
            onClose={() => setMindAiOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
