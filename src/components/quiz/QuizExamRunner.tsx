import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Lock,
  Mic,
  MicOff,
  Monitor,
  MonitorCheck,
  MonitorOff,
  PenLine,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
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
  proctorReconnecting: boolean;
  proctorReconnectError: string;
  onReconnectProctor: () => void;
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
  proctorReconnecting,
  proctorReconnectError,
  onReconnectProctor,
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
  const progressPct = total > 0 ? Math.round((answeredCount / total) * 100) : 0;
  const examType = activeQuiz.assessmentType || 'Practice';
  const isUrgentTime = secondsLeft <= 60;
  const isWarningTime = secondsLeft > 60 && secondsLeft <= 300;

  const isProctorHalted = isProctoringActive && (!proctorCamOn || !proctorScreenOn);
  const camLost = isProctoringActive && !proctorCamOn;
  const screenLost = isProctoringActive && !proctorScreenOn;

  // Hard stop overlay: completely hides questions and blocks continuation when camera or screen stops
  if (isProctorHalted) {
    const missingLabel =
      camLost && screenLost
        ? tr(
            lang,
            'Kamera və ekran paylaşımı dayandırıldı',
            'Камера и демонстрация экрана отключены',
            'Camera and screen sharing stopped'
          )
        : camLost
        ? tr(lang, 'Kamera bağlantısı kəsildi', 'Камера отключена', 'Camera connection lost')
        : tr(
            lang,
            'Ekran paylaşımı dayandırıldı',
            'Демонстрация экрана остановлена',
            'Screen sharing stopped'
          );

    return (
      <div className="fixed inset-0 z-[80] bg-[#0F172A]/95 backdrop-blur-md flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg rounded-3xl border border-rose-500/30 bg-white dark:bg-[#161E31] shadow-2xl overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-rose-500 via-amber-500 to-rose-500" />
          <div className="p-6 sm:p-8 space-y-6 text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center">
              {camLost && !screenLost ? (
                <CameraOff className="w-8 h-8 text-rose-500" />
              ) : (
                <MonitorOff className="w-8 h-8 text-rose-500" />
              )}
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {tr(lang, 'İmtahan dayandırıldı', 'Экзамен приостановлен', 'Exam halted')}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] dark:text-white">
                {missingLabel}
              </h2>
              <p className="text-sm text-[#636B82] dark:text-slate-300 leading-relaxed">
                {tr(
                  lang,
                  'Kamera və ekran paylaşımı aktiv olmadığı müddətdə imtahana davam etmək mümkün deyil. Qaydalar pozulmaması üçün suallar gizlədildi.',
                  'Пока камера и демонстрация экрана не активны, продолжить экзамен невозможно. Вопросы скрыты.',
                  'You cannot continue the exam while camera or screen sharing is inactive. Questions have been hidden.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-left">
              <div
                className={`rounded-xl border p-3.5 flex items-center gap-2.5 ${
                  proctorCamOn
                    ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                }`}
              >
                {proctorCamOn ? (
                  <Camera className="w-4 h-4 shrink-0" />
                ) : (
                  <CameraOff className="w-4 h-4 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">
                    {tr(lang, 'Kamera', 'Камера', 'Camera')}
                  </div>
                  <div className="text-[11px] opacity-85">
                    {proctorCamOn
                      ? tr(lang, 'Aktivdir', 'Активна', 'Active')
                      : tr(lang, 'Kəsilib', 'Отключена', 'Disconnected')}
                  </div>
                </div>
              </div>
              <div
                className={`rounded-xl border p-3.5 flex items-center gap-2.5 ${
                  proctorScreenOn
                    ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                }`}
              >
                {proctorScreenOn ? (
                  <Monitor className="w-4 h-4 shrink-0" />
                ) : (
                  <MonitorOff className="w-4 h-4 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">
                    {tr(lang, 'Ekran paylaşımı', 'Экран', 'Screen share')}
                  </div>
                  <div className="text-[11px] opacity-85">
                    {proctorScreenOn
                      ? tr(lang, 'Aktivdir', 'Активен', 'Active')
                      : tr(lang, 'Kəsilib', 'Отключён', 'Disconnected')}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-900/70 px-4 py-2.5 text-sm font-bold tabular-nums text-[#1F2430] dark:text-white">
              <Clock className={`w-4 h-4 ${isUrgentTime ? 'text-rose-500 animate-pulse' : 'text-amber-500'}`} />
              <span>
                {tr(lang, 'Qalan vaxt:', 'Осталось:', 'Time left:')} {formatCountdown(secondsLeft)}
              </span>
            </div>

            {proctorReconnectError && (
              <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {proctorReconnectError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={proctorReconnecting}
                onClick={onReconnectProctor}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] disabled:opacity-60 text-white text-sm font-bold transition-colors shadow-sm"
              >
                <RefreshCw className={`w-4 h-4 ${proctorReconnecting ? 'animate-spin' : ''}`} />
                <span>
                  {proctorReconnecting
                    ? tr(lang, 'Qoşulur...', 'Подключение...', 'Reconnecting...')
                    : tr(
                        lang,
                        'Yenidən qoş və davam et',
                        'Подключить и продолжить',
                        'Reconnect & resume'
                      )}
                </span>
              </button>
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-rose-300 dark:border-rose-700 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-bold transition-colors"
              >
                <span>
                  {tr(lang, 'İmtahanı bitir', 'Завершить экзамен', 'End & submit')}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const timerClass = isUrgentTime
    ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300 animate-pulse'
    : isWarningTime
    ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
    : 'bg-[#EEF1FF] dark:bg-[#222B45] border-[#DCE1FF] dark:border-indigo-800/50 text-[#3B4AE2] dark:text-indigo-200';

  const headerBar = (
    <header className="sticky top-0 z-30 border-b border-[#E8ECF5] dark:border-[#243047] bg-white/90 dark:bg-[#141C2E]/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-auto min-h-[68px] py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Emblem + Exam Info */}
        <div className="flex items-center gap-3 min-w-0">
          {isKioskActive ? (
            <SchoolEmblem size="sm" />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-[#EEF1FF] dark:bg-[#222B45] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-[#5B6CF9] dark:text-indigo-300" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-bold text-[#5B6CF9] dark:text-indigo-300">
              {isKioskActive && <Lock className="w-3 h-3 shrink-0" />}
              <span className="truncate">
                {localizeSubject(activeQuiz.subject, lang)} · {examType}
              </span>
              {isProctoringActive && (
                <span className="inline-flex items-center gap-1 text-rose-500 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                  REC
                </span>
              )}
            </div>
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[#1F2430] dark:text-white truncate max-w-[260px] sm:max-w-sm">
              {activeQuiz.title}
            </h2>
          </div>
        </div>

        {/* Center: Progress indicator (desktop) */}
        <div className="hidden md:flex flex-col gap-1 w-48 shrink-0">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#7A8296] dark:text-slate-400 tabular-nums">
            <span>
              {tr(lang, 'İrəliləyiş', 'Прогресс', 'Progress')}
            </span>
            <span>
              {answeredCount}/{total} ({progressPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#EEF0F6] dark:bg-[#232D44] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#5B6CF9] to-[#2563EB] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Right: Focus count, Timer, Finish */}
        <div className="flex items-center gap-2 sm:gap-2.5 ml-auto sm:ml-0">
          {isKioskActive && (
            <div
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${
                tabSwitchCount > 0
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                  : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              }`}
              title={t('kioskFocusLossLabel')}
            >
              <MonitorCheck className="w-3.5 h-3.5" />
              <span>{tabSwitchCount}</span>
            </div>
          )}

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border tabular-nums text-sm font-extrabold ${timerClass}`}
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span>{formatCountdown(secondsLeft)}</span>
          </div>

          <button
            type="button"
            onClick={onComplete}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap shadow-xs"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {t('quizFinishCountPrefix')} ({answeredCount}/{total})
            </span>
          </button>
        </div>
      </div>

      {/* Subtle top progress line for mobile */}
      <div className="h-0.5 w-full bg-[#EEF0F6] dark:bg-[#232D44] md:hidden">
        <div
          className="h-full bg-gradient-to-r from-[#5B6CF9] to-[#2563EB] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </header>
  );

  const stageContent = (
    <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
      {/* Alerts */}
      {teacherWarning && (
        <div className="rounded-2xl border border-amber-400/70 bg-amber-50 dark:bg-amber-950/60 px-4 py-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-100 shadow-sm">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              <strong>{teacherWarning.fromName}:</strong> {teacherWarning.text}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTeacherWarning(null)}
            className="p-1 rounded-lg hover:bg-amber-200/60 dark:hover:bg-amber-900/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isKioskActive && kioskWarningVisible && (
        <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-4 py-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{t('kioskWarningBanner')}</span>
          </div>
          <button
            type="button"
            onClick={() => setKioskWarningVisible(false)}
            className="p-1 rounded-lg hover:bg-rose-200/50 dark:hover:bg-rose-900/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Center: Active Question Stage */}
        <div className="lg:col-span-8 space-y-4">
          {q && (
            <div className="rounded-3xl border border-[#E6EAF4] dark:border-[#243047] bg-white dark:bg-[#192236] shadow-[0_8px_30px_rgb(15,23,42,0.04)] dark:shadow-none overflow-hidden">
              {/* Question Header Metadata */}
              <div className="px-6 sm:px-8 pt-6 pb-4 border-b border-[#F0F2F8] dark:border-[#222D43] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#5B6CF9] text-white text-xs font-extrabold tabular-nums">
                    {questionIdx + 1}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-[#1F2430] dark:text-white tabular-nums">
                      {tr(lang, `Sual ${questionIdx + 1} / ${total}`, `Вопрос ${questionIdx + 1} / ${total}`, `Question ${questionIdx + 1} of ${total}`)}
                    </div>
                    <div className="text-[11px] font-medium text-[#7A8296] dark:text-slate-400">
                      {q.type === 'open'
                        ? tr(lang, 'Açıq cavablı sual', 'Открытый вопрос', 'Open-ended question')
                        : tr(lang, 'Bir düzgün cavab seçin', 'Выберите один правильный ответ', 'Choose one correct answer')}
                    </div>
                  </div>
                </div>

                <span className="px-3 py-1.5 rounded-xl border border-[#E8ECF5] dark:border-[#2C3952] bg-[#F7F8FC] dark:bg-[#141C2E] text-xs font-bold text-[#4656E8] dark:text-indigo-300 tabular-nums">
                  {q.points ?? 1} {tr(lang, 'bal', 'балл', 'pt')}
                </span>
              </div>

              {/* Question Body */}
              <div className="px-6 sm:px-8 py-6 sm:py-8 space-y-6">
                <h3 className="font-display text-lg sm:text-[22px] font-bold leading-relaxed text-[#1F2430] dark:text-white whitespace-pre-line">
                  {q.text}
                </h3>

                {q.type === 'open' ? (
                  <div className="space-y-2.5">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-[#636B82] dark:text-slate-300">
                      <PenLine className="w-3.5 h-3.5 text-[#5B6CF9]" />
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
                      rows={6}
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
                      className="w-full px-4 py-3.5 rounded-2xl border border-[#DCE2F0] dark:border-[#2C3952] bg-[#F9FAFD] dark:bg-[#111827] text-sm sm:text-base leading-relaxed text-[#1F2430] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#5B6CF9]/40 focus:border-[#5B6CF9] transition-all resize-y"
                    />
                    <div className="text-xs tabular-nums text-[#7A8296] dark:text-slate-400 text-right">
                      {(openAnswers[q.id] || '').length} / 2500
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {q.options.map((opt, idx) => {
                      const chosen = answers[q.id] === idx;
                      const letter = ['A', 'B', 'C', 'D', 'E', 'F'][idx] || String(idx + 1);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                          className={`group w-full text-left px-4 sm:px-5 py-4 rounded-2xl border transition-all duration-150 flex items-center gap-3.5 ${
                            chosen
                              ? 'border-[#5B6CF9] bg-[#F2F4FF] dark:bg-[#5B6CF9]/15 text-[#1F2430] dark:text-white shadow-[0_0_0_3px_rgba(91,108,249,0.12)]'
                              : 'border-[#E6EAF4] dark:border-[#28344C] bg-white dark:bg-[#161E31] text-[#2D3446] dark:text-slate-100 hover:border-[#B9C3F9] dark:hover:border-[#4B5875] hover:bg-[#F9FAFE] dark:hover:bg-[#1E283F]'
                          }`}
                        >
                          <span
                            className={`w-9 h-9 rounded-xl text-xs font-extrabold flex items-center justify-center shrink-0 transition-colors ${
                              chosen
                                ? 'bg-[#5B6CF9] text-white'
                                : 'bg-[#F1F3FA] dark:bg-[#242F47] text-[#5B647A] dark:text-slate-300 group-hover:bg-[#E4E8FA] dark:group-hover:bg-[#2E3C5A]'
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="text-sm sm:text-[15px] font-medium leading-snug flex-1">
                            {opt}
                          </span>
                          <span
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                              chosen
                                ? 'border-[#5B6CF9] bg-[#5B6CF9] text-white scale-100'
                                : 'border-[#D1D8E8] dark:border-slate-600 scale-95'
                            }`}
                          >
                            {chosen && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Navigation Footer */}
              <div className="px-6 sm:px-8 py-4 border-t border-[#F0F2F8] dark:border-[#222D43] bg-[#FAFBFD] dark:bg-[#151D2F] flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={questionIdx === 0}
                  onClick={() => setQuestionIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE2F0] dark:border-[#2D3952] bg-white dark:bg-[#1C263B] text-[#1F2430] dark:text-slate-100 disabled:opacity-40 hover:bg-[#F3F5FB] dark:hover:bg-[#25314B] text-xs font-bold transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t('prevQuestion')}</span>
                </button>

                {questionIdx < total - 1 ? (
                  <button
                    type="button"
                    onClick={() => setQuestionIdx((i) => Math.min(total - 1, i + 1))}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-xs font-bold transition-colors shadow-xs"
                  >
                    <span>{t('nextQuestion')}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onComplete}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('quizCompleteBtn')}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Rail: Proctoring + Question Map + Attachment */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-[88px]">
          {isProctoringActive && (
            <div className="rounded-3xl border border-[#E6EAF4] dark:border-[#243047] bg-white dark:bg-[#192236] overflow-hidden shadow-[0_8px_30px_rgb(15,23,42,0.04)] dark:shadow-none">
              <div className="relative aspect-video bg-slate-950 overflow-hidden">
                <video
                  ref={camPreviewRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/75 backdrop-blur-xs text-[11px] font-bold text-white">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  <span>REC</span>
                </div>
                <div className="absolute bottom-2.5 left-2.5 right-2.5 text-[11px] font-semibold text-white/95 truncate drop-shadow">
                  {currentUser?.fullName}
                </div>
              </div>
              <div className="p-4 grid grid-cols-3 gap-2 text-center">
                <div
                  className={`rounded-xl py-2 px-1.5 border text-[11px] font-bold flex flex-col items-center gap-1 ${
                    proctorCamOn
                      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {proctorCamOn ? <Camera className="w-3.5 h-3.5" /> : <CameraOff className="w-3.5 h-3.5" />}
                  <span>{tr(lang, 'Kamera', 'Камера', 'Cam')}</span>
                </div>
                <div
                  className={`rounded-xl py-2 px-1.5 border text-[11px] font-bold flex flex-col items-center gap-1 ${
                    proctorMicOn
                      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {proctorMicOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                  <span>{tr(lang, 'Səs', 'Звук', 'Mic')}</span>
                </div>
                <div
                  className={`rounded-xl py-2 px-1.5 border text-[11px] font-bold flex flex-col items-center gap-1 ${
                    proctorScreenOn
                      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                  }`}
                >
                  {proctorScreenOn ? <Monitor className="w-3.5 h-3.5" /> : <MonitorOff className="w-3.5 h-3.5" />}
                  <span>{tr(lang, 'Ekran', 'Экран', 'Screen')}</span>
                </div>
              </div>
            </div>
          )}

          {/* Question Navigator Card */}
          <div className="rounded-3xl border border-[#E6EAF4] dark:border-[#243047] bg-white dark:bg-[#192236] p-5 space-y-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] dark:shadow-none">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-extrabold text-[#1F2430] dark:text-white">
                {tr(lang, 'Sual xəritəsi', 'Карта вопросов', 'Question map')}
              </h4>
              <span className="text-xs font-bold tabular-nums text-[#5B6CF9] dark:text-indigo-300">
                {answeredCount}/{total}
              </span>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-2">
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
                    className={`h-10 rounded-xl border tabular-nums text-xs font-bold transition-all ${
                      isCurrent
                        ? 'bg-[#5B6CF9] border-[#5B6CF9] text-white shadow-sm ring-2 ring-[#5B6CF9]/25'
                        : isAnswered
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                        : 'border-[#E6EAF4] dark:border-[#28344C] bg-[#F8F9FD] dark:bg-[#141C2E] text-[#636B82] dark:text-slate-300 hover:border-[#B9C3F9] dark:hover:border-[#4B5875]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#F0F2F8] dark:border-[#222D43] flex items-center justify-between text-[11px] font-medium text-[#7A8296] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/35 border border-emerald-500/50" />
                {tr(lang, 'Cavablanıb', 'Отвечено', 'Answered')}: {answeredCount}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#EEF1F7] dark:bg-[#232D44] border border-[#D7DEEC] dark:border-[#33415C]" />
                {tr(lang, 'Qalıb', 'Осталось', 'Left')}: {Math.max(0, total - answeredCount)}
              </span>
            </div>
          </div>

          {activeQuiz.attachmentFileId && activeQuiz.attachmentFileName && (
            <button
              type="button"
              onClick={() =>
                void downloadProtectedFile(
                  activeQuiz.attachmentFileId!,
                  activeQuiz.attachmentFileName!
                )
              }
              className="w-full rounded-2xl border border-[#E6EAF4] dark:border-[#243047] bg-white dark:bg-[#192236] hover:border-[#5B6CF9]/60 px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#EEF1FF] dark:bg-[#222B45] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-[#5B6CF9]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#7A8296] dark:text-slate-400">
                    {tr(lang, 'Əlavə edilmiş sənəd', 'Прикреплённый документ', 'Attached file')}
                  </div>
                  <div className="text-xs font-bold text-[#1F2430] dark:text-white truncate">
                    {activeQuiz.attachmentFileName}
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 text-[#5B6CF9] shrink-0" />
            </button>
          )}

          {isKioskActive && (
            <div className="rounded-2xl border border-[#E6EAF4] dark:border-[#243047] bg-white/70 dark:bg-[#192236]/70 px-4 py-3 flex items-center gap-2.5 text-[11px] font-medium text-[#636B82] dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-[#5B6CF9] shrink-0" />
              <span>
                {isProctoringActive
                  ? tr(
                      lang,
                      'Kamera və ya ekran paylaşımı kəsilərsə imtahan dərhal dayanacaq.',
                      'При отключении камеры или экрана экзамен немедленно остановится.',
                      'If camera or screen sharing stops, the exam pauses immediately.'
                    )
                  : t('mindAiLockedShort')}
              </span>
            </div>
          )}
        </aside>
      </div>
    </div>
  );

  if (isKioskActive) {
    return (
      <div className="fixed inset-0 z-50 bg-[#F4F6FB] dark:bg-[#0F1626] overflow-y-auto flex flex-col">
        {headerBar}
        <main className="flex-1 flex flex-col justify-start">{stageContent}</main>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-[#E6EAF4] dark:border-[#243047] bg-[#F4F6FB] dark:bg-[#0F1626] overflow-hidden">
      {headerBar}
      {stageContent}
    </div>
  );
};
