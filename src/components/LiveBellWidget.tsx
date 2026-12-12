import React, { useEffect, useState } from 'react';
import { Bell, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { getBakuBellStatus } from '../utils/grading';

export const LiveBellWidget: React.FC = () => {
  const { state, lang, t } = useSchool();
  const [now, setNow] = useState<Date>(() => new Date());
  const [showSchedule, setShowSchedule] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const status = getBakuBellStatus(state.bellSchedule, now, lang);

  const badgeTone =
    status.state === 'lesson'
      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
      : status.state === 'break'
      ? 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/20'
      : 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';

  const barColor =
    status.state === 'lesson'
      ? 'bg-emerald-500'
      : status.state === 'break'
      ? 'bg-amber-500'
      : 'bg-[#2563EB]';

  const formatPeriodBadge = (period: number) => {
    if (lang === 'az') return `${period}-ci ${t('lessonWord')}`;
    if (lang === 'ru') return `${period}-й ${t('lessonWord')}`;
    return `Period ${period}`;
  };

  return (
    <section
      aria-label={t('bellScheduleBtn')}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 relative z-20"
    >
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-sm p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left: Baku time & date */}
          <div className="lg:col-span-3 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#1E3A8A]/8 dark:bg-blue-500/15 text-[#1E3A8A] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {t('bakuTime')} · {status.bakuDateFormatted}
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                {status.bakuTimeFormatted}
              </div>
            </div>
          </div>

          {/* Center: Lesson Status + Progress */}
          <div className="lg:col-span-6 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold ${badgeTone}`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  {status.state === 'lesson' && status.currentPeriod
                    ? formatPeriodBadge(status.currentPeriod)
                    : status.state === 'break'
                    ? t('breakWord')
                    : status.state === 'before_school'
                    ? t('prepWord')
                    : t('offHoursWord')}
                </span>
                <span className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-white">
                  {status.headline}
                </span>
              </div>
              {status.periodTimeRange && (
                <span className="font-mono tabular-nums text-xs font-medium text-slate-500 dark:text-slate-400">
                  {status.periodTimeRange}
                </span>
              )}
            </div>

            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                style={{ width: `${status.progressPercent}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{status.subline}</span>
              <span className="font-mono tabular-nums">
                {status.progressPercent}% {t('completedPct')}
              </span>
            </div>
          </div>

          {/* Right: Live Countdown + Toggle */}
          <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-4 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100 dark:border-slate-800">
            <div className="text-left lg:text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {t('remainingTime')}
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-[#2563EB] dark:text-blue-400">
                {status.remainingFormatted}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSchedule((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t('bellScheduleBtn')}</span>
              {showSchedule ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible full bell schedule */}
        {showSchedule && (
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {state.bellSchedule.map((slot) => {
              const isCurrent = status.currentPeriod === slot.period;
              return (
                <div
                  key={slot.period}
                  className={`rounded-xl border p-3 transition-colors ${
                    isCurrent
                      ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {formatPeriodBadge(slot.period)}
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold text-[#0F172A] dark:text-white mt-0.5">
                    {slot.start} – {slot.end}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
