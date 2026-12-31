import React from 'react';
import { Award, BookOpen, CalendarDays, Clock, FileText, Newspaper } from 'lucide-react';
import { AppLanguage } from '../../i18n/translations';
import { localizeSubject, tr } from '../../i18n/localize';
import { SelectedDayDetails } from './types';

interface DayInspectorPanelProps {
  lang: AppLanguage;
  userRole?: string;
  details: SelectedDayDetails;
  classNameMap: Map<string, string>;
  compact?: boolean;
}

export const DayInspectorPanel: React.FC<DayInspectorPanelProps> = ({
  lang,
  userRole,
  details,
  classNameMap,
  compact = false,
}) => {
  const absentCount = details.attendance.filter((a) => a.status === 'absent').length;
  const excusedCount = details.attendance.filter((a) => a.status === 'excused').length;
  const presentCount = details.attendance.filter((a) => a.status === 'present').length;

  return (
    <div
      className={`rounded-2xl border border-[#EEF0F6] dark:border-[#28324A] bg-[#FAFBFD] dark:bg-[#1E273B]/70 p-3 space-y-2.5 ${
        compact ? 'shrink-0' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1F2430] dark:text-white">
            <CalendarDays className="w-3.5 h-3.5 text-[#5B6CF9] shrink-0" />
            <span className="truncate">{details.dateFormatted}</span>
          </div>
          <div className="text-[11px] font-medium text-[#7A8296] dark:text-slate-400 mt-0.5">
            {details.weekdayName} · {details.season.label}
          </div>
        </div>
        {details.totalEvents > 0 && (
          <span className="inline-flex items-center justify-center rounded-full bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200 px-2 py-0.5 text-[10px] font-bold shrink-0">
            {details.totalEvents}
          </span>
        )}
      </div>

      <div
        className={
          compact
            ? 'space-y-1.5'
            : 'max-h-60 overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5'
        }
      >
        {details.exams.map((ex) => (
          <div
            key={ex.id}
            className="rounded-xl border border-rose-200/80 dark:border-rose-800/40 bg-rose-50/70 dark:bg-rose-950/30 px-2.5 py-2 text-[11px]"
          >
            <div className="flex items-center justify-between gap-1 font-bold text-rose-700 dark:text-rose-300">
              <span className="inline-flex items-center gap-1 truncate">
                <FileText className="w-3 h-3 shrink-0" />
                {ex.type}: {localizeSubject(ex.subject, lang)}
              </span>
              <span className="text-[10px] shrink-0">{ex.time}</span>
            </div>
            <div className="text-[#636B82] dark:text-slate-300 truncate mt-0.5">
              {ex.title} {classNameMap.get(ex.classId) ? `· ${classNameMap.get(ex.classId)}` : ''} · {ex.room}
            </div>
          </div>
        ))}

        {details.homeworks.map((hw) => (
          <div
            key={hw.id}
            className="rounded-xl border border-[#DCE1FF] dark:border-indigo-800/40 bg-[#ECEEFF]/60 dark:bg-indigo-950/30 px-2.5 py-2 text-[11px]"
          >
            <div className="flex items-center gap-1 font-bold text-[#4656E8] dark:text-indigo-300 truncate">
              <BookOpen className="w-3 h-3 shrink-0" />
              <span className="truncate">{localizeSubject(hw.subject, lang)}</span>
            </div>
            <div className="text-[#1F2430] dark:text-slate-200 truncate mt-0.5">{hw.title}</div>
          </div>
        ))}

        {details.dailyGrades.slice(0, 6).map((dg) => (
          <div
            key={dg.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
          >
            <div className="min-w-0">
              <div className="font-semibold text-[#1F2430] dark:text-white truncate">
                {localizeSubject(dg.subject, lang)}
              </div>
              {userRole !== 'student' && (dg.studentName || dg.className) && (
                <div className="text-[10px] text-[#7A8296] dark:text-slate-400 truncate">
                  {dg.studentName} {dg.className ? `(${dg.className})` : ''}
                </div>
              )}
            </div>
            <span className="inline-flex min-h-[24px] min-w-[24px] max-w-[115px] items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 font-bold text-[11px] px-1.5 truncate shrink-0">
              {dg.value !== null && dg.value !== undefined ? dg.value : dg.note || '—'}
            </span>
          </div>
        ))}
        {!compact && details.dailyGrades.length > 6 && (
          <div className="text-[10px] text-center text-[#7A8296] dark:text-slate-400">
            +{details.dailyGrades.length - 6} {tr(lang, 'qiymət daha', 'оценок ещё', 'more grades')}
          </div>
        )}

        {details.attendance.length > 0 && (
          <div className="rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-2 text-[11px]">
            <div className="font-bold text-[#1F2430] dark:text-white mb-1">
              {tr(lang, 'Davamiyyət', 'Посещаемость', 'Attendance')}
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 px-1.5 py-0.5">
                {tr(lang, 'İştirak', 'Был', 'Present')}: {presentCount}
              </span>
              {absentCount > 0 && (
                <span className="rounded-md bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 px-1.5 py-0.5">
                  {tr(lang, 'Qayıb', 'Пропуск', 'Absent')}: {absentCount}
                </span>
              )}
              {excusedCount > 0 && (
                <span className="rounded-md bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 px-1.5 py-0.5">
                  {tr(lang, 'İcazəli', 'Уваж.', 'Excused')}: {excusedCount}
                </span>
              )}
            </div>
          </div>
        )}

        {details.discipline.map((d) => (
          <div
            key={d.id}
            className={`rounded-xl border px-2.5 py-1.5 text-[11px] ${
              d.type === 'İntizam'
                ? 'border-amber-200 bg-amber-50/70 dark:border-amber-800/40 dark:bg-amber-950/30'
                : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800/40 dark:bg-emerald-950/30'
            }`}
          >
            <div className="flex items-center gap-1 font-bold text-[#1F2430] dark:text-white truncate">
              <Award className="w-3 h-3 text-emerald-600 dark:text-emerald-300 shrink-0" />
              <span className="truncate">
                {d.type}: {d.title}
              </span>
            </div>
            <div className="text-[10px] text-[#636B82] dark:text-slate-300 truncate">
              {d.studentName}
            </div>
          </div>
        ))}

        {details.appointments.map((ap) => (
          <div
            key={ap.id}
            className="rounded-xl border border-[#DCE1FF] dark:border-indigo-800/40 bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
          >
            <div className="flex items-center justify-between gap-1 font-bold text-[#1F2430] dark:text-white">
              <span className="truncate">
                {tr(lang, 'Görüş', 'Встреча', 'Meeting')}: {ap.topic}
              </span>
              <span className="text-[10px] text-[#5B6CF9] shrink-0">{ap.preferredTime}</span>
            </div>
            <div className="text-[10px] text-[#7A8296] dark:text-slate-400 truncate">
              {ap.parentName} · {ap.status}
            </div>
          </div>
        ))}

        {details.news.map((n) => (
          <div
            key={n.id}
            className="rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
          >
            <div className="flex items-center gap-1 font-bold text-[#1F2430] dark:text-white truncate">
              <Newspaper className="w-3 h-3 text-[#5B6CF9] shrink-0" />
              <span className="truncate">{n.title}</span>
            </div>
            <div className="text-[10px] text-[#7A8296] dark:text-slate-400">{n.category}</div>
          </div>
        ))}

        {!compact &&
          details.notifications.slice(0, 4).map((n) => (
            <div
              key={n.id}
              className="rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#182032] px-2.5 py-1.5 text-[11px]"
            >
              <div className="font-semibold text-[#1F2430] dark:text-white truncate">{n.title}</div>
              <div className="text-[10px] text-[#7A8296] dark:text-slate-400 line-clamp-2">
                {n.message}
              </div>
            </div>
          ))}

        {details.lessons.length > 0 && (
          <div className="pt-1 border-t border-[#E8ECF5] dark:border-[#28324A] space-y-1">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#9AA3B5] dark:text-slate-400">
              <Clock className="w-3 h-3" />
              <span>{tr(lang, 'Həmin günün dərsləri', 'Уроки дня', 'Day schedule')}</span>
            </div>
            {details.lessons.slice(0, compact ? 6 : 5).map((slot) => (
              <div
                key={slot.id}
                className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-lg bg-white/80 dark:bg-[#182032]/80"
              >
                <span className="truncate font-medium text-[#1F2430] dark:text-slate-200">
                  <span className="text-[#5B6CF9] mr-1">{slot.period}.</span>
                  {localizeSubject(slot.subject, lang)}
                </span>
                <span className="text-[10px] text-[#7A8296] dark:text-slate-400 shrink-0">
                  {slot.room}
                </span>
              </div>
            ))}
          </div>
        )}

        {details.totalEvents === 0 && details.lessons.length === 0 && (
          <div className="py-3 text-center text-[11px] text-[#7A8296] dark:text-slate-400">
            {details.isSunday
              ? tr(lang, 'Bazar günü — istirahət günüdür', 'Воскресенье — выходной', 'Sunday — rest day')
              : tr(lang, 'Bu tarix üçün əlavə qeyd yoxdur', 'На эту дату записей нет', 'No records for this date')}
          </div>
        )}
      </div>
    </div>
  );
};
