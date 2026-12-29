import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpenCheck,
  BrainCircuit,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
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
import { localizeSubject } from '../i18n/localize';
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
  const [collapsed, setCollapsed] = useState(false);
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
      return { title: t('cabinetTeacher'), Icon: BookOpenCheck };
    }
    if (currentUser.role === 'student') {
      return { title: t('cabinetStudent'), Icon: GraduationCap };
    }
    return { title: t('cabinetParent'), Icon: Users };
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

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white flex flex-col">
      {/* Official Flowbite Full-Width Top Navbar */}
      <header className="no-print sticky top-0 z-40 w-full h-16 bg-white border-b border-gray-200 dark:bg-gray-800 dark:border-gray-700 px-3 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Drawer Trigger + Brand + User */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label={t('openMenuLabel')}
            className="lg:hidden inline-flex items-center p-2 text-sm text-gray-500 rounded-lg hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-200 dark:text-gray-400 dark:hover:bg-gray-700 dark:focus:ring-gray-600"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="hidden lg:flex items-center gap-2.5 pr-4 border-r border-gray-200 dark:border-gray-700 shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-700 dark:bg-blue-600 text-white flex items-center justify-center shrink-0">
              <CabinetIcon className="w-4 h-4" />
            </div>
            <span className="text-base font-bold text-gray-900 dark:text-white whitespace-nowrap">
              {t('brandShort')}
            </span>
          </button>

          <div className="min-w-0 leading-tight">
            <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">
              {currentUser?.fullName || cabinetMeta.title}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
              {cabinetMeta.title} · {userRoleDescriptor}
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
          {/* Mind AI Launcher */}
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
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              isAssessmentLockActive
                ? 'bg-yellow-100 text-yellow-800 border border-yellow-300 dark:bg-yellow-900/40 dark:text-yellow-300 dark:border-yellow-800 cursor-not-allowed'
                : 'text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:outline-none focus:ring-blue-300 dark:bg-blue-600 dark:hover:bg-blue-700 dark:focus:ring-blue-800'
            }`}
          >
            {isAssessmentLockActive ? (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <BrainCircuit className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {isAssessmentLockActive ? t('mindAiLockedShort') : t('mindAiBtn')}
            </span>
          </button>

          {/* Language Switcher */}
          <div
            role="group"
            aria-label="Language"
            className="hidden xl:inline-flex rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 p-0.5"
          >
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded-md text-xs font-medium uppercase transition-colors ${
                  lang === code
                    ? 'bg-blue-700 text-white dark:bg-blue-600'
                    : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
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
              className="relative p-2 text-gray-500 rounded-lg hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 transition-colors"
            >
              <MessageSquare className="w-5 h-5" />
              {unreadChatCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-green-600 border-2 border-white rounded-full -top-0.5 -end-0.5 absolute dark:border-gray-800">
                  {unreadChatCount}
                </span>
              )}
            </button>
          )}

          {/* Notifications Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((p) => !p)}
              aria-label={t('notificationsTitle')}
              className="relative p-2 text-gray-500 rounded-lg hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-red-500 border-2 border-white rounded-full -top-0.5 -end-0.5 absolute dark:border-gray-800">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 z-50 bg-white divide-y divide-gray-100 rounded-lg shadow-lg border border-gray-200 dark:bg-gray-700 dark:divide-gray-600 dark:border-gray-600 overflow-hidden">
                <div className="px-4 py-2.5 flex items-center justify-between bg-gray-50 dark:bg-gray-700">
                  <span className="font-medium text-sm text-gray-700 dark:text-white">
                    {t('notificationsTitle')} ({unreadCount} {t('unreadWord')})
                  </span>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    {t('markAllRead')}
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-600 bg-white dark:bg-gray-800">
                  {userNotifications.length === 0 ? (
                    <div className="p-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      {t('noNotifications')}
                    </div>
                  ) : (
                    userNotifications.slice(0, 12).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className={`w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/70 transition-colors ${
                          !n.read ? 'bg-blue-50/70 dark:bg-blue-900/20' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-gray-900 dark:text-white">
                            {n.title}
                          </span>
                          <span className="text-xs text-blue-600 dark:text-blue-400 shrink-0 font-mono">
                            {n.date}
                          </span>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">
                          {n.message}
                        </p>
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
            className="p-2 text-gray-500 rounded-lg hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 transition-colors"
          >
            {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={logout}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 focus:ring-4 focus:ring-red-100 dark:bg-gray-800 dark:text-red-400 dark:border-red-900 dark:hover:bg-red-950/50 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('logout')}</span>
          </button>
        </div>
      </header>

      {/* Body: Flowbite Left Sidebar + Main Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Desktop Sidebar */}
        <aside
          className={`no-print hidden lg:flex flex-col sticky top-16 h-[calc(100vh-4rem)] bg-white border-r border-gray-200 dark:bg-gray-800 dark:border-gray-700 transition-all duration-200 shrink-0 ${
            collapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          <div className="px-3 pt-3 pb-1 flex items-center justify-between">
            {!collapsed && (
              <span className="px-2 text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                {cabinetMeta.title}
              </span>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((p) => !p)}
              aria-label={collapsed ? t('expandMenuLabel') : t('collapseMenuLabel')}
              className={`p-1.5 text-gray-500 rounded-lg hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700 ${
                collapsed ? 'mx-auto' : ''
              }`}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav className="flex-1 min-h-0 px-3 py-2 space-y-1 overflow-y-auto custom-scrollbar">
            {navItems.map((item, idx) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const badgeCount =
                item.badge !== undefined
                  ? item.badge
                  : item.id === 'chat'
                  ? unreadChatCount
                  : 0;
              const prevGroup = idx > 0 ? navItems[idx - 1].group : undefined;
              const showGroupHeader = !collapsed && item.group && item.group !== prevGroup;
              return (
                <React.Fragment key={item.id}>
                  {showGroupHeader && (
                    <div
                      className={`px-2 text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 ${
                        idx === 0 ? 'pt-2 pb-1' : 'pt-4 pb-1 mt-2 border-t border-gray-100 dark:border-gray-700'
                      }`}
                    >
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`w-full flex items-center justify-between gap-2 p-2.5 text-sm font-medium rounded-lg group transition-colors ${
                      active
                        ? 'text-blue-700 bg-blue-50 dark:text-blue-400 dark:bg-gray-700'
                        : 'text-gray-900 hover:bg-gray-100 dark:text-white dark:hover:bg-gray-700'
                    } ${collapsed ? 'justify-center px-0' : ''}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-5 h-5 shrink-0 transition-colors ${
                          active
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-gray-500 group-hover:text-gray-900 dark:text-gray-400 dark:group-hover:text-white'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!collapsed && badgeCount > 0 && (
                      <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-medium text-blue-800 bg-blue-100 rounded-full dark:bg-blue-900 dark:text-blue-300">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>

          <div className="p-3 border-t border-gray-200 dark:border-gray-700 space-y-1 shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className={`w-full flex items-center gap-3 p-2.5 text-sm font-medium text-gray-900 rounded-lg hover:bg-gray-100 dark:text-white dark:hover:bg-gray-700 transition-colors ${
                collapsed ? 'justify-center px-0' : ''
              }`}
            >
              <Home className="w-5 h-5 text-gray-500 dark:text-gray-400 shrink-0" />
              {!collapsed && <span className="truncate">{t('navHome')}</span>}
            </button>
            <button
              type="button"
              onClick={logout}
              className={`w-full flex items-center gap-3 p-2.5 text-sm font-medium text-red-700 rounded-lg hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 transition-colors ${
                collapsed ? 'justify-center px-0' : ''
              }`}
            >
              <LogOut className="w-5 h-5 shrink-0" />
              {!collapsed && <span className="truncate">{t('logout')}</span>}
            </button>
          </div>
        </aside>

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-7 max-w-screen-2xl w-full mx-auto">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-gray-900/50 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-64 h-full bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 p-3 flex flex-col justify-between overflow-hidden"
            >
              <div className="min-h-0 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 px-1 pb-3 border-b border-gray-200 dark:border-gray-700 mb-3 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-blue-700 dark:bg-blue-600 text-white flex items-center justify-center shrink-0">
                      <CabinetIcon className="w-4 h-4" />
                    </div>
                    <span className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                      {cabinetMeta.title}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100 dark:hover:text-white dark:hover:bg-gray-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 min-h-0 space-y-1 overflow-y-auto custom-scrollbar">
                  {navItems.map((item, idx) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    const badgeCount =
                      item.badge !== undefined
                        ? item.badge
                        : item.id === 'chat'
                        ? unreadChatCount
                        : 0;
                    const prevGroup = idx > 0 ? navItems[idx - 1].group : undefined;
                    const showGroupHeader = item.group && item.group !== prevGroup;
                    return (
                      <React.Fragment key={item.id}>
                        {showGroupHeader && (
                          <div
                            className={`px-2 text-xs font-semibold uppercase tracking-wider text-gray-400 ${
                              idx === 0 ? 'pt-1 pb-1' : 'pt-3 pb-1 mt-2 border-t border-gray-100 dark:border-gray-700'
                            }`}
                          >
                            {item.group}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTab(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-lg text-sm font-medium ${
                            active
                              ? 'bg-blue-50 text-blue-700 dark:bg-gray-700 dark:text-blue-400'
                              : 'text-gray-900 hover:bg-gray-100 dark:text-white dark:hover:bg-gray-700'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon className="w-5 h-5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {badgeCount > 0 && (
                            <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-medium text-blue-800 bg-blue-100 rounded-full dark:bg-blue-900 dark:text-blue-300">
                              {badgeCount}
                            </span>
                          )}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-200 dark:border-gray-700 space-y-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  {langs.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium uppercase border ${
                        lang === code
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300'
                      }`}
                    >
                      {code.toUpperCase()}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg text-sm font-medium text-gray-900 hover:bg-gray-100 dark:text-white dark:hover:bg-gray-700"
                >
                  <Home className="w-4 h-4 text-gray-500" />
                  <span>{t('navHome')}</span>
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('logout')}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mind AI Drawer */}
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
