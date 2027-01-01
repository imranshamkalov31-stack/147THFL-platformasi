import React, { Suspense, useCallback, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Library,
  MessageSquare,
  Paperclip,
  Printer,
  Search,
  Sparkles,
  Target,
  Timer,
  Upload,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { GradeRecord, LibraryResource } from '../../types/school';
import { AppLanguage } from '../../i18n/translations';
import { lazyWithRetry, PanelLoaderFallback } from '../../utils/lazyWithRetry';

const MessagingCenter = lazyWithRetry(() => import('../MessagingCenter').then((m) => ({ default: m.MessagingCenter })));
const QuizCenter = lazyWithRetry(() => import('../QuizCenter').then((m) => ({ default: m.QuizCenter })));
const TranscriptModal = lazyWithRetry(() => import('../TranscriptModal').then((m) => ({ default: m.TranscriptModal })));
const StudentPortfolioPanel = lazyWithRetry(() => import('../student/StudentPortfolioPanel').then((m) => ({ default: m.StudentPortfolioPanel })));
const StudentStudyPlanner = lazyWithRetry(() => import('../student/StudentStudyPlanner').then((m) => ({ default: m.StudentStudyPlanner })));
const DailyDiaryPanel = lazyWithRetry(() => import('../DailyDiaryPanel').then((m) => ({ default: m.DailyDiaryPanel })));
import {
  calculateKsqAverage,
  calculateRequiredBsq,
  calculateSemesterScore,
  DAYS_OF_WEEK,
  getBakuBellStatus,
  getDaysRemaining,
  getGradeColorClasses,
  scoreToFivePointGrade,
} from '../../utils/grading';
import { DashboardShell, SidebarItem } from '../DashboardShell';
import { localizeDay, localizeLibraryType, localizeStatus, localizeSubject, tr } from '../../i18n/localize';
import { useCabinetTab } from '../../utils/routes';

interface StudentCabinetProps {
  onBackHome: () => void;
}

const StudentJournalRow = React.memo(function StudentJournalRow({
  rec,
  lang,
  onLoadCalculator,
}: {
  rec: GradeRecord;
  lang: AppLanguage;
  onLoadCalculator: (ksq: number[], bsq: number | null) => void;
}) {
  const ksqAvg = calculateKsqAverage(rec.ksq);
  const semScore = calculateSemesterScore(rec.ksq, rec.bsq);
  const final5 = semScore !== null ? scoreToFivePointGrade(semScore) : null;

  return (
    <tr className="hover:bg-[#F7F8FA] dark:hover:bg-[#1B3158]/30 transition-colors">
      <td className="py-3.5 px-5 font-semibold text-[#0F2444] dark:text-white">
        {localizeSubject(rec.subject, lang)}
      </td>
      <td className="py-3.5 px-4 tabular-nums text-xs text-[#5A6579] dark:text-slate-300">
        {rec.ksq.length > 0 ? rec.ksq.join(' · ') : '—'}
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums font-medium">
        {ksqAvg !== null ? ksqAvg.toFixed(1) : '—'}
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums font-medium">
        {rec.bsq !== null ? rec.bsq : tr(lang, 'Gözlənilir', 'Ожидается', 'Pending')}
      </td>
      <td className="py-3.5 px-4 text-right tabular-nums font-bold">
        {semScore !== null ? semScore.toFixed(1) : '—'}
      </td>
      <td className="py-3.5 px-4 text-center">
        {final5 !== null ? (
          <span
            className={`inline-flex items-center justify-center w-8 h-8 rounded-md border tabular-nums text-sm font-bold ${getGradeColorClasses(
              final5
            )}`}
          >
            {final5}
          </span>
        ) : (
          '—'
        )}
      </td>
      <td className="py-3.5 px-4 text-right">
        <button
          type="button"
          onClick={() => onLoadCalculator(rec.ksq, rec.bsq)}
          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 text-xs font-semibold text-[#0F2444] dark:text-[#D9BC78] underline decoration-[#B08D3E] underline-offset-4 hover:decoration-2 whitespace-nowrap"
        >
          {tr(lang, 'Kalkulyatora yüklə', 'В калькулятор', 'Load to calculator')}
        </button>
      </td>
    </tr>
  );
});

export const StudentCabinet: React.FC<StudentCabinetProps> = ({ onBackHome }) => {
  const {
    state,
    currentUser,
    toggleHomeworkComplete,
    downloadProtectedFile,
    submitHomeworkFile,
    lang,
    t,
  } = useSchool();
  const [activeTab, setActiveTab] = useCabinetTab('student');

  // Calculator state
  const [calcKsq1, setCalcKsq1] = useState('84');
  const [calcKsq2, setCalcKsq2] = useState('88');
  const [calcKsq3, setCalcKsq3] = useState('');
  const [calcBsq, setCalcBsq] = useState('82');
  const [selectedLibraryItem, setSelectedLibraryItem] =
    useState<LibraryResource | null>(null);
  const [libSubjectFilter, setLibSubjectFilter] = useState('Hamısı');
  const [libSearch, setLibSearch] = useState('');
  const [journalSearch, setJournalSearch] = useState('');
  const [attFilter, setAttFilter] = useState<'ALL' | 'present' | 'absent' | 'excused'>('ALL');
  const [attSearch, setAttSearch] = useState('');
  const [examTypeFilter, setExamTypeFilter] = useState<'ALL' | 'KSQ' | 'BSQ'>('ALL');
  const [examSearch, setExamSearch] = useState('');
  const [hwStatusFilter, setHwStatusFilter] = useState<'ALL' | 'pending' | 'done'>('ALL');
  const [hwSearch, setHwSearch] = useState('');
  const [hwNoteDrafts, setHwNoteDrafts] = useState<Record<string, string>>({});
  const [hwUploadingId, setHwUploadingId] = useState<string | null>(null);
  const [transcriptOpen, setTranscriptOpen] = useState(false);

  const studentId = currentUser?.id || '';
  const classId = currentUser?.classId || '';

  const pendingHomeworkCount = useMemo(
    () =>
      state.homeworks.filter(
        (h) => h.classId === classId && !h.completedByStudentIds.includes(studentId)
      ).length,
    [state.homeworks, classId, studentId]
  );

  const navItems: SidebarItem[] = [
    { id: 'overview', label: t('tabOverview'), icon: LayoutDashboard, group: tr(lang, 'Tədris və akademik', 'Учёба и успеваемость', 'Academics & learning') },
    { id: 'diary', label: tr(lang, 'Gündəlik', 'Дневник', 'Daily diary'), icon: BookOpen, group: tr(lang, 'Tədris və akademik', 'Учёба и успеваемость', 'Academics & learning') },
    { id: 'schedule', label: t('tabSchedule'), icon: Calendar, group: tr(lang, 'Tədris və akademik', 'Учёба и успеваемость', 'Academics & learning') },
    { id: 'journal', label: tr(lang, 'KSQ / BSQ', 'МСО / БСО', 'KSQ / BSQ'), icon: GraduationCap, group: tr(lang, 'Tədris və akademik', 'Учёба и успеваемость', 'Academics & learning') },
    { id: 'attendance', label: t('tabAttendance'), icon: Clock, group: tr(lang, 'Tədris və akademik', 'Учёба и успеваемость', 'Academics & learning') },
    { id: 'exams', label: t('tabExams'), icon: FileText, group: tr(lang, 'İmtahan və hazırlıq', 'Экзамены и подготовка', 'Exams & prep') },
    { id: 'quiz', label: t('tabQuiz'), icon: Sparkles, group: tr(lang, 'İmtahan və hazırlıq', 'Экзамены и подготовка', 'Exams & prep') },
    { id: 'studyPlanner', label: tr(lang, 'Dərs planlayıcı', 'Планировщик уроков', 'Study planner'), icon: Timer, group: tr(lang, 'İmtahan və hazırlıq', 'Экзамены и подготовка', 'Exams & prep') },
    {
      id: 'homework',
      label: t('tabHomework'),
      icon: ClipboardList,
      group: tr(lang, 'Tapşırıq və resurslar', 'Задания и ресурсы', 'Tasks & resources'),
      badge: pendingHomeworkCount,
    },
    { id: 'library', label: t('tabLibrary'), icon: Library, group: tr(lang, 'Tapşırıq və resurslar', 'Задания и ресурсы', 'Tasks & resources') },
    { id: 'portfolio', label: tr(lang, 'Tərif və portfel', 'Грамоты и портфолио', 'Honors & portfolio'), icon: Award, group: tr(lang, 'Nailiyyət və əlaqə', 'Достижения и связь', 'Achievements & contact') },
    { id: 'chat', label: t('tabChatStudents'), icon: MessageSquare, group: tr(lang, 'Nailiyyət və əlaqə', 'Достижения и связь', 'Achievements & contact') },
  ];
  const classObj = state.classes.find((c) => c.id === classId);

  const studentGrades = useMemo(
    () => state.grades.filter((g) => g.studentId === studentId),
    [state.grades, studentId]
  );

  const studentAttendance = useMemo(
    () => state.attendance.filter((a) => a.studentId === studentId),
    [state.attendance, studentId]
  );

  const classHomeworks = useMemo(
    () => state.homeworks.filter((h) => h.classId === classId),
    [state.homeworks, classId]
  );

  const classExams = useMemo(
    () =>
      state.exams
        .filter((e) => e.classId === classId)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [state.exams, classId]
  );

  const avgAttendanceRate = useMemo(() => {
    if (studentAttendance.length === 0) return 100;
    const ok = studentAttendance.filter((a) => a.status === 'present' || a.status === 'excused').length;
    return Math.round((ok / studentAttendance.length) * 100);
  }, [studentAttendance]);

  const absencesCount = useMemo(
    () => studentAttendance.filter((a) => a.status !== 'present').length,
    [studentAttendance]
  );

  const nearestExam = classExams[0];
  const nearestExamDays = nearestExam ? getDaysRemaining(nearestExam.date) : null;

  const bellStatus = getBakuBellStatus(state.bellSchedule, undefined, lang);
  const todayDayName = DAYS_OF_WEEK.includes(bellStatus.dayNameAz as typeof DAYS_OF_WEEK[number])
    ? bellStatus.dayNameAz
    : 'Bazar ertəsi';

  const todayLessons = useMemo(
    () =>
      state.timetables
        .filter((t) => t.classId === classId && t.day === todayDayName)
        .sort((a, b) => a.period - b.period),
    [state.timetables, classId, todayDayName]
  );

  // Interactive Calculator Computations
  const parsedKsq = [calcKsq1, calcKsq2, calcKsq3]
    .map((v) => v.trim())
    .filter((v) => v !== '')
    .map(Number)
    .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 100);
  const parsedBsq =
    calcBsq.trim() !== '' && !Number.isNaN(Number(calcBsq))
      ? Math.min(100, Math.max(0, Number(calcBsq)))
      : null;
  const calcSemester = calculateSemesterScore(parsedKsq, parsedBsq);
  const calcFinalGrade = calcSemester !== null ? scoreToFivePointGrade(calcSemester) : null;
  const neededFor5 = calculateRequiredBsq(parsedKsq, 81);
  const neededFor4 = calculateRequiredBsq(parsedKsq, 61);

  const loadSubjectIntoCalculator = useCallback((ksq: number[], bsq: number | null) => {
    setCalcKsq1(ksq[0] !== undefined ? String(ksq[0]) : '');
    setCalcKsq2(ksq[1] !== undefined ? String(ksq[1]) : '');
    setCalcKsq3(ksq[2] !== undefined ? String(ksq[2]) : '');
    setCalcBsq(bsq !== null ? String(bsq) : '');
  }, []);

  // Attendance stats breakdown
  const presentCount = studentAttendance.filter((a) => a.status === 'present').length;
  const unexcusedCount = studentAttendance.filter((a) => a.status === 'absent').length;
  const excusedCount = studentAttendance.filter((a) => a.status === 'excused').length;

  const librarySubjects = ['Hamısı', ...Array.from(new Set(state.library.map((l) => l.subject)))];
  const filteredLibrary = state.library.filter((l) => {
    if (libSubjectFilter !== 'Hamısı' && l.subject !== libSubjectFilter) return false;
    const q = libSearch.trim().toLowerCase();
    if (
      q &&
      !l.title.toLowerCase().includes(q) &&
      !l.summary.toLowerCase().includes(q) &&
      !l.author.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const filteredJournalGrades = useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    return studentGrades.filter(
      (g) =>
        !q ||
        g.subject.toLowerCase().includes(q) ||
        localizeSubject(g.subject, lang).toLowerCase().includes(q)
    );
  }, [studentGrades, journalSearch, lang]);

  const filteredAttendance = useMemo(() => {
    const q = attSearch.trim().toLowerCase();
    return studentAttendance.filter((a) => {
      if (attFilter !== 'ALL' && a.status !== attFilter) return false;
      if (
        q &&
        !a.subject.toLowerCase().includes(q) &&
        !localizeSubject(a.subject, lang).toLowerCase().includes(q) &&
        !a.date.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [studentAttendance, attFilter, attSearch, lang]);

  const filteredExams = useMemo(() => {
    const q = examSearch.trim().toLowerCase();
    return classExams.filter((ex) => {
      if (examTypeFilter !== 'ALL' && ex.type !== examTypeFilter) return false;
      if (
        q &&
        !ex.title.toLowerCase().includes(q) &&
        !ex.subject.toLowerCase().includes(q) &&
        !localizeSubject(ex.subject, lang).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [classExams, examTypeFilter, examSearch, lang]);

  const filteredHomeworks = useMemo(() => {
    const q = hwSearch.trim().toLowerCase();
    return classHomeworks.filter((hw) => {
      const done = hw.completedByStudentIds.includes(studentId);
      if (hwStatusFilter === 'done' && !done) return false;
      if (hwStatusFilter === 'pending' && done) return false;
      if (
        q &&
        !hw.title.toLowerCase().includes(q) &&
        !hw.subject.toLowerCase().includes(q) &&
        !localizeSubject(hw.subject, lang).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [classHomeworks, hwStatusFilter, hwSearch, studentId, lang]);



  return (
    <DashboardShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onBackHome={onBackHome}
      onOpenMessagesTab={() => setActiveTab('chat')}
    >
      {/* 1. OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6 font-['Source_Sans_3',ui-sans-serif,system-ui,sans-serif] text-[#0F2444] dark:text-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-['Source_Serif_4',Georgia,serif] text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-tight text-[#0F2444] dark:text-white">
                {tr(lang, 'Şagird icmalı', 'Обзор ученика', 'Student overview')} · {classObj?.name}
              </h1>
              <p className="text-sm text-[#5A6579] dark:text-slate-300">
                {tr(
                  lang,
                  'Bugünkü dərslər, ballar və qarşıdakı imtahanlar.',
                  'Уроки на сегодня, оценки и предстоящие экзамены.',
                  'Today’s lessons, scores, and upcoming exams.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#B08D3E] dark:border-[#B08D3E] bg-white dark:bg-[#132746] text-[#0F2444] dark:text-[#D9BC78] hover:bg-[#FAF6EC] dark:hover:bg-[#1B3158] text-xs font-semibold transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('kioskModeBadge')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTranscriptOpen(true)}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0F2444] dark:bg-[#B08D3E] text-white dark:text-[#0F2444] hover:bg-[#1B355E] dark:hover:bg-[#C4A256] text-xs font-semibold transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('transcriptBtn')}</span>
              </button>
            </div>
          </div>

          {/* 3 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5 border-t-2 border-t-[#B08D3E] dark:border-t-[#B08D3E]">
              <div className="text-xs font-medium text-[#5A6579] dark:text-slate-400">
                {tr(lang, 'Davamiyyət faizi', 'Посещаемость', 'Attendance rate')}
              </div>
              <div className="tabular-nums font-['Source_Serif_4',Georgia,serif] text-3xl font-bold text-[#0F2444] dark:text-white mt-1.5">
                {avgAttendanceRate}%
              </div>
              <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                {studentGrades.length} {tr(lang, 'fənn üzrə aktiv jurnal', 'активных предметов', 'active subjects')}
              </div>
            </div>

            <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5 border-t-2 border-t-[#B08D3E] dark:border-t-[#B08D3E]">
              <div className="text-xs font-medium text-[#5A6579] dark:text-slate-400">
                {tr(lang, 'Bu aykı qayıb sayı', 'Пропуски за месяц', 'Absences this month')}
              </div>
              <div className="tabular-nums font-['Source_Serif_4',Georgia,serif] text-3xl font-bold text-[#0F2444] dark:text-white mt-1.5">
                {absencesCount}
              </div>
              <div className="text-xs text-[#5A6579] dark:text-slate-400 mt-1">
                {unexcusedCount} {tr(lang, 'üzrsüz', 'неуваж.', 'unexcused')} · {excusedCount}{' '}
                {tr(lang, 'üzrlü', 'уваж.', 'excused')}
              </div>
            </div>

            <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5 border-t-2 border-t-[#B08D3E] dark:border-t-[#B08D3E]">
              <div className="text-xs font-medium text-[#5A6579] dark:text-slate-400">
                {tr(lang, 'Ən yaxın KSQ / BSQ imtahanı', 'Ближайший экзамен МСО / БСО', 'Nearest KSQ / BSQ exam')}
              </div>
              <div className="tabular-nums font-['Source_Serif_4',Georgia,serif] text-3xl font-bold text-amber-600 dark:text-amber-400 mt-1.5">
                {nearestExamDays !== null
                  ? `${nearestExamDays} ${tr(lang, 'gün', 'дн.', 'days')}`
                  : tr(lang, 'Yoxdur', 'Нет', 'None')}
              </div>
              <div className="text-xs text-[#5A6579] dark:text-slate-400 mt-1 truncate">
                {nearestExam
                  ? `${localizeSubject(nearestExam.subject, lang)} (${nearestExam.type})`
                  : tr(lang, 'Planlaşdırılmayıb', 'Не запланировано', 'Not scheduled')}
              </div>
            </div>
          </div>

          {/* Today's schedule + Subject Performance Bar Chart */}
          <div className="grid grid-cols-1 @3xl:grid-cols-12 gap-5">
            <div className="@3xl:col-span-5 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E6E9F0] dark:border-[#2A3D60] flex items-center justify-between">
                <h2 className="font-['Source_Serif_4',Georgia,serif] font-bold text-base">
                  {tr(lang, 'Bugünkü dərslər', 'Уроки сегодня', "Today's lessons")} ({localizeDay(todayDayName, lang)})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 text-xs font-semibold text-[#0F2444] dark:text-[#D9BC78] underline decoration-[#B08D3E] underline-offset-4 hover:decoration-2"
                >
                  {tr(lang, 'Tam cədvəl', 'Всё расписание', 'Full schedule')}
                </button>
              </div>
              <div className="divide-y divide-[#E6E9F0] dark:divide-[#22355A]">
                {todayLessons.map((lesson) => {
                  const bell = state.bellSchedule.find((b) => b.period === lesson.period);
                  const isCurrent = bellStatus.currentPeriod === lesson.period;
                  return (
                    <div
                      key={lesson.id}
                      className={`px-5 py-3 flex items-center justify-between gap-3 ${
                        isCurrent ? 'bg-[#FAF6EC] dark:bg-[#1B3158] shadow-[inset_3px_0_0_#B08D3E]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-md tabular-nums text-xs font-bold flex items-center justify-center shrink-0 ${
                            isCurrent
                              ? 'bg-[#0F2444] text-white dark:bg-[#B08D3E] dark:text-[#0F2444]'
                              : 'bg-[#EDF0F5] dark:bg-[#1B3158] text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {lesson.period}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">
                            {localizeSubject(lesson.subject, lang)}
                            {isCurrent && (
                              <span className="ml-2 text-xs font-semibold text-[#0F2444] dark:text-[#D9BC78]">
                                · {tr(lang, 'Hazırda gedir', 'Идёт сейчас', 'In progress')}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#5A6579] dark:text-slate-400 truncate">
                            {lesson.teacherName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right tabular-nums text-xs text-[#5A6579] dark:text-slate-400 shrink-0">
                        <div>{bell ? `${bell.start}` : ''}</div>
                        <div>{tr(lang, 'Otaq', 'Каб.', 'Room')} {lesson.room}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Subject Performance Visual Chart */}
            <div className="@3xl:col-span-7 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-['Source_Serif_4',Georgia,serif] font-bold text-base">
                    {tr(lang, 'Fənlər üzrə müvəffəqiyyət diaqramı', 'Диаграмма успеваемости по предметам', 'Subject performance chart')}
                  </h2>
                  <p className="text-xs text-[#5A6579] dark:text-slate-400">
                    {tr(
                      lang,
                      'KSQ və BSQ əsasında yarımillik 100 ballıq göstərici',
                      'Полугодовой балл (0–100) на основе МСО и БСО',
                      'Semester 100-point score based on KSQ & BSQ'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('journal')}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 text-xs font-semibold text-[#0F2444] dark:text-[#D9BC78] underline decoration-[#B08D3E] underline-offset-4 hover:decoration-2"
                >
                  {tr(lang, 'Jurnala keç', 'В журнал', 'Go to journal')}
                </button>
              </div>

              <div className="space-y-3.5">
                {studentGrades.map((rec) => {
                  const sem = calculateSemesterScore(rec.ksq, rec.bsq) ?? 0;
                  const grade5 = scoreToFivePointGrade(sem);
                  const barTone =
                    grade5 === 5
                      ? 'bg-emerald-500'
                      : grade5 === 4
                      ? 'bg-[#0F2444] dark:bg-[#8FA6CC]'
                      : grade5 === 3
                      ? 'bg-amber-500'
                      : 'bg-rose-500';
                  return (
                    <div key={rec.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-[#0F2444] dark:text-slate-200">
                          {localizeSubject(rec.subject, lang)}
                        </span>
                        <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                          {sem.toFixed(1)} {tr(lang, 'bal', 'б.', 'pts')} · {tr(lang, 'Qiymət:', 'Оценка:', 'Grade:')} {grade5}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#EDF0F5] dark:bg-[#1B3158] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barTone}`}
                          style={{ width: `${Math.min(100, sem)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. WEEKLY TIMETABLE */}
      {activeTab === 'diary' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <DailyDiaryPanel mode="student" studentId={studentId} classId={classId} />
        </Suspense>
      )}

      {activeTab === 'schedule' && (
        <div className="space-y-6 font-['Source_Sans_3',ui-sans-serif,system-ui,sans-serif] text-[#0F2444] dark:text-slate-100">
          <div>
            <h1 className="font-['Source_Serif_4',Georgia,serif] text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-tight">
              {tr(lang, 'Həftəlik dərs cədvəli', 'Недельное расписание уроков', 'Weekly timetable')} · {classObj?.name}
            </h1>
            <p className="text-sm text-[#5A6579] dark:text-slate-300">
              {tr(
                lang,
                'Bazar ertəsi – Şənbə günləri üzrə fənlər, müəllimlər və otaqlar.',
                'Предметы, учителя и кабинеты с понедельника по субботу.',
                'Subjects, teachers, and classrooms from Monday to Saturday.'
              )}
            </p>
          </div>



          <div className="grid grid-cols-1 @lg:grid-cols-2 @4xl:grid-cols-3 gap-4">
            {DAYS_OF_WEEK.map((day) => {
              const list = state.timetables
                .filter((t) => t.classId === classId && t.day === day)
                .sort((a, b) => a.period - b.period);
              return (
                <div
                  key={day}
                  className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] overflow-hidden"
                >
                  <div className="px-5 py-3.5 border-b border-[#E6E9F0] dark:border-[#2A3D60] bg-[#F7F8FA] dark:bg-[#0F2444] font-['Source_Serif_4',Georgia,serif] font-bold">
                    {localizeDay(day, lang)}
                  </div>
                  <div className="divide-y divide-[#E6E9F0] dark:divide-[#22355A]">
                    {list.map((slot) => {
                      const bell = state.bellSchedule.find((b) => b.period === slot.period);
                      return (
                        <div
                          key={slot.id}
                          className="px-5 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-md border border-[#B08D3E]/60 text-[#0F2444] dark:text-[#D9BC78] tabular-nums text-xs font-bold flex items-center justify-center shrink-0">
                              {slot.period}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-sm truncate">
                                {localizeSubject(slot.subject, lang)}
                              </div>
                              <div className="text-xs text-[#5A6579] truncate">
                                {slot.teacherName}
                              </div>
                            </div>
                          </div>
                          <div className="text-right tabular-nums text-xs text-[#5A6579] shrink-0">
                            <div>{tr(lang, 'Otaq', 'Каб.', 'Room')} {slot.room}</div>
                            <div>{bell ? `${bell.start}–${bell.end}` : ''}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. ELECTRONIC JOURNAL & AUTO GRADE CALCULATOR */}
      {activeTab === 'journal' && (
        <div className="space-y-6 font-['Source_Sans_3',ui-sans-serif,system-ui,sans-serif] text-[#0F2444] dark:text-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-['Source_Serif_4',Georgia,serif] text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-tight">
                {tr(lang, 'KSQ / BSQ qiymətləri və hesablayıcı', 'Оценки МСО / БСО и калькулятор', 'KSQ / BSQ grades & calculator')}
              </h1>
              <p className="text-sm text-[#5A6579] dark:text-slate-400">
                {tr(
                  lang,
                  'Gündəlik qiymətlər "Gündəlik" bölməsindədir. Yarımillik bal = (KSQ orta × 40%) + (BSQ × 60%)',
                  'Текущие оценки находятся в разделе «Дневник». Полугодовой балл = (среднее МСО × 40%) + (БСО × 60%)',
                  'Daily grades are in "Daily diary". Semester score = (KSQ avg × 40%) + (BSQ × 60%)'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('diary')}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md border border-[#B08D3E] dark:border-[#B08D3E] bg-white dark:bg-[#132746] text-[#0F2444] dark:text-[#D9BC78] hover:bg-[#FAF6EC] dark:hover:bg-[#1B3158] text-xs font-bold transition-colors shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Gündəliyə bax', 'Открыть дневник', 'View diary')}</span>
              </button>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={journalSearch}
                  onChange={(e) => setJournalSearch(e.target.value)}
                  placeholder={tr(lang, 'Fənn axtar...', 'Поиск предмета...', 'Search subject...')}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 pl-8 pr-3 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] text-xs w-44"
                />
              </div>
              <button
                type="button"
                onClick={() => setTranscriptOpen(true)}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#0F2444] dark:bg-[#B08D3E] text-white dark:text-[#0F2444] hover:bg-[#1B355E] dark:hover:bg-[#C4A256] text-xs font-semibold transition-colors self-start sm:self-auto shrink-0"
              >
                <Printer className="w-4 h-4" />
                <span>{t('transcriptBtn')}</span>
              </button>
            </div>
          </div>

          <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-[#B08D3E] text-xs font-semibold text-[#0F2444] dark:text-slate-200 bg-[#F7F8FA] dark:bg-[#0F2444]">
                  <th className="py-3.5 px-5">{tr(lang, 'Fənn', 'Предмет', 'Subject')}</th>
                  <th className="py-3.5 px-4">{tr(lang, 'KSQ balları', 'Баллы МСО', 'KSQ scores')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'KSQ orta', 'Сред. МСО', 'KSQ avg')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'BSQ', 'БСО', 'BSQ')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'Yarımillik bal', 'Полугодовой балл', 'Semester score')}</th>
                  <th className="py-3.5 px-4 text-center">{tr(lang, 'Qiymət', 'Оценка', 'Grade')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'Sınaq', 'Расчёт', 'Try')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E9F0] dark:divide-[#22355A] text-sm">
                {filteredJournalGrades.map((rec) => (
                  <StudentJournalRow
                    key={rec.id}
                    rec={rec}
                    lang={lang}
                    onLoadCalculator={loadSubjectIntoCalculator}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Interactive Trial Calculator */}
          <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-md border border-[#B08D3E]/60 text-[#0F2444] dark:text-[#D9BC78] flex items-center justify-center">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-['Source_Serif_4',Georgia,serif] font-bold text-lg">
                  {tr(lang, 'Qiymət hesablayıcısı', 'Калькулятор оценок', 'Grade calculator')}
                </h2>
                <p className="text-xs text-[#5A6579] dark:text-slate-300">
                  {tr(
                    lang,
                    'KSQ və BSQ ballarını daxil edib yarımillik balı hesablayın.',
                    'Введите баллы МСО и БСО для расчёта полугодовой оценки.',
                    'Enter KSQ and BSQ scores to calculate your semester grade.'
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 @3xl:grid-cols-12 gap-5 items-center">
              <div className="@3xl:col-span-7 grid grid-cols-2 @lg:grid-cols-4 gap-3">
                {[
                  { label: tr(lang, 'KSQ 1', 'МСО 1', 'KSQ 1'), val: calcKsq1, set: setCalcKsq1 },
                  { label: tr(lang, 'KSQ 2', 'МСО 2', 'KSQ 2'), val: calcKsq2, set: setCalcKsq2 },
                  { label: tr(lang, 'KSQ 3 (opsional)', 'МСО 3 (опц.)', 'KSQ 3 (optional)'), val: calcKsq3, set: setCalcKsq3 },
                  { label: tr(lang, 'BSQ balı (0–100)', 'Балл БСО (0–100)', 'BSQ score (0–100)'), val: calcBsq, set: setCalcBsq },
                ].map((inp) => (
                  <div key={inp.label}>
                    <label className="block text-xs font-semibold text-[#5A6579] dark:text-slate-300 mb-1">
                      {inp.label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={inp.val}
                      onChange={(e) => inp.set(e.target.value)}
                      placeholder="0–100"
                      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 w-full px-3 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-[#F7F8FA] dark:bg-[#0B1B34] tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-[#B08D3E]"
                    />
                  </div>
                ))}
              </div>

              <div className="@3xl:col-span-5 rounded-md bg-[#F7F8FA] dark:bg-[#0F2444] border border-[#D9DEE8] dark:border-[#2A3D60] p-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#5A6579] dark:text-slate-300">
                    {tr(lang, 'Hesablanan yarımillik bal:', 'Расчётный полугодовой балл:', 'Calculated semester score:')}
                  </span>
                  <span className="tabular-nums font-bold text-lg text-[#0F2444] dark:text-white">
                    {calcSemester !== null ? `${calcSemester.toFixed(1)} / 100` : '—'}
                    {calcFinalGrade !== null && ` (${tr(lang, 'Qiymət:', 'Оценка:', 'Grade:')} ${calcFinalGrade})`}
                  </span>
                </div>
                <div className="text-xs text-[#5A6579] dark:text-slate-400 space-y-1 pt-1 border-t border-[#D9DEE8] dark:border-[#2A3D60]">
                  <div>
                    • {tr(lang, 'Yarımillik', 'Полугодовая', 'Semester')}{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      5 (81+ {tr(lang, 'bal', 'б.', 'pts')})
                    </strong>{' '}
                    {tr(lang, 'üçün lazım olan min. BSQ:', '— мин. балл БСО:', 'min. BSQ needed:')}{' '}
                    <span className="tabular-nums font-bold">
                      {neededFor5 === null
                        ? '—'
                        : neededFor5 > 100
                        ? `${tr(lang, 'Mümkün deyil', 'Невозможно', 'Impossible')} (${neededFor5})`
                        : neededFor5 <= 0
                        ? tr(lang, 'Artıq təmin olunub', 'Уже обеспечено', 'Already secured')
                        : `${neededFor5} ${tr(lang, 'bal', 'б.', 'pts')}`}
                    </span>
                  </div>
                  <div>
                    • {tr(lang, 'Yarımillik', 'Полугодовая', 'Semester')}{' '}
                    <strong className="text-[#0F2444] dark:text-[#D9BC78]">
                      4 (61+ {tr(lang, 'bal', 'б.', 'pts')})
                    </strong>{' '}
                    {tr(lang, 'üçün lazım olan min. BSQ:', '— мин. балл БСО:', 'min. BSQ needed:')}{' '}
                    <span className="tabular-nums font-bold">
                      {neededFor4 === null
                        ? '—'
                        : neededFor4 > 100
                        ? `${tr(lang, 'Mümkün deyil', 'Невозможно', 'Impossible')} (${neededFor4})`
                        : neededFor4 <= 0
                        ? tr(lang, 'Artıq təmin olunub', 'Уже обеспечено', 'Already secured')
                        : `${neededFor4} ${tr(lang, 'bal', 'б.', 'pts')}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="space-y-6 font-['Source_Sans_3',ui-sans-serif,system-ui,sans-serif] text-[#0F2444] dark:text-slate-100">
          <div>
            <h1 className="font-['Source_Serif_4',Georgia,serif] text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-tight">
              {tr(lang, 'Davamiyyət jurnalı', 'Журнал посещаемости', 'Attendance log')}
            </h1>
            <p className="text-sm text-[#5A6579] dark:text-slate-300">
              {tr(
                lang,
                'Aylıq iştirak, üzrlü və üzrsüz qayıblar.',
                'Посещаемость, уважительные и неуважительные пропуски.',
                'Monthly attendance, excused, and unexcused absences.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5 border-t-2 border-t-[#B08D3E] dark:border-t-[#B08D3E]">
              <div className="text-xs text-[#5A6579]">
                {tr(lang, 'İştirak edilib', 'Присутствовал', 'Present')}
              </div>
              <div className="tabular-nums font-['Source_Serif_4',Georgia,serif] text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {presentCount} {tr(lang, 'dərs', 'ур.', 'lessons')}
              </div>
            </div>
            <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5 border-t-2 border-t-[#B08D3E] dark:border-t-[#B08D3E]">
              <div className="text-xs text-[#5A6579]">
                {tr(lang, 'Üzrsüz qayıb', 'Неуваж. пропуск', 'Unexcused absence')}
              </div>
              <div className="tabular-nums font-['Source_Serif_4',Georgia,serif] text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                {unexcusedCount} {tr(lang, 'dərs', 'ур.', 'lessons')}
              </div>
            </div>
            <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5 border-t-2 border-t-[#B08D3E] dark:border-t-[#B08D3E]">
              <div className="text-xs text-[#5A6579]">
                {tr(lang, 'Üzrlü qayıb', 'Уваж. пропуск', 'Excused absence')}
              </div>
              <div className="tabular-nums font-['Source_Serif_4',Georgia,serif] text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {excusedCount} {tr(lang, 'dərs', 'ур.', 'lessons')}
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E6E9F0] dark:border-[#2A3D60] flex flex-wrap items-center justify-between gap-3">
              <span className="font-['Source_Serif_4',Georgia,serif] font-bold">
                {tr(lang, 'Tarixlər üzrə davamiyyət qeydləri', 'Записи посещаемости по датам', 'Attendance records by date')} ({filteredAttendance.length})
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={attSearch}
                    onChange={(e) => setAttSearch(e.target.value)}
                    placeholder={tr(lang, 'Fənn və ya tarix...', 'Предмет или дата...', 'Subject or date...')}
                    className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 pl-8 pr-2.5 py-1.5 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-[#F7F8FA] dark:bg-[#0B1B34] text-xs w-40"
                  />
                </div>
                <select
                  value={attFilter}
                  onChange={(e) =>
                    setAttFilter(e.target.value as 'ALL' | 'present' | 'absent' | 'excused')
                  }
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 px-2.5 py-1.5 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-[#F7F8FA] dark:bg-[#0B1B34] text-xs font-semibold"
                >
                  <option value="ALL">{tr(lang, 'Bütün statuslar', 'Все статусы', 'All statuses')}</option>
                  <option value="present">{tr(lang, 'İştirak edir', 'Присутствует', 'Present')}</option>
                  <option value="absent">{tr(lang, 'Üzrsüz qayıb', 'Неуважительный', 'Unexcused')}</option>
                  <option value="excused">{tr(lang, 'Üzrlü qayıb', 'Уважительный', 'Excused')}</option>
                </select>
              </div>
            </div>
            <div className="divide-y divide-[#E6E9F0] dark:divide-[#22355A]">
              {filteredAttendance.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#5A6579]">
                  {tr(lang, 'Seçilmiş filtr üzrə davamiyyət qeydi tapılmadı.', 'Записи посещаемости по фильтру не найдены.', 'No attendance records found for the selected filter.')}
                </div>
              ) : (
                filteredAttendance.map((att) => {
                  const statusLabel =
                    att.status === 'present'
                      ? tr(lang, 'İştirak edir', 'Присутствует', 'Present')
                      : att.status === 'excused'
                      ? tr(lang, 'Üzrlü qayıb', 'Уваж. пропуск', 'Excused')
                      : tr(lang, 'Üzrsüz qayıb', 'Неуваж. пропуск', 'Unexcused');
                  const tone =
                    att.status === 'present'
                      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
                      : att.status === 'excused'
                      ? 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/20'
                      : 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/20';
                  return (
                    <div
                      key={att.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold text-sm">
                          {localizeSubject(att.subject, lang)} · {att.period}{tr(lang, '-ci dərs', '-й урок', 'th period')}
                        </div>
                        <div className="text-xs text-[#5A6579] tabular-nums mt-0.5">
                          {att.date}
                          {att.reason ? ` · ${tr(lang, 'Səbəb:', 'Причина:', 'Reason:')} ${att.reason}` : ''}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-md border text-xs font-semibold ${tone}`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. EXAMS */}
      {activeTab === 'exams' && (
        <div className="space-y-6 font-['Source_Sans_3',ui-sans-serif,system-ui,sans-serif] text-[#0F2444] dark:text-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-['Source_Serif_4',Georgia,serif] text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-tight">
                {tr(lang, 'Qarşıdan gələn imtahanlar (KSQ / BSQ)', 'Предстоящие экзамены (МСО / БСО)', 'Upcoming exams (KSQ / BSQ)')}
              </h1>
              <p className="text-sm text-[#5A6579] dark:text-slate-400">
                {classObj?.name} {tr(lang, 'sinfi üzrə summativ qiymətləndirmə qrafiki və mövzular', '— график суммативного оценивания и темы', '— summative assessment schedule and topics')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={examSearch}
                  onChange={(e) => setExamSearch(e.target.value)}
                  placeholder={tr(lang, 'İmtahan / fənn...', 'Экзамен / предмет...', 'Exam / subject...')}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 pl-8 pr-2.5 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] text-xs w-40"
                />
              </div>
              <select
                value={examTypeFilter}
                onChange={(e) => setExamTypeFilter(e.target.value as 'ALL' | 'KSQ' | 'BSQ')}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 px-3 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] text-xs font-semibold"
              >
                <option value="ALL">KSQ + BSQ</option>
                <option value="KSQ">{tr(lang, 'Yalnız KSQ', 'Только МСО', 'KSQ only')}</option>
                <option value="BSQ">{tr(lang, 'Yalnız BSQ', 'Только БСО', 'BSQ only')}</option>
              </select>
              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#0F2444] dark:bg-[#B08D3E] text-white dark:text-[#0F2444] hover:bg-[#1B355E] dark:hover:bg-[#C4A256] text-xs font-semibold transition-colors self-start sm:self-auto shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                <span>{t('tabQuiz')} ({t('kioskModeBadge')})</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredExams.map((ex) => {
              const daysLeft = getDaysRemaining(ex.date);
              return (
                <div
                  key={ex.id}
                  className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5A6579] mb-2">
                      <span className="font-semibold text-[#0F2444] dark:text-[#D9BC78]">
                        {ex.type} · {localizeSubject(ex.subject, lang)}
                      </span>
                      <span className="tabular-nums font-bold text-amber-600 dark:text-amber-400">
                        {daysLeft} {tr(lang, 'gün qalıb', 'дн. осталось', 'days left')}
                      </span>
                    </div>
                    <h3 className="font-['Source_Serif_4',Georgia,serif] font-bold text-lg text-[#0F2444] dark:text-white">
                      {ex.title}
                    </h3>
                    <p className="text-sm text-[#5A6579] dark:text-slate-400 mt-2">
                      {tr(lang, 'Mövzular:', 'Темы:', 'Topics:')} {ex.topics}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[#E6E9F0] dark:border-[#2A3D60] flex items-center justify-between text-xs tabular-nums text-[#5A6579]">
                    <span>
                      {ex.date} · {ex.time}
                    </span>
                    <span>{tr(lang, 'Otaq', 'Каб.', 'Room')} {ex.room}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. HOMEWORK */}
      {activeTab === 'homework' && (
        <div className="space-y-6 font-['Source_Sans_3',ui-sans-serif,system-ui,sans-serif] text-[#0F2444] dark:text-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-['Source_Serif_4',Georgia,serif] text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-tight">
                {tr(lang, 'Ev tapşırıqları', 'Домашние задания', 'Homework')}
              </h1>
              <p className="text-sm text-[#5A6579] dark:text-slate-300">
                {tr(
                  lang,
                  'Tamamladığınız tapşırıqları işarələyin.',
                  'Отмечайте выполненные задания.',
                  'Mark completed tasks.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={hwSearch}
                  onChange={(e) => setHwSearch(e.target.value)}
                  placeholder={tr(lang, 'Tapşırıq / fənn...', 'Задание / предмет...', 'Task / subject...')}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 pl-8 pr-2.5 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] text-xs w-44"
                />
              </div>
              <select
                value={hwStatusFilter}
                onChange={(e) => setHwStatusFilter(e.target.value as 'ALL' | 'pending' | 'done')}
                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 px-3 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] text-xs font-semibold"
              >
                <option value="ALL">{tr(lang, 'Hamısı', 'Все', 'All')} ({classHomeworks.length})</option>
                <option value="pending">{tr(lang, 'Gözləmədə', 'В ожидании', 'Pending')} ({pendingHomeworkCount})</option>
                <option value="done">{tr(lang, 'Tamamlanmış', 'Выполненные', 'Completed')}</option>
              </select>
            </div>
          </div>
          <div className="space-y-4">
            {filteredHomeworks.map((hw) => {
              const isDone = hw.completedByStudentIds.includes(studentId);
              const submission = state.homeworkSubmissions.find(
                (s) => s.homeworkId === hw.id && s.studentId === studentId
              );
              const isUploadingThis = hwUploadingId === hw.id;

              return (
                <div
                  key={hw.id}
                  className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6579]">
                        <span className="font-semibold text-[#0F2444] dark:text-[#D9BC78]">
                          {localizeSubject(hw.subject, lang)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{hw.teacherName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {tr(lang, 'Son təhvil:', 'Сдать до:', 'Due:')} {hw.dueDate}
                        </span>
                        {hw.requiresFileSubmission && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#B08D3E]/60 text-[#0F2444] dark:text-[#D9BC78] font-semibold text-xs">
                            <Upload className="w-3 h-3" />
                            <span>{tr(lang, 'Fayl təhvili', 'С файлом', 'File submission')}</span>
                          </span>
                        )}
                      </div>
                      <h3
                        className={`font-['Source_Serif_4',Georgia,serif] font-bold text-base ${
                          isDone ? 'line-through text-slate-400' : ''
                        }`}
                      >
                        {hw.title}
                      </h3>
                      <p className="text-sm text-[#5A6579] dark:text-slate-400">
                        {hw.description}
                      </p>

                      {hw.attachmentFileId && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              downloadProtectedFile(
                                hw.attachmentFileId!,
                                hw.attachmentFileName || 'tapsiriq'
                              )
                            }
                            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#B08D3E] dark:border-[#B08D3E] bg-white dark:bg-[#132746] text-[#0F2444] dark:text-[#D9BC78] hover:bg-[#FAF6EC] dark:hover:bg-[#1B3158] text-xs font-semibold transition-colors"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>
                              {tr(lang, 'Müəllim faylı:', 'Файл учителя:', 'Teacher file:')}{' '}
                              {hw.attachmentFileName}
                            </span>
                            <Download className="w-3.5 h-3.5 ml-1" />
                          </button>
                        </div>
                      )}
                    </div>

                    {!hw.requiresFileSubmission && (
                      <button
                        type="button"
                        onClick={() => toggleHomeworkComplete(hw.id, studentId)}
                        className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isDone
                            ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                            : 'border-[#D9DEE8] dark:border-[#2A3D60] hover:bg-[#F7F8FA] dark:hover:bg-[#1B3158] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {isDone
                            ? tr(lang, 'Tamamlandı', 'Выполнено', 'Completed')
                            : tr(lang, 'Tamamlandı kimi işarələ', 'Отметить выполненным', 'Mark as completed')}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* File Submission & Teacher Review Area */}
                  {(hw.requiresFileSubmission || submission) && (
                    <div className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-[#F7F8FA] dark:bg-[#0B1B34] p-4 space-y-3">
                      {submission && (
                        <div className="space-y-2 pb-3 border-b border-[#D9DEE8] dark:border-[#2A3D60]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  downloadProtectedFile(submission.fileId, submission.fileName)
                                }
                                className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#132746] border border-[#D9DEE8] dark:border-[#2A3D60] text-xs font-semibold text-[#0F2444] dark:text-[#D9BC78]"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span className="truncate max-w-[200px]">{submission.fileName}</span>
                                <span className="text-xs text-[#5A6579] dark:text-slate-400">
                                  (
                                  {submission.sizeBytes >= 1024 * 1024
                                    ? `${(submission.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                                    : `${Math.max(1, Math.round(submission.sizeBytes / 1024))} KB`}
                                  )
                                </span>
                              </button>
                              <span className="text-xs text-[#5A6579] dark:text-slate-400">
                                {submission.submittedAt}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              {submission.grade !== null && submission.grade !== undefined && (
                                <span className="px-2.5 py-1 rounded-md border border-[#B08D3E]/60 text-[#0F2444] dark:text-[#D9BC78] font-bold text-xs">
                                  {tr(lang, 'Qiymət:', 'Оценка:', 'Grade:')} {submission.grade}/100
                                </span>
                              )}
                              <span
                                className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                                  submission.status === 'Yoxlanılıb'
                                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                    : submission.status === 'Yenidən işlənməli'
                                    ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                    : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                <span>{localizeStatus(submission.status, lang)}</span>
                              </span>
                            </div>
                          </div>

                          {submission.teacherFeedback && (
                            <div className="text-xs rounded-md bg-white dark:bg-[#132746] border border-[#D9DEE8] dark:border-[#2A3D60] px-3 py-2 text-slate-700 dark:text-slate-200">
                              <span className="font-semibold text-[#0F2444] dark:text-[#D9BC78]">
                                {tr(lang, 'Müəllim rəyi:', 'Комментарий учителя:', 'Teacher feedback:')}{' '}
                              </span>
                              {submission.teacherFeedback}
                              {submission.reviewedBy && (
                                <span className="text-slate-400 ml-2">
                                  ({submission.reviewedBy})
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                        <input
                          type="text"
                          value={hwNoteDrafts[hw.id] || ''}
                          onChange={(e) =>
                            setHwNoteDrafts((prev) => ({
                              ...prev,
                              [hw.id]: e.target.value,
                            }))
                          }
                          placeholder={tr(
                            lang,
                            'Müəllim üçün qeyd (istəyə bağlı)...',
                            'Заметка для учителя (необязательно)...',
                            'Optional note for teacher...'
                          )}
                          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 flex-1 px-3 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] text-xs"
                        />
                        <label
                          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-xs font-semibold relative cursor-pointer transition-colors shrink-0 focus-within:ring-2 focus-within:ring-[#B08D3E] focus-within:ring-offset-1 ${
                            isUploadingThis
                              ? 'bg-slate-200 dark:bg-[#1B3158] text-[#5A6579] cursor-not-allowed'
                              : 'bg-[#0F2444] dark:bg-[#B08D3E] text-white dark:text-[#0F2444] hover:bg-[#1B355E] dark:hover:bg-[#C4A256]'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {isUploadingThis
                              ? tr(lang, 'Yüklənir...', 'Загрузка...', 'Uploading...')
                              : submission
                              ? tr(lang, 'Yenidən fayl yüklə', 'Загрузить заново', 'Re-upload file')
                              : tr(lang, 'Fayl seç və təhvil ver', 'Выбрать файл и сдать', 'Upload & submit')}
                          </span>
                          <input
                            type="file"
                            accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.zip,.png,.jpg,.jpeg,.webp"
                            disabled={isUploadingThis}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setHwUploadingId(hw.id);
                              const ok = await submitHomeworkFile(
                                hw.id,
                                file,
                                hwNoteDrafts[hw.id]
                              );
                              setHwUploadingId(null);
                              if (ok) {
                                setHwNoteDrafts((prev) => ({ ...prev, [hw.id]: '' }));
                              }
                            }}
                            className="sr-only"
                          />
                        </label>
                      </div>
                      <p className="text-xs text-[#5A6579] dark:text-slate-400">
                        {tr(
                          lang,
                          'Dəstəklənən formatlar: PDF, DOCX, PPTX, TXT, ZIP, PNG, JPG, WEBP (maks. 200 MB)',
                          'Поддерживаемые форматы: PDF, DOCX, PPTX, TXT, ZIP, PNG, JPG, WEBP (макс. 200 МБ)',
                          'Supported formats: PDF, DOCX, PPTX, TXT, ZIP, PNG, JPG, WEBP (max 200 MB)'
                        )}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 7. DIGITAL LIBRARY */}
      {activeTab === 'library' && (
        <div className="space-y-6 font-['Source_Sans_3',ui-sans-serif,system-ui,sans-serif] text-[#0F2444] dark:text-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-['Source_Serif_4',Georgia,serif] text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-tight">
                {tr(lang, 'Elektron kitabxana', 'Электронная библиотека', 'Digital library')}
              </h1>
              <p className="text-sm text-[#5A6579] dark:text-slate-300">
                {tr(
                  lang,
                  'Fənlər üzrə dərs vəsaitləri, konspektlər və olimpiada materialları.',
                  'Учебные пособия, конспекты и олимпиадные материалы.',
                  'Study guides, summaries, and olympiad resources by subject.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={libSearch}
                  onChange={(e) => setLibSearch(e.target.value)}
                  placeholder={tr(lang, 'Vəsait / müəllif...', 'Пособие / автор...', 'Resource / author...')}
                  className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 pl-8 pr-2.5 py-1.5 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] text-xs w-40"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {librarySubjects.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setLibSubjectFilter(sub)}
                    className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors ${
                      libSubjectFilter === sub
                        ? 'bg-[#0F2444] border-[#0F2444] text-white dark:bg-[#B08D3E] dark:border-[#B08D3E] dark:text-[#0F2444]'
                        : 'border-[#D9DEE8] dark:border-[#2A3D60] text-[#5A6579] dark:text-slate-300'
                    }`}
                  >
                    {sub === 'Hamısı' ? tr(lang, 'Hamısı', 'Все', 'All') : localizeSubject(sub, lang)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredLibrary.map((item) => (
              <div
                key={item.id}
                className="rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#5A6579] mb-2">
                    <span className="font-semibold text-[#0F2444] dark:text-[#D9BC78]">
                      {localizeSubject(item.subject, lang)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{localizeLibraryType(item.type, lang)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.pagesOrDuration}</span>
                  </div>
                  <h3 className="font-['Source_Serif_4',Georgia,serif] font-bold text-lg">{item.title}</h3>
                  <p className="text-sm text-[#5A6579] dark:text-slate-400 mt-1.5">
                    {item.summary}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#E6E9F0] dark:border-[#2A3D60] text-xs">
                  <span className="text-[#5A6579]">{tr(lang, 'Müəllif:', 'Автор:', 'Author:')} {item.author}</span>
                  <div className="flex items-center gap-2">
                    {item.attachmentFileId && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            downloadProtectedFile(
                              item.attachmentFileId!,
                              item.attachmentFileName || `${item.title}.pdf`,
                              { inline: true }
                            )
                          }
                          title={tr(lang, 'Yeni pəncərədə aç', 'Открыть в новой вкладке', 'Open in new tab')}
                          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#1B3158] text-slate-700 dark:text-slate-200 hover:bg-[#EDF0F5] dark:hover:bg-[#1B3158] font-semibold text-xs transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{tr(lang, 'Aç', 'Открыть', 'Open')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadProtectedFile(
                              item.attachmentFileId!,
                              item.attachmentFileName || `${item.title}.pdf`
                            )
                          }
                          title={tr(lang, 'Faylı endir', 'Скачать файл', 'Download file')}
                          className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#B08D3E] dark:border-[#B08D3E] bg-white dark:bg-[#132746] text-[#0F2444] dark:text-[#D9BC78] hover:bg-[#FAF6EC] dark:hover:bg-[#1B3158] font-semibold text-xs transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{tr(lang, 'Endir', 'Скачать', 'Download')}</span>
                        </button>
                      </>
                    )}
                    {item.externalUrl && (
                      <a
                        href={item.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={tr(lang, 'Keçidə get', 'Открыть ссылку', 'Open link')}
                        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#B08D3E] dark:border-[#B08D3E] bg-white dark:bg-[#132746] text-[#0F2444] dark:text-[#D9BC78] hover:bg-[#FAF6EC] dark:hover:bg-[#1B3158] font-semibold text-xs transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{tr(lang, 'Keçid', 'Ссылка', 'Link')}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedLibraryItem(item)}
                      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 font-semibold text-[#0F2444] dark:text-[#D9BC78] underline decoration-[#B08D3E] underline-offset-4 hover:decoration-2"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{tr(lang, 'Materialı oxu', 'Читать материал', 'Read material')}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {selectedLibraryItem && (
            <div
              className="fixed inset-0 z-50 bg-[#0F2444]/70 flex items-center justify-center p-4"
              onClick={() => setSelectedLibraryItem(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-w-xl w-full rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#132746] border-t-2 border-t-[#B08D3E] dark:border-t-[#B08D3E] p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="text-xs font-semibold text-[#0F2444] dark:text-[#D9BC78]">
                    {localizeSubject(selectedLibraryItem.subject, lang)} · {selectedLibraryItem.gradeLevel}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedLibraryItem(null)}
                    className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 p-1 rounded-md text-slate-400 hover:text-slate-700"
                    aria-label={t('closeBtn')}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="font-['Source_Serif_4',Georgia,serif] text-xl font-bold">
                  {selectedLibraryItem.title}
                </h3>
                <div className="rounded-md bg-[#F7F8FA] dark:bg-[#0F2444] p-4 text-sm whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-200">
                  {selectedLibraryItem.contentPreview}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E6E9F0] dark:border-[#2A3D60]">
                  {selectedLibraryItem.attachmentFileId && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          downloadProtectedFile(
                            selectedLibraryItem.attachmentFileId!,
                            selectedLibraryItem.attachmentFileName || `${selectedLibraryItem.title}.pdf`,
                            { inline: true }
                          )
                        }
                        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#1B3158] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#1B3158] transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{tr(lang, 'Faylı aç', 'Открыть файл', 'Open file')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadProtectedFile(
                            selectedLibraryItem.attachmentFileId!,
                            selectedLibraryItem.attachmentFileName || `${selectedLibraryItem.title}.pdf`
                          )
                        }
                        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F2444] dark:bg-[#B08D3E] text-white dark:text-[#0F2444] hover:bg-[#1B355E] dark:hover:bg-[#C4A256] text-xs font-semibold transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{tr(lang, 'Faylı endir', 'Скачать файл', 'Download file')}</span>
                      </button>
                    </>
                  )}
                  {selectedLibraryItem.externalUrl && (
                    <a
                      href={selectedLibraryItem.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] bg-white dark:bg-[#1B3158] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-[#1B3158] transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{tr(lang, 'Keçidə get', 'Открыть ссылку', 'Open link')}</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedLibraryItem(null)}
                    className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D3E] focus-visible:ring-offset-1 px-4 py-2 rounded-md border border-[#D9DEE8] dark:border-[#2A3D60] text-xs font-semibold text-[#5A6579] dark:text-slate-400 hover:bg-[#EDF0F5] dark:hover:bg-[#1B3158] transition-colors"
                  >
                    {t('closeBtn')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Suspense fallback={<PanelLoaderFallback />}>


        {/* ŞƏXSİ DƏRS PLANLAYICI */}
        {activeTab === 'studyPlanner' && <StudentStudyPlanner />}

        {/* TƏRİF, İNTİZAM VƏ PORTFEL */}
        {activeTab === 'portfolio' && (
          <StudentPortfolioPanel onOpenTranscript={() => setTranscriptOpen(true)} />
        )}

        {/* 8. ONLINE EXAM & TEST CENTER */}
        {activeTab === 'quiz' && <QuizCenter mode="student" />}

        {/* 9. REAL-TIME MESSAGING */}
        {activeTab === 'chat' && <MessagingCenter />}

        {/* PRINTABLE OFFICIAL TRANSCRIPT MODAL */}
        {transcriptOpen && currentUser && (
          <TranscriptModal
            student={currentUser}
            onClose={() => setTranscriptOpen(false)}
          />
        )}
      </Suspense>
    </DashboardShell>
  );
};
