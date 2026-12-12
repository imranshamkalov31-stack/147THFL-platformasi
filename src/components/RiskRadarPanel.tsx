import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  Printer,
  Send,
  ShieldAlert,
  TrendingDown,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { SchoolUser } from '../types/school';
import { calculateSemesterScore, calculateStudentGPA } from '../utils/grading';
import { TranscriptModal } from './TranscriptModal';
import { localizeSubject } from '../i18n/localize';

interface RiskRadarPanelProps {
  scope?: 'all' | 'homeroom';
  classIdFilter?: string;
  onOpenChat?: () => void;
}

type RiskLevel = 'critical' | 'watch' | 'stable';
type RiskFilter = 'all' | RiskLevel;

interface StudentRiskReport {
  student: SchoolUser;
  className: string;
  gpa: number;
  unexcusedCount: number;
  excusedCount: number;
  riskLevel: RiskLevel;
  reasons: string[];
  lowestSubject?: { subject: string; score: number };
  drops: string[];
}

export const RiskRadarPanel: React.FC<RiskRadarPanelProps> = ({
  scope = 'all',
  classIdFilter,
  onOpenChat,
}) => {
  const { state, lang, t, sendRiskAlertToParent } = useSchool();
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');
  const [selectedClassId, setSelectedClassId] = useState<string>(classIdFilter || 'ALL');
  const [sentAlertIds, setSentAlertIds] = useState<Record<string, boolean>>({});
  const [transcriptStudent, setTranscriptStudent] = useState<SchoolUser | null>(null);

  const effectiveClassFilter = scope === 'homeroom' && classIdFilter ? classIdFilter : selectedClassId;

  const reports = useMemo<StudentRiskReport[]>(() => {
    const students = state.users.filter((u) => {
      if (u.role !== 'student' || u.archived) return false;
      if (effectiveClassFilter !== 'ALL' && u.classId !== effectiveClassFilter) return false;
      return true;
    });

    return students
      .map((student) => {
        const cls = state.classes.find((c) => c.id === student.classId);
        const grades = state.grades.filter((g) => g.studentId === student.id);
        const attendance = state.attendance.filter((a) => a.studentId === student.id);

        const gpa = calculateStudentGPA(grades);
        const unexcusedCount = attendance.filter((a) => a.status === 'absent').length;
        const excusedCount = attendance.filter((a) => a.status === 'excused').length;

        const reasons: string[] = [];
        const drops: string[] = [];
        let lowestSubject: { subject: string; score: number } | undefined;

        if (grades.length > 0 && gpa < 3.2) {
          reasons.push(`${t('riskReasonGpa')} (${gpa.toFixed(2)})`);
        }

        grades.forEach((rec) => {
          const sem = calculateSemesterScore(rec.ksq, rec.bsq);
          const subjLabel = localizeSubject(rec.subject, lang);
          if (sem !== null && (!lowestSubject || sem < lowestSubject.score)) {
            lowestSubject = { subject: subjLabel, score: sem };
          }
          if (sem !== null && sem < 45) {
            reasons.push(`${t('riskReasonLowSub')}: ${subjLabel} (${sem.toFixed(1)})`);
          }
          for (let i = 1; i < rec.ksq.length; i++) {
            const diff = rec.ksq[i - 1] - rec.ksq[i];
            if (diff >= 12) {
              const dropDetail = `${subjLabel}: ${rec.ksq[i - 1]} → ${rec.ksq[i]} (-${diff})`;
              drops.push(dropDetail);
              reasons.push(`${t('riskReasonDrop')} (${dropDetail})`);
            }
          }
        });

        if (unexcusedCount >= 2) {
          reasons.push(`${t('riskReasonAbsence')} (${unexcusedCount})`);
        }

        let riskLevel: RiskLevel = 'stable';
        if (
          reasons.length >= 2 ||
          (grades.length > 0 && gpa < 3.0) ||
          unexcusedCount >= 3
        ) {
          riskLevel = 'critical';
        } else if (reasons.length === 1) {
          riskLevel = 'watch';
        }

        return {
          student,
          className: cls?.name || '—',
          gpa,
          unexcusedCount,
          excusedCount,
          riskLevel,
          reasons,
          lowestSubject,
          drops,
        };
      })
      .sort((a, b) => {
        const order: Record<RiskLevel, number> = { critical: 0, watch: 1, stable: 2 };
        if (order[a.riskLevel] !== order[b.riskLevel]) {
          return order[a.riskLevel] - order[b.riskLevel];
        }
        return a.gpa - b.gpa;
      });
  }, [state.users, state.classes, state.grades, state.attendance, effectiveClassFilter, lang, t]);

  const counts = useMemo(
    () => ({
      critical: reports.filter((r) => r.riskLevel === 'critical').length,
      watch: reports.filter((r) => r.riskLevel === 'watch').length,
      stable: reports.filter((r) => r.riskLevel === 'stable').length,
    }),
    [reports]
  );

  const visibleReports = useMemo(
    () => reports.filter((r) => riskFilter === 'all' || r.riskLevel === riskFilter),
    [reports, riskFilter]
  );

  const handleSendAlert = (report: StudentRiskReport) => {
    const payloadReasons =
      report.reasons.length > 0
        ? report.reasons
        : [
            lang === 'ru'
              ? 'Рекомендуется дополнительный контроль успеваемости.'
              : lang === 'en'
              ? 'Additional academic follow-up recommended.'
              : 'Akademik irəliləyiş üzrə əlavə nəzarət tövsiyə olunur.',
          ];
    sendRiskAlertToParent(report.student.id, payloadReasons);
    setSentAlertIds((prev) => ({ ...prev, [report.student.id]: true }));
  };

  return (
    <div className="space-y-6">
      {/* Header & Class Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-amber-500 shrink-0" />
            <span>{t('riskTitle')}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t('riskSubtitle')}
          </p>
        </div>

        {scope === 'all' && (
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-[#0F172A] dark:text-white"
            >
              <option value="ALL">{t('riskAll')} ({state.classes.length})</option>
              {state.classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setRiskFilter(riskFilter === 'critical' ? 'all' : 'critical')}
          className={`text-left rounded-2xl border p-5 transition-all ${
            riskFilter === 'critical'
              ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 shadow-xs'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
              {t('riskCritical')}
            </span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#0F172A] dark:text-white mt-2">
            {counts.critical}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            GPA &lt; 3.0 · 3+ {t('transcriptAbsent')}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRiskFilter(riskFilter === 'watch' ? 'all' : 'watch')}
          className={`text-left rounded-2xl border p-5 transition-all ${
            riskFilter === 'watch'
              ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 shadow-xs'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              {t('riskWatch')}
            </span>
            <TrendingDown className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#0F172A] dark:text-white mt-2">
            {counts.watch}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            KSQ -12+ · 2 {t('transcriptAbsent')}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRiskFilter(riskFilter === 'stable' ? 'all' : 'stable')}
          className={`text-left rounded-2xl border p-5 transition-all ${
            riskFilter === 'stable'
              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {t('riskStable')}
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#0F172A] dark:text-white mt-2">
            {counts.stable}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            GPA ≥ 3.2
          </div>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `${t('riskAll')} (${reports.length})` },
            { id: 'critical', label: `${t('riskCritical')} (${counts.critical})` },
            { id: 'watch', label: `${t('riskWatch')} (${counts.watch})` },
            { id: 'stable', label: `${t('riskStable')} (${counts.stable})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setRiskFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
              riskFilter === tab.id
                ? 'bg-[#1E3A8A] dark:bg-[#2563EB] border-[#1E3A8A] dark:border-[#2563EB] text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Student Risk Cards */}
      {visibleReports.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
          {t('riskNoIssues')}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleReports.map((rep) => {
            const levelTone =
              rep.riskLevel === 'critical'
                ? 'border-l-4 border-l-rose-500'
                : rep.riskLevel === 'watch'
                ? 'border-l-4 border-l-amber-500'
                : 'border-l-4 border-l-emerald-500';
            const badgeTone =
              rep.riskLevel === 'critical'
                ? 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/25'
                : rep.riskLevel === 'watch'
                ? 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/25'
                : 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/25';
            const levelLabel =
              rep.riskLevel === 'critical'
                ? t('riskCritical')
                : rep.riskLevel === 'watch'
                ? t('riskWatch')
                : t('riskStable');
            const alreadySent = Boolean(sentAlertIds[rep.student.id]);

            return (
              <div
                key={rep.student.id}
                className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${levelTone}`}
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                      {rep.student.fullName}
                    </span>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {rep.className}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badgeTone}`}
                    >
                      {levelLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    <span>
                      GPA:{' '}
                      <strong
                        className={
                          rep.gpa > 0 && rep.gpa < 3.2
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-[#1E3A8A] dark:text-blue-400'
                        }
                      >
                        {rep.gpa > 0 ? rep.gpa.toFixed(2) : '—'}
                      </strong>
                    </span>
                    <span>
                      {t('transcriptAbsent')}:{' '}
                      <strong
                        className={
                          rep.unexcusedCount >= 2 ? 'text-rose-600 dark:text-rose-400' : ''
                        }
                      >
                        {rep.unexcusedCount}
                      </strong>
                    </span>
                    <span>
                      {t('transcriptExcused')}: <strong>{rep.excusedCount}</strong>
                    </span>
                    {rep.lowestSubject && (
                      <span>
                        Min: {rep.lowestSubject.subject} ({rep.lowestSubject.score.toFixed(1)})
                      </span>
                    )}
                  </div>

                  {rep.reasons.length > 0 && (
                    <ul className="space-y-1 pt-1">
                      {rep.reasons.map((reason, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rep.riskLevel !== 'stable' && (
                    <button
                      type="button"
                      onClick={() => handleSendAlert(rep)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        alreadySent
                          ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500 hover:bg-amber-600 text-white'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t('riskSendAlert')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setTranscriptStudent(rep.student)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#1E3A8A] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{t('riskOpenTabel')}</span>
                  </button>

                  {onOpenChat && (
                    <button
                      type="button"
                      onClick={onOpenChat}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{t('riskMessageBtn')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {transcriptStudent && (
        <TranscriptModal
          student={transcriptStudent}
          onClose={() => setTranscriptStudent(null)}
        />
      )}
    </div>
  );
};
