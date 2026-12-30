import React, { useMemo, useState } from 'react';
import {
  Building2,
  DoorOpen,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { DayOfWeek } from '../../types/school';
import { DAYS_OF_WEEK } from '../../utils/grading';
import { localizeDay, localizeRoomCategory, localizeSubject, tr } from '../../i18n/localize';

function getDayOfWeekAz(dateStr: string): DayOfWeek {
  const dt = new Date(`${dateStr}T12:00:00`);
  const idx = dt.getDay();
  const map: Record<number, DayOfWeek> = {
    1: 'Bazar ertəsi',
    2: 'Çərşənbə axşamı',
    3: 'Çərşənbə',
    4: 'Cümə axşamı',
    5: 'Cümə',
    6: 'Şənbə',
    0: 'Bazar ertəsi',
  };
  return map[idx] || 'Bazar ertəsi';
}

const ROOM_CATEGORIES = [
  'Laboratoriya',
  'Kabinet',
  'Fənn kabineti',
  'Zallar',
  'Məktəb resursu',
];

export const AdminResourcesPanel: React.FC = () => {
  const { state, createSchoolRoom, deleteSchoolRoom, lang } = useSchool();
  const [subTab, setSubTab] = useState<'availability' | 'manage'>('availability');
  const [selectedDate, setSelectedDate] = useState('2026-12-15');
  const [searchQuery, setSearchQuery] = useState('');

  // Create room form
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomCategory, setNewRoomCategory] = useState('Kabinet');
  const [newRoomCapacity, setNewRoomCapacity] = useState(30);
  const [newRoomFloor, setNewRoomFloor] = useState('');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);

  const selectedDayAz = useMemo(() => getDayOfWeekAz(selectedDate), [selectedDate]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.rooms.filter(
      (r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        (r.floor && r.floor.toLowerCase().includes(q))
    );
  }, [state.rooms, searchQuery]);

  const getSlotOccupant = (roomName: string, period: number) => {
    const tt = state.timetables.find(
      (t) =>
        t.room.toLowerCase() === roomName.toLowerCase() &&
        t.day === selectedDayAz &&
        t.period === period
    );
    if (tt) {
      const clsName = state.classes.find((c) => c.id === tt.classId)?.name || tt.classId;
      return {
        label: clsName,
        detail: `${localizeSubject(tt.subject, lang)} (${tt.teacherName})`,
      };
    }
    return null;
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || isCreatingRoom) return;
    setIsCreatingRoom(true);
    const ok = await createSchoolRoom({
      name: newRoomName.trim(),
      category: newRoomCategory,
      capacity: Number(newRoomCapacity) || 30,
      floor: newRoomFloor.trim() || undefined,
    });
    setIsCreatingRoom(false);
    if (ok) {
      setNewRoomName('');
      setNewRoomFloor('');
      setNewRoomCapacity(30);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col @lg:flex-row @lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#5B6CF9]" />
            <span>
              {tr(lang, 'Kabinetlər və resurslar', 'Кабинеты и ресурсы', 'Rooms & resources')}
            </span>
          </h2>
          <p className="text-sm text-[#7A8296] dark:text-slate-300 mt-0.5">
            {tr(
              lang,
              'Məktəb kabinetlərini yaradın, silin və dərs cədvəli üzrə boş saatlara baxın.',
              'Создавайте и удаляйте кабинеты, просматривайте свободные уроки по расписанию.',
              'Create or remove rooms and view timetable occupancy.'
            )}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] self-start @lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('availability')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'availability'
                ? 'bg-[#5B6CF9] text-white'
                : 'text-[#7A8296] dark:text-slate-300'
            }`}
          >
            {tr(lang, 'Boş vaxt cədvəli', 'Свободное время', 'Availability')}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('manage')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'manage'
                ? 'bg-[#5B6CF9] text-white'
                : 'text-[#7A8296] dark:text-slate-300'
            }`}
          >
            {tr(lang, 'Kabinetləri idarə et', 'Управление кабинетами', 'Manage rooms')} ({state.rooms.length})
          </button>
        </div>
      </div>

      {/* Shared Search & Date Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr(lang, 'Kabinet axtar...', 'Поиск кабинета...', 'Search room...')}
            className="pl-9 pr-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs w-full"
          />
        </div>

        {subTab === 'availability' && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#7A8296] dark:text-slate-300">
              {DAYS_OF_WEEK.includes(selectedDayAz) ? localizeDay(selectedDayAz, lang) : ''}
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] font-mono text-xs"
            />
          </div>
        )}
      </div>

      {subTab === 'availability' ? (
        <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-100 dark:border-[#28324A] text-[#7A8296]">
                <th className="py-3 px-4 font-semibold">{tr(lang, 'Kabinet / resurs', 'Кабинет / ресурс', 'Room / resource')}</th>
                {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                  <th key={p} className="py-3 px-2 text-center font-mono">
                    {p}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRooms.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-[#7A8296]">
                    {tr(lang, 'Heç bir kabinet tapılmadı.', 'Кабинеты не найдены.', 'No rooms found.')}
                  </td>
                </tr>
              ) : (
                filteredRooms.map((room) => (
                  <tr key={room.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-sm text-[#1F2430] dark:text-white">
                        {room.name}
                      </div>
                      <div className="text-[11px] text-[#7A8296] dark:text-slate-400">
                        {localizeRoomCategory(room.category, lang)} · {room.capacity} {tr(lang, 'yer', 'мест', 'seats')}
                        {room.floor ? ` · ${room.floor}` : ''}
                      </div>
                    </td>
                    {[1, 2, 3, 4, 5, 6, 7].map((period) => {
                      const occ = getSlotOccupant(room.name, period);
                      return (
                        <td key={period} className="py-2 px-1.5 text-center">
                          {occ ? (
                            <div
                              title={occ.detail}
                              className="px-1.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                            >
                              {occ.label}
                            </div>
                          ) : (
                            <span className="inline-block py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              {tr(lang, 'Boş', 'Своб.', 'Free')}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 @3xl:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleCreateRoom}
            className="@3xl:col-span-5 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4"
          >
            <div className="flex items-center gap-2 font-display font-bold text-base text-[#1F2430] dark:text-white">
              <DoorOpen className="w-5 h-5 text-[#5B6CF9]" />
              <span>{tr(lang, 'Yeni məktəb kabineti yarat', 'Создать новый кабинет', 'Create new school room')}</span>
            </div>
            <p className="text-xs text-[#7A8296] dark:text-slate-300">
              {tr(
                lang,
                'Yeni kabinetlər dərhal dərs cədvəli siyahısına düşür.',
                'Новые кабинеты сразу появляются в списке расписания.',
                'New rooms immediately appear in schedule selectors.'
              )}
            </p>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Kabinet adı və ya nömrəsi', 'Название или номер кабинета', 'Room name or number')}
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder={tr(lang, 'Məs: Robototexnika kabineti 305', 'Напр.: Кабинет робототехники 305', 'e.g. Robotics Lab 305')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Kateqoriya', 'Категория', 'Category')}</label>
                <select
                  value={newRoomCategory}
                  onChange={(e) => setNewRoomCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-semibold"
                >
                  {ROOM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {localizeRoomCategory(cat, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Yer tutumu', 'Вместимость', 'Capacity')}</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={newRoomCapacity}
                  onChange={(e) => setNewRoomCapacity(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Mərtəbə / korpus (istəyə bağlı)', 'Этаж / корпус (необязательно)', 'Floor / wing (optional)')}
              </label>
              <input
                type="text"
                maxLength={40}
                value={newRoomFloor}
                onChange={(e) => setNewRoomFloor(e.target.value)}
                placeholder={tr(lang, 'Məs: 3-cü mərtəbə', 'Напр.: 3-й этаж', 'e.g. 3rd floor')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={isCreatingRoom}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white font-semibold text-sm disabled:opacity-60 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>
                {isCreatingRoom
                  ? tr(lang, 'Yaradılır...', 'Создание...', 'Creating...')
                  : tr(lang, 'Kabineti yarat', 'Создать кабинет', 'Create room')}
              </span>
            </button>
          </form>

          <div className="@3xl:col-span-7 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] divide-y divide-slate-100 dark:divide-slate-800">
            <div className="px-5 py-4 flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#1F2430] dark:text-white">
                {tr(lang, 'Mövcud məktəb kabinetləri', 'Существующие кабинеты', 'Existing school rooms')} ({filteredRooms.length})
              </h3>
            </div>
            {filteredRooms.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#7A8296]">
                {tr(lang, 'Heç bir kabinet tapılmadı.', 'Кабинеты не найдены.', 'No rooms found.')}
              </div>
            ) : (
              filteredRooms.map((room) => {
                const isConfirming = confirmDeleteRoomId === room.id;
                return (
                  <div
                    key={room.id}
                    className="p-4 px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-display font-bold text-sm text-[#1F2430] dark:text-white">
                        {room.name}
                      </div>
                      <div className="text-xs text-[#7A8296] dark:text-slate-400 mt-0.5">
                        {localizeRoomCategory(room.category, lang)} · {tr(lang, 'Tutum:', 'Мест:', 'Capacity:')}{' '}
                        {room.capacity} {tr(lang, 'nəfər', 'чел.', 'people')}
                        {room.floor ? ` · ${room.floor}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteSchoolRoom(room.id);
                              setConfirmDeleteRoomId(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                          >
                            {tr(lang, 'Silməni təsdiqlə', 'Подтвердить удаление', 'Confirm delete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRoomId(null)}
                            className="px-3 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold text-[#7A8296] dark:text-slate-300"
                          >
                            {tr(lang, 'Ləğv et', 'Отмена', 'Cancel')}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRoomId(room.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{tr(lang, 'Sil', 'Удалить', 'Delete')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
