import React, { Suspense, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  BarChart3,
  BookOpenCheck,
  Building2,
  CalendarClock,
  CalendarCog,
  CalendarDays,
  FileSpreadsheet,
  Library,
  MessageSquare,
  MessageSquarePlus,
  Newspaper,
  ShieldCheck,
  Users,
  Video,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { lazyWithRetry, PanelLoaderFallback } from '../../utils/lazyWithRetry';
import { DashboardShell, SidebarItem } from '../DashboardShell';
import { useCabinetTab } from '../../utils/routes';
import { tr } from '../../i18n/localize';

const MessagingCenter = lazyWithRetry(() =>
  import('../MessagingCenter').then((m) => ({ default: m.MessagingCenter }))
);
const AdminAcademicCalendar = lazyWithRetry(() =>
  import('../admin/AdminAcademicCalendar').then((m) => ({ default: m.AdminAcademicCalendar }))
);
const AdminAnalyticsDashboard = lazyWithRetry(() =>
  import('../admin/AdminAnalyticsDashboard').then((m) => ({ default: m.AdminAnalyticsDashboard }))
);
const AdminAppealsAndBroadcast = lazyWithRetry(() =>
  import('../admin/AdminAppealsAndBroadcast').then((m) => ({ default: m.AdminAppealsAndBroadcast }))
);
const AdminApprovalsCenter = lazyWithRetry(() =>
  import('../admin/AdminApprovalsCenter').then((m) => ({ default: m.AdminApprovalsCenter }))
);
const AdminCmsPanel = lazyWithRetry(() =>
  import('../admin/AdminCmsPanel').then((m) => ({ default: m.AdminCmsPanel }))
);
const AdminFeedbackPanel = lazyWithRetry(() =>
  import('../admin/AdminFeedbackPanel').then((m) => ({ default: m.AdminFeedbackPanel }))
);
const AdminReportsAndAudit = lazyWithRetry(() =>
  import('../admin/AdminReportsAndAudit').then((m) => ({ default: m.AdminReportsAndAudit }))
);
const AdminResourcesPanel = lazyWithRetry(() =>
  import('../admin/AdminResourcesPanel').then((m) => ({ default: m.AdminResourcesPanel }))
);
const AdminSchedulePanel = lazyWithRetry(() =>
  import('../admin/AdminSchedulePanel').then((m) => ({ default: m.AdminSchedulePanel }))
);
const AdminTeachersWorkload = lazyWithRetry(() =>
  import('../admin/AdminTeachersWorkload').then((m) => ({ default: m.AdminTeachersWorkload }))
);
const AdminTransfersArchive = lazyWithRetry(() =>
  import('../admin/AdminTransfersArchive').then((m) => ({ default: m.AdminTransfersArchive }))
);
const AdminUsersPanel = lazyWithRetry(() =>
  import('../admin/AdminUsersPanel').then((m) => ({ default: m.AdminUsersPanel }))
);
const LibraryManagementPanel = lazyWithRetry(() =>
  import('../library/LibraryManagementPanel').then((m) => ({ default: m.LibraryManagementPanel }))
);
const ProctoringLiveMonitor = lazyWithRetry(() =>
  import('../proctoring/ProctoringLiveMonitor').then((m) => ({ default: m.ProctoringLiveMonitor }))
);
const ProctoringRecordingsPanel = lazyWithRetry(() =>
  import('../proctoring/ProctoringRecordingsPanel').then((m) => ({ default: m.ProctoringRecordingsPanel }))
);

interface AdminCabinetProps {
  onBackHome: () => void;
}

export const AdminCabinet: React.FC<AdminCabinetProps> = ({ onBackHome }) => {
  const { state, lang, t } = useSchool();
  const [activeTab, setActiveTab] = useCabinetTab('admin');
  const [proctoringView, setProctoringView] = useState<'recordings' | 'live'>('recordings');

  const pendingApprovalsCount = useMemo(
    () => (state.approvalRequests || []).filter((r) => r.status === 'Gözləmədə').length,
    [state.approvalRequests]
  );

  const pendingAppointmentsCount = useMemo(
    () => (state.directorAppointments || []).filter((a) => a.status === 'Gözləmədə').length,
    [state.directorAppointments]
  );

  const unreadFeedbackCount = useMemo(
    () => (state.feedbacks || []).filter((f) => f.status === 'Yeni').length,
    [state.feedbacks]
  );

  const flaggedProctoringCount = useMemo(
    () =>
      (state.proctoringRecordings || []).filter(
        (r) => r.tabSwitchCount > 0 || r.violations.length > 0
      ).length,
    [state.proctoringRecordings]
  );

  const navItems: SidebarItem[] = [
    {
      id: 'dashboard',
      label: tr(lang, 'Statistika və analitika', 'Статистика и аналитика', 'Statistics & analytics'),
      icon: BarChart3,
      group: tr(lang, 'Analitika və nəzarət', 'Аналитика и контроль', 'Analytics & oversight'),
    },
    {
      id: 'approvals',
      label: tr(lang, 'Təsdiq mərkəzi', 'Центр подтверждений', 'Approval center'),
      icon: ShieldCheck,
      group: tr(lang, 'Analitika və nəzarət', 'Аналитика и контроль', 'Analytics & oversight'),
      badge: pendingApprovalsCount,
    },
    {
      id: 'proctoring',
      label: tr(lang, 'Proktorinq qeydləri', 'Записи прокторинга', 'Proctoring & recordings'),
      icon: Video,
      group: tr(lang, 'Analitika və nəzarət', 'Аналитика и контроль', 'Analytics & oversight'),
      badge: flaggedProctoringCount,
    },
    {
      id: 'calendar',
      label: tr(lang, 'KSQ / BSQ təqvimi', 'Календарь МСО / БСО', 'KSQ / BSQ calendar'),
      icon: CalendarDays,
      group: tr(lang, 'Akademik planlama', 'Академическое планирование', 'Academic planning'),
    },
    {
      id: 'schedule',
      label: t('tabAdminSchedule'),
      icon: CalendarCog,
      group: tr(lang, 'Akademik planlama', 'Академическое планирование', 'Academic planning'),
    },
    {
      id: 'resources',
      label: tr(lang, 'Kabinet və resurslar', 'Кабинеты и ресурсы', 'Rooms & resources'),
      icon: Building2,
      group: tr(lang, 'Akademik planlama', 'Академическое планирование', 'Academic planning'),
    },
    {
      id: 'library',
      label: tr(lang, 'Elektron kitabxana', 'Электронная библиотека', 'Digital library'),
      icon: Library,
      group: tr(lang, 'Akademik planlama', 'Академическое планирование', 'Academic planning'),
    },
    {
      id: 'teachers',
      label: tr(lang, 'Müəllim dərs yükü', 'Нагрузка учителей', 'Teacher workload'),
      icon: BookOpenCheck,
      group: tr(lang, 'Heyət və şagirdlər', 'Персонал и учащиеся', 'Staff & students'),
    },
    {
      id: 'transfers',
      label: tr(lang, 'Köçürmə və arxiv', 'Переводы и архив', 'Transfers & archive'),
      icon: ArrowRightLeft,
      group: tr(lang, 'Heyət və şagirdlər', 'Персонал и учащиеся', 'Staff & students'),
    },
    {
      id: 'users',
      label: t('tabAdminUsers'),
      icon: Users,
      group: tr(lang, 'Heyət və şagirdlər', 'Персонал и учащиеся', 'Staff & students'),
    },
    {
      id: 'appeals',
      label: tr(lang, 'Müraciət və elanlar', 'Обращения и объявления', 'Appeals & broadcasts'),
      icon: CalendarClock,
      group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting'),
      badge: pendingAppointmentsCount,
    },
    {
      id: 'feedbacks',
      label: t('tabAdminFeedbacks'),
      icon: MessageSquarePlus,
      group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting'),
      badge: unreadFeedbackCount,
    },
    {
      id: 'cms',
      label: tr(lang, 'Məzmun idarəetməsi', 'Управление контентом', 'Content management'),
      icon: Newspaper,
      group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting'),
    },
    {
      id: 'chat',
      label: t('tabAdminChat'),
      icon: MessageSquare,
      group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting'),
    },
    {
      id: 'reports',
      label: tr(lang, 'Hesabatlar və loqlar', 'Отчёты и логи', 'Reports & audit logs'),
      icon: FileSpreadsheet,
      group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting'),
    },
  ];

  return (
    <DashboardShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onBackHome={onBackHome}
      onOpenMessagesTab={() => setActiveTab('chat')}
    >
      <Suspense fallback={<PanelLoaderFallback />}>
        {activeTab === 'dashboard' && <AdminAnalyticsDashboard />}
        {activeTab === 'approvals' && <AdminApprovalsCenter />}
        {activeTab === 'calendar' && <AdminAcademicCalendar />}
        {activeTab === 'teachers' && <AdminTeachersWorkload />}
        {activeTab === 'resources' && <AdminResourcesPanel />}
        {activeTab === 'transfers' && <AdminTransfersArchive />}
        {activeTab === 'appeals' && <AdminAppealsAndBroadcast />}
        {activeTab === 'feedbacks' && <AdminFeedbackPanel />}
        {activeTab === 'reports' && <AdminReportsAndAudit />}
        {activeTab === 'users' && <AdminUsersPanel />}
        {activeTab === 'schedule' && <AdminSchedulePanel />}
        {activeTab === 'cms' && <AdminCmsPanel />}
        {activeTab === 'library' && <LibraryManagementPanel mode="admin" />}
        {activeTab === 'chat' && <MessagingCenter />}
      </Suspense>

      {activeTab === 'proctoring' && (
        <div className="font-['Source_Sans_3',sans-serif] space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0F2444]/15 dark:border-white/10 pb-4">
            <div>
              <h1 className="font-['Source_Serif_4',serif] text-2xl font-semibold leading-tight text-[#0F2444] dark:text-white">
                {tr(lang, 'İmtahan nəzarəti', 'Контроль экзаменов', 'Exam Monitoring')}
              </h1>
              <p className="mt-1 text-sm text-[#0F2444]/70 dark:text-slate-300">
                {tr(
                  lang,
                  'Canlı izləmə və tamamlanmış imtahanların video qeydləri.',
                  'Онлайн-мониторинг и архив видеозаписей экзаменов.',
                  'Live monitoring and recorded exam sessions.'
                )}
              </p>
            </div>
            <div className="inline-flex gap-1 rounded-md border border-[#0F2444]/20 dark:border-white/20 bg-white dark:bg-[#0A1A33] p-1">
              <button
                type="button"
                onClick={() => setProctoringView('recordings')}
                className={`px-4 py-2 rounded border-b-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] ${
                  proctoringView === 'recordings'
                    ? 'border-[#B08D3E] bg-[#0F2444] dark:bg-[#1B365F] text-white'
                    : 'border-transparent text-[#0F2444]/70 dark:text-slate-300 hover:bg-[#0F2444]/5 hover:text-[#0F2444] dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                {tr(lang, 'Qeydlər arxivi', 'Архив записей', 'Recordings archive')}
              </button>
              <button
                type="button"
                onClick={() => setProctoringView('live')}
                className={`px-4 py-2 rounded border-b-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] ${
                  proctoringView === 'live'
                    ? 'border-[#B08D3E] bg-[#0F2444] dark:bg-[#1B365F] text-white'
                    : 'border-transparent text-[#0F2444]/70 dark:text-slate-300 hover:bg-[#0F2444]/5 hover:text-[#0F2444] dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                {tr(lang, 'Canlı izləmə', 'Онлайн-мониторинг', 'Live monitor')}
              </button>
            </div>
          </div>

          <Suspense fallback={<PanelLoaderFallback />}>
            {proctoringView === 'recordings' ? (
              <ProctoringRecordingsPanel />
            ) : (
              <ProctoringLiveMonitor />
            )}
          </Suspense>
        </div>
      )}
    </DashboardShell>
  );
};
