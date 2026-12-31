import { useMemo, useState } from 'react';
import { AppLanguage } from '../../i18n/translations';
import { NotificationItem, SchoolState, SchoolUser } from '../../types/school';
import {
  JS_DAY_TO_SCHOOL_DAY,
  MONTH_NAMES,
  WEEKDAY_FULL,
  formatDateKey,
  getSeasonMeta,
  parseDateKey,
} from './calendarUtils';
import { CalendarCell, CalendarData, EventDots, SelectedDayDetails } from './types';

interface UseShellCalendarArgs {
  state: SchoolState;
  currentUser: SchoolUser | null;
  userNotifications: NotificationItem[];
  lang: AppLanguage;
  now: Date;
}

export function useShellCalendar({
  state,
  currentUser,
  userNotifications,
  lang,
  now,
}: UseShellCalendarArgs) {
  const [calOffset, setCalOffset] = useState(0);
  const [selectedDateStr, setSelectedDateStr] = useState<string>(() => formatDateKey(new Date()));

  const todayKey = formatDateKey(now);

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

  const eventDotsByDate = useMemo(() => {
    const dots: Record<string, EventDots> = {};
    const mark = (date: string | undefined, kind: 'exam' | 'homework' | 'activity') => {
      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      if (!dots[date]) dots[date] = { exam: false, homework: false, activity: false };
      dots[date][kind] = true;
    };
    const inClass = (cid?: string) =>
      userScope.isSchoolWide ||
      !cid ||
      userScope.classIds.length === 0 ||
      userScope.classIds.includes(cid);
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

    return dots;
  }, [state, currentUser, userScope, userNotifications]);

  const calendarData: CalendarData = useMemo(() => {
    const base = new Date(now.getFullYear(), now.getMonth() + calOffset, 1);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstDayJs = base.getDay();
    const startOffset = (firstDayJs + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();

    const cells: CalendarCell[] = [];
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

  const selectedDayDetails: SelectedDayDetails = useMemo(() => {
    const dt = parseDateKey(selectedDateStr);
    const weekdayName = WEEKDAY_FULL[lang][dt.getDay()];
    const schoolDay = JS_DAY_TO_SCHOOL_DAY[dt.getDay()];
    const season = getSeasonMeta(dt.getMonth(), lang);
    const dateFormatted = `${dt.getDate()} ${MONTH_NAMES[lang][dt.getMonth()]} ${dt.getFullYear()}`;

    const inClass = (cid?: string) =>
      userScope.isSchoolWide ||
      !cid ||
      userScope.classIds.length === 0 ||
      userScope.classIds.includes(cid);
    const inStudent = (sid?: string) =>
      userScope.isSchoolWide ||
      currentUser?.role === 'teacher' ||
      (sid ? userScope.childIds.includes(sid) : false);

    const exams = state.exams.filter((e) => e.date === selectedDateStr && inClass(e.classId));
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
      news,
      notifications,
      lessons,
      totalEvents,
    };
  }, [
    selectedDateStr,
    lang,
    state,
    currentUser,
    userScope,
    userNotifications,
    studentNameMap,
    classNameMap,
  ]);

  const jumpToSeason = (targetMonth: number) => {
    const newOffset =
      (calendarData.year - now.getFullYear()) * 12 + (targetMonth - now.getMonth());
    setCalOffset(newOffset);
  };

  const resetToToday = () => {
    setCalOffset(0);
    setSelectedDateStr(todayKey);
  };

  const handleSelectDate = (dateStr: string, monthOffset: -1 | 0 | 1 = 0) => {
    setSelectedDateStr(dateStr);
    if (monthOffset !== 0) {
      setCalOffset((p) => p + monthOffset);
    }
  };

  return {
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
  };
}
