import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  buildB2ObjectKey,
  deleteB2Object,
  getB2ObjectStream,
  isB2Configured,
  uploadBufferToB2,
  uploadFileToB2,
} from '../../services/b2Storage.ts';
import {
  AppointmentStatus,
  ApprovalRequest,
  ApprovalStatus,
  AttendanceStatus,
  AuditLogEntry,
  BellSlot,
  ChatMessage,
  DailyGrade,
  DirectorAppointment,
  DisciplinePraiseRecord,
  ExamItem,
  FeedbackItem,
  FeedbackStatus,
  GradeRecord,
  HomeworkItem,
  HomeworkSubmission,
  HomeworkSubmissionStatus,
  HonorsStudent,
  LibraryResource,
  NewsItem,
  NotificationItem,
  OlympiadEntry,
  OnlineQuiz,
  ParentMessage,
  ProctoringRecording,
  QuizAttempt,
  RoomResourceBooking,
  SchoolClass,
  SchoolRoom,
  SchoolState,
  SchoolUser,
  StemProject,
  TeacherSubstitution,
  TimetableSlot,
  UserRole,
} from '../../types/school.ts';
import {
  
  getStore,
  persistStore,

} from './core.ts';
import { dbInsertNotifications } from './community.ts';

export async function dbUpsertGradeRecord(record: GradeRecord): Promise<void> {
  const data = getStore();
  const idx = data.state.grades.findIndex((g) => g.id === record.id);
  if (idx >= 0) {
    data.state.grades[idx] = { ...record };
  } else {
    data.state.grades.push({ ...record });
  }
  persistStore();
}

export async function dbSaveAttendanceBatch(
  classId: string,
  date: string,
  period: number,
  entries: {
    id: string;
    studentId: string;
    classId: string;
    date: string;
    period: number;
    subject: string;
    status: AttendanceStatus;
    reason?: string;
  }[]
): Promise<void> {
  const data = getStore();
  data.state.attendance = data.state.attendance.filter(
    (a) => !(a.classId === classId && a.date === date && a.period === period)
  );
  if (entries.length > 0) {
    data.state.attendance.push(...entries.map((e) => ({ ...e })));
  }
  persistStore();
}

export async function dbInsertHomework(hw: HomeworkItem): Promise<void> {
  const data = getStore();
  data.state.homeworks.unshift({ ...hw, completedByStudentIds: [...hw.completedByStudentIds] });
  persistStore();
}

export async function dbUpdateHomeworkCompleted(
  homeworkId: string,
  completedByStudentIds: string[]
): Promise<void> {
  const data = getStore();
  const hw = data.state.homeworks.find((h) => h.id === homeworkId);
  if (hw) {
    hw.completedByStudentIds = [...completedByStudentIds];
    persistStore();
  }
}

export async function dbInsertExam(exam: ExamItem): Promise<void> {
  const data = getStore();
  data.state.exams.push({ ...exam });
  persistStore();
}

export async function dbAddDailyGradeAndNotify(params: {
  studentId: string;
  classId: string;
  subject: string;
  value: number | null;
  note?: string;
  period?: number;
  date: string;
  dateTime: string;
}): Promise<{ gradeRecord: GradeRecord; notifications: NotificationItem[] }> {
  const data = getStore();
  const existing = data.state.grades.find(
    (g) => g.studentId === params.studentId && g.subject === params.subject
  );

  const cleanNote = params.note?.trim() || undefined;
  const newDaily: DailyGrade = {
    id: `dg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    date: params.date,
    value: params.value,
    ...(cleanNote ? { note: cleanNote } : {}),
    ...(typeof params.period === 'number' && params.period >= 1 && params.period <= 10
      ? { period: params.period }
      : {}),
  };

  let updatedRecord: GradeRecord;
  if (existing) {
    existing.dailyGrades.push(newDaily);
    updatedRecord = existing;
  } else {
    updatedRecord = {
      id: `gr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      studentId: params.studentId,
      classId: params.classId,
      subject: params.subject,
      dailyGrades: [newDaily],
      ksq: [],
      bsq: null,
    };
    data.state.grades.push(updatedRecord);
  }

  const label =
    params.value !== null && cleanNote
      ? `"${params.value}" (${cleanNote})`
      : params.value !== null
      ? `"${params.value}"`
      : `"${cleanNote}"`;

  const student = data.state.users.find((u) => u.id === params.studentId);
  const createdNotifs: NotificationItem[] = [
    {
      id: `not_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      targetRole: 'student',
      targetUserId: params.studentId,
      title: 'Yeni gündəlik qiymət',
      message: `${params.subject} fənnindən (${params.date}) ${label} gündəliyə əlavə edildi.`,
      date: params.dateTime,
      read: false,
    },
  ];

  data.state.users
    .filter(
      (u) =>
        u.role === 'parent' &&
        (u.childIds?.includes(params.studentId) || student?.parentId === u.id)
    )
    .forEach((parent) => {
      createdNotifs.push({
        id: `not_p_${Date.now()}_${parent.id}`,
        targetRole: 'parent',
        targetUserId: parent.id,
        title: `${student?.fullName || 'Övladınız'} — Yeni gündəlik qeyd`,
        message: `${params.subject} fənnindən (${params.date}) ${label} qeydə alındı.`,
        date: params.dateTime,
        read: false,
      });
    });

  await dbInsertNotifications(createdNotifs);
  persistStore();
  return { gradeRecord: updatedRecord, notifications: createdNotifs };
}

export async function dbGetGradeRecordById(id: string): Promise<GradeRecord | null> {
  const data = getStore();
  const rec = data.state.grades.find((g) => g.id === id);
  return rec ? { ...rec, dailyGrades: rec.dailyGrades.slice(), ksq: rec.ksq.slice() } : null;
}

export async function dbUpdateDailyGrade(params: {
  gradeRecordId: string;
  dailyGradeId: string;
  value: number | null;
  note?: string;
  date?: string;
  period?: number;
}): Promise<GradeRecord | null> {
  const data = getStore();
  const rec = data.state.grades.find((g) => g.id === params.gradeRecordId);
  if (!rec) return null;
  const idx = rec.dailyGrades.findIndex((dg) => dg.id === params.dailyGradeId);
  if (idx < 0) return null;
  const prev = rec.dailyGrades[idx];
  const cleanNote = params.note?.trim() || undefined;
  rec.dailyGrades[idx] = {
    ...prev,
    value: params.value,
    note: cleanNote,
    ...(params.date ? { date: params.date } : {}),
    ...(params.period !== undefined
      ? params.period >= 1 && params.period <= 10
        ? { period: params.period }
        : { period: undefined }
      : {}),
  };
  persistStore();
  return rec;
}

export async function dbDeleteDailyGrade(
  gradeRecordId: string,
  dailyGradeId: string
): Promise<GradeRecord | null> {
  const data = getStore();
  const rec = data.state.grades.find((g) => g.id === gradeRecordId);
  if (!rec) return null;
  const prevLen = rec.dailyGrades.length;
  rec.dailyGrades = rec.dailyGrades.filter((dg) => dg.id !== dailyGradeId);
  if (rec.dailyGrades.length === prevLen) return null;
  persistStore();
  return rec;
}

export async function dbUpdateKsqBsqRecord(params: {
  studentId: string;
  classId: string;
  subject: string;
  ksq: number[];
  bsq: number | null;
}): Promise<GradeRecord> {
  const data = getStore();
  const existing = data.state.grades.find(
    (g) => g.studentId === params.studentId && g.subject === params.subject
  );

  const record: GradeRecord = existing
    ? {
        ...existing,
        ksq: [...params.ksq],
        bsq: params.bsq,
      }
    : {
        id: `gr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        studentId: params.studentId,
        classId: params.classId,
        subject: params.subject,
        dailyGrades: [],
        ksq: [...params.ksq],
        bsq: params.bsq,
      };

  await dbUpsertGradeRecord(record);
  return record;
}

export async function dbToggleHomeworkForStudent(
  homeworkId: string,
  studentId: string
): Promise<string[]> {
  const data = getStore();
  const hw = data.state.homeworks.find((h) => h.id === homeworkId);
  if (!hw) {
    throw new Error('Homework not found.');
  }
  const exists = hw.completedByStudentIds.includes(studentId);
  const next = exists
    ? hw.completedByStudentIds.filter((id) => id !== studentId)
    : [...hw.completedByStudentIds, studentId];
  hw.completedByStudentIds = next;
  persistStore();
  return [...next];
}

export async function dbDeleteExam(id: string): Promise<void> {
  const data = getStore();
  data.state.exams = data.state.exams.filter((e) => e.id !== id);
  persistStore();
}

export async function dbUpsertHomeworkSubmission(params: {
  homeworkId: string;
  studentId: string;
  studentName: string;
  classId: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  studentNote?: string;
  submittedAt: string;
}): Promise<{ submission: HomeworkSubmission; completedByStudentIds: string[] }> {
  const data = getStore();
  const existingIdx = data.state.homeworkSubmissions.findIndex(
    (s) => s.homeworkId === params.homeworkId && s.studentId === params.studentId
  );

  const subId =
    existingIdx >= 0
      ? data.state.homeworkSubmissions[existingIdx].id
      : `hwsub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  const submission: HomeworkSubmission = {
    id: subId,
    homeworkId: params.homeworkId,
    studentId: params.studentId,
    studentName: params.studentName,
    classId: params.classId,
    fileId: params.fileId,
    fileName: params.fileName,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    studentNote: params.studentNote || undefined,
    submittedAt: params.submittedAt,
    status: 'Təhvil verilib',
    grade: null,
    teacherFeedback: undefined,
    reviewedBy: undefined,
    reviewedAt: undefined,
  };

  if (existingIdx >= 0) {
    data.state.homeworkSubmissions[existingIdx] = submission;
  } else {
    data.state.homeworkSubmissions.unshift(submission);
  }

  const hw = data.state.homeworks.find((h) => h.id === params.homeworkId);
  let completedByStudentIds = hw?.completedByStudentIds || [];
  if (hw && !completedByStudentIds.includes(params.studentId)) {
    completedByStudentIds = [...completedByStudentIds, params.studentId];
    hw.completedByStudentIds = completedByStudentIds;
  }

  persistStore();
  return { submission, completedByStudentIds: [...completedByStudentIds] };
}

export async function dbGetHomeworkSubmissionById(
  id: string
): Promise<HomeworkSubmission | null> {
  return getStore().state.homeworkSubmissions.find((s) => s.id === id) || null;
}

export async function dbReviewHomeworkSubmission(params: {
  id: string;
  status: HomeworkSubmissionStatus;
  grade: number | null;
  teacherFeedback?: string;
  reviewedBy: string;
  reviewedAt: string;
  homeworkTitle: string;
  studentId: string;
}): Promise<{ notification: NotificationItem }> {
  const data = getStore();
  const sub = data.state.homeworkSubmissions.find((s) => s.id === params.id);
  if (sub) {
    sub.status = params.status;
    sub.grade = params.grade;
    sub.teacherFeedback = params.teacherFeedback;
    sub.reviewedBy = params.reviewedBy;
    sub.reviewedAt = params.reviewedAt;
  }

  const notif: NotificationItem = {
    id: `not_hwrev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    targetRole: 'student',
    targetUserId: params.studentId,
    title: `Ev tapşırığı yoxlanıldı: ${params.status}`,
    message: `"${params.homeworkTitle}" üzrə işiniz ${params.reviewedBy} tərəfindən yoxlanıldı${
      params.grade !== null ? ` · Qiymət/Bal: ${params.grade}` : ''
    }${params.teacherFeedback ? ` · Rəy: ${params.teacherFeedback}` : ''}`,
    date: params.reviewedAt,
    read: false,
  };
  await dbInsertNotifications([notif]);
  persistStore();
  return { notification: notif };
}
