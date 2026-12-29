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
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:outline-none focus:ring-blue-300 font-medium rounded-lg text-xs px-3.5 py-2.5 shadow-sm dark:bg-blue-600 dark:hover:bg-blue-700 dark:focus:ring-blue-800 transition-colors cursor-pointer"
      >
        <MessageSquarePlus className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">{t('feedbackBtn')}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-modal-title"
        >
          <div
            className="w-full max-w-lg rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] shadow-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 md:p-5 border-b rounded-t border-[#E8ECF5] dark:border-gray-600">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#ECEEFF] text-[#5B6CF9] dark:bg-blue-900 dark:text-blue-300 flex items-center justify-center shrink-0">
                  <MessageSquarePlus className="w-4 h-4" />
                </div>
                <div>
                  <h2
                    id="feedback-modal-title"
                    className="text-base font-semibold text-gray-900 dark:text-white"
                  >
                    {t('feedbackModalTitle')}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {t('feedbackModalSubtitle')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={t('closeBtn')}
                className="text-gray-400 bg-transparent hover:bg-gray-200 hover:text-gray-900 rounded-lg text-sm w-8 h-8 inline-flex justify-center items-center dark:hover:bg-gray-600 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 md:p-5 space-y-4">
              {currentUser ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-700 border border-[#E8ECF5] dark:border-gray-600 text-xs">
                  <span className="text-gray-500 dark:text-gray-300">
                    {t('feedbackSendingAs')}:{' '}
                    <strong className="text-gray-900 dark:text-white font-semibold">
                      {currentUser.fullName}
                    </strong>
                  </span>
                  <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2 py-0.5 rounded-2xl dark:bg-blue-900 dark:text-blue-300">
                    {getRoleLabel(currentUser.role)}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-900 dark:text-white mb-1">
                      {t('feedbackNameLabel')}
                    </label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      maxLength={100}
                      placeholder={t('feedbackNamePlaceholder')}
                      className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-900 dark:text-white mb-1">
                      {t('feedbackClassLabel')}
                    </label>
                    <input
                      type="text"
                      value={senderClass}
                      onChange={(e) => setSenderClass(e.target.value)}
                      maxLength={40}
                      placeholder={t('feedbackClassPlaceholder')}
                      className="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block w-full p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-900 dark:text-white mb-1.5">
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
                        className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-700 dark:bg-blue-600 text-white border-blue-700 dark:border-blue-600'
                            : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-600'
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
                  <label className="text-xs font-medium text-gray-900 dark:text-white">
                    {t('feedbackMessageLabel')}
                  </label>
                  <span className="text-xs font-mono text-gray-500 dark:text-gray-400">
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
                  className="block p-2.5 w-full text-sm text-gray-900 bg-gray-50 rounded-lg border border-gray-300 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white resize-y"
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E8ECF5] dark:border-gray-600">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={submitting}
                  className="py-2.5 px-5 text-sm font-medium text-gray-900 focus:outline-none bg-white rounded-lg border border-[#E8ECF5] hover:bg-gray-100 hover:text-blue-700 focus:z-10 focus:ring-4 focus:ring-gray-100 dark:focus:ring-gray-700 dark:bg-[#1E273B] dark:text-gray-400 dark:border-gray-600 dark:hover:text-white dark:hover:bg-gray-700 disabled:opacity-50"
                >
                  {t('cancelBtn')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 text-white bg-blue-700 hover:bg-blue-800 focus:ring-4 focus:outline-none focus:ring-blue-300 font-medium rounded-lg text-sm px-5 py-2.5 dark:bg-blue-600 dark:hover:bg-blue-700 dark:focus:ring-blue-800 disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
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
