import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { localizeDay, localizeSubject, tr } from '../i18n/localize';
import { DailyGrade, DayOfWeek, GradeRecord } from '../types/school';
import { DAYS_OF_WEEK, getGradeColorClasses } from '../utils/grading';

interface DailyDiaryPanelProps {
  mode: 'teacher' | 'student' | 'parent';
  studentId?: string;
  classId?: string;
  initialSubject?: string;
  onClassChange?: (classId: string) => void;
}

const MONTH_SHORT: Record<AppLanguage, string[]> = {
  az: ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'İyn', 'İyl', 'Avq', 'Sen', 'Okt', 'Noy', 'Dek'],
  ru: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

const DAY_SHORT: Record<AppLanguage, string[]> = {
  az: ['B.e', 'Ç.a', 'Çər', 'C.a', 'Cüm', 'Şən'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

const QUICK_NOTE_CHIPS: Record<AppLanguage, string[]> = {
  az: ['Əla', 'Yaxşı', 'Fəal oldu', 'Tapşırıq tamdır', 'Tapşırıq yoxdur', 'Diqqətli ol'],
  ru: ['Отлично', 'Хорошо', 'Активно работал', 'Д/З готово', 'Нет Д/З', 'Будь внимателен'],
  en: ['Excellent', 'Good', 'Active', 'Homework done', 'No homework', 'Needs focus'],
};

const QUICK_NUMERIC_GRADES = [5, 4, 3, 2] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function getMondayOfWeek(offsetWeeks: number): Date {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const jsDay = d.getDay(); // 0=Sun..6=Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  d.setDate(d.getDate() + diffToMonday + offsetWeeks * 7);
  return d;
}

function formatShortDate(date: Date, lang: AppLanguage): string {
  return `${date.getDate()} ${MONTH_SHORT[lang][date.getMonth()]}`;
}

function getTodaySchoolDayIndex(): number {
  const jsDay = new Date().getDay();
  if (jsDay >= 1 && jsDay <= 6) return jsDay - 1;
  return 0; // On Sunday default to Monday
}

function formatEntryBadgeText(dg: DailyGrade): string {
  if (dg.value !== null && dg.value !== undefined && dg.note) {
    return `${dg.value} · ${dg.note}`;
  }
  if (dg.value !== null && dg.value !== undefined) {
    return String(dg.value);
  }
  return dg.note || '';
}

interface DiaryEntryWithRecord extends DailyGrade {
  gradeRecordId: string;
  subject: string;
  studentId: string;
}

export const DailyDiaryPanel: React.FC<DailyDiaryPanelProps> = ({
  mode,
  studentId,
  classId: propClassId,
  initialSubject,
  onClassChange,
}) => {
  const {
    state,
    currentUser,
    lang,
    addDailyGrade,
    updateDailyGrade,
    deleteDailyGrade,
    showToast,
  } = useSchool();

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(() => getTodaySchoolDayIndex());
  const [teacherView, setTeacherView] = useState<'day' | 'week'>('day');
  const [studentView, setStudentView] = useState<'week' | 'day'>('week');

  // Teacher selection state
  const [internalClassId, setInternalClassId] = useState<string>(
    () =>
      propClassId ||
      currentUser?.homeroomClassId ||
      currentUser?.teachingClassIds?.[0] ||
      state.classes[0]?.id ||
      ''
  );
  const activeClassId = mode === 'teacher' ? (propClassId || internalClassId) : (propClassId || '');
  const teacherLockedSubject =
    mode === 'teacher' && currentUser?.role === 'teacher'
      ? (currentUser.subject || '').trim()
      : '';
  const [selectedSubject, setSelectedSubject] = useState<string>(
    () => teacherLockedSubject || initialSubject || currentUser?.subject || 'Riyaziyyat'
  );
  const activeSubject = teacherLockedSubject || selectedSubject;
  const [selectedPeriod, setSelectedPeriod] = useState<number | undefined>(undefined);
  const [studentSearch, setStudentSearch] = useState('');

  // Drafts per student: numeric string (can be empty) + text note (can be empty)
  const [drafts, setDrafts] = useState<Record<string, { num: string; note: string }>>({});

  // Editing an existing entry
  const [editingEntry, setEditingEntry] = useState<{
    gradeRecordId: string;
    dailyGradeId: string;
    num: string;
    note: string;
  } | null>(null);

  const todayKey = useMemo(() => formatDateKey(new Date()), []);

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(weekOffset);
    return DAYS_OF_WEEK.map((dayName, idx) => {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + idx);
      const dateStr = formatDateKey(dt);
      return {
        idx,
        dayName,
        shortLabel: DAY_SHORT[lang][idx],
        date: dt,
        dateStr,
        shortDate: formatShortDate(dt, lang),
        isToday: dateStr === todayKey,
      };
    });
  }, [weekOffset, lang, todayKey]);

  const activeDay = weekDays[selectedDayIdx] || weekDays[0];

  const weekRangeLabel = `${weekDays[0].shortDate} – ${weekDays[5].shortDate}, ${weekDays[5].date.getFullYear()}`;

  const bellTimeMap = useMemo(() => {
    const m = new Map<number, string>();
    state.bellSchedule.forEach((b) => m.set(b.period, `${b.start}–${b.end}`));
    return m;
  }, [state.bellSchedule]);

  const allSubjects = useMemo(() => {
    if (teacherLockedSubject) return [teacherLockedSubject];
    const set = new Set<string>();
    if (currentUser?.subject) set.add(currentUser.subject);
    state.timetables.forEach((t) => {
      if (!activeClassId || t.classId === activeClassId) set.add(t.subject);
    });
    state.grades.forEach((g) => {
      if (!activeClassId || g.classId === activeClassId) set.add(g.subject);
    });
    if (activeSubject) set.add(activeSubject);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'az'));
  }, [teacherLockedSubject, currentUser?.subject, state.timetables, state.grades, activeClassId, activeSubject]);

  const classStudents = useMemo(() => {
    if (mode !== 'teacher') return [];
    const list = state.users.filter(
      (u) => u.role === 'student' && !u.archived && u.classId === activeClassId
    );
    const q = studentSearch.trim().toLowerCase();
    return list
      .filter((s) => !q || s.fullName.toLowerCase().includes(q))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'az'));
  }, [mode, state.users, activeClassId, studentSearch]);

  const timetableByDay = useMemo(() => {
    const map: Record<DayOfWeek, typeof state.timetables> = {
      'Bazar ertəsi': [],
      'Çərşənbə axşamı': [],
      'Çərşənbə': [],
      'Cümə axşamı': [],
      'Cümə': [],
      'Şənbə': [],
    };
    state.timetables
      .filter((slot) => slot.classId === activeClassId)
      .forEach((slot) => {
        if (map[slot.day]) map[slot.day].push(slot);
      });
    DAYS_OF_WEEK.forEach((d) => map[d].sort((a, b) => a.period - b.period));
    return map;
  }, [state.timetables, activeClassId]);

  const activeDayLessons = timetableByDay[activeDay.dayName] || [];

  // Flatten daily grades for teacher (scoped to class & week) or student (scoped to studentId & week)
  const weekDateSet = useMemo(() => new Set(weekDays.map((d) => d.dateStr)), [weekDays]);

  const scopedEntriesForWeek = useMemo(() => {
    const list: DiaryEntryWithRecord[] = [];
    state.grades.forEach((g: GradeRecord) => {
      if (mode === 'teacher') {
        if (g.classId !== activeClassId) return;
      } else {
        if (!studentId || g.studentId !== studentId) return;
      }
      g.dailyGrades.forEach((dg) => {
        if (!weekDateSet.has(dg.date)) return;
        list.push({
          ...dg,
          gradeRecordId: g.id,
          subject: g.subject,
          studentId: g.studentId,
        });
      });
    });
    return list;
  }, [state.grades, mode, activeClassId, studentId, weekDateSet]);

  const handleSelectClass = (nextClassId: string) => {
    setInternalClassId(nextClassId);
    onClassChange?.(nextClassId);
    setSelectedPeriod(undefined);
    setDrafts({});
    setEditingEntry(null);
  };

  const getDraft = (stId: string) => drafts[stId] || { num: '', note: '' };

  const setDraftField = (stId: string, patch: Partial<{ num: string; note: string }>) => {
    setDrafts((prev) => ({
      ...prev,
      [stId]: { ...(prev[stId] || { num: '', note: '' }), ...patch },
    }));
  };

  const handleSaveEntry = (stId: string) => {
    if (!activeClassId || !selectedSubject) {
      showToast(tr(lang, 'Sinif və fənn seçin.', 'Выберите класс и предмет.', 'Select class and subject.'), 'warning');
      return;
    }
    const d = getDraft(stId);
    const numRaw = d.num.trim();
    const noteClean = d.note.trim();

    let parsedNum: number | null = null;
    if (numRaw !== '') {
      const n = Number(numRaw);
      if (Number.isNaN(n) || n < 0 || n > 100) {
        showToast(
          tr(lang, 'Rəqəmli qiymət 0–100 arası olmalıdır.', 'Оценка должна быть от 0 до 100.', 'Numeric grade must be 0–100.'),
          'error'
        );
        return;
      }
      parsedNum = Math.round(n * 10) / 10;
    }

    if (parsedNum === null && !noteClean) {
      showToast(
        tr(lang, 'Qiymət (rəqəm) və ya yazı qeydi daxil edin.', 'Введите оценку (число) или текст.', 'Enter a numeric grade or text note.'),
        'warning'
      );
      return;
    }

    addDailyGrade(stId, activeClassId, activeSubject, parsedNum, noteClean || undefined, {
      date: activeDay.dateStr,
      period: selectedPeriod,
    });
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[stId];
      return next;
    });
  };

  const handleSaveEdit = () => {
    if (!editingEntry) return;
    const numRaw = editingEntry.num.trim();
    const noteClean = editingEntry.note.trim();
    let parsedNum: number | null = null;
    if (numRaw !== '') {
      const n = Number(numRaw);
      if (Number.isNaN(n) || n < 0 || n > 100) {
        showToast(
          tr(lang, 'Rəqəmli qiymət 0–100 arası olmalıdır.', 'Оценка должна быть от 0 до 100.', 'Numeric grade must be 0–100.'),
          'error'
        );
        return;
      }
      parsedNum = Math.round(n * 10) / 10;
    }
    if (parsedNum === null && !noteClean) {
      showToast(
        tr(lang, 'Qiymət və ya yazı qeydi boş ola bilməz.', 'Запись не может быть пустой.', 'Entry cannot be empty.'),
        'warning'
      );
      return;
    }
    updateDailyGrade(editingEntry.gradeRecordId, editingEntry.dailyGradeId, {
      value: parsedNum,
      note: noteClean || undefined,
    });
    setEditingEntry(null);
  };

  const weekControls = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-1 gap-1">
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w - 1)}
          aria-label={tr(lang, 'Əvvəlki həftə', 'Предыдущая неделя', 'Previous week')}
          className="h-8 w-8 rounded-xl inline-flex items-center justify-center text-[#636B82] hover:text-[#5B6CF9] hover:bg-[#ECEEFF]/60 dark:hover:bg-[#222A42] transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="px-2 text-xs font-bold text-[#1F2430] dark:text-white whitespace-nowrap tabular-nums">
          {weekRangeLabel}
        </span>
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w + 1)}
          aria-label={tr(lang, 'Növbəti həftə', 'Следующая неделя', 'Next week')}
          className="h-8 w-8 rounded-xl inline-flex items-center justify-center text-[#636B82] hover:text-[#5B6CF9] hover:bg-[#ECEEFF]/60 dark:hover:bg-[#222A42] transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      {weekOffset !== 0 && (
        <button
          type="button"
          onClick={() => {
            setWeekOffset(0);
            setSelectedDayIdx(getTodaySchoolDayIndex());
          }}
          className="px-3 py-2 rounded-xl bg-[#ECEEFF] text-[#4656E8] dark:bg-[#222A42] dark:text-indigo-200 text-xs font-bold hover:opacity-90 transition-opacity"
        >
          {tr(lang, 'Bu həftə', 'Эта неделя', 'This week')}
        </button>
      )}
    </div>
  );

  // ==========================
  // STUDENT / PARENT VIEW
  // ==========================
  if (mode === 'student' || mode === 'parent') {
    const className = state.classes.find((c) => c.id === activeClassId)?.name || '';
    const daysToRender = studentView === 'week' ? weekDays : [activeDay];

    return (
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col @2xl:flex-row @2xl:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#5B6CF9] shrink-0" />
              <span>
                {mode === 'student'
                  ? tr(lang, 'Mənim gündəliyim', 'Мой дневник', 'My diary')
                  : tr(lang, 'Şagirdin gündəliyi', 'Дневник ученика', 'Student diary')}
                {className ? ` · ${className}` : ''}
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-[#7A8296] dark:text-slate-400 mt-0.5">
              {tr(
                lang,
                'Hər günün dərs cədvəli, rəqəmli və yazılı müəllim qiymətləri, ev tapşırıqları.',
                'Расписание каждого дня, числовые и текстовые оценки учителя, домашние задания.',
                'Daily lesson schedule, numeric and written teacher feedback, and homework.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {weekControls}
            <div className="inline-flex rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-1 gap-1">
              <button
                type="button"
                onClick={() => setStudentView('week')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  studentView === 'week'
                    ? 'bg-[#5B6CF9] text-white'
                    : 'text-[#636B82] dark:text-slate-300 hover:bg-[#F7F8FC] dark:hover:bg-[#222A42]'
                }`}
              >
                {tr(lang, 'Həftə', 'Неделя', 'Week')}
              </button>
              <button
                type="button"
                onClick={() => setStudentView('day')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  studentView === 'day'
                    ? 'bg-[#5B6CF9] text-white'
                    : 'text-[#636B82] dark:text-slate-300 hover:bg-[#F7F8FC] dark:hover:bg-[#222A42]'
                }`}
              >
                {tr(lang, 'Günlük', 'По дням', 'Day')}
              </button>
            </div>
          </div>
        </div>

        {/* Mon–Sat Day Tabs (shown in Day view, or as quick jump pills) */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {weekDays.map((day) => {
            const count = scopedEntriesForWeek.filter((e) => e.date === day.dateStr).length;
            const lessonsCount = (timetableByDay[day.dayName] || []).length;
            const isSelected = selectedDayIdx === day.idx;
            return (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => {
                  setSelectedDayIdx(day.idx);
                  if (studentView === 'week') setStudentView('day');
                }}
                className={`rounded-2xl border p-2.5 text-left transition-all ${
                  isSelected && studentView === 'day'
                    ? 'bg-[#5B6CF9] text-white border-[#5B6CF9] shadow-sm'
                    : day.isToday
                    ? 'bg-[#ECEEFF]/60 dark:bg-[#5B6CF9]/15 border-[#5B6CF9]/50 text-[#1F2430] dark:text-white'
                    : 'bg-white dark:bg-[#1E273B] border-[#E8ECF5] dark:border-[#28324A] hover:border-[#C7D2FE]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] font-bold uppercase ${
                      isSelected && studentView === 'day'
                        ? 'text-white/90'
                        : 'text-[#7A8296] dark:text-slate-400'
                    }`}
                  >
                    {day.shortLabel}
                  </span>
                  {count > 0 && (
                    <span
                      className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold ${
                        isSelected && studentView === 'day'
                          ? 'bg-white text-[#5B6CF9]'
                          : 'bg-emerald-500 text-white'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </div>
                <div className="text-sm font-bold mt-0.5">{day.shortDate}</div>
                <div
                  className={`text-[10px] mt-0.5 ${
                    isSelected && studentView === 'day'
                      ? 'text-white/80'
                      : 'text-[#9AA3B5] dark:text-slate-500'
                  }`}
                >
                  {lessonsCount} {tr(lang, 'dərs', 'ур.', 'les.')}
                </div>
              </button>
            );
          })}
        </div>

        {/* Diary Day Cards */}
        <div className={studentView === 'week' ? 'grid grid-cols-1 @3xl:grid-cols-2 gap-4' : 'space-y-4'}>
          {daysToRender.map((day) => {
            const lessons = timetableByDay[day.dayName] || [];
            const dayEntries = scopedEntriesForWeek.filter((e) => e.date === day.dateStr);
            const dayHomeworks = state.homeworks.filter(
              (h) => h.classId === activeClassId && h.dueDate === day.dateStr
            );
            const dayAttendance = state.attendance.filter(
              (a) => a.studentId === studentId && a.date === day.dateStr
            );

            // Track which entries matched a timetable lesson
            const matchedEntryIds = new Set<string>();

            return (
              <div
                key={day.dateStr}
                className={`rounded-2xl border bg-white dark:bg-[#1E273B] overflow-hidden ${
                  day.isToday
                    ? 'border-[#5B6CF9]/60 ring-2 ring-[#5B6CF9]/10'
                    : 'border-[#E8ECF5] dark:border-[#28324A]'
                }`}
              >
                {/* Day Card Header */}
                <div
                  className={`px-4 py-3 flex items-center justify-between gap-2 border-b border-[#EEF0F6] dark:border-[#28324A] ${
                    day.isToday
                      ? 'bg-[#ECEEFF]/70 dark:bg-[#5B6CF9]/20'
                      : 'bg-[#F8FAFD] dark:bg-[#182032]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CalendarDays className="w-4 h-4 text-[#5B6CF9] shrink-0" />
                    <span className="font-display font-bold text-sm text-[#1F2430] dark:text-white truncate">
                      {localizeDay(day.dayName, lang)}
                    </span>
                    <span className="text-xs text-[#7A8296] dark:text-slate-400 shrink-0">
                      {day.shortDate}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {day.isToday && (
                      <span className="rounded-lg bg-[#5B6CF9] text-white px-2 py-0.5 text-[10px] font-bold">
                        {tr(lang, 'Bugün', 'Сегодня', 'Today')}
                      </span>
                    )}
                    {dayEntries.length > 0 && (
                      <span className="rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                        {dayEntries.length} {tr(lang, 'qeyd', 'зап.', 'note')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Lessons Rows */}
                <div className="divide-y divide-[#F1F3F8] dark:divide-[#28324A]">
                  {lessons.length === 0 ? (
                    <div className="px-4 py-5 text-xs text-[#9AA3B5] text-center">
                      {tr(lang, 'Bu gün üçün dərs cədvəli boşdur.', 'На этот день расписание пусто.', 'No lessons scheduled for this day.')}
                    </div>
                  ) : (
                    lessons.map((slot) => {
                      const slotGrades = dayEntries.filter((e) => {
                        const subjMatch = e.subject.toLowerCase() === slot.subject.toLowerCase();
                        if (!subjMatch) return false;
                        if (e.period !== undefined && e.period !== slot.period) return false;
                        matchedEntryIds.add(e.id);
                        return true;
                      });
                      const slotHw = dayHomeworks.filter(
                        (h) => h.subject.toLowerCase() === slot.subject.toLowerCase()
                      );
                      const slotAtt = dayAttendance.find(
                        (a) =>
                          a.period === slot.period ||
                          a.subject.toLowerCase() === slot.subject.toLowerCase()
                      );

                      return (
                        <div key={slot.id} className="px-4 py-3 space-y-2 hover:bg-[#FAFBFD] dark:hover:bg-[#222A42]/40 transition-colors">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#ECEEFF] dark:bg-[#222A42] text-[#4656E8] dark:text-indigo-200 text-xs font-bold shrink-0 mt-0.5">
                                {slot.period}
                              </span>
                              <div className="min-w-0">
                                <div className="font-semibold text-sm text-[#1F2430] dark:text-white truncate">
                                  {localizeSubject(slot.subject, lang)}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#7A8296] dark:text-slate-400">
                                  {bellTimeMap.get(slot.period) && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <Clock className="w-3 h-3" />
                                      {bellTimeMap.get(slot.period)}
                                    </span>
                                  )}
                                  <span>· {slot.room}</span>
                                  <span className="truncate">· {slot.teacherName}</span>
                                </div>
                              </div>
                            </div>

                            {slotAtt && (
                              <span
                                className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                                  slotAtt.status === 'present'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                    : slotAtt.status === 'excused'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                                }`}
                              >
                                {slotAtt.status === 'present'
                                  ? tr(lang, 'İştirak', 'Был', 'Present')
                                  : slotAtt.status === 'excused'
                                  ? tr(lang, 'İcazəli', 'Уваж.', 'Excused')
                                  : tr(lang, 'Qayıb', 'Н/Б', 'Absent')}
                              </span>
                            )}
                          </div>

                          {/* Grades / Written Teacher Feedback */}
                          {slotGrades.length > 0 && (
                            <div className="pl-8 flex flex-wrap gap-1.5">
                              {slotGrades.map((dg) => (
                                <span
                                  key={dg.id}
                                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold ${getGradeColorClasses(
                                    dg.value
                                  )}`}
                                >
                                  {dg.value !== null && dg.value !== undefined && (
                                    <span className="tabular-nums">{dg.value}</span>
                                  )}
                                  {dg.note && (
                                    <span className="font-semibold inline-flex items-center gap-1">
                                      {dg.value === null && <MessageSquareText className="w-3 h-3 shrink-0" />}
                                      {dg.note}
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* Homework due on that day */}
                          {slotHw.map((hw) => (
                            <div
                              key={hw.id}
                              className="ml-8 rounded-xl bg-[#F7F8FC] dark:bg-[#151C2C] border border-[#E8ECF5] dark:border-[#28324A] px-2.5 py-1.5 text-[11px] text-[#475569] dark:text-slate-300"
                            >
                              <span className="font-bold text-[#5B6CF9] dark:text-indigo-300 mr-1">
                                {tr(lang, 'Ev tapşırığı:', 'Д/З:', 'HW:')}
                              </span>
                              {hw.title}
                            </div>
                          ))}
                        </div>
                      );
                    })
                  )}

                  {/* Extra grades on that date that didn't match a timetable slot */}
                  {(() => {
                    const unmatched = dayEntries.filter((e) => !matchedEntryIds.has(e.id));
                    if (unmatched.length === 0) return null;
                    return (
                      <div className="px-4 py-3 bg-[#FAFBFD] dark:bg-[#151C2C]/60 space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#9AA3B5]">
                          {tr(lang, 'Əlavə gündəlik qeydlər', 'Дополнительные записи', 'Additional daily notes')}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {unmatched.map((dg) => (
                            <span
                              key={dg.id}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold ${getGradeColorClasses(
                                dg.value
                              )}`}
                            >
                              <span className="opacity-80">{localizeSubject(dg.subject, lang)}:</span>
                              {dg.value !== null && dg.value !== undefined && (
                                <span className="">{dg.value}</span>
                              )}
                              {dg.note && <span className="font-semibold">{dg.note}</span>}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ==========================
  // TEACHER VIEW
  // ==========================
  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col @2xl:flex-row @2xl:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#5B6CF9] shrink-0" />
            <span>{tr(lang, 'Gündəlik qiymətləndirmə', 'Ежедневный дневник', 'Daily diary')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#7A8296] dark:text-slate-400 mt-0.5">
            {tr(
              lang,
              'Günü və dərsi seçib şagirdə rəqəm, yazı və ya hər ikisi ilə qiymət yazın.',
              'Выберите день и урок, чтобы поставить оценку числом, текстом или вместе.',
              'Choose a day and lesson to enter grades as a number, text note, or both.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {weekControls}
          <div className="inline-flex rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-1 gap-1">
            <button
              type="button"
              onClick={() => setTeacherView('day')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                teacherView === 'day'
                  ? 'bg-[#5B6CF9] text-white'
                  : 'text-[#636B82] dark:text-slate-300 hover:bg-[#F7F8FC] dark:hover:bg-[#222A42]'
              }`}
            >
              {tr(lang, 'Günlük yaz', 'По дням', 'Daily entry')}
            </button>
            <button
              type="button"
              onClick={() => setTeacherView('week')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                teacherView === 'week'
                  ? 'bg-[#5B6CF9] text-white'
                  : 'text-[#636B82] dark:text-slate-300 hover:bg-[#F7F8FC] dark:hover:bg-[#222A42]'
              }`}
            >
              {tr(lang, 'Həftəlik xülasə', 'Сводка недели', 'Weekly summary')}
            </button>
          </div>
        </div>
      </div>

      {/* Class & Subject Selector Bar */}
      <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-3.5 sm:p-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[140px] flex-1 sm:flex-none">
          <label className="block text-[11px] font-bold text-[#7A8296] dark:text-slate-400 mb-1">
            {tr(lang, 'Sinif', 'Класс', 'Class')}
          </label>
          <select
            value={activeClassId}
            onChange={(e) => handleSelectClass(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
          >
            {state.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[160px] flex-1 sm:flex-none">
          <label className="block text-[11px] font-bold text-[#7A8296] dark:text-slate-400 mb-1">
            {tr(lang, 'Fənn', 'Предмет', 'Subject')}
          </label>
          {teacherLockedSubject ? (
            <div className="w-full px-3 py-2 rounded-xl border border-[#DCE1FF] dark:border-indigo-800/50 bg-[#ECEEFF] dark:bg-[#222A42] text-sm font-bold text-[#4656E8] dark:text-indigo-200">
              {localizeSubject(teacherLockedSubject, lang)}
            </div>
          ) : (
            <select
              value={activeSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setSelectedPeriod(undefined);
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
            >
              {allSubjects.map((s) => (
                <option key={s} value={s}>
                  {localizeSubject(s, lang)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="relative flex-1 min-w-[170px] sm:max-w-xs ml-auto">
          <label className="block text-[11px] font-bold text-[#7A8296] dark:text-slate-400 mb-1">
            {tr(lang, 'Şagird axtar', 'Поиск ученика', 'Search student')}
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder={tr(lang, 'Ad, soyad...', 'Имя, фамилия...', 'Name...')}
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Mon–Sat Day Tabs */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {weekDays.map((day) => {
          const isSelected = selectedDayIdx === day.idx;
          const lessonsCount = (timetableByDay[day.dayName] || []).length;
          const dayGradeCount = scopedEntriesForWeek.filter((e) => e.date === day.dateStr).length;
          return (
            <button
              key={day.dateStr}
              type="button"
              onClick={() => {
                setSelectedDayIdx(day.idx);
                setTeacherView('day');
                setSelectedPeriod(undefined);
              }}
              className={`rounded-2xl border p-2.5 text-left transition-all ${
                isSelected && teacherView === 'day'
                  ? 'bg-[#5B6CF9] text-white border-[#5B6CF9] shadow-sm'
                  : day.isToday
                  ? 'bg-[#ECEEFF]/60 dark:bg-[#5B6CF9]/15 border-[#5B6CF9]/50'
                  : 'bg-white dark:bg-[#1E273B] border-[#E8ECF5] dark:border-[#28324A] hover:border-[#C7D2FE]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`text-[11px] font-bold uppercase ${
                    isSelected && teacherView === 'day'
                      ? 'text-white/90'
                      : 'text-[#7A8296] dark:text-slate-400'
                  }`}
                >
                  {day.shortLabel}
                </span>
                {dayGradeCount > 0 && (
                  <span
                    className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold ${
                      isSelected && teacherView === 'day'
                        ? 'bg-white text-[#5B6CF9]'
                        : 'bg-emerald-500 text-white'
                    }`}
                  >
                    {dayGradeCount}
                  </span>
                )}
              </div>
              <div className="text-sm font-bold mt-0.5">{day.shortDate}</div>
              <div
                className={`text-[10px] mt-0.5 ${
                  isSelected && teacherView === 'day'
                    ? 'text-white/80'
                    : 'text-[#9AA3B5] dark:text-slate-500'
                }`}
              >
                {lessonsCount} {tr(lang, 'dərs', 'ур.', 'les.')}
              </div>
            </button>
          );
        })}
      </div>

      {/* TEACHER DAY VIEW */}
      {teacherView === 'day' && (
        <div className="space-y-4">
          {/* Selected Day's Schedule Selector */}
          <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1F2430] dark:text-white">
                <CalendarDays className="w-4 h-4 text-[#5B6CF9]" />
                <span>
                  {localizeDay(activeDay.dayName, lang)} · {activeDay.shortDate}
                </span>
                <span className="text-xs font-normal text-[#7A8296] dark:text-slate-400">
                  — {tr(lang, 'Həmin günün cədvəli', 'Расписание дня', 'Day schedule')}
                </span>
              </div>
              <span className="text-xs font-semibold text-[#5B6CF9] dark:text-indigo-300">
                {tr(lang, 'Seçilmiş:', 'Выбрано:', 'Selected:')} {localizeSubject(activeSubject, lang)}
                {selectedPeriod ? ` (${selectedPeriod}. ${tr(lang, 'dərs', 'ур.', 'per.')})` : ''}
              </span>
            </div>

            {activeDayLessons.length === 0 ? (
              <p className="text-xs text-[#7A8296] dark:text-slate-400">
                {tr(
                  lang,
                  'Bu gün üçün cədvəl slotu tapılmadı — yuxarıdakı fənn seçimi ilə birbaşa qiymət yaza bilərsiniz.',
                  'Слоты расписания не найдены — можете выставить оценку напрямую по выбранному предмету.',
                  'No timetable slots for this day — you can still enter grades using the subject dropdown above.'
                )}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 @3xl:grid-cols-3 gap-2">
                {activeDayLessons.map((slot) => {
                  const isOwnSubjectSlot =
                    !teacherLockedSubject ||
                    slot.subject.toLowerCase() === teacherLockedSubject.toLowerCase();
                  const isActiveSlot =
                    activeSubject.toLowerCase() === slot.subject.toLowerCase() &&
                    (selectedPeriod === undefined || selectedPeriod === slot.period);
                  const slotCount = scopedEntriesForWeek.filter(
                    (e) =>
                      e.date === activeDay.dateStr &&
                      e.subject.toLowerCase() === slot.subject.toLowerCase() &&
                      (e.period === undefined || e.period === slot.period)
                  ).length;

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={!isOwnSubjectSlot}
                      onClick={() => {
                        if (!isOwnSubjectSlot) return;
                        if (!teacherLockedSubject) {
                          setSelectedSubject(slot.subject);
                        }
                        setSelectedPeriod(slot.period);
                      }}
                      className={`text-left rounded-xl border p-2.5 transition-all flex items-center justify-between gap-2 ${
                        isActiveSlot
                          ? 'bg-[#ECEEFF] border-[#5B6CF9] text-[#1F2430] dark:bg-[#5B6CF9]/25 dark:border-[#5B6CF9] dark:text-white'
                          : isOwnSubjectSlot
                          ? 'bg-[#FAFBFD] border-[#E8ECF5] hover:border-[#C7D2FE] dark:bg-[#151C2C] dark:border-[#28324A]'
                          : 'bg-[#FAFBFD]/60 border-[#E8ECF5]/70 opacity-50 cursor-not-allowed dark:bg-[#151C2C]/40 dark:border-[#28324A]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold shrink-0 ${
                            isActiveSlot
                              ? 'bg-[#5B6CF9] text-white'
                              : 'bg-white dark:bg-[#1E273B] text-[#5B6CF9] border border-[#E8ECF5] dark:border-[#28324A]'
                          }`}
                        >
                          {slot.period}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            {localizeSubject(slot.subject, lang)}
                          </div>
                          <div className="text-[10px] text-[#7A8296] dark:text-slate-400 truncate">
                            {bellTimeMap.get(slot.period) || ''} · {slot.room}
                          </div>
                        </div>
                      </div>
                      {slotCount > 0 && (
                        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold shrink-0">
                          {slotCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Student Entry Cards */}
          {classStudents.length === 0 ? (
            <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-10 text-center text-sm text-[#7A8296]">
              {tr(lang, 'Bu sinifdə şagird tapılmadı.', 'Ученики в этом классе не найдены.', 'No students found in this class.')}
            </div>
          ) : (
            <div className="space-y-3">
              {classStudents.map((st) => {
                const existingForDay = scopedEntriesForWeek.filter(
                  (e) =>
                    e.studentId === st.id &&
                    e.date === activeDay.dateStr &&
                    e.subject.toLowerCase() === activeSubject.toLowerCase()
                );
                const draft = getDraft(st.id);
                const canSave = draft.num.trim() !== '' || draft.note.trim() !== '';

                return (
                  <div
                    key={st.id}
                    className={`rounded-2xl border bg-white dark:bg-[#1E273B] p-4 space-y-3 transition-colors ${
                      canSave
                        ? 'border-[#5B6CF9] ring-2 ring-[#5B6CF9]/10'
                        : 'border-[#E8ECF5] dark:border-[#28324A]'
                    }`}
                  >
                    {/* Top: Student Name + Existing Entries */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="font-semibold text-sm text-[#1F2430] dark:text-white">
                        {st.fullName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {existingForDay.map((dg) => (
                          <div
                            key={dg.id}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-bold ${getGradeColorClasses(
                              dg.value
                            )}`}
                          >
                            <span>{formatEntryBadgeText(dg)}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingEntry({
                                  gradeRecordId: dg.gradeRecordId,
                                  dailyGradeId: dg.id,
                                  num: dg.value !== null && dg.value !== undefined ? String(dg.value) : '',
                                  note: dg.note || '',
                                })
                              }
                              aria-label={tr(lang, 'Redaktə et', 'Редактировать', 'Edit')}
                              className="opacity-70 hover:opacity-100"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteDailyGrade(dg.gradeRecordId, dg.id)}
                              aria-label={tr(lang, 'Sil', 'Удалить', 'Delete')}
                              className="opacity-70 hover:text-rose-600 hover:opacity-100"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                        {existingForDay.length === 0 && (
                          <span className="text-[11px] text-[#9AA3B5]">
                            {tr(lang, 'Bu tarix üçün qeyd yoxdur', 'Нет записи на дату', 'No entry yet')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Input Row: Numeric Grade (Quick 5-2 or Custom) + Text Note + Save */}
                    <div className="flex flex-col @2xl:flex-row @2xl:items-center gap-2.5 pt-1 border-t border-[#F1F3F8] dark:border-[#28324A]">
                      {/* Quick 5/4/3/2 + Custom Number */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {QUICK_NUMERIC_GRADES.map((g) => {
                          const active = draft.num === String(g);
                          return (
                            <button
                              key={g}
                              type="button"
                              onClick={() =>
                                setDraftField(st.id, { num: active ? '' : String(g) })
                              }
                              className={`w-9 h-9 rounded-xl border text-xs font-bold transition-all ${
                                active
                                  ? 'bg-[#5B6CF9] text-white border-[#5B6CF9] scale-105 shadow-xs'
                                  : getGradeColorClasses(g)
                              }`}
                            >
                              {g}
                            </button>
                          );
                        })}
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          value={draft.num}
                          onChange={(e) => setDraftField(st.id, { num: e.target.value })}
                          placeholder="0–100"
                          aria-label={tr(lang, 'Rəqəmli qiymət', 'Числовая оценка', 'Numeric grade')}
                          className="w-[72px] h-9 px-2 rounded-xl border border-[#DCE1FF] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-bold text-center focus:outline-none focus:border-[#5B6CF9]"
                        />
                      </div>

                      {/* Written Note / Text Grade Input */}
                      <input
                        type="text"
                        value={draft.note}
                        onChange={(e) => setDraftField(st.id, { note: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveEntry(st.id);
                          }
                        }}
                        placeholder={tr(
                          lang,
                          'Yazı / qiymət qeydi (məs: Əla, Fəal oldu...)',
                          'Текст / комментарий (напр. Отлично...)',
                          'Text / feedback (e.g. Excellent, Active...)'
                        )}
                        className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs focus:outline-none focus:border-[#5B6CF9]"
                      />

                      <button
                        type="button"
                        disabled={!canSave}
                        onClick={() => handleSaveEntry(st.id)}
                        className="h-9 px-4 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] disabled:opacity-45 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{tr(lang, 'Yaz', 'Записать', 'Save')}</span>
                      </button>
                    </div>

                    {/* One-tap Quick Note Chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_NOTE_CHIPS[lang].map((chip) => {
                        const selected = draft.note === chip;
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() =>
                              setDraftField(st.id, { note: selected ? '' : chip })
                            }
                            className={`rounded-lg px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                              selected
                                ? 'bg-[#5B6CF9] text-white'
                                : 'bg-[#F4F6FB] dark:bg-[#151C2C] text-[#636B82] dark:text-slate-300 hover:bg-[#ECEEFF] hover:text-[#4656E8]'
                            }`}
                          >
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TEACHER WEEKLY MATRIX OVERVIEW */}
      {teacherView === 'week' && (
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#E8ECF5] dark:border-[#28324A] bg-[#F8FAFD] dark:bg-[#182032] text-xs font-semibold text-[#7A8296] dark:text-slate-400">
                <th className="py-3 px-4 sticky left-0 bg-[#F8FAFD] dark:bg-[#182032]">
                  {tr(lang, 'Şagird', 'Ученик', 'Student')} · {localizeSubject(activeSubject, lang)}
                </th>
                {weekDays.map((day) => (
                  <th key={day.dateStr} className="py-3 px-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDayIdx(day.idx);
                        setTeacherView('day');
                      }}
                      className="hover:text-[#5B6CF9] transition-colors"
                    >
                      <div className="text-[11px] font-bold uppercase">{day.shortLabel}</div>
                      <div className="text-[10px] font-normal">{day.shortDate}</div>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F8] dark:divide-[#28324A] text-xs">
              {classStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#7A8296]">
                    {tr(lang, 'Bu sinifdə şagird tapılmadı.', 'Ученики не найдены.', 'No students found.')}
                  </td>
                </tr>
              ) : (
                classStudents.map((st) => (
                  <tr key={st.id} className="hover:bg-[#FAFBFD] dark:hover:bg-[#222A42]/30">
                    <td className="py-2.5 px-4 font-semibold text-[#1F2430] dark:text-white sticky left-0 bg-white dark:bg-[#1E273B]">
                      {st.fullName}
                    </td>
                    {weekDays.map((day) => {
                      const entries = scopedEntriesForWeek.filter(
                        (e) =>
                          e.studentId === st.id &&
                          e.date === day.dateStr &&
                          e.subject.toLowerCase() === activeSubject.toLowerCase()
                      );
                      return (
                        <td key={day.dateStr} className="py-2 px-1.5 text-center align-top">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDayIdx(day.idx);
                              setTeacherView('day');
                            }}
                            className="w-full min-h-[34px] rounded-xl border border-transparent hover:border-[#DCE1FF] hover:bg-[#ECEEFF]/40 dark:hover:bg-[#222A42] px-1 py-1 flex flex-wrap items-center justify-center gap-1 transition-colors"
                          >
                            {entries.length === 0 ? (
                              <span className="text-slate-300 dark:text-slate-600">+</span>
                            ) : (
                              entries.map((dg) => (
                                <span
                                  key={dg.id}
                                  title={dg.note || ''}
                                  className={`rounded-lg border px-1.5 py-0.5 font-bold text-[10.5px] ${getGradeColorClasses(
                                    dg.value
                                  )}`}
                                >
                                  {formatEntryBadgeText(dg)}
                                </span>
                              ))
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* INLINE EDIT MODAL FOR EXISTING DAILY GRADE */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setEditingEntry(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#1F2430] dark:text-white">
                {tr(lang, 'Gündəlik qeydini düzəlt', 'Редактировать запись', 'Edit diary entry')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="p-1.5 rounded-xl text-[#7A8296] hover:bg-[#F7F8FC] dark:hover:bg-[#222A42]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#7A8296] dark:text-slate-400 mb-1.5">
                  {tr(lang, 'Rəqəmli qiymət (istəyə bağlı)', 'Числовая оценка (необяз.)', 'Numeric grade (optional)')}
                </label>
                <div className="flex items-center gap-1.5">
                  {QUICK_NUMERIC_GRADES.map((g) => {
                    const active = editingEntry.num === String(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() =>
                          setEditingEntry((prev) =>
                            prev ? { ...prev, num: active ? '' : String(g) } : null
                          )
                        }
                        className={`w-10 h-10 rounded-xl border text-xs font-bold ${
                          active
                            ? 'bg-[#5B6CF9] text-white border-[#5B6CF9]'
                            : getGradeColorClasses(g)
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={editingEntry.num}
                    onChange={(e) =>
                      setEditingEntry((prev) => (prev ? { ...prev, num: e.target.value } : null))
                    }
                    placeholder="0–100"
                    className="flex-1 h-10 px-3 rounded-xl border border-[#DCE1FF] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-bold text-center"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#7A8296] dark:text-slate-400 mb-1.5">
                  {tr(lang, 'Yazı / qeyd (istəyə bağlı)', 'Текст / комментарий (необяз.)', 'Text / feedback (optional)')}
                </label>
                <input
                  type="text"
                  value={editingEntry.note}
                  onChange={(e) =>
                    setEditingEntry((prev) => (prev ? { ...prev, note: e.target.value } : null))
                  }
                  placeholder={tr(lang, 'Məs: Əla, Fəal oldu...', 'Напр. Отлично...', 'e.g. Excellent...')}
                  className="w-full h-10 px-3 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {QUICK_NOTE_CHIPS[lang].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() =>
                        setEditingEntry((prev) => (prev ? { ...prev, note: chip } : null))
                      }
                      className="rounded-lg bg-[#F4F6FB] dark:bg-[#151C2C] text-[#636B82] dark:text-slate-300 hover:bg-[#ECEEFF] hover:text-[#4656E8] px-2 py-1 text-[10.5px] font-semibold"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="px-4 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 text-xs font-bold text-[#636B82] dark:text-slate-300"
              >
                {tr(lang, 'Ləğv et', 'Отмена', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="px-4 py-2 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Yadda saxla', 'Сохранить', 'Save')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
