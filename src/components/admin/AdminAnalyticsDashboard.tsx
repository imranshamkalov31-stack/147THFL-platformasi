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
import { calculateSemesterScore, calculateStudentGPA } from '../../utils/grading';

export const AdminAnalyticsDashboard: React.FC = () => {
  const { state } = useSchool();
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

  const schoolAvgGpa = useMemo(() => {
    const gpas = activeStudents
      .map((st) => {
        const recs = state.grades.filter((g) => g.studentId === st.id);
        return calculateStudentGPA(recs);
      })
      .filter((v) => v > 0);
    if (gpas.length === 0) return 0;
    return Math.round((gpas.reduce((a, b) => a + b, 0) / gpas.length) * 100) / 100;
  }, [activeStudents, state.grades]);

  const classStats = useMemo(() => {
    return visibleClasses.map((cls) => {
      const students = activeStudents.filter((s) => s.classId === cls.id);
      const studentIds = new Set(students.map((s) => s.id));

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
                1000
            ) / 10
          : 100;

      const riskCount = students.filter((st) => {
        const gpa = calculateStudentGPA(state.grades.filter((g) => g.studentId === st.id));
        const unexcused = state.attendance.filter(
          (a) => a.studentId === st.id && a.status === 'absent'
        ).length;
        return (gpa > 0 && gpa < 3.2) || unexcused >= 2;
      }).length;

      return {
        cls,
        studentCount: students.length,
        avgGpa,
        attPct,
        riskCount,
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
      .filter(([subject]) => !q || subject.toLowerCase().includes(q))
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
  }, [visibleClasses, activeStudents, state.grades, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header + Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            Ümumi statistika və akademik analitika
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Məktəb üzrə şagird-müəllim sayı, davamiyyət faizi, sinif GPA müqayisəsi və fənn müvəffəqiyyəti
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Sinif və ya fənn axtar..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-52"
            />
          </div>
          <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {(['ALL', 'Az', 'Rus'] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSectionFilter(sec)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  sectionFilter === sec
                    ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {sec === 'ALL' ? 'Hamısı' : `${sec} bölməsi`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 Key KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Aktiv şagird sayı</span>
            <GraduationCap className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#0F172A] dark:text-white mt-2">
            {activeStudents.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {state.classes.length} aktiv sinif üzrə
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Müəllim heyəti</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#0F172A] dark:text-white mt-2">
            {activeTeachers.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {activeTeachers.filter((t) => t.isHomeroomTeacher).length} sinif rəhbəri
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Ümumi davamiyyət</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-2">
            {overallAttendanceRate}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {state.attendance.length} jurnal qeydi əsasında
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Məktəb orta balı (GPA)</span>
            <BarChart3 className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#1E3A8A] dark:text-blue-400 mt-2">
            {schoolAvgGpa > 0 ? schoolAvgGpa.toFixed(2) : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1">5 ballıq sistem üzrə</div>
        </div>
      </div>

      {/* Main Analytics Grid: Class GPA Comparison + Subject Success */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Class GPA Comparison */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="font-display font-bold text-base">
              Siniflər üzrə orta bal (GPA) və davamiyyət müqayisəsi
            </span>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {classStats.length} sinif
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[560px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-5">Sinif</th>
                  <th className="py-3 px-3 text-right">Şagird</th>
                  <th className="py-3 px-4">GPA göstəricisi</th>
                  <th className="py-3 px-4 text-right">Davamiyyət</th>
                  <th className="py-3 px-5 text-right">Risk qrupu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {classStats.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 text-xs">
                      Axtarışa uyğun sinif tapılmadı.
                    </td>
                  </tr>
                ) : (
                  classStats.map((row) => (
                    <tr key={row.cls.id}>
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-[#0F172A] dark:text-white">
                          {row.cls.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {row.cls.section} bölməsi · Otaq {row.cls.room}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                        {row.studentCount}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-28 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-[#2563EB] rounded-full"
                              style={{ width: `${Math.min(100, (row.avgGpa / 5) * 100)}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-xs font-bold text-[#1E3A8A] dark:text-blue-400">
                            {row.avgGpa > 0 ? row.avgGpa.toFixed(2) : '—'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {row.attPct}%
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums text-xs">
                        {row.riskCount > 0 ? (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">
                            {row.riskCount} şagird
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Subject Success Indicators */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#2563EB]" />
            <span className="font-display font-bold text-base">
              Fənlər üzrə müvəffəqiyyət göstəriciləri
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {subjectStats.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Bu filtr üzrə qiymətləndirilmiş fənn məlumatı yoxdur.
              </div>
            ) : (
              subjectStats.map((sub) => (
                <div key={sub.subject} className="px-5 py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#0F172A] dark:text-white">
                      {sub.subject}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-500">
                      Orta: <strong className="text-[#1E3A8A] dark:text-blue-400">{sub.avgScore}</strong> · Keçid:{' '}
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
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                    Qiymətləndirilən şagird qeydi: {sub.gradedCount}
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
