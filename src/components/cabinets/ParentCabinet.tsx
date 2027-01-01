import React, { Suspense, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Lock,
  MessageSquare,
  MessageSquarePlus,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { GradeRecord, ParentMessage } from '../../types/school';
import { AppLanguage } from '../../i18n/translations';
import { lazyWithRetry, PanelLoaderFallback } from '../../utils/lazyWithRetry';

const MessagingCenter = lazyWithRetry(() => import('../MessagingCenter').then((m) => ({ default: m.MessagingCenter })));
const ParentSmartDigest = lazyWithRetry(() => import('../ParentSmartDigest').then((m) => ({ default: m.ParentSmartDigest })));
const TranscriptModal = lazyWithRetry(() => import('../TranscriptModal').then((m) => ({ default: m.TranscriptModal })));
const ParentAttendanceDetail = lazyWithRetry(() => import('../parent/ParentAttendanceDetail').then((m) => ({ default: m.ParentAttendanceDetail })));
const ParentHomeworkTracker = lazyWithRetry(() => import('../parent/ParentHomeworkTracker').then((m) => ({ default: m.ParentHomeworkTracker })));
const ParentDisciplineAchievements = lazyWithRetry(() => import('../parent/ParentDisciplineAchievements').then((m) => ({ default: m.ParentDisciplineAchievements })));
const DailyDiaryPanel = lazyWithRetry(() => import('../DailyDiaryPanel').then((m) => ({ default: m.DailyDiaryPanel })));
import {
  calculateKsqAverage,
  calculateSemesterScore,
  DAYS_OF_WEEK,
  getBakuBellStatus,
  getGradeColorClasses,
  scoreToFivePointGrade,
} from '../../utils/grading';
import { DashboardShell, SidebarItem } from '../DashboardShell';
import { useCabinetTab } from '../../utils/routes';
import { localizeDay, localizeStatus, localizeSubject, tr } from '../../i18n/localize';

interface ParentCabinetProps {
  onBackHome: () => void;
}

const ParentGradeRow = React.memo(function ParentGradeRow({
  rec,
  lang,
}: {
  rec: GradeRecord;
  lang: AppLanguage;
}) {
  const ksqAvg = calculateKsqAverage(rec.ksq);
  const sem = calculateSemesterScore(rec.ksq, rec.bsq);
  const final5 = sem !== null ? scoreToFivePointGrade(sem) : null;
  return (
    <tr>
      <td className="py-3.5 px-5 font-semibold">{localizeSubject(rec.subject, lang)}</td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        {ksqAvg !== null ? ksqAvg.toFixed(1) : '—'}
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums">
        {rec.bsq ?? '—'}
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums font-bold">
        {sem !== null ? sem.toFixed(1) : '—'}
      </td>
      <td className="py-3.5 px-4 text-center">
        {final5 !== null ? (
          <span
            className={`w-8 h-8 rounded-md border text-sm font-bold inline-flex items-center justify-center ${getGradeColorClasses(
              final5
            )}`}
          >
            {final5}
          </span>
        ) : (
          '—'
        )}
      </td>
    </tr>
  );
});

export const ParentCabinet: React.FC<ParentCabinetProps> = ({ onBackHome }) => {
  const {
    state,
    currentUser,
    sendParentMessage,
    createDirectorAppointment,
    changeOwnPassword,
    resetUserPassword,
    lang,
    t,
  } = useSchool();
  const [activeTab, setActiveTab] = useCabinetTab('parent');
  const [transcriptOpen, setTranscriptOpen] = useState(false);

  const children = useMemo(() => {
    const ids = new Set(currentUser?.childIds || []);
    return state.users.filter(
      (u) => !u.archived && u.role === 'student' && (ids.has(u.id) || u.parentId === currentUser?.id)
    );
  }, [state.users, currentUser]);

  const [selectedChildId, setSelectedChildId] = useState<string>(
    () => children[0]?.id || ''
  );

  const activeChild =
    children.find((c) => c.id === selectedChildId) || children[0] || null;
  const childClass = state.classes.find((c) => c.id === activeChild?.classId);

  // Message form
  const teachers = state.users.filter((u) => u.role === 'teacher');
  const [recipientId, setRecipientId] = useState(
    () => childClass?.homeroomTeacherId || teachers[0]?.id || ''
  );
  const [msgType, setMsgType] = useState<'İcazə ərizəsi' | 'Müraciət'>('İcazə ərizəsi');
  const [absenceDate, setAbsenceDate] = useState('2026-12-10');
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');

  // Search & Filters
  const [gradeSearch, setGradeSearch] = useState('');
  const [examTypeFilter, setExamTypeFilter] = useState<'ALL' | 'KSQ' | 'BSQ'>('ALL');
  const [msgSearch, setMsgSearch] = useState('');
  const [msgStatusFilter, setMsgStatusFilter] = useState<'ALL' | ParentMessage['status']>('ALL');

  // Director appointment form
  const [dirDate, setDirDate] = useState('2026-12-16');
  const [dirTime, setDirTime] = useState('14:00');
  const [dirTopic, setDirTopic] = useState('');
  const [dirNotes, setDirNotes] = useState('');

  // Password & Security State (Parent own + Student child)
  const [ownCurPwd, setOwnCurPwd] = useState('');
  const [ownNewPwd, setOwnNewPwd] = useState('');
  const [ownConfirmPwd, setOwnConfirmPwd] = useState('');
  const [ownShowPwd, setOwnShowPwd] = useState(false);
  const [ownPwdSaving, setOwnPwdSaving] = useState(false);
  const [ownPwdError, setOwnPwdError] = useState('');
  const [ownPwdSuccess, setOwnPwdSuccess] = useState('');

  const [childTargetId, setChildTargetId] = useState<string>(() => children[0]?.id || '');
  const [childNewPwd, setChildNewPwd] = useState('');
  const [childConfirmPwd, setChildConfirmPwd] = useState('');
  const [childShowPwd, setChildShowPwd] = useState(false);
  const [childPwdSaving, setChildPwdSaving] = useState(false);
  const [childPwdError, setChildPwdError] = useState('');
  const [childPwdSuccess, setChildPwdSuccess] = useState('');

  const pendingChildHomeworkCount = useMemo(() => {
    if (!activeChild) return 0;
    return state.homeworks.filter(
      (h) => h.classId === activeChild.classId && !h.completedByStudentIds.includes(activeChild.id)
    ).length;
  }, [state.homeworks, activeChild]);

  const gTrack = tr(lang, 'Övlad izləmə', 'Мониторинг ребёнка', 'Child tracking');
  const gAch = tr(lang, 'Təlim və nailiyyətlər', 'Учёба и достижения', 'Learning & achievements');
  const gComm = tr(lang, 'Müraciət və ünsiyyət', 'Обращения и связь', 'Requests & chat');
  const gSec = tr(lang, 'Hesab və təhlükəsizlik', 'Аккаунт и безопасность', 'Account & security');

  const navItems: SidebarItem[] = [
    { id: 'summary', label: t('tabParentSummary'), icon: LayoutDashboard, group: gTrack },
    { id: 'digest', label: t('tabParentDigest'), icon: Sparkles, group: gTrack },
    { id: 'diary', label: tr(lang, 'Gündəlik', 'Дневник', 'Daily diary'), icon: BookOpen, group: gTrack },
    { id: 'grades', label: tr(lang, 'KSQ / BSQ', 'МСО / БСО', 'KSQ / BSQ'), icon: GraduationCap, group: gTrack },
    { id: 'attendance', label: tr(lang, 'Davamiyyət tarixçəsi', 'История посещаемости', 'Attendance history'), icon: Clock, group: gTrack },
    { id: 'schedule', label: t('tabSchedule'), icon: Calendar, group: gTrack },
    {
      id: 'homework',
      label: tr(lang, 'Ev tapşırıqları', 'Домашние задания', 'Homework'),
      icon: ClipboardList,
      group: gAch,
      badge: pendingChildHomeworkCount,
    },
    { id: 'discipline', label: tr(lang, 'Tərif və nailiyyətlər', 'Похвалы и достижения', 'Praise & achievements'), icon: Award, group: gAch },
    { id: 'messages', label: tr(lang, 'Müəllimə müraciət', 'Обращение к учителю', 'Message teacher'), icon: MessageSquarePlus, group: gComm },
    { id: 'directorAppeals', label: tr(lang, 'Direktorla görüş', 'Встреча с директором', 'Director meeting'), icon: UserCheck, group: gComm },
    { id: 'chat', label: t('tabParentChat'), icon: MessageSquare, group: gComm },
    { id: 'security', label: tr(lang, 'Şifrə və təhlükəsizlik', 'Пароль и безопасность', 'Password & security'), icon: KeyRound, group: gSec },
  ];

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPwdError('');
    setOwnPwdSuccess('');
    if (!ownCurPwd) {
      setOwnPwdError(tr(lang, 'Cari şifrənizi daxil edin.', 'Введите текущий пароль.', 'Enter your current password.'));
      return;
    }
    if (ownNewPwd.trim().length < 8) {
      setOwnPwdError(tr(lang, 'Yeni şifrə ən azı 8 simvoldan ibarət olmalıdır.', 'Новый пароль должен содержать минимум 8 символов.', 'New password must be at least 8 characters.'));
      return;
    }
    if (ownNewPwd.trim() !== ownConfirmPwd.trim()) {
      setOwnPwdError(tr(lang, 'Yeni şifrələr bir-biri ilə uyğun gəlmir.', 'Новые пароли не совпадают.', 'New passwords do not match.'));
      return;
    }
    setOwnPwdSaving(true);
    const res = await changeOwnPassword(ownCurPwd, ownNewPwd.trim());
    setOwnPwdSaving(false);
    if (!res.ok) {
      setOwnPwdError(res.error || tr(lang, 'Şifrə dəyişdirilmədi.', 'Не удалось изменить пароль.', 'Could not change password.'));
      return;
    }
    setOwnCurPwd('');
    setOwnNewPwd('');
    setOwnConfirmPwd('');
    setOwnPwdSuccess(tr(lang, 'Şifrəniz yeniləndi.', 'Ваш пароль обновлён.', 'Your password has been updated.'));
  };

  const handleChangeChildPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChildPwdError('');
    setChildPwdSuccess('');
    const target = children.find((c) => c.id === childTargetId) || activeChild;
    if (!target) {
      setChildPwdError(tr(lang, 'Övlad (şagird) seçilməyib.', 'Ученик (ребёнок) не выбран.', 'No child (student) selected.'));
      return;
    }
    if (childNewPwd.trim().length < 8) {
      setChildPwdError(tr(lang, 'Şagirdin yeni şifrəsi ən azı 8 simvoldan ibarət olmalıdır.', 'Новый пароль ученика должен содержать минимум 8 символов.', 'Student password must be at least 8 characters.'));
      return;
    }
    if (childNewPwd.trim() !== childConfirmPwd.trim()) {
      setChildPwdError(tr(lang, 'Yeni şifrələr bir-biri ilə uyğun gəlmir.', 'Новые пароли не совпадают.', 'New passwords do not match.'));
      return;
    }
    setChildPwdSaving(true);
    const res = await resetUserPassword(target.id, childNewPwd.trim());
    setChildPwdSaving(false);
    if (!res.ok) {
      setChildPwdError(res.error || tr(lang, 'Şagird şifrəsi yenilənmədi.', 'Не удалось обновить пароль ученика.', 'Could not update student password.'));
      return;
    }
    setChildNewPwd('');
    setChildConfirmPwd('');
    setChildPwdSuccess(
      tr(
        lang,
        `${target.fullName} üçün şifrə yeniləndi.`,
        `Пароль ученика ${target.fullName} обновлён.`,
        `Password updated for ${target.fullName}.`
      )
    );
  };

  const childGrades = useMemo(
    () => state.grades.filter((g) => g.studentId === activeChild?.id),
    [state.grades, activeChild]
  );

  const childAttendance = useMemo(
    () => state.attendance.filter((a) => a.studentId === activeChild?.id),
    [state.attendance, activeChild]
  );

  const childExams = useMemo(
    () => state.exams.filter((e) => e.classId === activeChild?.classId),
    [state.exams, activeChild]
  );

  const bellStatus = getBakuBellStatus(state.bellSchedule, undefined, lang);
  const todayDayName = DAYS_OF_WEEK.includes(bellStatus.dayNameAz as typeof DAYS_OF_WEEK[number])
    ? bellStatus.dayNameAz
    : 'Bazar ertəsi';

  const todayLessons = useMemo(
    () =>
      state.timetables
        .filter((t) => t.classId === activeChild?.classId && t.day === todayDayName)
        .sort((a, b) => a.period - b.period),
    [state.timetables, activeChild, todayDayName]
  );

  const myMessages = useMemo(
    () => state.messages.filter((m) => m.parentId === currentUser?.id),
    [state.messages, currentUser]
  );

  const myDirectorAppointments = useMemo(
    () => state.directorAppointments.filter((a) => a.parentId === currentUser?.id),
    [state.directorAppointments, currentUser]
  );

  const filteredChildGrades = useMemo(() => {
    const q = gradeSearch.trim().toLowerCase();
    return childGrades.filter(
      (g) =>
        !q ||
        g.subject.toLowerCase().includes(q) ||
        localizeSubject(g.subject, lang).toLowerCase().includes(q)
    );
  }, [childGrades, gradeSearch, lang]);

  const filteredChildExams = useMemo(() => {
    const q = gradeSearch.trim().toLowerCase();
    return childExams.filter((ex) => {
      if (examTypeFilter !== 'ALL' && ex.type !== examTypeFilter) return false;
      if (
        q &&
        !ex.subject.toLowerCase().includes(q) &&
        !localizeSubject(ex.subject, lang).toLowerCase().includes(q) &&
        !ex.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [childExams, examTypeFilter, gradeSearch, lang]);

  const filteredMyMessages = useMemo(() => {
    const q = msgSearch.trim().toLowerCase();
    return myMessages.filter((m) => {
      if (msgStatusFilter !== 'ALL' && m.status !== msgStatusFilter) return false;
      if (
        q &&
        !m.subject.toLowerCase().includes(q) &&
        !m.body.toLowerCase().includes(q) &&
        !m.recipientName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [myMessages, msgStatusFilter, msgSearch]);



  const handleSubmitMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild || !msgSubject.trim() || !msgBody.trim()) return;
    const recipient = teachers.find((t) => t.id === recipientId) || teachers[0];
    if (!recipient) return;

    sendParentMessage({
      parentId: currentUser?.id || '',
      parentName: currentUser?.fullName || tr(lang, 'Valideyn', 'Родитель', 'Parent'),
      studentId: activeChild.id,
      studentName: activeChild.fullName,
      classId: activeChild.classId || '',
      recipientTeacherId: recipient.id,
      recipientName: recipient.fullName,
      type: msgType,
      absenceDate: msgType === 'İcazə ərizəsi' ? absenceDate : undefined,
      subject: msgSubject.trim(),
      body: msgBody.trim(),
    });
    setMsgSubject('');
    setMsgBody('');
  };

  const unexcused = childAttendance.filter((a) => a.status === 'absent').length;
  const excused = childAttendance.filter((a) => a.status === 'excused').length;
  const attendancePct =
    childAttendance.length > 0
      ? Math.round(
          (childAttendance.filter((a) => a.status === 'present' || a.status === 'excused').length /
            childAttendance.length) *
            100
        )
      : 100;

  return (
    <DashboardShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onBackHome={onBackHome}
      onOpenMessagesTab={() => setActiveTab('chat')}
    >
      <div className="font-['Source_Sans_3',system-ui,sans-serif]">
      {/* Multi-Child Switcher */}
      {children.length > 0 && (
        <div className="mb-6 rounded-md border border-[#0F2444] dark:border-[#2A4168] border-b-2 border-b-[#B08D3E] dark:border-b-[#B08D3E] bg-[#0F2444] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm text-[#D9C48F]">
              {tr(lang, 'Seçilmiş övlad', 'Выбранный ученик', 'Selected child')}
            </div>
            <div className="font-['Source_Serif_4',Georgia,serif] font-semibold text-xl text-white">
              {activeChild?.fullName} · {childClass?.name}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {children.length > 1 && (
              <div className="inline-flex items-center gap-1 p-1 rounded-md border border-white/20">
                {children.map((ch) => {
                  const cls = state.classes.find((c) => c.id === ch.classId);
                  const selected = ch.id === activeChild?.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSelectedChildId(ch.id)}
                      className={`focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-white text-[#0F2444]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {ch.fullName} ({cls?.name})
                    </button>
                  );
                })}
              </div>
            )}
            {activeChild && (
              <button
                type="button"
                onClick={() => setActiveTab('digest')}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#B08D3E] text-white text-xs font-semibold hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('tabParentDigest')}</span>
              </button>
            )}
            {activeChild && (
              <button
                type="button"
                onClick={() => setTranscriptOpen(true)}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#B08D3E] bg-[#B08D3E] text-[#0F2444] text-xs font-semibold hover:bg-[#C29F50] transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('transcriptBtn')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 1. UNIFIED SUMMARY */}
      {activeTab === 'summary' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-4 gap-4">
            <div className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-5">
              <div className="text-xs text-[#5B6478] dark:text-slate-300">{tr(lang, 'Cari sinif', 'Текущий класс', 'Current class')}</div>
              <div className="font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white text-2xl font-bold mt-1">{childClass?.name}</div>
              <div className="text-xs text-[#5B6478] dark:text-slate-300 mt-1">
                {tr(lang, 'Otaq', 'Кабинет', 'Room')} {childClass?.room}
              </div>
            </div>

            <div className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-5">
              <div className="text-xs text-[#5B6478] dark:text-slate-300">{tr(lang, 'Davamiyyət faizi', 'Посещаемость', 'Attendance rate')}</div>
              <div className="font-['Source_Serif_4',Georgia,serif] tabular-nums text-2xl font-bold text-[#0F2444] dark:text-white mt-1">
                {attendancePct}%
              </div>
              <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                {tr(lang, `${childGrades.length} fənn üzrə`, `по ${childGrades.length} предм.`, `across ${childGrades.length} subjects`)}
              </div>
            </div>

            <div className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-5">
              <div className="text-xs text-[#5B6478] dark:text-slate-300">{tr(lang, 'Aylıq qayıb', 'Пропуски за месяц', 'Monthly absences')}</div>
              <div className="font-['Source_Serif_4',Georgia,serif] tabular-nums text-2xl font-bold mt-1">
                {unexcused + excused}
              </div>
              <div className="text-xs text-[#5B6478] dark:text-slate-300 mt-1">
                {unexcused} {tr(lang, 'üzrsüz', 'неуваж.', 'unexcused')} · {excused} {tr(lang, 'üzrlü', 'уваж.', 'excused')}
              </div>
            </div>

            <div className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-5">
              <div className="text-xs text-[#5B6478] dark:text-slate-300">{tr(lang, 'Qarşıdakı imtahanlar', 'Предстоящие экзамены', 'Upcoming exams')}</div>
              <div className="font-['Source_Serif_4',Georgia,serif] tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {childExams.length}
              </div>
              <div className="text-xs text-[#5B6478] dark:text-slate-300 mt-1 truncate">
                {childExams[0]?.subject ? localizeSubject(childExams[0].subject, lang) : tr(lang, 'Yoxdur', 'Нет', 'None')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
            {/* Today's schedule */}
            <div className="@4xl:col-span-5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#DDE1E8] dark:border-[#2A4168] font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white font-bold">
                {tr(lang, 'Bugünkü dərs cədvəli', 'Расписание на сегодня', "Today's schedule")} ({localizeDay(todayDayName, lang)})
              </div>
              <div className="divide-y divide-[#E6E8EE] dark:divide-[#2A4168]">
                {todayLessons.map((l) => (
                  <div
                    key={l.id}
                    className="px-5 py-3 flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-md bg-[#B08D3E]/10 text-[#7D6228] tabular-nums text-xs font-bold flex items-center justify-center">
                        {l.period}
                      </span>
                      <div>
                        <div className="font-semibold">{localizeSubject(l.subject, lang)}</div>
                        <div className="text-xs text-[#5B6478] dark:text-slate-300">{l.teacherName}</div>
                      </div>
                    </div>
                    <span className="text-xs text-[#5B6478] dark:text-slate-300">{tr(lang, 'Otaq', 'Каб.', 'Room')} {l.room}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Latest Grades & KSQ/BSQ summary */}
            <div className="@4xl:col-span-7 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#DDE1E8] dark:border-[#2A4168] flex items-center justify-between">
                <span className="font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white font-bold">
                  {tr(lang, 'Son qiymətlər və KSQ/BSQ nəticələri', 'Последние оценки и итоги КСО/БСО', 'Latest grades & KSQ/BSQ results')}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('grades')}
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 text-xs font-semibold text-[#7D6228] hover:underline"
                >
                  {tr(lang, 'Hamısına bax', 'Смотреть все', 'View all')}
                </button>
              </div>
              <div className="divide-y divide-[#E6E8EE] dark:divide-[#2A4168]">
                {childGrades.map((rec) => {
                  const sem = calculateSemesterScore(rec.ksq, rec.bsq);
                  const grade5 = sem !== null ? scoreToFivePointGrade(sem) : null;
                  return (
                    <div
                      key={rec.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <div className="font-semibold">{localizeSubject(rec.subject, lang)}</div>
                        <div className="text-xs text-[#5B6478] dark:text-slate-300 tabular-nums mt-0.5">
                          {tr(lang, 'KSQ', 'КСО', 'KSQ')}: {rec.ksq.join(', ') || '—'} · {tr(lang, 'BSQ', 'БСО', 'BSQ')}: {rec.bsq ?? '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {grade5 !== null ? (
                          <span className="tabular-nums text-xs font-bold text-slate-700 dark:text-slate-200">
                            {tr(lang, 'Yarımillik', 'Полугодие', 'Term')}: {grade5} ({sem?.toFixed(1)})
                          </span>
                        ) : (
                          <span className="text-xs text-[#5B6478]">—</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1.5. DAILY DIARY */}
      {activeTab === 'diary' && activeChild && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <DailyDiaryPanel
            mode="parent"
            studentId={activeChild.id}
            classId={activeChild.classId}
          />
        </Suspense>
      )}

      {/* 2. GRADES & EXAMS */}
      {activeTab === 'grades' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white text-2xl font-bold">
                {activeChild?.fullName} — {tr(lang, 'KSQ / BSQ qiymətləri', 'Оценки МСО / БСО', 'KSQ / BSQ grades')}
              </h1>
              <p className="text-xs sm:text-sm text-[#5B6478] dark:text-slate-300 mt-0.5">
                {tr(
                  lang,
                  'Gündəlik qiymətlər və müəllim rəyləri "Gündəlik" bölməsindədir.',
                  'Текущие оценки и комментарии учителя находятся в разделе «Дневник».',
                  'Daily grades and teacher comments are in "Daily diary".'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('diary')}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md border border-[#B08D3E] bg-white dark:bg-transparent text-[#0F2444] dark:text-slate-100 text-xs font-bold hover:bg-[#B08D3E]/10 transition-colors shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Gündəliyə bax', 'Открыть дневник', 'View diary')}</span>
              </button>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={gradeSearch}
                  onChange={(e) => setGradeSearch(e.target.value)}
                  placeholder={tr(lang, 'Fənn və ya imtahan...', 'Предмет или экзамен...', 'Subject or exam...')}
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 pl-8 pr-2.5 py-2 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] text-xs w-44"
                />
              </div>
              <select
                value={examTypeFilter}
                onChange={(e) => setExamTypeFilter(e.target.value as 'ALL' | 'KSQ' | 'BSQ')}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 px-3 py-2 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] text-xs font-semibold"
              >
                <option value="ALL">{tr(lang, 'KSQ + BSQ', 'КСО + БСО', 'KSQ + BSQ')}</option>
                <option value="KSQ">{tr(lang, 'Yalnız KSQ', 'Только КСО', 'KSQ only')}</option>
                <option value="BSQ">{tr(lang, 'Yalnız BSQ', 'Только БСО', 'BSQ only')}</option>
              </select>
              {activeChild && (
                <button
                  type="button"
                  onClick={() => setTranscriptOpen(true)}
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-[#0F2444] dark:border-[#B08D3E] bg-[#0F2444] dark:bg-[#1B3A66] text-white text-xs font-semibold hover:opacity-95 transition-opacity self-start sm:self-auto shrink-0"
                >
                  <Printer className="w-4 h-4" />
                  <span>{t('transcriptBtn')}</span>
                </button>
              )}
            </div>
          </div>
          <div className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[540px]">
              <thead>
                <tr className="border-b border-[#B08D3E] text-sm text-[#0F2444] dark:text-slate-200">
                  <th className="py-3.5 px-5">{tr(lang, 'Fənn', 'Предмет', 'Subject')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'KSQ orta', 'Ср. КСО', 'KSQ avg')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'BSQ', 'БСО', 'BSQ')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'Yarımillik bal', 'Полугодовой балл', 'Term score')}</th>
                  <th className="py-3.5 px-4 text-center">{tr(lang, 'Qiymət', 'Оценка', 'Grade')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E8EE] dark:divide-[#2A4168]">
                {filteredChildGrades.map((rec) => (
                  <ParentGradeRow key={rec.id} rec={rec} lang={lang} />
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-5 space-y-3">
            <div className="flex items-center gap-2 font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white font-bold">
              <FileText className="w-4 h-4 text-[#7D6228]" />
              <span>{tr(lang, 'Qarşıdakı KSQ və BSQ imtahanları', 'Предстоящие экзамены КСО и БСО', 'Upcoming KSQ & BSQ exams')} ({filteredChildExams.length})</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredChildExams.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] p-4 text-sm"
                >
                  <div className="text-xs font-semibold text-[#7D6228] dark:text-[#D9C48F]">
                    {ex.type} · {localizeSubject(ex.subject, lang)}
                  </div>
                  <div className="font-bold mt-0.5">{ex.title}</div>
                  <div className="text-xs text-[#5B6478] dark:text-slate-300 mt-1">
                    {ex.date} · {ex.time} · {tr(lang, 'Otaq', 'Каб.', 'Room')} {ex.room}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2B. ATTENDANCE DETAIL */}
      {activeTab === 'attendance' && activeChild && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <ParentAttendanceDetail
            child={activeChild}
            onRequestExcuse={(date, subject) => {
              setMsgType('İcazə ərizəsi');
              setAbsenceDate(date);
              setMsgSubject(
                tr(
                  lang,
                  `${date} tarixli ${localizeSubject(subject, lang)} dərsi üzrə icazə ərizəsi`,
                  `Заявление об уважительном пропуске (${localizeSubject(subject, lang)}, ${date})`,
                  `Excuse request for ${localizeSubject(subject, lang)} on ${date}`
                )
              );
              setActiveTab('messages');
            }}
          />
        </Suspense>
      )}

      {/* 3. SCHEDULE */}
      {activeTab === 'schedule' && (
        <div className="space-y-6">
          <h1 className="font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white text-2xl font-bold">
            {childClass?.name} — {tr(lang, 'Həftəlik dərs cədvəli', 'Недельное расписание уроков', 'Weekly class schedule')}
          </h1>



          <div className="grid grid-cols-1 @lg:grid-cols-2 @4xl:grid-cols-3 gap-4">
            {DAYS_OF_WEEK.map((day) => {
              const slots = state.timetables
                .filter((t) => t.classId === activeChild?.classId && t.day === day)
                .sort((a, b) => a.period - b.period);
              return (
                <div
                  key={day}
                  className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] overflow-hidden"
                >
                  <div className="px-5 py-3 border-b border-[#DDE1E8] dark:border-[#2A4168] font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white font-bold">
                    {localizeDay(day, lang)}
                  </div>
                  <div className="divide-y divide-[#E6E8EE] dark:divide-[#2A4168]">
                    {slots.map((s) => (
                      <div
                        key={s.id}
                        className="px-5 py-3 flex items-center justify-between text-sm"
                      >
                        <div>
                          <div className="font-semibold">
                            {s.period}. {localizeSubject(s.subject, lang)}
                          </div>
                          <div className="text-xs text-[#5B6478] dark:text-slate-300">{s.teacherName}</div>
                        </div>
                        <span className="text-xs text-[#5B6478] dark:text-slate-300">{tr(lang, 'Otaq', 'Каб.', 'Room')} {s.room}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3B. HOMEWORK TRACKER */}
      {activeTab === 'homework' && activeChild && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <ParentHomeworkTracker child={activeChild} />
        </Suspense>
      )}

      {/* 3C. DISCIPLINE, PRAISE & ACHIEVEMENTS */}
      {activeTab === 'discipline' && activeChild && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <ParentDisciplineAchievements child={activeChild} />
        </Suspense>
      )}

      {/* 4. ELECTRONIC REQUEST / EXCUSE LETTER TO TEACHER */}
      {activeTab === 'messages' && (
        <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleSubmitMessage}
            className="@4xl:col-span-5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-5 space-y-4 h-fit"
          >
            <h2 className="font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white text-lg font-bold">
              {tr(lang, 'Elektron müraciət / icazə ərizəsi', 'Электронное обращение / заявление о пропуске', 'Electronic request / excuse letter')}
            </h2>
            <p className="text-xs text-[#5B6478] dark:text-slate-300">
              {tr(lang, 'Sinif rəhbərinə və ya fənn müəlliminə ərizə və ya qayıb səbəbi göndərin.', 'Отправьте заявление или причину пропуска классному руководителю или предметнику.', 'Send a request or absence reason to the homeroom or subject teacher.')}
            </p>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Müraciət növü', 'Тип обращения', 'Request type')}</label>
              <select
                value={msgType}
                onChange={(e) =>
                  setMsgType(e.target.value as 'İcazə ərizəsi' | 'Müraciət')
                }
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm font-semibold"
              >
                <option value="İcazə ərizəsi">{tr(lang, 'İcazə ərizəsi (üzrlü qayıb)', 'Заявление о пропуске (уважительная причина)', 'Excuse letter (excused absence)')}</option>
                <option value="Müraciət">{tr(lang, 'Ümumi müraciət / sual', 'Общее обращение / вопрос', 'General inquiry / message')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Qəbul edən müəllim', 'Учитель-получатель', 'Recipient teacher')}</label>
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
              >
                {teachers.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.fullName} ({localizeSubject(tc.subject || '', lang)})
                  </option>
                ))}
              </select>
            </div>

            {msgType === 'İcazə ərizəsi' && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Dərsdə olmayacağı tarix', 'Дата отсутствия', 'Absence date')}
                </label>
                <input
                  type="date"
                  value={absenceDate}
                  onChange={(e) => setAbsenceDate(e.target.value)}
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Mövzu', 'Тема', 'Subject')}</label>
              <input
                type="text"
                required
                value={msgSubject}
                onChange={(e) => setMsgSubject(e.target.value)}
                placeholder={tr(lang, 'Məs: Tibbi müayinə ilə bağlı icazə', 'Напр.: Отсутствие по причине медосмотра', 'e.g., Medical appointment absence')}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3.5 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Ətraflı mətn', 'Подробный текст', 'Details')}</label>
              <textarea
                rows={4}
                required
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder={tr(lang, 'Müraciətinizin məzmununu yazın...', 'Введите текст вашего обращения...', 'Write your message details...')}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3.5 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
              />
            </div>

            <button
              type="submit"
              className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-md border border-[#0F2444] dark:border-[#B08D3E] bg-[#0F2444] dark:bg-[#1B3A66] text-white font-semibold text-sm"
            >
              <Send className="w-4 h-4" />
              <span>{tr(lang, 'Müraciəti göndər', 'Отправить обращение', 'Send request')}</span>
            </button>
          </form>

          <div className="@4xl:col-span-7 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white text-lg font-bold">
                {tr(lang, 'Göndərilmiş müraciətlər', 'Отправленные обращения', 'Sent requests')} ({filteredMyMessages.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={msgSearch}
                    onChange={(e) => setMsgSearch(e.target.value)}
                    placeholder={tr(lang, 'Müraciət axtar...', 'Поиск обращений...', 'Search requests...')}
                    className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 pl-8 pr-2.5 py-1.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-xs w-36"
                  />
                </div>
                <select
                  value={msgStatusFilter}
                  onChange={(e) =>
                    setMsgStatusFilter(e.target.value as 'ALL' | ParentMessage['status'])
                  }
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 px-2.5 py-1.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-xs font-semibold"
                >
                  <option value="ALL">{tr(lang, 'Hamısı', 'Все', 'All')}</option>
                  <option value="Gözləmədə">{localizeStatus('Gözləmədə', lang)}</option>
                  <option value="Təsdiqləndi">{localizeStatus('Təsdiqləndi', lang)}</option>
                  <option value="Cavablandı">{localizeStatus('Cavablandı', lang)}</option>
                </select>
              </div>
            </div>

            {filteredMyMessages.length === 0 ? (
              <p className="text-sm text-[#5B6478] dark:text-slate-300">{tr(lang, 'Seçilmiş filtr üzrə müraciət tapılmadı.', 'По выбранному фильтру обращений не найдено.', 'No requests match the selected filter.')}</p>
            ) : (
              <div className="space-y-3">
                {filteredMyMessages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold">
                        {m.studentName} → {m.recipientName}
                      </span>
                      <span className="text-[#5B6478] dark:text-slate-300">
                        {m.createdAt} · {localizeStatus(m.status, lang)}
                      </span>
                    </div>
                    <div className="font-semibold text-sm">{m.subject}</div>
                    <p className="text-sm text-[#5B6478] dark:text-slate-300">{m.body}</p>
                    {m.reply && (
                      <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                        {tr(lang, 'Müəllimin cavabı:', 'Ответ учителя:', 'Teacher reply:')} {m.reply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4B. DEDICATED DIRECTOR APPEALS & APPOINTMENTS TAB */}
      {activeTab === 'directorAppeals' && (
        <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!activeChild || !dirTopic.trim() || !dirNotes.trim()) return;
              createDirectorAppointment({
                studentId: activeChild.id,
                studentName: activeChild.fullName,
                preferredDate: dirDate,
                preferredTime: dirTime,
                topic: dirTopic.trim(),
                notes: dirNotes.trim(),
              });
              setDirTopic('');
              setDirNotes('');
            }}
            className="@4xl:col-span-5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-5 space-y-4 h-fit"
          >
            <h2 className="font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white text-lg font-bold">
              {tr(lang, 'Direktorla görüş təyinatı', 'Запись на встречу с директором', 'Schedule director meeting')}
            </h2>
            <p className="text-xs text-[#5B6478] dark:text-slate-300">
              {tr(lang, 'Rəhbərliyə müraciət göndərin və ya görüş vaxtı seçin.', 'Отправьте обращение руководству или выберите время встречи.', 'Send a request to leadership or schedule a meeting.')}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Arzuolunan tarix', 'Желаемая дата', 'Preferred date')}</label>
                <input
                  type="date"
                  required
                  value={dirDate}
                  onChange={(e) => setDirDate(e.target.value)}
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Saat', 'Время', 'Time')}</label>
                <input
                  type="time"
                  required
                  value={dirTime}
                  onChange={(e) => setDirTime(e.target.value)}
                  className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Müraciət mövzusu', 'Тема обращения', 'Topic')}</label>
              <input
                type="text"
                required
                value={dirTopic}
                onChange={(e) => setDirTopic(e.target.value)}
                placeholder={tr(lang, 'Məs: Olimpiada hazırlıq qrupuna qəbul', 'Напр.: Зачисление в олимпиадную группу', 'e.g., Olympiad prep group admission')}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3.5 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Qısa izah', 'Краткое описание', 'Brief note')}</label>
              <textarea
                rows={4}
                required
                value={dirNotes}
                onChange={(e) => setDirNotes(e.target.value)}
                placeholder={tr(lang, 'Görüşün məqsədi barədə məlumat...', 'Опишите цель встречи...', 'Details about the purpose of the meeting...')}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3.5 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
              />
            </div>

            <button
              type="submit"
              className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-md border border-[#0F2444] dark:border-[#B08D3E] bg-[#0F2444] dark:bg-[#1B3A66] text-white font-semibold text-sm"
            >
              <Send className="w-4 h-4" />
              <span>{tr(lang, 'Direktora göndər', 'Отправить директору', 'Send to director')}</span>
            </button>
          </form>

          <div className="@4xl:col-span-7 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-5 space-y-4">
            <h2 className="font-['Source_Serif_4',Georgia,serif] text-[#0F2444] dark:text-white text-lg font-bold">
              {tr(lang, 'Direktorla görüş tarixçəsi', 'История встреч с директором', 'Director meeting history')} ({myDirectorAppointments.length})
            </h2>
            {myDirectorAppointments.length === 0 ? (
              <p className="text-sm text-[#5B6478] dark:text-slate-300">{tr(lang, 'Hələlik direktora müraciət göndərilməyib.', 'Обращений к директору пока нет.', 'No requests sent to the director yet.')}</p>
            ) : (
              <div className="space-y-3">
                {myDirectorAppointments.map((app) => (
                  <div
                    key={app.id}
                    className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold">
                        {app.studentName} · {app.preferredDate} {app.preferredTime}
                      </span>
                      <span
                        className={`font-semibold ${
                          app.status === 'Təsdiqləndi' || app.status === 'Tamamlandı'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : app.status === 'Ləğv edildi'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {localizeStatus(app.status, lang)}
                      </span>
                    </div>
                    <div className="font-semibold text-sm">{app.topic}</div>
                    <p className="text-sm text-[#5B6478] dark:text-slate-300">{app.notes}</p>
                    {app.directorReply && (
                      <div className="rounded-md bg-[#B08D3E]/10 border border-[#B08D3E]/40 px-3 py-2 text-xs text-[#7D6228] dark:text-[#D9C48F]">
                        {tr(lang, 'Direktorun cavabı:', 'Ответ директора:', 'Director reply:')} {app.directorReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. SMART WEEKLY DIGEST */}
      {activeTab === 'digest' && activeChild && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <ParentSmartDigest
            child={activeChild}
            onOpenChat={() => setActiveTab('chat')}
            onOpenTranscript={() => setTranscriptOpen(true)}
          />
        </Suspense>
      )}

      {/* 6. REAL-TIME CHAT WITH TEACHERS */}
      {activeTab === 'chat' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <MessagingCenter />
        </Suspense>
      )}

      {/* 7. PASSWORD & SECURITY MANAGEMENT (OWN & STUDENT) */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-['Source_Serif_4',Georgia,serif] text-2xl font-bold text-[#0F2444] dark:text-white flex items-center gap-2">
              <KeyRound className="w-6 h-6 text-[#7D6228]" />
              <span>{tr(lang, 'Şifrə və hesab təhlükəsizliyi', 'Пароль и безопасность аккаунта', 'Password & account security')}</span>
            </h1>
            <p className="text-sm text-[#5B6478] dark:text-slate-300">
              {tr(lang, 'Öz şifrənizi və övladınızın giriş şifrəsini yeniləyin.', 'Управляйте своим паролем и паролем ребёнка.', 'Manage your password and your child’s login password.')}
            </p>
          </div>

          <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-5 items-start">
            {/* Card 1: Parent own password */}
            <form
              onSubmit={handleChangeOwnPassword}
              className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-md bg-[#B08D3E]/10 dark:bg-[#B08D3E]/20 text-[#7D6228] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-['Source_Serif_4',Georgia,serif] font-bold text-base text-[#0F2444] dark:text-white">
                    {tr(lang, 'Valideynin öz şifrəsini dəyişməsi', 'Смена личного пароля родителя', 'Change parent password')}
                  </h2>
                  <p className="text-xs text-[#5B6478] dark:text-slate-300 truncate">
                    {currentUser?.fullName} · {currentUser?.email}
                  </p>
                </div>
              </div>

              {ownPwdError && (
                <div className="rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {ownPwdError}
                </div>
              )}
              {ownPwdSuccess && (
                <div className="rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{ownPwdSuccess}</span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Cari şifrə', 'Текущий пароль', 'Current password')}</label>
                  <div className="relative">
                    <input
                      type={ownShowPwd ? 'text' : 'password'}
                      required
                      value={ownCurPwd}
                      onChange={(e) => setOwnCurPwd(e.target.value)}
                      placeholder="••••••••"
                      className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3.5 py-2.5 pr-10 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setOwnShowPwd((p) => !p)}
                      aria-label={tr(lang, 'Şifrəni göstər', 'Показать пароль', 'Show password')}
                      className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#5B6478] dark:text-slate-300"
                    >
                      {ownShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Yeni şifrə (ən azı 8 simvol)', 'Новый пароль (минимум 8 символов)', 'New password (min. 8 characters)')}</label>
                  <div className="relative">
                    <input
                      type={ownShowPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={ownNewPwd}
                      onChange={(e) => setOwnNewPwd(e.target.value)}
                      placeholder="••••••••"
                      className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3.5 py-2.5 pr-10 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Yeni şifrənin təkrarı', 'Повторите новый пароль', 'Confirm new password')}</label>
                  <input
                    type={ownShowPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={ownConfirmPwd}
                    onChange={(e) => setOwnConfirmPwd(e.target.value)}
                    placeholder="••••••••"
                    className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3.5 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={ownPwdSaving}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full py-2.5 rounded-md border border-[#0F2444] dark:border-[#B08D3E] bg-[#0F2444] dark:bg-[#1B3A66] hover:bg-[#1B3A66] dark:hover:bg-[#25497C] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {ownPwdSaving
                    ? tr(lang, 'Yenilənir...', 'Обновление...', 'Updating...')
                    : tr(lang, 'Şəxsi şifrəmi yenilə', 'Обновить мой пароль', 'Update my password')}
                </span>
              </button>
            </form>

            {/* Card 2: Student child password */}
            <form
              onSubmit={handleChangeChildPassword}
              className="rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#12274A] p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-md bg-[#B08D3E]/10 dark:bg-[#B08D3E]/20 text-[#7D6228] dark:text-[#D9C48F] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-['Source_Serif_4',Georgia,serif] font-bold text-base text-[#0F2444] dark:text-white">
                    {tr(lang, 'Övladınızın şifrəsini dəyişin', 'Смена пароля ученика', 'Change student password')}
                  </h2>
                  <p className="text-xs text-[#5B6478] dark:text-slate-300">
                    {tr(lang, 'Övladınızın portala giriş şifrəsini yeniləyin.', 'Задайте новый пароль для входа ребёнка в портал.', 'Set a new portal password for your child.')}
                  </p>
                </div>
              </div>

              {childPwdError && (
                <div className="rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {childPwdError}
                </div>
              )}
              {childPwdSuccess && (
                <div className="rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{childPwdSuccess}</span>
                </div>
              )}

              {/* Child selector if multiple */}
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Övlad (şagird)', 'Ребёнок (ученик)', 'Child (student)')}</label>
                {children.length > 1 ? (
                  <select
                    value={childTargetId}
                    onChange={(e) => setChildTargetId(e.target.value)}
                    className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm font-semibold"
                  >
                    {children.map((c) => {
                      const cCls = state.classes.find((cl) => cl.id === c.classId);
                      return (
                        <option key={c.id} value={c.id}>
                          {c.fullName} ({cCls?.name || tr(lang, 'Sinif təyin edilməyib', 'Класс не назначен', 'No class assigned')}) · {c.email}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <div className="px-3.5 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm text-[#0F2444] dark:text-white">
                        {activeChild?.fullName}
                      </div>
                      <div className="text-xs text-[#5B6478] dark:text-slate-300">
                        {activeChild?.email} · {childClass?.name || tr(lang, 'Sinif təyin edilməyib', 'Класс не назначен', 'No class assigned')}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-[#B08D3E]/10 text-[#7D6228] dark:text-[#D9C48F] text-xs font-semibold">
                      {tr(lang, 'Şagird', 'Ученик', 'Student')}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Şagird üçün yeni şifrə (ən azı 8 simvol)', 'Новый пароль для ученика (минимум 8 символов)', 'New password for student (min. 8 characters)')}</label>
                  <div className="relative">
                    <input
                      type={childShowPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={childNewPwd}
                      onChange={(e) => setChildNewPwd(e.target.value)}
                      placeholder={tr(lang, 'Məs: Sagird2026!', 'Напр.: Uchenik2026!', 'e.g., Student2026!')}
                      className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3.5 py-2.5 pr-10 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setChildShowPwd((p) => !p)}
                      aria-label={tr(lang, 'Şifrəni göstər', 'Показать пароль', 'Show password')}
                      className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#5B6478] dark:text-slate-300"
                    >
                      {childShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Yeni şifrənin təkrarı', 'Повторите новый пароль', 'Confirm new password')}</label>
                  <input
                    type={childShowPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={childConfirmPwd}
                    onChange={(e) => setChildConfirmPwd(e.target.value)}
                    placeholder="••••••••"
                    className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3.5 py-2.5 rounded-md border border-[#DDE1E8] dark:border-[#2A4168] bg-white dark:bg-[#0B1B34] text-sm"
                  />
                </div>
              </div>

              <div className="rounded-md bg-white dark:bg-[#0B1B34] border border-[#DDE1E8] dark:border-[#2A4168] p-3 text-xs text-[#5B6478] dark:text-slate-300 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#7D6228] shrink-0 mt-0.5" />
                <span>
                  {tr(lang, 'Yeni şifrə dərhal qüvvəyə minir. Şagirdlər şifrəni sərbəst dəyişə bilmir.', 'Новый пароль вступает в силу сразу. Ученики не могут менять пароль самостоятельно.', 'The new password takes effect immediately. Students cannot change it on their own.')}
                </span>
              </div>

              <button
                type="submit"
                disabled={childPwdSaving}
                className="focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full py-2.5 rounded-md border border-[#0F2444] dark:border-[#B08D3E] bg-[#0F2444] dark:bg-[#1B3A66] hover:bg-[#1B3A66] dark:hover:bg-[#25497C] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {childPwdSaving
                    ? tr(lang, 'Yenilənir...', 'Обновление...', 'Updating...')
                    : tr(lang, 'Şagird şifrəsini yenilə', 'Обновить пароль ученика', 'Update student password')}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE OFFICIAL TRANSCRIPT MODAL */}
      {transcriptOpen && activeChild && (
        <Suspense fallback={null}>
          <TranscriptModal
            student={activeChild}
            onClose={() => setTranscriptOpen(false)}
          />
        </Suspense>
      )}
      </div>
    </DashboardShell>
  );
};
