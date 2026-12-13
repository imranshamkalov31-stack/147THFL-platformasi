import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Target,
  Timer,
  Trash2,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { calculateSemesterScore, scoreToFivePointGrade } from '../../utils/grading';
import { localizeSubject, tr } from '../../i18n/localize';

interface StudyGoal {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  done: boolean;
}

const STORAGE_PREFIX = 'thfl147_student_planner_v1_';

export const StudentStudyPlanner: React.FC = () => {
  const { state, currentUser, showToast, lang } = useSchool();
  const studentId = currentUser?.id || 'guest';

  // Study goals persisted per student
  const [goals, setGoals] = useState<StudyGoal[]>(() => {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${studentId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [
      {
        id: 'sg_1',
        title: tr(
          lang,
          'Kvadrat tənliklər və Viyet teoremi üzrə 15 məsələ',
          '15 задач по квадратным уравнениям и теореме Виета',
          '15 problems on quadratic equations and Vieta formulas'
        ),
        subject: 'Riyaziyyat',
        dueDate: '2026-12-13',
        done: false,
      },
      {
        id: 'sg_2',
        title: tr(
          lang,
          'Mexanika və dinamika düsturlarının təkrarı',
          'Повторение формул механики и динамики',
          'Review mechanics and dynamics formulas'
        ),
        subject: 'Fizika',
        dueDate: '2026-12-14',
        done: true,
      },
    ];
  });

  // Subject target score (0-100) persisted per student
  const [targets, setTargets] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}targets_${studentId}`);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${studentId}`, JSON.stringify(goals));
    } catch {
      // ignore
    }
  }, [goals, studentId]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}targets_${studentId}`, JSON.stringify(targets));
    } catch {
      // ignore
    }
  }, [targets, studentId]);

  // Pomodoro / Focus Timer
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusSubject, setFocusSubject] = useState('Riyaziyyat');
  const [sessionsCompleted, setSessionsCompleted] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (mode === 'focus') {
            setSessionsCompleted((s) => s + 1);
            showToast(
              tr(
                lang,
                `${localizeSubject(focusSubject, lang)} üzrə 25 dəqiqəlik fokus sessiyası tamamlandı!`,
                `25-минутная фокус-сессия по предмету "${localizeSubject(focusSubject, lang)}" завершена!`,
                `25-minute focus session for ${localizeSubject(focusSubject, lang)} completed!`
              ),
              'success'
            );
            setMode('break');
            return 5 * 60;
          } else {
            showToast(
              tr(
                lang,
                'Fasilə bitdi, yeni dərs sessiyasına başlaya bilərsiniz.',
                'Перерыв окончен, можно начинать новую учебную сессию.',
                'Break is over, you can start a new study session.'
              ),
              'info'
            );
            setMode('focus');
            return 25 * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, focusSubject, showToast, lang]);

  const switchTimerMode = (next: 'focus' | 'break') => {
    setRunning(false);
    setMode(next);
    setSecondsLeft(next === 'focus' ? 25 * 60 : 5 * 60);
  };

  const formattedTime = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  // New goal form + filters
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Riyaziyyat');
  const [dueDate, setDueDate] = useState('2026-12-15');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'done'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const studentGrades = useMemo(
    () => state.grades.filter((g) => g.studentId === studentId),
    [state.grades, studentId]
  );

  const filteredGoals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return goals.filter((g) => {
      if (filterStatus === 'active' && g.done) return false;
      if (filterStatus === 'done' && !g.done) return false;
      if (
        q &&
        !g.title.toLowerCase().includes(q) &&
        !g.subject.toLowerCase().includes(q) &&
        !localizeSubject(g.subject, lang).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [goals, filterStatus, searchQuery, lang]);

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setGoals((prev) => [
      {
        id: `sg_${Date.now()}`,
        title: title.trim(),
        subject,
        dueDate,
        done: false,
      },
      ...prev,
    ]);
    setTitle('');
    showToast(tr(lang, 'Şəxsi dərs hədəfi əlavə edildi', 'Личная учебная цель добавлена', 'Personal study goal added'), 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
          <Target className="w-6 h-6 text-[#2563EB]" />
          <span>{tr(lang, 'Şəxsi dərs planlayıcı və akademik hədəflər', 'Личный планировщик и учебные цели', 'Personal study planner & academic goals')}</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {tr(
            lang,
            'Fokus taymeri ilə hazırlaşın, fənlər üzrə hədəf balınızı müəyyənləşdirin və şəxsi tapşırıq siyahınızı izləyin',
            'Готовьтесь с фокус-таймером, задавайте целевой балл по предметам и отслеживайте список задач',
            'Study with a focus timer, set target scores per subject, and track your personal checklist'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pomodoro / Focus Timer */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 h-fit">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display font-bold text-lg">
              <Timer className="w-5 h-5 text-[#2563EB]" />
              <span>{tr(lang, 'Fokus taymeri', 'Фокус-таймер', 'Focus timer')}</span>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {tr(lang, 'Tamamlanmış sessiya:', 'Завершено сессий:', 'Completed sessions:')}{' '}
              <strong className="text-[#2563EB]">{sessionsCompleted}</strong>
            </span>
          </div>

          <div className="inline-flex w-full p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => switchTimerMode('focus')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'focus'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tr(lang, 'Dərs sessiyası (25 dəq)', 'Учебная сессия (25 мин)', 'Study session (25 min)')}
            </button>
            <button
              type="button"
              onClick={() => switchTimerMode('break')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                mode === 'break'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tr(lang, 'Qısa fasilə (5 dəq)', 'Короткий перерыв (5 мин)', 'Short break (5 min)')}
            </button>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-2">
            <div className="text-xs font-semibold text-slate-500">
              {mode === 'focus'
                ? `${tr(lang, 'Hazırlıq fənni:', 'Предмет подготовки:', 'Study subject:')} ${localizeSubject(focusSubject, lang)}`
                : tr(lang, 'İstirahət vaxtı', 'Время отдыха', 'Break time')}
            </div>
            <div className="font-mono tabular-nums text-5xl font-bold text-[#1E3A8A] dark:text-blue-400">
              {formattedTime}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              {tr(lang, 'Hazırlaşılan fənn', 'Предмет подготовки', 'Subject')}
            </label>
            <select
              value={focusSubject}
              onChange={(e) => setFocusSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
            >
              {[
                'Riyaziyyat',
                'Fizika',
                'İnformatika',
                'Azərbaycan dili',
                'Kimya',
                'Biologiya',
                'İngilis dili',
                'Tarix',
              ].map((s) => (
                <option key={s} value={s}>
                  {localizeSubject(s, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>
                {running
                  ? tr(lang, 'Dayandır', 'Пауза', 'Pause')
                  : tr(lang, 'Başla', 'Старт', 'Start')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => switchTimerMode(mode)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr(lang, 'Sıfırla', 'Сброс', 'Reset')}</span>
            </button>
          </div>
        </div>

        {/* Personal Study Checklist */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display font-bold text-lg">
              {tr(lang, 'Şəxsi hazırlıq siyahısı', 'Личный план подготовки', 'Personal study checklist')} ({goals.filter((g) => !g.done).length}{' '}
              {tr(lang, 'aktiv', 'активн.', 'active')})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={tr(lang, 'Axtar...', 'Поиск...', 'Search...')}
                  className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs w-36"
                />
              </div>
              <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                {(
                  [
                    { id: 'all', label: tr(lang, 'Hamısı', 'Все', 'All') },
                    { id: 'active', label: tr(lang, 'Aktiv', 'Активные', 'Active') },
                    { id: 'done', label: tr(lang, 'Bitmiş', 'Готовые', 'Done') },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterStatus(f.id)}
                    className={`px-2.5 py-1 rounded-md font-semibold ${
                      filterStatus === f.id
                        ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white'
                        : 'text-slate-500'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <form onSubmit={handleAddGoal} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tr(lang, 'Yeni hazırlıq hədəfi əlavə et...', 'Добавить учебную цель...', 'Add new study goal...')}
              className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs"
            />
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
            >
              {[
                'Riyaziyyat',
                'Fizika',
                'İnformatika',
                'Azərbaycan dili',
                'Kimya',
                'Biologiya',
                'İngilis dili',
                'Tarix',
              ].map((s) => (
                <option key={s} value={s}>
                  {localizeSubject(s, lang)}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="sm:col-span-2 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-[11px]"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1 py-2 px-3 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr(lang, 'Əlavə et', 'Добавить', 'Add')}</span>
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredGoals.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                {tr(lang, 'Bu filtr üzrə şəxsi hədəf tapılmadı.', 'Цели по этому фильтру не найдены.', 'No personal goals found for this filter.')}
              </div>
            ) : (
              filteredGoals.map((goal) => (
                <div
                  key={goal.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setGoals((prev) =>
                        prev.map((g) => (g.id === goal.id ? { ...g, done: !g.done } : g))
                      )
                    }
                    className="flex items-start gap-3 text-left min-w-0 flex-1"
                  >
                    {goal.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold ${
                          goal.done
                            ? 'line-through text-slate-400'
                            : 'text-[#0F172A] dark:text-white'
                        }`}
                      >
                        {goal.title}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        {localizeSubject(goal.subject, lang)} · {goal.dueDate}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGoals((prev) => prev.filter((g) => g.id !== goal.id))}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    aria-label={tr(lang, 'Hədəfi sil', 'Удалить цель', 'Delete goal')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Subject Grade Target Tracker */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold text-base">
          {tr(lang, 'Fənlər üzrə yarımillik hədəf izləməsi', 'Отслеживание полугодовых целей по предметам', 'Semester target tracking by subject')}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                <th className="py-3 px-5">{tr(lang, 'Fənn', 'Предмет', 'Subject')}</th>
                <th className="py-3 px-4 text-right">{tr(lang, 'Cari bal (0-100)', 'Текущий балл (0-100)', 'Current score (0-100)')}</th>
                <th className="py-3 px-4 text-right">{tr(lang, 'Cari qiymət', 'Текущая оценка', 'Current grade')}</th>
                <th className="py-3 px-4 text-right">{tr(lang, 'Hədəf balım', 'Целевой балл', 'My target')}</th>
                <th className="py-3 px-5 text-right">{tr(lang, 'Vəziyyət', 'Статус', 'Status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {studentGrades.map((rec) => {
                const current = calculateSemesterScore(rec.ksq, rec.bsq) ?? 0;
                const current5 = current > 0 ? scoreToFivePointGrade(current) : null;
                const targetScore = targets[rec.subject] ?? 85;
                const diff = Math.round((targetScore - current) * 10) / 10;

                return (
                  <tr key={rec.id}>
                    <td className="py-3 px-5 font-semibold">{localizeSubject(rec.subject, lang)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold">
                      {current > 0 ? current.toFixed(1) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {current5 ?? '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min={40}
                        max={100}
                        value={targetScore}
                        onChange={(e) => {
                          const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                          setTargets((p) => ({ ...p, [rec.subject]: val }));
                        }}
                        className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-xs text-right"
                      />
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-xs font-semibold">
                      {diff <= 0 ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {tr(lang, 'Hədəfə çatılıb', 'Цель достигнута', 'Target reached')}
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">
                          +{diff} {tr(lang, 'bal lazımdır', 'балла(-ов) нужно', 'pts needed')}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
