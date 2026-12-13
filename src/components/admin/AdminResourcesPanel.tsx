import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  DoorOpen,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ApprovalStatus, DayOfWeek } from '../../types/school';
import { DAYS_OF_WEEK } from '../../utils/grading';
import { localizeDay, localizeRoomCategory, localizeStatus, localizeSubject, tr } from '../../i18n/localize';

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
  const {
    state,
    reviewRoomBooking,
    createRoomBooking,
    createSchoolRoom,
    deleteSchoolRoom,
    lang,
  } = useSchool();
  const [subTab, setSubTab] = useState<'availability' | 'manage' | 'requests'>('availability');
  const [selectedDate, setSelectedDate] = useState('2026-12-15');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApprovalStatus>('ALL');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Quick director booking
  const [quickRoom, setQuickRoom] = useState(state.rooms[0]?.name || '');
  const [quickPeriod, setQuickPeriod] = useState(3);
  const [quickPurpose, setQuickPurpose] = useState('');

  // Create room form
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomCategory, setNewRoomCategory] = useState('Kabinet');
  const [newRoomCapacity, setNewRoomCapacity] = useState(30);
  const [newRoomFloor, setNewRoomFloor] = useState('');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState<string | null>(null);

  useEffect(() => {
    if (state.rooms.length > 0 && !state.rooms.some((r) => r.name === quickRoom)) {
      setQuickRoom(state.rooms[0].name);
    } else if (state.rooms.length === 0 && quickRoom) {
      setQuickRoom('');
    }
  }, [state.rooms, quickRoom]);

  const pendingCount = useMemo(
    () => state.roomBookings.filter((b) => b.status === 'Gözləmədə').length,
    [state.roomBookings]
  );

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

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.roomBookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (
        q &&
        !b.roomName.toLowerCase().includes(q) &&
        !b.teacherName.toLowerCase().includes(q) &&
        !b.purpose.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.roomBookings, statusFilter, searchQuery]);

  const getSlotOccupant = (roomName: string, period: number) => {
    const approvedBooking = state.roomBookings.find(
      (b) =>
        b.roomName === roomName &&
        b.date === selectedDate &&
        b.period === period &&
        b.status === 'Təsdiqləndi'
    );
    if (approvedBooking) {
      return {
        label: approvedBooking.teacherName.split(' ')[0],
        detail: approvedBooking.purpose,
        kind: 'booking' as const,
      };
    }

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
        kind: 'timetable' as const,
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
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#2563EB]" />
            <span>{tr(lang, 'Kabinet və resurs idarəetməsi', 'Управление кабинетами и ресурсами', 'Room & resource management')}</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              'Məktəb daxilində yeni kabinet yaradın, silin, boş vaxt cədvəlini və bron sorğularını idarə edin',
              'Создавайте и удаляйте кабинеты, управляйте свободными слотами и запросами на бронирование',
              'Create or delete school rooms, view availability schedule, and manage booking requests'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(lang, 'Kabinet və ya müəllim...', 'Кабинет или учитель...', 'Room or teacher...')}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-48"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSubTab('availability')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'availability'
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Boş vaxt cədvəli', 'Свободное время', 'Availability')}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('manage')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'manage'
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Kabinetləri yarat / sil', 'Создать / удалить кабинеты', 'Create / delete rooms')} ({state.rooms.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('requests')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subTab === 'requests'
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {tr(lang, 'Bron sorğuları', 'Запросы на бронь', 'Booking requests')} ({pendingCount})
            </button>
          </div>
        </div>
      </div>

      {subTab === 'availability' ? (
        <div className="space-y-6">
          {/* Date Selector & Quick Book Bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex items-center gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {tr(lang, 'Tarix', 'Дата', 'Date')} ({DAYS_OF_WEEK.includes(selectedDayAz) ? localizeDay(selectedDayAz, lang) : ''})
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setSubTab('manage')}
                className="mt-5 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#1E3A8A] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Kabinet əlavə et / sil', 'Добавить / удалить кабинет', 'Add / delete room')}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!quickPurpose.trim() || !quickRoom) return;
                createRoomBooking({
                  roomName: quickRoom,
                  date: selectedDate,
                  period: quickPeriod,
                  purpose: quickPurpose.trim(),
                });
                setQuickPurpose('');
              }}
              className="flex flex-wrap items-end gap-2"
            >
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {tr(lang, 'Kabinet', 'Кабинет', 'Room')}
                </label>
                <select
                  value={quickRoom}
                  onChange={(e) => setQuickRoom(e.target.value)}
                  disabled={state.rooms.length === 0}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
                >
                  {state.rooms.map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {tr(lang, 'Dərs', 'Урок', 'Period')}
                </label>
                <select
                  value={quickPeriod}
                  onChange={(e) => setQuickPeriod(Number(e.target.value))}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                    <option key={p} value={p}>
                      {tr(lang, `${p}-ci dərs`, `${p}-й урок`, `Period ${p}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  {tr(lang, 'Təyinat', 'Назначение', 'Purpose')}
                </label>
                <input
                  type="text"
                  required
                  value={quickPurpose}
                  onChange={(e) => setQuickPurpose(e.target.value)}
                  placeholder={tr(lang, 'Tədbir / dərs adı...', 'Мероприятие / урок...', 'Event / lesson title...')}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs w-48"
                />
              </div>
              <button
                type="submit"
                disabled={!quickRoom}
                className="px-4 py-2 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold disabled:opacity-50"
              >
                {tr(lang, 'Bron et', 'Забронировать', 'Book')}
              </button>
            </form>
          </div>

          {/* Availability Matrix */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3.5 px-5 font-semibold">{tr(lang, 'Kabinet / resurs', 'Кабинет / ресурс', 'Room / resource')}</th>
                  {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                    <th key={p} className="py-3.5 px-2.5 text-center font-mono">
                      {tr(lang, `${p}-ci dərs`, `${p}-й ур.`, `P${p}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRooms.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                      {tr(lang, 'Heç bir kabinet tapılmadı.', 'Кабинеты не найдены.', 'No rooms found.')}
                    </td>
                  </tr>
                ) : (
                  filteredRooms.map((room) => (
                    <tr key={room.id}>
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-sm text-[#0F172A] dark:text-white">
                          {room.name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {localizeRoomCategory(room.category, lang)} · {room.capacity} {tr(lang, 'yer', 'мест', 'seats')}
                          {room.floor ? ` · ${room.floor}` : ''}
                        </div>
                      </td>
                      {[1, 2, 3, 4, 5, 6, 7].map((period) => {
                        const occ = getSlotOccupant(room.name, period);
                        return (
                          <td key={period} className="py-2.5 px-2 text-center">
                            {occ ? (
                              <div
                                title={occ.detail}
                                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold ${
                                  occ.kind === 'booking'
                                    ? 'bg-blue-500/12 text-[#1E3A8A] dark:text-blue-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {occ.label}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setQuickRoom(room.name);
                                  setQuickPeriod(period);
                                }}
                                className="w-full py-1.5 rounded-lg text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                              >
                                {tr(lang, 'Boş', 'Свободно', 'Free')}
                              </button>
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
        </div>
      ) : subTab === 'manage' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateRoom}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 font-display font-bold text-lg text-[#0F172A] dark:text-white">
              <DoorOpen className="w-5 h-5 text-[#2563EB]" />
              <span>{tr(lang, 'Yeni məktəb kabineti yarat', 'Создать новый кабинет', 'Create new school room')}</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tr(
                lang,
                'Yaradılan kabinetlər həm direktor cədvəlində, həm də müəllimlərin kabinet bron siyahısında dərhal aktiv olur.',
                'Созданные кабинеты сразу становятся доступны в расписании директора и в форме бронирования учителей.',
                'Created rooms become immediately available in the director schedule and teacher booking list.'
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Kateqoriya', 'Категория', 'Category')}</label>
                <select
                  value={newRoomCategory}
                  onChange={(e) => setNewRoomCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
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
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={isCreatingRoom}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white font-semibold text-sm disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>
                {isCreatingRoom
                  ? tr(lang, 'Yaradılır...', 'Создание...', 'Creating...')
                  : tr(lang, 'Kabineti yarat', 'Создать кабинет', 'Create room')}
              </span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            <div className="px-5 py-4 flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                {tr(lang, 'Mövcud məktəb kabinetləri', 'Существующие кабинеты', 'Existing school rooms')} ({filteredRooms.length})
              </h3>
            </div>
            {filteredRooms.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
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
                      <div className="font-display font-bold text-sm text-[#0F172A] dark:text-white">
                        {room.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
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
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-end">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ApprovalStatus)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="ALL">{tr(lang, 'Bütün statuslar', 'Все статусы', 'All statuses')}</option>
              <option value="Gözləmədə">{localizeStatus('Gözləmədə', lang)}</option>
              <option value="Təsdiqləndi">{localizeStatus('Təsdiqləndi', lang)}</option>
              <option value="Rədd edildi">{localizeStatus('Rədd edildi', lang)}</option>
            </select>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRequests.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tr(lang, 'Bu filtr üzrə bron sorğusu tapılmadı.', 'Запросы на бронирование не найдены.', 'No booking requests match this filter.')}
              </div>
            ) : (
              filteredRequests.map((bk) => {
                const isRejecting = rejectingId === bk.id;
                return (
                  <div key={bk.id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                          {bk.roomName} ·{' '}
                          <span className="font-mono text-xs text-slate-500">
                            {bk.date} · {tr(lang, `${bk.period}-ci dərs`, `${bk.period}-й урок`, `Period ${bk.period}`)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500">
                          {tr(lang, 'Sorğuçu:', 'Заявитель:', 'Requester:')}{' '}
                          <strong className="text-slate-700 dark:text-slate-200">{bk.teacherName}</strong> ·{' '}
                          {bk.purpose}
                        </div>
                        {bk.rejectionReason && (
                          <div className="text-xs text-rose-600 dark:text-rose-400">
                            {tr(lang, 'Səbəb:', 'Причина:', 'Reason:')} {bk.rejectionReason}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold mr-2 ${
                            bk.status === 'Təsdiqləndi'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : bk.status === 'Rədd edildi'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {bk.status === 'Təsdiqləndi' ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : bk.status === 'Rədd edildi' ? (
                            <XCircle className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                          <span>{localizeStatus(bk.status, lang)}</span>
                        </span>

                        {bk.status === 'Gözləmədə' && (
                          <>
                            <button
                              type="button"
                              onClick={() => reviewRoomBooking(bk.id, 'Təsdiqləndi')}
                              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                            >
                              {tr(lang, 'Təsdiqlə', 'Одобрить', 'Approve')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectingId(isRejecting ? null : bk.id);
                                setRejectionReason('');
                              }}
                              className="px-3.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-semibold"
                            >
                              {tr(lang, 'Rədd et', 'Отклонить', 'Reject')}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {isRejecting && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder={tr(lang, 'Rədd edilmə səbəbini yazın...', 'Укажите причину отклонения...', 'Enter rejection reason...')}
                          className="flex-1 px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-[#F8FAFC] dark:bg-slate-950 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            reviewRoomBooking(
                              bk.id,
                              'Rədd edildi',
                              rejectionReason.trim() ||
                                tr(lang, 'Kabinet həmin saatda məşğuldur.', 'Кабинет занят в это время.', 'Room is occupied during this period.')
                            );
                            setRejectingId(null);
                            setRejectionReason('');
                          }}
                          className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
                        >
                          {tr(lang, 'Təsdiqlə və rədd et', 'Подтвердить отклонение', 'Confirm rejection')}
                        </button>
                      </div>
                    )}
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
