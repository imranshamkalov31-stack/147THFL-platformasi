import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  BookOpenCheck,
  BrainCircuit,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  Home,
  Leaf,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Newspaper,
  ShieldCheck,
  Snowflake,
  Sprout,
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

const WEEKDAY_FULL: Record<AppLanguage, string[]> = {
  az: ['Bazar', 'Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə'],
  ru: ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

const JS_DAY_TO_SCHOOL_DAY: Record<number, string | null> = {
  0: null,
  1: 'Bazar ertəsi',
  2: 'Çərşənbə axşamı',
  3: 'Çərşənbə',
  4: 'Cümə axşamı',
  5: 'Cümə',
  6: 'Şənbə',
};

type SeasonKey = 'autumn' | 'winter' | 'spring' | 'summer';

interface SeasonMeta {
  key: SeasonKey;
  label: string;
  termLabel: string;
  targetMonth: number;
  Icon: React.ComponentType<{ className?: string }>;
  containerClass: string;
  badgeClass: string;
  activeBtnClass: string;
  accentDotClass: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

function getSeasonMeta(monthIndex: number, lang: AppLanguage): SeasonMeta {
  if (monthIndex === 8 || monthIndex === 9 || monthIndex === 10) {
    return {
      key: 'autumn',
      label: tr(lang, 'Payız', 'Осень', 'Autumn'),
      termLabel: tr(lang, 'I yarımil', 'I полугодие', 'Term I'),
      targetMonth: 8,
      Icon: Leaf,
      containerClass:
        'bg-[#FFF9F0] border-[#F4E1C3] dark:bg-amber-950/20 dark:border-amber-800/40',
      badgeClass:
        'bg-amber-100/90 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
      activeBtnClass:
        'bg-amber-500 text-white shadow-xs',
      accentDotClass: 'bg-amber-500',
    };
  }
  if (monthIndex === 11 || monthIndex === 0 || monthIndex === 1) {
    const termLabel =
      monthIndex === 11
        ? tr(lang, 'I yarımil sonu', 'Конец I полугодия', 'Late Term I')
        : monthIndex === 0
        ? tr(lang, 'Qış tətili / II yarımil', 'Зимние каникулы', 'Winter break')
        : tr(lang, 'II yarımil', 'II полугодие', 'Term II');
    return {
      key: 'winter',
      label: tr(lang, 'Qış', 'Зима', 'Winter'),
      termLabel,
      targetMonth: 0,
      Icon: Snowflake,
      containerClass:
        'bg-[#F2F7FF] border-[#D9E7FD] dark:bg-sky-950/25 dark:border-sky-800/40',
      badgeClass:
        'bg-sky-100/90 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
      activeBtnClass:
        'bg-sky-500 text-white shadow-xs',
      accentDotClass: 'bg-sky-500',
    };
  }
  if (monthIndex === 2 || monthIndex === 3 || monthIndex === 4) {
    return {
      key: 'spring',
      label: tr(lang, 'Yaz', 'Весна', 'Spring'),
      termLabel: tr(lang, 'II yarımil', 'II полугодие', 'Term II'),
      targetMonth: 2,
      Icon: Sprout,
      containerClass:
        'bg-[#F1FBF5] border-[#CDEED9] dark:bg-emerald-950/20 dark:border-emerald-800/40',
      badgeClass:
        'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
      activeBtnClass:
        'bg-emerald-500 text-white shadow-xs',
      accentDotClass: 'bg-emerald-500',
    };
  }
  return {
    key: 'summer',
    label: tr(lang, 'Yay', 'Лето', 'Summer'),
    termLabel: tr(lang, 'Yay tətili', 'Летние каникулы', 'Summer break'),
    targetMonth: 5,
    Icon: Sun,
    containerClass:
      'bg-[#FFF5F4] border-[#F8D9D5] dark:bg-rose-950/20 dark:border-rose-800/40',
    badgeClass:
      'bg-rose-100/90 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200',
    activeBtnClass:
      'bg-rose-500 text-white shadow-xs',
    accentDotClass: 'bg-rose-500',
  };
}

const SEASON_TABS: { key: SeasonKey; month: number }[] = [
  { key: 'autumn', month: 8 },
  { key: 'winter', month: 0 },
  { key: 'spring', month: 2 },
  { key: 'summer', month: 5 },
];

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
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mindAiOpen, setMindAiOpen] = useState(false);

  const [now, setNow] = useState<Date>(() => new Date());
  const [calOffset, setCalOffset] = useState(0);
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => formatDateKey(new Date()));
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

  const todayKey = formatDateKey(now);

  // Scope IDs used by the interactive calendar & day inspector
  const userScope = useMemo(() => {
    if (!currentUser) {
      return { childIds: [] as string[], classIds: [] as string[], isSchoolWide: false };
    }
    if (currentUser.role === 'admin') {
      return { childIds: [] as string[], classIds: [] as string[], isSchoolWide: true };
    }
    if (currentUser.role === 'student') {
      return {
        childIds: [currentUser.id],
        classIds: currentUser.classId ? [currentUser.classId] : [],
        isSchoolWide: false,
      };
    }
    if (currentUser.role === 'parent') {
      const children = state.users.filter(
        (u) =>
          u.role === 'student' &&
          !u.archived &&
          (u.parentId === currentUser.id || currentUser.childIds?.includes(u.id))
      );
      const classIds = Array.from(
        new Set(children.map((c) => c.classId).filter((v): v is string => Boolean(v)))
      );
      return {
        childIds: children.map((c) => c.id),
        classIds,
        isSchoolWide: false,
      };
    }
    const teacherClasses = new Set<string>();
    if (currentUser.homeroomClassId) teacherClasses.add(currentUser.homeroomClassId);
    (currentUser.teachingClassIds || []).forEach((cid) => teacherClasses.add(cid));
    return {
      childIds: [] as string[],
      classIds: Array.from(teacherClasses),
      isSchoolWide: false,
    };
  }, [currentUser, state.users]);

  const classNameMap = useMemo(() => {
    const map = new Map<string, string>();
    state.classes.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [state.classes]);

  const studentNameMap = useMemo(() => {
    const map = new Map<string, string>();
    state.users.forEach((u) => {
      if (u.role === 'student') map.set(u.id, u.fullName);
    });
    return map;
  }, [state.users]);

  // Precompute indicator dots per date for current user's scope
  const eventDotsByDate = useMemo(() => {
    const dots: Record<string, { exam: boolean; homework: boolean; activity: boolean }> = {};
    const mark = (date: string | undefined, kind: 'exam' | 'homework' | 'activity') => {
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      if (!dots[date]) dots[date] = { exam: false, homework: false, activity: false };
      dots[date][kind] = true;
    };
    const inClass = (cid?: string) =>
      userScope.isSchoolWide || !cid || userScope.classIds.length === 0 || userScope.classIds.includes(cid);
    const inStudent = (sid?: string) =>
      userScope.isSchoolWide ||
      currentUser?.role === 'teacher' ||
      (sid ? userScope.childIds.includes(sid) : false);

    state.exams.forEach((e) => {
      if (inClass(e.classId)) mark(e.date, 'exam');
    });
    state.homeworks.forEach((h) => {
      if (inClass(h.classId)) mark(h.dueDate, 'homework');
    });
    state.attendance.forEach((a) => {
      if (currentUser?.role === 'teacher' ? inClass(a.classId) : inStudent(a.studentId)) {
        mark(a.date, 'activity');
      }
    });
    state.grades.forEach((g) => {
      const relevant =
        currentUser?.role === 'teacher'
          ? inClass(g.classId) && (!currentUser.subject || g.subject === currentUser.subject)
          : inStudent(g.studentId);
      if (relevant) {
        g.dailyGrades.forEach((dg) => mark(dg.date, 'activity'));
      }
    });
    state.disciplineRecords.forEach((d) => {
      if (currentUser?.role === 'teacher' ? inClass(d.classId) : inStudent(d.studentId)) {
        mark(d.date, 'activity');
      }
    });
    state.news.forEach((n) => mark(n.date, 'activity'));
    userNotifications.forEach((n) => mark(n.date, 'activity'));
    if (currentUser?.role === 'admin' || currentUser?.role === 'parent') {
      state.directorAppointments.forEach((ap) => {
        if (currentUser.role === 'admin' || ap.parentId === currentUser.id) {
          mark(ap.preferredDate, 'activity');
        }
      });
    }
    if (currentUser?.role === 'admin' || currentUser?.role === 'teacher') {
      state.substitutions.forEach((s) => {
        if (
          currentUser.role === 'admin' ||
          s.absentTeacherId === currentUser.id ||
          s.substituteTeacherId === currentUser.id ||
          inClass(s.classId)
        ) {
          mark(s.date, 'activity');
        }
      });
    }

    return dots;
  }, [state, currentUser, userScope, userNotifications]);

  // Mini month calendar computation (Monday first) with full date keys & seasonality
  const calendarData = useMemo(() => {
    const base = new Date(now.getFullYear(), now.getMonth() + calOffset, 1);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstDayJs = base.getDay(); // 0=Sun..6=Sat
    const startOffset = (firstDayJs + 6) % 7; // 0=Mon..6=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells: {
      day: number;
      dateStr: string;
      currentMonth: boolean;
      monthOffset: -1 | 0 | 1;
      isToday: boolean;
    }[] = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const dNum = prevMonthDays - i;
      const dt = new Date(year, month - 1, dNum);
      const dk = formatDateKey(dt);
      cells.push({
        day: dNum,
        dateStr: dk,
        currentMonth: false,
        monthOffset: -1,
        isToday: dk === todayKey,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      const dk = formatDateKey(dt);
      cells.push({
        day: d,
        dateStr: dk,
        currentMonth: true,
        monthOffset: 0,
        isToday: dk === todayKey,
      });
    }
    const targetLen = startOffset + daysInMonth > 35 ? 42 : 35;
    let nextDay = 1;
    while (cells.length < targetLen) {
      const dt = new Date(year, month + 1, nextDay);
      const dk = formatDateKey(dt);
      cells.push({
        day: nextDay,
        dateStr: dk,
        currentMonth: false,
        monthOffset: 1,
        isToday: dk === todayKey,
      });
      nextDay++;
    }

    return {
      year,
      month,
      label: `${MONTH_NAMES[lang][month]} ${year}`,
      season: getSeasonMeta(month, lang),
      cells,
    };
  }, [now, calOffset, lang, todayKey]);

  // Role-scoped records for the currently selected date
  const selectedDayDetails = useMemo(() => {
    const dt = parseDateKey(selectedDateStr);
    const weekdayName = WEEKDAY_FULL[lang][dt.getDay()];
    const schoolDay = JS_DAY_TO_SCHOOL_DAY[dt.getDay()];
    const season = getSeasonMeta(dt.getMonth(), lang);
    const dateFormatted = `${dt.getDate()} ${MONTH_NAMES[lang][dt.getMonth()]} ${dt.getFullYear()}`;

    const inClass = (cid?: string) =>
      userScope.isSchoolWide || !cid || userScope.classIds.length === 0 || userScope.classIds.includes(cid);
    const inStudent = (sid?: string) =>
      userScope.isSchoolWide ||
      currentUser?.role === 'teacher' ||
      (sid ? userScope.childIds.includes(sid) : false);

    const exams = state.exams.filter(
      (e) => e.date === selectedDateStr && inClass(e.classId)
    );
    const homeworks = state.homeworks.filter(
      (h) => h.dueDate === selectedDateStr && inClass(h.classId)
    );

    const dailyGrades = state.grades.flatMap((g) => {
      const relevant =
        currentUser?.role === 'teacher'
          ? inClass(g.classId) && (!currentUser.subject || g.subject === currentUser.subject)
          : inStudent(g.studentId);
      if (!relevant) return [];
      return g.dailyGrades
        .filter((dg) => dg.date === selectedDateStr)
        .map((dg) => ({
          id: `${g.id}-${dg.id}`,
          subject: g.subject,
          studentName: studentNameMap.get(g.studentId) || '',
          className: classNameMap.get(g.classId) || '',
          value: dg.value,
          note: dg.note,
        }));
    });

    const attendance = state.attendance.filter(
      (a) =>
        a.date === selectedDateStr &&
        (currentUser?.role === 'teacher' ? inClass(a.classId) : inStudent(a.studentId))
    );

    const discipline = state.disciplineRecords.filter(
      (d) =>
        d.date === selectedDateStr &&
        (currentUser?.role === 'teacher' ? inClass(d.classId) : inStudent(d.studentId))
    );

    const appointments =
      currentUser?.role === 'admin' || currentUser?.role === 'parent'
        ? state.directorAppointments.filter(
            (ap) =>
              ap.preferredDate === selectedDateStr &&
              (currentUser.role === 'admin' || ap.parentId === currentUser.id)
          )
        : [];

    const substitutions =
      currentUser?.role === 'admin' || currentUser?.role === 'teacher'
        ? state.substitutions.filter(
            (s) =>
              s.date === selectedDateStr &&
              (currentUser.role === 'admin' ||
                s.absentTeacherId === currentUser.id ||
                s.substituteTeacherId === currentUser.id ||
                inClass(s.classId))
          )
        : [];

    const news = state.news.filter((n) => n.date === selectedDateStr);
    const notifications = userNotifications.filter((n) => n.date === selectedDateStr);

    const lessons = schoolDay
      ? state.timetables
          .filter((slot) => {
            if (slot.day !== schoolDay) return false;
            if (!currentUser || currentUser.role === 'admin') return false;
            if (currentUser.role === 'teacher') {
              return slot.teacherName === currentUser.fullName;
            }
            return inClass(slot.classId);
          })
          .sort((a, b) => a.period - b.period)
      : [];

    const totalEvents =
      exams.length +
      homeworks.length +
      dailyGrades.length +
      attendance.length +
      discipline.length +
      appointments.length +
      substitutions.length +
      news.length +
      notifications.length;

    return {
      dateFormatted,
      weekdayName,
      isSunday: dt.getDay() === 0,
      season,
      exams,
      homeworks,
      dailyGrades,
      attendance,
      discipline,
      appointments,
      substitutions,
      news,
      notifications,
      lessons,
      totalEvents,
    };
  }, [selectedDateStr, lang, state, currentUser, userScope, userNotifications, studentNameMap, classNameMap]);

  const jumpToSeason = (targetMonth: number) => {
    const newOffset =
      (calendarData.year - now.getFullYear()) * 12 + (targetMonth - now.getMonth());
    setCalOffset(newOffset);
  };

  const resetToToday = () => {
    setCalOffset(0);
    setSelectedDateStr(todayKey);
  };

  const openMindAi = () => {
    if (isAssessmentLockActive) {
      showToast(t('mindAiLockedTitle'), 'warning');
      return;
    }
    setMobileMenuOpen(false);
    setRightPanelOpen(false);
    setMindAiOpen(true);
  };

  // Pick a high-value secondary tab for the mobile bottom quick bar
  const mobileQuickSecondary = useMemo(() => {
    const preferredIds = ['diary', 'journal', 'users', 'grades', 'schedule', 'mySchedule', 'attendance', 'quiz', 'homeworks'];
    for (const pid of preferredIds) {
      const found = navItems.find((n) => n.id === pid && n.id !== navItems[0]?.id);
      if (found) return found;
    }
    return navItems.length > 1 ? navItems[1] : undefined;
  }, [navItems]);

  const primaryNavItem = navItems[0];

  return (
    <div className="academy-shell min-h-screen lg:h-screen lg:overflow-hidden print:h-auto print:overflow-visible bg-[#EBF0FA] text-[#1F2430] dark:bg-[#0F172A] dark:text-[#F8FAFC] p-0 lg:p-3">
      <div className="mx-auto max-w-[1640px] bg-white dark:bg-[#182032] lg:rounded-[28px] lg:shadow-[0_24px_64px_-28px_rgba(30,41,59,0.14)] border border-[#EEF0F6]/80 dark:border-[#28324A] flex min-h-screen lg:min-h-0 lg:h-[calc(100vh-1.5rem)] lg:overflow-hidden print:h-auto print:overflow-visible">
        {/* LEFT SOFT WHITE SIDEBAR (Always stays visible on desktop) */}
        <aside
          className={`no-print hidden lg:flex flex-col h-full shrink-0 border-r border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#182032] lg:rounded-l-[28px] transition-all duration-300 ${
            collapsed ? 'w-[76px]' : 'w-[228px]'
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
          <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 py-3 sm:py-4 bg-white/95 dark:bg-[#182032]/95 backdrop-blur-sm border-b border-[#EEF0F6] lg:border-b-0 dark:border-[#28324A] shrink-0">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t('openMenuLabel')}
                className="lg:hidden flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E8ECF5] text-[#1F2430] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-white shrink-0"
              >
                <Menu className="w-[18px] h-[18px]" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-2xl font-extrabold tracking-tight text-[#1F2430] dark:text-white truncate">
                  {activeNavItem?.label || cabinetMeta.title}
                </h1>
                <p className="text-[11px] font-medium text-[#7A8296] dark:text-slate-400 truncate sm:hidden">
                  {cabinetMeta.title} · 147 THFL
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Mobile/Tablet Calendar & Live Bell Drawer Button */}
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setRightPanelOpen(true);
                }}
                aria-label={tr(lang, 'Təqvim və canlı zəng', 'Календарь и звонок', 'Calendar & live bell')}
                title={tr(lang, 'Təqvim və canlı zəng', 'Календарь и звонок', 'Calendar & live bell')}
                className="xl:hidden relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl bg-[#ECEEFF]/70 border border-[#DCE1FF] text-[#4656E8] hover:bg-[#ECEEFF] dark:bg-[#222A42] dark:border-[#344063] dark:text-indigo-200 transition-colors"
              >
                <CalendarDays className="w-[17px] h-[17px]" />
                {selectedDayDetails.totalEvents > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#182032]" />
                )}
              </button>

              {/* Mobile Mind AI button */}
              <button
                type="button"
                onClick={openMindAi}
                title={isAssessmentLockActive ? t('mindAiLockedTitle') : t('mindAiBtn')}
                className={`lg:hidden flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl transition-colors ${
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
                  className="hidden sm:flex relative h-10 w-10 items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E8ECF5] text-[#5B6478] hover:text-[#5B6CF9] hover:border-[#D4DBFF] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300 dark:hover:text-indigo-300 transition-colors"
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
                  className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E8ECF5] text-[#5B6478] hover:text-[#5B6CF9] hover:border-[#D4DBFF] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300 dark:hover:text-indigo-300 transition-colors"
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
                    <div className="fixed left-3 right-3 top-[68px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-96 z-50 rounded-3xl border border-[#E8ECF5] bg-white shadow-[0_20px_50px_-20px_rgba(30,41,59,0.22)] dark:border-[#28324A] dark:bg-[#1E273B] overflow-hidden">
                      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-[#EEF0F6] dark:border-[#28324A]">
                        <span className="text-sm font-bold text-[#1F2430] dark:text-white">
                          {t('notificationsTitle')} ({unreadCount})
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B6CF9] dark:text-indigo-300 hover:underline"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            {t('markAllRead')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setNotifOpen(false)}
                            aria-label={tr(lang, 'Bağla', 'Закрыть', 'Close')}
                            className="sm:hidden p-1 rounded-lg text-[#7A8296] hover:bg-[#F7F8FC] dark:hover:bg-[#222A42]"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="max-h-[60vh] sm:max-h-80 overflow-y-auto divide-y divide-[#EEF0F6] dark:divide-[#28324A]">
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
                              className={`w-full text-left px-4 sm:px-5 py-3.5 hover:bg-[#F7F8FC] dark:hover:bg-[#222A42] transition-colors ${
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
                  </>
                )}
              </div>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl bg-[#F7F8FC] border border-[#E8ECF5] text-[#5B6478] hover:text-[#5B6CF9] hover:border-[#D4DBFF] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300 dark:hover:text-indigo-300 transition-colors"
              >
                {theme === 'light' ? <Moon className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" /> : <Sun className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />}
              </button>
            </div>
          </header>

          {/* Main Workspace Canvas */}
          <main className="@container flex-1 min-w-0 px-3 sm:px-6 pb-24 lg:pb-8 pt-2">
            {/* Compact Mobile/Tablet Live Bell & Seasonal Calendar Quick Strip */}
            <button
              type="button"
              onClick={() => setRightPanelOpen(true)}
              className="no-print xl:hidden w-full mb-4 rounded-2xl border border-[#DCE1FF] dark:border-[#344063] bg-gradient-to-r from-[#5B6CF9] to-[#4656E8] p-3 text-white flex items-center justify-between gap-3 shadow-[0_12px_24px_-14px_rgba(91,108,249,0.7)] text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 shrink-0">
                  <CalendarDays className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{bellStatus.headline}</div>
                  <div className="text-[11px] text-white/85 font-mono tabular-nums truncate">
                    {bellStatus.bakuTimeFormatted} · {selectedDayDetails.dateFormatted} · {selectedDayDetails.season.label}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-xl bg-white/20 px-2.5 py-1.5 text-[11px] font-bold shrink-0">
                {selectedDayDetails.totalEvents > 0 && (
                  <span className="font-mono">{selectedDayDetails.totalEvents}</span>
                )}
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
        <aside className="no-print hidden xl:flex flex-col w-[292px] shrink-0 lg:h-full lg:overflow-y-auto custom-scrollbar border-l border-[#EEF0F6] dark:border-[#28324A] p-4 gap-5 bg-white dark:bg-[#182032] lg:rounded-r-[28px]">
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

          {/* Interactive Seasonal Month Calendar + Selected Day Inspector */}
          <div className="space-y-3 pt-1">
            {(() => {
              const SeasonIcon = calendarData.season.Icon;
              const isNotToday = calOffset !== 0 || selectedDateStr !== todayKey;
              return (
                <div
                  className={`rounded-2xl border p-3 space-y-2.5 transition-colors duration-300 ${calendarData.season.containerClass}`}
                >
                  {/* Season + Term Header */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${calendarData.season.badgeClass}`}
                    >
                      <SeasonIcon className="w-3 h-3 shrink-0" />
                      <span>{calendarData.season.label}</span>
                      <span className="opacity-70">· {calendarData.season.termLabel}</span>
                    </span>
                    {isNotToday && (
                      <button
                        type="button"
                        onClick={resetToToday}
                        className="text-[10px] font-bold text-[#5B6CF9] hover:underline shrink-0"
                      >
                        {tr(lang, 'Bugün', 'Сегодня', 'Today')}
                      </button>
                    )}
                  </div>

                  {/* Quick Season Switcher */}
                  <div className="grid grid-cols-4 gap-1 bg-white/70 dark:bg-[#182032]/70 p-0.5 rounded-xl border border-black/5 dark:border-white/5">
                    {SEASON_TABS.map((tab) => {
                      const meta = getSeasonMeta(tab.month, lang);
                      const isActive = calendarData.season.key === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => jumpToSeason(tab.month)}
                          className={`rounded-lg py-1 text-[10px] font-bold transition-all ${
                            isActive
                              ? meta.activeBtnClass
                              : 'text-[#636B82] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
                          }`}
                        >
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Month Title + Prev/Next */}
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-sm font-bold text-[#1F2430] dark:text-white pl-1">
                      {calendarData.label}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCalOffset((p) => p - 1)}
                        aria-label={tr(lang, 'Əvvəlki ay', 'Предыдущий месяц', 'Previous month')}
                        className="flex h-7 w-7 items-center justify-center rounded-xl text-[#7A8296] hover:bg-white/80 hover:text-[#5B6CF9] dark:hover:bg-[#222A42] transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalOffset((p) => p + 1)}
                        aria-label={tr(lang, 'Növbəti ay', 'Следующий месяц', 'Next month')}
                        className="flex h-7 w-7 items-center justify-center rounded-xl text-[#7A8296] hover:bg-white/80 hover:text-[#5B6CF9] dark:hover:bg-[#222A42] transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Calendar Grid */}
                  <div className="grid grid-cols-7 gap-y-0.5 text-center">
                    {WEEKDAY_SHORT[lang].map((dayLabel) => (
                      <div
                        key={dayLabel}
                        className="text-[10px] font-semibold text-[#7A8296] dark:text-slate-400 pb-1"
                      >
                        {dayLabel}
                      </div>
                    ))}
                    {calendarData.cells.map((cell) => {
                      const isSelected = cell.dateStr === selectedDateStr;
                      const dots = eventDotsByDate[cell.dateStr];
                      return (
                        <div key={cell.dateStr} className="flex items-center justify-center h-9">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDateStr(cell.dateStr);
                              if (!cell.currentMonth) {
                                setCalOffset((p) => p + cell.monthOffset);
                              }
                            }}
                            title={cell.dateStr}
                            className={`relative flex flex-col items-center justify-center h-8 w-8 rounded-full text-xs font-semibold tabular-nums transition-all ${
                              isSelected
                                ? 'bg-[#5B6CF9] text-white shadow-[0_6px_14px_-4px_rgba(91,108,249,0.65)]'
                                : cell.isToday
                                ? 'ring-2 ring-[#5B6CF9]/60 bg-white/80 text-[#4656E8] dark:bg-[#222A42] dark:text-indigo-200'
                                : cell.currentMonth
                                ? 'text-[#1F2430] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-[#222A42]/80'
                                : 'text-[#B5BDD0] hover:bg-white/50 dark:text-slate-600 dark:hover:bg-[#222A42]/40'
                            }`}
                          >
                            <span className="leading-none">{cell.day}</span>
                            {dots && (
                              <span className="flex items-center gap-0.5 mt-0.5 h-1">
                                {dots.exam && (
                                  <span
                                    className={`h-1 w-1 rounded-full ${
                                      isSelected ? 'bg-rose-200' : 'bg-rose-500'
                                    }`}
                                  />
                                )}
                                {dots.homework && (
                                  <span
                                    className={`h-1 w-1 rounded-full ${
                                      isSelected ? 'bg-amber-200' : 'bg-[#5B6CF9]'
                                    }`}
                                  />
                                )}
                                {dots.activity && (
                                  <span
                                    className={`h-1 w-1 rounded-full ${
                                      isSelected ? 'bg-emerald-200' : 'bg-emerald-500'
                                    }`}
                                  />
                                )}
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Dot Legend */}
                  <div className="flex items-center justify-center gap-3 pt-1 text-[9.5px] font-medium text-[#7A8296] dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                      {tr(lang, 'İmtahan', 'Экзамен', 'Exam')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#5B6CF9]" />
                      {tr(lang, 'Tapşırıq', 'Задание', 'Task')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {tr(lang, 'Qeyd', 'Событие', 'Event')}
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Selected Day Details Panel */}
            <div className="rounded-2xl border border-[#EEF0F6] dark:border-[#28324A] bg-[#FAFBFD] dark:bg-[#1E273B]/70 p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1F2430] dark:text-white">
                    <CalendarDays className="w-3.5 h-3.5 text-[#5B6CF9] shrink-0" />
                    <span className="truncate">{selectedDayDetails.dateFormatted}</span>
                  </div>
                  <div className="text-[11px] font-medium text-[#7A8296] dark:text-slate-400 mt-0.5">
                    {selectedDayDetails.weekdayName} · {selectedDayDetails.season.label}
                  </div>
                </div>
                {selectedDayDetails.totalEvents > 0 && (
                  <span className="inline-flex items-center justify-center rounded-full bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200 px-2 py-0.5 text-[10px] font-bold shrink-0">
                    {selectedDayDetails.totalEvents}
                  </span>
                )}
              </div>

              <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
                {/* Exams */}
                {selectedDayDetails.exams.map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-xl border border-rose-200/80 dark:border-rose-800/40 bg-rose-50/70 dark:bg-rose-950/30 px-2.5 py-2 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-1 font-bold text-rose-700 dark:text-rose-300">
                      <span className="inline-flex items-center gap-1 truncate">
                        <FileText className="w-3 h-3 shrink-0" />
                        {ex.type}: {localizeSubject(ex.subject, lang)}
                      </span>
                      <span className="font-mono text-[10px] shrink-0">{ex.time}</span>
                    </div>
                    <div className="text-[#636B82] dark:text-slate-300 truncate mt-0.5">
                      {ex.title} {classNameMap.get(ex.classId) ? `· ${classNameMap.get(ex.classId)}` : ''} · {ex.room}
                    </div>
                  </div>
                ))}

                {/* Homeworks */}
                {selectedDayDetails.homeworks.map((hw) => (
                  <div
                    key={hw.id}
                    className="rounded-xl border border-[#DCE1FF] dark:border-indigo-800/40 bg-[#ECEEFF]/60 dark:bg-indigo-950/30 px-2.5 py-2 text-[11px]"
                  >
                    <div className="flex items-center gap-1 font-bold text-[#4656E8] dark:text-indigo-300 truncate">
                      <BookOpen className="w-3 h-3 shrink-0" />
                      <span className="truncate">{localizeSubject(hw.subject, lang)}</span>
                    </div>
                    <div className="text-[#1F2430] dark:text-slate-200 truncate mt-0.5">{hw.title}</div>
                  </div>
                ))}

                {/* Daily Grades */}
                {selectedDayDetails.dailyGrades.slice(0, 6).map((dg) => (
                  <div
                    key={dg.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1F2430] dark:text-white truncate">
                        {localizeSubject(dg.subject, lang)}
                      </div>
                      {(currentUser?.role !== 'student' && (dg.studentName || dg.className)) && (
                        <div className="text-[10px] text-[#7A8296] dark:text-slate-400 truncate">
                          {dg.studentName} {dg.className ? `(${dg.className})` : ''}
                        </div>
                      )}
                    </div>
                      <span className="inline-flex min-h-[24px] min-w-[24px] max-w-[115px] items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 font-bold text-[11px] px-1.5 truncate shrink-0">
                        {dg.value !== null && dg.value !== undefined
                          ? dg.value
                          : dg.note || '—'}
                      </span>
                  </div>
                ))}
                {selectedDayDetails.dailyGrades.length > 6 && (
                  <div className="text-[10px] text-center text-[#7A8296] dark:text-slate-400">
                    +{selectedDayDetails.dailyGrades.length - 6} {tr(lang, 'qiymət daha', 'оценок ещё', 'more grades')}
                  </div>
                )}

                {/* Attendance summary */}
                {selectedDayDetails.attendance.length > 0 && (() => {
                  const absentCount = selectedDayDetails.attendance.filter((a) => a.status === 'absent').length;
                  const excusedCount = selectedDayDetails.attendance.filter((a) => a.status === 'excused').length;
                  const presentCount = selectedDayDetails.attendance.filter((a) => a.status === 'present').length;
                  return (
                    <div className="rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-2 text-[11px]">
                      <div className="font-bold text-[#1F2430] dark:text-white mb-1">
                        {tr(lang, 'Davamiyyət', 'Посещаемость', 'Attendance')}
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                        <span className="rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 px-1.5 py-0.5">
                          {tr(lang, 'İştirak', 'Был', 'Present')}: {presentCount}
                        </span>
                        {absentCount > 0 && (
                          <span className="rounded-md bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 px-1.5 py-0.5">
                            {tr(lang, 'Qayıb', 'Пропуск', 'Absent')}: {absentCount}
                          </span>
                        )}
                        {excusedCount > 0 && (
                          <span className="rounded-md bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 px-1.5 py-0.5">
                            {tr(lang, 'İcazəli', 'Уваж.', 'Excused')}: {excusedCount}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Discipline / Praise */}
                {selectedDayDetails.discipline.map((d) => (
                  <div
                    key={d.id}
                    className={`rounded-xl border px-2.5 py-1.5 text-[11px] ${
                      d.type === 'İntizam'
                        ? 'border-amber-200 bg-amber-50/70 dark:border-amber-800/40 dark:bg-amber-950/30'
                        : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800/40 dark:bg-emerald-950/30'
                    }`}
                  >
                    <div className="flex items-center gap-1 font-bold text-[#1F2430] dark:text-white truncate">
                      <Award className="w-3 h-3 text-emerald-600 dark:text-emerald-300 shrink-0" />
                      <span className="truncate">{d.type}: {d.title}</span>
                    </div>
                    <div className="text-[10px] text-[#636B82] dark:text-slate-300 truncate">{d.studentName}</div>
                  </div>
                ))}

                {/* Director Appointments */}
                {selectedDayDetails.appointments.map((ap) => (
                  <div
                    key={ap.id}
                    className="rounded-xl border border-[#DCE1FF] dark:border-indigo-800/40 bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-1 font-bold text-[#1F2430] dark:text-white">
                      <span className="truncate">{tr(lang, 'Görüş', 'Встреча', 'Meeting')}: {ap.topic}</span>
                      <span className="font-mono text-[10px] text-[#5B6CF9] shrink-0">{ap.preferredTime}</span>
                    </div>
                    <div className="text-[10px] text-[#7A8296] dark:text-slate-400 truncate">
                      {ap.parentName} · {ap.status}
                    </div>
                  </div>
                ))}

                {/* Substitutions */}
                {selectedDayDetails.substitutions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-amber-200/80 dark:border-amber-800/40 bg-amber-50/50 dark:bg-amber-950/20 px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="font-bold text-amber-800 dark:text-amber-300 truncate">
                      {tr(lang, 'Əvəzləmə', 'Замена', 'Sub')}: {localizeSubject(s.subject, lang)} ({s.period}. {tr(lang, 'dərs', 'урок', 'per.')})
                    </div>
                    <div className="text-[10px] text-[#636B82] dark:text-slate-300 truncate">
                      {s.substituteTeacherName} · {classNameMap.get(s.classId) || ''}
                    </div>
                  </div>
                ))}

                {/* News & Notifications */}
                {selectedDayDetails.news.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="flex items-center gap-1 font-bold text-[#1F2430] dark:text-white truncate">
                      <Newspaper className="w-3 h-3 text-[#5B6CF9] shrink-0" />
                      <span className="truncate">{n.title}</span>
                    </div>
                    <div className="text-[10px] text-[#7A8296] dark:text-slate-400">{n.category}</div>
                  </div>
                ))}
                {selectedDayDetails.notifications.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="font-semibold text-[#1F2430] dark:text-white truncate">{n.title}</div>
                    <div className="text-[10px] text-[#7A8296] dark:text-slate-400 line-clamp-2">{n.message}</div>
                  </div>
                ))}

                {/* Timetable Preview for Selected Weekday */}
                {selectedDayDetails.lessons.length > 0 && (
                  <div className="pt-1 border-t border-[#E8ECF5] dark:border-[#28324A] space-y-1">
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#9AA3B5] dark:text-slate-400">
                      <Clock className="w-3 h-3" />
                      <span>{tr(lang, 'Həmin günün dərsləri', 'Уроки дня', 'Day schedule')}</span>
                    </div>
                    {selectedDayDetails.lessons.slice(0, 5).map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-lg bg-white/80 dark:bg-[#182032]/80"
                      >
                        <span className="truncate font-medium text-[#1F2430] dark:text-slate-200">
                          <span className="font-mono text-[#5B6CF9] mr-1">{slot.period}.</span>
                          {localizeSubject(slot.subject, lang)}
                        </span>
                        <span className="text-[10px] text-[#7A8296] dark:text-slate-400 shrink-0">
                          {slot.room}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Empty / Rest Day State */}
                {selectedDayDetails.totalEvents === 0 && selectedDayDetails.lessons.length === 0 && (
                  <div className="py-3 text-center text-[11px] text-[#7A8296] dark:text-slate-400">
                    {selectedDayDetails.isSunday
                      ? tr(lang, 'Bazar günü — istirahət günüdür', 'Воскресенье — выходной', 'Sunday — rest day')
                      : tr(lang, 'Bu tarix üçün əlavə qeyd yoxdur', 'На эту дату записей нет', 'No records for this date')}
                  </div>
                )}
              </div>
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
                <button
                  type="button"
                  onClick={openMindAi}
                  className={`w-full flex items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-bold transition-colors ${
                    isAssessmentLockActive
                      ? 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200 cursor-not-allowed'
                      : 'bg-[#ECEEFF] hover:bg-[#DFE3FF] text-[#4656E8] dark:bg-[#222A42] dark:text-indigo-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {isAssessmentLockActive ? (
                      <Lock className="w-4 h-4 shrink-0" />
                    ) : (
                      <BrainCircuit className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {isAssessmentLockActive ? t('mindAiLockedShort') : `Mind AI · ${t('mindAiBtn')}`}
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

      {/* MOBILE / TABLET RIGHT SLIDE-OVER (Profile, Seasonal Calendar, Day Inspector & Live Bell) */}
      <AnimatePresence>
        {rightPanelOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] xl:hidden flex justify-end"
            onClick={() => setRightPanelOpen(false)}
          >
            <motion.div
              initial={{ x: 340 }}
              animate={{ x: 0 }}
              exit={{ x: 340 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-[min(92vw,340px)] h-full bg-white dark:bg-[#182032] text-[#1F2430] dark:text-white flex flex-col overflow-y-auto custom-scrollbar rounded-l-[28px] shadow-2xl p-4 gap-5"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EEF0F6] dark:border-[#28324A] shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#ECEEFF] dark:bg-[#222A42] text-[#5B6CF9] dark:text-indigo-300 shrink-0">
                    <CabinetIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {currentUser?.fullName || cabinetMeta.title}
                    </div>
                    <div className="text-[11px] text-[#7A8296] dark:text-slate-400 truncate">
                      {userRoleDescriptor}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRightPanelOpen(false)}
                  aria-label={tr(lang, 'Bağla', 'Закрыть', 'Close')}
                  className="p-2 rounded-xl text-[#7A8296] hover:bg-[#F7F8FC] dark:hover:bg-[#1E273B] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Live Baku Bell Card */}
              <div className="rounded-2xl bg-[#5B6CF9] p-3.5 text-white flex items-center gap-3 shadow-[0_14px_28px_-14px_rgba(91,108,249,0.65)] shrink-0">
                <ProgressRing percent={bellStatus.progressPercent} inverted />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold truncate">{bellStatus.headline}</div>
                  <div className="text-[11px] text-white/85 font-mono tabular-nums mt-0.5 truncate">
                    {bellStatus.bakuTimeFormatted} · {bellStatus.remainingFormatted}
                  </div>
                </div>
              </div>

              {/* Interactive Seasonal Calendar */}
              {(() => {
                const SeasonIcon = calendarData.season.Icon;
                const isNotToday = calOffset !== 0 || selectedDateStr !== todayKey;
                return (
                  <div
                    className={`rounded-2xl border p-3 space-y-2.5 transition-colors duration-300 shrink-0 ${calendarData.season.containerClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${calendarData.season.badgeClass}`}
                      >
                        <SeasonIcon className="w-3 h-3 shrink-0" />
                        <span>{calendarData.season.label}</span>
                        <span className="opacity-70">· {calendarData.season.termLabel}</span>
                      </span>
                      {isNotToday && (
                        <button
                          type="button"
                          onClick={resetToToday}
                          className="text-[10px] font-bold text-[#5B6CF9] hover:underline shrink-0"
                        >
                          {tr(lang, 'Bugün', 'Сегодня', 'Today')}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-1 bg-white/70 dark:bg-[#182032]/70 p-0.5 rounded-xl border border-black/5 dark:border-white/5">
                      {SEASON_TABS.map((tab) => {
                        const meta = getSeasonMeta(tab.month, lang);
                        const isActive = calendarData.season.key === tab.key;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => jumpToSeason(tab.month)}
                            className={`rounded-lg py-1 text-[10px] font-bold transition-all ${
                              isActive
                                ? meta.activeBtnClass
                                : 'text-[#636B82] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
                            }`}
                          >
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-sm font-bold text-[#1F2430] dark:text-white pl-1">
                        {calendarData.label}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setCalOffset((p) => p - 1)}
                          aria-label={tr(lang, 'Əvvəlki ay', 'Предыдущий месяц', 'Previous month')}
                          className="flex h-7 w-7 items-center justify-center rounded-xl text-[#7A8296] hover:bg-white/80 hover:text-[#5B6CF9] dark:hover:bg-[#222A42] transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalOffset((p) => p + 1)}
                          aria-label={tr(lang, 'Növbəti ay', 'Следующий месяц', 'Next month')}
                          className="flex h-7 w-7 items-center justify-center rounded-xl text-[#7A8296] hover:bg-white/80 hover:text-[#5B6CF9] dark:hover:bg-[#222A42] transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-y-0.5 text-center">
                      {WEEKDAY_SHORT[lang].map((dayLabel) => (
                        <div
                          key={dayLabel}
                          className="text-[10px] font-semibold text-[#7A8296] dark:text-slate-400 pb-1"
                        >
                          {dayLabel}
                        </div>
                      ))}
                      {calendarData.cells.map((cell) => {
                        const isSelected = cell.dateStr === selectedDateStr;
                        const dots = eventDotsByDate[cell.dateStr];
                        return (
                          <div key={cell.dateStr} className="flex items-center justify-center h-9">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDateStr(cell.dateStr);
                                if (!cell.currentMonth) {
                                  setCalOffset((p) => p + cell.monthOffset);
                                }
                              }}
                              title={cell.dateStr}
                              className={`relative flex flex-col items-center justify-center h-8 w-8 rounded-full text-xs font-semibold tabular-nums transition-all ${
                                isSelected
                                  ? 'bg-[#5B6CF9] text-white shadow-[0_6px_14px_-4px_rgba(91,108,249,0.65)]'
                                  : cell.isToday
                                  ? 'ring-2 ring-[#5B6CF9]/60 bg-white/80 text-[#4656E8] dark:bg-[#222A42] dark:text-indigo-200'
                                  : cell.currentMonth
                                  ? 'text-[#1F2430] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-[#222A42]/80'
                                  : 'text-[#B5BDD0] hover:bg-white/50 dark:text-slate-600 dark:hover:bg-[#222A42]/40'
                              }`}
                            >
                              <span className="leading-none">{cell.day}</span>
                              {dots && (
                                <span className="flex items-center gap-0.5 mt-0.5 h-1">
                                  {dots.exam && (
                                    <span className={`h-1 w-1 rounded-full ${isSelected ? 'bg-rose-200' : 'bg-rose-500'}`} />
                                  )}
                                  {dots.homework && (
                                    <span className={`h-1 w-1 rounded-full ${isSelected ? 'bg-amber-200' : 'bg-[#5B6CF9]'}`} />
                                  )}
                                  {dots.activity && (
                                    <span className={`h-1 w-1 rounded-full ${isSelected ? 'bg-emerald-200' : 'bg-emerald-500'}`} />
                                  )}
                                </span>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-center gap-3 pt-1 text-[9.5px] font-medium text-[#7A8296] dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                        {tr(lang, 'İmtahan', 'Экзамен', 'Exam')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#5B6CF9]" />
                        {tr(lang, 'Tapşırıq', 'Задание', 'Task')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {tr(lang, 'Qeyd', 'Событие', 'Event')}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Selected Day Details */}
              <div className="rounded-2xl border border-[#EEF0F6] dark:border-[#28324A] bg-[#FAFBFD] dark:bg-[#1E273B]/70 p-3 space-y-2.5 shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1F2430] dark:text-white">
                      <CalendarDays className="w-3.5 h-3.5 text-[#5B6CF9] shrink-0" />
                      <span className="truncate">{selectedDayDetails.dateFormatted}</span>
                    </div>
                    <div className="text-[11px] font-medium text-[#7A8296] dark:text-slate-400 mt-0.5">
                      {selectedDayDetails.weekdayName} · {selectedDayDetails.season.label}
                    </div>
                  </div>
                  {selectedDayDetails.totalEvents > 0 && (
                    <span className="inline-flex items-center justify-center rounded-full bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200 px-2 py-0.5 text-[10px] font-bold shrink-0">
                      {selectedDayDetails.totalEvents}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  {selectedDayDetails.exams.map((ex) => (
                    <div
                      key={ex.id}
                      className="rounded-xl border border-rose-200/80 dark:border-rose-800/40 bg-rose-50/70 dark:bg-rose-950/30 px-2.5 py-2 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-1 font-bold text-rose-700 dark:text-rose-300">
                        <span className="truncate">{ex.type}: {localizeSubject(ex.subject, lang)}</span>
                        <span className="font-mono text-[10px] shrink-0">{ex.time}</span>
                      </div>
                      <div className="text-[#636B82] dark:text-slate-300 truncate mt-0.5">
                        {ex.title} {classNameMap.get(ex.classId) ? `· ${classNameMap.get(ex.classId)}` : ''} · {ex.room}
                      </div>
                    </div>
                  ))}
                  {selectedDayDetails.homeworks.map((hw) => (
                    <div
                      key={hw.id}
                      className="rounded-xl border border-[#DCE1FF] dark:border-indigo-800/40 bg-[#ECEEFF]/60 dark:bg-indigo-950/30 px-2.5 py-2 text-[11px]"
                    >
                      <div className="font-bold text-[#4656E8] dark:text-indigo-300 truncate">
                        {localizeSubject(hw.subject, lang)}
                      </div>
                      <div className="text-[#1F2430] dark:text-slate-200 truncate mt-0.5">{hw.title}</div>
                    </div>
                  ))}
                  {selectedDayDetails.dailyGrades.slice(0, 6).map((dg) => (
                    <div
                      key={dg.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#1F2430] dark:text-white truncate">
                          {localizeSubject(dg.subject, lang)}
                        </div>
                        {(currentUser?.role !== 'student' && (dg.studentName || dg.className)) && (
                          <div className="text-[10px] text-[#7A8296] dark:text-slate-400 truncate">
                            {dg.studentName} {dg.className ? `(${dg.className})` : ''}
                          </div>
                        )}
                      </div>
                      <span className="inline-flex min-h-[24px] min-w-[24px] max-w-[115px] items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 font-bold text-[11px] px-1.5 truncate shrink-0">
                        {dg.value !== null && dg.value !== undefined
                          ? dg.value
                          : dg.note || '—'}
                      </span>
                    </div>
                  ))}
                  {selectedDayDetails.attendance.length > 0 && (() => {
                    const absentCount = selectedDayDetails.attendance.filter((a) => a.status === 'absent').length;
                    const excusedCount = selectedDayDetails.attendance.filter((a) => a.status === 'excused').length;
                    const presentCount = selectedDayDetails.attendance.filter((a) => a.status === 'present').length;
                    return (
                      <div className="rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-2 text-[11px]">
                        <div className="font-bold text-[#1F2430] dark:text-white mb-1">
                          {tr(lang, 'Davamiyyət', 'Посещаемость', 'Attendance')}
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                          <span className="rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 px-1.5 py-0.5">
                            {tr(lang, 'İştirak', 'Был', 'Present')}: {presentCount}
                          </span>
                          {absentCount > 0 && (
                            <span className="rounded-md bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 px-1.5 py-0.5">
                              {tr(lang, 'Qayıb', 'Пропуск', 'Absent')}: {absentCount}
                            </span>
                          )}
                          {excusedCount > 0 && (
                            <span className="rounded-md bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 px-1.5 py-0.5">
                              {tr(lang, 'İcazəli', 'Уваж.', 'Excused')}: {excusedCount}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                  {selectedDayDetails.discipline.map((d) => (
                    <div
                      key={d.id}
                      className={`rounded-xl border px-2.5 py-1.5 text-[11px] ${
                        d.type === 'İntizam'
                          ? 'border-amber-200 bg-amber-50/70 dark:border-amber-800/40 dark:bg-amber-950/30'
                          : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800/40 dark:bg-emerald-950/30'
                      }`}
                    >
                      <div className="font-bold text-[#1F2430] dark:text-white truncate">
                        {d.type}: {d.title}
                      </div>
                      <div className="text-[10px] text-[#636B82] dark:text-slate-300 truncate">{d.studentName}</div>
                    </div>
                  ))}
                  {selectedDayDetails.appointments.map((ap) => (
                    <div
                      key={ap.id}
                      className="rounded-xl border border-[#DCE1FF] dark:border-indigo-800/40 bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-1 font-bold text-[#1F2430] dark:text-white">
                        <span className="truncate">{tr(lang, 'Görüş', 'Встреча', 'Meeting')}: {ap.topic}</span>
                        <span className="font-mono text-[10px] text-[#5B6CF9] shrink-0">{ap.preferredTime}</span>
                      </div>
                      <div className="text-[10px] text-[#7A8296] dark:text-slate-400 truncate">
                        {ap.parentName} · {ap.status}
                      </div>
                    </div>
                  ))}
                  {selectedDayDetails.substitutions.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-amber-200/80 dark:border-amber-800/40 bg-amber-50/50 dark:bg-amber-950/20 px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="font-bold text-amber-800 dark:text-amber-300 truncate">
                        {tr(lang, 'Əvəzləmə', 'Замена', 'Sub')}: {localizeSubject(s.subject, lang)} ({s.period}.)
                      </div>
                      <div className="text-[10px] text-[#636B82] dark:text-slate-300 truncate">
                        {s.substituteTeacherName} · {classNameMap.get(s.classId) || ''}
                      </div>
                    </div>
                  ))}
                  {selectedDayDetails.news.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="font-bold text-[#1F2430] dark:text-white truncate">{n.title}</div>
                      <div className="text-[10px] text-[#7A8296] dark:text-slate-400">{n.category}</div>
                    </div>
                  ))}
                  {selectedDayDetails.lessons.length > 0 && (
                    <div className="pt-1 border-t border-[#E8ECF5] dark:border-[#28324A] space-y-1">
                      <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#9AA3B5] dark:text-slate-400">
                        <Clock className="w-3 h-3" />
                        <span>{tr(lang, 'Həmin günün dərsləri', 'Уроки дня', 'Day schedule')}</span>
                      </div>
                      {selectedDayDetails.lessons.slice(0, 6).map((slot) => (
                        <div
                          key={slot.id}
                          className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-lg bg-white/80 dark:bg-[#182032]/80"
                        >
                          <span className="truncate font-medium text-[#1F2430] dark:text-slate-200">
                            <span className="font-mono text-[#5B6CF9] mr-1">{slot.period}.</span>
                            {localizeSubject(slot.subject, lang)}
                          </span>
                          <span className="text-[10px] text-[#7A8296] dark:text-slate-400 shrink-0">
                            {slot.room}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {selectedDayDetails.totalEvents === 0 && selectedDayDetails.lessons.length === 0 && (
                    <div className="py-3 text-center text-[11px] text-[#7A8296] dark:text-slate-400">
                      {selectedDayDetails.isSunday
                        ? tr(lang, 'Bazar günü — istirahət günüdür', 'Воскресенье — выходной', 'Sunday — rest day')
                        : tr(lang, 'Bu tarix üçün əlavə qeyd yoxdur', 'На эту дату записей нет', 'No records for this date')}
                    </div>
                  )}
                </div>
              </div>

              {/* Progress Cards */}
              <div className="space-y-2.5 shrink-0 pb-4">
                <div className="rounded-2xl border border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-3 flex items-center gap-3">
                  <ProgressRing percent={homeworkProgress.pct} strokeColor="#5B6CF9" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold truncate">
                      {tr(lang, 'Tapşırıqlar', 'Задания', 'Homework')}
                    </div>
                    <div className="text-[11px] font-medium text-[#7A8296] dark:text-slate-400 mt-0.5">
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
                  className="w-full text-left rounded-2xl border border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-3 flex items-center gap-3"
                >
                  <ProgressRing percent={readProgress} strokeColor="#F59E0B" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold truncate">{t('notificationsTitle')}</div>
                    <div className="text-[11px] font-medium text-[#7A8296] dark:text-slate-400 mt-0.5">
                      {unreadCount > 0
                        ? `${unreadCount} ${tr(lang, 'oxunmamış', 'новых', 'unread')}`
                        : tr(lang, 'Hamısı oxunub', 'Все прочитано', 'All read')}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#9AA3B5] shrink-0" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE BOTTOM QUICK NAVIGATION BAR */}
      <nav
        aria-label={tr(lang, 'Mobil naviqasiya', 'Мобильная навигация', 'Mobile navigation')}
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#182032]/95 backdrop-blur-md border-t border-[#EEF0F6] dark:border-[#28324A] px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-stretch justify-around gap-1 max-w-lg mx-auto">
          {primaryNavItem && (() => {
            const Icon = primaryNavItem.icon;
            const isActive = activeTab === primaryNavItem.id;
            return (
              <button
                type="button"
                onClick={() => onSelectTab(primaryNavItem.id)}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
                  isActive
                    ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                    : 'text-[#7A8296] dark:text-slate-400'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate max-w-full">{primaryNavItem.label}</span>
              </button>
            );
          })()}

          {mobileQuickSecondary && (() => {
            const Icon = mobileQuickSecondary.icon;
            const isActive = activeTab === mobileQuickSecondary.id;
            return (
              <button
                type="button"
                onClick={() => onSelectTab(mobileQuickSecondary.id)}
                className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
                  isActive
                    ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                    : 'text-[#7A8296] dark:text-slate-400'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate max-w-full">{mobileQuickSecondary.label}</span>
              </button>
            );
          })()}

          <button
            type="button"
            onClick={() => setRightPanelOpen(true)}
            className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
              rightPanelOpen
                ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                : 'text-[#7A8296] dark:text-slate-400'
            }`}
          >
            <CalendarDays className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate max-w-full">{tr(lang, 'Təqvim', 'Календарь', 'Calendar')}</span>
            {selectedDayDetails.totalEvents > 0 && (
              <span className="absolute top-1 right-[24%] h-2 w-2 rounded-full bg-emerald-500" />
            )}
          </button>

          {onOpenMessagesTab && (
            <button
              type="button"
              onClick={onOpenMessagesTab}
              className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
                activeTab === 'chat'
                  ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                  : 'text-[#7A8296] dark:text-slate-400'
              }`}
            >
              <MessageSquare className="w-[18px] h-[18px] shrink-0" />
              <span className="truncate max-w-full">{tr(lang, 'Mesajlar', 'Чаты', 'Chat')}</span>
              {unreadChatCount > 0 && (
                <span className="absolute top-0.5 right-[20%] flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#5B6CF9] px-1 text-[9px] font-bold text-white">
                  {unreadChatCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors min-w-0 ${
              mobileMenuOpen
                ? 'text-[#5B6CF9] bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                : 'text-[#7A8296] dark:text-slate-400'
            }`}
          >
            <Menu className="w-[18px] h-[18px] shrink-0" />
            <span className="truncate max-w-full">{tr(lang, 'Menyu', 'Меню', 'Menu')}</span>
          </button>
        </div>
      </nav>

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
