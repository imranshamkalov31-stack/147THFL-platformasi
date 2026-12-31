import React, { Suspense, useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  ClipboardPlus,
  Download,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  KeyRound,
  Library,
  Lock,
  MessageSquare,
  Paperclip,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { AttendanceStatus, GradeRecord, HomeworkSubmissionStatus, SchoolUser } from '../../types/school';
import { AppLanguage } from '../../i18n/translations';
import { lazyWithRetry, PanelLoaderFallback } from '../../utils/lazyWithRetry';

const MessagingCenter = lazyWithRetry(() => import('../MessagingCenter').then((m) => ({ default: m.MessagingCenter })));
const QuizCenter = lazyWithRetry(() => import('../QuizCenter').then((m) => ({ default: m.QuizCenter })));
const TranscriptModal = lazyWithRetry(() => import('../TranscriptModal').then((m) => ({ default: m.TranscriptModal })));
const TeacherAnalyticsDashboard = lazyWithRetry(() => import('../teacher/TeacherAnalyticsDashboard').then((m) => ({ default: m.TeacherAnalyticsDashboard })));
const TeacherScheduleAndSubs = lazyWithRetry(() => import('../teacher/TeacherScheduleAndSubs').then((m) => ({ default: m.TeacherScheduleAndSubs })));
const TeacherApprovalsResources = lazyWithRetry(() => import('../teacher/TeacherApprovalsResources').then((m) => ({ default: m.TeacherApprovalsResources })));
const LibraryManagementPanel = lazyWithRetry(() => import('../library/LibraryManagementPanel').then((m) => ({ default: m.LibraryManagementPanel })));
const DailyDiaryPanel = lazyWithRetry(() => import('../DailyDiaryPanel').then((m) => ({ default: m.DailyDiaryPanel })));
import {
  calculateKsqAverage,
  calculateSemesterScore,
  downloadCSV,
  scoreToFivePointGrade,
} from '../../utils/grading';
import { DashboardShell, SidebarItem } from '../DashboardShell';
import { localizeMessageType, localizeStatus, localizeSubject, tr } from '../../i18n/localize';
import { useCabinetTab } from '../../utils/routes';

interface TeacherCabinetProps {
  onBackHome: () => void;
}

export const TeacherCabinet: React.FC<TeacherCabinetProps> = ({ onBackHome }) => {
  const {
    state,
    currentUser,
    updateKsqBsq,
    saveAttendanceBatch,
    addHomework,
    addExam,
    deleteExam,
    replyParentMessage,
    sendBroadcastToParents,
    uploadSchoolFile,
    downloadProtectedFile,
    reviewHomeworkSubmission,
    changeOwnPassword,
    resetUserPassword,
    showToast,
    lang,
    t,
  } = useSchool();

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

  // Separate KSQ / BSQ grading mode (daily grades live in Gündəlik)
  const [journalMode, setJournalMode] = useState<'ksq' | 'bsq'>('ksq');
  const [selectedKsqSlot, setSelectedKsqSlot] = useState<number>(1);
  const [ksqDrafts, setKsqDrafts] = useState<Record<string, string>>({});
  const [bsqDrafts, setBsqDrafts] = useState<Record<string, string>>({});

  // Attendance state
  const [attDate, setAttDate] = useState('2026-12-09');
  const [attPeriod, setAttPeriod] = useState(1);
  const [attStatuses, setAttStatuses] = useState<Record<string, AttendanceStatus>>({});

  // Homework form & submission review state
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDue, setHwDue] = useState('2026-12-16');
  const [hwRequiresFile, setHwRequiresFile] = useState(true);
  const [hwAttachmentFile, setHwAttachmentFile] = useState<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);
  const [hwAttachmentUploading, setHwAttachmentUploading] = useState(false);
  const [expandedHomeworkId, setExpandedHomeworkId] = useState<string | null>(null);
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { grade: string; feedback: string; saving?: boolean }>
  >({});

  // Exam form
  const [exType, setExType] = useState<'KSQ' | 'BSQ'>('KSQ');
  const [exTitle, setExTitle] = useState('');
  const [exDate, setExDate] = useState('2026-12-18');
  const [exTime, setExTime] = useState('09:50');
  const [exRoom, setExRoom] = useState('204');
  const [exTopics, setExTopics] = useState('');

  // Homeroom broadcast & reply
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [transcriptStudent, setTranscriptStudent] = useState<SchoolUser | null>(null);

  const [journalSearch, setJournalSearch] = useState('');
  const [attSearch, setAttSearch] = useState('');
  const [taskSearch, setTaskSearch] = useState('');

  const [managedClassId, setManagedClassId] = useState<string>(
    () => currentUser?.homeroomClassId || teachingClasses[0]?.id || state.classes[0]?.id || ''
  );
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

  const navItems: SidebarItem[] = [
    { id: 'dashboard', label: tr(lang, 'Müəllim icmalı', 'Обзор учителя', 'Teacher overview'), icon: BarChart3, group: tr(lang, 'Analitika və nəzarət', 'Аналитика и контроль', 'Analytics & oversight') },
    { id: 'diary', label: tr(lang, 'Gündəlik', 'Дневник', 'Daily diary'), icon: BookOpen, group: tr(lang, 'Dərs və qiymətləndirmə', 'Уроки и оценивание', 'Teaching & grading') },
    { id: 'journal', label: tr(lang, 'KSQ / BSQ', 'МСО / БСО', 'KSQ / BSQ'), icon: GraduationCap, group: tr(lang, 'Dərs və qiymətləndirmə', 'Уроки и оценивание', 'Teaching & grading') },
    { id: 'attendance', label: t('tabTeacherAtt'), icon: CheckSquare, group: tr(lang, 'Dərs və qiymətləndirmə', 'Уроки и оценивание', 'Teaching & grading') },
    { id: 'mySchedule', label: tr(lang, 'Şəxsi cədvəlim', 'Моё расписание', 'My timetable'), icon: Calendar, group: tr(lang, 'Dərs və qiymətləndirmə', 'Уроки и оценивание', 'Teaching & grading') },
    { id: 'tasks', label: t('tabTeacherTasks'), icon: ClipboardPlus, group: tr(lang, 'Tapşırıq və təsdiqlər', 'Задания и заявки', 'Tasks & approvals') },
    { id: 'quiz', label: t('tabQuiz'), icon: ClipboardCheck, group: tr(lang, 'Tapşırıq və təsdiqlər', 'Задания и заявки', 'Tasks & approvals') },
    {
      id: 'library',
      label: tr(lang, 'Elektron kitabxana', 'Электронная библиотека', 'Digital library'),
      icon: Library,
      group: tr(lang, 'Tapşırıq və təsdiqlər', 'Задания и заявки', 'Tasks & approvals'),
    },
    { id: 'approvalsResources', label: tr(lang, 'Təsdiq sorğuları', 'Запросы на одобрение', 'Approval requests'), icon: ShieldCheck, group: tr(lang, 'Tapşırıq və təsdiqlər', 'Задания и заявки', 'Tasks & approvals') },
    {
      id: 'homeroom',
      label: tr(lang, 'Sinifim', 'Мой класс', 'My class'),
      icon: Users,
      group: tr(lang, 'Sinif və əlaqə', 'Класс и связь', 'Homeroom & contact'),
      badge: pendingHomeroomMessagesCount,
    },
    { id: 'chat', label: t('tabTeacherChat'), icon: MessageSquare, group: tr(lang, 'Sinif və əlaqə', 'Класс и связь', 'Homeroom & contact') },
    { id: 'security', label: tr(lang, 'Şifrə və təhlükəsizlik', 'Пароль и безопасность', 'Password & security'), icon: KeyRound, group: tr(lang, 'Hesab və təhlükəsizlik', 'Аккаунт и безопасность', 'Account & security') },
  ];

  // Security & Password Change State (Own teacher + Student)
  const [ownCurPwd, setOwnCurPwd] = useState('');
  const [ownNewPwd, setOwnNewPwd] = useState('');
  const [ownConfirmPwd, setOwnConfirmPwd] = useState('');
  const [ownShowPwd, setOwnShowPwd] = useState(false);
  const [ownPwdSaving, setOwnPwdSaving] = useState(false);
  const [ownPwdError, setOwnPwdError] = useState('');
  const [ownPwdSuccess, setOwnPwdSuccess] = useState('');

  const [studentTargetClassId, setStudentTargetClassId] = useState<string>(
    () => teachingClasses[0]?.id || state.classes[0]?.id || ''
  );
  const [studentTargetId, setStudentTargetId] = useState<string>('');
  const [studentNewPwd, setStudentNewPwd] = useState('');
  const [studentConfirmPwd, setStudentConfirmPwd] = useState('');
  const [studentShowPwd, setStudentShowPwd] = useState(false);
  const [studentPwdSaving, setStudentPwdSaving] = useState(false);
  const [studentPwdError, setStudentPwdError] = useState('');
  const [studentPwdSuccess, setStudentPwdSuccess] = useState('');

  const targetClassStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && !u.archived && u.classId === studentTargetClassId),
    [state.users, studentTargetClassId]
  );

  const selectedTargetStudent = useMemo(
    () => targetClassStudents.find((s) => s.id === studentTargetId) || targetClassStudents[0] || null,
    [targetClassStudents, studentTargetId]
  );

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPwdError('');
    setOwnPwdSuccess('');
    if (!ownCurPwd) {
      setOwnPwdError(tr(lang, 'Cari şifrənizi daxil edin.', 'Введите текущий пароль.', 'Please enter your current password.'));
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
      setOwnPwdError(res.error || tr(lang, 'Şifrə dəyişdirilmədi.', 'Не удалось изменить пароль.', 'Password could not be changed.'));
      return;
    }
    setOwnCurPwd('');
    setOwnNewPwd('');
    setOwnConfirmPwd('');
    setOwnPwdSuccess(tr(lang, 'Şifrəniz yeniləndi.', 'Ваш пароль обновлён.', 'Your password has been updated.'));
  };

  const handleChangeStudentPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentPwdError('');
    setStudentPwdSuccess('');
    const target = selectedTargetStudent;
    if (!target) {
      setStudentPwdError(tr(lang, 'Şagird seçilməyib.', 'Ученик не выбран.', 'No student selected.'));
      return;
    }
    if (studentNewPwd.trim().length < 8) {
      setStudentPwdError(tr(lang, 'Şagirdin yeni şifrəsi ən azı 8 simvoldan ibarət olmalıdır.', 'Новый пароль ученика должен содержать минимум 8 символов.', "Student's new password must be at least 8 characters."));
      return;
    }
    if (studentNewPwd.trim() !== studentConfirmPwd.trim()) {
      setStudentPwdError(tr(lang, 'Yeni şifrələr bir-biri ilə uyğun gəlmir.', 'Новые пароли не совпадают.', 'New passwords do not match.'));
      return;
    }
    setStudentPwdSaving(true);
    const res = await resetUserPassword(target.id, studentNewPwd.trim());
    setStudentPwdSaving(false);
    if (!res.ok) {
      setStudentPwdError(res.error || tr(lang, 'Şagird şifrəsi yenilənmədi.', 'Не удалось обновить пароль ученика.', 'Student password could not be updated.'));
      return;
    }
    setStudentNewPwd('');
    setStudentConfirmPwd('');
    setStudentPwdSuccess(
      tr(
        lang,
        `${target.fullName} üçün şifrə yeniləndi.`,
        `Пароль ученика ${target.fullName} обновлён.`,
        `Password updated for ${target.fullName}.`
      )
    );
  };

  const classStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && !u.archived && u.classId === selectedClassId),
    [state.users, selectedClassId]
  );

  const journalFilteredStudents = useMemo(() => {
    const q = journalSearch.trim().toLowerCase();
    return classStudents.filter((s) => !q || s.fullName.toLowerCase().includes(q));
  }, [classStudents, journalSearch]);

  const attFilteredStudents = useMemo(() => {
    const q = attSearch.trim().toLowerCase();
    return classStudents.filter((s) => !q || s.fullName.toLowerCase().includes(q));
  }, [classStudents, attSearch]);

  const classHomeworks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return state.homeworks.filter(
      (h) =>
        h.classId === selectedClassId &&
        (!q ||
          h.title.toLowerCase().includes(q) ||
          h.subject.toLowerCase().includes(q) ||
          localizeSubject(h.subject, lang).toLowerCase().includes(q))
    );
  }, [state.homeworks, selectedClassId, taskSearch, lang]);

  const classExams = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return state.exams
      .filter(
        (ex) =>
          ex.classId === selectedClassId &&
          (!q ||
            ex.title.toLowerCase().includes(q) ||
            ex.subject.toLowerCase().includes(q) ||
            localizeSubject(ex.subject, lang).toLowerCase().includes(q))
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state.exams, selectedClassId, taskSearch, lang]);

  const assignedSubject = currentUser?.role === 'teacher' ? (currentUser.subject || '').trim() : '';
  const subjectOptions = assignedSubject
    ? [assignedSubject]
    : [
        'Riyaziyyat',
        'Fizika',
        'İnformatika',
        'Azərbaycan dili',
        'Kimya',
        'Biologiya',
        'İngilis dili',
        'Tarix',
      ];

  const gradesByStudentForSubject = useMemo(() => {
    const map = new Map<string, GradeRecord>();
    state.grades.forEach((g) => {
      if (g.subject === selectedSubject) {
        map.set(g.studentId, g);
      }
    });
    return map;
  }, [state.grades, selectedSubject]);

  const getKsqDraftKey = useCallback(
    (studentId: string) => `${selectedClassId}:${selectedSubject}:${selectedKsqSlot}:${studentId}`,
    [selectedClassId, selectedSubject, selectedKsqSlot]
  );

  const getBsqDraftKey = useCallback(
    (studentId: string) => `${selectedClassId}:${selectedSubject}:${studentId}`,
    [selectedClassId, selectedSubject]
  );

  const saveSingleKsqScore = useCallback(
    (studentId: string) => {
      const key = getKsqDraftKey(studentId);
      const rec = gradesByStudentForSubject.get(studentId);
      const existingKsq = rec?.ksq || [];
      const existingBsq = rec?.bsq ?? null;
      const raw = (ksqDrafts[key] ?? (existingKsq[selectedKsqSlot - 1] !== undefined ? String(existingKsq[selectedKsqSlot - 1]) : '')).trim();
      if (raw === '') {
        // Clear this slot if it existed
        if (selectedKsqSlot - 1 < existingKsq.length) {
          const next = [...existingKsq];
          next.splice(selectedKsqSlot - 1, 1);
          updateKsqBsq(studentId, selectedClassId, selectedSubject, next, existingBsq);
        }
        setKsqDrafts((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        return;
      }
      const num = Number(raw);
      if (Number.isNaN(num) || num < 0 || num > 100) {
        showToast(tr(lang, 'KSQ balı 0–100 arası olmalıdır.', 'Балл МСО должен быть от 0 до 100.', 'KSQ score must be between 0 and 100.'), 'error');
        return;
      }
      const rounded = Math.round(num);
      const next = [...existingKsq];
      if (selectedKsqSlot - 1 < next.length) {
        next[selectedKsqSlot - 1] = rounded;
      } else {
        next.push(rounded);
      }
      updateKsqBsq(studentId, selectedClassId, selectedSubject, next, existingBsq);
      setKsqDrafts((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    },
    [getKsqDraftKey, gradesByStudentForSubject, ksqDrafts, selectedKsqSlot, updateKsqBsq, selectedClassId, selectedSubject, showToast, lang]
  );

  const removeKsqScore = useCallback(
    (studentId: string, index: number) => {
      const rec = gradesByStudentForSubject.get(studentId);
      if (!rec) return;
      const next = rec.ksq.filter((_, i) => i !== index);
      updateKsqBsq(studentId, selectedClassId, selectedSubject, next, rec.bsq ?? null);
    },
    [gradesByStudentForSubject, updateKsqBsq, selectedClassId, selectedSubject]
  );

  const saveAllKsqDrafts = useCallback(() => {
    let saved = 0;
    journalFilteredStudents.forEach((st) => {
      const key = getKsqDraftKey(st.id);
      if (ksqDrafts[key] !== undefined) {
        saveSingleKsqScore(st.id);
        saved++;
      }
    });
    if (saved === 0) {
      showToast(tr(lang, 'Yadda saxlamaq üçün yeni KSQ balı daxil edin.', 'Введите новый балл МСО для сохранения.', 'Enter a KSQ score to save.'), 'info');
    }
  }, [journalFilteredStudents, getKsqDraftKey, ksqDrafts, saveSingleKsqScore, showToast, lang]);

  const saveSingleBsqScore = useCallback(
    (studentId: string) => {
      const key = getBsqDraftKey(studentId);
      const rec = gradesByStudentForSubject.get(studentId);
      const existingKsq = rec?.ksq || [];
      const existingBsq = rec?.bsq ?? null;
      const raw = (bsqDrafts[key] ?? (existingBsq !== null ? String(existingBsq) : '')).trim();
      if (raw === '') {
        updateKsqBsq(studentId, selectedClassId, selectedSubject, existingKsq, null);
        setBsqDrafts((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        return;
      }
      const num = Number(raw);
      if (Number.isNaN(num) || num < 0 || num > 100) {
        showToast(tr(lang, 'BSQ balı 0–100 arası olmalıdır.', 'Балл БСО должен быть от 0 до 100.', 'BSQ score must be between 0 and 100.'), 'error');
        return;
      }
      updateKsqBsq(studentId, selectedClassId, selectedSubject, existingKsq, Math.round(num));
      setBsqDrafts((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    },
    [getBsqDraftKey, gradesByStudentForSubject, bsqDrafts, updateKsqBsq, selectedClassId, selectedSubject, showToast, lang]
  );

  const saveAllBsqDrafts = useCallback(() => {
    let saved = 0;
    journalFilteredStudents.forEach((st) => {
      const key = getBsqDraftKey(st.id);
      if (bsqDrafts[key] !== undefined) {
        saveSingleBsqScore(st.id);
        saved++;
      }
    });
    if (saved === 0) {
      showToast(tr(lang, 'Yadda saxlamaq üçün yeni BSQ balı daxil edin.', 'Введите новый балл БСО для сохранения.', 'Enter a BSQ score to save.'), 'info');
    }
  }, [journalFilteredStudents, getBsqDraftKey, bsqDrafts, saveSingleBsqScore, showToast, lang]);

  const handleSetAllPresent = () => {
    const map: Record<string, AttendanceStatus> = {};
    classStudents.forEach((s) => {
      map[s.id] = 'present';
    });
    setAttStatuses(map);
  };

  const handleSaveAttendance = () => {
    const entries = classStudents.map((s) => ({
      studentId: s.id,
      status: attStatuses[s.id] || 'present',
    }));
    saveAttendanceBatch(selectedClassId, attDate, attPeriod, selectedSubject, entries);
  };

  const handleHomeworkAttachmentSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setHwAttachmentUploading(true);
    const res = await uploadSchoolFile(file, 'homework_attachment');
    setHwAttachmentUploading(false);
    if (res.ok && res.file) {
      setHwAttachmentFile({
        id: res.file.id,
        fileName: res.file.fileName,
        mimeType: res.file.mimeType,
        sizeBytes: res.file.sizeBytes,
      });
      showToast(tr(lang, 'Tapşırıq faylı əlavə edildi', 'Файл задания прикреплён', 'Assignment file attached'), 'success');
    }
  };

  const handleCreateHomework = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    addHomework({
      classId: selectedClassId,
      subject: selectedSubject,
      title: hwTitle.trim(),
      description:
        hwDesc.trim() ||
        tr(
          lang,
          'Dərslikdəki mövzunu təkrar edin.',
          'Повторите тему по учебнику.',
          'Review the topic in the textbook.'
        ),
      dueDate: hwDue,
      teacherName: currentUser?.fullName || tr(lang, 'Müəllim', 'Учитель', 'Teacher'),
      requiresFileSubmission: hwRequiresFile,
      ...(hwAttachmentFile
        ? {
            attachmentFileId: hwAttachmentFile.id,
            attachmentFileName: hwAttachmentFile.fileName,
            attachmentMimeType: hwAttachmentFile.mimeType,
            attachmentSizeBytes: hwAttachmentFile.sizeBytes,
          }
        : {}),
    });
    setHwTitle('');
    setHwDesc('');
    setHwAttachmentFile(null);
  };

  const handleReviewSubmission = async (
    submissionId: string,
    status: HomeworkSubmissionStatus,
    existingGrade: number | null,
    existingFeedback?: string
  ) => {
    const draft = reviewDrafts[submissionId];
    const gradeRaw = draft?.grade !== undefined ? draft.grade : existingGrade !== null ? String(existingGrade) : '';
    const feedbackVal = draft?.feedback !== undefined ? draft.feedback : existingFeedback || '';
    const parsedGrade =
      gradeRaw.trim() === '' ? null : Math.min(100, Math.max(0, Math.round(Number(gradeRaw))));

    if (gradeRaw.trim() !== '' && Number.isNaN(Number(gradeRaw))) {
      showToast(tr(lang, 'Qiymət düzgün ədəd olmalıdır (0–100).', 'Оценка должна быть числом (0–100).', 'Grade must be a valid number (0–100).'), 'error');
      return;
    }

    setReviewDrafts((prev) => ({
      ...prev,
      [submissionId]: { grade: gradeRaw, feedback: feedbackVal, saving: true },
    }));
    await reviewHomeworkSubmission({
      submissionId,
      status,
      grade: parsedGrade,
      teacherFeedback: feedbackVal.trim() || undefined,
    });
    setReviewDrafts((prev) => ({
      ...prev,
      [submissionId]: { grade: gradeRaw, feedback: feedbackVal, saving: false },
    }));
  };

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!exTitle.trim()) return;
    addExam({
      classId: selectedClassId,
      subject: selectedSubject,
      type: exType,
      title: exTitle.trim(),
      date: exDate,
      time: exTime,
      room: exRoom.trim() || '204',
      topics: exTopics.trim() || tr(lang, 'Cari bölmə üzrə ümumiləşdirici tapşırıqlar', 'Обобщающие задания по текущему разделу', 'Review tasks for the current unit'),
    });
    setExTitle('');
    setExTopics('');
  };

  const [classSearch, setClassSearch] = useState('');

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

  // Homeroom / My Class data (memoized lookups)
  const homeroomClass = useMemo(
    () => state.classes.find((c) => c.id === homeroomClassId),
    [state.classes, homeroomClassId]
  );
  const homeroomStudents = useMemo(
    () => state.users.filter((u) => u.role === 'student' && !u.archived && u.classId === homeroomClassId),
    [state.users, homeroomClassId]
  );
  const parentByStudentId = useMemo(() => {
    const map = new Map<string, SchoolUser>();
    state.users.forEach((u) => {
      if (u.role !== 'parent' || u.archived) return;
      (u.childIds || []).forEach((cid) => map.set(cid, u));
    });
    homeroomStudents.forEach((st) => {
      if (!map.has(st.id) && st.parentId) {
        const p = state.users.find((u) => u.id === st.parentId && !u.archived);
        if (p) map.set(st.id, p);
      }
    });
    return map;
  }, [state.users, homeroomStudents]);
  const filteredHomeroomStudents = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    if (!q) return homeroomStudents;
    return homeroomStudents.filter((st) => {
      const parent = parentByStudentId.get(st.id);
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.email.toLowerCase().includes(q) ||
        (parent?.fullName || '').toLowerCase().includes(q)
      );
    });
  }, [homeroomStudents, classSearch, parentByStudentId]);
  const homeroomMessages = useMemo(
    () => state.messages.filter((m) => m.classId === homeroomClassId || m.recipientTeacherId === currentUser?.id),
    [state.messages, homeroomClassId, currentUser?.id]
  );
  const homeroomStatsMap = useMemo(() => {
    const studentIdSet = new Set(homeroomStudents.map((s) => s.id));
    const attStatsByStudent = new Map<string, { pres: number; abs: number; exc: number }>();

    state.attendance.forEach((a) => {
      if (!studentIdSet.has(a.studentId)) return;
      const stat = attStatsByStudent.get(a.studentId) || { pres: 0, abs: 0, exc: 0 };
      if (a.status === 'present') stat.pres += 1;
      else if (a.status === 'absent') stat.abs += 1;
      else if (a.status === 'excused') stat.exc += 1;
      attStatsByStudent.set(a.studentId, stat);
    });

    const result = new Map<string, { pres: number; abs: number; exc: number }>();
    homeroomStudents.forEach((st) => {
      const att = attStatsByStudent.get(st.id) || { pres: 0, abs: 0, exc: 0 };
      result.set(st.id, att);
    });
    return result;
  }, [homeroomStudents, state.attendance]);

  const classAttendanceRate = useMemo(() => {
    let total = 0;
    let present = 0;
    homeroomStatsMap.forEach((v) => {
      total += v.pres + v.abs + v.exc;
      present += v.pres + v.exc;
    });
    if (total === 0) return 100;
    return Math.round((present / total) * 100);
  }, [homeroomStatsMap]);

  const handleExportHomeroomCSV = () => {
    const rows: string[][] = [
      [
        tr(lang, 'Sinif', 'Класс', 'Class'),
        tr(lang, 'Şagirdin adı soyadı', 'ФИО ученика', 'Student full name'),
        tr(lang, 'İştirak', 'Присутствие', 'Present'),
        tr(lang, 'Üzrsüz qayıb', 'Неуваж. пропуски', 'Unexcused'),
        tr(lang, 'Üzrlü qayıb', 'Уваж. пропуски', 'Excused'),
      ],
    ];
    homeroomStudents.forEach((st) => {
      const atts = state.attendance.filter((a) => a.studentId === st.id);
      const pres = atts.filter((a) => a.status === 'present').length;
      const abs = atts.filter((a) => a.status === 'absent').length;
      const exc = atts.filter((a) => a.status === 'excused').length;
      rows.push([
        homeroomClass?.name || '',
        st.fullName,
        String(pres),
        String(abs),
        String(exc),
      ]);
    });
    downloadCSV(
      `147THFL_${tr(lang, 'Sinif_Hesabati', 'Otchet_Klassa', 'Class_Report')}_${(homeroomClass?.name || 'Class').replace(/\s+/g, '_')}.csv`,
      rows
    );
  };

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastBody.trim()) return;
    sendBroadcastToParents(homeroomClassId, broadcastTitle.trim(), broadcastBody.trim());
    setBroadcastTitle('');
    setBroadcastBody('');
  };

  return (
    <DashboardShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onBackHome={onBackHome}
      onOpenMessagesTab={() => setActiveTab('chat')}
    >
      {/* Class & Subject Selector Bar (shared across Journal, Attendance, Tasks) */}
      {!['dashboard', 'diary', 'mySchedule', 'approvalsResources', 'homeroom', 'quiz', 'chat', 'risk', 'security'].includes(activeTab) && (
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
                    {c.name} ({c.section === 'Az' ? tr(lang, 'Azərbaycan', 'Азерб.', 'Azerbaijani') : tr(lang, 'Rus', 'Русский', 'Russian')})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                {tr(lang, 'Fənn', 'Предмет', 'Subject')}
              </label>
              {assignedSubject ? (
                <div className="px-3.5 py-2 rounded-lg border border-[#DCE1FF] dark:border-indigo-800/50 bg-[#ECEEFF] dark:bg-[#222A42] text-sm font-bold text-[#4656E8] dark:text-indigo-200">
                  {localizeSubject(assignedSubject, lang)}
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

      {/* 0. TEACHER OVERVIEW & ANALYTICS */}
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

      {/* 1. GRADE JOURNAL (SEPARATE DAILY / KSQ / BSQ MODES) */}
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
        <div className="space-y-5">
          <div className="flex flex-col @lg:flex-row @lg:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold">
                {tr(lang, 'KSQ / BSQ qiymətləri', 'Оценки МСО / БСО', 'KSQ / BSQ grades')}
              </h1>
              <p className="text-sm text-[#7A8296] dark:text-slate-300 mt-0.5">
                {journalMode === 'ksq'
                  ? tr(lang, 'KSQ nömrəsini seçib şagirdlərin ballarını ayrı-ayrılıqda yazın.', 'Выберите номер МСО и внесите баллы отдельно.', 'Choose a KSQ slot and enter student scores separately.')
                  : tr(lang, 'BSQ ballarını daxil edin — yarımillik bal avtomatik hesablanır.', 'Введите баллы БСО — полугодовой балл считается автоматически.', 'Enter BSQ scores — semester score calculates automatically.')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Mode Switcher: KSQ | BSQ */}
              <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex items-center p-1 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-[#182032]">
                {(
                  [
                    { id: 'ksq', label: tr(lang, 'KSQ yaz', 'МСО', 'KSQ entry') },
                    { id: 'bsq', label: tr(lang, 'BSQ yaz', 'БСО', 'BSQ entry') },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setJournalMode(tab.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all text-center whitespace-nowrap ${
                      journalMode === tab.id
                        ? 'bg-[#5B6CF9] text-white shadow-xs'
                        : 'text-[#636B82] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('diary')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE1FF] dark:border-indigo-700/40 bg-[#ECEEFF]/60 dark:bg-[#222A42] text-[#4656E8] dark:text-indigo-200 text-xs font-bold hover:bg-[#ECEEFF] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Gündəliyə keç', 'Открыть дневник', 'Open diary')}</span>
              </button>
            </div>
          </div>

          {/* Search & Mode Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-3.5">
            <div className="relative flex-1 min-w-0 w-full sm:min-w-[180px] sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={journalSearch}
                onChange={(e) => setJournalSearch(e.target.value)}
                placeholder={tr(lang, 'Şagird axtar...', 'Поиск ученика...', 'Search student...')}
                className="pl-8 pr-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs w-full"
              />
            </div>

            {journalMode === 'ksq' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 bg-[#F7F8FC] dark:bg-slate-950 p-1 rounded-xl border border-[#E8ECF5] dark:border-slate-700">
                  {[1, 2, 3, 4].map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setSelectedKsqSlot(slot)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                        selectedKsqSlot === slot
                          ? 'bg-[#5B6CF9] text-white'
                          : 'text-[#636B82] dark:text-slate-400 hover:bg-white dark:hover:bg-[#1E273B]'
                      }`}
                    >
                      KSQ {slot}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={saveAllKsqDrafts}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  {tr(lang, 'Hamısını yadda saxla', 'Сохранить все', 'Save all')}
                </button>
              </div>
            )}

            {journalMode === 'bsq' && (
              <button
                type="button"
                onClick={saveAllBsqDrafts}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
              >
                {tr(lang, 'Bütün BSQ-ləri saxla', 'Сохранить все БСО', 'Save all BSQ')}
              </button>
            )}
          </div>

          {/* SEPARATE KSQ ENTRY VIEW */}
          {journalMode === 'ksq' && (
            <div className="space-y-3">
              {journalFilteredStudents.length === 0 ? (
                <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-10 text-center text-sm text-[#7A8296]">
                  {tr(lang, 'Bu sinifdə filtrə uyğun şagird tapılmadı.', 'В этом классе ученики по фильтру не найдены.', 'No matching students found in this class.')}
                </div>
              ) : (
                <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-3">
                  {journalFilteredStudents.map((st) => {
                    const rec = gradesByStudentForSubject.get(st.id);
                    const ksqList = rec?.ksq || [];
                    const ksqAvg = calculateKsqAverage(ksqList);
                    const key = getKsqDraftKey(st.id);
                    const existingSlotVal = ksqList[selectedKsqSlot - 1];
                    const draftVal = ksqDrafts[key];
                    const inputVal =
                      draftVal !== undefined
                        ? draftVal
                        : existingSlotVal !== undefined
                        ? String(existingSlotVal)
                        : '';
                    const isDirty = draftVal !== undefined;

                    return (
                      <div
                        key={st.id}
                        className={`rounded-2xl border p-4 bg-white dark:bg-[#1E273B] space-y-3 transition-colors ${
                          isDirty
                            ? 'border-[#5B6CF9] ring-2 ring-[#5B6CF9]/15'
                            : 'border-[#E8ECF5] dark:border-[#28324A]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#1F2430] dark:text-white truncate">
                              {st.fullName}
                            </div>
                            <div className="text-[11px] text-[#7A8296] dark:text-slate-400 mt-0.5">
                              {tr(lang, 'KSQ orta:', 'Сред. МСО:', 'KSQ avg:')}{' '}
                              <strong className="text-[#1F2430] dark:text-white">
                                {ksqAvg !== null ? ksqAvg.toFixed(1) : '—'}
                              </strong>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <label className="text-[10px] font-bold uppercase text-[#5B6CF9] dark:text-indigo-300 whitespace-nowrap">
                              KSQ {selectedKsqSlot}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={inputVal}
                              onChange={(e) =>
                                setKsqDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveSingleKsqScore(st.id);
                                }
                              }}
                              placeholder="0–100"
                              className="w-20 flex-1 sm:flex-none px-2.5 py-2 rounded-xl border border-[#DCE1FF] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-bold text-center focus:outline-none focus:border-[#5B6CF9]"
                            />
                            <button
                              type="button"
                              onClick={() => saveSingleKsqScore(st.id)}
                              className="px-3.5 py-2 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-xs font-bold transition-colors whitespace-nowrap"
                            >
                              {t('saveBtn')}
                            </button>
                          </div>
                        </div>

                        {/* Existing KSQ Chips */}
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F1F3F8] dark:border-[#28324A]">
                          <span className="text-[11px] font-medium text-[#9AA3B5] mr-1">
                            {tr(lang, 'Yazılmış KSQ:', 'Записанные МСО:', 'Recorded KSQ:')}
                          </span>
                          {ksqList.length === 0 ? (
                            <span className="text-[11px] text-slate-400">
                              {tr(lang, 'Hələ yoxdur', 'Пока нет', 'None yet')}
                            </span>
                          ) : (
                            ksqList.map((score, idx) => (
                              <span
                                key={idx}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-bold ${
                                  idx === selectedKsqSlot - 1
                                    ? 'bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/25 dark:text-indigo-200'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                <span>#{idx + 1}: {score}</span>
                                <button
                                  type="button"
                                  onClick={() => removeKsqScore(st.id, idx)}
                                  title={tr(lang, 'Sil', 'Удалить', 'Remove')}
                                  className="text-slate-400 hover:text-rose-500 transition-colors"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SEPARATE BSQ ENTRY VIEW */}
          {journalMode === 'bsq' && (
            <div className="space-y-3">
              {journalFilteredStudents.length === 0 ? (
                <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-10 text-center text-sm text-[#7A8296]">
                  {tr(lang, 'Bu sinifdə filtrə uyğun şagird tapılmadı.', 'В этом классе ученики по фильтру не найдены.', 'No matching students found in this class.')}
                </div>
              ) : (
                <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-3">
                  {journalFilteredStudents.map((st) => {
                    const rec = gradesByStudentForSubject.get(st.id);
                    const ksqList = rec?.ksq || [];
                    const ksqAvg = calculateKsqAverage(ksqList);
                    const existingBsq = rec?.bsq ?? null;
                    const key = getBsqDraftKey(st.id);
                    const draftVal = bsqDrafts[key];
                    const inputVal =
                      draftVal !== undefined
                        ? draftVal
                        : existingBsq !== null
                        ? String(existingBsq)
                        : '';
                    const isDirty = draftVal !== undefined;
                    const previewBsq =
                      inputVal.trim() !== '' && !Number.isNaN(Number(inputVal))
                        ? Math.min(100, Math.max(0, Number(inputVal)))
                        : null;
                    const semPreview = calculateSemesterScore(ksqList, previewBsq);
                    const final5 = semPreview !== null ? scoreToFivePointGrade(semPreview) : null;

                    return (
                      <div
                        key={st.id}
                        className={`rounded-2xl border p-4 bg-white dark:bg-[#1E273B] space-y-3 transition-colors ${
                          isDirty
                            ? 'border-[#5B6CF9] ring-2 ring-[#5B6CF9]/15'
                            : 'border-[#E8ECF5] dark:border-[#28324A]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-[#1F2430] dark:text-white truncate">
                              {st.fullName}
                            </div>
                            <div className="text-[11px] text-[#7A8296] dark:text-slate-400 mt-0.5">
                              {tr(lang, 'KSQ orta:', 'Сред. МСО:', 'KSQ avg:')}{' '}
                              <strong>{ksqAvg !== null ? ksqAvg.toFixed(1) : '—'}</strong>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={inputVal}
                              onChange={(e) =>
                                setBsqDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveSingleBsqScore(st.id);
                                }
                              }}
                              placeholder="BSQ"
                              className="w-20 flex-1 sm:flex-none px-2.5 py-2 rounded-xl border border-[#DCE1FF] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-bold text-center focus:outline-none focus:border-[#5B6CF9]"
                            />
                            <button
                              type="button"
                              onClick={() => saveSingleBsqScore(st.id)}
                              className="px-3.5 py-2 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-xs font-bold transition-colors whitespace-nowrap"
                            >
                              {t('saveBtn')}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-[#F1F3F8] dark:border-[#28324A] text-xs">
                          <span className="text-[#7A8296] dark:text-slate-400">
                            {tr(lang, 'Yarımillik (0.4×KSQ + 0.6×BSQ):', 'Полугодие:', 'Semester preview:')}
                          </span>
                          {semPreview !== null ? (
                            <span className="font-bold text-[#1F2430] dark:text-white">
                              {semPreview.toFixed(1)} ·{' '}
                              <span className="inline-flex items-center justify-center h-6 w-6 rounded-lg bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/25 dark:text-indigo-200 ml-1">
                                {final5}
                              </span>
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. QUICK ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold">
                {tr(lang, 'Davamiyyət', 'Посещаемость', 'Attendance')}
              </h1>
              <p className="text-sm text-[#7A8296] dark:text-slate-300">
                {tr(
                  lang,
                  'Dərsdə iştirakı qeyd edib yadda saxlayın.',
                  'Отмечайте присутствие учеников и сохраняйте.',
                  'Mark student attendance and save.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
              />
              <select
                value={attPeriod}
                onChange={(e) => setAttPeriod(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs font-semibold"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                  <option key={p} value={p}>
                    {p}{tr(lang, '-ci dərs', '-й урок', 'th period')}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleSetAllPresent}
                className="px-3.5 py-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
              >
                {tr(lang, 'Hamısını iştirak et', 'Отметить всех', 'Mark all present')}
              </button>
              <button
                type="button"
                onClick={handleSaveAttendance}
                className="px-4 py-2 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold"
              >
                {tr(lang, 'Yadda saxla', 'Сохранить', 'Save')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={attSearch}
                onChange={(e) => setAttSearch(e.target.value)}
                placeholder={tr(lang, 'Şagird axtar...', 'Поиск ученика...', 'Search student...')}
                className="pl-8 pr-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs w-52"
              />
            </div>
            <span className="text-xs text-[#7A8296] tabular-nums">
              {tr(lang, 'Göstərilən:', 'Показано:', 'Showing:')} {attFilteredStudents.length} / {classStudents.length}
            </span>
          </div>

          <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] divide-y divide-slate-100 dark:divide-slate-800">
            {attFilteredStudents.map((st) => {
              const current = attStatuses[st.id] || 'present';
              return (
                <div
                  key={st.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <span className="font-semibold text-sm">{st.fullName}</span>
                  <div className="inline-flex items-center gap-1.5">
                    {(
                      [
                        {
                          id: 'present',
                          label: tr(lang, 'İştirak edir', 'Присутствует', 'Present'),
                          cls: 'bg-emerald-600 text-white border-emerald-600',
                        },
                        {
                          id: 'absent',
                          label: tr(lang, 'Qayıb', 'Отсутствует', 'Absent'),
                          cls: 'bg-rose-600 text-white border-rose-600',
                        },
                        {
                          id: 'excused',
                          label: tr(lang, 'Üzrlü', 'Уважит.', 'Excused'),
                          cls: 'bg-amber-500 text-white border-amber-500',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setAttStatuses((prev) => ({ ...prev, [st.id]: opt.id }))
                        }
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                          current === opt.id
                            ? opt.cls
                            : 'border-[#E8ECF5] dark:border-slate-700 text-[#7A8296] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. HOMEWORK & EXAMS */}
      {activeTab === 'tasks' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-5">
            {/* New Homework */}
            <form
              onSubmit={handleCreateHomework}
              className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold">
                {tr(lang, 'Yeni ev tapşırığı təyin et', 'Назначить домашнее задание', 'Assign new homework')}
              </h2>
              <div>
                <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                  {tr(lang, 'Tapşırığın adı', 'Название задания', 'Assignment title')}
                </label>
                <input
                  type="text"
                  required
                  value={hwTitle}
                  onChange={(e) => setHwTitle(e.target.value)}
                  placeholder={tr(lang, 'Məs: kvadrat tənliklər üzrə məşq', 'Напр.: упражнения по квадратным уравнениям', 'e.g. quadratic equations practice')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                  {tr(lang, 'Son təhvil tarixi', 'Срок сдачи', 'Due date')}
                </label>
                <input
                  type="date"
                  required
                  value={hwDue}
                  onChange={(e) => setHwDue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                  {tr(lang, 'Ətraflı izah', 'Подробное описание', 'Detailed instructions')}
                </label>
                <textarea
                  rows={3}
                  value={hwDesc}
                  onChange={(e) => setHwDesc(e.target.value)}
                  placeholder={tr(lang, 'Dərslik səhifəsi və tapşırıq nömrələri...', 'Страница учебника и номера задач...', 'Textbook page and exercise numbers...')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="space-y-2.5 pt-1">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hwRequiresFile}
                    onChange={(e) => setHwRequiresFile(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                  />
                  <span className="text-xs text-slate-700 dark:text-slate-200">
                    <span className="font-semibold block">
                      {tr(
                        lang,
                        'Şagirdlərdən fayl yükləməli təhvil tələb et',
                        'Требовать загрузку файла от учеников',
                        'Require students to upload a file submission'
                      )}
                    </span>
                    <span className="text-xs text-[#7A8296] dark:text-slate-300">
                      {tr(
                        lang,
                        'PDF, DOCX, PPTX, ZIP və ya şəkil (maks. 200 MB) yüklənə bilər.',
                        'Можно загрузить PDF, DOCX, PPTX, ZIP или фото (макс. 200 МБ).',
                        'PDF, DOCX, PPTX, ZIP, or images (max 200 MB) can be uploaded.'
                      )}
                    </span>
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 text-xs font-semibold text-[#5B6CF9] dark:text-blue-300 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors">
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>
                      {hwAttachmentUploading
                        ? tr(lang, 'Fayl yüklənir...', 'Загрузка...', 'Uploading...')
                        : tr(
                            lang,
                            'Tapşırıq faylı əlavə et (istəyə bağlı, maks. 200 MB)',
                            'Прикрепить файл к заданию (макс. 200 МБ)',
                            'Attach reference file (optional, max 200 MB)'
                          )}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.zip,.png,.jpg,.jpeg,.webp"
                      onChange={handleHomeworkAttachmentSelect}
                      disabled={hwAttachmentUploading}
                      className="hidden"
                    />
                  </label>
                  {hwAttachmentFile && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200">
                      <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span className="truncate max-w-[180px]">{hwAttachmentFile.fileName}</span>
                      <button
                        type="button"
                        onClick={() => setHwAttachmentFile(null)}
                        className="text-slate-400 hover:text-rose-500"
                        aria-label={tr(lang, 'Faylı sil', 'Удалить файл', 'Remove file')}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                </div>
              </div>
              <button
                type="submit"
                disabled={hwAttachmentUploading}
                className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white font-semibold text-sm disabled:opacity-60"
              >
                {tr(lang, 'Tapşırığı əlavə et', 'Добавить задание', 'Add assignment')}
              </button>
            </form>

            {/* New KSQ/BSQ Exam */}
            <form
              onSubmit={handleCreateExam}
              className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold">
                {tr(lang, 'Yeni KSQ / BSQ imtahanı təyin et', 'Назначить экзамен МСО / БСО', 'Schedule KSQ / BSQ exam')}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                    {tr(lang, 'İmtahan növü', 'Тип экзамена', 'Exam type')}
                  </label>
                  <select
                    value={exType}
                    onChange={(e) => setExType(e.target.value as 'KSQ' | 'BSQ')}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                  >
                    <option value="KSQ">{tr(lang, 'KSQ (Kiçik summativ)', 'МСО (Малое суммативное)', 'KSQ (Minor summative)')}</option>
                    <option value="BSQ">{tr(lang, 'BSQ (Böyük summativ)', 'БСО (Большое суммативное)', 'BSQ (Major summative)')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                    {tr(lang, 'Otaq nömrəsi', 'Номер кабинета', 'Room number')}
                  </label>
                  <input
                    type="text"
                    value={exRoom}
                    onChange={(e) => setExRoom(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                  {tr(lang, 'İmtahan başlığı', 'Название экзамена', 'Exam title')}
                </label>
                <input
                  type="text"
                  required
                  value={exTitle}
                  onChange={(e) => setExTitle(e.target.value)}
                  placeholder={tr(lang, 'Məs: KSQ №5 — Həndəsi silsilə', 'Напр.: МСО №5 — Геометрическая прогрессия', 'e.g. KSQ #5 — geometric progression')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                    {tr(lang, 'Tarix', 'Дата', 'Date')}
                  </label>
                  <input
                    type="date"
                    required
                    value={exDate}
                    onChange={(e) => setExDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                    {tr(lang, 'Saat', 'Время', 'Time')}
                  </label>
                  <input
                    type="time"
                    required
                    value={exTime}
                    onChange={(e) => setExTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                  {tr(lang, 'Əhatə olunan mövzular', 'Охватываемые темы', 'Covered topics')}
                </label>
                <input
                  type="text"
                  value={exTopics}
                  onChange={(e) => setExTopics(e.target.value)}
                  placeholder={tr(lang, 'Mövzu adları...', 'Темы экзамена...', 'Topic names...')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
              >
                {tr(lang, 'İmtahanı təyin et', 'Назначить экзамен', 'Schedule exam')}
              </button>
            </form>
          </div>

          {/* Class Active Homeworks & KSQ/BSQ Schedule */}
          <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg">
                  {tr(lang, 'Ev tapşırıqları və KSQ/BSQ cədvəli', 'Домашние задания и экзамены МСО/БСО', 'Homework & KSQ/BSQ exams')}
                </h2>
                <p className="text-xs text-[#7A8296] dark:text-slate-300">
                  {tr(lang, 'Seçilmiş sinfin aktiv tapşırıq və imtahanları.', 'Активные задания и экзамены выбранного класса.', 'Active assignments and exams for the selected class.')}
                </p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder={tr(lang, 'Tapşırıq və ya imtahan...', 'Задание или экзамен...', 'Task or exam...')}
                  className="pl-8 pr-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs w-56"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
              <div className="@4xl:col-span-7 space-y-2.5">
                <div className="text-xs font-semibold text-[#7A8296] tracking-wider">
                  {tr(lang, 'Ev tapşırıqları və təhvil yoxlanışı', 'Домашние задания и проверка работ', 'Homework & submission review')} ({classHomeworks.length})
                </div>
                {classHomeworks.length === 0 ? (
                  <p className="text-xs text-[#7A8296] py-4">
                    {tr(lang, 'Bu sinif üçün tapşırıq tapılmadı.', 'Для этого класса заданий не найдено.', 'No assignments found for this class.')}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-[#28324A] rounded-lg">
                    {classHomeworks.map((hw) => {
                      const subs = state.homeworkSubmissions.filter((s) => s.homeworkId === hw.id);
                      const pendingReviewCount = subs.filter((s) => s.status === 'Təhvil verilib').length;
                      const isExpanded = expandedHomeworkId === hw.id;
                      return (
                        <div key={hw.id} className="p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A8296]">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                                {localizeSubject(hw.subject, lang)}
                              </span>
                              {hw.requiresFileSubmission && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/10 text-[#5B6CF9] dark:text-blue-300 font-semibold text-xs">
                                  <Upload className="w-3 h-3" />
                                  <span>{tr(lang, 'Fayl təhvili', 'С файлом', 'File upload')}</span>
                                </span>
                              )}
                            </div>
                            <span className="tabular-nums">
                              {tr(lang, 'Son tarix:', 'Срок:', 'Due:')} {hw.dueDate}
                            </span>
                          </div>
                          <div className="font-semibold text-sm text-[#1F2430] dark:text-white">
                            {hw.title}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#7A8296]">
                              <span>
                                {tr(lang, 'Tamamlayıb:', 'Выполнили:', 'Completed by:')}{' '}
                                <span className="font-semibold">{hw.completedByStudentIds.length}</span>{' '}
                                {tr(lang, 'şagird', 'уч.', 'students')}
                              </span>
                              {hw.attachmentFileId && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadProtectedFile(
                                      hw.attachmentFileId!,
                                      hw.attachmentFileName || 'tapsiriq'
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 hover:underline font-medium"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span className="truncate max-w-[160px]">{hw.attachmentFileName}</span>
                                </button>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedHomeworkId(isExpanded ? null : hw.id)
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                pendingReviewCount > 0
                                  ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25'
                                  : 'border border-[#E8ECF5] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {tr(lang, 'Təhvilləri yoxla', 'Проверить работы', 'Review submissions')} ({subs.length})
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-[#28324A] space-y-3">
                              {subs.length === 0 ? (
                                <div className="text-xs text-[#7A8296] py-2">
                                  {tr(
                                    lang,
                                    'Hələ heç bir şagird bu tapşırıq üzrə fayl təhvil verməyib.',
                                    'Пока никто из учеников не загрузил файл по этому заданию.',
                                    'No student has uploaded a file submission for this assignment yet.'
                                  )}
                                </div>
                              ) : (
                                subs.map((sub) => {
                                  const draft = reviewDrafts[sub.id];
                                  const gradeVal =
                                    draft?.grade !== undefined
                                      ? draft.grade
                                      : sub.grade !== null && sub.grade !== undefined
                                      ? String(sub.grade)
                                      : '';
                                  const feedbackVal =
                                    draft?.feedback !== undefined
                                      ? draft.feedback
                                      : sub.teacherFeedback || '';

                                  return (
                                    <div
                                      key={sub.id}
                                      className="rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 p-3.5 space-y-2.5"
                                    >
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                          <div className="font-semibold text-xs text-[#1F2430] dark:text-white">
                                            {sub.studentName}
                                          </div>
                                          <div className="text-xs text-[#7A8296] dark:text-slate-400">
                                            {sub.submittedAt}
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          {sub.grade !== null && sub.grade !== undefined && (
                                            <span className="px-2 py-0.5 rounded-md bg-blue-500/12 text-[#5B6CF9] dark:text-blue-300 font-bold text-xs">
                                              {sub.grade}/100
                                            </span>
                                          )}
                                          <span
                                            className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                                              sub.status === 'Yoxlanılıb'
                                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                                : sub.status === 'Yenidən işlənməli'
                                                ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                                : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                                            }`}
                                          >
                                            <span>{localizeStatus(sub.status, lang)}</span>
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <button
                                          type="button"
                                          onClick={() => downloadProtectedFile(sub.fileId, sub.fileName)}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#1E273B] border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold text-[#5B6CF9] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800"
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                          <span className="truncate max-w-[200px]">{sub.fileName}</span>
                                          <span className="text-xs text-[#7A8296] dark:text-slate-400">
                                            (
                                            {sub.sizeBytes >= 1024 * 1024
                                              ? `${(sub.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                                              : `${Math.max(1, Math.round(sub.sizeBytes / 1024))} KB`}
                                            )
                                          </span>
                                        </button>
                                      </div>

                                      {sub.studentNote && (
                                        <div className="text-xs text-[#7A8296] dark:text-slate-300 bg-white dark:bg-[#1E273B] rounded-lg px-3 py-2 border border-slate-100 dark:border-[#28324A]">
                                          <span className="font-semibold text-slate-400">
                                            {tr(lang, 'Şagird qeydi:', 'Заметка ученика:', 'Student note:')}{' '}
                                          </span>
                                          {sub.studentNote}
                                        </div>
                                      )}

                                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                                        <div className="sm:col-span-3">
                                          <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={gradeVal}
                                            onChange={(e) =>
                                              setReviewDrafts((prev) => ({
                                                ...prev,
                                                [sub.id]: {
                                                  grade: e.target.value,
                                                  feedback: feedbackVal,
                                                },
                                              }))
                                            }
                                            placeholder={tr(lang, 'Bal (0-100)', 'Балл (0-100)', 'Score (0-100)')}
                                            className="w-full px-2.5 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                                          />
                                        </div>
                                        <div className="sm:col-span-9">
                                          <input
                                            type="text"
                                            value={feedbackVal}
                                            onChange={(e) =>
                                              setReviewDrafts((prev) => ({
                                                ...prev,
                                                [sub.id]: {
                                                  grade: gradeVal,
                                                  feedback: e.target.value,
                                                },
                                              }))
                                            }
                                            placeholder={tr(lang, 'Müəllim rəyi / qeydi...', 'Комментарий учителя...', 'Teacher feedback...')}
                                            className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                                          />
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={draft?.saving}
                                          onClick={() =>
                                            handleReviewSubmission(
                                              sub.id,
                                              'Yoxlanılıb',
                                              sub.grade ?? null,
                                              sub.teacherFeedback
                                            )
                                          }
                                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
                                        >
                                          {tr(lang, 'Yoxlanıldı — təsdiqlə', 'Проверено — принять', 'Approve & grade')}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={draft?.saving}
                                          onClick={() =>
                                            handleReviewSubmission(
                                              sub.id,
                                              'Yenidən işlənməli',
                                              sub.grade ?? null,
                                              sub.teacherFeedback
                                            )
                                          }
                                          className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold disabled:opacity-60"
                                        >
                                          {tr(lang, 'Yenidən işlənməli', 'На доработку', 'Needs revision')}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="@4xl:col-span-5 space-y-2.5">
                <div className="text-xs font-semibold text-[#7A8296] tracking-wider">
                  {tr(lang, 'KSQ / BSQ cədvəli', 'Расписание МСО / БСО', 'KSQ / BSQ schedule')} ({classExams.length})
                </div>
                {classExams.length === 0 ? (
                  <p className="text-xs text-[#7A8296] py-4">
                    {tr(lang, 'Bu sinif üçün planlanmış imtahan yoxdur.', 'Для этого класса экзамены не запланированы.', 'No exams scheduled for this class.')}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-[#28324A] rounded-lg">
                    {classExams.map((ex) => (
                      <div key={ex.id} className="p-3.5 flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            {ex.type} · {localizeSubject(ex.subject, lang)}
                          </div>
                          <div className="font-semibold text-sm">{ex.title}</div>
                          <div className="text-xs text-[#7A8296] tabular-nums">
                            {ex.date} · {ex.time} · {tr(lang, 'Otaq', 'Каб.', 'Room')} {ex.room}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteExam(ex.id)}
                          title={tr(lang, 'İmtahanı sil', 'Удалить экзамен', 'Delete exam')}
                          className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3B. PERSONAL SCHEDULE & SUBSTITUTIONS */}
      {activeTab === 'mySchedule' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <TeacherScheduleAndSubs />
        </Suspense>
      )}

      {/* 3C. DIRECTOR APPROVAL REQUESTS & ROOM BOOKINGS */}
      {activeTab === 'approvalsResources' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <TeacherApprovalsResources />
        </Suspense>
      )}

      {/* 4. MY CLASS / HOMEROOM MANAGEMENT SECTION */}
      {activeTab === 'homeroom' && (
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold text-[#1F2430] dark:text-white">
                  {tr(lang, 'Sinifim', 'Мой класс', 'My class')} · {homeroomClass?.name || '—'}
                </h1>
                {homeroomClassId === currentUser?.homeroomClassId && (
                  <span className="px-2.5 py-0.5 rounded-xl bg-[#ECEEFF] dark:bg-[#5B6CF9]/20 text-[#4656E8] dark:text-indigo-200 text-[11px] font-bold">
                    {tr(lang, 'Sinif rəhbəri', 'Классный руководитель', 'Homeroom')}
                  </span>
                )}
              </div>
              <p className="text-sm text-[#7A8296] dark:text-slate-300">
                {tr(
                  lang,
                  'Şagird siyahısı, valideyn əlaqələri, davamiyyət nəzarəti və sinif bildirişlərini bir yerdən idarə edin.',
                  'Управляйте списком учеников, контактами родителей, посещаемостью и уведомлениями класса.',
                  'Manage students, parent contacts, attendance, and class notices in one place.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {manageableClasses.length > 1 && (
                <select
                  value={homeroomClassId}
                  onChange={(e) => setManagedClassId(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-sm font-semibold text-[#1F2430] dark:text-white"
                >
                  {manageableClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                      {cls.id === currentUser?.homeroomClassId
                        ? ` (${tr(lang, 'Rəhbər olduğum', 'Мой класс', 'Homeroom')})`
                        : ''}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={handleExportHomeroomCSV}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>{tr(lang, 'Hesabat (CSV)', 'Отчёт (CSV)', 'Export CSV')}</span>
              </button>
            </div>
          </div>

          {/* Class Summary KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
              <div className="text-xs font-semibold text-[#7A8296] dark:text-slate-400">
                {tr(lang, 'Şagird sayı', 'Учеников', 'Students')}
              </div>
              <div className="font-display text-2xl font-extrabold text-[#1F2430] dark:text-white mt-1 tabular-nums">
                {homeroomStudents.length}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
              <div className="text-xs font-semibold text-[#7A8296] dark:text-slate-400">
                {tr(lang, 'Otaq / Bölmə', 'Кабинет / Сектор', 'Room / Section')}
              </div>
              <div className="font-display text-xl font-extrabold text-[#1F2430] dark:text-white mt-1">
                {homeroomClass?.room || '—'} · {homeroomClass?.section || 'Az'}
              </div>
            </div>
            <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
              <div className="text-xs font-semibold text-[#7A8296] dark:text-slate-400">
                {tr(lang, 'Davamiyyət faizi', 'Посещаемость', 'Attendance rate')}
              </div>
              <div className="font-display text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {classAttendanceRate}%
              </div>
            </div>
            <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-4">
              <div className="text-xs font-semibold text-[#7A8296] dark:text-slate-400">
                {tr(lang, 'Gözləyən müraciətlər', 'Ожидают ответа', 'Pending requests')}
              </div>
              <div className="font-display text-2xl font-extrabold text-[#5B6CF9] dark:text-indigo-300 mt-1 tabular-nums">
                {pendingHomeroomMessagesCount}
              </div>
            </div>
          </div>

          {/* Quick Class Management Shortcuts */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { tab: 'diary', label: tr(lang, 'Gündəlik yaz', 'Открыть дневник', 'Open diary'), icon: BookOpen },
              { tab: 'journal', label: tr(lang, 'KSQ / BSQ yaz', 'МСО / БСО', 'KSQ / BSQ'), icon: GraduationCap },
              { tab: 'attendance', label: tr(lang, 'Davamiyyət yaz', 'Отметить посещаемость', 'Take attendance'), icon: CheckSquare },
              { tab: 'tasks', label: tr(lang, 'Tapşırıq və imtahan', 'Задания и экзамены', 'Tasks & exams'), icon: ClipboardPlus },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.tab}
                  type="button"
                  onClick={() => {
                    if (homeroomClassId) setSelectedClassId(homeroomClassId);
                    setActiveTab(action.tab);
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] hover:border-[#5B6CF9] hover:text-[#5B6CF9] dark:hover:text-indigo-300 text-xs font-semibold text-[#1F2430] dark:text-slate-200 transition-colors"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{action.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
            {/* Student Management Table */}
            <div className="@4xl:col-span-7 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 dark:border-[#28324A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="font-display font-bold">
                  {tr(lang, 'Sinif şagirdləri və valideynlər', 'Ученики класса и родители', 'Class roster & parents')} ({filteredHomeroomStudents.length})
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#9AA3B5] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={classSearch}
                    onChange={(e) => setClassSearch(e.target.value)}
                    placeholder={tr(lang, 'Şagird və ya valideyn axtar...', 'Поиск ученика или родителя...', 'Search student or parent...')}
                    className="w-full sm:w-56 pl-8 pr-3 py-1.5 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[520px]">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-[#28324A] text-xs text-[#7A8296]">
                      <th className="py-3 px-5">{tr(lang, 'Şagird', 'Ученик', 'Student')}</th>
                      <th className="py-3 px-4">{tr(lang, 'Valideyn əlaqəsi', 'Контакт родителя', 'Parent contact')}</th>
                      <th className="py-3 px-4 text-right">{tr(lang, 'Qayıb', 'Пропуски', 'Absences')}</th>
                      <th className="py-3 px-4 text-right">{tr(lang, 'Əməliyyat', 'Действия', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredHomeroomStudents.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-xs text-[#7A8296]">
                          {tr(lang, 'Uyğun şagird tapılmadı.', 'Ученики не найдены.', 'No matching students found.')}
                        </td>
                      </tr>
                    ) : (
                      filteredHomeroomStudents.map((st) => {
                        const stats = homeroomStatsMap.get(st.id) || { pres: 0, abs: 0, exc: 0 };
                        const parent = parentByStudentId.get(st.id);
                        return (
                          <tr key={st.id} className="hover:bg-[#F7F8FC]/60 dark:hover:bg-slate-800/30">
                            <td className="py-3 px-5">
                              <div className="font-semibold text-[#1F2430] dark:text-white">{st.fullName}</div>
                              <div className="text-[11px] text-[#7A8296] dark:text-slate-400">{st.phone || st.email}</div>
                            </td>
                            <td className="py-3 px-4">
                              {parent ? (
                                <div>
                                  <div className="text-xs font-semibold text-[#1F2430] dark:text-slate-200">{parent.fullName}</div>
                                  <div className="text-[11px] text-[#7A8296] dark:text-slate-400">{parent.phone || parent.email}</div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#9AA3B5]">{tr(lang, 'Təyin edilməyib', 'Не указан', 'Not assigned')}</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right tabular-nums text-xs">
                              <span className={stats.abs > 0 ? 'font-bold text-rose-600 dark:text-rose-400' : ''}>{stats.abs}</span>
                              {' / '}
                              <span className="text-[#7A8296]">{stats.exc}</span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('chat')}
                                  title={tr(lang, 'Yazışma', 'Сообщение', 'Message')}
                                  className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-[#5B6CF9] hover:bg-[#ECEEFF] dark:hover:bg-slate-800 transition-colors"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTranscriptStudent(st)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold text-[#5B6CF9] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>PDF</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Broadcast to Parents */}
            <form
              onSubmit={handleSendBroadcast}
              className="@4xl:col-span-5 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4"
            >
              <h2 className="font-display font-bold text-base">
                {tr(lang, 'Sinif valideynlərinə bildiriş göndər', 'Отправить уведомление родителям класса', 'Send notice to class parents')}
              </h2>
              <input
                type="text"
                required
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                placeholder={tr(lang, 'Bildiriş başlığı (məs: valideyn iclası)', 'Заголовок (напр.: родительское собрание)', 'Notice title (e.g. parent meeting)')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
              <textarea
                rows={4}
                required
                value={broadcastBody}
                onChange={(e) => setBroadcastBody(e.target.value)}
                placeholder={tr(lang, 'Valideynlərə çatdırılacaq məlumat...', 'Текст сообщения для родителей...', 'Message to send to parents...')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
              >
                <Send className="w-4 h-4" />
                <span>{tr(lang, 'Valideynlərə göndər', 'Отправить родителям', 'Send to parents')}</span>
              </button>
            </form>
          </div>

          {/* Parent Requests / Excuses */}
          <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4">
            <h2 className="font-display font-bold text-base">
              {tr(lang, 'Valideyn müraciətləri və icazə ərizələri', 'Обращения и заявления родителей', 'Parent inquiries & excuse letters')}
            </h2>
            {homeroomMessages.length === 0 ? (
              <p className="text-sm text-[#7A8296]">
                {tr(lang, 'Hələlik müraciət daxil olmayıb.', 'Обращений пока не поступало.', 'No inquiries received yet.')}
              </p>
            ) : (
              <div className="space-y-3">
                {homeroomMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#1F2430] dark:text-white">
                        {msg.parentName} ({tr(lang, 'Şagird:', 'Ученик:', 'Student:')} {msg.studentName}) · {localizeMessageType(msg.type, lang)}
                      </span>
                      <span className="text-[#7A8296]">
                        {msg.createdAt} · {tr(lang, 'Status:', 'Статус:', 'Status:')} {localizeStatus(msg.status, lang)}
                      </span>
                    </div>
                    <div className="font-semibold text-sm">{msg.subject}</div>
                    <p className="text-sm text-[#7A8296] dark:text-slate-300">{msg.body}</p>
                    {msg.reply ? (
                      <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 rounded-lg px-3 py-2">
                        {tr(lang, 'Cavabınız:', 'Ваш ответ:', 'Your reply:')} {msg.reply}
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <input
                          type="text"
                          value={replyDrafts[msg.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((p) => ({ ...p, [msg.id]: e.target.value }))
                          }
                          placeholder={tr(lang, 'Cavabınızı yazın...', 'Напишите ответ...', 'Write your reply...')}
                          className="flex-1 px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            replyParentMessage(
                              msg.id,
                              replyDrafts[msg.id] || tr(lang, 'Müraciətiniz qəbul edildi və təsdiqləndi.', 'Ваше обращение принято и одобрено.', 'Your request has been received and approved.'),
                              msg.type === 'İcazə ərizəsi' ? 'Təsdiqləndi' : 'Cavablandı'
                            )
                          }
                          className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold shrink-0"
                        >
                          {tr(lang, 'Təsdiqlə və cavabla', 'Одобрить и ответить', 'Approve & reply')}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Suspense fallback={<PanelLoaderFallback />}>
        {/* 5. QUIZ CREATOR */}
        {activeTab === 'quiz' && <QuizCenter mode="teacher" />}

        {/* 5B. DIGITAL LIBRARY MANAGEMENT */}
        {activeTab === 'library' && <LibraryManagementPanel mode="teacher" />}



        {/* 7. REAL-TIME MESSAGING */}
        {activeTab === 'chat' && <MessagingCenter />}
      </Suspense>

      {/* 9. PASSWORD & SECURITY (TEACHER OWN + STUDENT) */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2">
              <KeyRound className="w-6 h-6 text-[#2563EB]" />
              <span>{tr(lang, 'Şifrə və hesab təhlükəsizliyi', 'Пароль и безопасность аккаунта', 'Password & account security')}</span>
            </h1>
            <p className="text-sm text-[#7A8296] dark:text-slate-300">
              {tr(
                lang,
                'Öz şifrənizi və ya şagirdlərin giriş şifrələrini yeniləyin.',
                'Управляйте своим паролем и паролями учеников.',
                'Manage your password and student login passwords.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-5 items-start">
            {/* Card 1: Teacher own password */}
            <form
              onSubmit={handleChangeOwnPassword}
              className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base text-[#1F2430] dark:text-white">
                    {tr(lang, 'Müəllimin öz şifrəsini dəyişməsi', 'Смена личного пароля учителя', 'Change teacher password')}
                  </h2>
                  <p className="text-xs text-[#7A8296] dark:text-slate-400 truncate">
                    {currentUser?.fullName} · {currentUser?.email}
                  </p>
                </div>
              </div>

              {ownPwdError && (
                <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {ownPwdError}
                </div>
              )}
              {ownPwdSuccess && (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{ownPwdSuccess}</span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Cari şifrə', 'Текущий пароль', 'Current password')}
                  </label>
                  <div className="relative">
                    <input
                      type={ownShowPwd ? 'text' : 'password'}
                      required
                      value={ownCurPwd}
                      onChange={(e) => setOwnCurPwd(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setOwnShowPwd((p) => !p)}
                      aria-label={tr(lang, 'Şifrəni göstər', 'Показать пароль', 'Show password')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#7A8296]"
                    >
                      {ownShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Yeni şifrə (ən azı 8 simvol)', 'Новый пароль (минимум 8 символов)', 'New password (at least 8 characters)')}
                  </label>
                  <div className="relative">
                    <input
                      type={ownShowPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={ownNewPwd}
                      onChange={(e) => setOwnNewPwd(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Yeni şifrənin təkrarı', 'Подтвердите новый пароль', 'Confirm new password')}
                  </label>
                  <input
                    type={ownShowPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={ownConfirmPwd}
                    onChange={(e) => setOwnConfirmPwd(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={ownPwdSaving}
                className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] hover:bg-[#4656E8] dark:hover:bg-[#5B6CF9] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {ownPwdSaving
                    ? tr(lang, 'Yenilənir...', 'Обновление...', 'Updating...')
                    : tr(lang, 'Şəxsi şifrəmi yenilə', 'Обновить личный пароль', 'Update my password')}
                </span>
              </button>
            </form>

            {/* Card 2: Student password reset */}
            <form
              onSubmit={handleChangeStudentPassword}
              className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base text-[#1F2430] dark:text-white">
                    {tr(lang, 'Şagird şifrəsini yenilə', 'Сброс пароля ученика', 'Reset student password')}
                  </h2>
                  <p className="text-xs text-[#7A8296] dark:text-slate-300">
                    {tr(
                      lang,
                      'Şifrəsini unudan şagird üçün yeni şifrə təyin edin.',
                      'Установите новый пароль, если ученик его забыл.',
                      'Set a new password if a student forgets theirs.'
                    )}
                  </p>
                </div>
              </div>

              {studentPwdError && (
                <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {studentPwdError}
                </div>
              )}
              {studentPwdSuccess && (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{studentPwdSuccess}</span>
                </div>
              )}

              {/* Class & Student Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Sinif', 'Класс', 'Class')}</label>
                  <select
                    value={studentTargetClassId}
                    onChange={(e) => {
                      setStudentTargetClassId(e.target.value);
                      setStudentTargetId('');
                    }}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                  >
                    {teachingClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} {cls.id === currentUser?.homeroomClassId ? tr(lang, '(Rəhbər olduğum)', '(Мой класс)', '(My homeroom)') : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Şagird', 'Ученик', 'Student')}</label>
                  <select
                    value={selectedTargetStudent?.id || ''}
                    onChange={(e) => setStudentTargetId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                  >
                    {targetClassStudents.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedTargetStudent && (
                <div className="px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-sm text-[#1F2430] dark:text-white">
                      {selectedTargetStudent.fullName}
                    </div>
                    <div className="text-xs text-[#7A8296]">
                      {selectedTargetStudent.email}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-[#2563EB] dark:text-blue-400 text-xs font-semibold">
                    {tr(lang, 'Seçilmiş şagird', 'Выбранный ученик', 'Selected student')}
                  </span>
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Yeni şagird şifrəsi (ən azı 8 simvol)', 'Новый пароль ученика (мин. 8 символов)', 'New student password (min. 8 characters)')}
                  </label>
                  <div className="relative">
                    <input
                      type={studentShowPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={studentNewPwd}
                      onChange={(e) => setStudentNewPwd(e.target.value)}
                      placeholder={tr(lang, 'Məs: Mekteb147!', 'Напр.: Mekteb147!', 'e.g. Mekteb147!')}
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setStudentShowPwd((p) => !p)}
                      aria-label={tr(lang, 'Şifrəni göstər', 'Показать пароль', 'Show password')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#7A8296]"
                    >
                      {studentShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Yeni şifrənin təkrarı', 'Подтвердите новый пароль', 'Confirm new password')}
                  </label>
                  <input
                    type={studentShowPwd ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={studentConfirmPwd}
                    onChange={(e) => setStudentConfirmPwd(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-[#E8ECF5]/80 dark:border-[#28324A] p-3 text-xs text-[#7A8296] dark:text-slate-400 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span>
                  {tr(
                    lang,
                    'Şagirdlərin öz şifrələrini müstəqil dəyişmə hüququ məhdudlaşdırılıb. Müəllim və ya valideyn tərəfindən təyin edilmiş yeni şifrə dərhal qüvvəyə minir.',
                    'Самостоятельная смена пароля учениками ограничена. Новый пароль, назначенный учителем или родителем, вступает в силу немедленно.',
                    'Students cannot change their own passwords independently. A password set by a teacher or parent takes effect immediately.'
                  )}
                </span>
              </div>

              <button
                type="submit"
                disabled={studentPwdSaving}
                className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] hover:bg-[#4656E8] dark:hover:bg-[#5B6CF9] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {studentPwdSaving
                    ? tr(lang, 'Yenilənir...', 'Обновление...', 'Updating...')
                    : tr(lang, 'Şagird şifrəsini təyin et', 'Установить пароль ученика', 'Set student password')}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE OFFICIAL TRANSCRIPT MODAL */}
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
