import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MonitorCheck,
  ShieldCheck,
  Video,
  XCircle,
} from 'lucide-react';
import { OnlineQuiz, QuizAttempt } from '../../types/school';
import { getGradeColorClasses } from '../../utils/grading';
import { localizeSubject, tr } from '../../i18n/localize';
import { useSchool } from '../../context/SchoolContext';

interface QuizReviewViewProps {
  quiz: OnlineQuiz;
  attempt: QuizAttempt;
  proctorUploading: boolean;
  onBack: () => void;
}

export const QuizReviewView: React.FC<QuizReviewViewProps> = ({
  quiz,
  attempt,
  proctorUploading,
  onBack,
}) => {
  const { lang, t } = useSchool();

  return (
    <div className="space-y-6">
      {proctorUploading && (
        <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-4 py-3 text-xs font-semibold text-[#5B6CF9] dark:text-blue-200 flex items-center gap-2">
          <Video className="w-4 h-4 animate-pulse" />
          <span>
            {tr(
              lang,
              'Video qeyd arxivə yüklənir, səhifəni bağlamayın.',
              'Видеозапись загружается в архив, не закрывайте страницу.',
              'Uploading recording to archive, keep this page open.'
            )}
          </span>
        </div>
      )}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('backToQuizCenter')}</span>
      </button>

      <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
              {localizeSubject(quiz.subject, lang)} · {attempt.assessmentType || quiz.assessmentType || 'Practice'} ·{' '}
              {t('quizCompletedLabel')}: {attempt.completedAt}
            </div>
            <h2 className="font-display text-2xl font-bold mt-1">{quiz.title}</h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-xs text-[#7A8296]">
                {attempt.pendingManualReview
                  ? tr(lang, 'İlkin nəticə (açıq suallar gözləyir)', 'Предв. результат', 'Preliminary score')
                  : t('quizFinalResult')}
              </div>
              <div className="tabular-nums text-2xl font-bold">
                {attempt.score} / {attempt.maxScore} ({attempt.percentage}%)
              </div>
            </div>
            <span
              className={`w-12 h-12 rounded-lg border tabular-nums text-xl font-bold flex items-center justify-center ${getGradeColorClasses(
                attempt.grade5
              )}`}
            >
              {attempt.grade5}
            </span>
          </div>
        </div>

        {(attempt.syncedToJournal || attempt.kioskUsed || attempt.pendingManualReview || attempt.reviewedByTeacher) && (
          <div className="pt-3 border-t border-slate-100 dark:border-[#28324A] flex flex-wrap gap-3 text-xs">
            {attempt.pendingManualReview && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 font-semibold">
                <Clock className="w-4 h-4" />
                <span>
                  {tr(
                    lang,
                    'Açıq suallar müəllim yoxlamasını gözləyir',
                    'Открытые вопросы ожидают проверки учителя',
                    'Open questions awaiting teacher review'
                  )}
                </span>
              </div>
            )}
            {attempt.reviewedByTeacher && !attempt.pendingManualReview && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {tr(lang, 'Yoxladı:', 'Проверил:', 'Reviewed by:')} {attempt.reviewedByTeacher} ({attempt.reviewedAt})
                </span>
              </div>
            )}
            {attempt.syncedToJournal && !attempt.pendingManualReview && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-semibold">
                <ShieldCheck className="w-4 h-4" />
                <span>{t('kioskSyncedConfirm')}</span>
              </div>
            )}
            {attempt.kioskUsed && (
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold ${
                  (attempt.tabSwitchCount ?? 0) === 0
                    ? 'bg-blue-500/10 border-blue-500/25 text-[#5B6CF9] dark:text-blue-300'
                    : 'bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300'
                }`}
              >
                <MonitorCheck className="w-4 h-4" />
                <span>
                  {(attempt.tabSwitchCount ?? 0) === 0
                    ? t('kioskIntegrityClean')
                    : `${t('kioskFocusLossLabel')}: ${attempt.tabSwitchCount}`}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detailed Question Review */}
      <div className="space-y-4">
        {quiz.questions.map((q, idx) => {
          if (q.type === 'open') {
            const studentAnswer = attempt.openAnswers?.[q.id] || '';
            const awarded = attempt.openScores?.[q.id];
            const feedback = attempt.openFeedback?.[q.id];
            const maxPts = q.points ?? 1;
            return (
              <div
                key={q.id}
                className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-sm sm:text-base whitespace-pre-line">
                    {idx + 1}. {q.text}
                  </h3>
                  <span className="tabular-nums text-xs font-semibold text-[#7A8296] dark:text-slate-300 shrink-0">
                    {attempt.pendingManualReview && awarded === undefined
                      ? tr(lang, 'Yoxlanılır', 'Проверяется', 'Pending')
                      : `${awarded ?? 0} / ${maxPts} ${tr(lang, 'bal', 'балл', 'pt')}`}
                  </span>
                </div>

                <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-3.5 text-xs space-y-1">
                  <div className="font-semibold text-[#7A8296]">
                    {tr(lang, 'Sizin cavabınız:', 'Ваш ответ:', 'Your answer:')}
                  </div>
                  <div className="text-[#1F2430] dark:text-slate-100 whitespace-pre-line">
                    {studentAnswer || '—'}
                  </div>
                </div>

                {q.expectedAnswer && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-xs space-y-1">
                    <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {tr(lang, 'Nümunə cavab / meyar:', 'Эталонный ответ:', 'Model answer:')}
                    </div>
                    <div className="text-slate-700 dark:text-slate-200 whitespace-pre-line">
                      {q.expectedAnswer}
                    </div>
                  </div>
                )}

                {feedback && (
                  <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3.5 text-xs space-y-1">
                    <div className="font-semibold text-[#5B6CF9] dark:text-blue-300">
                      {tr(lang, 'Müəllim rəyi:', 'Комментарий учителя:', 'Teacher feedback:')}
                    </div>
                    <div className="text-slate-700 dark:text-slate-200 whitespace-pre-line">
                      {feedback}
                    </div>
                  </div>
                )}

                {q.explanation && (
                  <div className="text-xs text-[#7A8296] dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-lg px-3 py-2">
                    {t('quizExplanationPrefix')} {q.explanation}
                  </div>
                )}
              </div>
            );
          }

          const chosen = attempt.answers[q.id];
          const isCorrect = chosen === q.correctIndex;
          return (
            <div
              key={q.id}
              className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold text-sm sm:text-base">
                  {idx + 1}. {q.text}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-semibold shrink-0 ${
                    isCorrect
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  {isCorrect ? t('quizCorrectBadge') : t('quizWrongBadge')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {q.options.map((opt, oIdx) => {
                  const isRightOpt = oIdx === q.correctIndex;
                  const isUserOpt = oIdx === chosen;
                  let cls =
                    'border-[#E8ECF5] dark:border-[#28324A] text-[#7A8296] dark:text-slate-300';
                  if (isRightOpt) {
                    cls =
                      'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-semibold';
                  } else if (isUserOpt && !isRightOpt) {
                    cls =
                      'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 font-semibold';
                  }
                  return (
                    <div key={oIdx} className={`px-3 py-2 rounded-lg border ${cls}`}>
                      {['A', 'B', 'C', 'D', 'E', 'F'][oIdx] || oIdx + 1}. {opt}
                    </div>
                  );
                })}
              </div>

              {q.explanation && (
                <div className="text-xs text-[#7A8296] dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-lg px-3 py-2">
                  {t('quizExplanationPrefix')} {q.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
