import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Calendar, Search } from 'lucide-react';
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

  const mySubstitutions = useMemo(() => {
    if (!currentUser) return [];
    const q = searchQuery.trim().toLowerCase();
    return state.substitutions.filter((sub) => {
      const relevant =
        sub.substituteTeacherId === currentUser.id ||
        sub.absentTeacherId === currentUser.id;
      if (!relevant) return false;
      if (
        q &&
        !sub.subject.toLowerCase().includes(q) &&
        !localizeSubject(sub.subject, lang).toLowerCase().includes(q) &&
        !sub.absentTeacherName.toLowerCase().includes(q) &&
        !sub.substituteTeacherName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.substitutions, currentUser, searchQuery, lang]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Calendar className="w-6 h-6 text-[#2563EB]" />
            <span>
              {tr(lang, 'Şəxsi dərs cədvəlim və əvəzetmələr', 'Моё расписание и замены', 'My timetable & substitutions')}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              `Həftə ərzində bütün siniflərdəki dərs saatlarınız (${mySlots.length} saat/həftə) və əvəzetmə cədvəli`,
              `Ваши учебные часы по всем классам за неделю (${mySlots.length} ч./нед.) и график замен`,
              `Your weekly lessons across all classes (${mySlots.length} hrs/week) and substitution schedule`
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
            className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-48"
          />
        </div>
      </div>

      {/* Substitutions Involving Current Teacher */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 font-display font-bold text-base">
          <ArrowRightLeft className="w-4 h-4 text-[#2563EB]" />
          <span>
            {tr(lang, 'Mənə aid əvəzetmələr', 'Мои замены', 'My substitutions')} ({mySubstitutions.length})
          </span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {mySubstitutions.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              {tr(lang, 'Hazırda sizə aid əvəzetmə qeydi yoxdur.', 'На данный момент для вас замен нет.', 'No substitutions assigned to you right now.')}
            </div>
          ) : (
            mySubstitutions.map((sub) => {
              const clsName = state.classes.find((c) => c.id === sub.classId)?.name || sub.classId;
              const isReplacing = sub.substituteTeacherId === currentUser?.id;
              return (
                <div
                  key={sub.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-semibold">
                      {isReplacing ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {tr(lang, 'Əvəz edirsiniz:', 'Вы заменяете:', 'You are covering:')} {sub.absentTeacherName}
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">
                          {tr(lang, 'Sizi əvəz edir:', 'Вас заменяет:', 'Covering for you:')} {sub.substituteTeacherName}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {sub.date} · {sub.period}{tr(lang, '-ci dərs', '-й урок', 'th period')} · {clsName} · {localizeSubject(sub.subject, lang)}
                    </div>
                    {sub.note && (
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {tr(lang, 'Qeyd:', 'Примечание:', 'Note:')} {sub.note}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Weekly Personal Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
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
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between">
                <span className="font-display font-bold">{localizeDay(day, lang)}</span>
                <span className="font-mono text-xs text-slate-500">
                  {daySlots.length} {tr(lang, 'dərs', 'ур.', 'lessons')}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {daySlots.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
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
                          <span className="w-7 h-7 rounded-lg bg-blue-500/10 text-[#2563EB] dark:text-blue-400 font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0">
                            {slot.period}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-sm truncate">
                              {clsName} · {localizeSubject(slot.subject, lang)}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              {tr(lang, 'Otaq', 'Каб.', 'Room')} {slot.room}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-xs text-slate-500 shrink-0">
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
