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

  return (
    <div className="min-h-screen bg-[#F4F5F6] dark:bg-[#0A171C] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* FULL-WIDTH OFFICIAL CORPORATE TOP BAR */}
      <header className="no-print sticky top-0 z-40 w-full bg-[#10323C] text-white border-b-2 border-[#B08D57]">
        <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('openMenuLabel')}
              className="lg:hidden w-9 h-9 rounded-md border border-white/20 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white shrink-0"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>

            <div className="w-9 h-9 rounded-md bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <CabinetIcon className="w-5 h-5 text-[#E0C289]" />
            </div>

            <div className="min-w-0 leading-tight">
              <div className="font-display font-semibold text-sm sm:text-base text-white truncate">
                {currentUser?.fullName || cabinetMeta.title}
              </div>
              <div className="text-xs text-slate-300 truncate">
                {cabinetMeta.title} · {userRoleDescriptor}
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
            {/* Mind AI */}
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
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                isAssessmentLockActive
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40 cursor-not-allowed'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
              }`}
            >
              {isAssessmentLockActive ? (
                <Lock className="w-4 h-4 shrink-0" />
              ) : (
                <BrainCircuit className="w-4 h-4 shrink-0 text-[#E0C289]" />
              )}
              <span className="hidden sm:inline">
                {isAssessmentLockActive ? t('mindAiLockedShort') : t('mindAiBtn')}
              </span>
            </button>

            {/* Language Switcher */}
            <div
              role="group"
              aria-label="Language"
              className="hidden xl:inline-flex items-center divide-x divide-white/20 px-1"
            >
              {langs.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-0.5 text-xs font-semibold uppercase transition-colors ${
                    lang === code ? 'text-[#E0C289]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {/* Messages */}
            {onOpenMessagesTab && (
              <button
                type="button"
                onClick={onOpenMessagesTab}
                title={t('chatTitle')}
                aria-label={t('chatTitle')}
                className="w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors relative"
              >
                <MessageSquare className="w-4 h-4" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-white text-xs font-bold flex items-center justify-center">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            )}

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label={t('notificationsTitle')}
                className="w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B08D57] text-white text-xs font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2.5 w-80 sm:w-96 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-50 overflow-hidden text-slate-900 dark:text-slate-100">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="font-display font-semibold text-sm">
                      {t('notificationsTitle')} ({unreadCount} {t('unreadWord')})
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#10323C] dark:text-blue-400 hover:underline"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      {t('markAllRead')}
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {userNotifications.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">
                        {t('noNotifications')}
                      </div>
                    ) : (
                      userNotifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                            !n.read ? 'bg-blue-50/40 dark:bg-blue-950/25' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">
                              {n.title}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                              {n.date}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {/* Home */}
            <button
              type="button"
              onClick={onBackHome}
              title={t('navHome')}
              aria-label={t('navHome')}
              className="hidden sm:flex w-9 h-9 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 items-center justify-center text-white transition-colors"
            >
              <Home className="w-4 h-4" />
            </button>

            {/* Logout */}
            <button
              type="button"
              onClick={logout}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-rose-600/20 hover:bg-rose-600/35 border border-rose-400/30 text-xs sm:text-sm font-semibold text-rose-100 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>{t('logout')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* BODY: LEFT SIDEBAR NAVIGATION + RIGHT CONTENT WORKSPACE */}
      <div className="flex-1 flex w-full min-h-0">
        {/* Desktop Permanent Left Sidebar */}
        <aside className="no-print hidden lg:flex lg:flex-col w-64 xl:w-72 shrink-0 bg-white dark:bg-[#0F2229] border-r border-slate-200 dark:border-slate-800 sticky top-[66px] h-[calc(100vh-66px)] overflow-y-auto custom-scrollbar">
          <nav className="flex-1 p-4 space-y-5">
            {groupedItems.map((group) => (
              <div key={group.name}>
                <div className="px-3 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {group.name}
                </div>
                <div className="space-y-1">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    const badgeCount =
                      item.badge !== undefined
                        ? item.badge
                        : item.id === 'chat'
                        ? unreadChatCount
                        : 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectTab(item.id)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-md text-sm font-semibold text-left transition-colors ${
                          active
                            ? 'bg-[#10323C] text-white border-l-3 border-[#B08D57] dark:bg-blue-600 dark:border-[#E0C289]'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-[#10323C] dark:hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? 'text-[#E0C289] dark:text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {badgeCount > 0 && (
                          <span
                            className={`min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-white text-[#10323C]'
                                : 'bg-[#10323C] text-white dark:bg-blue-600'
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Compact Sidebar Footer Actions */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5 shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-md text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>{t('navHome')}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-md text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{t('logout')}</span>
            </button>
          </div>
        </aside>

        {/* Main Content Workspace */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="max-w-[1360px] mx-auto space-y-6"
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Left Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/60 flex lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-80 max-w-[88vw] h-full bg-white dark:bg-[#0F2229] border-r border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 px-5 py-4 bg-[#10323C] text-white border-b-2 border-[#B08D57] shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-md bg-white/10 flex items-center justify-center shrink-0">
                    <CabinetIcon className="w-4.5 h-4.5 text-[#E0C289]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-semibold text-sm truncate">
                      {cabinetMeta.title}
                    </div>
                    <div className="text-xs text-slate-300 truncate">
                      {currentUser?.fullName}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-md bg-white/10 text-white"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
                {groupedItems.map((group) => (
                  <div key={group.name}>
                    <div className="px-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      {group.name}
                    </div>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.id;
                        const badgeCount =
                          item.badge !== undefined
                            ? item.badge
                            : item.id === 'chat'
                            ? unreadChatCount
                            : 0;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onSelectTab(item.id);
                              setMobileMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-md text-sm font-semibold text-left ${
                              active
                                ? 'bg-[#10323C] text-white border-l-3 border-[#B08D57] dark:bg-blue-600'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="w-4.5 h-4.5 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {badgeCount > 0 && (
                              <span
                                className={`min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                                  active ? 'bg-white text-[#10323C]' : 'bg-[#10323C] text-white'
                                }`}
                              >
                                {badgeCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  {langs.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`flex-1 py-2 rounded-md text-xs font-semibold uppercase ${
                        lang === code
                          ? 'bg-[#10323C] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {code.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onBackHome}
                    className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-md bg-slate-100 dark:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Home className="w-4 h-4" />
                    <span>{t('navHome')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 text-sm font-semibold text-rose-600 dark:text-rose-300"
                  >
                    <LogOut className="w-4 h-4" />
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
