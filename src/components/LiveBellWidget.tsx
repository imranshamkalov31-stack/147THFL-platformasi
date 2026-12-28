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
      ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60'
      : status.state === 'break'
      ? 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60'
      : 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700';

  const barColor =
    status.state === 'lesson'
      ? 'bg-emerald-600'
      : status.state === 'break'
      ? 'bg-amber-600'
      : 'bg-[#0B1F3A] dark:bg-blue-500';

  const formatPeriodBadge = (period: number) => {
    if (lang === 'az') return `${period}-ci ${t('lessonWord')}`;
    if (lang === 'ru') return `${period}-й ${t('lessonWord')}`;
    return `Period ${period}`;
  };

  return (
    <section
      aria-label={t('bellScheduleBtn')}
      className="bg-white dark:bg-[#0F172A] border-b border-[#E2E6EC] dark:border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: Official Baku Time */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 rounded-md bg-[#0B1F3A] dark:bg-slate-800 text-white flex items-center justify-center shrink-0">
              <Clock className="w-4.5 h-4.5" />
            </div>
            <div className="leading-tight">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t('bakuTime')} · {status.bakuDateFormatted}
              </div>
              <div className="font-mono tabular-nums text-xl font-bold text-[#0B1F3A] dark:text-white tracking-tight">
                {status.bakuTimeFormatted}
              </div>
            </div>
          </div>

          {/* Center: Lesson Status & Progress */}
          <div className="flex-1 lg:px-8 lg:border-x border-slate-200 dark:border-slate-800 space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border text-xs font-semibold shrink-0 ${badgeTone}`}
                >
                  <Bell className="w-3 h-3" />
                  {status.state === 'lesson' && status.currentPeriod
                    ? formatPeriodBadge(status.currentPeriod)
                    : status.state === 'break'
                    ? t('breakWord')
                    : status.state === 'before_school'
                    ? t('prepWord')
                    : t('offHoursWord')}
                </span>
                <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {status.headline}
                </span>
              </div>
              {status.periodTimeRange && (
                <span className="font-mono tabular-nums text-xs font-medium text-slate-500 dark:text-slate-400">
                  {status.periodTimeRange}
                </span>
              )}
            </div>

            <div className="w-full h-1.5 rounded-sm bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${barColor}`}
                style={{ width: `${status.progressPercent}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate pr-2">{status.subline}</span>
              <span className="font-mono tabular-nums shrink-0">
                {status.progressPercent}%
              </span>
            </div>
          </div>

          {/* Right: Remaining Time & Toggle */}
          <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0">
            <div className="text-left lg:text-right leading-tight">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t('remainingTime')}
              </div>
              <div className="font-mono tabular-nums text-xl font-bold text-[#0B1F3A] dark:text-white tracking-tight">
                {status.remainingFormatted}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSchedule((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              <span>{t('bellScheduleBtn')}</span>
              {showSchedule ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Official Bell Schedule Table Strip */}
        {showSchedule && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {state.bellSchedule.map((slot) => {
              const isCurrent = status.currentPeriod === slot.period;
              return (
                <div
                  key={slot.period}
                  className={`rounded-md border px-3 py-2.5 transition-colors ${
                    isCurrent
                      ? 'border-[#0B1F3A] dark:border-blue-500 bg-[#0B1F3A]/5 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900'
                  }`}
                >
                  <div
                    className={`text-[11px] font-semibold ${
                      isCurrent
                        ? 'text-[#0B1F3A] dark:text-blue-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {formatPeriodBadge(slot.period)}
                  </div>
                  <div className="font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-1">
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
