import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { AttendanceStatus, SchoolUser } from '../../types/school';
import { tr } from '../../i18n/localize';

interface TeacherAttendancePanelProps {
  selectedClassId: string;
  selectedSubject: string;
  classStudents: SchoolUser[];
}

export const TeacherAttendancePanel: React.FC<TeacherAttendancePanelProps> = ({
  selectedClassId,
  selectedSubject,
  classStudents,
}) => {
  const { saveAttendanceBatch, lang } = useSchool();
  const [attDate, setAttDate] = useState('2026-12-09');
  const [attPeriod, setAttPeriod] = useState(1);
  const [attStatuses, setAttStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [attSearch, setAttSearch] = useState('');

  const attFilteredStudents = useMemo(() => {
    const q = attSearch.trim().toLowerCase();
    return classStudents.filter((s) => !q || s.fullName.toLowerCase().includes(q));
  }, [classStudents, attSearch]);

  const handleSetAllPresent = () => {
    const map: Record<string, AttendanceStatus> = {};
    classStudents.forEach((s) => {
      map[s.id] = 'present';
    });
    setAttStatuses(map);
  };

  const handleSaveAttendance = () => {
    const entries = classStudents.map((s) => ({
      studentId: s.id,
      status: attStatuses[s.id] || 'present',
    }));
    saveAttendanceBatch(selectedClassId, attDate, attPeriod, selectedSubject, entries);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {tr(lang, 'Davamiyyət', 'Посещаемость', 'Attendance')}
          </h1>
          <p className="text-sm text-[#7A8296] dark:text-slate-300">
            {tr(
              lang,
              'Dərsdə iştirakı qeyd edib yadda saxlayın.',
              'Отмечайте присутствие учеников и сохраняйте.',
              'Mark student attendance and save.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={attDate}
            onChange={(e) => setAttDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
          />
          <select
            value={attPeriod}
            onChange={(e) => setAttPeriod(Number(e.target.value))}
            className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs font-semibold"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((p) => (
              <option key={p} value={p}>
                {p}
                {tr(lang, '-ci dərs', '-й урок', 'th period')}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleSetAllPresent}
            className="px-3.5 py-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
          >
            {tr(lang, 'Hamısını iştirak et', 'Отметить всех', 'Mark all present')}
          </button>
          <button
            type="button"
            onClick={handleSaveAttendance}
            className="px-4 py-2 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold"
          >
            {tr(lang, 'Yadda saxla', 'Сохранить', 'Save')}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={attSearch}
            onChange={(e) => setAttSearch(e.target.value)}
            placeholder={tr(lang, 'Şagird axtar...', 'Поиск ученика...', 'Search student...')}
            className="pl-8 pr-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs w-52"
          />
        </div>
        <span className="text-xs text-[#7A8296] tabular-nums">
          {tr(lang, 'Göstərilən:', 'Показано:', 'Showing:')} {attFilteredStudents.length} /{' '}
          {classStudents.length}
        </span>
      </div>

      <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] divide-y divide-slate-100 dark:divide-slate-800">
        {attFilteredStudents.map((st) => {
          const current = attStatuses[st.id] || 'present';
          return (
            <div
              key={st.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <span className="font-semibold text-sm">{st.fullName}</span>
              <div className="inline-flex items-center gap-1.5">
                {(
                  [
                    {
                      id: 'present',
                      label: tr(lang, 'İştirak edir', 'Присутствует', 'Present'),
                      cls: 'bg-emerald-600 text-white border-emerald-600',
                    },
                    {
                      id: 'absent',
                      label: tr(lang, 'Qayıb', 'Отсутствует', 'Absent'),
                      cls: 'bg-rose-600 text-white border-rose-600',
                    },
                    {
                      id: 'excused',
                      label: tr(lang, 'Üzrlü', 'Уважит.', 'Excused'),
                      cls: 'bg-amber-500 text-white border-amber-500',
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAttStatuses((prev) => ({ ...prev, [st.id]: opt.id }))}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      current === opt.id
                        ? opt.cls
                        : 'border-[#E8ECF5] dark:border-slate-700 text-[#7A8296] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
