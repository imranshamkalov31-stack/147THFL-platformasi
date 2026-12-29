import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Printer, Search, ShieldAlert, Trophy } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DisciplineRecordType } from '../../types/school';
import { localizeDisciplineType, localizeMedal, localizeSubject, tr } from '../../i18n/localize';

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

  const myOlympiads = useMemo(
    () => state.olympiads.filter((o) => o.studentId === studentId),
    [state.olympiads, studentId]
  );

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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#101412] dark:text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-[#1B6B4F]" />
            <span>
              {tr(lang, 'Tərif, intizam və akademik portfel', 'Поощрения, дисциплина и портфолио', 'Honors, discipline & portfolio')}
            </span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {tr(
              lang,
              'Təşəkkürnamələr, olimpiada medalları, test nəticələri və intizam qeydləri.',
              'Благодарности, олимпиадные медали, результаты тестов и заметки.',
              'Commendations, olympiad medals, quiz results, and discipline records.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenTranscript}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3D2E] dark:bg-[#1B6B4F] text-white text-xs font-semibold self-start sm:self-auto shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>{tr(lang, 'Rəsmi tabel / portfel çap et', 'Печать табеля / портфолио', 'Print transcript / portfolio')}</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {tr(lang, 'Tərif və olimpiada qeydləri', 'Поощрения и олимпиады', 'Praise & olympiad records')}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {
              state.disciplineRecords.filter(
                (r) => r.studentId === studentId && r.type !== 'İntizam'
              ).length + myOlympiads.length
            }
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isOnHonorRoll
              ? tr(lang, 'Məktəb şərəf lövhəsindəsiniz', 'Вы на доске почёта школы', 'You are on the school honor roll')
              : tr(lang, 'Fəaliyyət portfeli', 'Портфолио активности', 'Activity portfolio')}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {tr(lang, 'Tamamlanmış onlayn testlər', 'Пройденные онлайн-тесты', 'Completed online quizzes')}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#0F3D2E] dark:text-blue-400 mt-1">
            {myQuizAttempts.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {tr(lang, 'Orta nəticə:', 'Средний результат:', 'Average score:')}{' '}
            {myQuizAttempts.length > 0
              ? `${Math.round(
                  myQuizAttempts.reduce((a, b) => a + b.percentage, 0) / myQuizAttempts.length
                )}%`
              : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {tr(lang, 'İntizam xəbərdarlıqları', 'Дисциплинарные замечания', 'Discipline warnings')}
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#101412] dark:text-white mt-1">
            {
              state.disciplineRecords.filter(
                (r) => r.studentId === studentId && r.type === 'İntizam'
              ).length
            }
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {tr(lang, 'Qaydalara əməl etmə statusu', 'Статус соблюдения правил', 'Conduct compliance status')}
          </div>
        </div>
      </div>

      {/* Filter & Discipline/Praise List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <span className="font-display font-bold text-base">
            {tr(lang, 'Rəsmi tərif, nailiyyət və intizam qeydləri', 'Официальные поощрения, достижения и замечания', 'Official praise, achievement & discipline records')}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr(lang, 'Axtar...', 'Поиск...', 'Search...')}
                className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F5F7F5] dark:bg-slate-950 text-xs w-40"
              />
            </div>

            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
              {(['ALL', 'Tərif', 'Olimpiada', 'İntizam'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1 rounded-md font-semibold ${
                    typeFilter === t
                      ? 'bg-white dark:bg-slate-900 text-[#101412] dark:text-white'
                      : 'text-slate-500'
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
            <div className="p-8 text-center text-sm text-slate-500">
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
                        : rec.type === 'Olimpiada'
                        ? 'text-amber-600 dark:text-amber-400'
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
                  <span className="font-mono text-slate-500">
                    {rec.date} · {rec.issuedBy}
                  </span>
                </div>
                <div className="font-display font-bold text-base">{rec.title}</div>
                <p className="text-sm text-slate-600 dark:text-slate-300">{rec.description}</p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Olympiad Medals & Quiz Attempts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 font-display font-bold text-base">
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>{tr(lang, 'Olimpiada medallarım', 'Мои олимпиадные медали', 'My olympiad medals')} ({myOlympiads.length})</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {myOlympiads.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {tr(lang, 'Hələlik şəxsi olimpiada medalı qeydə alınmayıb.', 'Пока нет личных олимпиадных медалей.', 'No personal olympiad medals recorded yet.')}
              </div>
            ) : (
              myOlympiads.map((o) => (
                <div key={o.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm">{o.competition}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      {localizeSubject(o.subject, lang)} · {tr(lang, 'Rəhbər:', 'Наставник:', 'Mentor:')} {o.mentorTeacher}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs">
                    <div className="font-bold text-amber-600 dark:text-amber-400">
                      {localizeMedal(o.medal, lang)}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400">{o.date}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold text-base">
            {tr(lang, 'Onlayn test nəticələrim', 'Мои результаты онлайн-тестов', 'My online quiz results')} ({myQuizAttempts.length})
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {myQuizAttempts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {tr(lang, 'Hələlik onlayn test cəhdiniz yoxdur.', 'Попыток прохождения онлайн-тестов пока нет.', 'No online quiz attempts yet.')}
              </div>
            ) : (
              myQuizAttempts.slice(0, 8).map((att) => {
                const quiz = state.quizzes.find((q) => q.id === att.quizId);
                return (
                  <div key={att.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm">
                        {quiz?.title || tr(lang, 'Onlayn test', 'Онлайн-тест', 'Online quiz')}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {quiz?.subject ? localizeSubject(quiz.subject, lang) : ''} · {att.completedAt}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-xs">
                      <div className="font-bold text-[#1B6B4F] dark:text-blue-400">
                        {att.percentage}% ({tr(lang, 'Qiymət:', 'Оценка:', 'Grade:')} {att.grade5})
                      </div>
                      <div className="text-slate-500 dark:text-slate-400">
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
    </div>
  );
};
