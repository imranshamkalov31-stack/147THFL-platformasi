import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Lightbulb,
  MessageSquarePlus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { FeedbackCategory, FeedbackStatus } from '../../types/school';

export const AdminFeedbackPanel: React.FC = () => {
  const { state, updateFeedbackStatus, deleteFeedback, showToast, t } = useSchool();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | FeedbackCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FeedbackStatus>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const feedbacks = useMemo(() => state.feedbacks || [], [state.feedbacks]);

  const newCount = useMemo(
    () => feedbacks.filter((f) => f.status === 'Yeni').length,
    [feedbacks]
  );
  const reviewedCount = feedbacks.length - newCount;

  const filteredFeedbacks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return feedbacks.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (
        q &&
        !item.senderName.toLowerCase().includes(q) &&
        !(item.senderClass || '').toLowerCase().includes(q) &&
        !item.message.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [feedbacks, searchQuery, categoryFilter, statusFilter]);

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

  const getCategoryStyle = (cat: FeedbackCategory) => {
    if (cat === 'Texniki xəta') {
      return {
        icon: Bug,
        cls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/60',
      };
    }
    if (cat === 'Şikayət / İrad') {
      return {
        icon: AlertCircle,
        cls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900/60',
      };
    }
    return {
      icon: Lightbulb,
      cls: 'bg-blue-50 dark:bg-blue-950/50 text-[#1E3A8A] dark:text-blue-300 border-blue-200 dark:border-blue-900/60',
    };
  };

  const handleToggleStatus = async (id: string, current: FeedbackStatus) => {
    const next: FeedbackStatus = current === 'Yeni' ? 'Baxıldı' : 'Yeni';
    setBusyId(id);
    const ok = await updateFeedbackStatus(id, next);
    setBusyId(null);
    if (ok) {
      showToast(t('feedbackStatusUpdatedToast'), 'success');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('feedbackDeleteConfirm'))) return;
    setBusyId(id);
    const ok = await deleteFeedback(id);
    setBusyId(null);
    if (ok) {
      showToast(t('feedbackDeletedToast'), 'info');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <MessageSquarePlus className="w-5 h-5 text-[#2563EB]" />
            <span>{t('feedbackAdminTitle')}</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('feedbackAdminSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <div className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200">
            {t('feedbackTotalLabel')}: <span className="font-mono">{feedbacks.length}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
            {t('feedbackStatusNew')}: <span className="font-mono">{newCount}</span>
          </div>
          <div className="px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
            {t('feedbackStatusReviewed')}: <span className="font-mono">{reviewedCount}</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('feedbackSearchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | FeedbackCategory)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-[#0F172A] dark:text-white"
        >
          <option value="ALL">{t('feedbackCategoryLabel')}: {t('feedbackFilterAll')}</option>
          <option value="Təklif">{t('feedbackCatSuggestion')}</option>
          <option value="Texniki xəta">{t('feedbackCatBug')}</option>
          <option value="Şikayət / İrad">{t('feedbackCatComplaint')}</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | FeedbackStatus)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-[#0F172A] dark:text-white"
        >
          <option value="ALL">{t('feedbackFilterAll')}</option>
          <option value="Yeni">{t('feedbackStatusNew')}</option>
          <option value="Baxıldı">{t('feedbackStatusReviewed')}</option>
        </select>
      </div>

      {/* Feedback Cards */}
      {filteredFeedbacks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          {t('feedbackEmpty')}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFeedbacks.map((item) => {
            const catMeta = getCategoryStyle(item.category);
            const CatIcon = catMeta.icon;
            const isNew = item.status === 'Yeni';
            const isBusy = busyId === item.id;

            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 sm:p-5 bg-white dark:bg-slate-900 transition-colors ${
                  isNew
                    ? 'border-blue-200/90 dark:border-blue-900/70'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold ${catMeta.cls}`}
                      >
                        <CatIcon className="w-3 h-3" />
                        <span>{getCategoryLabel(item.category)}</span>
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-semibold ${
                          isNew
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                            : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        }`}
                      >
                        {isNew ? t('feedbackStatusNew') : t('feedbackStatusReviewed')}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {item.createdAt}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold text-[#0F172A] dark:text-white">
                        {item.senderName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-medium">
                        {getRoleLabel(item.senderRole)}
                      </span>
                      {item.senderClass && (
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-[#1E3A8A] dark:text-blue-300 text-[11px] font-mono">
                          {item.senderClass}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleStatus(item.id, item.status)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                        isNew
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isNew ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t('feedbackMarkReviewed')}</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('feedbackMarkNew')}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item.id)}
                      aria-label={t('feedbackDeleteBtn')}
                      title={t('feedbackDeleteBtn')}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                  {item.message}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
