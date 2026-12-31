import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AppLanguage } from '../../i18n/translations';
import { tr } from '../../i18n/localize';
import { SEASON_TABS, WEEKDAY_SHORT, getSeasonMeta } from './calendarUtils';
import { CalendarData, EventDots } from './types';

interface SeasonalCalendarCardProps {
  lang: AppLanguage;
  calendarData: CalendarData;
  calOffset: number;
  selectedDateStr: string;
  todayKey: string;
  eventDotsByDate: Record<string, EventDots>;
  onResetToToday: () => void;
  onJumpToSeason: (targetMonth: number) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectDate: (dateStr: string, monthOffset?: -1 | 0 | 1) => void;
  className?: string;
}

export const SeasonalCalendarCard: React.FC<SeasonalCalendarCardProps> = ({
  lang,
  calendarData,
  calOffset,
  selectedDateStr,
  todayKey,
  eventDotsByDate,
  onResetToToday,
  onJumpToSeason,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
  className = '',
}) => {
  const SeasonIcon = calendarData.season.Icon;
  const isNotToday = calOffset !== 0 || selectedDateStr !== todayKey;

  return (
    <div
      className={`rounded-2xl border p-3 space-y-2.5 transition-colors duration-300 ${calendarData.season.containerClass} ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${calendarData.season.badgeClass}`}
        >
          <SeasonIcon className="w-3 h-3 shrink-0" />
          <span>{calendarData.season.label}</span>
          <span className="opacity-70">· {calendarData.season.termLabel}</span>
        </span>
        {isNotToday && (
          <button
            type="button"
            onClick={onResetToToday}
            className="text-[10px] font-bold text-[#5B6CF9] hover:underline shrink-0"
          >
            {tr(lang, 'Bugün', 'Сегодня', 'Today')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1 bg-white/70 dark:bg-[#182032]/70 p-0.5 rounded-xl border border-black/5 dark:border-white/5">
        {SEASON_TABS.map((tab) => {
          const meta = getSeasonMeta(tab.month, lang);
          const isActive = calendarData.season.key === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onJumpToSeason(tab.month)}
              className={`rounded-lg py-1 text-[10px] font-bold transition-all ${
                isActive
                  ? meta.activeBtnClass
                  : 'text-[#636B82] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {meta.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-0.5">
        <span className="text-sm font-bold text-[#1F2430] dark:text-white pl-1">
          {calendarData.label}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label={tr(lang, 'Əvvəlki ay', 'Предыдущий месяц', 'Previous month')}
            className="flex h-7 w-7 items-center justify-center rounded-xl text-[#7A8296] hover:bg-white/80 hover:text-[#5B6CF9] dark:hover:bg-[#222A42] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label={tr(lang, 'Növbəti ay', 'Следующий месяц', 'Next month')}
            className="flex h-7 w-7 items-center justify-center rounded-xl text-[#7A8296] hover:bg-white/80 hover:text-[#5B6CF9] dark:hover:bg-[#222A42] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {WEEKDAY_SHORT[lang].map((dayLabel) => (
          <div
            key={dayLabel}
            className="text-[10px] font-semibold text-[#7A8296] dark:text-slate-400 pb-1"
          >
            {dayLabel}
          </div>
        ))}
        {calendarData.cells.map((cell) => {
          const isSelected = cell.dateStr === selectedDateStr;
          const dots = eventDotsByDate[cell.dateStr];
          return (
            <div key={cell.dateStr} className="flex items-center justify-center h-9">
              <button
                type="button"
                onClick={() => onSelectDate(cell.dateStr, cell.currentMonth ? 0 : cell.monthOffset)}
                title={cell.dateStr}
                className={`relative flex flex-col items-center justify-center h-8 w-8 rounded-full text-xs font-semibold tabular-nums transition-all ${
                  isSelected
                    ? 'bg-[#5B6CF9] text-white shadow-[0_6px_14px_-4px_rgba(91,108,249,0.65)]'
                    : cell.isToday
                    ? 'ring-2 ring-[#5B6CF9]/60 bg-white/80 text-[#4656E8] dark:bg-[#222A42] dark:text-indigo-200'
                    : cell.currentMonth
                    ? 'text-[#1F2430] hover:bg-white/80 dark:text-slate-200 dark:hover:bg-[#222A42]/80'
                    : 'text-[#B5BDD0] hover:bg-white/50 dark:text-slate-600 dark:hover:bg-[#222A42]/40'
                }`}
              >
                <span className="leading-none">{cell.day}</span>
                {dots && (
                  <span className="flex items-center gap-0.5 mt-0.5 h-1">
                    {dots.exam && (
                      <span
                        className={`h-1 w-1 rounded-full ${isSelected ? 'bg-rose-200' : 'bg-rose-500'}`}
                      />
                    )}
                    {dots.homework && (
                      <span
                        className={`h-1 w-1 rounded-full ${isSelected ? 'bg-amber-200' : 'bg-[#5B6CF9]'}`}
                      />
                    )}
                    {dots.activity && (
                      <span
                        className={`h-1 w-1 rounded-full ${isSelected ? 'bg-emerald-200' : 'bg-emerald-500'}`}
                      />
                    )}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-center gap-3 pt-1 text-[9.5px] font-medium text-[#7A8296] dark:text-slate-400">
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
          {tr(lang, 'İmtahan', 'Экзамен', 'Exam')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[#5B6CF9]" />
          {tr(lang, 'Tapşırıq', 'Задание', 'Task')}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {tr(lang, 'Qeyd', 'Событие', 'Event')}
        </span>
      </div>
    </div>
  );
};
