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
      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
      : status.state === 'break'
      ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
      : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';

  const barColor =
    status.state === 'lesson'
      ? 'bg-green-600 dark:bg-green-500'
      : status.state === 'break'
      ? 'bg-yellow-500'
      : 'bg-blue-600';

  const formatPeriodBadge = (period: number) => {
    if (lang === 'az') return `${period}-ci ${t('lessonWord')}`;
    if (lang === 'ru') return `${period}-й ${t('lessonWord')}`;
    return `Period ${period}`;
  };

  return (
    <section
      aria-label={t('bellScheduleBtn')}
      className="max-w-screen-xl mx-auto px-4 lg:px-6 py-6"
    >
      <div className="bg-white border border-gray-200 rounded-lg shadow-xs dark:bg-gray-800 dark:border-gray-700 p-4 sm:p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left: Baku Time */}
          <div className="lg:col-span-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {t('bakuTime')} · {status.bakuDateFormatted}
              </div>
              <div className="font-mono tabular-nums text-xl font-bold text-gray-900 dark:text-white">
                {status.bakuTimeFormatted}
              </div>
            </div>
          </div>

          {/* Center: Lesson Progress */}
          <div className="lg:col-span-6 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-sm ${badgeTone}`}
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
                <span className="text-sm font-semibold text-gray-900 dark:text-white">
                  {status.headline}
                </span>
              </div>
              {status.periodTimeRange && (
                <span className="font-mono tabular-nums text-xs text-gray-500 dark:text-gray-400">
                  {status.periodTimeRange}
                </span>
              )}
            </div>

            <div className="w-full bg-gray-200 rounded-full h-2 dark:bg-gray-700 overflow-hidden">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${barColor}`}
                style={{ width: `${status.progressPercent}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
              <span>{status.subline}</span>
              <span className="font-mono tabular-nums">
                {status.progressPercent}% {t('completedPct')}
              </span>
            </div>
          </div>

          {/* Right: Countdown & Button */}
          <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-4 border-t lg:border-t-0 pt-3 lg:pt-0 border-gray-200 dark:border-gray-700">
            <div className="text-left lg:text-right">
              <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {t('remainingTime')}
              </div>
              <div className="font-mono tabular-nums text-xl font-bold text-blue-700 dark:text-blue-400">
                {status.remainingFormatted}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSchedule((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-gray-900 bg-white border border-gray-300 focus:outline-none hover:bg-gray-100 focus:ring-4 focus:ring-gray-100 font-medium rounded-lg text-xs px-3 py-2 dark:bg-gray-800 dark:text-white dark:border-gray-600 dark:hover:bg-gray-700 dark:focus:ring-gray-700 whitespace-nowrap shrink-0"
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

        {/* Collapsible Flowbite Schedule Strip */}
        {showSchedule && (
          <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {state.bellSchedule.map((slot) => {
              const isCurrent = status.currentPeriod === slot.period;
              return (
                <div
                  key={slot.period}
                  className={`rounded-lg border p-3 transition-colors ${
                    isCurrent
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:border-blue-500'
                      : 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-700/50'
                  }`}
                >
                  <div
                    className={`text-xs font-medium ${
                      isCurrent
                        ? 'text-blue-700 dark:text-blue-300'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {formatPeriodBadge(slot.period)}
                  </div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-gray-900 dark:text-white mt-0.5">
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
