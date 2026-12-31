import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Search,
  Users,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SectionType } from '../../types/school';
import { calculateSemesterScore } from '../../utils/grading';
import { localizeSubject, tr } from '../../i18n/localize';

export const AdminAnalyticsDashboard: React.FC = () => {
  const { state, lang } = useSchool();
  const [sectionFilter, setSectionFilter] = useState<'ALL' | SectionType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const activeStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && !u.archived),
    [state.users]
  );
  const activeTeachers = useMemo(
    () => state.users.filter((u) => u.role === 'teacher' && !u.archived),
    [state.users]
  );

  const visibleClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.classes.filter((cls) => {
      if (sectionFilter !== 'ALL' && cls.section !== sectionFilter) return false;
      if (q && !cls.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.classes, sectionFilter, searchQuery]);

  const overallAttendanceRate = useMemo(() => {
    const validStudentIds = new Set(activeStudents.map((s) => s.id));
    const records = state.attendance.filter((a) => validStudentIds.has(a.studentId));
    if (records.length === 0) return 100;
    const presentOrExcused = records.filter(
      (a) => a.status === 'present' || a.status === 'excused'
    ).length;
    return Math.round((presentOrExcused / records.length) * 1000) / 10;
  }, [state.attendance, activeStudents]);

  const schoolAvgScore = useMemo(() => {
    const validIds = new Set(activeStudents.map((s) => s.id));
    const scores = state.grades
      .filter((g) => validIds.has(g.studentId))
      .map((g) => calculateSemesterScore(g.ksq, g.bsq))
      .filter((v): v is number => v !== null);
    if (scores.length === 0) return 0;
    return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
  }, [activeStudents, state.grades]);

  const classStats = useMemo(() => {
    return visibleClasses.map((cls) => {
      const students = activeStudents.filter((s) => s.classId === cls.id);
      const studentIds = new Set(students.map((s) => s.id));

      const scores = state.grades
        .filter((g) => g.classId === cls.id && studentIds.has(g.studentId))
        .map((g) => calculateSemesterScore(g.ksq, g.bsq))
        .filter((v): v is number => v !== null);
      const avgScore =
        scores.length > 0
          ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
          : 0;

      const atts = state.attendance.filter((a) => studentIds.has(a.studentId));
      const attPct =
        atts.length > 0
          ? Math.round(
              (atts.filter((a) => a.status === 'present' || a.status === 'excused').length /
                atts.length) *
                1000
            ) / 10
          : 100;

      return {
        cls,
        studentCount: students.length,
        avgScore,
        attPct,
      };
    });
  }, [visibleClasses, activeStudents, state.grades, state.attendance]);

  const subjectStats = useMemo(() => {
    const classIdSet = new Set(visibleClasses.map((c) => c.id));
    const activeStudentSet = new Set(activeStudents.map((s) => s.id));
    const q = searchQuery.trim().toLowerCase();

    const bySubject = new Map<
      string,
      { scores: number[]; passedCount: number; totalCount: number }
    >();

    state.grades.forEach((g) => {
      if (!activeStudentSet.has(g.studentId)) return;
      if (!classIdSet.has(g.classId)) return;
      const sem = calculateSemesterScore(g.ksq, g.bsq);
      if (sem === null) return;
      const entry = bySubject.get(g.subject) || {
        scores: [],
        passedCount: 0,
        totalCount: 0,
      };
      entry.scores.push(sem);
      entry.totalCount += 1;
      if (sem >= 50) entry.passedCount += 1;
      bySubject.set(g.subject, entry);
    });

    return Array.from(bySubject.entries())
      .filter(
        ([subject]) =>
          !q ||
          subject.toLowerCase().includes(q) ||
          localizeSubject(subject, lang).toLowerCase().includes(q)
      )
      .map(([subject, data]) => {
        const avgScore =
          Math.round(
            (data.scores.reduce((a, b) => a + b, 0) / Math.max(1, data.scores.length)) * 10
          ) / 10;
        const passRate = Math.round((data.passedCount / Math.max(1, data.totalCount)) * 100);
        return {
          subject,
          avgScore,
          passRate,
          gradedCount: data.totalCount,
        };
      })
      .sort((a, b) => b.avgScore - a.avgScore);
  }, [visibleClasses, activeStudents, state.grades, searchQuery, lang]);

  return (
    <div className="space-y-6">
      {/* Header + Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1F2430] dark:text-white">
            {tr(lang, 'Ümumi statistika və akademik analitika', 'Общая статистика и академическая аналитика', 'General statistics & academic analytics')}
          </h2>
          <p className="text-sm text-[#7A8296] dark:text-slate-300">
            {tr(
              lang,
              'Şagird-müəllim sayı, davamiyyət, sinif üzrə KSQ/BSQ ortası və fənn nəticələri.',
              'Численность, посещаемость, средние баллы МСО/БСО и успеваемость.',
              'Student/teacher counts, attendance rate, class averages, and subject performance.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(lang, 'Sinif və ya fənn axtar...', 'Поиск класса или предмета...', 'Search class or subject...')}
              className="pl-9 pr-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs w-52"
            />
          </div>
          <div className="inline-flex items-center p-1 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B]">
            {(['ALL', 'Az', 'Rus'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSectionFilter(sec)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  sectionFilter === sec
                    ? 'bg-[#5B6CF9] dark:bg-[#2563EB] text-white'
                    : 'text-[#7A8296] dark:text-slate-300'
                }`}
              >
                {sec === 'ALL'
                  ? tr(lang, 'Hamısı', 'Все', 'All')
                  : sec === 'Az'
                  ? tr(lang, 'Az bölməsi', 'Аз. сектор', 'Az section')
                  : tr(lang, 'Rus bölməsi', 'Рус. сектор', 'Rus section')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 Key KPI Tiles */}
      <div className="grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A8296] dark:text-slate-400">
            <span>{tr(lang, 'Aktiv şagird sayı', 'Активных учеников', 'Active students')}</span>
            <GraduationCap className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="tabular-nums text-3xl font-bold text-[#1F2430] dark:text-white mt-2">
            {activeStudents.length}
          </div>
          <div className="text-xs text-[#7A8296] mt-1">
            {state.classes.length} {tr(lang, 'aktiv sinif üzrə', 'активных классов', 'active classes')}
          </div>
        </div>

        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A8296] dark:text-slate-400">
            <span>{tr(lang, 'Müəllim heyəti', 'Педагогический состав', 'Teaching staff')}</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="tabular-nums text-3xl font-bold text-[#1F2430] dark:text-white mt-2">
            {activeTeachers.length}
          </div>
          <div className="text-xs text-[#7A8296] mt-1">
            {activeTeachers.filter((t) => t.isHomeroomTeacher).length}{' '}
            {tr(lang, 'sinif rəhbəri', 'классных руководителей', 'homeroom teachers')}
          </div>
        </div>

        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A8296] dark:text-slate-400">
            <span>{tr(lang, 'Ümumi davamiyyət', 'Общая посещаемость', 'Overall attendance')}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="tabular-nums text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
            {overallAttendanceRate}%
          </div>
          <div className="text-xs text-[#7A8296] mt-1">
            {state.attendance.length} {tr(lang, 'jurnal qeydi əsasında', 'записей в журнале', 'journal records')}
          </div>
        </div>

        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5">
          <div className="flex items-center justify-between text-xs text-[#7A8296] dark:text-slate-400">
            <span>{tr(lang, 'Orta KSQ / BSQ balı', 'Средний балл МСО / БСО', 'Avg KSQ / BSQ score')}</span>
            <BarChart3 className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="tabular-nums text-3xl font-bold text-[#5B6CF9] dark:text-blue-400 mt-2">
            {schoolAvgScore > 0 ? schoolAvgScore.toFixed(1) : '—'}
          </div>
          <div className="text-xs text-[#7A8296] mt-1">
            {tr(lang, '100 ballıq şkala üzrə', 'по 100-балльной системе', '100-point scale')}
          </div>
        </div>
      </div>

      {/* Main Analytics Grid: Class Comparison + Subject Success */}
      <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
        {/* Class Comparison */}
        <div className="@4xl:col-span-7 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-[#28324A] flex items-center justify-between">
            <span className="font-display font-bold text-base">
              {tr(lang, 'Siniflər üzrə KSQ/BSQ ortası və davamiyyət müqayisəsi', 'Сравнение средних баллов и посещаемости по классам', 'Class average & attendance comparison')}
            </span>
            <span className="tabular-nums text-xs text-[#7A8296]">
              {classStats.length} {tr(lang, 'sinif', 'кл.', 'classes')}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[480px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-[#28324A] text-xs text-[#7A8296] bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-5">{tr(lang, 'Sinif', 'Класс', 'Class')}</th>
                  <th className="py-3 px-3 text-right">{tr(lang, 'Şagird', 'Учеников', 'Students')}</th>
                  <th className="py-3 px-4">{tr(lang, 'Orta bal (0–100)', 'Средний балл (0–100)', 'Avg score (0–100)')}</th>
                  <th className="py-3 px-5 text-right">{tr(lang, 'Davamiyyət', 'Посещаемость', 'Attendance')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {classStats.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-[#7A8296] text-xs">
                      {tr(lang, 'Axtarışa uyğun sinif tapılmadı.', 'Классы по запросу не найдены.', 'No classes match your search.')}
                    </td>
                  </tr>
                ) : (
                  classStats.map((row) => (
                    <tr key={row.cls.id}>
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-[#1F2430] dark:text-white">
                          {row.cls.name}
                        </div>
                        <div className="text-xs text-[#7A8296] dark:text-slate-300">
                          {row.cls.section === 'Az'
                            ? tr(lang, 'Az bölməsi', 'Аз. сектор', 'Az section')
                            : tr(lang, 'Rus bölməsi', 'Рус. сектор', 'Rus section')}{' '}
                          · {tr(lang, 'Otaq', 'Каб.', 'Room')} {row.cls.room}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right tabular-nums">
                        {row.studentCount}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-28 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-[#2563EB] rounded-full"
                              style={{ width: `${Math.min(100, row.avgScore)}%` }}
                            />
                          </div>
                          <span className="tabular-nums text-xs font-bold text-[#5B6CF9] dark:text-blue-400">
                            {row.avgScore > 0 ? row.avgScore.toFixed(1) : '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right tabular-nums text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {row.attPct}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Subject Success Indicators */}
        <div className="@4xl:col-span-5 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-[#28324A] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#2563EB]" />
            <span className="font-display font-bold text-base">
              {tr(lang, 'Fənlər üzrə müvəffəqiyyət göstəriciləri', 'Показатели успеваемости по предметам', 'Subject performance indicators')}
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {subjectStats.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#7A8296]">
                {tr(lang, 'Bu filtr üzrə qiymətləndirilmiş fənn məlumatı yoxdur.', 'По выбранному фильтру нет оценок по предметам.', 'No graded subject records for this filter.')}
              </div>
            ) : (
              subjectStats.map((sub) => (
                <div key={sub.subject} className="px-5 py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#1F2430] dark:text-white">
                      {localizeSubject(sub.subject, lang)}
                    </span>
                    <span className="tabular-nums text-xs text-[#7A8296]">
                      {tr(lang, 'Orta:', 'Средн.:', 'Avg:')}{' '}
                      <strong className="text-[#5B6CF9] dark:text-blue-400">{sub.avgScore}</strong> ·{' '}
                      {tr(lang, 'Keçid:', 'Проход:', 'Pass:')}{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">{sub.passRate}%</strong>
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        sub.avgScore >= 75
                          ? 'bg-emerald-500'
                          : sub.avgScore >= 55
                          ? 'bg-[#2563EB]'
                          : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, sub.avgScore)}%` }}
                    />
                  </div>
                  <div className="text-xs text-[#7A8296] dark:text-slate-400 tabular-nums">
                    {tr(lang, 'Qiymətləndirilən şagird qeydi:', 'Оценённых записей:', 'Graded student records:')}{' '}
                    {sub.gradedCount}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
