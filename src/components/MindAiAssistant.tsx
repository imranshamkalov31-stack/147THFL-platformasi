import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BrainCircuit,
  Check,
  Copy,
  Lock,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSchool } from '../context/SchoolContext';
import { sanitizePlainText } from '../utils/sanitize';
import { tr } from '../i18n/localize';

const DAILY_AI_LIMIT = 10;

interface MindAiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface MindAiAssistantProps {
  open: boolean;
  onClose: () => void;
}

function renderInlineBold(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#0F172A] dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMindAiText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={idx} className="h-1" />;
        }
        if (line.trim().startsWith('- ') || line.trim().startsWith('• ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-blue-400 shrink-0" />
              <span>{renderInlineBold(line.trim().slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export const MindAiAssistant: React.FC<MindAiAssistantProps> = ({ open, onClose }) => {
  const {
    state,
    currentUser,
    lang,
    t,
    getBearerToken,
    isAssessmentLockActive,
    activeAssessmentName,
  } = useSchool();

  const [messages, setMessages] = useState<MindAiMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [remainingDaily, setRemainingDaily] = useState<number>(DAILY_AI_LIMIT);
  const endRef = useRef<HTMLDivElement>(null);

  // Reset conversation when user or language changes
  useEffect(() => {
    setMessages([]);
    setErrorMsg(null);
    setRemainingDaily(DAILY_AI_LIMIT);
  }, [currentUser?.id, lang]);

  // Close automatically if a KSQ/BSQ exam starts
  useEffect(() => {
    if (isAssessmentLockActive && open) {
      onClose();
    }
  }, [isAssessmentLockActive, open, onClose]);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  }, [messages, loading, open]);

  const roleDescriptor = useMemo(() => {
    if (!currentUser) return '';
    switch (currentUser.role) {
      case 'student':
        return t('mindAiRoleStudent');
      case 'teacher':
        return t('mindAiRoleTeacher');
      case 'admin':
        return t('mindAiRoleAdmin');
      case 'parent':
        return t('mindAiRoleParent');
    }
  }, [currentUser, t]);

  const welcomeMessage = useMemo(() => {
    if (!currentUser) return '';
    switch (currentUser.role) {
      case 'student':
        return t('mindAiWelcomeStudent');
      case 'teacher':
        return t('mindAiWelcomeTeacher');
      case 'admin':
        return t('mindAiWelcomeAdmin');
      case 'parent':
        return t('mindAiWelcomeParent');
    }
  }, [currentUser, t]);

  const starterPrompts = useMemo(() => {
    if (!currentUser) return [];
    switch (currentUser.role) {
      case 'student':
        return [t('mindAiPromptS1'), t('mindAiPromptS2'), t('mindAiPromptS3')];
      case 'teacher':
        return [t('mindAiPromptT1'), t('mindAiPromptT2'), t('mindAiPromptT3')];
      case 'admin':
        return [t('mindAiPromptA1'), t('mindAiPromptA2'), t('mindAiPromptA3')];
      case 'parent':
        return [t('mindAiPromptP1'), t('mindAiPromptP2'), t('mindAiPromptP3')];
    }
  }, [currentUser, t]);

  // Privacy-safe anonymized context (never sends student/parent names, grades, or contact info)
  const contextSummary = useMemo(() => {
    if (!currentUser) return '';

    if (currentUser.role === 'student') {
      const cls = state.classes.find((c) => c.id === currentUser.classId);
      const subjectSet = Array.from(
        new Set([
          ...state.timetables.filter((tt) => tt.classId === currentUser.classId).map((tt) => tt.subject),
          ...state.homeworks.filter((h) => h.classId === currentUser.classId).map((h) => h.subject),
        ])
      ).slice(0, 12);
      const pendingHwCount = state.homeworks.filter(
        (h) =>
          h.classId === currentUser.classId &&
          !h.completedByStudentIds.includes(currentUser.id)
      ).length;
      const upcomingExCount = state.exams.filter(
        (e) => e.classId === currentUser.classId
      ).length;

      return `Rol: Şagird, Sinif səviyyəsi: ${
        cls ? `${cls.gradeLevel}-ci sinif (${cls.section} bölməsi)` : 'Ümumi'
      }. Fənlər: ${subjectSet.join(', ') || 'Ümumi'}. Gözləyən tapşırıq sayı: ${pendingHwCount}. Planlaşdırılmış qiymətləndirmə sayı: ${upcomingExCount}.`;
    }

    if (currentUser.role === 'teacher') {
      const myClassesCount = currentUser.teachingClassIds?.length || state.classes.length;
      const myQuizzesCount = state.quizzes.filter(
        (q) => q.createdByTeacherId === currentUser.id
      ).length;
      return `Rol: Müəllim, Fənn sahəsi: ${
        currentUser.subject || 'Ümumi'
      }, Tədris etdiyi sinif sayı: ${myClassesCount}, Hazırlanmış test sayı: ${myQuizzesCount}.`;
    }

    if (currentUser.role === 'admin') {
      const sections = Array.from(new Set(state.classes.map((c) => c.section))).join(', ');
      return `Rol: Direktor/İnzibatçı. Aktiv sinif sayı: ${state.classes.length} (Bölmələr: ${
        sections || 'Az'
      }), Dərc olunmuş xəbər/elan sayı: ${state.news.length}.`;
    }

    // Parent (anonymized — no child names, grades, or contact info)
    const childIds = currentUser.childIds || [];
    const childClasses = state.users
      .filter((u) => childIds.includes(u.id))
      .map((ch) => state.classes.find((c) => c.id === ch.classId))
      .filter(Boolean);
    const levelSummary = Array.from(
      new Set(childClasses.map((c) => `${c!.gradeLevel}-ci sinif (${c!.section})`))
    ).join(', ');
    return `Rol: Valideyn. Övlad sayı: ${childIds.length}, Sinif səviyyəsi: ${
      levelSummary || 'Ümumi'
    }.`;
  }, [currentUser, state.classes, state.exams, state.homeworks, state.news.length, state.quizzes, state.timetables, state.users]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = sanitizePlainText(promptText, { maxLength: 3000, multiline: true });
    if (!trimmed || loading || isAssessmentLockActive || !currentUser) return;

    if (remainingDaily <= 0) {
      setErrorMsg(
        tr(
          lang,
          'Gündəlik 10 Mind AI sorğu limitinə çatmısınız. Sabah yenidən cəhd edə bilərsiniz.',
          'Вы достигли дневного лимита в 10 запросов к Mind AI. Попробуйте завтра.',
          'You have reached the daily limit of 10 Mind AI requests. Please try again tomorrow.'
        )
      );
      return;
    }

    const userMsg: MindAiMessage = {
      id: `mai_u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextConversation = [...messages, userMsg];
    setMessages(nextConversation);
    setInput('');
    setErrorMsg(null);
    setLoading(true);

    try {
      const token = await getBearerToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch('/api/mind-ai/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: nextConversation.slice(-3).map((m) => ({ role: m.role, text: m.text })),
          lang,
          contextSummary,
          assessmentActive: isAssessmentLockActive,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        remaining?: number;
        code?: string;
      };

      if (typeof data.remaining === 'number') {
        setRemainingDaily(Math.max(0, data.remaining));
      }

      if (res.status === 429) {
        if (data.code === 'DAILY_LIMIT_EXCEEDED') {
          setRemainingDaily(0);
        }
        setErrorMsg(
          data.error ||
            tr(
              lang,
              'Gündəlik 10 sorğu limiti və ya müvəqqəti sorğu sıxlığı aşılıb. Bir az sonra yenidən cəhd edin.',
              'Превышен дневной лимит (10 запросов) или временная нагрузка. Попробуйте позже.',
              'Daily limit of 10 requests or temporary rate limit reached. Please try again later.'
            )
        );
        return;
      }

      if (!res.ok || !data.reply) {
        setErrorMsg(
          data.error ||
            tr(
              lang,
              'Mind AI hazırda cavab verə bilmədi. Zəhmət olmasa bir az sonra yenidən cəhd edin.',
              'Mind AI сейчас не смог сформировать ответ. Пожалуйста, попробуйте позже.',
              'Mind AI could not respond right now. Please try again shortly.'
            )
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `mai_m_${Date.now()}`,
          role: 'model',
          text: data.reply || '',
        },
      ]);
    } catch {
      setErrorMsg(
        tr(
          lang,
          'Şəbəkə xətası baş verdi. Yenidən cəhd edin.',
          'Ошибка сети. Пожалуйста, попробуйте ещё раз.',
          'Network error occurred. Please try again.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleCopy = (msg: MindAiMessage) => {
    navigator.clipboard?.writeText(msg.text).catch(() => {});
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="no-print fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: 420 }}
            animate={{ x: 0 }}
            exit={{ x: 420 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#2563EB] text-white shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                    <BrainCircuit className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display font-bold text-base tracking-tight">
                        {t('mindAiName')}
                      </h2>
                      <span className="px-2 py-0.5 rounded-md bg-white/15 text-[10px] font-semibold tracking-wide">
                        {roleDescriptor}
                      </span>
                    </div>
                    <p className="text-[11px] text-blue-100 truncate">
                      {t('mindAiSubtitle')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {messages.length > 0 && !isAssessmentLockActive && (
                    <button
                      type="button"
                      onClick={() => {
                        setMessages([]);
                        setErrorMsg(null);
                      }}
                      title={t('mindAiClear')}
                      aria-label={t('mindAiClear')}
                      className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close Mind AI"
                    className="p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/35 border border-white/15 text-[11px] font-medium text-blue-100">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>{t('mindAiSocraticBadge')}</span>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/20 text-[11px] font-semibold text-white">
                  {tr(
                    lang,
                    `Gündəlik qalıq: ${remainingDaily}/${DAILY_AI_LIMIT}`,
                    `Осталось на сегодня: ${remainingDaily}/${DAILY_AI_LIMIT}`,
                    `Daily left: ${remainingDaily}/${DAILY_AI_LIMIT}`
                  )}
                </div>
              </div>
            </div>

            {/* Body: Locked vs Active */}
            {isAssessmentLockActive ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/12 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Lock className="w-8 h-8" />
                </div>
                <div className="space-y-2 max-w-sm">
                  <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
                    {t('mindAiLockedTitle')}
                  </h3>
                  {activeAssessmentName && (
                    <div className="text-xs font-mono font-semibold text-[#2563EB] dark:text-blue-400">
                      {activeAssessmentName}
                    </div>
                  )}
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {t('mindAiLockedDesc')}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8FAFC] dark:bg-slate-950/60">
                  {/* Welcome Bubble */}
                  <div className="rounded-2xl border border-blue-200/70 dark:border-blue-900/60 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#1E3A8A] dark:text-blue-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('mindAiName')}</span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {welcomeMessage}
                    </p>

                    {messages.length === 0 && starterPrompts.length > 0 && (
                      <div className="pt-2 space-y-2">
                        {starterPrompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void sendPrompt(prompt)}
                            className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 hover:border-[#2563EB] dark:hover:border-blue-500 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Conversation Messages */}
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[88%] rounded-2xl px-4 py-3 ${
                            isUser
                              ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm'
                              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 shadow-xs'
                          }`}
                        >
                          {isUser ? (
                            <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                          ) : (
                            <div className="space-y-2">
                              <FormattedMindAiText text={msg.text} />
                              <div className="flex justify-end pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(msg)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                                >
                                  {copiedId === msg.id ? (
                                    <Check className="w-3 h-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {loading && (
                    <div className="flex justify-start">
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <BrainCircuit className="w-4 h-4 text-[#2563EB] animate-spin" />
                        <span>{t('mindAiThinking')}</span>
                      </div>
                    </div>
                  )}

                  {errorMsg && (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div ref={endRef} />
                </div>

                {/* Input Bar */}
                <form
                  onSubmit={handleSubmit}
                  className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0"
                >
                  <div className="flex items-end gap-2">
                    <textarea
                      rows={2}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void sendPrompt(input);
                        }
                      }}
                      placeholder={t('mindAiPlaceholder')}
                      className="flex-1 resize-none px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                    <button
                      type="submit"
                      disabled={!input.trim() || loading}
                      className="h-10 px-4 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 hover:opacity-95 transition-opacity"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t('mindAiSend')}</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
