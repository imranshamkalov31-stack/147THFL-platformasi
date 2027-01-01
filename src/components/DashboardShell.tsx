import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpenCheck,
  BrainCircuit,
  CalendarDays,
  Check,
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
  Snowflake,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { localizeSubject, tr } from '../i18n/localize';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { getBakuBellStatus } from '../utils/grading';
import { RoleCabinetLogo } from './MotionPrimitives';
import { ProgressRing } from './shell/ProgressRing';
import { SeasonalCalendarCard } from './shell/SeasonalCalendarCard';
import { DayInspectorPanel } from './shell/DayInspectorPanel';
import { MobileBottomNav } from './shell/MobileBottomNav';
import { useShellCalendar } from './shell/useShellCalendar';
import { SidebarItem } from './shell/types';

export type { SidebarItem };

const MindAiAssistant = lazyWithRetry(() =>
  import('./MindAiAssistant').then((m) => ({ default: m.MindAiAssistant }))
);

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
    snowEnabled,
    toggleSnow,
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
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mindAiOpen, setMindAiOpen] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const centerScrollRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (centerScrollRef.current) {
      centerScrollRef.current.scrollTo({ top: 0 });
    }
    window.scrollTo({ top: 0 });
    setRightPanelOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (isAssessmentLockActive && mindAiOpen) {
      setMindAiOpen(false);
    }
  }, [isAssessmentLockActive, mindAiOpen]);

  const langs: AppLanguage[] = ['az', 'ru', 'en'];

  const activeNavItem = useMemo(
    () => navItems.find((n) => n.id === activeTab),
    [navItems, activeTab]
  );

  const bellStatus = useMemo(
    () => getBakuBellStatus(state.bellSchedule, now, lang),
    [state.bellSchedule, now, lang]
  );

  const userRoleDescriptor = useMemo(() => {
    if (!currentUser) return '';
    if (currentUser.role === 'admin') return t('roleAdmin');
    if (currentUser.role === 'teacher') {
      const hrClass = currentUser.homeroomClassId
        ? state.classes.find((c) => c.id === currentUser.homeroomClassId)?.name
        : null;
      const subjLabel = localizeSubject(currentUser.subject, lang);
      return hrClass
        ? `${subjLabel} ${t('roleTeacherSuffix')} · ${hrClass}`
        : `${subjLabel} ${t('roleTeacherSuffix')}`;
    }
    if (currentUser.role === 'student') {
      const clsName = state.classes.find((c) => c.id === currentUser.classId)?.name || '';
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

  const readProgress = useMemo(() => {
    if (userNotifications.length === 0) return 100;
    const readCount = userNotifications.length - unreadCount;
    return Math.round((readCount / userNotifications.length) * 100);
  }, [userNotifications.length, unreadCount]);

  const homeworkProgress = useMemo(() => {
    const items = state.homeworks || [];
    if (items.length === 0) return { count: 0, pct: 0 };
    if (currentUser?.role === 'student') {
      const scoped = items.filter((h) => !currentUser.classId || h.classId === currentUser.classId);
      const total = scoped.length;
      if (total === 0) return { count: 0, pct: 0 };
      const done = scoped.filter((h) => h.completedByStudentIds?.includes(currentUser.id)).length;
      return { count: total, pct: Math.round((done / total) * 100) };
    }
    const withDone = items.filter((h) => (h.completedByStudentIds?.length || 0) > 0).length;
    return { count: items.length, pct: Math.round((withDone / items.length) * 100) };
  }, [state.homeworks, currentUser]);

  const {
    calOffset,
    setCalOffset,
    selectedDateStr,
    todayKey,
    classNameMap,
    eventDotsByDate,
    calendarData,
    selectedDayDetails,
    jumpToSeason,
    resetToToday,
    handleSelectDate,
  } = useShellCalendar({ state, currentUser, userNotifications, lang, now });

  const openMindAi = () => {
    if (isAssessmentLockActive) {
      showToast(t('mindAiLockedTitle'), 'warning');
      return;
    }
    setMobileMenuOpen(false);
    setRightPanelOpen(false);
    setMindAiOpen(true);
  };

  const mobileQuickSecondary = useMemo(() => {
    const preferredIds = [
      'diary',
      'journal',
      'users',
      'grades',
      'schedule',
      'mySchedule',
      'attendance',
      'quiz',
      'homeworks',
    ];
    for (const pid of preferredIds) {
      const found = navItems.find((n) => n.id === pid && n.id !== navItems[0]?.id);
      if (found) return found;
    }
    return navItems.length > 1 ? navItems[1] : undefined;
  }, [navItems]);

  const primaryNavItem = navItems[0];

  const renderNavItems = (isMobile: boolean) =>
    navItems.map((item, idx) => {
      const Icon = item.icon;
      const active = activeTab === item.id;
      const badgeCount =
        item.badge !== undefined ? item.badge : item.id === 'chat' ? unreadChatCount : 0;
      const prevGroup = idx > 0 ? navItems[idx - 1].group : undefined;
      const showGroupHeader = (isMobile || !collapsed) && item.group && item.group !== prevGroup;
      return (
        <React.Fragment key={item.id}>
          {showGroupHeader && (
            <div
              className={`text-xs font-semibold text-[#55607A] dark:text-slate-400 px-3 mb-2 ${
                idx === 0 ? 'mt-0' : 'mt-7'
              }`}
            >
              {item.group}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              onSelectTab(item.id);
              if (isMobile) setMobileMenuOpen(false);
            }}
            title={!isMobile && collapsed ? item.label : undefined}
            className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 ${
              isMobile ? 'text-[15px]' : 'text-sm'
            } font-semibold transition-all duration-200 ${
              active
                ? 'bg-[#0F2444] text-white shadow-[inset_3px_0_0_#B08D3E] dark:bg-[#1A2D50]'
                : 'text-[#55607A] hover:bg-[#F5F6F9] hover:text-[#14213D] dark:text-slate-400 dark:hover:bg-[#132340] dark:hover:text-white'
            } ${!isMobile && collapsed ? 'justify-center px-0' : ''}`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  !isMobile && active ? 'text-[#D4B468]' : ''
                }`}
              />
              {(isMobile || !collapsed) && <span className="truncate">{item.label}</span>}
            </span>
            {(isMobile || !collapsed) && badgeCount > 0 && (
              <span className="inline-flex items-center justify-center rounded-md bg-[#B08D3E] px-2 py-0.5 text-[11px] font-bold text-[#0F2444]">
                {badgeCount}
              </span>
            )}
          </button>
        </React.Fragment>
      );
    });

  return (
    <div className="academy-shell h-[100dvh] overflow-hidden print:h-auto print:overflow-visible bg-[#F5F6F9] text-[#14213D] dark:bg-[#091427] dark:text-[#F8FAFC] p-0 font-['Source_Sans_3',sans-serif] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[#B08D3E]">
      <div className="w-full bg-white dark:bg-[#0E1B33] flex h-full overflow-hidden print:h-auto print:overflow-visible">
        {/* LEFT SOFT WHITE SIDEBAR */}
        <aside
          className={`no-print hidden lg:flex flex-col h-full min-h-0 shrink-0 overflow-hidden border-r border-[#E1E5EC] dark:border-[#24375A] bg-white dark:bg-[#0E1B33] transition-all duration-300 ${
            collapsed ? 'w-[76px]' : 'w-[264px]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-4 h-[76px] border-b-2 border-b-[#B08D3E] border-[#E1E5EC] dark:border-[#24375A] shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className="flex items-center gap-2.5 min-w-0"
            >
              <RoleCabinetLogo role={currentUser?.role} size="sm" />
              {!collapsed && (
                <div className="text-left min-w-0 leading-tight">
                  <div className="font-['Source_Serif_4',serif] text-base font-semibold text-[#14213D] dark:text-white truncate">
                    {cabinetMeta.title}
                  </div>
                  <div className="text-[11px] font-semibold text-[#0F2444] dark:text-[#D4B468] truncate">
                    147 THFL
                  </div>
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((p) => !p)}
              aria-label={collapsed ? t('expandMenuLabel') : t('collapseMenuLabel')}
              className="h-7 w-7 rounded-md inline-flex items-center justify-center text-[#55607A] hover:text-[#0F2444] hover:bg-[#EEF1F7] dark:hover:bg-[#1A2D50] dark:hover:text-[#D4B468] transition-colors shrink-0"
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav className="flex-1 min-h-0 px-3 py-5 overflow-y-auto overscroll-contain custom-scrollbar space-y-1">
            {renderNavItems(false)}
          </nav>

          <div className="px-3 pb-3.5 pt-2.5 border-t border-[#E1E5EC] dark:border-[#24375A] space-y-2 shrink-0">
            {!collapsed ? (
              <button
                type="button"
                onClick={openMindAi}
                className={`w-full flex items-center justify-between gap-2.5 rounded-lg p-2.5 transition-colors ${
                  isAssessmentLockActive
                    ? 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200 cursor-not-allowed'
                    : 'bg-[#EEF1F7] hover:bg-[#E3E8F2] text-[#14213D] dark:bg-[#1A2D50] dark:hover:bg-[#223861] dark:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white dark:bg-[#0E1B33] text-[#0F2444] dark:text-[#D4B468] shrink-0 border border-[#E1E5EC] dark:border-[#24375A]">
                    {isAssessmentLockActive ? (
                      <Lock className="w-4 h-4 text-amber-500" />
                    ) : (
                      <BrainCircuit className="w-4 h-4" />
                    )}
                  </span>
                  <span className="text-left min-w-0 leading-tight">
                    <span className="block text-xs font-bold truncate">
                      {isAssessmentLockActive ? t('mindAiLockedShort') : 'Mind AI'}
                    </span>
                    <span className="block text-[10px] font-medium text-[#55607A] dark:text-slate-300 truncate">
                      {isAssessmentLockActive ? t('mindAiLockedTitle') : t('mindAiBtn')}
                    </span>
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#B08D3E] shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={openMindAi}
                title={isAssessmentLockActive ? t('mindAiLockedTitle') : t('mindAiBtn')}
                className={`mx-auto flex h-11 w-11 items-center justify-center rounded-lg transition-colors ${
                  isAssessmentLockActive
                    ? 'bg-amber-100 text-amber-700 cursor-not-allowed'
                    : 'bg-[#EEF1F7] text-[#0F2444] hover:bg-[#0F2444] hover:text-white dark:bg-[#1A2D50] dark:text-[#D4B468]'
                }`}
              >
                {isAssessmentLockActive ? (
                  <Lock className="w-5 h-5" />
                ) : (
                  <BrainCircuit className="w-5 h-5" />
                )}
              </button>
            )}

            <div className="flex items-center gap-1.5 pt-1 border-t border-[#E1E5EC] dark:border-[#24375A]">
              <button
                type="button"
                onClick={onBackHome}
                title={t('navHome')}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#55607A] hover:bg-[#F5F6F9] hover:text-[#14213D] dark:text-slate-400 dark:hover:bg-[#132340] dark:hover:text-white transition-colors"
              >
                <Home className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{t('navHome')}</span>}
              </button>
              {!collapsed && (
                <button
                  type="button"
                  onClick={logout}
                  title={t('logout')}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* CENTER WORKSPACE COLUMN */}
        <div className="flex-1 min-w-0 h-full min-h-0 flex flex-col overflow-hidden print:h-auto print:overflow-visible">
          <header className="no-print z-30 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-8 h-16 sm:h-[76px] bg-white dark:bg-[#0E1B33] border-b border-[#E1E5EC] dark:border-[#24375A] shrink-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t('openMenuLabel')}
                className="lg:hidden flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-[#F5F6F9] border border-[#E1E5EC] text-[#14213D] dark:bg-[#132340] dark:border-[#24375A] dark:text-white shrink-0"
              >
                <Menu className="w-[18px] h-[18px]" />
              </button>
              <div className="min-w-0">
                <h1 className="font-['Source_Serif_4',serif] text-lg sm:text-2xl font-semibold text-[#14213D] dark:text-white truncate">
                  {activeNavItem?.label || cabinetMeta.title}
                </h1>
                <p className="text-[11px] font-medium text-[#55607A] dark:text-slate-400 truncate sm:hidden">
                  {cabinetMeta.title} · 147 THFL
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setRightPanelOpen(true);
                }}
                aria-label={tr(lang, 'Təqvim və canlı zəng', 'Календарь и звонок', 'Calendar & live bell')}
                title={tr(lang, 'Təqvim və canlı zəng', 'Календарь и звонок', 'Calendar & live bell')}
                className="xl:hidden relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-[#EEF1F7]/70 border border-[#C5CEDD] text-[#0F2444] hover:bg-[#EEF1F7] dark:bg-[#1A2D50] dark:border-[#2E456E] dark:text-[#E4CD93] transition-colors"
              >
                <CalendarDays className="w-[17px] h-[17px]" />
                {selectedDayDetails.totalEvents > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0E1B33]" />
                )}
              </button>

              <button
                type="button"
                onClick={openMindAi}
                title={isAssessmentLockActive ? t('mindAiLockedTitle') : t('mindAiBtn')}
                className={`lg:hidden flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg transition-colors ${
                  isAssessmentLockActive
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-[#EEF1F7] text-[#0F2444] dark:bg-[#1A2D50] dark:text-[#D4B468]'
                }`}
              >
                {isAssessmentLockActive ? (
                  <Lock className="w-4 h-4" />
                ) : (
                  <BrainCircuit className="w-4 h-4" />
                )}
              </button>

              <div
                role="group"
                aria-label="Language"
                className="hidden sm:inline-flex items-center rounded-lg bg-[#F5F6F9] dark:bg-[#0B172C] border border-[#E1E5EC] dark:border-[#24375A] p-1"
              >
                {langs.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase transition-colors ${
                      lang === code
                        ? 'bg-white text-[#0F2444] shadow-xs dark:bg-[#1A2D50] dark:text-[#E4CD93]'
                        : 'text-[#55607A] hover:text-[#14213D] dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>

              {onOpenMessagesTab && (
                <button
                  type="button"
                  onClick={onOpenMessagesTab}
                  aria-label={t('chatTitle')}
                  title={t('chatTitle')}
                  className="hidden sm:flex relative h-10 w-10 items-center justify-center rounded-lg bg-[#F5F6F9] border border-[#E1E5EC] text-[#55607A] hover:text-[#0F2444] hover:border-[#C5CEDD] dark:bg-[#132340] dark:border-[#24375A] dark:text-slate-300 dark:hover:text-[#D4B468] transition-colors"
                >
                  <MessageSquare className="w-[18px] h-[18px]" />
                  {unreadChatCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0F2444] px-1 text-[10px] font-bold text-white">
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
                  className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-[#F5F6F9] border border-[#E1E5EC] text-[#55607A] hover:text-[#0F2444] hover:border-[#C5CEDD] dark:bg-[#132340] dark:border-[#24375A] dark:text-slate-300 dark:hover:text-[#D4B468] transition-colors"
                >
                  <Bell className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40 sm:hidden"
                      onClick={() => setNotifOpen(false)}
                    />
                    <div className="fixed left-3 right-3 top-[68px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-96 z-50 rounded-xl border border-[#E1E5EC] bg-white shadow-lg dark:border-[#24375A] dark:bg-[#132340] overflow-hidden">
                      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-[#E1E5EC] dark:border-[#24375A]">
                        <span className="text-sm font-bold text-[#14213D] dark:text-white">
                          {t('notificationsTitle')} ({unreadCount})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2444] dark:text-[#D4B468] hover:underline"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            {t('markAllRead')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setNotifOpen(false)}
                            aria-label={tr(lang, 'Bağla', 'Закрыть', 'Close')}
                            className="sm:hidden p-1 rounded-lg text-[#55607A] hover:bg-[#F5F6F9] dark:hover:bg-[#1A2D50]"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="max-h-[60vh] sm:max-h-80 overflow-y-auto divide-y divide-[#E1E5EC] dark:divide-[#24375A]">
                        {userNotifications.length === 0 ? (
                          <div className="p-6 text-center text-sm text-[#55607A] dark:text-slate-400">
                            {t('noNotifications')}
                          </div>
                        ) : (
                          userNotifications.slice(0, 12).map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => markNotificationRead(n.id)}
                              className={`w-full text-left px-4 sm:px-5 py-3.5 hover:bg-[#F5F6F9] dark:hover:bg-[#1A2D50] transition-colors ${
                                !n.read ? 'bg-[#EEF1F7]/50 dark:bg-[#0F2444]/10' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-[#14213D] dark:text-white">
                                  {n.title}
                                </span>
                                <span className="text-[11px] text-[#55607A] dark:text-slate-400 shrink-0">
                                  {n.date}
                                </span>
                              </div>
                              <p className="text-xs text-[#55607A] dark:text-slate-300 mt-1">
                                {n.message}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={toggleSnow}
                aria-label={
                  snowEnabled
                    ? tr(lang, 'Qar effektini söndür', 'Выключить снег', 'Turn snow off')
                    : tr(lang, 'Qar effektini yandır', 'Включить снег', 'Turn snow on')
                }
                title={
                  snowEnabled
                    ? tr(lang, 'Qar effektini söndür', 'Выключить снег', 'Turn snow off')
                    : tr(lang, 'Qar effektini yandır', 'Включить снег', 'Turn snow on')
                }
                aria-pressed={snowEnabled}
                className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border transition-colors ${
                  snowEnabled
                    ? 'bg-[#EEF1F7] border-[#C5CEDD] text-[#0F2444] dark:bg-sky-950/50 dark:border-sky-700/60 dark:text-sky-300'
                    : 'bg-[#F5F6F9] border-[#E1E5EC] text-[#7C869C] hover:text-[#0F2444] hover:border-[#C5CEDD] dark:bg-[#132340] dark:border-[#24375A] dark:text-slate-500'
                }`}
              >
                <Snowflake className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-[#F5F6F9] border border-[#E1E5EC] text-[#55607A] hover:text-[#0F2444] hover:border-[#C5CEDD] dark:bg-[#132340] dark:border-[#24375A] dark:text-slate-300 dark:hover:text-[#D4B468] transition-colors"
              >
                {theme === 'light' ? (
                  <Moon className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
                ) : (
                  <Sun className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
                )}
              </button>
            </div>
          </header>

          <main
            ref={centerScrollRef}
            className="@container flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain custom-scrollbar bg-[#F5F6F9] dark:bg-[#091427] px-3 sm:px-8 pb-24 lg:pb-10 pt-4 sm:pt-6 print:h-auto print:overflow-visible"
          >
            <button
              type="button"
              onClick={() => setRightPanelOpen(true)}
              className="no-print xl:hidden w-full mb-4 rounded-lg border border-[#0F2444] border-l-4 border-l-[#B08D3E] dark:border-[#2E456E] dark:border-l-[#B08D3E] bg-[#0F2444] p-3 text-white flex items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-white/20 shrink-0">
                  <CalendarDays className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{bellStatus.headline}</div>
                  <div className="text-[11px] text-white/85 tabular-nums truncate">
                    {bellStatus.bakuTimeFormatted} · {selectedDayDetails.dateFormatted} ·{' '}
                    {selectedDayDetails.season.label}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md bg-white/20 px-2.5 py-1.5 text-[11px] font-bold shrink-0">
                {selectedDayDetails.totalEvents > 0 && <span>{selectedDayDetails.totalEvents}</span>}
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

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

        {/* RIGHT PROFILE, CALENDAR & PROGRESS-RING RAIL */}
        <aside className="no-print hidden xl:flex flex-col w-[292px] shrink-0 h-full min-h-0 overflow-y-auto overscroll-contain custom-scrollbar border-l border-[#E1E5EC] dark:border-[#24375A] p-5 gap-7 bg-white dark:bg-[#0E1B33]">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-['Source_Serif_4',serif] text-lg font-semibold text-[#14213D] dark:text-white">
                {tr(lang, 'Profil', 'Профиль', 'Profile')}
              </h2>
              <button
                type="button"
                onClick={logout}
                title={t('logout')}
                aria-label={t('logout')}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5F6F9] border border-[#E1E5EC] text-[#55607A] hover:text-rose-500 hover:border-rose-200 dark:bg-[#132340] dark:border-[#24375A] dark:text-slate-300 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center pt-1">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#EEF1F7] dark:bg-[#1A2D50] border border-[#B08D3E] ring-4 ring-[#F5F6F9] dark:ring-[#132340] text-[#0F2444] dark:text-[#D4B468]">
                <CabinetIcon className="w-9 h-9" />
              </div>
              <div className="mt-3 flex items-center gap-1.5 max-w-full">
                <span className="text-[15px] font-bold text-[#14213D] dark:text-white truncate">
                  {currentUser?.fullName || cabinetMeta.title}
                </span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0F2444] text-white"
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              </div>
              <div className="text-xs font-medium text-[#55607A] dark:text-slate-400 mt-0.5 line-clamp-1">
                {userRoleDescriptor}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <SeasonalCalendarCard
              lang={lang}
              calendarData={calendarData}
              calOffset={calOffset}
              selectedDateStr={selectedDateStr}
              todayKey={todayKey}
              eventDotsByDate={eventDotsByDate}
              onResetToToday={resetToToday}
              onJumpToSeason={jumpToSeason}
              onPrevMonth={() => setCalOffset((p) => p - 1)}
              onNextMonth={() => setCalOffset((p) => p + 1)}
              onSelectDate={handleSelectDate}
            />
            <DayInspectorPanel
              lang={lang}
              userRole={currentUser?.role}
              details={selectedDayDetails}
              classNameMap={classNameMap}
            />
          </div>

          <div className="space-y-3 pt-1">
            <h3 className="font-['Source_Serif_4',serif] text-base font-semibold text-[#14213D] dark:text-white">
              {tr(lang, 'Dərs və gedişat', 'Уроки и прогресс', 'Lesson & Progress')}
            </h3>

            <div className="rounded-lg bg-[#0F2444] border-t-2 border-[#B08D3E] p-3.5 text-white flex items-center gap-3">
              <ProgressRing percent={bellStatus.progressPercent} inverted />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold truncate">{bellStatus.headline}</div>
                <div className="text-[11px] text-white/80 tabular-nums mt-0.5 truncate">
                  {bellStatus.bakuTimeFormatted} · {bellStatus.remainingFormatted}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#E1E5EC] dark:border-[#24375A] bg-white dark:bg-[#132340] p-3.5 flex items-center gap-3">
              <ProgressRing percent={homeworkProgress.pct} strokeColor="#4A6A9E" />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold text-[#14213D] dark:text-white truncate">
                  {tr(lang, 'Tapşırıqlar', 'Задания', 'Homework')}
                </div>
                <div className="text-[11px] font-medium text-[#55607A] dark:text-slate-400 mt-0.5">
                  {homeworkProgress.count} {tr(lang, 'tapşırıq', 'заданий', 'tasks')}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#7C869C] shrink-0" />
            </div>

            <button
              type="button"
              onClick={() => setNotifOpen((p) => !p)}
              className="w-full text-left rounded-lg border border-[#E1E5EC] dark:border-[#24375A] bg-white dark:bg-[#132340] hover:border-[#C5CEDD] dark:hover:border-[#0F2444]/40 p-3.5 flex items-center gap-3 transition-colors"
            >
              <ProgressRing percent={readProgress} strokeColor="#B08D3E" />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold text-[#14213D] dark:text-white truncate">
                  {t('notificationsTitle')}
                </div>
                <div className="text-[11px] font-medium text-[#55607A] dark:text-slate-400 mt-0.5">
                  {unreadCount > 0
                    ? `${unreadCount} ${tr(lang, 'oxunmamış', 'новых', 'unread')}`
                    : tr(lang, 'Hamısı oxunub', 'Все прочитано', 'All read')}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#7C869C] shrink-0" />
            </button>
          </div>
        </aside>
      </div>

      {/* MOBILE SLIDE-OVER DRAWER */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#091427]/50 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-[280px] h-full bg-white dark:bg-[#0E1B33] text-[#14213D] dark:text-white flex flex-col justify-between overflow-hidden shadow-xl"
            >
              <div className="min-h-0 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-[#E1E5EC] dark:border-[#24375A] shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <RoleCabinetLogo role={currentUser?.role} size="sm" />
                    <div className="min-w-0 leading-tight">
                      <div className="font-['Source_Serif_4',serif] font-semibold text-base truncate">
                        {cabinetMeta.title}
                      </div>
                      <div className="text-[11px] font-semibold text-[#0F2444] dark:text-[#D4B468] truncate">
                        147 THFL
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-2 rounded-md text-[#55607A] hover:bg-[#F5F6F9] dark:hover:bg-[#132340]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 min-h-0 px-3.5 py-4 space-y-1 overflow-y-auto custom-scrollbar">
                  {renderNavItems(true)}
                </div>
              </div>

              <div className="p-4 border-t border-[#E1E5EC] dark:border-[#24375A] space-y-2.5 shrink-0">
                <button
                  type="button"
                  onClick={openMindAi}
                  className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-3.5 py-2.5 text-xs font-bold transition-colors ${
                    isAssessmentLockActive
                      ? 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200 cursor-not-allowed'
                      : 'bg-[#EEF1F7] hover:bg-[#E3E8F2] text-[#0F2444] dark:bg-[#1A2D50] dark:text-[#E4CD93]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {isAssessmentLockActive ? (
                      <Lock className="w-4 h-4 shrink-0" />
                    ) : (
                      <BrainCircuit className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {isAssessmentLockActive
                        ? t('mindAiLockedShort')
                        : `Mind AI · ${t('mindAiBtn')}`}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
                <div className="flex items-center gap-1.5">
                  {langs.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`flex-1 py-1.5 rounded-md text-xs font-bold uppercase transition-colors ${
                        lang === code
                          ? 'bg-[#0F2444] text-white border border-[#B08D3E]'
                          : 'bg-[#F5F6F9] text-[#55607A] dark:bg-[#132340] dark:text-slate-300'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-[#55607A] hover:bg-[#F5F6F9] dark:text-slate-300 dark:hover:bg-[#132340]"
                >
                  <Home className="w-4 h-4" />
                  <span>{t('navHome')}</span>
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('logout')}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE / TABLET RIGHT SLIDE-OVER */}
      <AnimatePresence>
        {rightPanelOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#091427]/50 xl:hidden flex justify-end"
            onClick={() => setRightPanelOpen(false)}
          >
            <motion.div
              initial={{ x: 340 }}
              animate={{ x: 0 }}
              exit={{ x: 340 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-[min(92vw,340px)] h-full bg-white dark:bg-[#0E1B33] text-[#14213D] dark:text-white flex flex-col overflow-y-auto custom-scrollbar shadow-xl p-4 gap-5"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E1E5EC] dark:border-[#24375A] shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF1F7] dark:bg-[#1A2D50] text-[#0F2444] dark:text-[#D4B468] shrink-0">
                    <CabinetIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {currentUser?.fullName || cabinetMeta.title}
                    </div>
                    <div className="text-[11px] text-[#55607A] dark:text-slate-400 truncate">
                      {userRoleDescriptor}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRightPanelOpen(false)}
                  aria-label={tr(lang, 'Bağla', 'Закрыть', 'Close')}
                  className="p-2 rounded-md text-[#55607A] hover:bg-[#F5F6F9] dark:hover:bg-[#132340] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-lg bg-[#0F2444] border-t-2 border-[#B08D3E] p-3.5 text-white flex items-center gap-3 shrink-0">
                <ProgressRing percent={bellStatus.progressPercent} inverted />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold truncate">{bellStatus.headline}</div>
                  <div className="text-[11px] text-white/85 tabular-nums mt-0.5 truncate">
                    {bellStatus.bakuTimeFormatted} · {bellStatus.remainingFormatted}
                  </div>
                </div>
              </div>

              <SeasonalCalendarCard
                lang={lang}
                calendarData={calendarData}
                calOffset={calOffset}
                selectedDateStr={selectedDateStr}
                todayKey={todayKey}
                eventDotsByDate={eventDotsByDate}
                onResetToToday={resetToToday}
                onJumpToSeason={jumpToSeason}
                onPrevMonth={() => setCalOffset((p) => p - 1)}
                onNextMonth={() => setCalOffset((p) => p + 1)}
                onSelectDate={handleSelectDate}
                className="shrink-0"
              />

              <DayInspectorPanel
                lang={lang}
                userRole={currentUser?.role}
                details={selectedDayDetails}
                classNameMap={classNameMap}
                compact
              />

              <div className="space-y-2.5 shrink-0 pb-4">
                <div className="rounded-lg border border-[#E1E5EC] dark:border-[#24375A] bg-white dark:bg-[#132340] p-3 flex items-center gap-3">
                  <ProgressRing percent={homeworkProgress.pct} strokeColor="#4A6A9E" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold truncate">
                      {tr(lang, 'Tapşırıqlar', 'Задания', 'Homework')}
                    </div>
                    <div className="text-[11px] font-medium text-[#55607A] dark:text-slate-400 mt-0.5">
                      {homeworkProgress.count} {tr(lang, 'tapşırıq', 'заданий', 'tasks')}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRightPanelOpen(false);
                    setNotifOpen(true);
                  }}
                  className="w-full text-left rounded-lg border border-[#E1E5EC] dark:border-[#24375A] bg-white dark:bg-[#132340] p-3 flex items-center gap-3"
                >
                  <ProgressRing percent={readProgress} strokeColor="#B08D3E" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold truncate">{t('notificationsTitle')}</div>
                    <div className="text-[11px] font-medium text-[#55607A] dark:text-slate-400 mt-0.5">
                      {unreadCount > 0
                        ? `${unreadCount} ${tr(lang, 'oxunmamış', 'новых', 'unread')}`
                        : tr(lang, 'Hamısı oxunub', 'Все прочитано', 'All read')}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#7C869C] shrink-0" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <MobileBottomNav
        lang={lang}
        activeTab={activeTab}
        primaryNavItem={primaryNavItem}
        secondaryNavItem={mobileQuickSecondary}
        rightPanelOpen={rightPanelOpen}
        mobileMenuOpen={mobileMenuOpen}
        selectedDayEventCount={selectedDayDetails.totalEvents}
        unreadChatCount={unreadChatCount}
        onSelectTab={onSelectTab}
        onOpenCalendar={() => setRightPanelOpen(true)}
        onOpenMessages={onOpenMessagesTab}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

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
