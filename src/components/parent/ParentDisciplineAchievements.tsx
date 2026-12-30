import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Search,
  Sparkles,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DisciplineRecordType, SchoolUser } from '../../types/school';
import { localizeDisciplineType, tr } from '../../i18n/localize';

interface ParentDisciplineAchievementsProps {
  child: SchoolUser;
}

export const ParentDisciplineAchievements: React.FC<ParentDisciplineAchievementsProps> = ({
  child,
}) => {
  const { state, lang } = useSchool();
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | DisciplineRecordType>('ALL');

  const records = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.disciplineRecords
      .filter((r) => {
        if (r.studentId !== child.id) return false;
        if (typeFilter !== 'ALL' && r.type !== typeFilter) return false;
        if (
          q &&
          !r.title.toLowerCase().includes(q) &&
          !r.description.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.disciplineRecords, child.id, typeFilter, searchQuery]);

  const quizAttempts = useMemo(
    () =>
      state.quizAttempts
        .filter((a) => a.studentId === child.id)
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
    [state.quizAttempts, child.id]
  );

  const praiseCount = state.disciplineRecords.filter(
    (r) => r.studentId === child.id && r.type !== 'İntizam'
  ).length;
  const warningCount = state.disciplineRecords.filter(
    (r) => r.studentId === child.id && r.type === 'İntizam'
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col @lg:flex-row @lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-[#5B6CF9]" />
            <span>
              {child.fullName} — {tr(lang, 'Tərif, intizam və nailiyyətlər', 'Поощрения, дисциплина и достижения', 'Praise, discipline & achievements')}
            </span>
          </h1>
          <p className="text-sm text-[#7A8296] dark:text-slate-300 mt-0.5">
            {tr(
              lang,
              'Təşəkkürnamələr, intizam qeydləri və onlayn test nəticələri.',
              'Благодарности, дисциплинарные записи и результаты онлайн-тестов.',
              'Commendations, discipline notes, and online quiz scores.'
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
              placeholder={tr(lang, 'Başlıq və ya qeyd...', 'Заголовок или заметка...', 'Title or note...')}
              className="pl-8 pr-2.5 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs w-44"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | DisciplineRecordType)}
            className="px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs font-semibold"
          >
            <option value="ALL">{tr(lang, 'Bütün qeydlər', 'Все записи', 'All records')}</option>
            <option value="Tərif">{tr(lang, 'Tərif / təşəkkürnamə', 'Похвала / благодарность', 'Praise / commendation')}</option>
            <option value="İntizam">{tr(lang, 'İntizam xəbərdarlığı', 'Дисциплинарное замечание', 'Discipline warning')}</option>
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 @md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs text-[#7A8296] dark:text-slate-300">
            {tr(lang, 'Tərif qeydləri', 'Поощрения', 'Praise records')}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {praiseCount}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs text-[#7A8296] dark:text-slate-300">
            {tr(lang, 'İntizam xəbərdarlıqları', 'Дисциплинарные замечания', 'Discipline warnings')}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {warningCount}
          </div>
        </div>
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs text-[#7A8296] dark:text-slate-300">
            {tr(lang, 'Tamamlanmış onlayn testlər', 'Пройденные онлайн-тесты', 'Completed online quizzes')}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#5B6CF9] dark:text-indigo-300 mt-1">
            {quizAttempts.length}
          </div>
        </div>
      </div>

      {/* Discipline & Praise Records */}
      <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] divide-y divide-slate-100 dark:divide-slate-800">
        <div className="px-5 py-4 font-display font-bold text-base">
          {tr(lang, 'Tərif və intizam jurnalı', 'Журнал поощрений и дисциплины', 'Praise & discipline log')} ({records.length})
        </div>
        {records.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#7A8296]">
            {tr(lang, 'Seçilmiş filtr üzrə rəsmi tərif və ya intizam qeydi yoxdur.', 'Записи по выбранному фильтру отсутствуют.', 'No official praise or discipline records for this filter.')}
          </div>
        ) : (
          records.map((rec) => {
            const isWarning = rec.type === 'İntizam';
            return (
              <div key={rec.id} className="px-5 py-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isWarning
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isWarning ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>{localizeDisciplineType(rec.type, lang)}</span>
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-[#7A8296]">{rec.date}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-[#7A8296]">{rec.issuedBy}</span>
                  </div>
                  <div className="font-display font-bold text-base">{rec.title}</div>
                  <p className="text-sm text-[#7A8296] dark:text-slate-300">{rec.description}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Online Quiz Results */}
      <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-[#28324A] font-display font-bold">
          {tr(lang, 'Onlayn test nəticələri', 'Результаты онлайн-тестов', 'Online quiz results')} ({quizAttempts.length})
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {quizAttempts.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#7A8296]">
              {tr(lang, 'Hələlik onlayn test tamamlanmayıb.', 'Онлайн-тесты пока не пройдены.', 'No online quizzes completed yet.')}
            </div>
          ) : (
            quizAttempts.map((at) => {
              const quiz = state.quizzes.find((q) => q.id === at.quizId);
              return (
                <div key={at.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {quiz?.title || tr(lang, 'Onlayn test', 'Онлайн-тест', 'Online quiz')}
                    </div>
                    <div className="text-xs text-[#7A8296] font-mono">
                      {at.completedAt} · {tr(lang, 'Qiymət:', 'Оценка:', 'Grade:')} {at.grade5}
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-bold text-[#5B6CF9] dark:text-indigo-300 shrink-0">
                    {at.percentage}% ({at.score}/{at.maxScore})
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
