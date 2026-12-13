import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, BookOpenCheck, Plus, Search, Trash2, Users } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { localizeSubject, tr } from '../../i18n/localize';

const WEEKLY_HOUR_NORM = 18;

export const AdminTeachersWorkload: React.FC = () => {
  const { state, addSubstitution, deleteSubstitution, lang } = useSchool();
  const [subTab, setSubTab] = useState<'workload' | 'substitutions'>('workload');
  const [searchQuery, setSearchQuery] = useState('');

  const teachers = useMemo(
    () => state.users.filter((u) => u.role === 'teacher' && !u.archived),
    [state.users]
  );

  // Substitution form
  const [absentTeacherId, setAbsentTeacherId] = useState(teachers[0]?.id || '');
  const [substituteTeacherId, setSubstituteTeacherId] = useState(
    teachers[1]?.id || teachers[0]?.id || ''
  );
  const [subClassId, setSubClassId] = useState(state.classes[0]?.id || '');
  const [subSubject, setSubSubject] = useState('Riyaziyyat');
  const [subDate, setSubDate] = useState('2026-12-12');
  const [subPeriod, setSubPeriod] = useState(2);
  const [subNote, setSubNote] = useState('');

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
        const activeSubCount = state.substitutions.filter(
          (s) => s.substituteTeacherId === teacher.id
        ).length;

        return {
          teacher,
          weeklyHours: slots.length,
          classesCount: classIds.size || teacher.teachingClassIds?.length || 0,
          hwCount,
          quizCount,
          gradedCount,
          activeSubCount,
          loadPct: Math.min(100, Math.round((slots.length / WEEKLY_HOUR_NORM) * 100)),
        };
      });
  }, [teachers, state.timetables, state.homeworks, state.quizzes, state.grades, state.substitutions, searchQuery, lang]);

  const filteredSubstitutions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.substitutions.filter(
      (s) =>
        !q ||
        s.absentTeacherName.toLowerCase().includes(q) ||
        s.substituteTeacherName.toLowerCase().includes(q) ||
        s.subject.toLowerCase().includes(q) ||
        localizeSubject(s.subject, lang).toLowerCase().includes(q)
    );
  }, [state.substitutions, searchQuery, lang]);

  const handleAssignSub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!absentTeacherId || !substituteTeacherId || absentTeacherId === substituteTeacherId) return;
    addSubstitution({
      absentTeacherId,
      substituteTeacherId,
      classId: subClassId,
      subject: subSubject,
      date: subDate,
      period: subPeriod,
      note: subNote.trim() || undefined,
    });
    setSubNote('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-[#2563EB]" />
            <span>{tr(lang, 'Müəllim dərs yükü və əvəzetmə', 'Учебная нагрузка и замены учителей', 'Teacher workload & substitutions')}</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              'Həftəlik dərs saatı norması, jurnal/tapşırıq aktivliyi və dərsdə olmayan müəllimlər üçün əvəzetmə təyinatı',
              'Недельная норма часов, активность в журнале и назначение замен отсутствующих учителей',
              'Weekly teaching hour norm, journal/homework activity, and substitute assignments'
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
              placeholder={tr(lang, 'Müəllim və ya fənn axtar...', 'Поиск учителя или предмета...', 'Search teacher or subject...')}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-52"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSubTab('workload')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'workload'
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Dərs yükü və aktivlik', 'Нагрузка и активность', 'Workload & activity')}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('substitutions')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'substitutions'
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Əvəzetmə', 'Замены', 'Substitutions')} ({state.substitutions.length})
            </button>
          </div>
        </div>
      </div>

      {subTab === 'workload' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                <th className="py-3.5 px-5">{tr(lang, 'Müəllim', 'Учитель', 'Teacher')}</th>
                <th className="py-3.5 px-4">{tr(lang, 'Fənn / rəhbərlik', 'Предмет / кл. рук.', 'Subject / homeroom')}</th>
                <th className="py-3.5 px-4">
                  {tr(lang, `Həftəlik dərs yükü (norma: ${WEEKLY_HOUR_NORM}s)`, `Недельная нагрузка (норма: ${WEEKLY_HOUR_NORM} ч)`, `Weekly load (norm: ${WEEKLY_HOUR_NORM}h)`)}
                </th>
                <th className="py-3.5 px-4 text-right">{tr(lang, 'Sinif', 'Классов', 'Classes')}</th>
                <th className="py-3.5 px-4 text-right">{tr(lang, 'Jurnal / tapşırıq / test', 'Журнал / ДЗ / тесты', 'Journal / tasks / tests')}</th>
                <th className="py-3.5 px-5 text-right">{tr(lang, 'Əvəzetmə', 'Замены', 'Subs')}</th>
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
                      <div className="font-semibold text-[#0F172A] dark:text-white">
                        {row.teacher.fullName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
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
                        <span className="font-mono tabular-nums text-xs font-bold">
                          {row.weeklyHours} / {WEEKLY_HOUR_NORM} {tr(lang, 'saat', 'ч', 'hrs')}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {row.classesCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                      {row.gradedCount} {tr(lang, 'qiymət', 'оц.', 'grades')} · {row.hwCount}{' '}
                      {tr(lang, 'tapşırıq', 'ДЗ', 'tasks')} · {row.quizCount}{' '}
                      {tr(lang, 'test', 'тест.', 'tests')}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-xs">
                      {row.activeSubCount > 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          +{row.activeSubCount} {tr(lang, 'dərs', 'ур.', 'lessons')}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAssignSub}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 font-display font-bold text-base">
              <Plus className="w-4 h-4 text-[#2563EB]" />
              <span>{tr(lang, 'Əvəzedici müəllim təyin et', 'Назначить замещающего учителя', 'Assign substitute teacher')}</span>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Dərsdə olmayan müəllim', 'Отсутствующий учитель', 'Absent teacher')}
              </label>
              <select
                value={absentTeacherId}
                onChange={(e) => setAbsentTeacherId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({localizeSubject(t.subject, lang)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Əvəz edən müəllim', 'Замещающий учитель', 'Substitute teacher')}
              </label>
              <select
                value={substituteTeacherId}
                onChange={(e) => setSubstituteTeacherId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id} disabled={t.id === absentTeacherId}>
                    {t.fullName} ({localizeSubject(t.subject, lang)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Sinif', 'Класс', 'Class')}</label>
                <select
                  value={subClassId}
                  onChange={(e) => setSubClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                >
                  {state.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Fənn', 'Предмет', 'Subject')}</label>
                <input
                  type="text"
                  required
                  value={subSubject}
                  onChange={(e) => setSubSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Tarix', 'Дата', 'Date')}</label>
                <input
                  type="date"
                  required
                  value={subDate}
                  onChange={(e) => setSubDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Dərs saatı', 'Урок', 'Period')}</label>
                <select
                  value={subPeriod}
                  onChange={(e) => setSubPeriod(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                    <option key={p} value={p}>
                      {tr(lang, `${p}-ci dərs`, `${p}-й урок`, `Period ${p}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Səbəb / qeyd', 'Причина / примечание', 'Reason / note')}</label>
              <input
                type="text"
                value={subNote}
                onChange={(e) => setSubNote(e.target.value)}
                placeholder={tr(lang, 'Məs: Respublika seminarında iştirak', 'Напр.: участие в республиканском семинаре', 'e.g. Attending national seminar')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={absentTeacherId === substituteTeacherId}
              className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] disabled:opacity-50 text-white text-sm font-semibold"
            >
              {tr(lang, 'Əvəzetməni təsdiqlə', 'Подтвердить замену', 'Confirm substitution')}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 font-display font-bold text-base">
              <Users className="w-4 h-4 text-[#2563EB]" />
              <span>{tr(lang, 'Aktiv əvəzetmə cədvəli', 'Активный график замен', 'Active substitutions')} ({filteredSubstitutions.length})</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSubstitutions.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {tr(lang, 'Hazırda qeydə alınmış əvəzetmə yoxdur.', 'На данный момент замен нет.', 'No substitutions recorded.')}
                </div>
              ) : (
                filteredSubstitutions.map((sub) => {
                  const clsName =
                    state.classes.find((c) => c.id === sub.classId)?.name || sub.classId;
                  return (
                    <div
                      key={sub.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                          <span className="text-slate-500 line-through">
                            {sub.absentTeacherName}
                          </span>
                          <ArrowRightLeft className="w-3.5 h-3.5 text-[#2563EB]" />
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {sub.substituteTeacherName}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {sub.date} · {tr(lang, `${sub.period}-ci dərs`, `${sub.period}-й урок`, `Period ${sub.period}`)} · {clsName} · {localizeSubject(sub.subject, lang)}
                        </div>
                        {sub.note && (
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {tr(lang, 'Qeyd:', 'Прим.:', 'Note:')} {sub.note}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteSubstitution(sub.id)}
                        className="p-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 self-start sm:self-center"
                        aria-label={tr(lang, 'Əvəzetməni sil', 'Удалить замену', 'Delete substitution')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
