import React, { useEffect, useMemo } from 'react';
import { Download, Printer, X } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { SchoolUser } from '../types/school';
import {
  calculateKsqAverage,
  calculateSemesterScore,
  calculateStudentGPA,
  downloadCSV,
  getGradeColorClasses,
  scoreToFivePointGrade,
} from '../utils/grading';
import { SchoolEmblem } from './MotionPrimitives';
import { localizeSubject, tr } from '../i18n/localize';

interface TranscriptModalProps {
  student: SchoolUser;
  onClose: () => void;
}

export const TranscriptModal: React.FC<TranscriptModalProps> = ({ student, onClose }) => {
  const { state, showToast, lang, t } = useSchool();

  const studentClass = state.classes.find((c) => c.id === student.classId);
  const homeroomTeacher = studentClass?.homeroomTeacherId
    ? state.users.find((u) => u.id === studentClass.homeroomTeacherId)
    : undefined;
  const director = state.users.find((u) => u.role === 'admin');

  const grades = useMemo(
    () => state.grades.filter((g) => g.studentId === student.id),
    [state.grades, student.id]
  );

  const attendance = useMemo(
    () => state.attendance.filter((a) => a.studentId === student.id),
    [state.attendance, student.id]
  );

  const gpa = useMemo(() => calculateStudentGPA(grades), [grades]);
  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const excusedCount = attendance.filter((a) => a.status === 'excused').length;
  const absentCount = attendance.filter((a) => a.status === 'absent').length;
  const attendancePct =
    attendance.length > 0
      ? Math.round(((presentCount + excusedCount) / attendance.length) * 100)
      : 100;

  const docNumber = `THFL-147-${student.id.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase()}`;

  useEffect(() => {
    const cleanup = () => document.body.classList.remove('transcript-print-mode');
    window.addEventListener('afterprint', cleanup);
    return () => {
      cleanup();
      window.removeEventListener('afterprint', cleanup);
    };
  }, []);

  const handlePrint = () => {
    document.body.classList.add('transcript-print-mode');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('transcript-print-mode');
    }, 1500);
  };

  const handleDownloadCSV = () => {
    const rows: string[][] = [
      [
        t('transcriptSubject'),
        t('transcriptDaily'),
        'KSQ',
        t('transcriptKsqAvg'),
        t('transcriptBsq'),
        t('transcriptSemScore'),
        t('transcriptGrade5'),
      ],
    ];
    grades.forEach((rec) => {
      const ksqAvg = calculateKsqAverage(rec.ksq);
      const sem = calculateSemesterScore(rec.ksq, rec.bsq);
      const grade5 = sem !== null ? scoreToFivePointGrade(sem) : null;
      rows.push([
        localizeSubject(rec.subject, lang),
        rec.dailyGrades
          .map((d) =>
            d.value !== null && d.value !== undefined
              ? d.note
                ? `${d.value} (${d.note})`
                : String(d.value)
              : d.note || ''
          )
          .filter(Boolean)
          .join(' ') || '-',
        rec.ksq.join(' ') || '-',
        ksqAvg !== null ? ksqAvg.toFixed(1) : '-',
        rec.bsq !== null ? String(rec.bsq) : '-',
        sem !== null ? sem.toFixed(1) : '-',
        grade5 !== null ? String(grade5) : '-',
      ]);
    });
    downloadCSV(`147THFL_Tabel_${student.fullName.replace(/\s+/g, '_')}.csv`, rows);
    showToast(`${student.fullName} — CSV`, 'success');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-4xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col"
      >
        {/* Top Modal Controls */}
        <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="font-display font-bold text-sm sm:text-base text-[#101412] dark:text-white">
            {t('transcriptBtn')} · {student.fullName}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('downloadCsv')}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F3D2E] dark:bg-[#1B6B4F] text-white text-xs font-semibold hover:opacity-95 transition-opacity"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('printPdf')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Official Document Sheet */}
        <div className="overflow-y-auto p-4 sm:p-8 bg-slate-100/70 dark:bg-slate-950/60">
          <div
            id="printable-transcript-sheet"
            className="bg-white text-[#101412] rounded-xl border border-slate-300 p-6 sm:p-10 shadow-xs space-y-6"
          >
            {/* Official Letterhead */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b-2 border-[#0F3D2E]">
              <div className="flex items-center gap-4">
                <SchoolEmblem size="lg" />
                <div>
                  <div className="text-xs font-semibold text-slate-600 tracking-wide">
                    {t('ministryName')}
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#101412] mt-0.5">
                    147 THFL — {t('transcriptTitle')}
                  </h2>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {t('transcriptTerm')}
                  </div>
                </div>
              </div>

              <div className="text-left sm:text-right font-mono tabular-nums text-xs text-slate-600 space-y-0.5 shrink-0">
                <div>
                  {t('transcriptDocNo')}:{' '}
                  <span className="font-bold text-[#101412]">{docNumber}</span>
                </div>
                <div>2026-12-09 · {tr(lang, 'Bakı', 'Баку', 'Baku')}</div>
              </div>
            </div>

            {/* Student Metadata & Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 px-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <div className="text-slate-500">{tr(lang, 'Şagird', 'Ученик', 'Student')}</div>
                <div className="font-display font-bold text-sm text-[#101412] mt-0.5">
                  {student.fullName}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{tr(lang, 'Sinif', 'Класс', 'Class')}</div>
                <div className="font-bold text-sm text-[#101412] mt-0.5">
                  {studentClass?.name || '—'} ·{' '}
                  {studentClass?.section === 'Rus' ? t('ruSection') : t('azSection')}
                </div>
              </div>
              <div>
                <div className="text-slate-500">{t('previewGpa')}</div>
                <div className="font-mono tabular-nums font-bold text-base text-[#0F3D2E] mt-0.5">
                  {gpa.toFixed(2)} / 5.00
                </div>
              </div>
              <div>
                <div className="text-slate-500">{t('transcriptAttendanceRate')}</div>
                <div className="font-mono tabular-nums font-bold text-base text-emerald-700 mt-0.5">
                  {attendancePct}%
                </div>
              </div>
            </div>

            {/* Grades Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#0F3D2E] text-white text-xs">
                    <th className="py-3 px-4 font-semibold">{t('transcriptSubject')}</th>
                    <th className="py-3 px-3 font-semibold">{t('transcriptDaily')}</th>
                    <th className="py-3 px-3 font-semibold">KSQ</th>
                    <th className="py-3 px-3 font-semibold text-right">
                      {t('transcriptKsqAvg')}
                    </th>
                    <th className="py-3 px-3 font-semibold text-right">
                      {t('transcriptBsq')}
                    </th>
                    <th className="py-3 px-3 font-semibold text-right">
                      {t('transcriptSemScore')}
                    </th>
                    <th className="py-3 px-4 font-semibold text-center">
                      {t('transcriptGrade5')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {grades.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        —
                      </td>
                    </tr>
                  ) : (
                    grades.map((rec, idx) => {
                      const ksqAvg = calculateKsqAverage(rec.ksq);
                      const sem = calculateSemesterScore(rec.ksq, rec.bsq);
                      const final5 = sem !== null ? scoreToFivePointGrade(sem) : null;
                      return (
                        <tr
                          key={rec.id}
                          className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}
                        >
                          <td className="py-2.5 px-4 font-semibold text-[#101412]">
                            {localizeSubject(rec.subject, lang)}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-600">
                            {rec.dailyGrades.length > 0
                              ? rec.dailyGrades
                                  .map((d) =>
                                    d.value !== null && d.value !== undefined
                                      ? d.note
                                        ? `${d.value} (${d.note})`
                                        : String(d.value)
                                      : d.note || ''
                                  )
                                  .filter(Boolean)
                                  .join(', ')
                              : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-slate-700">
                            {rec.ksq.length > 0 ? rec.ksq.join(' · ') : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                            {ksqAvg !== null ? ksqAvg.toFixed(1) : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                            {rec.bsq !== null ? rec.bsq : '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-right font-bold text-[#101412]">
                            {sem !== null ? sem.toFixed(1) : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            {final5 !== null ? (
                              <span
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-md border font-mono tabular-nums text-xs font-bold ${getGradeColorClasses(
                                  final5
                                )}`}
                              >
                                {final5}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Attendance Detail + Official Formula Note */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 pt-1">
              <div className="font-mono tabular-nums">
                {t('transcriptPresent')}: {presentCount} · {t('transcriptExcused')}:{' '}
                {excusedCount} · {t('transcriptAbsent')}: {absentCount}
              </div>
              <div>{t('transcriptFormulaNote')}</div>
            </div>

            {/* Signature & Official Stamp Block */}
            <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
              <div className="text-xs space-y-2">
                <div className="text-slate-500">{t('transcriptDirector')}</div>
                <div className="font-display font-bold text-sm text-[#101412]">
                  {director?.fullName || 'Kəmalə Şahmirova'}
                </div>
                <div className="w-36 border-b border-slate-400 pt-2" />
              </div>

              <div className="text-xs space-y-2">
                <div className="text-slate-500">{t('transcriptHomeroom')}</div>
                <div className="font-display font-bold text-sm text-[#101412]">
                  {homeroomTeacher?.fullName || 'Quliyeva Sevinc'}
                </div>
                <div className="w-36 border-b border-slate-400 pt-2" />
              </div>

              {/* Vector Stamp / Seal */}
              <div className="flex sm:justify-end">
                <div className="w-28 h-28 rounded-full border-2 border-[#0F3D2E]/70 flex flex-col items-center justify-center text-center p-2 text-[#0F3D2E] rotate-[-6deg] select-none bg-blue-50/30">
                  <div className="text-[8px] font-bold tracking-wide leading-tight">
                    {tr(lang, 'Azərbaycan Respublikası', 'Азербайджанская Республика', 'Republic of Azerbaijan')}
                  </div>
                  <div className="font-display font-black text-sm tracking-tight my-0.5">
                    147 THFL
                  </div>
                  <div className="text-[8px] font-semibold leading-tight">
                    {t('transcriptSeal')}
                  </div>
                  <div className="font-mono text-[8px] mt-0.5 text-slate-600">
                    {docNumber}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
