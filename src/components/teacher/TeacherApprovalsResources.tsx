import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Search,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ApprovalKind, ApprovalStatus } from '../../types/school';
import { localizeStatus, tr } from '../../i18n/localize';

export const TeacherApprovalsResources: React.FC = () => {
  const { state, currentUser, submitApprovalRequest, lang } = useSchool();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApprovalStatus>('ALL');

  // Approval request form
  const [appKind, setAppKind] = useState<ApprovalKind>('exam');
  const [appClassId, setAppClassId] = useState(state.classes[0]?.id || '');
  const [appDate, setAppDate] = useState('2026-12-19');
  const [appTitle, setAppTitle] = useState('');
  const [appDetails, setAppDetails] = useState('');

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

  return (
    <div className="space-y-5">
      <div className="flex flex-col @lg:flex-row @lg:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#5B6CF9]" />
            <span>
              {tr(
                lang,
                'Direktora təsdiq sorğuları',
                'Запросы на одобрение директору',
                'Director approval requests'
              )}
            </span>
          </h1>
          <p className="text-sm text-[#7A8296] dark:text-slate-300 mt-0.5">
            {tr(
              lang,
              'Sınaq imtahanı və rəsmi tədbir elanı üçün direktora sorğu göndərin.',
              'Отправляйте директору запросы на пробные экзамены и объявления.',
              'Submit mock exam and official event notice requests to the director.'
            )}
          </p>
        </div>

        <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200 text-xs font-bold self-start @lg:self-auto shrink-0">
          {tr(lang, 'Cəmi sorğu:', 'Всего запросов:', 'Total requests:')} {myApprovals.length}
        </span>
      </div>

      {/* Shared Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr(lang, 'Başlıq və ya mətn axtar...', 'Поиск по заголовку или тексту...', 'Search title or text...')}
            className="pl-9 pr-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs w-full"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ApprovalStatus)}
          className="px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs font-semibold"
        >
          <option value="ALL">{tr(lang, 'Bütün statuslar', 'Все статусы', 'All statuses')}</option>
          <option value="Gözləmədə">{localizeStatus('Gözləmədə', lang)}</option>
          <option value="Təsdiqləndi">{localizeStatus('Təsdiqləndi', lang)}</option>
          <option value="Rədd edildi">{localizeStatus('Rədd edildi', lang)}</option>
        </select>
      </div>

      <div className="grid grid-cols-1 @3xl:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmitApproval}
          className="@3xl:col-span-5 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4"
        >
          <h2 className="font-display font-bold text-base">
            {tr(lang, 'Yeni təsdiq sorğusu', 'Новый запрос на одобрение', 'New approval request')}
          </h2>
          <div className="grid grid-cols-1 @md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Sorğu növü', 'Тип запроса', 'Request type')}
              </label>
              <select
                value={appKind}
                onChange={(e) => setAppKind(e.target.value as ApprovalKind)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-semibold"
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
                className="w-full px-3 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-xs"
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
                className="w-full px-3 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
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
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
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
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-sm font-semibold transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>{tr(lang, 'Direktor təsdiqinə göndər', 'Отправить на одобрение', 'Submit for approval')}</span>
          </button>
        </form>

        <div className="@3xl:col-span-7 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] divide-y divide-slate-100 dark:divide-slate-800">
          {myApprovals.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#7A8296]">
              {tr(lang, 'Seçilmiş filtr üzrə təsdiq sorğusu tapılmadı.', 'Запросы по выбранному фильтру не найдены.', 'No approval requests found for this filter.')}
            </div>
          ) : (
            myApprovals.map((req) => (
              <div key={req.id} className="p-5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[#7A8296] dark:text-slate-400">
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
                <p className="text-sm text-[#7A8296] dark:text-slate-300">{req.details}</p>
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
    </div>
  );
};
