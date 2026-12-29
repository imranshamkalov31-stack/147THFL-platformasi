import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Search,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SchoolUser } from '../../types/school';
import { localizeStatus, localizeSubject, tr } from '../../i18n/localize';

interface ParentHomeworkTrackerProps {
  child: SchoolUser;
}

export const ParentHomeworkTracker: React.FC<ParentHomeworkTrackerProps> = ({
  child,
}) => {
  const { state, lang } = useSchool();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'pending' | 'done'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');

  const classHomeworks = useMemo(
    () =>
      state.homeworks
        .filter((h) => h.classId === child.classId)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [state.homeworks, child.classId]
  );

  const completedCount = classHomeworks.filter((h) =>
    h.completedByStudentIds.includes(child.id)
  ).length;
  const pendingCount = classHomeworks.length - completedCount;

  const subjectOptions = useMemo(
    () => Array.from(new Set(classHomeworks.map((h) => h.subject))),
    [classHomeworks]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return classHomeworks.filter((hw) => {
      const done = hw.completedByStudentIds.includes(child.id);
      if (statusFilter === 'done' && !done) return false;
      if (statusFilter === 'pending' && done) return false;
      if (subjectFilter !== 'ALL' && hw.subject !== subjectFilter) return false;
      if (
        q &&
        !hw.title.toLowerCase().includes(q) &&
        !hw.description.toLowerCase().includes(q) &&
        !hw.subject.toLowerCase().includes(q) &&
        !localizeSubject(hw.subject, lang).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [classHomeworks, child.id, statusFilter, subjectFilter, searchQuery, lang]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#101412] dark:text-white flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-[#1B6B4F]" />
            <span>
              {child.fullName} — {tr(lang, 'Ev tapşırıqları izləmə', 'Контроль домашних заданий', 'Homework tracker')}
            </span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {tr(
              lang,
              'Sinif üzrə verilən tapşırıqlar, son tarixlər və icra vəziyyəti.',
              'Задания по классу, сроки сдачи и статус выполнения.',
              'Class assignments, due dates, and completion status.'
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
              placeholder={tr(lang, 'Tapşırıq və ya fənn...', 'Задание или предмет...', 'Assignment or subject...')}
              className="pl-8 pr-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="ALL">{tr(lang, 'Bütün fənlər', 'Все предметы', 'All subjects')}</option>
            {subjectOptions.map((sub) => (
              <option key={sub} value={sub}>
                {localizeSubject(sub, lang)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'pending' | 'done')}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="ALL">{tr(lang, 'Hamısı', 'Все', 'All')} ({classHomeworks.length})</option>
            <option value="pending">{tr(lang, 'Gözləmədə', 'В ожидании', 'Pending')} ({pendingCount})</option>
            <option value="done">{tr(lang, 'Tamamlanıb', 'Выполнено', 'Completed')} ({completedCount})</option>
          </select>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-600 dark:text-slate-300">{tr(lang, 'Ümumi tapşırıq', 'Всего заданий', 'Total assignments')}</div>
          <div className="font-mono tabular-nums text-2xl font-bold mt-1">
            {classHomeworks.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-600 dark:text-slate-300">{tr(lang, 'Tamamlanıb', 'Выполнено', 'Completed')}</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {completedCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-600 dark:text-slate-300">{tr(lang, 'Gözləmədə', 'В ожидании', 'Pending')}</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {pendingCount}
          </div>
        </div>
      </div>

      {/* Homework List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
            {tr(lang, 'Seçilmiş filtr üzrə ev tapşırığı tapılmadı.', 'Домашние задания по выбранному фильтру не найдены.', 'No homework assignments found for this filter.')}
          </div>
        ) : (
          filtered.map((hw) => {
            const isDone = hw.completedByStudentIds.includes(child.id);
            const sub = state.homeworkSubmissions.find(
              (s) => s.homeworkId === hw.id && s.studentId === child.id
            );
            return (
              <div
                key={hw.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#1B6B4F] dark:text-blue-400">
                        {localizeSubject(hw.subject, lang)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{hw.teacherName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {tr(lang, 'Son təhvil:', 'Срок сдачи:', 'Due:')} {hw.dueDate}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-base text-[#101412] dark:text-white">
                      {hw.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {hw.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {sub?.grade !== null && sub?.grade !== undefined && (
                      <span className="px-2.5 py-1.5 rounded-xl bg-blue-500/12 text-[#0F3D2E] dark:text-blue-300 font-mono font-bold text-xs">
                        {tr(lang, 'Bal:', 'Балл:', 'Score:')} {sub.grade}/100
                      </span>
                    )}
                    <div
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                        sub?.status === 'Yoxlanılıb' || (!sub && isDone)
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                          : sub?.status === 'Yenidən işlənməli'
                          ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20'
                          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                      }`}
                    >
                      {sub?.status === 'Yoxlanılıb' || (!sub && isDone) ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                      <span>
                        {sub
                          ? localizeStatus(sub.status, lang)
                          : isDone
                          ? tr(lang, 'Tamamlayıb', 'Выполнено', 'Completed')
                          : tr(lang, 'Tamamlanmayıb', 'Не выполнено', 'Incomplete')}
                      </span>
                    </div>
                  </div>
                </div>
                {sub?.teacherFeedback && (
                  <div className="rounded-xl bg-[#F5F7F5] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-[#1B6B4F] dark:text-blue-400">
                      {tr(lang, 'Müəllim rəyi:', 'Комментарий учителя:', 'Teacher feedback:')}{' '}
                    </span>
                    {sub.teacherFeedback}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
