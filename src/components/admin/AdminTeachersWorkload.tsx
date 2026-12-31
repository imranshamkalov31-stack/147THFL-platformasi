import React, { useMemo, useState } from 'react';
import { BookOpenCheck, Search } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { localizeSubject, tr } from '../../i18n/localize';

const WEEKLY_HOUR_NORM = 18;

export const AdminTeachersWorkload: React.FC = () => {
  const { state, lang } = useSchool();
  const [searchQuery, setSearchQuery] = useState('');

  const teachers = useMemo(
    () => state.users.filter((u) => u.role === 'teacher' && !u.archived),
    [state.users]
  );

  const workloadRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teachers
      .filter(
        (t) =>
          !q ||
          t.fullName.toLowerCase().includes(q) ||
          (t.subject || '').toLowerCase().includes(q) ||
          localizeSubject(t.subject, lang).toLowerCase().includes(q)
      )
      .map((teacher) => {
        const lastName = teacher.fullName.split(' ')[0];
        const slots = state.timetables.filter(
          (slot) =>
            slot.teacherName.toLowerCase() === teacher.fullName.toLowerCase() ||
            slot.teacherName.toLowerCase().includes(lastName.toLowerCase())
        );
        const classIds = new Set(slots.map((s) => s.classId));
        const hwCount = state.homeworks.filter(
          (h) =>
            h.teacherName.toLowerCase().includes(lastName.toLowerCase()) ||
            h.subject === teacher.subject
        ).length;
        const quizCount = state.quizzes.filter(
          (qz) => qz.createdByTeacherId === teacher.id
        ).length;
        const gradedCount = state.grades.filter((g) => g.subject === teacher.subject).length;

        return {
          teacher,
          weeklyHours: slots.length,
          classesCount: classIds.size || teacher.teachingClassIds?.length || 0,
          hwCount,
          quizCount,
          gradedCount,
          loadPct: Math.min(100, Math.round((slots.length / WEEKLY_HOUR_NORM) * 100)),
        };
      });
  }, [teachers, state.timetables, state.homeworks, state.quizzes, state.grades, searchQuery, lang]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-[#2563EB]" />
            <span>{tr(lang, 'Müəllim dərs yükü', 'Учебная нагрузка учителей', 'Teacher workload')}</span>
          </h2>
          <p className="text-sm text-[#7A8296] dark:text-slate-300">
            {tr(
              lang,
              'Həftəlik dərs yükü və jurnal aktivliyi.',
              'Недельная нагрузка и активность в журнале.',
              'Weekly teaching load and journal activity.'
            )}
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr(lang, 'Müəllim və ya fənn axtar...', 'Поиск учителя или предмета...', 'Search teacher or subject...')}
            className="pl-9 pr-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs w-56"
          />
        </div>
      </div>

      <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-x-auto">
        <table className="w-full text-left text-sm min-w-[560px]">
          <thead>
            <tr className="border-b border-slate-100 dark:border-[#28324A] text-xs text-[#7A8296] bg-slate-50/60 dark:bg-slate-800/40">
              <th className="py-3.5 px-5">{tr(lang, 'Müəllim', 'Учитель', 'Teacher')}</th>
              <th className="py-3.5 px-4">{tr(lang, 'Fənn / rəhbərlik', 'Предмет / кл. рук.', 'Subject / homeroom')}</th>
              <th className="py-3.5 px-4">
                {tr(lang, `Həftəlik dərs yükü (norma: ${WEEKLY_HOUR_NORM}s)`, `Недельная нагрузка (норма: ${WEEKLY_HOUR_NORM} ч)`, `Weekly load (norm: ${WEEKLY_HOUR_NORM}h)`)}
              </th>
              <th className="py-3.5 px-4 text-right">{tr(lang, 'Sinif', 'Классов', 'Classes')}</th>
              <th className="py-3.5 px-5 text-right">{tr(lang, 'Jurnal / tapşırıq / imtahan', 'Журнал / ДЗ / экзамены', 'Journal / tasks / exams')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {workloadRows.map((row) => {
              const hrClass = row.teacher.homeroomClassId
                ? state.classes.find((c) => c.id === row.teacher.homeroomClassId)?.name
                : null;
              return (
                <tr key={row.teacher.id}>
                  <td className="py-3.5 px-5">
                    <div className="font-semibold text-[#1F2430] dark:text-white">
                      {row.teacher.fullName}
                    </div>
                    <div className="text-xs text-[#7A8296] dark:text-slate-400">
                      {row.teacher.email}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    <div className="font-semibold">
                      {localizeSubject(row.teacher.subject || 'Ümumi', lang)}
                    </div>
                    {hrClass && (
                      <div className="text-[#2563EB] dark:text-blue-400">
                        {hrClass} {tr(lang, 'sinif rəhbəri', 'кл. руководитель', 'homeroom')}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-28 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            row.weeklyHours > WEEKLY_HOUR_NORM
                              ? 'bg-amber-500'
                              : 'bg-[#2563EB]'
                          }`}
                          style={{ width: `${row.loadPct}%` }}
                        />
                      </div>
                      <span className="tabular-nums text-xs font-bold">
                        {row.weeklyHours} / {WEEKLY_HOUR_NORM} {tr(lang, 'saat', 'ч', 'hrs')}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums">
                    {row.classesCount}
                  </td>
                  <td className="py-3.5 px-5 text-right tabular-nums text-xs text-[#7A8296] dark:text-slate-300">
                    {row.gradedCount} {tr(lang, 'qiymət', 'оц.', 'grades')} · {row.hwCount}{' '}
                    {tr(lang, 'tapşırıq', 'ДЗ', 'tasks')} · {row.quizCount}{' '}
                    {tr(lang, 'imtahan', 'экз.', 'exams')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
