import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FilePlus2,
  Search,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { AttendanceStatus, SchoolUser } from '../../types/school';

interface ParentAttendanceDetailProps {
  child: SchoolUser;
  onRequestExcuse: (date: string, subject: string) => void;
}

export const ParentAttendanceDetail: React.FC<ParentAttendanceDetailProps> = ({
  child,
  onRequestExcuse,
}) => {
  const { state } = useSchool();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AttendanceStatus>('ALL');

  const childAttendance = useMemo(
    () =>
      state.attendance
        .filter((a) => a.studentId === child.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.attendance, child.id]
  );

  const presentCount = childAttendance.filter((a) => a.status === 'present').length;
  const excusedCount = childAttendance.filter((a) => a.status === 'excused').length;
  const absentCount = childAttendance.filter((a) => a.status === 'absent').length;
  const ratePct =
    childAttendance.length > 0
      ? Math.round(((presentCount + excusedCount) / childAttendance.length) * 100)
      : 100;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return childAttendance.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (
        q &&
        !rec.subject.toLowerCase().includes(q) &&
        !rec.date.includes(q) &&
        !(rec.reason || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [childAttendance, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
          <Clock className="w-6 h-6 text-[#2563EB]" />
          <span>{child.fullName} — Davamiyyət tarixçəsi</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Dərslərdə iştirak, üzrlü və üzrsüz qayıblar · Üzrsüz qayıb üçün bir kliklə icazə ərizəsi yazın
        </p>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">İştirak edilib</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {presentCount} dərs
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Üzrlü qayıb</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {excusedCount} dərs
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Üzrsüz qayıb</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
            {absentCount} dərs
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">Ümumi davamiyyət</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-[#1E3A8A] dark:text-blue-400 mt-1">
            {ratePct}%
          </div>
        </div>
      </div>

      {/* History List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <span className="font-display font-bold text-base">
            Qeydlər ({filtered.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Fənn, tarix və ya səbəb..."
                className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs w-44"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | AttendanceStatus)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="ALL">Bütün statuslar</option>
              <option value="present">İştirak edir</option>
              <option value="absent">Üzrsüz qayıb</option>
              <option value="excused">Üzrlü qayıb</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Seçilmiş filtr üzrə davamiyyət qeydi tapılmadı.
            </div>
          ) : (
            filtered.map((att) => {
              const isPresent = att.status === 'present';
              const isExcused = att.status === 'excused';
              return (
                <div
                  key={att.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm text-[#0F172A] dark:text-white">
                      {att.subject} · {att.period}-ci dərs
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {att.date}
                      {att.reason ? ` · Səbəb: ${att.reason}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        isPresent
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : isExcused
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isPresent ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : isExcused ? (
                        <Clock className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isPresent
                          ? 'İştirak edir'
                          : isExcused
                          ? 'Üzrlü qayıb'
                          : 'Üzrsüz qayıb'}
                      </span>
                    </span>

                    {att.status === 'absent' && (
                      <button
                        type="button"
                        onClick={() => onRequestExcuse(att.date, att.subject)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 text-[#1E3A8A] dark:text-blue-300 text-xs font-semibold hover:bg-blue-100/70 dark:hover:bg-blue-950/50 transition-colors"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" />
                        <span>İcazə ərizəsi yaz</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
