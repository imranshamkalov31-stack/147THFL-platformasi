import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileCheck2,
  KeyRound,
  Lock,
  MonitorCheck,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { AssessmentQuizType, OnlineQuiz, QuizAttempt, QuizQuestion } from '../types/school';
import { formatCountdown, getGradeColorClasses } from '../utils/grading';
import { SchoolEmblem } from './MotionPrimitives';
import { sanitizePlainText } from '../utils/sanitize';
import { localizeSubject, tr } from '../i18n/localize';

interface QuizCenterProps {
  mode: 'student' | 'teacher';
}

export const QuizCenter: React.FC<QuizCenterProps> = ({ mode }) => {
  const {
    state,
    currentUser,
    createOnlineQuiz,
    verifyQuizPin,
    fetchQuizReview,
    submitQuizAttempt,
    setAssessmentLock,
    lang,
    t,
  } = useSchool();

  // Student quiz / kiosk runner state
  const [activeQuiz, setActiveQuiz] = useState<OnlineQuiz | null>(null);
  const [isKioskActive, setIsKioskActive] = useState(false);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [kioskWarningVisible, setKioskWarningVisible] = useState(false);

  // PIN gate modal state
  const [pinGateQuiz, setPinGateQuiz] = useState<OnlineQuiz | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [questionIdx, setQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [reviewAttempt, setReviewAttempt] = useState<{
    quiz: OnlineQuiz;
    attempt: QuizAttempt;
  } | null>(null);

  // Refs to ensure timer expiry always reads latest answers and tabSwitchCount
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const tabSwitchRef = useRef(tabSwitchCount);
  tabSwitchRef.current = tabSwitchCount;
  const isKioskRef = useRef(isKioskActive);
  isKioskRef.current = isKioskActive;

  // Teacher quiz builder state
  const [title, setTitle] = useState('');
  const [classId, setClassId] = useState(state.classes[0]?.id || '10A_Az');
  const [subject, setSubject] = useState(currentUser?.subject || 'Riyaziyyat');
  const [duration, setDuration] = useState(15);
  const [assessmentType, setAssessmentType] = useState<AssessmentQuizType>('KSQ');
  const [kioskRequired, setKioskRequired] = useState(true);
  const [syncToJournal, setSyncToJournal] = useState(true);
  const [accessPin, setAccessPin] = useState('');
  const [questionsDraft, setQuestionsDraft] = useState<QuizQuestion[]>([
    {
      id: `qd_${Date.now()}`,
      text: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
    },
  ]);

  const studentClassQuizzes = useMemo(() => {
    if (mode === 'student' && currentUser?.classId) {
      return state.quizzes.filter((q) => q.classId === currentUser.classId);
    }
    return state.quizzes;
  }, [state.quizzes, mode, currentUser]);

  const exitFullscreenSafely = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore fullscreen restrictions inside embedded iframes
    }
  }, []);

  const enterFullscreenSafely = useCallback(() => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // ignore fullscreen restrictions inside embedded iframes
    }
  }, []);

  const completeActiveExam = useCallback(async () => {
    if (!activeQuiz) return;
    const finishedQuiz = activeQuiz;
    exitFullscreenSafely();
    setActiveQuiz(null);
    setIsKioskActive(false);
    setKioskWarningVisible(false);

    const res = await submitQuizAttempt(finishedQuiz.id, answersRef.current, {
      kioskUsed: isKioskRef.current,
      tabSwitchCount: tabSwitchRef.current,
    });
    if (res?.attempt) {
      setReviewAttempt({
        quiz: res.gradedQuiz || finishedQuiz,
        attempt: res.attempt,
      });
    }
  }, [activeQuiz, exitFullscreenSafely, submitQuizAttempt]);

  // Timer tick while taking a test or KSQ/BSQ exam
  useEffect(() => {
    if (!activeQuiz) return;
    if (secondsLeft <= 0) {
      void completeActiveExam();
      return;
    }
    const id = setInterval(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => clearInterval(id);
  }, [activeQuiz, secondsLeft, completeActiveExam]);

  // Lock Mind AI during any active KSQ/BSQ or Kiosk assessment
  useEffect(() => {
    const shouldLock = Boolean(
      activeQuiz &&
        (isKioskActive ||
          activeQuiz.assessmentType === 'KSQ' ||
          activeQuiz.assessmentType === 'BSQ')
    );
    setAssessmentLock(shouldLock, activeQuiz?.title || null);
    return () => {
      setAssessmentLock(false, null);
    };
  }, [activeQuiz, isKioskActive, setAssessmentLock]);

  // Kiosk anti-cheat tab-switch & focus tracking
  useEffect(() => {
    if (!activeQuiz || !isKioskActive) return;

    const recordFocusExit = () => {
      setTabSwitchCount((c) => c + 1);
      setKioskWarningVisible(true);
    };

    const handleVisibility = () => {
      if (document.hidden) recordFocusExit();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', recordFocusExit);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', recordFocusExit);
    };
  }, [activeQuiz, isKioskActive]);

  const launchExamSession = (quiz: OnlineQuiz) => {
    const useKiosk =
      Boolean(quiz.kioskRequired) ||
      quiz.assessmentType === 'KSQ' ||
      quiz.assessmentType === 'BSQ';

    setReviewAttempt(null);
    setActiveQuiz(quiz);
    setIsKioskActive(useKiosk);
    setTabSwitchCount(0);
    setKioskWarningVisible(false);
    setQuestionIdx(0);
    setAnswers({});
    setSecondsLeft(quiz.durationMinutes * 60);

    if (useKiosk) {
      enterFullscreenSafely();
    }
  };

  const requestStartQuiz = (quiz: OnlineQuiz) => {
    if (quiz.hasAccessPin || (quiz.accessPin && quiz.accessPin.trim().length > 0)) {
      setPinGateQuiz(quiz);
      setPinInput('');
      setPinError('');
      return;
    }
    launchExamSession(quiz);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinGateQuiz) return;
    const res = await verifyQuizPin(pinGateQuiz.id, pinInput.trim());
    if (res.ok) {
      const target = res.quiz || pinGateQuiz;
      setPinGateQuiz(null);
      setPinInput('');
      setPinError('');
      launchExamSession(target);
    } else {
      setPinError(res.error || t('kioskPinError'));
    }
  };

  // Teacher builder handlers
  const addQuestionDraft = () => {
    setQuestionsDraft((prev) => [
      ...prev,
      {
        id: `qd_${Date.now()}_${prev.length}`,
        text: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        explanation: '',
      },
    ]);
  };

  const handlePublishQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(title, { maxLength: 180 });
    const cleanSubject = sanitizePlainText(subject, { maxLength: 80 });
    const validQuestions = questionsDraft
      .map((q) => ({
        ...q,
        text: sanitizePlainText(q.text, { maxLength: 600 }),
        options: q.options.map((o) => sanitizePlainText(o, { maxLength: 300 })),
        explanation: q.explanation
          ? sanitizePlainText(q.explanation, { maxLength: 500 })
          : undefined,
      }))
      .filter((q) => q.text && q.options.every((o) => o !== ''));
    if (!cleanTitle || !cleanSubject || validQuestions.length === 0) return;

    const cleanPin = sanitizePlainText(accessPin, { maxLength: 8 });
    createOnlineQuiz({
      title: cleanTitle,
      subject: cleanSubject,
      classId,
      durationMinutes: duration,
      assessmentType,
      kioskRequired: kioskRequired || assessmentType !== 'Practice',
      accessPin: cleanPin || undefined,
      hasAccessPin: Boolean(cleanPin),
      syncToJournal: assessmentType !== 'Practice' && syncToJournal,
      createdByTeacherId: currentUser?.id || '',
      createdByName: currentUser?.fullName || tr(lang, 'Müəllim', 'Учитель', 'Teacher'),
      questions: validQuestions,
    });

    setTitle('');
    setAccessPin('');
    setQuestionsDraft([
      {
        id: `qd_${Date.now()}`,
        text: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        explanation: '',
      },
    ]);
  };

  // 1. ACTIVE EXAM RUNNER (LOCKED KIOSK OVERLAY OR STANDARD TEST VIEW)
  if (activeQuiz) {
    const q = activeQuiz.questions[questionIdx];
    const total = activeQuiz.questions.length;
    const answeredCount = Object.keys(answers).length;
    const examType = activeQuiz.assessmentType || 'Practice';

    const examBody = (
      <div className={isKioskActive ? 'max-w-4xl w-full mx-auto space-y-6' : 'space-y-6'}>
        {isKioskActive && (
          <div className="rounded-2xl bg-[#0F172A] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-4 border border-slate-700">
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono tabular-nums text-xs font-semibold ${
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
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-mono tabular-nums text-sm font-bold">
                <Clock className="w-4 h-4" />
                <span>{formatCountdown(secondsLeft)}</span>
              </div>
              <button
                type="button"
                onClick={completeActiveExam}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
              >
                {t('quizFinishCountPrefix')} ({answeredCount}/{total})
              </button>
            </div>
          </div>
        )}

        {isKioskActive && kioskWarningVisible && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 flex items-center justify-between gap-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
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
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                {localizeSubject(activeQuiz.subject, lang)} · {questionIdx + 1} / {total}
              </div>
              <h2 className="font-display text-lg font-bold">{activeQuiz.title}</h2>
            </div>

            <div className="flex items-center gap-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 font-mono tabular-nums text-sm font-bold">
                <Clock className="w-4 h-4" />
                <span>{formatCountdown(secondsLeft)}</span>
              </div>
              <button
                type="button"
                onClick={completeActiveExam}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                {t('quizFinishCountPrefix')} ({answeredCount}/{total})
              </button>
            </div>
          </div>
        )}

        {/* Question Navigator */}
        <div className="flex flex-wrap gap-2">
          {activeQuiz.questions.map((item, idx) => {
            const isCurrent = idx === questionIdx;
            const isAnswered = answers[item.id] !== undefined;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setQuestionIdx(idx)}
                className={`w-9 h-9 rounded-lg border font-mono tabular-nums text-xs font-bold transition-colors ${
                  isCurrent
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : isAnswered
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Question Card */}
        {q && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5 shadow-sm">
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {activeQuiz.title} · {questionIdx + 1} / {total}
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold leading-snug text-[#0F172A] dark:text-white">
              {questionIdx + 1}. {q.text}
            </h3>

            <div className="space-y-2.5">
              {q.options.map((opt, idx) => {
                const chosen = answers[q.id] === idx;
                const letter = ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                    className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all flex items-center gap-3 ${
                      chosen
                        ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40 text-[#0F172A] dark:text-white ring-1 ring-[#2563EB]'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                        chosen
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="text-sm font-medium">{opt}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={questionIdx === 0}
                onClick={() => setQuestionIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-xs font-semibold"
              >
                {t('prevQuestion')}
              </button>
              {questionIdx < total - 1 ? (
                <button
                  type="button"
                  onClick={() => setQuestionIdx((i) => Math.min(total - 1, i + 1))}
                  className="px-4 py-2 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold"
                >
                  {t('nextQuestion')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={completeActiveExam}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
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
        <div className="fixed inset-0 z-50 bg-[#F8FAFC] dark:bg-[#0B1120] overflow-y-auto p-4 sm:p-8 flex flex-col justify-center">
          {examBody}
        </div>
      );
    }

    return examBody;
  }

  // 2. RESULT & ANSWER REVIEW SCREEN
  if (reviewAttempt) {
    const { quiz, attempt } = reviewAttempt;
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setReviewAttempt(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('backToQuizCenter')}</span>
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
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
                <div className="text-xs text-slate-500">{t('quizFinalResult')}</div>
                <div className="font-mono tabular-nums text-2xl font-bold">
                  {attempt.score} / {attempt.maxScore} ({attempt.percentage}%)
                </div>
              </div>
              <span
                className={`w-12 h-12 rounded-xl border font-mono tabular-nums text-xl font-bold flex items-center justify-center ${getGradeColorClasses(
                  attempt.grade5
                )}`}
              >
                {attempt.grade5}
              </span>
            </div>
          </div>

          {(attempt.syncedToJournal || attempt.kioskUsed) && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-3 text-xs">
              {attempt.syncedToJournal && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{t('kioskSyncedConfirm')}</span>
                </div>
              )}
              {attempt.kioskUsed && (
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold ${
                    (attempt.tabSwitchCount ?? 0) === 0
                      ? 'bg-blue-500/10 border-blue-500/25 text-[#1E3A8A] dark:text-blue-300'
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
            const chosen = attempt.answers[q.id];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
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
                      'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300';
                    if (isRightOpt) {
                      cls =
                        'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-semibold';
                    } else if (isUserOpt && !isRightOpt) {
                      cls =
                        'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 font-semibold';
                    }
                    return (
                      <div key={oIdx} className={`px-3 py-2 rounded-lg border ${cls}`}>
                        {['A', 'B', 'C', 'D'][oIdx]}. {opt}
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-lg px-3 py-2">
                    {t('quizExplanationPrefix')} {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 3. TEACHER QUIZ & KSQ/BSQ KIOSK CREATOR + LIVE MONITOR VIEW
  if (mode === 'teacher') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {t('quizTeacherTitle')}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('quizTeacherSub')}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Quiz & KSQ/BSQ Builder Form */}
          <form
            onSubmit={handlePublishQuiz}
            className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
          >
            <h2 className="font-display text-lg font-bold">{t('quizCreateTitle')}</h2>

            {/* Assessment Type Selector */}
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t('kioskAssessmentTypeLabel')}
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['Practice', 'KSQ', 'BSQ'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      setAssessmentType(type);
                      if (type === 'KSQ' || type === 'BSQ') {
                        setKioskRequired(true);
                        setSyncToJournal(true);
                      }
                    }}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-colors ${
                      assessmentType === type
                        ? 'bg-[#1E3A8A] dark:bg-[#2563EB] border-transparent text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {type === 'Practice' ? t('kioskPracticeLabel') : `${type} (${t('kioskModeBadge')})`}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Test / imtahan adı', 'Название теста / экзамена', 'Quiz / exam title')}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={tr(
                    lang,
                    'Məs: KSQ №5 — Loqarifmik funksiyalar',
                    'Напр.: KSQ №5 — Логарифмические функции',
                    'e.g., KSQ #5 — Logarithmic functions'
                  )}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Sinif', 'Класс', 'Class')}
                </label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
                >
                  {state.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('transcriptSubject')}</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t('quizMinuteWord')}
                </label>
                <input
                  type="number"
                  min={2}
                  max={90}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
            </div>

            {/* Classroom Kiosk Controls */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {t('kioskPinLabel')}
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={accessPin}
                    onChange={(e) => setAccessPin(e.target.value)}
                    placeholder="••••"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                  />
                </div>
                <div className="space-y-2 pt-2 sm:pt-4">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={kioskRequired}
                      onChange={(e) => setKioskRequired(e.target.checked)}
                    />
                    <span>{t('kioskRequireToggle')}</span>
                  </label>
                  {assessmentType !== 'Practice' && (
                    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer text-emerald-700 dark:text-emerald-300">
                      <input
                        type="checkbox"
                        checked={syncToJournal}
                        onChange={(e) => setSyncToJournal(e.target.checked)}
                      />
                      <span>{t('kioskSyncJournalLabel')}</span>
                    </label>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {tr(lang, 'Suallar', 'Вопросы', 'Questions')} ({questionsDraft.length})
                </span>
                <button
                  type="button"
                  onClick={addQuestionDraft}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{tr(lang, 'Sual əlavə et', 'Добавить вопрос', 'Add question')}</span>
                </button>
              </div>

              {questionsDraft.map((qd, qIdx) => (
                <div
                  key={qd.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#2563EB]">
                      #{qIdx + 1}
                    </span>
                    {questionsDraft.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQuestionsDraft((p) => p.filter((_, i) => i !== qIdx))
                        }
                        className="text-rose-500 hover:text-rose-600"
                        aria-label="Remove question"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    required
                    value={qd.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQuestionsDraft((p) =>
                        p.map((item, i) => (i === qIdx ? { ...item, text: val } : item))
                      );
                    }}
                    placeholder={tr(lang, 'Sualın mətni...', 'Текст вопроса...', 'Question prompt...')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {qd.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct_${qd.id}`}
                          checked={qd.correctIndex === oIdx}
                          onChange={() =>
                            setQuestionsDraft((p) =>
                              p.map((item, i) =>
                                i === qIdx ? { ...item, correctIndex: oIdx } : item
                              )
                            )
                          }
                        />
                        <input
                          type="text"
                          required
                          value={opt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestionsDraft((p) =>
                              p.map((item, i) => {
                                if (i !== qIdx) return item;
                                const opts = [...item.options];
                                opts[oIdx] = val;
                                return { ...item, options: opts };
                              })
                            );
                          }}
                          placeholder={`${['A', 'B', 'C', 'D'][oIdx]}`}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                      </div>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={qd.explanation || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQuestionsDraft((p) =>
                        p.map((item, i) =>
                          i === qIdx ? { ...item, explanation: val } : item
                        )
                      );
                    }}
                    placeholder={t('quizExplanationPrefix')}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
              ))}
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold"
            >
              {t('quizPublishBtn')}
            </button>
          </form>

          {/* Published Tests & Results */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="font-display font-bold text-base">
                {t('quizExistingTitle')} ({state.quizzes.length})
              </h2>
              <div className="space-y-2.5">
                {state.quizzes.map((qz) => {
                  const cls = state.classes.find((c) => c.id === qz.classId)?.name;
                  const attempts = state.quizAttempts.filter((a) => a.quizId === qz.id);
                  const kind = qz.assessmentType || 'Practice';
                  return (
                    <div
                      key={qz.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span className="text-[#2563EB]">
                          {cls} · {localizeSubject(qz.subject, lang)} · {qz.questions.length} {t('quizQuestionWord')}
                        </span>
                        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {kind}
                          {qz.accessPin ? ` · PIN: ${qz.accessPin}` : ''}
                        </span>
                      </div>
                      <div className="font-semibold text-sm mt-0.5">{qz.title}</div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                        {attempts.length} · {qz.durationMinutes} {t('quizMinuteWord')}
                        {qz.kioskRequired ? ` · ${t('kioskModeBadge')}` : ''}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="font-display font-bold text-base">
                {t('quizRecentResults')}
              </h2>
              {state.quizAttempts.length === 0 ? (
                <p className="text-xs text-slate-500">—</p>
              ) : (
                <div className="space-y-2">
                  {state.quizAttempts.slice(0, 8).map((att) => {
                    const qz = state.quizzes.find((q) => q.id === att.quizId);
                    return (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 text-xs py-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">
                            {att.studentName}{' '}
                            {att.assessmentType && att.assessmentType !== 'Practice' && (
                              <span className="text-[#2563EB] font-mono">
                                ({att.assessmentType})
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500 truncate">{qz?.title}</div>
                          {att.kioskUsed && (
                            <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                              {t('kioskModeBadge')} · {t('kioskFocusLossLabel')}:{' '}
                              {att.tabSwitchCount ?? 0}
                            </div>
                          )}
                        </div>
                        <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          {att.percentage}% ({att.grade5})
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. STUDENT TEST & KSQ/BSQ KIOSK LIST VIEW
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">
          {t('quizStudentTitle')}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t('quizStudentSub')}
        </p>
      </div>

      {studentClassQuizzes.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
          {t('quizNotCompleted')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {studentClassQuizzes.map((qz) => {
            const myAttempt = state.quizAttempts.find(
              (a) => a.quizId === qz.id && a.studentId === currentUser?.id
            );
            const isKiosk =
              Boolean(qz.kioskRequired) ||
              qz.assessmentType === 'KSQ' ||
              qz.assessmentType === 'BSQ';
            return (
              <div
                key={qz.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                    <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                      {qz.assessmentType || 'Practice'} · {localizeSubject(qz.subject, lang)} · {qz.questions.length}{' '}
                      {t('quizQuestionWord')}
                    </span>
                    <span className="font-mono tabular-nums">
                      {qz.durationMinutes} {t('quizMinuteWord')}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                    {qz.title}
                  </h3>
                  <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-2">
                    <span>
                      {qz.createdByName} · {qz.createdAt}
                    </span>
                    {isKiosk && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                          <Lock className="w-3 h-3" />
                          {t('kioskModeBadge')}
                        </span>
                      </>
                    )}
                    {(qz.hasAccessPin || qz.accessPin) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-400">
                          PIN (••••)
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  {myAttempt ? (
                    <>
                      <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
                        <FileCheck2 className="w-4 h-4" />
                        <span>
                          {t('quizLastResult')}: {myAttempt.percentage}% ({myAttempt.grade5})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const gradedQuiz = await fetchQuizReview(qz.id);
                            setReviewAttempt({
                              quiz: gradedQuiz || qz,
                              attempt: myAttempt,
                            });
                          }}
                          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                        >
                          {t('viewAnswers')}
                        </button>
                        <button
                          type="button"
                          onClick={() => requestStartQuiz(qz)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{t('retakeQuiz')}</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="text-xs text-slate-500">{t('quizNotCompleted')}</span>
                      <button
                        type="button"
                        onClick={() => requestStartQuiz(qz)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold"
                      >
                        {isKiosk ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>{isKiosk ? t('kioskStartBtn') : t('startQuiz')}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CLASSROOM PIN GATE MODAL */}
      {pinGateQuiz && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPinGateQuiz(null)}
        >
          <form
            onSubmit={handlePinSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-w-sm w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <KeyRound className="w-4 h-4 text-[#2563EB]" />
                <span>{t('kioskPinPrompt')}</span>
              </div>
              <button
                type="button"
                onClick={() => setPinGateQuiz(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-[#0F172A] dark:text-white">
                {pinGateQuiz.title}
              </span>
              <p className="mt-1">{t('kioskWarningBanner')}</p>
            </div>

            <input
              type="text"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder={t('kioskPinPlaceholder')}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-center text-base tracking-widest focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />

            {pinError && (
              <div className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold"
            >
              {t('kioskUnlockBtn')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
