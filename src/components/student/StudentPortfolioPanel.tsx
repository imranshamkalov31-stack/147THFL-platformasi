import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Printer, Search, ShieldAlert, Trophy } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DisciplineRecordType } from '../../types/school';

interface StudentPortfolioPanelProps {
  onOpenTranscript: () => void;
}

export const StudentPortfolioPanel: React.FC<StudentPortfolioPanelProps> = ({
  onOpenTranscript,
}) => {
  const { state, currentUser } = useSchool();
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
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-[#2563EB]" />
            <span>Tərif, intizam və akademik portfel</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Təşəkkürnamələr, olimpiada medalları, onlayn test nəticələri və rəhbərlik qeydləri
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenTranscript}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold self-start sm:self-auto shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>Rəsmi tabel / portfel çap et</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Tərif və olimpiada qeydləri</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {
              state.disciplineRecords.filter(
                (r) => r.studentId === studentId && r.type !== 'İntizam'
              ).length + myOlympiads.length
            }
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {isOnHonorRoll ? 'Məktəb şərəf lövhəsindəsiniz' : 'Fəaliyyət portfeli'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Tamamlanmış onlayn testlər</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#1E3A8A] dark:text-blue-400 mt-1">
            {myQuizAttempts.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Orta nəticə:{' '}
            {myQuizAttempts.length > 0
              ? `${Math.round(
                  myQuizAttempts.reduce((a, b) => a + b.percentage, 0) / myQuizAttempts.length
                )}%`
              : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">İntizam xəbərdarlıqları</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#0F172A] dark:text-white mt-1">
            {
              state.disciplineRecords.filter(
                (r) => r.studentId === studentId && r.type === 'İntizam'
              ).length
            }
          </div>
          <div className="text-xs text-slate-500 mt-1">Qaydalara əməl etmə statusu</div>
        </div>
      </div>

      {/* Filter & Discipline/Praise List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <span className="font-display font-bold text-base">
            Rəsmi tərif, nailiyyət və intizam qeydləri
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Axtar..."
                className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs w-40"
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
                      ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  {t === 'ALL' ? 'Hamısı' : t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {myDisciplineRecords.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Seçilmiş filtr üzrə qeyd tapılmadı.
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
                    <span>{rec.type}</span>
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
            <span>Olimpiada medallarım ({myOlympiads.length})</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {myOlympiads.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Hələlik şəxsi olimpiada medalı qeydə alınmayıb.
              </div>
            ) : (
              myOlympiads.map((o) => (
                <div key={o.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm">{o.competition}</div>
                    <div className="text-xs text-slate-500">
                      {o.subject} · Rəhbər: {o.mentorTeacher}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs">
                    <div className="font-bold text-amber-600 dark:text-amber-400">{o.medal}</div>
                    <div className="text-slate-400">{o.date}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold text-base">
            Onlayn test nəticələrim ({myQuizAttempts.length})
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {myQuizAttempts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Hələlik onlayn test cəhdiniz yoxdur.
              </div>
            ) : (
              myQuizAttempts.slice(0, 8).map((att) => {
                const quiz = state.quizzes.find((q) => q.id === att.quizId);
                return (
                  <div key={att.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm">
                        {quiz?.title || 'Onlayn test'}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {quiz?.subject || ''} · {att.completedAt}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-xs">
                      <div className="font-bold text-[#2563EB] dark:text-blue-400">
                        {att.percentage}% (Qiymət: {att.grade5})
                      </div>
                      <div className="text-slate-400">
                        {att.score}/{att.maxScore} düzgün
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
