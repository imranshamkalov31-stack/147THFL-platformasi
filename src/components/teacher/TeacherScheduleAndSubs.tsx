import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Calendar, Search } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DAYS_OF_WEEK } from '../../utils/grading';

export const TeacherScheduleAndSubs: React.FC = () => {
  const { state, currentUser } = useSchool();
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
        !sub.absentTeacherName.toLowerCase().includes(q) &&
        !sub.substituteTeacherName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.substitutions, currentUser, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Calendar className="w-6 h-6 text-[#2563EB]" />
            <span>Şəxsi dərs cədvəlim və əvəzetmələr</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Həftə ərzində bütün siniflərdəki dərs saatlarınız ({mySlots.length} saat/həftə) və əvəzetmə cədvəli
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Sinif və ya fənn axtar..."
            className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-48"
          />
        </div>
      </div>

      {/* Substitutions Involving Current Teacher */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 font-display font-bold text-base">
          <ArrowRightLeft className="w-4 h-4 text-[#2563EB]" />
          <span>Mənə aid əvəzetmələr ({mySubstitutions.length})</span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {mySubstitutions.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Hazırda sizə aid əvəzetmə qeydi yoxdur.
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
                          Əvəz edirsiniz: {sub.absentTeacherName}
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">
                          Sizi əvəz edir: {sub.substituteTeacherName}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {sub.date} · {sub.period}-ci dərs · {clsName} · {sub.subject}
                    </div>
                    {sub.note && (
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        Qeyd: {sub.note}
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
              if (q && !clsName.toLowerCase().includes(q) && !s.subject.toLowerCase().includes(q)) {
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
                <span className="font-display font-bold">{day}</span>
                <span className="font-mono text-xs text-slate-500">{daySlots.length} dərs</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {daySlots.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">Dərs yoxdur</div>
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
                              {clsName} · {slot.subject}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              Otaq {slot.room}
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
