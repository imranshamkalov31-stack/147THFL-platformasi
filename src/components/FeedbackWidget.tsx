import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bug,
  Lightbulb,
  MessageSquarePlus,
  Send,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { FeedbackCategory } from '../types/school';

const CATEGORY_OPTIONS: {
  value: FeedbackCategory;
  icon: React.FC<{ className?: string }>;
}[] = [
  { value: 'Təklif', icon: Lightbulb },
  { value: 'Texniki xəta', icon: Bug },
  { value: 'Şikayət / İrad', icon: AlertCircle },
];

export const FeedbackWidget: React.FC = () => {
  const { currentUser, isAssessmentLockActive, submitFeedback, showToast, t } =
    useSchool();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>('Təklif');
  const [senderName, setSenderName] = useState('');
  const [senderClass, setSenderClass] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting]);

  if (isAssessmentLockActive) {
    return null;
  }

  const getCategoryLabel = (cat: FeedbackCategory): string => {
    if (cat === 'Təklif') return t('feedbackCatSuggestion');
    if (cat === 'Texniki xəta') return t('feedbackCatBug');
    return t('feedbackCatComplaint');
  };

  const getRoleLabel = (role: string): string => {
    switch (role) {
      case 'student':
        return t('feedbackRoleStudent');
      case 'teacher':
        return t('feedbackRoleTeacher');
      case 'parent':
        return t('feedbackRoleParent');
      case 'admin':
        return t('feedbackRoleAdmin');
      default:
        return t('feedbackRoleGuest');
    }
  };

  const handleClose = () => {
    if (submitting) return;
    setOpen(false);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setError(t('feedbackMinError'));
      return;
    }
    setSubmitting(true);
    const res = await submitFeedback({
      category,
      message: trimmed,
      senderName: currentUser ? undefined : senderName.trim() || undefined,
      senderClass: currentUser ? undefined : senderClass.trim() || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || t('feedbackErrorMsg'));
      return;
    }

    setMessage('');
    setSenderName('');
    setSenderClass('');
    setCategory('Təklif');
    setOpen(false);
    showToast(t('feedbackSuccessMsg'), 'success');
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('feedbackBtn')}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-blue-200/80 dark:border-blue-800/70 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm px-3.5 py-2.5 text-xs font-semibold text-[#1E3A8A] dark:text-blue-300 shadow-lg shadow-slate-900/10 dark:shadow-black/30 hover:bg-[#1E3A8A] hover:text-white dark:hover:bg-[#2563EB] dark:hover:text-white hover:border-transparent transition-all duration-200 cursor-pointer"
      >
        <MessageSquarePlus className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">{t('feedbackBtn')}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-modal-title"
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1E3A8A] dark:text-blue-400 flex items-center justify-center shrink-0">
                  <MessageSquarePlus className="w-4 h-4" />
                </div>
                <div>
                  <h2
                    id="feedback-modal-title"
                    className="font-display text-base font-bold text-[#0F172A] dark:text-white"
                  >
                    {t('feedbackModalTitle')}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('feedbackModalSubtitle')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={t('closeBtn')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {currentUser ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    {t('feedbackSendingAs')}:{' '}
                    <strong className="text-[#0F172A] dark:text-white font-semibold">
                      {currentUser.fullName}
                    </strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-[#1E3A8A] dark:text-blue-300 font-semibold">
                    {getRoleLabel(currentUser.role)}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      {t('feedbackNameLabel')}
                    </label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      maxLength={100}
                      placeholder={t('feedbackNamePlaceholder')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      {t('feedbackClassLabel')}
                    </label>
                    <input
                      type="text"
                      value={senderClass}
                      onChange={(e) => setSenderClass(e.target.value)}
                      maxLength={40}
                      placeholder={t('feedbackClassPlaceholder')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  {t('feedbackCategoryLabel')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CATEGORY_OPTIONS.map(({ value, icon: Icon }) => {
                    const active = category === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setCategory(value)}
                        className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white border-transparent shadow-sm'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{getCategoryLabel(value)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {t('feedbackMessageLabel')}
                  </label>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {message.length}/2000
                  </span>
                </div>
                <textarea
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (error) setError('');
                  }}
                  maxLength={2000}
                  rows={4}
                  required
                  placeholder={t('feedbackMessagePlaceholder')}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0F172A] dark:text-white resize-y focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {t('cancelBtn')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? t('feedbackSendingBtn') : t('feedbackSendBtn')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
