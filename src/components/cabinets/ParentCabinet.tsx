import React, { useMemo, useState } from 'react';
import {
  Award,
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
import { MessagingCenter } from '../MessagingCenter';
import { ParentSmartDigest } from '../ParentSmartDigest';
import { TranscriptModal } from '../TranscriptModal';
import { ParentAttendanceDetail } from '../parent/ParentAttendanceDetail';
import { ParentHomeworkTracker } from '../parent/ParentHomeworkTracker';
import { ParentDisciplineAchievements } from '../parent/ParentDisciplineAchievements';
import { ParentMessage } from '../../types/school';
import {
  calculateKsqAverage,
  calculateSemesterScore,
  calculateStudentGPA,
  DAYS_OF_WEEK,
  getBakuBellStatus,
  getGradeColorClasses,
  scoreToFivePointGrade,
} from '../../utils/grading';
import { DashboardShell, SidebarItem } from '../DashboardShell';
import { useCabinetTab } from '../../utils/routes';

interface ParentCabinetProps {
  onBackHome: () => void;
}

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

  const navItems: SidebarItem[] = [
    { id: 'summary', label: t('tabParentSummary'), icon: LayoutDashboard, group: 'Övlad izləmə' },
    { id: 'digest', label: t('tabParentDigest'), icon: Sparkles, group: 'Övlad izləmə' },
    { id: 'grades', label: t('tabParentGrades'), icon: GraduationCap, group: 'Övlad izləmə' },
    { id: 'attendance', label: 'Davamiyyət tarixçəsi', icon: Clock, group: 'Övlad izləmə' },
    { id: 'schedule', label: t('tabSchedule'), icon: Calendar, group: 'Övlad izləmə' },
    {
      id: 'homework',
      label: 'Ev tapşırıqları',
      icon: ClipboardList,
      group: 'Təlim və nailiyyətlər',
      badge: pendingChildHomeworkCount,
    },
    { id: 'discipline', label: 'Tərif və nailiyyətlər', icon: Award, group: 'Təlim və nailiyyətlər' },
    { id: 'messages', label: 'Müəllimə müraciət', icon: MessageSquarePlus, group: 'Müraciət və ünsiyyət' },
    { id: 'directorAppeals', label: 'Direktorla görüş', icon: UserCheck, group: 'Müraciət və ünsiyyət' },
    { id: 'chat', label: t('tabParentChat'), icon: MessageSquare, group: 'Müraciət və ünsiyyət' },
    { id: 'security', label: 'Şifrə və təhlükəsizlik', icon: KeyRound, group: 'Hesab və təhlükəsizlik' },
  ];

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPwdError('');
    setOwnPwdSuccess('');
    if (!ownCurPwd) {
      setOwnPwdError('Cari şifrənizi daxil edin.');
      return;
    }
    if (ownNewPwd.trim().length < 8) {
      setOwnPwdError('Yeni şifrə ən azı 8 simvoldan ibarət olmalıdır.');
      return;
    }
    if (ownNewPwd.trim() !== ownConfirmPwd.trim()) {
      setOwnPwdError('Yeni şifrələr bir-biri ilə uyğun gəlmir.');
      return;
    }
    setOwnPwdSaving(true);
    const res = await changeOwnPassword(ownCurPwd, ownNewPwd.trim());
    setOwnPwdSaving(false);
    if (!res.ok) {
      setOwnPwdError(res.error || 'Şifrə dəyişdirilmədi.');
      return;
    }
    setOwnCurPwd('');
    setOwnNewPwd('');
    setOwnConfirmPwd('');
    setOwnPwdSuccess('Şəxsi şifrəniz uğurla yeniləndi.');
  };

  const handleChangeChildPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChildPwdError('');
    setChildPwdSuccess('');
    const target = children.find((c) => c.id === childTargetId) || activeChild;
    if (!target) {
      setChildPwdError('Övlad (şagird) seçilməyib.');
      return;
    }
    if (childNewPwd.trim().length < 8) {
      setChildPwdError('Şagirdin yeni şifrəsi ən azı 8 simvoldan ibarət olmalıdır.');
      return;
    }
    if (childNewPwd.trim() !== childConfirmPwd.trim()) {
      setChildPwdError('Yeni şifrələr bir-biri ilə uyğun gəlmir.');
      return;
    }
    setChildPwdSaving(true);
    const res = await resetUserPassword(target.id, childNewPwd.trim());
    setChildPwdSaving(false);
    if (!res.ok) {
      setChildPwdError(res.error || 'Şagird şifrəsi yenilənmədi.');
      return;
    }
    setChildNewPwd('');
    setChildConfirmPwd('');
    setChildPwdSuccess(`${target.fullName} adlı şagirdin giriş şifrəsi uğurla yeniləndi.`);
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
    return childGrades.filter((g) => !q || g.subject.toLowerCase().includes(q));
  }, [childGrades, gradeSearch]);

  const filteredChildExams = useMemo(() => {
    const q = gradeSearch.trim().toLowerCase();
    return childExams.filter((ex) => {
      if (examTypeFilter !== 'ALL' && ex.type !== examTypeFilter) return false;
      if (q && !ex.subject.toLowerCase().includes(q) && !ex.title.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [childExams, examTypeFilter, gradeSearch]);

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

  const childSubstitutions = useMemo(
    () => state.substitutions.filter((s) => s.classId === activeChild?.classId),
    [state.substitutions, activeChild]
  );

  const handleSubmitMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChild || !msgSubject.trim() || !msgBody.trim()) return;
    const recipient = teachers.find((t) => t.id === recipientId) || teachers[0];
    if (!recipient) return;

    sendParentMessage({
      parentId: currentUser?.id || '',
      parentName: currentUser?.fullName || 'Valideyn',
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

  const gpa = calculateStudentGPA(childGrades);
  const unexcused = childAttendance.filter((a) => a.status === 'absent').length;
  const excused = childAttendance.filter((a) => a.status === 'excused').length;

  return (
    <DashboardShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onBackHome={onBackHome}
      onOpenMessagesTab={() => setActiveTab('chat')}
    >
      {/* Multi-Child Switcher */}
      {children.length > 0 && (
        <div className="mb-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Seçilmiş övlad
            </div>
            <div className="font-display font-bold text-base text-[#0F172A] dark:text-white">
              {activeChild?.fullName} · {childClass?.name}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {children.length > 1 && (
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {children.map((ch) => {
                  const cls = state.classes.find((c) => c.id === ch.classId);
                  const selected = ch.id === activeChild?.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSelectedChildId(ch.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/30 text-[#1E3A8A] dark:text-blue-300 text-xs font-semibold hover:bg-blue-100/70 dark:hover:bg-blue-950/50 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('tabParentDigest')}</span>
              </button>
            )}
            {activeChild && (
              <button
                type="button"
                onClick={() => setTranscriptOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500">Cari sinif</div>
              <div className="font-display text-2xl font-bold mt-1">{childClass?.name}</div>
              <div className="text-xs text-slate-500 mt-1">
                Otaq {childClass?.room}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500">Orta bal (GPA)</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-[#1E3A8A] dark:text-blue-400 mt-1">
                {gpa.toFixed(2)}
              </div>
              <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                {childGrades.length} fənn üzrə
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500">Aylıq qayıb</div>
              <div className="font-mono tabular-nums text-2xl font-bold mt-1">
                {unexcused + excused}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {unexcused} üzrsüz · {excused} üzrlü
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500">Qarşıdakı imtahanlar</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {childExams.length}
              </div>
              <div className="text-xs text-slate-500 mt-1 truncate">
                {childExams[0]?.subject || 'Yoxdur'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Today's schedule */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 font-display font-bold">
                Bugünkü dərs cədvəli ({todayDayName})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {todayLessons.map((l) => (
                  <div
                    key={l.id}
                    className="px-5 py-3 flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-blue-500/10 text-[#2563EB] font-mono tabular-nums text-xs font-bold flex items-center justify-center">
                        {l.period}
                      </span>
                      <div>
                        <div className="font-semibold">{l.subject}</div>
                        <div className="text-xs text-slate-500">{l.teacherName}</div>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-500">Otaq {l.room}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Latest Grades & KSQ/BSQ summary */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="font-display font-bold">
                  Son qiymətlər və KSQ/BSQ nəticələri
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('grades')}
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Hamısına bax
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {childGrades.map((rec) => {
                  const sem = calculateSemesterScore(rec.ksq, rec.bsq);
                  const grade5 = sem !== null ? scoreToFivePointGrade(sem) : null;
                  return (
                    <div
                      key={rec.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <div className="font-semibold">{rec.subject}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          KSQ: {rec.ksq.join(', ') || '—'} · BSQ: {rec.bsq ?? '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {rec.dailyGrades.slice(-3).map((d) => (
                          <span
                            key={d.id}
                            className={`w-7 h-7 rounded-lg border font-mono text-xs font-bold inline-flex items-center justify-center ${getGradeColorClasses(
                              d.value
                            )}`}
                          >
                            {d.value}
                          </span>
                        ))}
                        {grade5 !== null && (
                          <span className="ml-2 font-mono tabular-nums text-xs font-bold text-slate-700 dark:text-slate-200">
                            Yarımillik: {grade5} ({sem?.toFixed(1)})
                          </span>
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

      {/* 2. GRADES & EXAMS */}
      {activeTab === 'grades' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="font-display text-2xl font-bold">
              {activeChild?.fullName} — Qiymət cədvəli və imtahanlar
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={gradeSearch}
                  onChange={(e) => setGradeSearch(e.target.value)}
                  placeholder="Fənn və ya imtahan..."
                  className="pl-8 pr-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44"
                />
              </div>
              <select
                value={examTypeFilter}
                onChange={(e) => setExamTypeFilter(e.target.value as 'ALL' | 'KSQ' | 'BSQ')}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="ALL">KSQ + BSQ</option>
                <option value="KSQ">Yalnız KSQ</option>
                <option value="BSQ">Yalnız BSQ</option>
              </select>
              {activeChild && (
                <button
                  type="button"
                  onClick={() => setTranscriptOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95 transition-opacity self-start sm:self-auto shrink-0"
                >
                  <Printer className="w-4 h-4" />
                  <span>{t('transcriptBtn')}</span>
                </button>
              )}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3.5 px-5">Fənn</th>
                  <th className="py-3.5 px-4">Gündəlik qiymətlər</th>
                  <th className="py-3.5 px-4 text-right">KSQ orta</th>
                  <th className="py-3.5 px-4 text-right">BSQ</th>
                  <th className="py-3.5 px-4 text-right">Yarımillik bal</th>
                  <th className="py-3.5 px-4 text-center">Qiymət</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredChildGrades.map((rec) => {
                  const ksqAvg = calculateKsqAverage(rec.ksq);
                  const sem = calculateSemesterScore(rec.ksq, rec.bsq);
                  const final5 = sem !== null ? scoreToFivePointGrade(sem) : null;
                  return (
                    <tr key={rec.id}>
                      <td className="py-3.5 px-5 font-semibold">{rec.subject}</td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {rec.dailyGrades.map((d) => (
                            <span
                              key={d.id}
                              className={`w-7 h-7 rounded-md border font-mono text-xs font-bold inline-flex items-center justify-center ${getGradeColorClasses(
                                d.value
                              )}`}
                            >
                              {d.value}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                        {ksqAvg !== null ? ksqAvg.toFixed(1) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                        {rec.bsq ?? '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold">
                        {sem !== null ? sem.toFixed(1) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {final5 !== null ? (
                          <span
                            className={`w-8 h-8 rounded-lg border font-mono text-sm font-bold inline-flex items-center justify-center ${getGradeColorClasses(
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
                })}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 font-display font-bold">
              <FileText className="w-4 h-4 text-[#2563EB]" />
              <span>Qarşıdakı KSQ və BSQ imtahanları ({filteredChildExams.length})</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredChildExams.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-sm"
                >
                  <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                    {ex.type} · {ex.subject}
                  </div>
                  <div className="font-bold mt-0.5">{ex.title}</div>
                  <div className="text-xs text-slate-500 font-mono mt-1">
                    {ex.date} · {ex.time} · Otaq {ex.room}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2B. ATTENDANCE DETAIL */}
      {activeTab === 'attendance' && activeChild && (
        <ParentAttendanceDetail
          child={activeChild}
          onRequestExcuse={(date, subject) => {
            setMsgType('İcazə ərizəsi');
            setAbsenceDate(date);
            setMsgSubject(`${date} tarixli ${subject} dərsi üzrə icazə ərizəsi`);
            setActiveTab('messages');
          }}
        />
      )}

      {/* 3. SCHEDULE */}
      {activeTab === 'schedule' && (
        <div className="space-y-6">
          <h1 className="font-display text-2xl font-bold">
            {childClass?.name} — Həftəlik dərs cədvəli
          </h1>

          {childSubstitutions.length > 0 && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-2">
              <div className="font-display font-bold text-sm text-amber-900 dark:text-amber-200">
                Övladınızın sinfində müəllim əvəzetmələri
              </div>
              <div className="divide-y divide-amber-200/70 dark:divide-amber-800/60 text-xs">
                {childSubstitutions.map((sub) => (
                  <div key={sub.id} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong className="font-mono">{sub.date}</strong> · {sub.period}-ci dərs ({sub.subject})
                    </span>
                    <span>
                      {sub.absentTeacherName} →{' '}
                      <strong className="text-emerald-700 dark:text-emerald-300">
                        {sub.substituteTeacherName}
                      </strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {DAYS_OF_WEEK.map((day) => {
              const slots = state.timetables
                .filter((t) => t.classId === activeChild?.classId && t.day === day)
                .sort((a, b) => a.period - b.period);
              return (
                <div
                  key={day}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 font-display font-bold">
                    {day}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {slots.map((s) => (
                      <div
                        key={s.id}
                        className="px-5 py-3 flex items-center justify-between text-sm"
                      >
                        <div>
                          <div className="font-semibold">
                            {s.period}. {s.subject}
                          </div>
                          <div className="text-xs text-slate-500">{s.teacherName}</div>
                        </div>
                        <span className="font-mono text-xs text-slate-500">Otaq {s.room}</span>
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
        <ParentHomeworkTracker child={activeChild} />
      )}

      {/* 3C. DISCIPLINE, PRAISE & ACHIEVEMENTS */}
      {activeTab === 'discipline' && activeChild && (
        <ParentDisciplineAchievements child={activeChild} />
      )}

      {/* 4. ELECTRONIC REQUEST / EXCUSE LETTER TO TEACHER */}
      {activeTab === 'messages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmitMessage}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold">
              Elektron müraciət / icazə ərizəsi
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sinif rəhbərinə və ya fənn müəlliminə birbaşa rəsmi ərizə və ya üzrlü qayıb səbəbi göndərin.
            </p>

            <div>
              <label className="block text-xs font-semibold mb-1">Müraciət növü</label>
              <select
                value={msgType}
                onChange={(e) =>
                  setMsgType(e.target.value as 'İcazə ərizəsi' | 'Müraciət')
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="İcazə ərizəsi">İcazə ərizəsi (üzrlü qayıb)</option>
                <option value="Müraciət">Ümumi müraciət / sual</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Qəbul edən müəllim</label>
              <select
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.subject})
                  </option>
                ))}
              </select>
            </div>

            {msgType === 'İcazə ərizəsi' && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Dərsdə olmayacağı tarix
                </label>
                <input
                  type="date"
                  value={absenceDate}
                  onChange={(e) => setAbsenceDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">Mövzu</label>
              <input
                type="text"
                required
                value={msgSubject}
                onChange={(e) => setMsgSubject(e.target.value)}
                placeholder="Məs: Tibbi müayinə ilə bağlı icazə"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Ətraflı mətn</label>
              <textarea
                rows={4}
                required
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder="Müraciətinizin məzmununu yazın..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white font-semibold text-sm"
            >
              <Send className="w-4 h-4" />
              <span>Müraciəti göndər</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                Göndərilmiş müraciətlər ({filteredMyMessages.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={msgSearch}
                    onChange={(e) => setMsgSearch(e.target.value)}
                    placeholder="Müraciət axtar..."
                    className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs w-36"
                  />
                </div>
                <select
                  value={msgStatusFilter}
                  onChange={(e) =>
                    setMsgStatusFilter(e.target.value as 'ALL' | ParentMessage['status'])
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
                >
                  <option value="ALL">Hamısı</option>
                  <option value="Gözləmədə">Gözləmədə</option>
                  <option value="Təsdiqləndi">Təsdiqləndi</option>
                  <option value="Cavablandı">Cavablandı</option>
                </select>
              </div>
            </div>

            {filteredMyMessages.length === 0 ? (
              <p className="text-sm text-slate-500">Seçilmiş filtr üzrə müraciət tapılmadı.</p>
            ) : (
              <div className="space-y-3">
                {filteredMyMessages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold">
                        {m.studentName} → {m.recipientName}
                      </span>
                      <span className="font-mono text-slate-500">
                        {m.createdAt} · {m.status}
                      </span>
                    </div>
                    <div className="font-semibold text-sm">{m.subject}</div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{m.body}</p>
                    {m.reply && (
                      <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                        Müəllimin cavabı: {m.reply}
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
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
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h2 className="font-display text-lg font-bold">
              Direktorla görüş təyinatı
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Məktəb rəhbərliyinə rəsmi müraciət göndərin və ya qəbul günü üçün görüş təyin edin.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Arzuolunan tarix</label>
                <input
                  type="date"
                  required
                  value={dirDate}
                  onChange={(e) => setDirDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Saat</label>
                <input
                  type="time"
                  required
                  value={dirTime}
                  onChange={(e) => setDirTime(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Müraciət mövzusu</label>
              <input
                type="text"
                required
                value={dirTopic}
                onChange={(e) => setDirTopic(e.target.value)}
                placeholder="Məs: Olimpiada hazırlıq qrupuna qəbul"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Qısa izah</label>
              <textarea
                rows={4}
                required
                value={dirNotes}
                onChange={(e) => setDirNotes(e.target.value)}
                placeholder="Görüşün məqsədi barədə məlumat..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white font-semibold text-sm"
            >
              <Send className="w-4 h-4" />
              <span>Direktora göndər</span>
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Direktorla görüş tarixçəsi ({myDirectorAppointments.length})
            </h2>
            {myDirectorAppointments.length === 0 ? (
              <p className="text-sm text-slate-500">Hələlik direktora müraciət göndərilməyib.</p>
            ) : (
              <div className="space-y-3">
                {myDirectorAppointments.map((app) => (
                  <div
                    key={app.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 space-y-2"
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
                        {app.status}
                      </span>
                    </div>
                    <div className="font-semibold text-sm">{app.topic}</div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{app.notes}</p>
                    {app.directorReply && (
                      <div className="rounded-lg bg-blue-500/10 border border-blue-500/20 px-3 py-2 text-xs text-[#1E3A8A] dark:text-blue-300">
                        Direktorun cavabı: {app.directorReply}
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
        <ParentSmartDigest
          child={activeChild}
          onOpenChat={() => setActiveTab('chat')}
          onOpenTranscript={() => setTranscriptOpen(true)}
        />
      )}

      {/* 6. REAL-TIME CHAT WITH TEACHERS */}
      {activeTab === 'chat' && <MessagingCenter />}

      {/* 7. PASSWORD & SECURITY MANAGEMENT (OWN & STUDENT) */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <KeyRound className="w-6 h-6 text-[#2563EB]" />
              <span>Şifrə və hesab təhlükəsizliyi</span>
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Şəxsi valideyn hesabınızın və övladınızın (şagirdin) elektron portala giriş şifrələrini idarə edin
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Card 1: Valideynin öz şifrəsi */}
            <form
              onSubmit={handleChangeOwnPassword}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                    Valideynin öz şifrəsini dəyişməsi
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                    {currentUser?.fullName} · {currentUser?.email}
                  </p>
                </div>
              </div>

              {ownPwdError && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {ownPwdError}
                </div>
              )}
              {ownPwdSuccess && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{ownPwdSuccess}</span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Cari şifrə</label>
                  <div className="relative">
                    <input
                      type={ownShowPwd ? 'text' : 'password'}
                      required
                      value={ownCurPwd}
                      onChange={(e) => setOwnCurPwd(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setOwnShowPwd((p) => !p)}
                      aria-label="Şifrəni göstər"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {ownShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Yeni şifrə (ən azı 8 simvol)</label>
                  <div className="relative">
                    <input
                      type={ownShowPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={ownNewPwd}
                      onChange={(e) => setOwnNewPwd(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Yeni şifrənin təkrarı</label>
                  <input
                    type={ownShowPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={ownConfirmPwd}
                    onChange={(e) => setOwnConfirmPwd(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={ownPwdSaving}
                className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] hover:bg-[#172E6E] dark:hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{ownPwdSaving ? 'Yenilənir...' : 'Şəxsi şifrəmi yenilə'}</span>
              </button>
            </form>

            {/* Card 2: Övladın (şagirdin) şifrəsi */}
            <form
              onSubmit={handleChangeChildPassword}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                    Şagirdin (övladınızın) şifrəsini dəyişməsi
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Övladınızın elektron portala daxil olacağı yeni şifrəni təyin edin
                  </p>
                </div>
              </div>

              {childPwdError && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {childPwdError}
                </div>
              )}
              {childPwdSuccess && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{childPwdSuccess}</span>
                </div>
              )}

              {/* Child selector if multiple */}
              <div>
                <label className="block text-xs font-semibold mb-1">Övlad (şagird)</label>
                {children.length > 1 ? (
                  <select
                    value={childTargetId}
                    onChange={(e) => setChildTargetId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
                  >
                    {children.map((c) => {
                      const cCls = state.classes.find((cl) => cl.id === c.classId);
                      return (
                        <option key={c.id} value={c.id}>
                          {c.fullName} ({cCls?.name || 'Sinif təyin edilməyib'}) · {c.email}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm text-[#0F172A] dark:text-white">
                        {activeChild?.fullName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        {activeChild?.email} · {childClass?.name || '10A Az'}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-[#2563EB] dark:text-blue-400 text-xs font-semibold">
                      Şagird
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Şagird üçün yeni şifrə (ən azı 8 simvol)</label>
                  <div className="relative">
                    <input
                      type={childShowPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={childNewPwd}
                      onChange={(e) => setChildNewPwd(e.target.value)}
                      placeholder="Məs: Sagird2026!"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setChildShowPwd((p) => !p)}
                      aria-label="Şifrəni göstər"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {childShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Yeni şifrənin təkrarı</label>
                  <input
                    type={childShowPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={childConfirmPwd}
                    onChange={(e) => setChildConfirmPwd(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span>
                  Şifrə yeniləndikdən sonra şagird öz kabinetinə yeni təyin etdiyiniz şifrə ilə daxil olmalıdır. Şagirdlərin öz şifrəsini sərbəst dəyişmə hüququ məhdudlaşdırılıb.
                </span>
              </div>

              <button
                type="submit"
                disabled={childPwdSaving}
                className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] hover:bg-[#172E6E] dark:hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{childPwdSaving ? 'Yenilənir...' : 'Şagird şifrəsini yenilə'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE OFFICIAL TRANSCRIPT MODAL */}
      {transcriptOpen && activeChild && (
        <TranscriptModal
          student={activeChild}
          onClose={() => setTranscriptOpen(false)}
        />
      )}
    </DashboardShell>
  );
};
