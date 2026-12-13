import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  Search,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ApprovalKind, ApprovalStatus } from '../../types/school';
import { localizeRoomCategory, localizeStatus, tr } from '../../i18n/localize';

export const TeacherApprovalsResources: React.FC = () => {
  const { state, currentUser, submitApprovalRequest, createRoomBooking, lang } = useSchool();
  const [subTab, setSubTab] = useState<'approvals' | 'rooms'>('approvals');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApprovalStatus>('ALL');

  // Approval request form
  const [appKind, setAppKind] = useState<ApprovalKind>('exam');
  const [appClassId, setAppClassId] = useState(state.classes[0]?.id || '');
  const [appDate, setAppDate] = useState('2026-12-19');
  const [appTitle, setAppTitle] = useState('');
  const [appDetails, setAppDetails] = useState('');

  // Room booking form
  const [bkRoom, setBkRoom] = useState(state.rooms[0]?.name || '');
  const [bkDate, setBkDate] = useState('2026-12-15');
  const [bkPeriod, setBkPeriod] = useState(3);
  const [bkPurpose, setBkPurpose] = useState('');

  useEffect(() => {
    if (state.rooms.length > 0 && !state.rooms.some((r) => r.name === bkRoom)) {
      setBkRoom(state.rooms[0].name);
    } else if (state.rooms.length === 0 && bkRoom) {
      setBkRoom('');
    }
  }, [state.rooms, bkRoom]);

  const myApprovals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.approvalRequests.filter((r) => {
      if (r.requesterName !== currentUser?.fullName && r.requesterRole !== 'teacher') return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (q && !r.title.toLowerCase().includes(q) && !r.details.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [state.approvalRequests, currentUser, statusFilter, searchQuery]);

  const myBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.roomBookings.filter((b) => {
      if (b.teacherId !== currentUser?.id) return false;
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (q && !b.roomName.toLowerCase().includes(q) && !b.purpose.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [state.roomBookings, currentUser, statusFilter, searchQuery]);

  const handleSubmitApproval = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appTitle.trim() || !appDetails.trim()) return;
    submitApprovalRequest({
      kind: appKind,
      title: appTitle.trim(),
      classId: appKind === 'exam' ? appClassId : undefined,
      date: appDate,
      details: appDetails.trim(),
    });
    setAppTitle('');
    setAppDetails('');
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkPurpose.trim()) return;
    createRoomBooking({
      roomName: bkRoom,
      date: bkDate,
      period: bkPeriod,
      purpose: bkPurpose.trim(),
    });
    setBkPurpose('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#2563EB]" />
            <span>
              {tr(
                lang,
                'Direktora təsdiq sorğuları və kabinet bronu',
                'Запросы на одобрение и бронь кабинетов',
                'Director approvals & room bookings'
              )}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              'Sınaq imtahanı, tədbir elanı və xüsusi kabinet bron sorğularını birbaşa direktor təsdiqinə göndərin',
              'Отправляйте заявки на пробные экзамены, объявления о мероприятиях и бронирование кабинетов на утверждение директору',
              'Submit mock exam requests, event notices, and special room bookings directly for director approval'
            )}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setSubTab('approvals')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'approvals'
                ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {tr(lang, 'Təsdiq sorğuları', 'Запросы на одобрение', 'Approval requests')} ({myApprovals.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('rooms')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              subTab === 'rooms'
                ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {tr(lang, 'Kabinet / zal bronu', 'Бронь кабинета / зала', 'Room / hall booking')} ({myBookings.length})
          </button>
        </div>
      </div>

      {/* Shared Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr(lang, 'Başlıq, otaq və ya mətn axtar...', 'Поиск по заголовку, кабинету или тексту...', 'Search title, room, or text...')}
            className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-56"
          />
        </div>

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

      {subTab === 'approvals' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmitApproval}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h2 className="font-display font-bold text-lg">
              {tr(lang, 'Direktor təsdiqinə sorğu göndər', 'Отправить запрос директору', 'Send approval request')}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Sorğu növü', 'Тип запроса', 'Request type')}
                </label>
                <select
                  value={appKind}
                  onChange={(e) => setAppKind(e.target.value as ApprovalKind)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
                >
                  <option value="exam">
                    {tr(lang, 'Sınaq imtahanı / test', 'Пробный экзамен / тест', 'Mock exam / test')}
                  </option>
                  <option value="announcement">
                    {tr(lang, 'Rəsmi tədbir elanı', 'Официальное объявление', 'Official event notice')}
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Tarix', 'Дата', 'Date')}
                </label>
                <input
                  type="date"
                  required
                  value={appDate}
                  onChange={(e) => setAppDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-xs"
                />
              </div>
            </div>

            {appKind === 'exam' && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Hədəf sinif', 'Целевой класс', 'Target class')}
                </label>
                <select
                  value={appClassId}
                  onChange={(e) => setAppClassId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
                >
                  {state.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Başlıq', 'Заголовок', 'Title')}
              </label>
              <input
                type="text"
                required
                value={appTitle}
                onChange={(e) => setAppTitle(e.target.value)}
                placeholder={tr(lang, 'Məs: 10A Az üçün DİM sınaq imtahanı', 'Напр.: Пробный экзамен ГЭЦ для 10A Az', 'e.g. Practice exam for 10A Az')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Əsaslandırma və detallar', 'Обоснование и детали', 'Rationale & details')}
              </label>
              <textarea
                rows={3}
                required
                value={appDetails}
                onChange={(e) => setAppDetails(e.target.value)}
                placeholder={tr(lang, 'İmtahan formatı, sual sayı və ya tədbirin proqramı...', 'Формат экзамена, число вопросов или программа...', 'Exam format, question count, or event program...')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold"
            >
              <Send className="w-4 h-4" />
              <span>{tr(lang, 'Direktor təsdiqinə göndər', 'Отправить на одобрение', 'Submit for approval')}</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {myApprovals.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tr(lang, 'Seçilmiş filtr üzrə təsdiq sorğusu tapılmadı.', 'Запросы по выбранному фильтру не найдены.', 'No approval requests found for this filter.')}
              </div>
            ) : (
              myApprovals.map((req) => (
                <div key={req.id} className="p-5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-500">
                      {req.date} · {req.requesterName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        req.status === 'Təsdiqləndi'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : req.status === 'Rədd edildi'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {req.status === 'Təsdiqləndi' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : req.status === 'Rədd edildi' ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      <span>{localizeStatus(req.status, lang)}</span>
                    </span>
                  </div>
                  <div className="font-display font-bold text-base">{req.title}</div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{req.details}</p>
                  {req.rejectionReason && (
                    <div className="text-xs text-rose-600 dark:text-rose-400 pt-1">
                      {tr(lang, 'Direktorun qeydi:', 'Примечание директора:', "Director's note:")} {req.rejectionReason}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmitBooking}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 font-display font-bold text-lg">
              <Building2 className="w-5 h-5 text-[#2563EB]" />
              <span>{tr(lang, 'Kabinet / zal bron sorğusu', 'Заявка на бронь кабинета / зала', 'Room / hall booking request')}</span>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Kabinet və ya resurs', 'Кабинет или ресурс', 'Room or resource')}
              </label>
              <select
                value={bkRoom}
                onChange={(e) => setBkRoom(e.target.value)}
                disabled={state.rooms.length === 0}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
              >
                {state.rooms.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name} ({localizeRoomCategory(r.category, lang)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Tarix', 'Дата', 'Date')}
                </label>
                <input
                  type="date"
                  required
                  value={bkDate}
                  onChange={(e) => setBkDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Dərs saatı', 'Урок', 'Period')}
                </label>
                <select
                  value={bkPeriod}
                  onChange={(e) => setBkPeriod(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                    <option key={p} value={p}>
                      {p}{tr(lang, '-ci dərs', '-й урок', 'th period')}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Təyinat / məqsəd', 'Назначение / цель', 'Purpose / goal')}
              </label>
              <input
                type="text"
                required
                value={bkPurpose}
                onChange={(e) => setBkPurpose(e.target.value)}
                placeholder={tr(lang, 'Məs: 10A Az sinfi ilə laboratoriya işi', 'Напр.: Лабораторная работа с 10A Az', 'e.g. Lab work with class 10A Az')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white font-semibold text-sm"
            >
              {tr(lang, 'Bron sorğusu göndər', 'Отправить заявку на бронь', 'Submit booking request')}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {myBookings.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {tr(lang, 'Seçilmiş filtr üzrə bron sorğunuz yoxdur.', 'Заявок на бронь по выбранному фильтру нет.', 'No booking requests for this filter.')}
              </div>
            ) : (
              myBookings.map((b) => (
                <div
                  key={b.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-sm text-[#0F172A] dark:text-white">
                      {b.roomName} ·{' '}
                      <span className="font-mono text-xs text-slate-500">
                        {b.date} · {b.period}{tr(lang, '-ci dərs', '-й урок', 'th period')}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{b.purpose}</div>
                    {b.rejectionReason && (
                      <div className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">
                        {tr(lang, 'Səbəb:', 'Причина:', 'Reason:')} {b.rejectionReason}
                      </div>
                    )}
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      b.status === 'Təsdiqləndi'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : b.status === 'Rədd edildi'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {localizeStatus(b.status, lang)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
