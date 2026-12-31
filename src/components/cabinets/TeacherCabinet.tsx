import React, { Suspense, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardCheck,
  ClipboardPlus,
  GraduationCap,
  KeyRound,
  Library,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SchoolUser } from '../../types/school';
import { lazyWithRetry, PanelLoaderFallback } from '../../utils/lazyWithRetry';
import { DashboardShell, SidebarItem } from '../DashboardShell';
import { localizeSubject, tr } from '../../i18n/localize';
import { useCabinetTab } from '../../utils/routes';
import { TeacherJournalPanel } from '../teacher/TeacherJournalPanel';
import { TeacherAttendancePanel } from '../teacher/TeacherAttendancePanel';
import { TeacherTasksPanel } from '../teacher/TeacherTasksPanel';
import { TeacherHomeroomPanel } from '../teacher/TeacherHomeroomPanel';
import { TeacherSecurityPanel } from '../teacher/TeacherSecurityPanel';

const MessagingCenter = lazyWithRetry(() =>
  import('../MessagingCenter').then((m) => ({ default: m.MessagingCenter }))
);
const QuizCenter = lazyWithRetry(() =>
  import('../QuizCenter').then((m) => ({ default: m.QuizCenter }))
);
const TranscriptModal = lazyWithRetry(() =>
  import('../TranscriptModal').then((m) => ({ default: m.TranscriptModal }))
);
const TeacherAnalyticsDashboard = lazyWithRetry(() =>
  import('../teacher/TeacherAnalyticsDashboard').then((m) => ({
    default: m.TeacherAnalyticsDashboard,
  }))
);
const TeacherScheduleAndSubs = lazyWithRetry(() =>
  import('../teacher/TeacherScheduleAndSubs').then((m) => ({
    default: m.TeacherScheduleAndSubs,
  }))
);
const TeacherApprovalsResources = lazyWithRetry(() =>
  import('../teacher/TeacherApprovalsResources').then((m) => ({
    default: m.TeacherApprovalsResources,
  }))
);
const LibraryManagementPanel = lazyWithRetry(() =>
  import('../library/LibraryManagementPanel').then((m) => ({
    default: m.LibraryManagementPanel,
  }))
);
const DailyDiaryPanel = lazyWithRetry(() =>
  import('../DailyDiaryPanel').then((m) => ({ default: m.DailyDiaryPanel }))
);

interface TeacherCabinetProps {
  onBackHome: () => void;
}

const FALLBACK_SUBJECTS = [
  'Riyaziyyat',
  'Fizika',
  'İnformatika',
  'Azərbaycan dili',
  'Kimya',
  'Biologiya',
  'İngilis dili',
  'Tarix',
];

export const TeacherCabinet: React.FC<TeacherCabinetProps> = ({ onBackHome }) => {
  const { state, currentUser, lang, t } = useSchool();
  const [activeTab, setActiveTab] = useCabinetTab('teacher');

  const teachingClasses = useMemo(() => {
    if (currentUser?.teachingClassIds?.length) {
      return state.classes.filter((c) => currentUser.teachingClassIds?.includes(c.id));
    }
    return state.classes;
  }, [state.classes, currentUser]);

  const [selectedClassId, setSelectedClassId] = useState(
    () => teachingClasses[0]?.id || state.classes[0]?.id || ''
  );
  const teacherLockedSubject =
    currentUser?.role === 'teacher' ? (currentUser.subject || '').trim() : '';
  const [selectedSubjectState, setSelectedSubject] = useState(
    () => teacherLockedSubject || currentUser?.subject || 'Riyaziyyat'
  );
  const selectedSubject = teacherLockedSubject || selectedSubjectState;

  const [managedClassId, setManagedClassId] = useState<string>(
    () => currentUser?.homeroomClassId || teachingClasses[0]?.id || state.classes[0]?.id || ''
  );
  const [transcriptStudent, setTranscriptStudent] = useState<SchoolUser | null>(null);

  const homeroomClassId =
    managedClassId || currentUser?.homeroomClassId || selectedClassId || teachingClasses[0]?.id || '';

  const pendingHomeroomMessagesCount = useMemo(
    () =>
      state.messages.filter(
        (m) =>
          (m.classId === homeroomClassId || m.recipientTeacherId === currentUser?.id) &&
          m.status === 'Gözləmədə'
      ).length,
    [state.messages, homeroomClassId, currentUser]
  );

  const manageableClasses = useMemo(() => {
    const map = new Map<string, (typeof state.classes)[number]>();
    if (currentUser?.homeroomClassId) {
      const hr = state.classes.find((c) => c.id === currentUser.homeroomClassId);
      if (hr) map.set(hr.id, hr);
    }
    teachingClasses.forEach((c) => map.set(c.id, c));
    if (map.size === 0) state.classes.forEach((c) => map.set(c.id, c));
    return Array.from(map.values());
  }, [state.classes, teachingClasses, currentUser?.homeroomClassId]);

  const classStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && !u.archived && u.classId === selectedClassId),
    [state.users, selectedClassId]
  );

  const subjectOptions = teacherLockedSubject ? [teacherLockedSubject] : FALLBACK_SUBJECTS;

  const navItems: SidebarItem[] = [
    {
      id: 'dashboard',
      label: tr(lang, 'Müəllim icmalı', 'Обзор учителя', 'Teacher overview'),
      icon: BarChart3,
      group: tr(lang, 'Analitika və nəzarət', 'Аналитика и контроль', 'Analytics & oversight'),
    },
    {
      id: 'diary',
      label: tr(lang, 'Gündəlik', 'Дневник', 'Daily diary'),
      icon: BookOpen,
      group: tr(lang, 'Dərs və qiymətləndirmə', 'Уроки и оценивание', 'Teaching & grading'),
    },
    {
      id: 'journal',
      label: tr(lang, 'KSQ / BSQ', 'МСО / БСО', 'KSQ / BSQ'),
      icon: GraduationCap,
      group: tr(lang, 'Dərs və qiymətləndirmə', 'Уроки и оценивание', 'Teaching & grading'),
    },
    {
      id: 'attendance',
      label: t('tabTeacherAtt'),
      icon: CheckSquare,
      group: tr(lang, 'Dərs və qiymətləndirmə', 'Уроки и оценивание', 'Teaching & grading'),
    },
    {
      id: 'mySchedule',
      label: tr(lang, 'Şəxsi cədvəlim', 'Моё расписание', 'My timetable'),
      icon: Calendar,
      group: tr(lang, 'Dərs və qiymətləndirmə', 'Уроки и оценивание', 'Teaching & grading'),
    },
    {
      id: 'tasks',
      label: t('tabTeacherTasks'),
      icon: ClipboardPlus,
      group: tr(lang, 'Tapşırıq və təsdiqlər', 'Задания и заявки', 'Tasks & approvals'),
    },
    {
      id: 'quiz',
      label: t('tabQuiz'),
      icon: ClipboardCheck,
      group: tr(lang, 'Tapşırıq və təsdiqlər', 'Задания и заявки', 'Tasks & approvals'),
    },
    {
      id: 'library',
      label: tr(lang, 'Elektron kitabxana', 'Электронная библиотека', 'Digital library'),
      icon: Library,
      group: tr(lang, 'Tapşırıq və təsdiqlər', 'Задания и заявки', 'Tasks & approvals'),
    },
    {
      id: 'approvalsResources',
      label: tr(lang, 'Təsdiq sorğuları', 'Запросы на одобрение', 'Approval requests'),
      icon: ShieldCheck,
      group: tr(lang, 'Tapşırıq və təsdiqlər', 'Задания и заявки', 'Tasks & approvals'),
    },
    {
      id: 'homeroom',
      label: tr(lang, 'Sinifim', 'Мой класс', 'My class'),
      icon: Users,
      group: tr(lang, 'Sinif və əlaqə', 'Класс и связь', 'Homeroom & contact'),
      badge: pendingHomeroomMessagesCount,
    },
    {
      id: 'chat',
      label: t('tabTeacherChat'),
      icon: MessageSquare,
      group: tr(lang, 'Sinif və əlaqə', 'Класс и связь', 'Homeroom & contact'),
    },
    {
      id: 'security',
      label: tr(lang, 'Şifrə və təhlükəsizlik', 'Пароль и безопасность', 'Password & security'),
      icon: KeyRound,
      group: tr(lang, 'Hesab və təhlükəsizlik', 'Аккаунт и безопасность', 'Account & security'),
    },
  ];

  const showClassSubjectBar = ![
    'dashboard',
    'diary',
    'mySchedule',
    'approvalsResources',
    'homeroom',
    'quiz',
    'chat',
    'risk',
    'security',
  ].includes(activeTab);

  return (
    <DashboardShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onBackHome={onBackHome}
      onOpenMessagesTab={() => setActiveTab('chat')}
    >
      {showClassSubjectBar && (
        <div className="mb-6 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                {tr(lang, 'Sinif', 'Класс', 'Class')}
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
              >
                {teachingClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (
                    {c.section === 'Az'
                      ? tr(lang, 'Azərbaycan', 'Азерб.', 'Azerbaijani')
                      : tr(lang, 'Rus', 'Русский', 'Russian')}
                    )
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                {tr(lang, 'Fənn', 'Предмет', 'Subject')}
              </label>
              {teacherLockedSubject ? (
                <div className="px-3.5 py-2 rounded-lg border border-[#DCE1FF] dark:border-indigo-800/50 bg-[#ECEEFF] dark:bg-[#222A42] text-sm font-bold text-[#4656E8] dark:text-indigo-200">
                  {localizeSubject(teacherLockedSubject, lang)}
                </div>
              ) : (
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                >
                  {subjectOptions.map((sub) => (
                    <option key={sub} value={sub}>
                      {localizeSubject(sub, lang)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="text-xs text-[#7A8296] dark:text-slate-400 tabular-nums">
            {tr(lang, 'Sinifdəki şagird sayı:', 'Учеников в классе:', 'Students in class:')}{' '}
            <strong className="text-[#1F2430] dark:text-white">{classStudents.length}</strong>
          </div>
        </div>
      )}

      {activeTab === 'dashboard' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <TeacherAnalyticsDashboard
            onSelectClassAndTab={(cid, tab) => {
              setSelectedClassId(cid);
              setActiveTab(tab);
            }}
          />
        </Suspense>
      )}

      {activeTab === 'diary' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <DailyDiaryPanel
            mode="teacher"
            classId={selectedClassId}
            initialSubject={selectedSubject}
            onClassChange={setSelectedClassId}
          />
        </Suspense>
      )}

      {activeTab === 'journal' && (
        <TeacherJournalPanel
          selectedClassId={selectedClassId}
          selectedSubject={selectedSubject}
          classStudents={classStudents}
          onOpenDiary={() => setActiveTab('diary')}
        />
      )}

      {activeTab === 'attendance' && (
        <TeacherAttendancePanel
          selectedClassId={selectedClassId}
          selectedSubject={selectedSubject}
          classStudents={classStudents}
        />
      )}

      {activeTab === 'tasks' && (
        <TeacherTasksPanel
          selectedClassId={selectedClassId}
          selectedSubject={selectedSubject}
        />
      )}

      {activeTab === 'mySchedule' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <TeacherScheduleAndSubs />
        </Suspense>
      )}

      {activeTab === 'approvalsResources' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <TeacherApprovalsResources />
        </Suspense>
      )}

      {activeTab === 'homeroom' && (
        <TeacherHomeroomPanel
          manageableClasses={manageableClasses}
          homeroomClassId={homeroomClassId}
          onChangeManagedClass={setManagedClassId}
          onQuickJump={(tab, cid) => {
            if (cid) setSelectedClassId(cid);
            setActiveTab(tab);
          }}
          onOpenTranscript={setTranscriptStudent}
        />
      )}

      <Suspense fallback={<PanelLoaderFallback />}>
        {activeTab === 'quiz' && <QuizCenter mode="teacher" />}
        {activeTab === 'library' && <LibraryManagementPanel mode="teacher" />}
        {activeTab === 'chat' && <MessagingCenter />}
      </Suspense>

      {activeTab === 'security' && <TeacherSecurityPanel teachingClasses={teachingClasses} />}

      {transcriptStudent && (
        <Suspense fallback={null}>
          <TranscriptModal
            student={transcriptStudent}
            onClose={() => setTranscriptStudent(null)}
          />
        </Suspense>
      )}
    </DashboardShell>
  );
};
