import React from 'react';
import {
  AlertTriangle,
  Camera,
  Clock,
  Download,
  FileText,
  Lock,
  Mic,
  Monitor,
  MonitorCheck,
  PenLine,
  ShieldAlert,
  X,
} from 'lucide-react';
import { OnlineQuiz } from '../../types/school';
import { formatCountdown } from '../../utils/grading';
import { SchoolEmblem } from '../MotionPrimitives';
import { localizeSubject, tr } from '../../i18n/localize';
import { useSchool } from '../../context/SchoolContext';

interface QuizExamRunnerProps {
  activeQuiz: OnlineQuiz;
  questionIdx: number;
  setQuestionIdx: React.Dispatch<React.SetStateAction<number>>;
  answers: Record<string, number>;
  setAnswers: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  openAnswers: Record<string, string>;
  setOpenAnswers: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  secondsLeft: number;
  isKioskActive: boolean;
  tabSwitchCount: number;
  kioskWarningVisible: boolean;
  setKioskWarningVisible: React.Dispatch<React.SetStateAction<boolean>>;
  isProctoringActive: boolean;
  proctorCamOn: boolean;
  proctorMicOn: boolean;
  proctorScreenOn: boolean;
  camPreviewRef: React.RefObject<HTMLVideoElement | null>;
  teacherWarning: { fromName: string; text: string; timestamp: string } | null;
  setTeacherWarning: React.Dispatch<
    React.SetStateAction<{ fromName: string; text: string; timestamp: string } | null>
  >;
  onComplete: () => void;
}

export const QuizExamRunner: React.FC<QuizExamRunnerProps> = ({
  activeQuiz,
  questionIdx,
  setQuestionIdx,
  answers,
  setAnswers,
  openAnswers,
  setOpenAnswers,
  secondsLeft,
  isKioskActive,
  tabSwitchCount,
  kioskWarningVisible,
  setKioskWarningVisible,
  isProctoringActive,
  proctorCamOn,
  proctorMicOn,
  proctorScreenOn,
  camPreviewRef,
  teacherWarning,
  setTeacherWarning,
  onComplete,
}) => {
  const { currentUser, downloadProtectedFile, lang, t } = useSchool();

  const q = activeQuiz.questions[questionIdx];
  const total = activeQuiz.questions.length;
  const answeredCount = activeQuiz.questions.filter((item) =>
    item.type === 'open'
      ? Boolean(openAnswers[item.id]?.trim())
      : answers[item.id] !== undefined
  ).length;
  const examType = activeQuiz.assessmentType || 'Practice';

  const examBody = (
    <div className={isKioskActive ? 'max-w-4xl w-full mx-auto space-y-6' : 'space-y-6'}>
      {isKioskActive && (
        <div className="rounded-lg bg-[#1F2430] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-4 border border-slate-700">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolEmblem size="sm" />
            <div className="min-w-0">
              <div className="text-xs text-blue-300 font-semibold flex items-center gap-2">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  147 THFL · {t('kioskModeBadge')} ({examType})
                </span>
              </div>
              <div className="font-display font-bold text-sm sm:text-base truncate">
                {currentUser?.fullName} · {localizeSubject(activeQuiz.subject, lang)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-600 bg-slate-800/90 text-slate-300 text-xs font-semibold">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('mindAiLockedShort')}</span>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border tabular-nums text-xs font-semibold ${
                tabSwitchCount > 0
                  ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                  : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
              }`}
            >
              <MonitorCheck className="w-3.5 h-3.5" />
              <span>
                {t('kioskFocusLossLabel')}: {tabSwitchCount}
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 tabular-nums text-sm font-bold">
              <Clock className="w-4 h-4" />
              <span>{formatCountdown(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={onComplete}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
            >
              {t('quizFinishCountPrefix')} ({answeredCount}/{total})
            </button>
          </div>
        </div>
      )}

      {isProctoringActive && (
        <div className="rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-bold text-rose-400">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              REC
            </span>
            <span className={`inline-flex items-center gap-1 ${proctorCamOn ? 'text-emerald-400' : 'text-rose-400'}`}>
              <Camera className="w-3.5 h-3.5" />
              <span>{tr(lang, 'Kamera', 'Камера', 'Cam')}</span>
            </span>
            <span className={`inline-flex items-center gap-1 ${proctorMicOn ? 'text-emerald-400' : 'text-rose-400'}`}>
              <Mic className="w-3.5 h-3.5" />
              <span>{tr(lang, 'Səs', 'Звук', 'Mic')}</span>
            </span>
            <span className={`inline-flex items-center gap-1 ${proctorScreenOn ? 'text-emerald-400' : 'text-rose-400'}`}>
              <Monitor className="w-3.5 h-3.5" />
              <span>{tr(lang, 'Ekran', 'Экран', 'Screen')}</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-200 hidden sm:inline">
              {tr(
                lang,
                'Müəllim canlı izləyir',
                'Онлайн-контроль учителя',
                'Live proctoring active'
              )}
            </span>
            <div className="w-16 h-10 rounded-md overflow-hidden border border-slate-600 bg-black">
              <video
                ref={camPreviewRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover scale-x-[-1]"
              />
            </div>
          </div>
        </div>
      )}

      {teacherWarning && (
        <div className="rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-950/70 px-4 py-3 flex items-center justify-between gap-3 text-xs font-semibold text-amber-900 dark:text-amber-100 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              <strong>{teacherWarning.fromName}:</strong> {teacherWarning.text}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTeacherWarning(null)}
            className="p-1 rounded-md hover:bg-amber-200/60"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isKioskActive && kioskWarningVisible && (
        <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 flex items-center justify-between gap-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{t('kioskWarningBanner')}</span>
          </div>
          <button
            type="button"
            onClick={() => setKioskWarningVisible(false)}
            className="p-1 rounded-md hover:bg-rose-200/50"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {!isKioskActive && (
        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
              {localizeSubject(activeQuiz.subject, lang)} · {questionIdx + 1} / {total}
            </div>
            <h2 className="font-display text-lg font-bold">{activeQuiz.title}</h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 tabular-nums text-sm font-bold">
              <Clock className="w-4 h-4" />
              <span>{formatCountdown(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={onComplete}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              {t('quizFinishCountPrefix')} ({answeredCount}/{total})
            </button>
          </div>
        </div>
      )}

      {activeQuiz.attachmentFileId && activeQuiz.attachmentFileName && (
        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 min-w-0">
            <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
            <span className="truncate font-medium">
              {tr(lang, 'Əlavə edilmiş Word sənədi:', 'Прикреплённый Word-документ:', 'Attached Word document:')}{' '}
              <strong className="text-[#1F2430] dark:text-white">
                {activeQuiz.attachmentFileName}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              void downloadProtectedFile(
                activeQuiz.attachmentFileId!,
                activeQuiz.attachmentFileName!
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{tr(lang, 'Endir (.docx)', 'Скачать (.docx)', 'Download (.docx)')}</span>
          </button>
        </div>
      )}

      {/* Question Navigator */}
      <div className="flex flex-wrap gap-2">
        {activeQuiz.questions.map((item, idx) => {
          const isCurrent = idx === questionIdx;
          const isAnswered =
            item.type === 'open'
              ? Boolean(openAnswers[item.id]?.trim())
              : answers[item.id] !== undefined;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setQuestionIdx(idx)}
              className={`w-9 h-9 rounded-lg border tabular-nums text-xs font-bold transition-colors ${
                isCurrent
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : isAnswered
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-[#7A8296] dark:text-slate-300'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Question Card */}
      {q && (
        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-[#7A8296] dark:text-slate-400">
            <span>
              {activeQuiz.title} · {questionIdx + 1} / {total}
            </span>
            <span>
              {q.type === 'open'
                ? tr(lang, 'Açıq sual', 'Открытый вопрос', 'Open-ended')
                : tr(lang, 'Test sualı', 'Тестовый вопрос', 'Multiple choice')}{' '}
              · {q.points ?? 1} {tr(lang, 'bal', 'балл', 'pt')}
            </span>
          </div>

          <h3 className="font-display text-lg sm:text-xl font-bold leading-snug text-[#1F2430] dark:text-white whitespace-pre-line">
            {questionIdx + 1}. {q.text}
          </h3>

          {q.type === 'open' ? (
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#7A8296] dark:text-slate-300">
                <PenLine className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>
                  {tr(
                    lang,
                    'Cavabınızı aşağıdakı sahəyə ətraflı yazın:',
                    'Подробно напишите ваш ответ ниже:',
                    'Write your detailed answer below:'
                  )}
                </span>
              </label>
              <textarea
                rows={5}
                maxLength={2500}
                value={openAnswers[q.id] || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setOpenAnswers((prev) => ({ ...prev, [q.id]: val }));
                }}
                placeholder={tr(
                  lang,
                  'Həll yolunu və ya izahınızı buraya yazın...',
                  'Введите решение или пояснение...',
                  'Enter your solution or explanation...'
                )}
                className="w-full px-4 py-3 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm text-[#1F2430] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <div className="text-xs tabular-nums text-[#7A8296] dark:text-slate-400 text-right">
                {(openAnswers[q.id] || '').length} / 2500
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {q.options.map((opt, idx) => {
                const chosen = answers[q.id] === idx;
                const letter = ['A', 'B', 'C', 'D', 'E', 'F'][idx] || String(idx + 1);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                    className={`w-full text-left px-4 py-3.5 rounded-lg border transition-all flex items-center gap-3 ${
                      chosen
                        ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40 text-[#1F2430] dark:text-white ring-1 ring-[#2563EB]'
                        : 'border-[#E8ECF5] dark:border-[#28324A] hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                        chosen
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-[#7A8296] dark:text-slate-300'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="text-sm font-medium">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#28324A]">
            <button
              type="button"
              disabled={questionIdx === 0}
              onClick={() => setQuestionIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 disabled:opacity-40 text-xs font-semibold"
            >
              {t('prevQuestion')}
            </button>
            {questionIdx < total - 1 ? (
              <button
                type="button"
                onClick={() => setQuestionIdx((i) => Math.min(total - 1, i + 1))}
                className="px-4 py-2 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold"
              >
                {t('nextQuestion')}
              </button>
            ) : (
              <button
                type="button"
                onClick={onComplete}
                className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                {t('quizCompleteBtn')}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (isKioskActive) {
    return (
      <div className="fixed inset-0 z-50 bg-[#F7F8FC] dark:bg-[#151C2C] overflow-y-auto p-4 sm:p-8 flex flex-col justify-center">
        {examBody}
      </div>
    );
  }

  return examBody;
};
