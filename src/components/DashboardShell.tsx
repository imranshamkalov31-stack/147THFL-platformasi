import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpenCheck,
  BrainCircuit,
  CheckCheck,
  ChevronDown,
  GraduationCap,
  Home,
  LayoutGrid,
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

  const [allMenuOpen, setAllMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mindAiOpen, setMindAiOpen] = useState(false);
  const tabScrollRef = useRef<HTMLDivElement>(null);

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
    <div className="min-h-screen bg-[#F5F6F8] dark:bg-[#0B111E] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* FULL-WIDTH OFFICIAL CORPORATE TOP NAVIGATION HEADER */}
      <header className="no-print sticky top-0 z-40 w-full">
        {/* Top Navy Identity Bar */}
        <div className="bg-[#0B1F3A] text-white border-b-2 border-[#B48A2D]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t('openMenuLabel')}
                className="lg:hidden w-9 h-9 rounded-md border border-white/20 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="w-9 h-9 rounded-md bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                <CabinetIcon className="w-4.5 h-4.5 text-[#E3C26E]" />
              </div>

              <div className="min-w-0 leading-tight">
                <div className="font-display font-semibold text-sm sm:text-base text-white truncate">
                  {currentUser?.fullName || cabinetMeta.title}
                </div>
                <div className="text-[11px] text-slate-300 truncate">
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  isAssessmentLockActive
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40 cursor-not-allowed'
                    : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
                }`}
              >
                {isAssessmentLockActive ? (
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <BrainCircuit className="w-3.5 h-3.5 shrink-0 text-[#E3C26E]" />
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
                    className={`px-2 py-0.5 text-[11px] font-semibold uppercase transition-colors ${
                      lang === code ? 'text-[#E3C26E]' : 'text-slate-300 hover:text-white'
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
                  className="w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors relative"
                >
                  <MessageSquare className="w-4 h-4" />
                  {unreadChatCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadChatCount}
                    </span>
                  )}
                </button>
              )}

              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((p) => !p);
                    setAllMenuOpen(false);
                  }}
                  aria-label={t('notificationsTitle')}
                  className="w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors relative"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#B48A2D] text-white text-[10px] font-bold flex items-center justify-center">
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
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] dark:text-blue-400 hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        {t('markAllRead')}
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {userNotifications.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-500">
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
                              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                {n.title}
                              </span>
                              <span className="text-[10px] text-slate-400 shrink-0">
                                {n.date}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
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
                className="w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>

              {/* Home */}
              <button
                type="button"
                onClick={onBackHome}
                title={t('navHome')}
                aria-label={t('navHome')}
                className="hidden sm:flex w-8 h-8 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 items-center justify-center text-white transition-colors"
              >
                <Home className="w-4 h-4" />
              </button>

              {/* Logout */}
              <button
                type="button"
                onClick={logout}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600/20 hover:bg-rose-600/35 border border-rose-400/30 text-xs font-semibold text-rose-100 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('logout')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Lower Crisp White Corporate Horizontal Tab Bar */}
        <div className="hidden lg:block corp-header-bar w-full">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div
              ref={tabScrollRef}
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {navItems.map((item) => {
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
                      setAllMenuOpen(false);
                    }}
                    className={`relative inline-flex items-center gap-2 px-3.5 py-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'text-[#0B1F3A] dark:text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1F3A] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {badgeCount > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0B1F3A] dark:bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {badgeCount}
                      </span>
                    )}
                    {active && (
                      <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#0B1F3A] dark:bg-[#D4AE53]" />
                    )}
                  </button>
                );
              })}
            </div>

            {navItems.length > 6 && (
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAllMenuOpen((p) => !p);
                    setNotifOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors ${
                    allMenuOpen
                      ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>{tr(lang, 'Hamısı', 'Все', 'All')}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${allMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                  {allMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={{ duration: 0.14 }}
                      className="absolute right-0 mt-2 w-[540px] max-w-[90vw] rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-5 z-50 max-h-[75vh] overflow-y-auto custom-scrollbar"
                    >
                      <div className="space-y-4">
                        {groupedItems.map((group) => (
                          <div key={group.name}>
                            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2 px-1">
                              {group.name}
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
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
                                      setAllMenuOpen(false);
                                    }}
                                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs font-semibold text-left transition-colors ${
                                      active
                                        ? 'bg-[#0B1F3A] text-white'
                                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    <span className="flex items-center gap-2 min-w-0">
                                      <Icon className="w-3.5 h-3.5 shrink-0" />
                                      <span className="truncate">{item.label}</span>
                                    </span>
                                    {badgeCount > 0 && (
                                      <span
                                        className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center ${
                                          active
                                            ? 'bg-white text-[#0B1F3A]'
                                            : 'bg-[#0B1F3A] text-white'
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
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Navigation Modal */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/60 p-3 sm:p-5 flex flex-col lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg mx-auto max-h-[88vh] rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 px-5 py-4 bg-[#0B1F3A] text-white border-b-2 border-[#B48A2D] shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded bg-white/10 flex items-center justify-center shrink-0">
                    <CabinetIcon className="w-4 h-4 text-[#E3C26E]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-semibold text-sm truncate">
                      {cabinetMeta.title}
                    </div>
                    <div className="text-[11px] text-slate-300 truncate">
                      {currentUser?.fullName}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded bg-white/10 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                {groupedItems.map((group) => (
                  <div key={group.name}>
                    <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                      {group.name}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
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
                            className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-sm font-semibold text-left ${
                              active
                                ? 'bg-[#0B1F3A] text-white'
                                : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Icon className="w-4 h-4 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            {badgeCount > 0 && (
                              <span
                                className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                  active ? 'bg-white text-[#0B1F3A]' : 'bg-[#0B1F3A] text-white'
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
                          ? 'bg-[#0B1F3A] text-white'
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

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="space-y-6"
        >
          {children}
        </motion.div>
      </main>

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
