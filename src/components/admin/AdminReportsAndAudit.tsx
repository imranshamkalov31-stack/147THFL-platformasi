import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Search, ShieldCheck } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { calculateSemesterScore, calculateStudentGPA, downloadCSV } from '../../utils/grading';
import { localizeSubject, tr } from '../../i18n/localize';

export const AdminReportsAndAudit: React.FC = () => {
  const { state, showToast, lang } = useSchool();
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
          .map((r) => localizeSubject(r.subject, lang));
        return {
          name: st.fullName,
          className: clsName,
          gpa,
          weakSubjects,
        };
      })
      .filter((row) => (row.gpa > 0 && row.gpa < 3.5) || row.weakSubjects.length > 0);
  }, [activeStudents, state.classes, state.grades, lang]);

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
        subject: localizeSubject(t.subject || 'Ümumi', lang),
        weeklyHours,
        homeworks,
        quizzes,
        gradedRecords,
      };
    });
  }, [activeTeachers, state.timetables, state.homeworks, state.quizzes, state.grades, lang]);

  const exportAttendanceCSV = () => {
    downloadCSV('147THFL_Davamiyyet_Hesabati.csv', [
      [
        tr(lang, 'Şagird', 'Ученик', 'Student'),
        tr(lang, 'Sinif', 'Класс', 'Class'),
        tr(lang, 'İştirak', 'Присутствие', 'Present'),
        tr(lang, 'Üzrlü qayıb', 'Уваж. пропуск', 'Excused'),
        tr(lang, 'Üzrsüz qayıb', 'Неуваж. пропуск', 'Absent'),
        tr(lang, 'Davamiyyət (%)', 'Посещаемость (%)', 'Attendance (%)'),
      ],
      ...attendanceReportRows.map((r) => [
        r.name,
        r.className,
        String(r.present),
        String(r.excused),
        String(r.absent),
        `${r.rate}%`,
      ]),
    ]);
    showToast(tr(lang, 'Davamiyyət hesabatı CSV formatında yükləndi', 'Отчёт о посещаемости скачан в CSV', 'Attendance report downloaded as CSV'), 'success');
  };

  const exportWeakStudentsCSV = () => {
    downloadCSV('147THFL_Zeif_Neticeli_Sagirdler.csv', [
      [
        tr(lang, 'Şagird', 'Ученик', 'Student'),
        tr(lang, 'Sinif', 'Класс', 'Class'),
        tr(lang, 'Orta bal (GPA)', 'Средний балл (GPA)', 'GPA'),
        tr(lang, 'Diqqət tələb edən fənlər', 'Проблемные предметы', 'Subjects needing focus'),
      ],
      ...weakStudentsRows.map((r) => [
        r.name,
        r.className,
        r.gpa.toFixed(2),
        r.weakSubjects.join('; ') || tr(lang, 'Ümumi GPA < 3.5', 'Общий GPA < 3.5', 'Overall GPA < 3.5'),
      ]),
    ]);
    showToast(tr(lang, 'Zəif nəticəli şagirdlər hesabatı yükləndi', 'Отчёт по низкой успеваемости скачан', 'Low-performance students report downloaded'), 'success');
  };

  const exportTeacherActivityCSV = () => {
    downloadCSV('147THFL_Muellim_Aktivliyi.csv', [
      [
        tr(lang, 'Müəllim', 'Учитель', 'Teacher'),
        tr(lang, 'Fənn', 'Предмет', 'Subject'),
        tr(lang, 'Həftəlik dərs saatı', 'Часов в неделю', 'Weekly hours'),
        tr(lang, 'Ev tapşırığı', 'Домашние задания', 'Homeworks'),
        tr(lang, 'Onlayn test', 'Онлайн-тесты', 'Online tests'),
        tr(lang, 'Jurnal qeydi', 'Записи в журнале', 'Grade entries'),
      ],
      ...teacherActivityRows.map((r) => [
        r.name,
        r.subject,
        String(r.weeklyHours),
        String(r.homeworks),
        String(r.quizzes),
        String(r.gradedRecords),
      ]),
    ]);
    showToast(tr(lang, 'Müəllim aktivliyi hesabatı yükləndi', 'Отчёт об активности учителей скачан', 'Teacher activity report downloaded'), 'success');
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
            <span>{tr(lang, 'Hesabat generatoru və sistem loqları', 'Генератор отчётов и системные логи', 'Report generator & audit logs')}</span>
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {tr(
              lang,
              'Davamiyyət, zəif nəticə və müəllim aktivliyi hesabatları və audit tarixçəsi.',
              'Отчёты по посещаемости, успеваемости и активности учителей, а также журнал аудита.',
              'Attendance, low performance, and teacher activity reports plus audit history.'
            )}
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
            {tr(lang, 'Hesabat generatoru (CSV)', 'Генератор отчётов (CSV)', 'Report generator (CSV)')}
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
            {tr(lang, 'Sistem audit loqları', 'Журнал аудита', 'System audit logs')} ({state.auditLogs.length})
          </button>
        </div>
      </div>

      {subTab === 'reports' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-base">
                  {tr(lang, 'Ümumi davamiyyət hesabatı', 'Сводный отчёт по посещаемости', 'Overall attendance report')}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {tr(
                    lang,
                    `Bütün aktiv şagirdlər üzrə iştirak, üzrlü və üzrsüz qayıb statistikası (${attendanceReportRows.length} şagird).`,
                    `Статистика присутствия, уважительных и неуважительных пропусков по всем активным ученикам (${attendanceReportRows.length} уч.).`,
                    `Present, excused, and unexcused absence statistics across active students (${attendanceReportRows.length} students).`
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={exportAttendanceCSV}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>{tr(lang, 'Davamiyyəti CSV yüklə', 'Скачать посещаемость (CSV)', 'Download attendance CSV')}</span>
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-base">
                  {tr(lang, 'Zəif nəticəli şagirdlər hesabatı', 'Отчёт по низкой успеваемости', 'Low-performance report')}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {tr(
                    lang,
                    `GPA 3.5-dən aşağı olan və ya 55 baldan aşağı fənni olan şagirdlər (${weakStudentsRows.length} şagird).`,
                    `Ученики с GPA ниже 3.5 или оценкой ниже 55 по предмету (${weakStudentsRows.length} уч.).`,
                    `Students with GPA below 3.5 or any subject score under 55 (${weakStudentsRows.length} students).`
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={exportWeakStudentsCSV}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>{tr(lang, 'Zəif nəticələri CSV yüklə', 'Скачать отчёт (CSV)', 'Download weak results CSV')}</span>
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-base">
                  {tr(lang, 'Müəllim aktivliyi hesabatı', 'Отчёт по активности учителей', 'Teacher activity report')}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {tr(
                    lang,
                    `Həftəlik dərs saatı, jurnal qeydləri, ev tapşırıqları və onlayn test sayı (${teacherActivityRows.length} müəllim).`,
                    `Недельные часы, записи в журнале, домашние задания и онлайн-тесты (${teacherActivityRows.length} учителей).`,
                    `Weekly hours, grade entries, homework tasks, and online tests (${teacherActivityRows.length} teachers).`
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={exportTeacherActivityCSV}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>{tr(lang, 'Müəllim aktivliyini CSV yüklə', 'Скачать активность (CSV)', 'Download activity CSV')}</span>
              </button>
            </div>
          </div>

          {/* Weak Performance Live Preview Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold text-base">
              {tr(lang, 'Zəif nəticəli şagirdlər — ixrac önbaxışı', 'Ученики с низкой успеваемостью — предпросмотр', 'Low-performing students — export preview')} ({weakStudentsRows.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                    <th className="py-3 px-5">{tr(lang, 'Şagird', 'Ученик', 'Student')}</th>
                    <th className="py-3 px-4">{tr(lang, 'Sinif', 'Класс', 'Class')}</th>
                    <th className="py-3 px-4 text-right">GPA</th>
                    <th className="py-3 px-5">{tr(lang, 'Riskli fənlər', 'Проблемные предметы', 'Subjects at risk')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {weakStudentsRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-500 text-xs">
                        {tr(lang, 'Hal-hazırda zəif nəticə meyarlarına düşən şagird yoxdur.', 'Учеников с низкой успеваемостью не выявлено.', 'No students currently meet low-performance criteria.')}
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
                          {row.weakSubjects.join(', ') || tr(lang, 'Ümumi orta bal < 3.5', 'Общий средний балл < 3.5', 'Overall GPA < 3.5')}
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
                placeholder={tr(lang, 'İstifadəçi və ya əməliyyat axtar...', 'Поиск пользователя или действия...', 'Search user or action...')}
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-64"
              />
            </div>

            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="ALL">{tr(lang, 'Bütün əməliyyat növləri', 'Все типы действий', 'All action types')}</option>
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
              <span>{tr(lang, 'Təhlükəsizlik və dəyişiklik tarixçəsi (audit loq)', 'История безопасности и изменений (журнал аудита)', 'Security & change history (audit log)')}</span>
            </div>

            <table className="w-full text-left text-xs min-w-[740px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-5">{tr(lang, 'Tarix / saat', 'Дата / время', 'Date / time')}</th>
                  <th className="py-3 px-4">{tr(lang, 'İcraçı', 'Исполнитель', 'Actor')}</th>
                  <th className="py-3 px-4">{tr(lang, 'Əməliyyat', 'Операция', 'Action')}</th>
                  <th className="py-3 px-4">{tr(lang, 'Hədəf', 'Объект', 'Target')}</th>
                  <th className="py-3 px-5">{tr(lang, 'Təfərrüat', 'Детали', 'Details')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      {tr(lang, 'Seçilmiş filtr üzrə audit loq qeydi tapılmadı.', 'Записи аудита по фильтру не найдены.', 'No audit log entries match this filter.')}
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
                        <div className="text-xs text-slate-500 dark:text-slate-400">{log.actorRole}</div>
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
