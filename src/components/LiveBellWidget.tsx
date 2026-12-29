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

  const clamped = Math.max(0, Math.min(100, Math.round(status.progressPercent)));
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const formatPeriodBadge = (period: number) => {
    if (lang === 'az') return `${period}-ci ${t('lessonWord')}`;
    if (lang === 'ru') return `${period}-й ${t('lessonWord')}`;
    return `Period ${period}`;
  };

  return (
    <div className="space-y-3">
      {/* Primary Solid Periwinkle Ring Card */}
      <div className="rounded-3xl bg-[#5B6CF9] text-white p-5 shadow-[0_18px_36px_-18px_rgba(91,108,249,0.75)]">
        <div className="flex items-center gap-4">
          <div className="relative flex h-16 w-16 items-center justify-center shrink-0">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
              <circle
                cx="30"
                cy="30"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="4.5"
              />
              <circle
                cx="30"
                cy="30"
                r={radius}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute text-xs font-extrabold font-mono tabular-nums">
              {clamped}%
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/85">
              <Bell className="w-3.5 h-3.5" />
              <span>
                {status.state === 'lesson' && status.currentPeriod
                  ? formatPeriodBadge(status.currentPeriod)
                  : status.state === 'break'
                  ? t('breakWord')
                  : status.state === 'before_school'
                  ? t('prepWord')
                  : t('offHoursWord')}
              </span>
              {status.periodTimeRange && (
                <span className="font-mono opacity-80">· {status.periodTimeRange}</span>
              )}
            </div>
            <div className="font-display text-base font-extrabold leading-snug truncate">
              {status.headline}
            </div>
            <div className="text-xs text-white/80 truncate">{status.subline}</div>
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-white/20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <Clock className="w-4 h-4 text-white/85" />
            <span className="font-mono font-bold tabular-nums">{status.bakuTimeFormatted}</span>
            <span className="text-white/75 hidden sm:inline">· {status.bakuDateFormatted}</span>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-white/75 mr-1.5">{t('remainingTime')}</span>
            <span className="font-mono text-sm font-extrabold tabular-nums">
              {status.remainingFormatted}
            </span>
          </div>
        </div>
      </div>

      {/* Collapsible Bell Timetable */}
      <div className="rounded-2xl border border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSchedule((prev) => !prev)}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-[#1F2430] dark:text-white hover:bg-[#F7F8FC] dark:hover:bg-[#222A42] transition-colors"
        >
          <span>{t('bellScheduleBtn')}</span>
          {showSchedule ? (
            <ChevronUp className="w-4 h-4 text-[#5B6CF9]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#7A8296]" />
          )}
        </button>

        {showSchedule && (
          <div className="px-4 pb-4 pt-1 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {state.bellSchedule.map((slot) => {
              const isCurrent = status.currentPeriod === slot.period;
              return (
                <div
                  key={slot.period}
                  className={`rounded-2xl p-2.5 transition-colors ${
                    isCurrent
                      ? 'bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/25 dark:text-indigo-200'
                      : 'bg-[#F7F8FC] text-[#1F2430] dark:bg-[#151C2C] dark:text-slate-200'
                  }`}
                >
                  <div className="text-[10px] font-bold opacity-75">
                    {formatPeriodBadge(slot.period)}
                  </div>
                  <div className="font-mono tabular-nums text-xs font-bold mt-0.5">
                    {slot.start} – {slot.end}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
