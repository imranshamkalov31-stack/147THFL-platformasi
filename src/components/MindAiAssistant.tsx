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
        <strong key={idx} className="font-semibold text-gray-900 dark:text-white">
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
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0" />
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

  useEffect(() => {
    setMessages([]);
    setErrorMsg(null);
    setRemainingDaily(DAILY_AI_LIMIT);
  }, [currentUser?.id, lang]);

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

  const sendPrompt = async (promptText: string) => {
    const trimmed = sanitizePlainText(promptText, { maxLength: 3000, multiline: true });
    if (!trimmed || loading || isAssessmentLockActive || !currentUser) return;

    if (remainingDaily <= 0) {
      setErrorMsg(
        tr(
          lang,
          'Gündəlik 10 sorğu limitinə çatdınız. Sabah yenidən yoxlayın.',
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
              'Gündəlik sorğu limiti dolub. Bir az sonra yenidən yoxlayın.',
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
              'Hazırda cavab almaq mümkün olmadı. Bir az sonra yenidən yoxlayın.',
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
          className="no-print fixed inset-0 z-50 bg-gray-900/50 flex justify-end"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: 420 }}
            animate={{ x: 0 }}
            exit={{ x: 420 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-white dark:bg-[#1E273B] border-l border-[#E8ECF5] dark:border-[#28324A] shadow-xl flex flex-col"
          >
            {/* Flowbite Drawer Header */}
            <div className="px-5 py-4 border-b border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] shrink-0 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#ECEEFF] text-[#5B6CF9] dark:bg-blue-900 dark:text-blue-300 flex items-center justify-center shrink-0">
                    <BrainCircuit className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-semibold text-base text-gray-900 dark:text-white">
                        {t('mindAiName')}
                      </h2>
                      <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-0.5 rounded-2xl dark:bg-blue-900 dark:text-blue-300">
                        {roleDescriptor}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {t('mindAiSubtitle')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {messages.length > 0 && !isAssessmentLockActive && (
                    <button
                      type="button"
                      onClick={() => {
                        setMessages([]);
                        setErrorMsg(null);
                      }}
                      title={t('mindAiClear')}
                      aria-label={t('mindAiClear')}
                      className="p-2 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100 dark:hover:text-white dark:hover:bg-gray-700 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close Mind AI"
                    className="p-2 rounded-lg text-gray-400 hover:text-gray-900 hover:bg-gray-100 dark:hover:text-white dark:hover:bg-gray-700 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded-2xl dark:bg-green-900 dark:text-green-300">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  {t('mindAiSocraticBadge')}
                </span>
                <span className="bg-gray-100 text-gray-800 text-xs font-medium px-2.5 py-0.5 rounded-2xl dark:bg-gray-700 dark:text-gray-300 font-mono">
                  {tr(
                    lang,
                    `Gündəlik qalıq: ${remainingDaily}/${DAILY_AI_LIMIT}`,
                    `Осталось на сегодня: ${remainingDaily}/${DAILY_AI_LIMIT}`,
                    `Daily left: ${remainingDaily}/${DAILY_AI_LIMIT}`
                  )}
                </span>
              </div>
            </div>

            {/* Body */}
            {isAssessmentLockActive ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4 bg-gray-50 dark:bg-[#151C2C]">
                <div className="w-14 h-14 rounded-lg bg-yellow-100 text-yellow-700 dark:bg-yellow-900/50 dark:text-yellow-300 flex items-center justify-center">
                  <Lock className="w-7 h-7" />
                </div>
                <div className="space-y-2 max-w-sm">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {t('mindAiLockedTitle')}
                  </h3>
                  {activeAssessmentName && (
                    <div className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400">
                      {activeAssessmentName}
                    </div>
                  )}
                  <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    {t('mindAiLockedDesc')}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gray-50 dark:bg-[#151C2C]">
                  <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4 shadow-xs space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-blue-700 dark:text-blue-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('mindAiName')}</span>
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                      {welcomeMessage}
                    </p>

                    {messages.length === 0 && starterPrompts.length > 0 && (
                      <div className="pt-2 space-y-2">
                        {starterPrompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void sendPrompt(prompt)}
                            className="w-full text-left px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-gray-600 bg-gray-50 dark:bg-gray-700/60 hover:bg-gray-100 dark:hover:bg-gray-700 hover:border-blue-400 text-xs font-medium text-gray-700 dark:text-gray-200 transition-colors"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[88%] rounded-lg px-4 py-3 ${
                            isUser
                              ? 'bg-blue-700 dark:bg-blue-600 text-white text-sm'
                              : 'bg-white dark:bg-[#1E273B] border border-[#E8ECF5] dark:border-[#28324A] text-gray-700 dark:text-gray-200 shadow-xs'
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
                                  className="inline-flex items-center gap-1 text-xs font-medium text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                                >
                                  {copiedId === msg.id ? (
                                    <Check className="w-3.5 h-3.5 text-green-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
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
                      <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 flex items-center gap-2">
                        <BrainCircuit className="w-4 h-4 text-blue-600 animate-spin" />
                        <span>{t('mindAiThinking')}</span>
                      </div>
                    </div>
                  )}

                  {errorMsg && (
                    <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/30 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div ref={endRef} />
                </div>

                {/* Input Bar */}
                <form
                  onSubmit={handleSubmit}
                  className="p-4 border-t border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] shrink-0"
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
                      className="flex-1 resize-none px-3.5 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={!input.trim() || loading}
                      className="h-10 px-4 rounded-lg text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:outline-none focus:ring-blue-300 dark:bg-blue-600 dark:hover:bg-blue-700 dark:focus:ring-blue-800 disabled:opacity-50 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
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
