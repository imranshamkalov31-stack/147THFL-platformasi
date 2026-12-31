import React, { useMemo, useState } from 'react';
import { Calendar, Search } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DAYS_OF_WEEK } from '../../utils/grading';
import { localizeDay, localizeSubject, tr } from '../../i18n/localize';

export const TeacherScheduleAndSubs: React.FC = () => {
  const { state, currentUser, lang } = useSchool();
  const [searchQuery, setSearchQuery] = useState('');

  const mySlots = useMemo(() => {
    if (!currentUser) return [];
    const lastName = currentUser.fullName.split(' ')[0].toLowerCase();
    return state.timetables.filter(
      (s) =>
        s.teacherName.toLowerCase() === currentUser.fullName.toLowerCase() ||
        s.teacherName.toLowerCase().includes(lastName)
    );
  }, [state.timetables, currentUser]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2">
            <Calendar className="w-6 h-6 text-[#2563EB]" />
            <span>
              {tr(lang, 'Şəxsi dərs cədvəlim', 'Моё расписание', 'My timetable')}
            </span>
          </h1>
          <p className="text-sm text-[#7A8296] dark:text-slate-300">
            {tr(
              lang,
              `Həftəlik dərs saatlarınız (${mySlots.length} saat).`,
              `Ваши учебные часы (${mySlots.length} ч./нед.).`,
              `Your weekly lessons (${mySlots.length} hrs).`
            )}
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr(lang, 'Sinif və ya fənn axtar...', 'Поиск класса или предмета...', 'Search class or subject...')}
            className="pl-8 pr-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs w-48"
          />
        </div>
      </div>

      {/* Weekly Personal Grid */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 @4xl:grid-cols-3 gap-4">
        {DAYS_OF_WEEK.map((day) => {
          const q = searchQuery.trim().toLowerCase();
          const daySlots = mySlots
            .filter((s) => {
              if (s.day !== day) return false;
              const clsName = state.classes.find((c) => c.id === s.classId)?.name || s.classId;
              if (
                q &&
                !clsName.toLowerCase().includes(q) &&
                !s.subject.toLowerCase().includes(q) &&
                !localizeSubject(s.subject, lang).toLowerCase().includes(q)
              ) {
                return false;
              }
              return true;
            })
            .sort((a, b) => a.period - b.period);

          return (
            <div
              key={day}
              className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-[#28324A] bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between">
                <span className="font-display font-bold">{localizeDay(day, lang)}</span>
                <span className="text-xs text-[#7A8296]">
                  {daySlots.length} {tr(lang, 'dərs', 'ур.', 'lessons')}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {daySlots.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#7A8296] dark:text-slate-400">
                    {tr(lang, 'Dərs yoxdur', 'Уроков нет', 'No lessons')}
                  </div>
                ) : (
                  daySlots.map((slot) => {
                    const clsName =
                      state.classes.find((c) => c.id === slot.classId)?.name || slot.classId;
                    const bell = state.bellSchedule.find((b) => b.period === slot.period);
                    return (
                      <div
                        key={slot.id}
                        className="px-5 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-blue-500/10 text-[#2563EB] dark:text-blue-400 tabular-nums text-xs font-bold flex items-center justify-center shrink-0">
                            {slot.period}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-sm truncate">
                              {clsName} · {localizeSubject(slot.subject, lang)}
                            </div>
                            <div className="text-xs text-[#7A8296]">
                              {tr(lang, 'Otaq', 'Каб.', 'Room')} {slot.room}
                            </div>
                          </div>
                        </div>
                        <span className="tabular-nums text-xs text-[#7A8296] shrink-0">
                          {bell ? `${bell.start}–${bell.end}` : ''}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
