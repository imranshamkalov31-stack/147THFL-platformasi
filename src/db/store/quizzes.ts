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
  getUploadFilePath,
  persistStore,

} from './core.ts';
import { dbInsertNotifications } from './community.ts';
import { dbUpsertGradeRecord } from './academics.ts';

export async function dbInsertQuiz(quiz: OnlineQuiz): Promise<void> {
  const data = getStore();
  const assessmentType = quiz.assessmentType ?? 'Practice';
  const proctoringMode: 'light' | 'video' =
    quiz.proctoringMode === 'video' || quiz.proctoringMode === 'light'
      ? quiz.proctoringMode
      : quiz.proctoringRequired !== undefined
        ? quiz.proctoringRequired
          ? 'video'
          : 'light'
        : assessmentType === 'BSQ'
          ? 'video'
          : 'light';
  data.state.quizzes.unshift({
    ...quiz,
    assessmentType,
    kioskRequired: Boolean(quiz.kioskRequired),
    proctoringMode,
    proctoringRequired: proctoringMode === 'video',
    hasAccessPin: Boolean(quiz.accessPin),
    syncToJournal: Boolean(quiz.syncToJournal),
  });
  persistStore();
}

export async function dbInsertProctoringRecording(
  recording: ProctoringRecording
): Promise<void> {
  const data = getStore();
  if (!Array.isArray(data.state.proctoringRecordings)) {
    data.state.proctoringRecordings = [];
  }
  data.state.proctoringRecordings.unshift({ ...recording });
  if (data.state.proctoringRecordings.length > 500) {
    data.state.proctoringRecordings = data.state.proctoringRecordings.slice(0, 500);
  }
  persistStore();
}

export async function dbListProctoringRecordings(): Promise<ProctoringRecording[]> {
  const data = getStore();
  return (data.state.proctoringRecordings || []).slice();
}

export async function dbGetProctoringRecordingById(
  id: string
): Promise<ProctoringRecording | null> {
  const data = getStore();
  return (data.state.proctoringRecordings || []).find((r) => r.id === id) || null;
}

export async function dbMarkProctoringVideosExpired(
  deletedKeys: string[],
  deletedAtIso: string
): Promise<number> {
  if (!deletedKeys.length) return 0;
  const keySet = new Set(deletedKeys);
  const data = getStore();
  const list = data.state.proctoringRecordings || [];
  let updated = 0;

  for (const rec of list) {
    const fileRec = rec.fileId ? data.uploadedFiles[rec.fileId] : undefined;
    const recB2Key = rec.b2Key || fileRec?.b2Key || '';
    if (recB2Key && keySet.has(recB2Key)) {
      rec.videoExpired = true;
      rec.videoDeletedAt = deletedAtIso;
      rec.b2Key = '';
      if (fileRec) {
        fileRec.b2Key = '';
      }
      updated += 1;
    }
  }

  if (updated > 0) {
    persistStore();
  }
  return updated;
}

export async function dbDeleteProctoringRecording(
  id: string
): Promise<ProctoringRecording | null> {
  const data = getStore();
  const list = data.state.proctoringRecordings || [];
  const existing = list.find((r) => r.id === id);
  if (!existing) return null;
  data.state.proctoringRecordings = list.filter((r) => r.id !== id);
  if (existing.fileId) {
    const fileId = existing.fileId;
    const stillReferenced =
      data.state.library.some((l) => l.attachmentFileId === fileId) ||
      data.state.homeworks.some((h) => h.attachmentFileId === fileId) ||
      data.state.quizzes.some((q) => q.attachmentFileId === fileId) ||
      data.state.homeworkSubmissions.some((s) => s.fileId === fileId) ||
      data.state.proctoringRecordings.some((r) => r.fileId === fileId);
    if (!stillReferenced) {
      const fileRec = data.uploadedFiles[fileId];
      const b2KeyToDelete = existing.b2Key || fileRec?.b2Key || '';
      if (b2KeyToDelete) {
        void deleteB2Object(b2KeyToDelete);
      }
      delete data.uploadedFiles[fileId];
      const diskPath = getUploadFilePath(fileId);
      if (diskPath) {
        try {
          if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
        } catch {
          // Ignore file unlink failure
        }
      }
    }
  }
  persistStore();
  return existing;
}

export async function dbInsertQuizAttempt(attempt: QuizAttempt): Promise<void> {
  const data = getStore();
  data.state.quizAttempts.unshift({
    ...attempt,
    kioskUsed: Boolean(attempt.kioskUsed),
    tabSwitchCount: attempt.tabSwitchCount ?? 0,
    syncedToJournal: Boolean(attempt.syncedToJournal),
    assessmentType: attempt.assessmentType ?? 'Practice',
  });
  persistStore();
}

export async function dbHasStudentQuizAttempt(
  quizId: string,
  studentId: string
): Promise<boolean> {
  return getStore().state.quizAttempts.some(
    (a) => a.quizId === quizId && a.studentId === studentId
  );
}

export async function dbGetQuizById(quizId: string): Promise<OnlineQuiz | null> {
  return getStore().state.quizzes.find((q) => q.id === quizId) || null;
}

export async function dbGetQuizAttemptById(attemptId: string): Promise<QuizAttempt | null> {
  return getStore().state.quizAttempts.find((a) => a.id === attemptId) || null;
}

export async function dbRecordQuizAttemptAndSync(params: {
  attempt: QuizAttempt;
  quiz: OnlineQuiz;
  studentClassId: string;
  dateTime: string;
}): Promise<{ gradeRecord?: GradeRecord; notification?: NotificationItem }> {
  const data = getStore();
  await dbInsertQuizAttempt(params.attempt);
  dbClearAssessmentLock(params.attempt.studentId, params.quiz.id);

  // Defer journal sync if attempt contains open-ended questions awaiting teacher review
  if (!params.attempt.syncedToJournal || params.attempt.pendingManualReview) {
    return {};
  }

  const existing = data.state.grades.find(
    (g) => g.studentId === params.attempt.studentId && g.subject === params.quiz.subject
  );
  const type = params.attempt.assessmentType || 'KSQ';

  const updatedRecord: GradeRecord = existing
    ? {
        ...existing,
        ksq: type === 'KSQ' ? [...existing.ksq, params.attempt.percentage] : existing.ksq,
        bsq: type === 'BSQ' ? params.attempt.percentage : existing.bsq ?? null,
      }
    : {
        id: `gr_quiz_${Date.now()}`,
        studentId: params.attempt.studentId,
        classId: params.studentClassId || params.quiz.classId,
        subject: params.quiz.subject,
        dailyGrades: [],
        ksq: type === 'KSQ' ? [params.attempt.percentage] : [],
        bsq: type === 'BSQ' ? params.attempt.percentage : null,
      };

  await dbUpsertGradeRecord(updatedRecord);

  const notif: NotificationItem = {
    id: `not_sync_${Date.now()}`,
    targetRole: 'student',
    targetUserId: params.attempt.studentId,
    title: `${type} Nəticəsi Jurnala Yazıldı`,
    message: `${params.quiz.subject} (${params.quiz.title}) üzrə ${params.attempt.percentage}% bal (${params.attempt.grade5}) elektron jurnalınıza əlavə edildi.`,
    date: params.dateTime,
    read: false,
  };
  await dbInsertNotifications([notif]);
  return { gradeRecord: updatedRecord, notification: notif };
}

export async function dbUpdateQuizAttemptGradeAndSync(params: {
  attemptId: string;
  quiz: OnlineQuiz;
  openScores: Record<string, number>;
  openFeedback: Record<string, string>;
  score: number;
  maxScore: number;
  percentage: number;
  grade5: 2 | 3 | 4 | 5;
  teacherName: string;
  dateTime: string;
}): Promise<{
  attempt: QuizAttempt;
  gradeRecord?: GradeRecord;
  notification?: NotificationItem;
}> {
  const data = getStore();
  const idx = data.state.quizAttempts.findIndex((a) => a.id === params.attemptId);
  if (idx < 0) {
    throw new Error('Şagirdin test nəticəsi tapılmadı.');
  }

  const prevAttempt = data.state.quizAttempts[idx];
  const wasDeferredSync = Boolean(prevAttempt.syncedToJournal && prevAttempt.pendingManualReview);
  const updatedAttempt: QuizAttempt = {
    ...prevAttempt,
    openScores: { ...params.openScores },
    openFeedback: { ...params.openFeedback },
    score: params.score,
    maxScore: params.maxScore,
    percentage: params.percentage,
    grade5: params.grade5,
    pendingManualReview: false,
    reviewedByTeacher: params.teacherName,
    reviewedAt: params.dateTime,
  };
  data.state.quizAttempts[idx] = updatedAttempt;

  let gradeRecord: GradeRecord | undefined;
  let notification: NotificationItem | undefined;

  if (updatedAttempt.syncedToJournal && (params.quiz.assessmentType === 'KSQ' || params.quiz.assessmentType === 'BSQ')) {
    const type = params.quiz.assessmentType;
    const student = data.state.users.find((u) => u.id === updatedAttempt.studentId);
    const existing = data.state.grades.find(
      (g) => g.studentId === updatedAttempt.studentId && g.subject === params.quiz.subject
    );

    if (existing) {
      const nextKsq = [...existing.ksq];
      let nextBsq = existing.bsq ?? null;
      if (type === 'KSQ') {
        if (wasDeferredSync || nextKsq.length === 0) {
          nextKsq.push(params.percentage);
        } else {
          nextKsq[nextKsq.length - 1] = params.percentage;
        }
      } else if (type === 'BSQ') {
        nextBsq = params.percentage;
      }
      gradeRecord = {
        ...existing,
        ksq: nextKsq,
        bsq: nextBsq,
      };
    } else {
      gradeRecord = {
        id: `gr_quiz_${Date.now()}`,
        studentId: updatedAttempt.studentId,
        classId: student?.classId || params.quiz.classId,
        subject: params.quiz.subject,
        dailyGrades: [],
        ksq: type === 'KSQ' ? [params.percentage] : [],
        bsq: type === 'BSQ' ? params.percentage : null,
      };
    }

    await dbUpsertGradeRecord(gradeRecord);
    notification = {
      id: `not_grade_rev_${Date.now()}`,
      targetRole: 'student',
      targetUserId: updatedAttempt.studentId,
      title: `${params.quiz.subject} — Müəllim yoxlaması tamamlandı`,
      message: `${params.quiz.title} üzrə açıq suallar yoxlanıldı. Yekun nəticə: ${params.percentage}% (${params.grade5}).`,
      date: params.dateTime,
      read: false,
    };
    await dbInsertNotifications([notification]);
  } else {
    notification = {
      id: `not_grade_rev_${Date.now()}`,
      targetRole: 'student',
      targetUserId: updatedAttempt.studentId,
      title: `${params.quiz.subject} — Test yoxlanıldı`,
      message: `${params.quiz.title} üzrə açıq suallar ${params.teacherName} tərəfindən yoxlanıldı: ${params.percentage}% (${params.grade5}).`,
      date: params.dateTime,
      read: false,
    };
    await dbInsertNotifications([notification]);
  }

  persistStore();
  return { attempt: updatedAttempt, gradeRecord, notification };
}

export function dbStartAssessmentLock(
  userId: string,
  quizId: string,
  title: string,
  durationMinutes: number
): void {
  const data = getStore();
  const safeDuration = Math.min(240, Math.max(5, Number(durationMinutes) || 15));
  const now = Date.now();
  data.activeAssessments[userId] = {
    quizId,
    title,
    startedAtMs: now,
    expiresAtMs: now + (safeDuration + 2) * 60 * 1000,
  };
  persistStore();
}

export function dbClearAssessmentLock(userId: string, quizId?: string): void {
  const data = getStore();
  const current = data.activeAssessments[userId];
  if (!current) return;
  if (!quizId || current.quizId === quizId) {
    delete data.activeAssessments[userId];
    persistStore();
  }
}

export function dbGetActiveAssessmentLock(userId: string): {
  active: boolean;
  quizId?: string;
  title?: string;
} {
  const data = getStore();
  const entry = data.activeAssessments[userId];
  if (!entry) return { active: false };
  if (Date.now() > entry.expiresAtMs) {
    delete data.activeAssessments[userId];
    persistStore();
    return { active: false };
  }
  return { active: true, quizId: entry.quizId, title: entry.title };
}
