import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Printer, Search, ShieldAlert } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DisciplineRecordType } from '../../types/school';
import { localizeDisciplineType, localizeSubject, tr } from '../../i18n/localize';

interface StudentPortfolioPanelProps {
  onOpenTranscript: () => void;
}

export const StudentPortfolioPanel: React.FC<StudentPortfolioPanelProps> = ({
  onOpenTranscript,
}) => {
  const { state, currentUser, lang } = useSchool();
  const [typeFilter, setTypeFilter] = useState<'ALL' | DisciplineRecordType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const studentId = currentUser?.id || '';

  const myDisciplineRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.disciplineRecords.filter((rec) => {
      if (rec.studentId !== studentId) return false;
      if (typeFilter !== 'ALL' && rec.type !== typeFilter) return false;
      if (q && !rec.title.toLowerCase().includes(q) && !rec.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [state.disciplineRecords, studentId, typeFilter, searchQuery]);

  const myQuizAttempts = useMemo(
    () => state.quizAttempts.filter((a) => a.studentId === studentId),
    [state.quizAttempts, studentId]
  );

  const isOnHonorRoll = useMemo(
    () =>
      state.honors.some(
        (h) => h.fullName.toLowerCase() === (currentUser?.fullName || '').toLowerCase()
      ),
    [state.honors, currentUser]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col @lg:flex-row @lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-[#5B6CF9]" />
            <span>
              {tr(lang, 'Tərif, intizam və akademik portfel', 'Поощрения, дисциплина и портфолио', 'Honors, discipline & portfolio')}
            </span>
          </h1>
          <p className="text-sm text-[#7A8296] dark:text-slate-300 mt-0.5">
            {tr(
              lang,
              'Təşəkkürnamələr, test nəticələri və intizam qeydləri.',
              'Благодарности, результаты тестов и дисциплинарные заметки.',
              'Commendations, quiz results, and discipline records.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenTranscript}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-xs font-semibold self-start @lg:self-auto shrink-0 transition-colors"
        >
          <Printer className="w-4 h-4" />
          <span>{tr(lang, 'Rəsmi tabel / portfel çap et', 'Печать табеля / портфолио', 'Print transcript / portfolio')}</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 @md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs text-[#7A8296] dark:text-slate-300">
            {tr(lang, 'Tərif qeydləri', 'Поощрения', 'Praise records')}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {
              state.disciplineRecords.filter(
                (r) => r.studentId === studentId && r.type !== 'İntizam'
              ).length
            }
          </div>
          <div className="text-xs text-[#7A8296] dark:text-slate-400 mt-1">
            {isOnHonorRoll
              ? tr(lang, 'Məktəb şərəf lövhəsindəsiniz', 'Вы на доске почёта школы', 'You are on the school honor roll')
              : tr(lang, 'Fəaliyyət portfeli', 'Портфолио активности', 'Activity portfolio')}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs text-[#7A8296] dark:text-slate-300">
            {tr(lang, 'Tamamlanmış onlayn testlər', 'Пройденные онлайн-тесты', 'Completed online quizzes')}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#5B6CF9] dark:text-indigo-300 mt-1">
            {myQuizAttempts.length}
          </div>
          <div className="text-xs text-[#7A8296] dark:text-slate-400 mt-1">
            {tr(lang, 'Orta nəticə:', 'Средний результат:', 'Average score:')}{' '}
            {myQuizAttempts.length > 0
              ? `${Math.round(
                  myQuizAttempts.reduce((a, b) => a + b.percentage, 0) / myQuizAttempts.length
                )}%`
              : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
          <div className="text-xs text-[#7A8296] dark:text-slate-300">
            {tr(lang, 'İntizam xəbərdarlıqları', 'Дисциплинарные замечания', 'Discipline warnings')}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#1F2430] dark:text-white mt-1">
            {
              state.disciplineRecords.filter(
                (r) => r.studentId === studentId && r.type === 'İntizam'
              ).length
            }
          </div>
          <div className="text-xs text-[#7A8296] dark:text-slate-400 mt-1">
            {tr(lang, 'Qaydalara əməl etmə statusu', 'Статус соблюдения правил', 'Conduct compliance status')}
          </div>
        </div>
      </div>

      {/* Filter & Discipline/Praise List */}
      <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-[#28324A] flex flex-wrap items-center justify-between gap-3">
          <span className="font-display font-bold text-base">
            {tr(lang, 'Rəsmi tərif və intizam qeydləri', 'Официальные поощрения и замечания', 'Official praise & discipline records')}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr(lang, 'Axtar...', 'Поиск...', 'Search...')}
                className="pl-8 pr-2.5 py-1.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs w-40"
              />
            </div>

            <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
              {(['ALL', 'Tərif', 'İntizam'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1 rounded-lg font-semibold ${
                    typeFilter === t
                      ? 'bg-white dark:bg-[#1E273B] text-[#1F2430] dark:text-white'
                      : 'text-[#7A8296]'
                  }`}
                >
                  {t === 'ALL' ? tr(lang, 'Hamısı', 'Все', 'All') : localizeDisciplineType(t, lang)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {myDisciplineRecords.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#7A8296]">
              {tr(lang, 'Seçilmiş filtr üzrə qeyd tapılmadı.', 'Записи по выбранному фильтру не найдены.', 'No records found for this filter.')}
            </div>
          ) : (
            myDisciplineRecords.map((rec) => (
              <div key={rec.id} className="p-5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      rec.type === 'İntizam'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {rec.type === 'İntizam' ? (
                      <ShieldAlert className="w-3.5 h-3.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>{localizeDisciplineType(rec.type, lang)}</span>
                  </span>
                  <span className="font-mono text-[#7A8296]">
                    {rec.date} · {rec.issuedBy}
                  </span>
                </div>
                <div className="font-display font-bold text-base">{rec.title}</div>
                <p className="text-sm text-[#7A8296] dark:text-slate-300">{rec.description}</p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Online Quiz Results */}
      <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-[#28324A] font-display font-bold text-base">
          {tr(lang, 'Onlayn test nəticələrim', 'Мои результаты онлайн-тестов', 'My online quiz results')} ({myQuizAttempts.length})
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {myQuizAttempts.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#7A8296]">
              {tr(lang, 'Hələlik onlayn test cəhdiniz yoxdur.', 'Попыток прохождения онлайн-тестов пока нет.', 'No online quiz attempts yet.')}
            </div>
          ) : (
            myQuizAttempts.slice(0, 10).map((att) => {
              const quiz = state.quizzes.find((q) => q.id === att.quizId);
              return (
                <div key={att.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {quiz?.title || tr(lang, 'Onlayn test', 'Онлайн-тест', 'Online quiz')}
                    </div>
                    <div className="text-xs text-[#7A8296] dark:text-slate-400 font-mono">
                      {quiz?.subject ? localizeSubject(quiz.subject, lang) : ''} · {att.completedAt}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs shrink-0">
                    <div className="font-bold text-[#5B6CF9] dark:text-indigo-300">
                      {att.percentage}% ({tr(lang, 'Qiymət:', 'Оценка:', 'Grade:')} {att.grade5})
                    </div>
                    <div className="text-[#7A8296] dark:text-slate-400">
                      {att.score}/{att.maxScore} {tr(lang, 'düzgün', 'верно', 'correct')}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
