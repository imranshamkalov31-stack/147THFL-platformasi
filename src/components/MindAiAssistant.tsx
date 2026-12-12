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
import { calculateSemesterScore, calculateStudentGPA } from '../utils/grading';
import { sanitizePlainText } from '../utils/sanitize';
import { tr } from '../i18n/localize';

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
  const endRef = useRef<HTMLDivElement>(null);

  // Reset conversation when user or language changes
  useEffect(() => {
    setMessages([]);
    setErrorMsg(null);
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

  const contextSummary = useMemo(() => {
    if (!currentUser) return '';

    if (currentUser.role === 'student') {
      const cls = state.classes.find((c) => c.id === currentUser.classId);
      const myGrades = state.grades.filter((g) => g.studentId === currentUser.id);
      const gpa = calculateStudentGPA(myGrades);
      const subjectLines = myGrades
        .map((g) => {
          const sem = calculateSemesterScore(g.ksq, g.bsq);
          return `${g.subject}: KSQ=[${g.ksq.join(',')}], BSQ=${g.bsq ?? 'yox'}, Yarımillik=${sem?.toFixed(1) ?? '-'}`;
        })
        .join(' | ');
      const pendingHw = state.homeworks
        .filter(
          (h) =>
            h.classId === currentUser.classId &&
            !h.completedByStudentIds.includes(currentUser.id)
        )
        .map((h) => `${h.subject}: ${h.title} (${h.dueDate})`)
        .slice(0, 4)
        .join('; ');
      const upcomingEx = state.exams
        .filter((e) => e.classId === currentUser.classId)
        .map((e) => `${e.type} ${e.subject} (${e.date})`)
        .slice(0, 4)
        .join('; ');
      const absCount = state.attendance.filter(
        (a) => a.studentId === currentUser.id && a.status !== 'present'
      ).length;

      return `Şagird: ${currentUser.fullName}, Sinif: ${cls?.name || '-'}, GPA: ${gpa.toFixed(2)}, Qayıb sayı: ${absCount}. Fənlər: ${subjectLines || 'yoxdur'}. Gözləyən tapşırıqlar: ${pendingHw || 'yoxdur'}. Qarşıdakı imtahanlar: ${upcomingEx || 'yoxdur'}.`;
    }

    if (currentUser.role === 'teacher') {
      const myClasses = state.classes
        .filter((c) =>
          currentUser.teachingClassIds?.length
            ? currentUser.teachingClassIds.includes(c.id)
            : true
        )
        .map((c) => c.name)
        .join(', ');
      const myQuizzes = state.quizzes
        .filter((q) => q.createdByTeacherId === currentUser.id)
        .map((q) => `${q.title} (${q.assessmentType || 'Practice'})`)
        .slice(0, 5)
        .join('; ');
      return `Müəllim: ${currentUser.fullName}, Fənn: ${currentUser.subject || 'Ümumi'}, Siniflər: ${myClasses || '-'}. Yaratdığı testlər/KSQ: ${myQuizzes || 'hələ yoxdur'}.`;
    }

    if (currentUser.role === 'admin') {
      const students = state.users.filter((u) => u.role === 'student');
      const teachers = state.users.filter((u) => u.role === 'teacher');
      const avgSchoolGpa =
        students.length > 0
          ? students.reduce(
              (acc, st) =>
                acc +
                calculateStudentGPA(state.grades.filter((g) => g.studentId === st.id)),
              0
            ) / students.length
          : 0;
      const absentCount = state.attendance.filter((a) => a.status === 'absent').length;
      const excusedCount = state.attendance.filter((a) => a.status === 'excused').length;
      return `Direktor/Admin: ${currentUser.fullName}. Sinif sayı: ${state.classes.length}, Şagird: ${students.length}, Müəllim: ${teachers.length}, Orta məktəb GPA: ${avgSchoolGpa.toFixed(2)}, Üzrsüz qayıb qeydləri: ${absentCount}, Üzrlü qayıb: ${excusedCount}, Xəbərlər sayı: ${state.news.length}.`;
    }

    // Parent
    const children = state.users.filter((u) => currentUser.childIds?.includes(u.id));
    const childSummaries = children
      .map((ch) => {
        const cls = state.classes.find((c) => c.id === ch.classId);
        const grades = state.grades.filter((g) => g.studentId === ch.id);
        const gpa = calculateStudentGPA(grades);
        const subj = grades
          .map((g) => {
            const sem = calculateSemesterScore(g.ksq, g.bsq);
            return `${g.subject}(${sem?.toFixed(1) ?? '-'})`;
          })
          .join(', ');
        return `${ch.fullName} (${cls?.name || '-'}, GPA: ${gpa.toFixed(2)}, Fənlər: ${subj || '-'})`;
      })
      .join(' | ');
    return `Valideyn: ${currentUser.fullName}. Övladları: ${childSummaries || 'qeyd olunmayıb'}.`;
  }, [currentUser, state]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = sanitizePlainText(promptText, { maxLength: 3000, multiline: true });
    if (!trimmed || loading || isAssessmentLockActive || !currentUser) return;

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
          messages: nextConversation.map((m) => ({ role: m.role, text: m.text })),
          lang,
          contextSummary,
          assessmentActive: isAssessmentLockActive,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setErrorMsg(
          data.error ||
            tr(
              lang,
              'Mind AI cavab verə bilmədi.',
              'Mind AI не смог сформировать ответ.',
              'Mind AI could not generate a response.'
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

              <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/35 border border-white/15 text-[11px] font-medium text-blue-100">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>{t('mindAiSocraticBadge')}</span>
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
