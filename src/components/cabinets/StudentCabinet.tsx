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
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { GradeRecord, LibraryResource } from '../../types/school';
import { AppLanguage } from '../../i18n/translations';
import { lazyWithRetry, PanelLoaderFallback } from '../../utils/lazyWithRetry';

const MessagingCenter = lazyWithRetry(() => import('../MessagingCenter').then((m) => ({ default: m.MessagingCenter })));
const OlympiadStemLeague = lazyWithRetry(() => import('../OlympiadStemLeague').then((m) => ({ default: m.OlympiadStemLeague })));
const QuizCenter = lazyWithRetry(() => import('../QuizCenter').then((m) => ({ default: m.QuizCenter })));
const DimScoreSimulator = lazyWithRetry(() => import('../DimScoreSimulator').then((m) => ({ default: m.DimScoreSimulator })));
const TranscriptModal = lazyWithRetry(() => import('../TranscriptModal').then((m) => ({ default: m.TranscriptModal })));
const StudentPortfolioPanel = lazyWithRetry(() => import('../student/StudentPortfolioPanel').then((m) => ({ default: m.StudentPortfolioPanel })));
const StudentStudyPlanner = lazyWithRetry(() => import('../student/StudentStudyPlanner').then((m) => ({ default: m.StudentStudyPlanner })));
import {
  calculateKsqAverage,
  calculateRequiredBsq,
  calculateSemesterScore,
  calculateStudentGPA,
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
    <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
      <td className="py-3.5 px-5 font-semibold text-[#0F172A] dark:text-white">
        {localizeSubject(rec.subject, lang)}
      </td>
      <td className="py-3.5 px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {rec.dailyGrades.length === 0 ? (
            <span className="text-xs text-slate-400">—</span>
          ) : (
            rec.dailyGrades.map((dg) => (
              <span
                key={dg.id}
                title={`${dg.date}${dg.note ? ` · ${dg.note}` : ''}`}
                className={`w-7 h-7 rounded-lg border font-mono tabular-nums text-xs font-bold inline-flex items-center justify-center ${getGradeColorClasses(
                  dg.value
                )}`}
              >
                {dg.value}
              </span>
            ))
          )}
        </div>
      </td>
      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
        {rec.ksq.length > 0 ? rec.ksq.join(' · ') : '—'}
      </td>
      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium">
        {ksqAvg !== null ? ksqAvg.toFixed(1) : '—'}
      </td>
      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium">
        {rec.bsq !== null ? rec.bsq : tr(lang, 'Gözlənilir', 'Ожидается', 'Pending')}
      </td>
      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold">
        {semScore !== null ? semScore.toFixed(1) : '—'}
      </td>
      <td className="py-3.5 px-4 text-center">
        {final5 !== null ? (
          <span
            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border font-mono tabular-nums text-sm font-bold ${getGradeColorClasses(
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
          className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap"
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
    { id: 'schedule', label: t('tabSchedule'), icon: Calendar, group: tr(lang, 'Tədris və akademik', 'Учёба и успеваемость', 'Academics & learning') },
    { id: 'journal', label: t('tabJournal'), icon: GraduationCap, group: tr(lang, 'Tədris və akademik', 'Учёба и успеваемость', 'Academics & learning') },
    { id: 'attendance', label: t('tabAttendance'), icon: Clock, group: tr(lang, 'Tədris və akademik', 'Учёба и успеваемость', 'Academics & learning') },
    { id: 'exams', label: t('tabExams'), icon: FileText, group: tr(lang, 'İmtahan və hazırlıq', 'Экзамены и подготовка', 'Exams & prep') },
    { id: 'quiz', label: t('tabQuiz'), icon: Sparkles, group: tr(lang, 'İmtahan və hazırlıq', 'Экзамены и подготовка', 'Exams & prep') },
    { id: 'dimSimulator', label: t('tabDimSimulator'), icon: Target, group: tr(lang, 'İmtahan və hazırlıq', 'Экзамены и подготовка', 'Exams & prep') },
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
    { id: 'league', label: t('tabOlympiadStem'), icon: Trophy, group: tr(lang, 'Nailiyyət və əlaqə', 'Достижения и связь', 'Achievements & contact') },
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

  const gpa = useMemo(() => calculateStudentGPA(studentGrades), [studentGrades]);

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

  const classSubstitutions = useMemo(
    () => state.substitutions.filter((s) => s.classId === classId),
    [state.substitutions, classId]
  );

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
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white">
                {tr(lang, 'Şagird icmalı', 'Обзор ученика', 'Student overview')} · {classObj?.name}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {tr(
                  lang,
                  'Gündəlik dərsləriniz, akademik göstəriciləriniz və qarşıdan gələn imtahanlar',
                  'Ваши уроки на день, академическая успеваемость и предстоящие экзамены',
                  'Your daily lessons, academic metrics, and upcoming exams'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/30 text-[#1E3A8A] dark:text-blue-300 text-xs font-semibold hover:bg-blue-100/70 dark:hover:bg-blue-950/50 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('kioskModeBadge')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTranscriptOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95 transition-opacity"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('transcriptBtn')}</span>
              </button>
            </div>
          </div>

          {/* 3 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {tr(lang, 'Ümumi orta bal (GPA)', 'Средний балл (GPA)', 'Overall GPA')}
              </div>
              <div className="font-mono tabular-nums text-3xl font-bold text-[#1E3A8A] dark:text-blue-400 mt-1.5">
                {gpa > 0 ? gpa.toFixed(2) : '—'}
              </div>
              <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                {tr(lang, '5 ballıq şkala üzrə', 'По 5-балльной шкале', 'On a 5-point scale')}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {tr(lang, 'Bu aykı qayıb sayı', 'Пропуски за месяц', 'Absences this month')}
              </div>
              <div className="font-mono tabular-nums text-3xl font-bold text-[#0F172A] dark:text-white mt-1.5">
                {absencesCount}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {unexcusedCount} {tr(lang, 'üzrsüz', 'неуваж.', 'unexcused')} · {excusedCount}{' '}
                {tr(lang, 'üzrlü', 'уваж.', 'excused')}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {tr(lang, 'Ən yaxın KSQ / BSQ imtahanı', 'Ближайший экзамен МСО / БСО', 'Nearest KSQ / BSQ exam')}
              </div>
              <div className="font-mono tabular-nums text-3xl font-bold text-amber-600 dark:text-amber-400 mt-1.5">
                {nearestExamDays !== null
                  ? `${nearestExamDays} ${tr(lang, 'gün', 'дн.', 'days')}`
                  : tr(lang, 'Yoxdur', 'Нет', 'None')}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                {nearestExam
                  ? `${localizeSubject(nearestExam.subject, lang)} (${nearestExam.type})`
                  : tr(lang, 'Planlaşdırılmayıb', 'Не запланировано', 'Not scheduled')}
              </div>
            </div>
          </div>

          {/* Today's schedule + Subject Performance Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h2 className="font-display font-bold text-base">
                  {tr(lang, 'Bugünkü dərslər', 'Уроки сегодня', "Today's lessons")} ({localizeDay(todayDayName, lang)})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                >
                  {tr(lang, 'Tam cədvəl', 'Всё расписание', 'Full schedule')}
                </button>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {todayLessons.map((lesson) => {
                  const bell = state.bellSchedule.find((b) => b.period === lesson.period);
                  const isCurrent = bellStatus.currentPeriod === lesson.period;
                  return (
                    <div
                      key={lesson.id}
                      className={`px-5 py-3 flex items-center justify-between gap-3 ${
                        isCurrent ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0 ${
                            isCurrent
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {lesson.period}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">
                            {localizeSubject(lesson.subject, lang)}
                            {isCurrent && (
                              <span className="ml-2 text-[11px] font-semibold text-[#2563EB] dark:text-blue-400">
                                · {tr(lang, 'Hazırda gedir', 'Идёт сейчас', 'In progress')}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {lesson.teacherName}
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        <div>{bell ? `${bell.start}` : ''}</div>
                        <div>{tr(lang, 'Otaq', 'Каб.', 'Room')} {lesson.room}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Subject Performance Visual Chart */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-display font-bold text-base">
                    {tr(lang, 'Fənlər üzrə müvəffəqiyyət diaqramı', 'Диаграмма успеваемости по предметам', 'Subject performance chart')}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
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
                  className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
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
                      ? 'bg-[#2563EB]'
                      : grade5 === 3
                      ? 'bg-amber-500'
                      : 'bg-rose-500';
                  return (
                    <div key={rec.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-[#0F172A] dark:text-slate-200">
                          {localizeSubject(rec.subject, lang)}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                          {sem.toFixed(1)} {tr(lang, 'bal', 'б.', 'pts')} · {tr(lang, 'Qiymət:', 'Оценка:', 'Grade:')} {grade5}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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
      {activeTab === 'schedule' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold">
              {tr(lang, 'Həftəlik dərs cədvəli', 'Недельное расписание уроков', 'Weekly timetable')} · {classObj?.name}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {tr(
                lang,
                'Bazar ertəsi – Şənbə günləri üzrə fənlər, müəllimlər və sinif otaqları',
                'Предметы, учителя и кабинеты с понедельника по субботу',
                'Subjects, teachers, and classrooms from Monday to Saturday'
              )}
            </p>
          </div>

          {classSubstitutions.length > 0 && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-2">
              <div className="font-display font-bold text-sm text-amber-900 dark:text-amber-200">
                {tr(lang, 'Sinifiniz üzrə müəllim əvəzetmələri', 'Замены учителей в вашем классе', 'Teacher substitutions for your class')}
              </div>
              <div className="divide-y divide-amber-200/70 dark:divide-amber-800/60 text-xs">
                {classSubstitutions.map((sub) => (
                  <div key={sub.id} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong className="font-mono">{sub.date}</strong> · {sub.period}
                      {tr(lang, '-ci dərs', '-й урок', 'th period')} ({localizeSubject(sub.subject, lang)})
                    </span>
                    <span>
                      {sub.absentTeacherName} →{' '}
                      <strong className="text-emerald-700 dark:text-emerald-300">{sub.substituteTeacherName}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {DAYS_OF_WEEK.map((day) => {
              const list = state.timetables
                .filter((t) => t.classId === classId && t.day === day)
                .sort((a, b) => a.period - b.period);
              return (
                <div
                  key={day}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 font-display font-bold">
                    {localizeDay(day, lang)}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {list.map((slot) => {
                      const bell = state.bellSchedule.find((b) => b.period === slot.period);
                      return (
                        <div
                          key={slot.id}
                          className="px-5 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-lg bg-blue-500/10 text-[#2563EB] dark:text-blue-400 font-mono tabular-nums text-xs font-bold flex items-center justify-center shrink-0">
                              {slot.period}
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-sm truncate">
                                {localizeSubject(slot.subject, lang)}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {slot.teacherName}
                              </div>
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums text-xs text-slate-500 shrink-0">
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
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">
                {tr(lang, 'Elektron jurnal və qiymət hesablayıcı', 'Электронный журнал и калькулятор оценок', 'Electronic journal & grade calculator')}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {tr(
                  lang,
                  'Rəsmi formula: Yarımillik bal = (KSQ ədədi ortası × 40%) + (BSQ × 60%)',
                  'Официальная формула: Полугодовой балл = (среднее МСО × 40%) + (БСО × 60%)',
                  'Official formula: Semester score = (KSQ average × 40%) + (BSQ × 60%)'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={journalSearch}
                  onChange={(e) => setJournalSearch(e.target.value)}
                  placeholder={tr(lang, 'Fənn axtar...', 'Поиск предмета...', 'Search subject...')}
                  className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44"
                />
              </div>
              <button
                type="button"
                onClick={() => setTranscriptOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95 transition-opacity self-start sm:self-auto shrink-0"
              >
                <Printer className="w-4 h-4" />
                <span>{t('transcriptBtn')}</span>
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3.5 px-5">{tr(lang, 'Fənn', 'Предмет', 'Subject')}</th>
                  <th className="py-3.5 px-4">{tr(lang, 'Gündəlik qiymətlər', 'Текущие оценки', 'Daily grades')}</th>
                  <th className="py-3.5 px-4">{tr(lang, 'KSQ balları', 'Баллы МСО', 'KSQ scores')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'KSQ orta', 'Сред. МСО', 'KSQ avg')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'BSQ', 'БСО', 'BSQ')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'Yarımillik bal', 'Полугодовой балл', 'Semester score')}</th>
                  <th className="py-3.5 px-4 text-center">{tr(lang, 'Qiymət', 'Оценка', 'Grade')}</th>
                  <th className="py-3.5 px-4 text-right">{tr(lang, 'Sınaq', 'Расчёт', 'Try')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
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
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-[#2563EB] dark:text-blue-400 flex items-center justify-center">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg">
                  {tr(lang, 'İnteraktiv qiymət sınaq kalkulyatoru', 'Интерактивный калькулятор оценок', 'Interactive grade trial calculator')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {tr(
                    lang,
                    '"Hansı BSQ balını alsam yarımillik 5 çıxar?" — KSQ və BSQ ballarınızı yazaraq dərhal yoxlayın',
                    '«Сколько баллов БСО нужно для оценки 5?» — введите баллы МСО и БСО и сразу проверьте',
                    '"What BSQ score do I need for a semester 5?" — enter your KSQ & BSQ scores to check instantly'
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: tr(lang, 'KSQ 1', 'МСО 1', 'KSQ 1'), val: calcKsq1, set: setCalcKsq1 },
                  { label: tr(lang, 'KSQ 2', 'МСО 2', 'KSQ 2'), val: calcKsq2, set: setCalcKsq2 },
                  { label: tr(lang, 'KSQ 3 (opsional)', 'МСО 3 (опц.)', 'KSQ 3 (optional)'), val: calcKsq3, set: setCalcKsq3 },
                  { label: tr(lang, 'BSQ balı (0–100)', 'Балл БСО (0–100)', 'BSQ score (0–100)'), val: calcBsq, set: setCalcBsq },
                ].map((inp) => (
                  <div key={inp.label}>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      {inp.label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={inp.val}
                      onChange={(e) => inp.set(e.target.value)}
                      placeholder="0–100"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>
                ))}
              </div>

              <div className="lg:col-span-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-300">
                    {tr(lang, 'Hesablanan yarımillik bal:', 'Расчётный полугодовой балл:', 'Calculated semester score:')}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-lg text-[#0F172A] dark:text-white">
                    {calcSemester !== null ? `${calcSemester.toFixed(1)} / 100` : '—'}
                    {calcFinalGrade !== null && ` (${tr(lang, 'Qiymət:', 'Оценка:', 'Grade:')} ${calcFinalGrade})`}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1 pt-1 border-t border-slate-200/70 dark:border-slate-700">
                  <div>
                    • {tr(lang, 'Yarımillik', 'Полугодовая', 'Semester')}{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      5 (81+ {tr(lang, 'bal', 'б.', 'pts')})
                    </strong>{' '}
                    {tr(lang, 'üçün lazım olan min. BSQ:', '— мин. балл БСО:', 'min. BSQ needed:')}{' '}
                    <span className="font-mono tabular-nums font-bold">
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
                    <strong className="text-blue-600 dark:text-blue-400">
                      4 (61+ {tr(lang, 'bal', 'б.', 'pts')})
                    </strong>{' '}
                    {tr(lang, 'üçün lazım olan min. BSQ:', '— мин. балл БСО:', 'min. BSQ needed:')}{' '}
                    <span className="font-mono tabular-nums font-bold">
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
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold">
              {tr(lang, 'Davamiyyət jurnalı', 'Журнал посещаемости', 'Attendance log')}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {tr(
                lang,
                'Aylıq iştirak, üzrlü və üzrsüz qayıblar üzrə ətraflı hesabat',
                'Подробный отчёт по присутствию, уважительным и неуважительным пропускам',
                'Detailed monthly report of attendance, excused, and unexcused absences'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500">
                {tr(lang, 'İştirak edilib', 'Присутствовал', 'Present')}
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {presentCount} {tr(lang, 'dərs', 'ур.', 'lessons')}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500">
                {tr(lang, 'Üzrsüz qayıb', 'Неуваж. пропуск', 'Unexcused absence')}
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                {unexcusedCount} {tr(lang, 'dərs', 'ур.', 'lessons')}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500">
                {tr(lang, 'Üzrlü qayıb', 'Уваж. пропуск', 'Excused absence')}
              </div>
              <div className="font-mono tabular-nums text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {excusedCount} {tr(lang, 'dərs', 'ур.', 'lessons')}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <span className="font-display font-bold">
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
                    className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs w-40"
                  />
                </div>
                <select
                  value={attFilter}
                  onChange={(e) =>
                    setAttFilter(e.target.value as 'ALL' | 'present' | 'absent' | 'excused')
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
                >
                  <option value="ALL">{tr(lang, 'Bütün statuslar', 'Все статусы', 'All statuses')}</option>
                  <option value="present">{tr(lang, 'İştirak edir', 'Присутствует', 'Present')}</option>
                  <option value="absent">{tr(lang, 'Üzrsüz qayıb', 'Неуважительный', 'Unexcused')}</option>
                  <option value="excused">{tr(lang, 'Üzrlü qayıb', 'Уважительный', 'Excused')}</option>
                </select>
              </div>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredAttendance.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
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
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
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
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">
                {tr(lang, 'Qarşıdan gələn imtahanlar (KSQ / BSQ)', 'Предстоящие экзамены (МСО / БСО)', 'Upcoming exams (KSQ / BSQ)')}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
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
                  className="pl-8 pr-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-40"
                />
              </div>
              <select
                value={examTypeFilter}
                onChange={(e) => setExamTypeFilter(e.target.value as 'ALL' | 'KSQ' | 'BSQ')}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="ALL">KSQ + BSQ</option>
                <option value="KSQ">{tr(lang, 'Yalnız KSQ', 'Только МСО', 'KSQ only')}</option>
                <option value="BSQ">{tr(lang, 'Yalnız BSQ', 'Только БСО', 'BSQ only')}</option>
              </select>
              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95 transition-opacity self-start sm:self-auto shrink-0"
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
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                      <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                        {ex.type} · {localizeSubject(ex.subject, lang)}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400">
                        {daysLeft} {tr(lang, 'gün qalıb', 'дн. осталось', 'days left')}
                      </span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-[#0F172A] dark:text-white">
                      {ex.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                      {tr(lang, 'Mövzular:', 'Темы:', 'Topics:')} {ex.topics}
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono tabular-nums text-slate-500">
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
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold">
                {tr(lang, 'Ev tapşırıqları', 'Домашние задания', 'Homework')}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {tr(
                  lang,
                  'Tamamladığınız tapşırıqları işarələyin — status yaddaşda saxlanılır',
                  'Отмечайте выполненные задания — статус сохраняется',
                  'Mark completed tasks — status is saved automatically'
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
                  className="pl-8 pr-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-44"
                />
              </div>
              <select
                value={hwStatusFilter}
                onChange={(e) => setHwStatusFilter(e.target.value as 'ALL' | 'pending' | 'done')}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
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
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                          {localizeSubject(hw.subject, lang)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{hw.teacherName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {tr(lang, 'Son təhvil:', 'Сдать до:', 'Due:')} {hw.dueDate}
                        </span>
                        {hw.requiresFileSubmission && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/10 text-[#1E3A8A] dark:text-blue-300 font-semibold text-[11px]">
                            <Upload className="w-3 h-3" />
                            <span>{tr(lang, 'Fayl təhvili', 'С файлом', 'File submission')}</span>
                          </span>
                        )}
                      </div>
                      <h3
                        className={`font-display font-bold text-base ${
                          isDone ? 'line-through text-slate-400' : ''
                        }`}
                      >
                        {hw.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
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
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30 text-xs font-semibold text-[#1E3A8A] dark:text-blue-300 hover:bg-blue-100/70 dark:hover:bg-blue-950/50 transition-colors"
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
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isDone
                            ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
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
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 space-y-3">
                      {submission && (
                        <div className="space-y-2 pb-3 border-b border-slate-200/70 dark:border-slate-800">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  downloadProtectedFile(submission.fileId, submission.fileName)
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#1E3A8A] dark:text-blue-300"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span className="truncate max-w-[200px]">{submission.fileName}</span>
                                <span className="text-[10px] font-mono text-slate-400">
                                  (
                                  {submission.sizeBytes >= 1024 * 1024
                                    ? `${(submission.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                                    : `${Math.max(1, Math.round(submission.sizeBytes / 1024))} KB`}
                                  )
                                </span>
                              </button>
                              <span className="text-[11px] font-mono text-slate-400">
                                {submission.submittedAt}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              {submission.grade !== null && submission.grade !== undefined && (
                                <span className="px-2.5 py-1 rounded-lg bg-blue-500/12 text-[#1E3A8A] dark:text-blue-300 font-mono font-bold text-xs">
                                  {tr(lang, 'Qiymət:', 'Оценка:', 'Grade:')} {submission.grade}/100
                                </span>
                              )}
                              <span
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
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
                            <div className="text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-slate-700 dark:text-slate-200">
                              <span className="font-semibold text-[#2563EB] dark:text-blue-400">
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
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <label
                          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
                            isUploadingThis
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 cursor-not-allowed'
                              : 'bg-[#1E3A8A] dark:bg-[#2563EB] hover:bg-[#1E40AF] text-white'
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
                            className="hidden"
                          />
                        </label>
                      </div>
                      <p className="text-[11px] text-slate-400">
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
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold">
                {tr(lang, 'Rəqəmsal kitabxana', 'Цифровая библиотека', 'Digital library')}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {tr(
                  lang,
                  'Fənlər üzrə elektron dərs vəsaitləri, konspektlər və olimpiada materialları',
                  'Электронные учебные пособия, конспекты и олимпиадные материалы по предметам',
                  'Electronic study guides, summaries, and olympiad resources by subject'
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
                  className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-40"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {librarySubjects.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setLibSubjectFilter(sub)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      libSubjectFilter === sub
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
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
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                    <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                      {localizeSubject(item.subject, lang)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{localizeLibraryType(item.type, lang)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.pagesOrDuration}</span>
                  </div>
                  <h3 className="font-display font-bold text-lg">{item.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
                    {item.summary}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="text-slate-500">{tr(lang, 'Müəllif:', 'Автор:', 'Author:')} {item.author}</span>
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 font-semibold text-xs transition-colors"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/80 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 font-semibold text-xs transition-colors"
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
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/80 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 font-semibold text-xs transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{tr(lang, 'Keçid', 'Ссылка', 'Link')}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedLibraryItem(item)}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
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
              className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
              onClick={() => setSelectedLibraryItem(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-w-xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                    {localizeSubject(selectedLibraryItem.subject, lang)} · {selectedLibraryItem.gradeLevel}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedLibraryItem(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                    aria-label={t('closeBtn')}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="font-display text-xl font-bold">
                  {selectedLibraryItem.title}
                </h3>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-4 text-sm whitespace-pre-line leading-relaxed font-mono text-slate-700 dark:text-slate-200">
                  {selectedLibraryItem.contentPreview}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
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
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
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
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95 transition-opacity"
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
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{tr(lang, 'Keçidə get', 'Открыть ссылку', 'Open link')}</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedLibraryItem(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
        {/* DİM BAL SİMULYATORU */}
        {activeTab === 'dimSimulator' && <DimScoreSimulator />}

        {/* ŞƏXSİ DƏRS PLANLAYICI */}
        {activeTab === 'studyPlanner' && <StudentStudyPlanner />}

        {/* TƏRİF, İNTİZAM VƏ PORTFEL */}
        {activeTab === 'portfolio' && (
          <StudentPortfolioPanel onOpenTranscript={() => setTranscriptOpen(true)} />
        )}

        {/* 8. ONLINE EXAM & TEST CENTER */}
        {activeTab === 'quiz' && <QuizCenter mode="student" />}

        {/* 9. OLYMPIAD & STEM LEAGUE */}
        {activeTab === 'league' && <OlympiadStemLeague mode="student" />}

        {/* 10. REAL-TIME MESSAGING */}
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
