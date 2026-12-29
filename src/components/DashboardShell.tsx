import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpenCheck,
  BrainCircuit,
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

const MONTH_NAMES: Record<AppLanguage, string[]> = {
  az: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'İyun', 'İyul', 'Avqust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

const WEEKDAY_SHORT: Record<AppLanguage, string[]> = {
  az: ['B.e', 'Ç.a', 'Çər', 'C.a', 'Cüm', 'Şən', 'Baz'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};

const ProgressRing: React.FC<{
  percent: number;
  inverted?: boolean;
  strokeColor?: string;
}> = ({ percent, inverted = false, strokeColor = '#5B6CF9' }) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-12 w-12 items-center justify-center shrink-0">
      <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={inverted ? 'rgba(255,255,255,0.28)' : 'currentColor'}
          className={inverted ? '' : 'text-[#ECEEFF] dark:text-[#28324A]'}
          strokeWidth="3.5"
        />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke={inverted ? '#FFFFFF' : strokeColor}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500"
        />
      </svg>
      <span
        className={`absolute text-[10px] font-bold font-mono tabular-nums ${
          inverted ? 'text-white' : 'text-[#1F2430] dark:text-white'
        }`}
      >
        {clamped}%
      </span>
    </div>
  );
};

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

  const [now, setNow] = useState<Date>(() => new Date());
  const [calOffset, setCalOffset] = useState(0);
  const centerScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (centerScrollRef.current) {
      centerScrollRef.current.scrollTo({ top: 0 });
    }
    window.scrollTo({ top: 0 });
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

  // Mini month calendar computation (Monday first)
  const calendarData = useMemo(() => {
    const base = new Date(now.getFullYear(), now.getMonth() + calOffset, 1);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstDayJs = base.getDay(); // 0=Sun..6=Sat
    const startOffset = (firstDayJs + 6) % 7; // 0=Mon..6=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells: { day: number; currentMonth: boolean; isToday: boolean }[] = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({ day: prevMonthDays - i, currentMonth: false, isToday: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const isToday =
        year === now.getFullYear() &&
        month === now.getMonth() &&
        d === now.getDate();
      cells.push({ day: d, currentMonth: true, isToday });
    }
    while (cells.length < 35) {
      cells.push({
        day: cells.length - startOffset - daysInMonth + 1,
        currentMonth: false,
        isToday: false,
      });
    }
    if (cells.length > 35 && cells.length < 42) {
      while (cells.length < 42) {
        cells.push({
          day: cells.length - startOffset - daysInMonth + 1,
          currentMonth: false,
          isToday: false,
        });
      }
    }

    return {
      label: `${MONTH_NAMES[lang][month]} ${year}`,
      cells,
    };
  }, [now, calOffset, lang]);

  const openMindAi = () => {
    if (isAssessmentLockActive) {
      showToast(t('mindAiLockedTitle'), 'warning');
      return;
    }
    setMindAiOpen(true);
  };

  return (
    <div className="academy-shell min-h-screen lg:h-screen lg:overflow-hidden print:h-auto print:overflow-visible bg-[#EBF0FA] text-[#1F2430] dark:bg-[#0F172A] dark:text-[#F8FAFC] p-0 lg:p-4">
      <div className="mx-auto max-w-[1600px] bg-white dark:bg-[#182032] lg:rounded-[28px] lg:shadow-[0_24px_64px_-28px_rgba(30,41,59,0.14)] border border-[#EEF0F6]/80 dark:border-[#28324A] flex min-h-screen lg:min-h-0 lg:h-[calc(100vh-2rem)] lg:overflow-hidden print:h-auto print:overflow-visible">
        {/* LEFT SOFT WHITE SIDEBAR (Always stays visible on desktop) */}
        <aside
          className={`no-print hidden lg:flex flex-col h-full shrink-0 border-r border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#182032] lg:rounded-l-[28px] transition-all duration-300 ${
            collapsed ? 'w-[84px]' : 'w-[252px]'
          }`}
        >
          {/* Logo Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-4 border-b border-[#EEF0F6] dark:border-[#28324A] shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className="flex items-center gap-2.5 min-w-0 focus:outline-none"
            >
              <RoleCabinetLogo role={currentUser?.role} size="sm" />
              {!collapsed && (
                <div className="text-left min-w-0 leading-tight">
                  <div className="font-display text-[14.5px] font-extrabold text-[#1F2430] dark:text-white truncate">
                    {cabinetMeta.title}
                  </div>
                  <div className="text-[11px] font-semibold text-[#5B6CF9] dark:text-indigo-300 truncate">
                    147 THFL
                  </div>
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((p) => !p)}
              aria-label={collapsed ? t('expandMenuLabel') : t('collapseMenuLabel')}
              className="h-7 w-7 rounded-xl inline-flex items-center justify-center text-[#7A8296] hover:text-[#5B6CF9] hover:bg-[#ECEEFF] dark:hover:bg-[#222A42] dark:hover:text-indigo-300 transition-colors shrink-0"
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Nav Items */}
          <nav className="flex-1 min-h-0 px-3 py-3 overflow-y-auto custom-scrollbar space-y-0.5">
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
                      className={`text-[11px] font-semibold uppercase tracking-wider text-[#9AA3B5] dark:text-slate-500 px-3.5 mb-1.5 ${
                        idx === 0 ? 'mt-1' : 'mt-5'
                      }`}
                    >
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`w-full flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-[13.5px] font-semibold transition-all duration-200 ${
                      active
                        ? 'bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                        : 'text-[#7A8296] hover:bg-[#F7F8FC] hover:text-[#1F2430] dark:text-slate-400 dark:hover:bg-[#1E273B] dark:hover:text-white'
                    } ${collapsed ? 'justify-center px-0' : ''}`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 ${
                          active ? 'text-[#5B6CF9] dark:text-indigo-300' : ''
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed && badgeCount > 0 && (
                      <span className="inline-flex items-center justify-center rounded-xl bg-[#5B6CF9] px-2 py-0.5 text-[11px] font-bold text-white">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>

          {/* Bottom Compact Mind AI + Home/Logout */}
          <div className="px-3 pb-3.5 pt-2.5 border-t border-[#EEF0F6] dark:border-[#28324A] space-y-2 shrink-0">
            {!collapsed ? (
              <button
                type="button"
                onClick={openMindAi}
                className={`w-full flex items-center justify-between gap-2.5 rounded-2xl p-2.5 transition-colors ${
                  isAssessmentLockActive
                    ? 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200 cursor-not-allowed'
                    : 'bg-[#ECEEFF] hover:bg-[#DFE3FF] text-[#1F2430] dark:bg-[#222A42] dark:hover:bg-[#2B3554] dark:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white dark:bg-[#182032] text-[#5B6CF9] shrink-0 shadow-xs">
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
                    <span className="block text-[10px] font-medium text-[#636B82] dark:text-slate-300 truncate">
                      {isAssessmentLockActive ? t('mindAiLockedTitle') : t('mindAiBtn')}
                    </span>
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#5B6CF9] shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={openMindAi}
                title={isAssessmentLockActive ? t('mindAiLockedTitle') : t('mindAiBtn')}
                className={`mx-auto flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${
                  isAssessmentLockActive
                    ? 'bg-amber-100 text-amber-700 cursor-not-allowed'
                    : 'bg-[#ECEEFF] text-[#5B6CF9] hover:bg-[#5B6CF9] hover:text-white dark:bg-[#222A42] dark:text-indigo-300'
                }`}
              >
                {isAssessmentLockActive ? (
                  <Lock className="w-5 h-5" />
                ) : (
                  <BrainCircuit className="w-5 h-5" />
                )}
              </button>
            )}

            <div className="flex items-center gap-1.5 pt-1 border-t border-[#EEF0F6] dark:border-[#28324A]">
              <button
                type="button"
                onClick={onBackHome}
                title={t('navHome')}
                className={`flex-1 flex items-center justify-center gap-2 rounded-2xl px-2.5 py-2 text-xs font-semibold text-[#7A8296] hover:bg-[#F7F8FC] hover:text-[#1F2430] dark:text-slate-400 dark:hover:bg-[#1E273B] dark:hover:text-white transition-colors`}
              >
                <Home className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{t('navHome')}</span>}
              </button>
              {!collapsed && (
                <button
                  type="button"
                  onClick={logout}
                  title={t('logout')}
                  className="flex h-9 w-9 items-center justify-center rounded-2xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* CENTER WORKSPACE COLUMN (Independently scrollable on desktop) */}
        <div
          ref={centerScrollRef}
          className="flex-1 min-w-0 flex flex-col lg:h-full lg:overflow-y-auto custom-scrollbar print:h-auto print:overflow-visible"
        >
          {/* Top Airy Header */}
          <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-7 py-4 bg-white/95 dark:bg-[#182032]/95 backdrop-blur-sm border-b border-[#EEF0F6] lg:border-b-0 dark:border-[#28324A] shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t('openMenuLabel')}
                className="lg:hidden flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E8ECF5] text-[#1F2430] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-white shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#1F2430] dark:text-white truncate">
                  {activeNavItem?.label || cabinetMeta.title}
                </h1>
                <p className="text-xs font-medium text-[#7A8296] dark:text-slate-400 truncate sm:hidden">
                  {cabinetMeta.title} · 147 THFL
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Mobile Mind AI button */}
              <button
                type="button"
                onClick={openMindAi}
                title={isAssessmentLockActive ? t('mindAiLockedTitle') : t('mindAiBtn')}
                className={`lg:hidden flex h-10 w-10 items-center justify-center rounded-2xl transition-colors ${
                  isAssessmentLockActive
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-[#ECEEFF] text-[#5B6CF9] dark:bg-[#222A42] dark:text-indigo-300'
                }`}
              >
                {isAssessmentLockActive ? (
                  <Lock className="w-4 h-4" />
                ) : (
                  <BrainCircuit className="w-4 h-4" />
                )}
              </button>

              {/* Language Pill */}
              <div
                role="group"
                aria-label="Language"
                className="hidden sm:inline-flex items-center rounded-2xl bg-[#F7F8FC] dark:bg-[#151C2C] border border-[#E8ECF5] dark:border-[#28324A] p-1"
              >
                {langs.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold uppercase transition-colors ${
                      lang === code
                        ? 'bg-white text-[#5B6CF9] shadow-xs dark:bg-[#222A42] dark:text-indigo-200'
                        : 'text-[#7A8296] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>

              {/* Messages Icon */}
              {onOpenMessagesTab && (
                <button
                  type="button"
                  onClick={onOpenMessagesTab}
                  aria-label={t('chatTitle')}
                  title={t('chatTitle')}
                  className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E8ECF5] text-[#5B6478] hover:text-[#5B6CF9] hover:border-[#D4DBFF] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300 dark:hover:text-indigo-300 transition-colors"
                >
                  <MessageSquare className="w-[18px] h-[18px]" />
                  {unreadChatCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5B6CF9] px-1 text-[10px] font-bold text-white">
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
                  className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E8ECF5] text-[#5B6478] hover:text-[#5B6CF9] hover:border-[#D4DBFF] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300 dark:hover:text-indigo-300 transition-colors"
                >
                  <Bell className="w-[18px] h-[18px]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2.5 w-80 sm:w-96 z-50 rounded-3xl border border-[#E8ECF5] bg-white shadow-[0_20px_50px_-20px_rgba(30,41,59,0.22)] dark:border-[#28324A] dark:bg-[#1E273B] overflow-hidden">
                    <div className="px-5 py-3.5 flex items-center justify-between border-b border-[#EEF0F6] dark:border-[#28324A]">
                      <span className="text-sm font-bold text-[#1F2430] dark:text-white">
                        {t('notificationsTitle')} ({unreadCount})
                      </span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B6CF9] dark:text-indigo-300 hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        {t('markAllRead')}
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-[#EEF0F6] dark:divide-[#28324A]">
                      {userNotifications.length === 0 ? (
                        <div className="p-6 text-center text-sm text-[#7A8296] dark:text-slate-400">
                          {t('noNotifications')}
                        </div>
                      ) : (
                        userNotifications.slice(0, 12).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className={`w-full text-left px-5 py-3.5 hover:bg-[#F7F8FC] dark:hover:bg-[#222A42] transition-colors ${
                              !n.read ? 'bg-[#ECEEFF]/50 dark:bg-[#5B6CF9]/10' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-[#1F2430] dark:text-white">
                                {n.title}
                              </span>
                              <span className="text-[11px] text-[#7A8296] dark:text-slate-400 font-mono shrink-0">
                                {n.date}
                              </span>
                            </div>
                            <p className="text-xs text-[#636B82] dark:text-slate-300 mt-1">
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
                className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E8ECF5] text-[#5B6478] hover:text-[#5B6CF9] hover:border-[#D4DBFF] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300 dark:hover:text-indigo-300 transition-colors"
              >
                {theme === 'light' ? <Moon className="w-[18px] h-[18px]" /> : <Sun className="w-[18px] h-[18px]" />}
              </button>
            </div>
          </header>

          {/* Main Workspace Canvas */}
          <main className="flex-1 min-w-0 px-4 sm:px-7 pb-8 pt-2">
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
        <aside className="no-print hidden xl:flex flex-col w-[296px] shrink-0 lg:h-full lg:overflow-y-auto custom-scrollbar border-l border-[#EEF0F6] dark:border-[#28324A] p-6 gap-6 bg-white dark:bg-[#182032] lg:rounded-r-[28px]">
          {/* Profile Block */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[#1F2430] dark:text-white">
                {tr(lang, 'Profil', 'Профиль', 'Profile')}
              </h2>
              <button
                type="button"
                onClick={logout}
                title={t('logout')}
                aria-label={t('logout')}
                className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E8ECF5] text-[#5B6478] hover:text-rose-500 hover:border-rose-200 dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center pt-1">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#ECEEFF] dark:bg-[#222A42] ring-4 ring-[#F7F8FC] dark:ring-[#1E273B] text-[#5B6CF9] dark:text-indigo-300">
                <CabinetIcon className="w-9 h-9" />
              </div>
              <div className="mt-3 flex items-center gap-1.5 max-w-full">
                <span className="text-[15px] font-bold text-[#1F2430] dark:text-white truncate">
                  {currentUser?.fullName || cabinetMeta.title}
                </span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#5B6CF9] text-white"
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              </div>
              <div className="text-xs font-medium text-[#7A8296] dark:text-slate-400 mt-0.5 line-clamp-1">
                {userRoleDescriptor}
              </div>
            </div>
          </div>

          {/* Interactive Mini Month Calendar */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#1F2430] dark:text-white">
                {calendarData.label}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCalOffset((p) => p - 1)}
                  aria-label="Previous month"
                  className="flex h-7 w-7 items-center justify-center rounded-xl text-[#7A8296] hover:bg-[#ECEEFF] hover:text-[#5B6CF9] dark:hover:bg-[#222A42] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCalOffset((p) => p + 1)}
                  aria-label="Next month"
                  className="flex h-7 w-7 items-center justify-center rounded-xl text-[#7A8296] hover:bg-[#ECEEFF] hover:text-[#5B6CF9] dark:hover:bg-[#222A42] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-y-1 text-center">
              {WEEKDAY_SHORT[lang].map((dayLabel) => (
                <div
                  key={dayLabel}
                  className="text-[10px] font-semibold text-[#9AA3B5] dark:text-slate-500 pb-1"
                >
                  {dayLabel}
                </div>
              ))}
              {calendarData.cells.map((cell, idx) => (
                <div key={idx} className="flex items-center justify-center h-8">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors ${
                      cell.isToday
                        ? 'bg-[#5B6CF9] text-white shadow-[0_6px_16px_-4px_rgba(91,108,249,0.55)]'
                        : cell.currentMonth
                        ? 'text-[#1F2430] dark:text-slate-200'
                        : 'text-[#C4CBD9] dark:text-slate-600'
                    }`}
                  >
                    {cell.day}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Progress Ring Cards ("Dərs və Gedişat") */}
          <div className="space-y-3 pt-1">
            <h3 className="font-display text-base font-extrabold text-[#1F2430] dark:text-white">
              {tr(lang, 'Dərs və gedişat', 'Уроки и прогресс', 'Lesson & Progress')}
            </h3>

            {/* Featured Primary Solid Periwinkle Card: Live Baku Bell */}
            <div className="rounded-2xl bg-[#5B6CF9] p-3.5 text-white flex items-center gap-3 shadow-[0_14px_28px_-14px_rgba(91,108,249,0.65)]">
              <ProgressRing percent={bellStatus.progressPercent} inverted />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold truncate">
                  {bellStatus.headline}
                </div>
                <div className="text-[11px] text-white/80 font-mono tabular-nums mt-0.5 truncate">
                  {bellStatus.bakuTimeFormatted} · {bellStatus.remainingFormatted}
                </div>
              </div>
            </div>

            {/* White Card: Tasks / Homeworks */}
            <div className="rounded-2xl border border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-3.5 flex items-center gap-3">
              <ProgressRing percent={homeworkProgress.pct} strokeColor="#5B6CF9" />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold text-[#1F2430] dark:text-white truncate">
                  {tr(lang, 'Tapşırıqlar', 'Задания', 'Homework')}
                </div>
                <div className="text-[11px] font-medium text-[#7A8296] dark:text-slate-400 mt-0.5">
                  {homeworkProgress.count}{' '}
                  {tr(lang, 'tapşırıq', 'заданий', 'tasks')}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#9AA3B5] shrink-0" />
            </div>

            {/* White Card: Notifications / Read Status */}
            <button
              type="button"
              onClick={() => setNotifOpen((p) => !p)}
              className="w-full text-left rounded-2xl border border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#1E273B] hover:border-[#D4DBFF] dark:hover:border-[#5B6CF9]/40 p-3.5 flex items-center gap-3 transition-colors"
            >
              <ProgressRing percent={readProgress} strokeColor="#F59E0B" />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold text-[#1F2430] dark:text-white truncate">
                  {t('notificationsTitle')}
                </div>
                <div className="text-[11px] font-medium text-[#7A8296] dark:text-slate-400 mt-0.5">
                  {unreadCount > 0
                    ? `${unreadCount} ${tr(lang, 'oxunmamış', 'новых', 'unread')}`
                    : tr(lang, 'Hamısı oxunub', 'Все прочитано', 'All read')}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#9AA3B5] shrink-0" />
            </button>
          </div>
        </aside>
      </div>

      {/* MOBILE SLIDE-OVER DRAWER (Soft White Academy Style) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-[280px] h-full bg-white dark:bg-[#182032] text-[#1F2430] dark:text-white flex flex-col justify-between overflow-hidden rounded-r-[28px] shadow-2xl"
            >
              <div className="min-h-0 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 px-5 py-5 border-b border-[#EEF0F6] dark:border-[#28324A] shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <RoleCabinetLogo role={currentUser?.role} size="sm" />
                    <div className="min-w-0 leading-tight">
                      <div className="font-display font-extrabold text-sm truncate">
                        {cabinetMeta.title}
                      </div>
                      <div className="text-[11px] font-semibold text-[#5B6CF9] dark:text-indigo-300 truncate">
                        147 THFL
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-2 rounded-xl text-[#7A8296] hover:bg-[#F7F8FC] dark:hover:bg-[#1E273B]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 min-h-0 px-3.5 py-4 space-y-1 overflow-y-auto custom-scrollbar">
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
                            className={`text-[11px] font-semibold uppercase tracking-wider text-[#9AA3B5] px-3.5 mb-1.5 ${
                              idx === 0 ? 'mt-1' : 'mt-5'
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
                          className={`w-full flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                            active
                              ? 'bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                              : 'text-[#7A8296] hover:bg-[#F7F8FC] dark:text-slate-300 dark:hover:bg-[#1E273B]'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon className="w-[18px] h-[18px] shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {badgeCount > 0 && (
                            <span className="inline-flex items-center justify-center rounded-xl bg-[#5B6CF9] px-2 py-0.5 text-[11px] font-bold text-white">
                              {badgeCount}
                            </span>
                          )}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 border-t border-[#EEF0F6] dark:border-[#28324A] space-y-2.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  {langs.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`flex-1 py-1.5 rounded-xl text-xs font-bold uppercase transition-colors ${
                        lang === code
                          ? 'bg-[#5B6CF9] text-white'
                          : 'bg-[#F7F8FC] text-[#7A8296] dark:bg-[#1E273B] dark:text-slate-300'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-[#7A8296] hover:bg-[#F7F8FC] dark:text-slate-300 dark:hover:bg-[#1E273B]"
                >
                  <Home className="w-4 h-4" />
                  <span>{t('navHome')}</span>
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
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
