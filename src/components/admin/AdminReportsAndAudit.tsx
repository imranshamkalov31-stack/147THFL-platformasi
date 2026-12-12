import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Search, ShieldCheck } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { calculateSemesterScore, calculateStudentGPA, downloadCSV } from '../../utils/grading';

export const AdminReportsAndAudit: React.FC = () => {
  const { state, showToast } = useSchool();
  const [subTab, setSubTab] = useState<'reports' | 'audit'>('reports');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const activeStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && !u.archived),
    [state.users]
  );
  const activeTeachers = useMemo(
    () => state.users.filter((u) => u.role === 'teacher' && !u.archived),
    [state.users]
  );

  // Report 1: Attendance Summary
  const attendanceReportRows = useMemo(() => {
    return activeStudents.map((st) => {
      const clsName = state.classes.find((c) => c.id === st.classId)?.name || '—';
      const atts = state.attendance.filter((a) => a.studentId === st.id);
      const present = atts.filter((a) => a.status === 'present').length;
      const excused = atts.filter((a) => a.status === 'excused').length;
      const absent = atts.filter((a) => a.status === 'absent').length;
      const rate =
        atts.length > 0 ? Math.round(((present + excused) / atts.length) * 100) : 100;
      return {
        name: st.fullName,
        className: clsName,
        present,
        excused,
        absent,
        rate,
      };
    });
  }, [activeStudents, state.classes, state.attendance]);

  // Report 2: Weak Performance Students
  const weakStudentsRows = useMemo(() => {
    return activeStudents
      .map((st) => {
        const clsName = state.classes.find((c) => c.id === st.classId)?.name || '—';
        const recs = state.grades.filter((g) => g.studentId === st.id);
        const gpa = calculateStudentGPA(recs);
        const weakSubjects = recs
          .filter((r) => {
            const sem = calculateSemesterScore(r.ksq, r.bsq);
            return sem !== null && sem < 55;
          })
          .map((r) => r.subject);
        return {
          name: st.fullName,
          className: clsName,
          gpa,
          weakSubjects,
        };
      })
      .filter((row) => (row.gpa > 0 && row.gpa < 3.5) || row.weakSubjects.length > 0);
  }, [activeStudents, state.classes, state.grades]);

  // Report 3: Teacher Activity
  const teacherActivityRows = useMemo(() => {
    return activeTeachers.map((t) => {
      const lastName = t.fullName.split(' ')[0].toLowerCase();
      const weeklyHours = state.timetables.filter((s) =>
        s.teacherName.toLowerCase().includes(lastName)
      ).length;
      const homeworks = state.homeworks.filter(
        (h) => h.teacherName.toLowerCase().includes(lastName) || h.subject === t.subject
      ).length;
      const quizzes = state.quizzes.filter((q) => q.createdByTeacherId === t.id).length;
      const gradedRecords = state.grades.filter((g) => g.subject === t.subject).length;
      return {
        name: t.fullName,
        subject: t.subject || 'Ümumi',
        weeklyHours,
        homeworks,
        quizzes,
        gradedRecords,
      };
    });
  }, [activeTeachers, state.timetables, state.homeworks, state.quizzes, state.grades]);

  const exportAttendanceCSV = () => {
    downloadCSV('147THFL_Davamiyyet_Hesabati.csv', [
      ['Şagird', 'Sinif', 'İştirak', 'Üzrlü qayıb', 'Üzrsüz qayıb', 'Davamiyyət (%)'],
      ...attendanceReportRows.map((r) => [
        r.name,
        r.className,
        String(r.present),
        String(r.excused),
        String(r.absent),
        `${r.rate}%`,
      ]),
    ]);
    showToast('Davamiyyət hesabatı CSV formatında yükləndi', 'success');
  };

  const exportWeakStudentsCSV = () => {
    downloadCSV('147THFL_Zeif_Neticeli_Sagirdler.csv', [
      ['Şagird', 'Sinif', 'Orta bal (GPA)', 'Diqqət tələb edən fənlər'],
      ...weakStudentsRows.map((r) => [
        r.name,
        r.className,
        r.gpa.toFixed(2),
        r.weakSubjects.join('; ') || 'Ümumi GPA < 3.5',
      ]),
    ]);
    showToast('Zəif nəticəli şagirdlər hesabatı yükləndi', 'success');
  };

  const exportTeacherActivityCSV = () => {
    downloadCSV('147THFL_Muellim_Aktivliyi.csv', [
      ['Müəllim', 'Fənn', 'Həftəlik dərs saatı', 'Ev tapşırığı', 'Onlayn test', 'Jurnal qeydi'],
      ...teacherActivityRows.map((r) => [
        r.name,
        r.subject,
        String(r.weeklyHours),
        String(r.homeworks),
        String(r.quizzes),
        String(r.gradedRecords),
      ]),
    ]);
    showToast('Müəllim aktivliyi hesabatı yükləndi', 'success');
  };

  const actionTypes = useMemo(() => {
    const set = new Set(state.auditLogs.map((l) => l.actionType));
    return Array.from(set);
  }, [state.auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.auditLogs.filter((log) => {
      if (actionFilter !== 'ALL' && log.actionType !== actionFilter) return false;
      if (
        q &&
        !log.actorName.toLowerCase().includes(q) &&
        !log.targetSummary.toLowerCase().includes(q) &&
        !log.details.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.auditLogs, actionFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#2563EB]" />
            <span>Hesabat generatoru və sistem loqları</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Davamiyyət, zəif nəticələr və müəllim aktivliyi üzrə CSV ixracı və təhlükəsizlik audit loq tarixçəsi
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setSubTab('reports')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'reports'
                ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Hesabat generatoru (CSV)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'audit'
                ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Sistem audit loqları ({state.auditLogs.length})
          </button>
        </div>
      </div>

      {subTab === 'reports' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-base">
                  Ümumi davamiyyət hesabatı
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Bütün aktiv şagirdlər üzrə iştirak, üzrlü və üzrsüz qayıb statistikası ({attendanceReportRows.length} şagird).
                </p>
              </div>
              <button
                type="button"
                onClick={exportAttendanceCSV}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>Davamiyyəti CSV yüklə</span>
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-base">
                  Zəif nəticəli şagirdlər hesabatı
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  GPA 3.5-dən aşağı olan və ya 55 baldan aşağı fənni olan şagirdlər ({weakStudentsRows.length} şagird).
                </p>
              </div>
              <button
                type="button"
                onClick={exportWeakStudentsCSV}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>Zəif nəticələri CSV yüklə</span>
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-base">
                  Müəllim aktivliyi hesabatı
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Həftəlik dərs saatı, jurnal qeydləri, ev tapşırıqları və onlayn test sayı ({teacherActivityRows.length} müəllim).
                </p>
              </div>
              <button
                type="button"
                onClick={exportTeacherActivityCSV}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>Müəllim aktivliyini CSV yüklə</span>
              </button>
            </div>
          </div>

          {/* Weak Performance Live Preview Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold text-base">
              Zəif nəticəli şagirdlər — ixrac önbaxışı ({weakStudentsRows.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                    <th className="py-3 px-5">Şagird</th>
                    <th className="py-3 px-4">Sinif</th>
                    <th className="py-3 px-4 text-right">GPA</th>
                    <th className="py-3 px-5">Riskli fənlər</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {weakStudentsRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-500 text-xs">
                        Hal-hazırda zəif nəticə meyarlarına düşən şagird yoxdur.
                      </td>
                    </tr>
                  ) : (
                    weakStudentsRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-3 px-5 font-semibold">{row.name}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">{row.className}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400">
                          {row.gpa.toFixed(2)}
                        </td>
                        <td className="py-3 px-5 text-xs text-slate-600 dark:text-slate-300">
                          {row.weakSubjects.join(', ') || 'Ümumi orta bal < 3.5'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="İstifadəçi və ya əməliyyat axtar..."
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-64"
              />
            </div>

            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="ALL">Bütün əməliyyat növləri</option>
              {actionTypes.map((at) => (
                <option key={at} value={at}>
                  {at}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 font-display font-bold text-base">
              <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
              <span>Təhlükəsizlik və dəyişiklik tarixçəsi (audit loq)</span>
            </div>

            <table className="w-full text-left text-xs min-w-[740px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-5">Tarix / saat</th>
                  <th className="py-3 px-4">İcraçı</th>
                  <th className="py-3 px-4">Əməliyyat</th>
                  <th className="py-3 px-4">Hədəf</th>
                  <th className="py-3 px-5">Təfərrüat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Seçilmiş filtr üzrə audit loq qeydi tapılmadı.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0F172A] dark:text-white">
                          {log.actorName}
                        </div>
                        <div className="text-[11px] text-slate-400">{log.actorRole}</div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-[#2563EB] dark:text-blue-400 whitespace-nowrap">
                        {log.actionType}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-200">
                        {log.targetSummary}
                      </td>
                      <td className="py-3 px-5 text-slate-600 dark:text-slate-300">
                        {log.details}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
