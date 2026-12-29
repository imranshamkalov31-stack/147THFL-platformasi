import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Search,
  Users,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { calculateSemesterScore, calculateStudentGPA } from '../../utils/grading';
import { localizeSubject, tr } from '../../i18n/localize';

interface TeacherAnalyticsDashboardProps {
  onSelectClassAndTab: (classId: string, tab: string) => void;
}

export const TeacherAnalyticsDashboard: React.FC<TeacherAnalyticsDashboardProps> = ({
  onSelectClassAndTab,
}) => {
  const { state, currentUser, lang } = useSchool();
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState(
    currentUser?.subject || 'ALL'
  );

  const teachingClasses = useMemo(() => {
    if (currentUser?.teachingClassIds?.length) {
      return state.classes.filter((c) => currentUser.teachingClassIds?.includes(c.id));
    }
    return state.classes;
  }, [state.classes, currentUser]);

  const activeStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && !u.archived),
    [state.users]
  );

  const taughtStudentsCount = useMemo(() => {
    const classIds = new Set(teachingClasses.map((c) => c.id));
    return activeStudents.filter((s) => s.classId && classIds.has(s.classId)).length;
  }, [teachingClasses, activeStudents]);

  const weeklyHours = useMemo(() => {
    if (!currentUser) return 0;
    const lastName = currentUser.fullName.split(' ')[0].toLowerCase();
    return state.timetables.filter(
      (s) =>
        s.teacherName.toLowerCase() === currentUser.fullName.toLowerCase() ||
        s.teacherName.toLowerCase().includes(lastName)
    ).length;
  }, [state.timetables, currentUser]);

  const pendingParentMessages = useMemo(
    () =>
      state.messages.filter(
        (m) =>
          (m.recipientTeacherId === currentUser?.id ||
            (currentUser?.homeroomClassId && m.classId === currentUser.homeroomClassId)) &&
          m.status === 'Gözləmədə'
      ).length,
    [state.messages, currentUser]
  );

  const myQuizzesCount = useMemo(
    () => state.quizzes.filter((q) => q.createdByTeacherId === currentUser?.id).length,
    [state.quizzes, currentUser]
  );

  const classPerformanceRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teachingClasses
      .filter((cls) => !q || cls.name.toLowerCase().includes(q))
      .map((cls) => {
        const students = activeStudents.filter((s) => s.classId === cls.id);
        const studentIds = new Set(students.map((s) => s.id));

        const subjectGrades = state.grades.filter(
          (g) =>
            g.classId === cls.id &&
            studentIds.has(g.studentId) &&
            (subjectFilter === 'ALL' || g.subject === subjectFilter)
        );

        const scores = subjectGrades
          .map((g) => calculateSemesterScore(g.ksq, g.bsq))
          .filter((v): v is number => v !== null);
        const avgScore =
          scores.length > 0
            ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
            : 0;
        const passRate =
          scores.length > 0
            ? Math.round((scores.filter((s) => s >= 50).length / scores.length) * 100)
            : 0;

        const gpas = students
          .map((st) => calculateStudentGPA(state.grades.filter((g) => g.studentId === st.id)))
          .filter((v) => v > 0);
        const avgGpa =
          gpas.length > 0
            ? Math.round((gpas.reduce((a, b) => a + b, 0) / gpas.length) * 100) / 100
            : 0;

        const atts = state.attendance.filter((a) => studentIds.has(a.studentId));
        const attPct =
          atts.length > 0
            ? Math.round(
                (atts.filter((a) => a.status === 'present' || a.status === 'excused').length /
                  atts.length) *
                  100
              )
            : 100;

        return {
          cls,
          studentCount: students.length,
          avgScore,
          passRate,
          avgGpa,
          attPct,
        };
      });
  }, [teachingClasses, activeStudents, state.grades, state.attendance, subjectFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#101412] dark:text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#1B6B4F]" />
            <span>
              {tr(
                lang,
                'Müəllim icmalı və sinif analitikası',
                'Обзор учителя и аналитика классов',
                'Teacher overview & class analytics'
              )}
            </span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {tr(
              lang,
              'Dərs dediyiniz siniflərin göstəriciləri və həftəlik dərs yükü.',
              'Показатели ваших классов и недельная учебная нагрузка.',
              'Performance across your classes and weekly teaching load.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(lang, 'Sinif axtar...', 'Поиск класса...', 'Search class...')}
              className="pl-8 pr-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-40"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="ALL">
              {tr(lang, 'Bütün fənlər', 'Все предметы', 'All subjects')}
            </option>
            {[
              'Riyaziyyat',
              'Fizika',
              'İnformatika',
              'Azərbaycan dili',
              'Kimya',
              'Biologiya',
              'İngilis dili',
              'Tarix',
            ].map((sub) => (
              <option key={sub} value={sub}>
                {localizeSubject(sub, lang)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Teacher KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>{tr(lang, 'Dərs dediyim siniflər', 'Мои классы', 'Classes I teach')}</span>
            <Users className="w-4 h-4 text-[#1B6B4F]" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold mt-2">
            {teachingClasses.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {taughtStudentsCount} {tr(lang, 'aktiv şagird', 'активных учеников', 'active students')}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>{tr(lang, 'Həftəlik dərs saatım', 'Недельная нагрузка', 'Weekly teaching load')}</span>
            <Clock className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
            {weeklyHours} {tr(lang, 'saat', 'ч.', 'hrs')}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {tr(lang, 'Norma: 18 saat / həftə', 'Норма: 18 ч. / неделю', 'Standard: 18 hrs / week')}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>{tr(lang, 'Hazırladığım testlər', 'Созданные тесты', 'Quizzes created')}</span>
            <ClipboardCheck className="w-4 h-4 text-[#1B6B4F]" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#0F3D2E] dark:text-blue-400 mt-2">
            {myQuizzesCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {tr(lang, 'Onlayn KSQ/BSQ və məşq', 'Онлайн МСО/БСО и тренажёры', 'Online KSQ/BSQ & practice')}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>{tr(lang, 'Cavab gözləyən müraciət', 'Ожидающие обращения', 'Pending inquiries')}</span>
            <CheckCircle2 className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-amber-600 dark:text-amber-400 mt-2">
            {pendingParentMessages}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {tr(lang, 'Valideyn icazə və sorğuları', 'Заявления и запросы родителей', 'Parent excuses & inquiries')}
          </div>
        </div>
      </div>

      {/* Class Performance Comparison */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-bold text-base">
            <BookOpen className="w-4 h-4 text-[#1B6B4F]" />
            <span>
              {tr(lang, 'Siniflər üzrə müvəffəqiyyət', 'Успеваемость по классам', 'Class performance')} (
              {subjectFilter === 'ALL'
                ? tr(lang, 'Bütün fənlər', 'Все предметы', 'All subjects')
                : localizeSubject(subjectFilter, lang)}
              )
            </span>
          </div>
        </div>

        <table className="w-full text-left text-sm min-w-[680px]">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
              <th className="py-3 px-5">{tr(lang, 'Sinif', 'Класс', 'Class')}</th>
              <th className="py-3 px-4 text-right">{tr(lang, 'Şagird', 'Учеников', 'Students')}</th>
              <th className="py-3 px-4">{tr(lang, 'Orta bal (0–100)', 'Средний балл (0–100)', 'Avg score (0–100)')}</th>
              <th className="py-3 px-4 text-right">{tr(lang, 'Keçid faizi', 'Процент сдачи', 'Pass rate')}</th>
              <th className="py-3 px-4 text-right">{tr(lang, 'Davamiyyət', 'Посещаемость', 'Attendance')}</th>
              <th className="py-3 px-5 text-right">{tr(lang, 'Sürətli keçid', 'Быстрый переход', 'Quick link')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {classPerformanceRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                  {tr(lang, 'Axtarışa uyğun sinif tapılmadı.', 'Подходящий класс не найден.', 'No matching classes found.')}
                </td>
              </tr>
            ) : (
              classPerformanceRows.map((row) => (
                <tr key={row.cls.id}>
                  <td className="py-3.5 px-5">
                    <div className="font-semibold text-[#101412] dark:text-white">
                      {row.cls.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {tr(lang, 'Otaq', 'Каб.', 'Room')} {row.cls.room} · GPA {row.avgGpa > 0 ? row.avgGpa.toFixed(2) : '—'}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {row.studentCount}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-24 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#1B6B4F] rounded-full"
                          style={{ width: `${Math.min(100, row.avgScore)}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-xs font-bold">
                        {row.avgScore > 0 ? row.avgScore : '—'}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {row.avgScore > 0 ? `${row.passRate}%` : '—'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs">
                    {row.attPct}%
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectClassAndTab(row.cls.id, 'journal')}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F3D2E] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {tr(lang, 'Jurnal', 'Журнал', 'Journal')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectClassAndTab(row.cls.id, 'attendance')}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {tr(lang, 'Davamiyyət', 'Посещаемость', 'Attendance')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
