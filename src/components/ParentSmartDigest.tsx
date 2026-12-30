import React, { useMemo } from 'react';
import {
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  MessageSquare,
  Printer,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { SchoolUser } from '../types/school';
import {
  calculateKsqAverage,
  calculateSemesterScore,
  calculateStudentGPA,
  getDaysRemaining,
  scoreToFivePointGrade,
} from '../utils/grading';
import { localizeSubject, tr } from '../i18n/localize';

interface ParentSmartDigestProps {
  child: SchoolUser;
  onOpenChat: () => void;
  onOpenTranscript: () => void;
}

export const ParentSmartDigest: React.FC<ParentSmartDigestProps> = ({
  child,
  onOpenChat,
  onOpenTranscript,
}) => {
  const { state, lang, t } = useSchool();
  const childClass = state.classes.find((c) => c.id === child.classId);

  const analysis = useMemo(() => {
    const grades = state.grades.filter((g) => g.studentId === child.id);
    const attendance = state.attendance.filter((a) => a.studentId === child.id);
    const exams = state.exams
      .filter((e) => e.classId === child.classId)
      .sort((a, b) => a.date.localeCompare(b.date));
    const pendingHomeworks = state.homeworks.filter(
      (hw) => hw.classId === child.classId && !hw.completedByStudentIds.includes(child.id)
    );

    const gpa = calculateStudentGPA(grades);
    const presentCount = attendance.filter((a) => a.status === 'present').length;
    const excusedCount = attendance.filter((a) => a.status === 'excused').length;
    const unexcusedCount = attendance.filter((a) => a.status === 'absent').length;
    const attendanceRate =
      attendance.length > 0
        ? Math.round(((presentCount + excusedCount) / attendance.length) * 100)
        : 100;

    const subjectStats = grades
      .map((rec) => {
        const sem = calculateSemesterScore(rec.ksq, rec.bsq);
        const ksqAvg = calculateKsqAverage(rec.ksq);
        const numericDaily = rec.dailyGrades
          .map((d) => d.value)
          .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v))
          .map((v) => (v > 5 ? scoreToFivePointGrade(v) : v));
        const dailyAvg =
          numericDaily.length > 0
            ? numericDaily.reduce((s, v) => s + v, 0) / numericDaily.length
            : null;
        const score = sem ?? ksqAvg ?? (dailyAvg !== null ? dailyAvg * 20 : 0);
        const drop =
          rec.ksq.length >= 2 ? rec.ksq[rec.ksq.length - 2] - rec.ksq[rec.ksq.length - 1] : 0;
        return {
          subject: rec.subject,
          score,
          sem,
          grade5: sem !== null ? scoreToFivePointGrade(sem) : null,
          drop,
        };
      })
      .sort((a, b) => b.score - a.score);

    const strongest = subjectStats[0] || null;
    const focusSubject = subjectStats[subjectStats.length - 1] || null;

    const guidanceBullets: string[] = [];
    if (focusSubject) {
      const fSubj = localizeSubject(focusSubject.subject, lang);
      if (lang === 'ru') {
        guidanceBullets.push(
          `По предмету «${fSubj}» (${focusSubject.score.toFixed(1)} б.) рекомендуется уделять 25–30 минут в день на повторение базовых формул и заданий.`
        );
      } else if (lang === 'en') {
        guidanceBullets.push(
          `For ${fSubj} (${focusSubject.score.toFixed(1)} pts), aim for 25–30 minutes of guided daily practice focusing on core concepts.`
        );
      } else {
        guidanceBullets.push(
          `${fSubj} (${focusSubject.score.toFixed(1)} bal) üzrə gündə 25–30 dəqiqə təkrar nəticəni yaxşılaşdırar.`
        );
      }
    }

    if (exams[0]) {
      const daysLeft = getDaysRemaining(exams[0].date);
      const exSubj = localizeSubject(exams[0].subject, lang);
      if (lang === 'ru') {
        guidanceBullets.push(
          `До ближайшего экзамена (${exams[0].type} · ${exSubj}) осталось ${daysLeft} дн. Распределите повторение тем на 3 коротких этапа.`
        );
      } else if (lang === 'en') {
        guidanceBullets.push(
          `${exams[0].type} in ${exSubj} is in ${daysLeft} day(s). Split topic revision into 3 focused evening sessions.`
        );
      } else {
        guidanceBullets.push(
          `Növbəti imtahana (${exams[0].type} · ${exSubj}) ${daysLeft} gün qalıb. Mövzuları (${exams[0].topics}) hissə-hissə təkrarlamaq faydalıdır.`
        );
      }
    }

    if (unexcusedCount > 0) {
      if (lang === 'ru') {
        guidanceBullets.push(
          `Зафиксировано неуважительных пропусков: ${unexcusedCount}. При наличии медицинской или семейной причины отправьте электронное заявление учителю.`
        );
      } else if (lang === 'en') {
        guidanceBullets.push(
          `${unexcusedCount} unexcused absence(s) logged. If there was a valid reason, submit an excuse note directly to the teacher.`
        );
      } else {
        guidanceBullets.push(
          `${unexcusedCount} üzrsüz qayıb var. Üzrlü səbəb varsa, icazə ərizəsi bölməsindən sinif rəhbərinə bildirin.`
        );
      }
    } else {
      if (lang === 'ru') {
        guidanceBullets.push(
          `Посещаемость на отличном уровне (${attendanceRate}%). Продолжайте поддерживать стабильный утренний режим.`
        );
      } else if (lang === 'en') {
        guidanceBullets.push(
          `Attendance is strong (${attendanceRate}%). Keep up the consistent morning routine.`
        );
      } else {
        guidanceBullets.push(
          `Davamiyyət yaxşıdır (${attendanceRate}%).`
        );
      }
    }

    return {
      gpa,
      attendanceRate,
      unexcusedCount,
      strongest,
      focusSubject,
      exams,
      pendingHomeworks,
      subjectStats,
      guidanceBullets,
    };
  }, [state.grades, state.attendance, state.exams, state.homeworks, child, lang]);

  return (
    <div className="space-y-6">
      {/* Header + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-[#2563EB] shrink-0" />
            <span>{t('digestTitle')}</span>
          </h1>
          <p className="text-sm text-[#7A8296] dark:text-slate-300 mt-1">
            {child.fullName} ({childClass?.name}) — {t('digestSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('digestPrintBtn')}</span>
          </button>
          <button
            type="button"
            onClick={onOpenTranscript}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs font-semibold text-[#5B6CF9] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <span>{t('transcriptBtn')}</span>
          </button>
          <button
            type="button"
            onClick={onOpenChat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{t('tabParentChat')}</span>
          </button>
        </div>
      </div>

      {/* 4 Weekly Insight KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5">
          <div className="text-xs font-medium text-[#7A8296] dark:text-slate-300">{t('previewGpa')}</div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#5B6CF9] dark:text-blue-400 mt-1.5">
            {analysis.gpa > 0 ? analysis.gpa.toFixed(2) : '—'}
          </div>
          <div className="text-xs text-[#7A8296] dark:text-slate-400 mt-1">
            {t('previewAttendance')}: <strong className="font-mono">{analysis.attendanceRate}%</strong>
          </div>
        </div>

        <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-5">
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{t('digestStrongest')}</span>
          </div>
          <div className="font-display font-bold text-lg text-[#1F2430] dark:text-white mt-1.5 truncate">
            {analysis.strongest ? localizeSubject(analysis.strongest.subject, lang) : '—'}
          </div>
          <div className="font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-300 mt-1 font-semibold">
            {analysis.strongest ? `${analysis.strongest.score.toFixed(1)} / 100` : '—'}
          </div>
        </div>

        <div className="rounded-lg border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 p-5">
          <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
            {t('digestFocus')}
          </div>
          <div className="font-display font-bold text-lg text-[#1F2430] dark:text-white mt-1.5 truncate">
            {analysis.focusSubject ? localizeSubject(analysis.focusSubject.subject, lang) : '—'}
          </div>
          <div className="font-mono tabular-nums text-xs text-amber-700 dark:text-amber-300 mt-1 font-semibold">
            {analysis.focusSubject ? `${analysis.focusSubject.score.toFixed(1)} / 100` : '—'}
          </div>
        </div>

        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5">
          <div className="text-xs font-medium text-[#7A8296] dark:text-slate-300">{t('digestPendingHw')}</div>
          <div className="font-mono tabular-nums text-3xl font-bold text-[#1F2430] dark:text-white mt-1.5">
            {analysis.pendingHomeworks.length}
          </div>
          <div className="text-xs text-[#7A8296] dark:text-slate-400 mt-1 truncate">
            {analysis.exams[0]
              ? `${analysis.exams[0].type}: ${localizeSubject(analysis.exams[0].subject, lang)}`
              : '—'}
          </div>
        </div>
      </div>

      {/* Home Support Plan + Subject Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-[#1F2430] dark:text-white flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-[#2563EB]" />
            <span>{t('digestHomeTipTitle')}</span>
          </h2>
          <ul className="space-y-3">
            {analysis.guidanceBullets.map((tip, idx) => (
              <li
                key={idx}
                className="rounded-lg bg-[#F7F8FC] dark:bg-slate-950 border border-[#E8ECF5]/80 dark:border-[#28324A] p-3.5 text-sm text-slate-700 dark:text-slate-300 flex items-start gap-2.5 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>

          {analysis.pendingHomeworks.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-[#28324A] space-y-2">
              <div className="text-xs font-bold tracking-wide text-[#7A8296]">
                {t('digestPendingHw')}
              </div>
              {analysis.pendingHomeworks.slice(0, 3).map((hw) => (
                <div
                  key={hw.id}
                  className="text-xs flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300"
                >
                  <span className="truncate font-medium">
                    {localizeSubject(hw.subject, lang)} — {hw.title}
                  </span>
                  <span className="font-mono text-[#7A8296] shrink-0">{hw.dueDate}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-[#1F2430] dark:text-white flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-amber-500" />
            <span>{t('digestUpcomingExams')}</span>
          </h2>

          {analysis.exams.length === 0 ? (
            <p className="text-sm text-[#7A8296]">
              {tr(lang, 'Planlaşdırılmış imtahan yoxdur.', 'Запланированных экзаменов нет.', 'No upcoming exams scheduled.')}
            </p>
          ) : (
            <div className="space-y-3">
              {analysis.exams.map((ex) => {
                const days = getDaysRemaining(ex.date);
                return (
                  <div
                    key={ex.id}
                    className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                        {ex.type} · {localizeSubject(ex.subject, lang)}
                      </div>
                      <div className="font-semibold text-sm text-[#1F2430] dark:text-white truncate mt-0.5">
                        {ex.title}
                      </div>
                      <div className="text-xs text-[#7A8296] font-mono mt-0.5">
                        {ex.date} · {ex.time} · {t('roomLabel')} {ex.room}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-bold text-amber-600 dark:text-amber-400 shrink-0">
                      {days} {tr(lang, 'g', 'д', 'd')}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
