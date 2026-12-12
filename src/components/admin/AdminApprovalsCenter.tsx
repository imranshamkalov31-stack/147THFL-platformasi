import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ApprovalKind, ApprovalStatus } from '../../types/school';

export const AdminApprovalsCenter: React.FC = () => {
  const { state, reviewApprovalRequest } = useSchool();
  const [kindFilter, setKindFilter] = useState<'ALL' | ApprovalKind>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApprovalStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const kindLabel = (kind: ApprovalKind) => {
    switch (kind) {
      case 'exam':
        return 'Sınaq imtahanı / test';
      case 'announcement':
        return 'Rəsmi tədbir elanı';
      case 'parent_request':
        return 'Valideyn icazə sorğusu';
    }
  };

  const pendingCount = useMemo(
    () => state.approvalRequests.filter((r) => r.status === 'Gözləmədə').length,
    [state.approvalRequests]
  );

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.approvalRequests.filter((req) => {
      if (kindFilter !== 'ALL' && req.kind !== kindFilter) return false;
      if (statusFilter !== 'ALL' && req.status !== statusFilter) return false;
      if (
        q &&
        !req.title.toLowerCase().includes(q) &&
        !req.requesterName.toLowerCase().includes(q) &&
        !req.details.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.approvalRequests, kindFilter, statusFilter, searchQuery]);

  const handleConfirmReject = (id: string) => {
    const reason = rejectionReason.trim() || 'Direktor tərəfindən təsdiqlənmədi.';
    reviewApprovalRequest(id, 'Rədd edildi', reason);
    setRejectingId(null);
    setRejectionReason('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
            <span>Təsdiq və nəzarət mərkəzi</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Müəllimlərin sınaq imtahanları, rəsmi tədbir elanları və valideyn icazə sorğularının təsdiq axını
          </p>
        </div>

        <div className="font-mono tabular-nums text-xs font-semibold text-amber-600 dark:text-amber-400">
          Gözləyən sorğular: {pendingCount}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: 'Hamısı' },
              { id: 'exam', label: 'Sınaq imtahanları' },
              { id: 'announcement', label: 'Tədbir elanları' },
              { id: 'parent_request', label: 'Valideyn icazələri' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKindFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                kindFilter === tab.id
                  ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ApprovalStatus)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
          >
            <option value="ALL">Bütün statuslar</option>
            <option value="Gözləmədə">Gözləmədə</option>
            <option value="Təsdiqləndi">Təsdiqləndi</option>
            <option value="Rədd edildi">Rədd edildi</option>
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Axtarış..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs w-48"
            />
          </div>
        </div>
      </div>

      {/* Queue List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
        {filteredRequests.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Seçilmiş filtr üzrə təsdiq sorğusu tapılmadı.
          </div>
        ) : (
          filteredRequests.map((req) => {
            const clsName = req.classId
              ? state.classes.find((c) => c.id === req.classId)?.name
              : null;
            const isRejecting = rejectingId === req.id;

            return (
              <div key={req.id} className="p-5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                        {kindLabel(req.kind)}
                      </span>
                      <span>·</span>
                      <span>{req.requesterName}</span>
                      {clsName && (
                        <>
                          <span>·</span>
                          <span>Sinif {clsName}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="font-mono tabular-nums">{req.date}</span>
                    </div>

                    <div className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                      {req.title}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {req.details}
                    </p>

                    {req.status === 'Rədd edildi' && req.rejectionReason && (
                      <div className="text-xs text-rose-600 dark:text-rose-400 pt-1">
                        Rədd edilmə səbəbi: {req.rejectionReason}
                      </div>
                    )}
                    {req.reviewedBy && req.reviewedAt && (
                      <div className="text-[11px] font-mono text-slate-400 pt-0.5">
                        Baxdı: {req.reviewedBy} · {req.reviewedAt}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold mr-2 ${
                        req.status === 'Təsdiqləndi'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : req.status === 'Rədd edildi'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {req.status === 'Təsdiqləndi' ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : req.status === 'Rədd edildi' ? (
                        <XCircle className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                      <span>{req.status}</span>
                    </span>

                    {req.status === 'Gözləmədə' && (
                      <>
                        <button
                          type="button"
                          onClick={() => reviewApprovalRequest(req.id, 'Təsdiqləndi')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                        >
                          Təsdiqlə
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingId(isRejecting ? null : req.id);
                            setRejectionReason('');
                          }}
                          className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold transition-colors"
                        >
                          Rədd et
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isRejecting && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2">
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Rədd edilmə səbəbini qeyd edin..."
                      className="flex-1 px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-[#F8FAFC] dark:bg-slate-950 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleConfirmReject(req.id)}
                      className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold shrink-0"
                    >
                      Səbəblə rədd et
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
