import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Medal,
  Search,
  Sparkles,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DisciplineRecordType, SchoolUser } from '../../types/school';

interface ParentDisciplineAchievementsProps {
  child: SchoolUser;
}

export const ParentDisciplineAchievements: React.FC<ParentDisciplineAchievementsProps> = ({
  child,
}) => {
  const { state } = useSchool();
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

  const olympiads = useMemo(
    () => state.olympiads.filter((o) => o.studentId === child.id),
    [state.olympiads, child.id]
  );

  const quizAttempts = useMemo(
    () =>
      state.quizAttempts
        .filter((a) => a.studentId === child.id)
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
    [state.quizAttempts, child.id]
  );

  const praiseCount = state.disciplineRecords.filter(
    (r) => r.studentId === child.id && (r.type === 'Tərif' || r.type === 'Olimpiada')
  ).length;
  const warningCount = state.disciplineRecords.filter(
    (r) => r.studentId === child.id && r.type === 'İntizam'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-[#2563EB]" />
            <span>{child.fullName} — Tərif, intizam və nailiyyətlər</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Müəllim və direktor təşəkkürnamələri, intizam qeydləri, olimpiada medalları və onlayn test nəticələri
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Başlıq və ya qeyd..."
              className="pl-8 pr-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | DisciplineRecordType)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            <option value="ALL">Bütün qeydlər</option>
            <option value="Tərif">Tərif / təşəkkürnamə</option>
            <option value="Olimpiada">Olimpiada</option>
            <option value="İntizam">İntizam xəbərdarlığı</option>
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Tərif və olimpiada qeydləri</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {praiseCount + olympiads.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">İntizam xəbərdarlıqları</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {warningCount}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Tamamlanmış onlayn testlər</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#1E3A8A] dark:text-blue-400 mt-1">
            {quizAttempts.length}
          </div>
        </div>
      </div>

      {/* Discipline & Praise Records */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        <div className="px-5 py-4 font-display font-bold text-base">
          Tərif və intizam jurnalı ({records.length})
        </div>
        {records.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Seçilmiş filtr üzrə rəsmi tərif və ya intizam qeydi yoxdur.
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
                      <span>{rec.type}</span>
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-500">{rec.date}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">{rec.issuedBy}</span>
                  </div>
                  <div className="font-display font-bold text-base">{rec.title}</div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{rec.description}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Olympiads & Online Quiz Results */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 font-display font-bold">
            <Medal className="w-4 h-4 text-amber-500" />
            <span>Olimpiada nailiyyətləri ({olympiads.length})</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {olympiads.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Olimpiada qeydi yoxdur.
              </div>
            ) : (
              olympiads.map((ol) => (
                <div key={ol.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-sm">{ol.competition}</div>
                    <div className="text-xs text-slate-500">
                      {ol.subject} · Rəhbər: {ol.mentorTeacher} ·{' '}
                      <span className="font-mono">{ol.date}</span>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400 shrink-0">
                    {ol.medal} · {ol.points} xal
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold">
            Onlayn test nəticələri ({quizAttempts.length})
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {quizAttempts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Hələlik onlayn test tamamlanmayıb.
              </div>
            ) : (
              quizAttempts.map((at) => {
                const quiz = state.quizzes.find((q) => q.id === at.quizId);
                return (
                  <div key={at.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-sm">{quiz?.title || 'Onlayn test'}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        {at.completedAt} · Qiymət: {at.grade5}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-bold text-[#2563EB] dark:text-blue-400 shrink-0">
                      {at.percentage}% ({at.score}/{at.maxScore})
                    </span>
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
