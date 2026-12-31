import React, { useState } from 'react';
import { BellRing } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DayOfWeek, SectionType } from '../../types/school';
import { DAYS_OF_WEEK } from '../../utils/grading';
import { localizeDay, tr } from '../../i18n/localize';

export const AdminSchedulePanel: React.FC = () => {
  const { state, createClass, updateTimetableSlot, updateBellSchedule, showToast, lang } = useSchool();

  const [clsName, setClsName] = useState('');
  const [clsGrade, setClsGrade] = useState(10);
  const [clsSection, setClsSection] = useState<SectionType>('Az');
  const [clsRoom, setClsRoom] = useState('210');

  const [ttClassId, setTtClassId] = useState(state.classes[0]?.id || '');
  const [ttDay, setTtDay] = useState<DayOfWeek>('Bazar ertəsi');
  const [ttPeriod, setTtPeriod] = useState(1);
  const [ttSubject, setTtSubject] = useState('Riyaziyyat');
  const [ttTeacher, setTtTeacher] = useState('Quliyeva Sevinc');
  const [ttRoom, setTtRoom] = useState('204');

  const [bellDraft, setBellDraft] = useState(() => state.bellSchedule);

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim()) return;
    createClass(clsName, clsGrade, clsSection, clsRoom);
    setClsName('');
  };

  const handleUpdateSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const targetClassId = ttClassId || state.classes[0]?.id || '';
    if (!targetClassId) {
      showToast(tr(lang, 'Əvvəlcə sinif yaradın.', 'Сначала создайте класс.', 'Please create a class first.'), 'warning');
      return;
    }
    updateTimetableSlot({
      classId: targetClassId,
      day: ttDay,
      period: ttPeriod,
      subject: ttSubject,
      teacherName: ttTeacher,
      room: ttRoom,
    });
  };

  const handleSaveBellSchedule = () => {
    updateBellSchedule(bellDraft);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-5">
        <form
          onSubmit={handleCreateClass}
          className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
        >
          <h2 className="font-display font-bold text-lg">
            {tr(lang, 'Yeni sinif yarat', 'Создать новый класс', 'Create new class')}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Sinif adı', 'Название класса', 'Class name')}</label>
              <input
                type="text"
                required
                value={clsName}
                onChange={(e) => setClsName(e.target.value)}
                placeholder={tr(lang, 'Məs: 9C Az', 'Напр.: 9C Az', 'e.g. 9C Az')}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Bölmə', 'Сектор', 'Section')}</label>
              <select
                value={clsSection}
                onChange={(e) => setClsSection(e.target.value as SectionType)}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              >
                <option value="Az">{tr(lang, 'Azərbaycan bölməsi', 'Азербайджанский сектор', 'Azerbaijani section')}</option>
                <option value="Rus">{tr(lang, 'Rus bölməsi', 'Русский сектор', 'Russian section')}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Paralel (5–11)', 'Параллель (5–11)', 'Grade (5–11)')}</label>
              <input
                type="number"
                min={5}
                max={11}
                value={clsGrade}
                onChange={(e) => setClsGrade(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Əsas otaq', 'Основной кабинет', 'Homeroom')}</label>
              <input
                type="text"
                value={clsRoom}
                onChange={(e) => setClsRoom(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-sm font-semibold"
          >
            {tr(lang, 'Sinfi əlavə et', 'Добавить класс', 'Add class')}
          </button>
        </form>

        <form
          onSubmit={handleUpdateSlot}
          className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
        >
          <h2 className="font-display font-bold text-lg">
            {tr(lang, 'Dərs cədvəlini redaktə et', 'Редактировать расписание уроков', 'Edit timetable slot')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={ttClassId || state.classes[0]?.id || ''}
              onChange={(e) => setTtClassId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-semibold"
            >
              {state.classes.length === 0 ? (
                <option value="">{tr(lang, 'Sinif yoxdur', 'Нет классов', 'No classes')}</option>
              ) : (
                state.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
            <select
              value={ttDay}
              onChange={(e) => setTtDay(e.target.value as DayOfWeek)}
              className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-semibold"
            >
              {DAYS_OF_WEEK.map((d) => (
                <option key={d} value={d}>
                  {localizeDay(d, lang)}
                </option>
              ))}
            </select>
            <select
              value={ttPeriod}
              onChange={(e) => setTtPeriod(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-semibold"
            >
              {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                <option key={p} value={p}>
                  {p}
                  {tr(lang, '-ci dərs', '-й урок', 'th period')}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              value={ttSubject}
              onChange={(e) => setTtSubject(e.target.value)}
              placeholder={tr(lang, 'Fənn', 'Предмет', 'Subject')}
              className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
            <input
              type="text"
              required
              value={ttTeacher}
              onChange={(e) => setTtTeacher(e.target.value)}
              placeholder={tr(lang, 'Müəllim', 'Учитель', 'Teacher')}
              className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
            <input
              type="text"
              required
              value={ttRoom}
              onChange={(e) => setTtRoom(e.target.value)}
              placeholder={tr(lang, 'Otaq', 'Кабинет', 'Room')}
              className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold"
          >
            {tr(lang, 'Dərs saatını yenilə', 'Обновить урок', 'Update lesson slot')}
          </button>
        </form>
      </div>

      <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-[#2563EB]" />
            <div>
              <h2 className="font-display font-bold text-lg">
                {tr(lang, 'Zəng cədvəli', 'Расписание звонков', 'Bell schedule')}
              </h2>
              <p className="text-xs text-[#7A8296] dark:text-slate-300">
                {tr(lang, 'Dəyişikliklər ana səhifədəki sayğacda dərhal görünür.', 'Изменения сразу применяются на главной странице.', 'Changes apply immediately to the home page counter.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSaveBellSchedule}
            className="px-5 py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {tr(lang, 'Zəng saatlarını yadda saxla', 'Сохранить расписание звонков', 'Save bell schedule')}
          </button>
        </div>

        <div className="grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-4 gap-3">
          {bellDraft.map((slot, idx) => (
            <div
              key={slot.period}
              className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-3.5 space-y-2"
            >
              <div className="text-xs font-bold text-[#2563EB]">
                {slot.period}
                {tr(lang, '-ci dərs', '-й урок', 'th period')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="time"
                  value={slot.start}
                  onChange={(e) => {
                    const copy = [...bellDraft];
                    copy[idx] = { ...slot, start: e.target.value };
                    setBellDraft(copy);
                  }}
                  className="px-2 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                />
                <input
                  type="time"
                  value={slot.end}
                  onChange={(e) => {
                    const copy = [...bellDraft];
                    copy[idx] = { ...slot, end: e.target.value };
                    setBellDraft(copy);
                  }}
                  className="px-2 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
