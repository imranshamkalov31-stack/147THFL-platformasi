import crypto from 'crypto';
import express from 'express';
import compression from 'compression';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { getPocketBaseUrl } from '../../src/db/pocketbase.ts';
import {
  getB2ObjectStream,
  getB2PresignedDownloadUrl,
  startProctoringCleanupScheduler,
} from '../../src/services/b2Storage.ts';
import {
  authenticatePortalUserDetailed,
  buildAnonymizedMindAiContext,
  canUserAccessFile,
  dbAddChildToParent,
  dbAddDailyGradeAndNotify,
  dbGetGradeRecordById,
  dbUpdateDailyGrade,
  dbDeleteDailyGrade,
  dbBroadcastClassNotification,
  dbBulkCreateUsers,
  dbChangeOwnPassword,
  dbCleanupStaleTempUploads,
  dbCreateUser,
  dbDeleteUser,
  dbUpdateUser,
  dbDeleteExam,
  dbDeleteFeedback,
  dbDeleteLibraryResource,
  dbDeleteNewsItem,
  dbDeleteProctoringRecording,
  dbDeleteSchoolRoom,
  dbDeleteSubstitution,
  dbGetActiveAssessmentLock,
  dbGetClassNameById,
  dbGetChatMessagesForUser,
  dbGetHomeworkSubmissionById,
  dbGetParentMessageById,
  dbGetProctoringRecordingById,
  dbGetQuizAttemptById,
  dbGetQuizById,
  dbGetTempUploadDiskPath,
  dbGetUploadDiskPath,
  dbGetUploadedFileById,
  dbGetUploadedFilePayload,
  dbHasStudentQuizAttempt,
  dbInsertApprovalRequest,
  dbInsertAuditLog,
  dbInsertClass,
  dbInsertDirectorAppointment,
  dbInsertDisciplineRecord,
  dbInsertExam,
  dbInsertFeedback,
  dbInsertHomework,
  dbInsertLibraryResource,
  dbInsertOlympiadEntry,
  dbInsertParentMessage,
  dbInsertProctoringRecording,
  dbInsertQuiz,
  dbInsertRoomBooking,
  dbInsertSchoolRoom,
  dbInsertStemProject,
  dbInsertSubstitution,
  dbInsertUploadedFileBuffer,
  dbInsertChatMessage,
  dbListProctoringRecordings,
  dbRegisterDiskUploadedFile,
  dbMarkChatConversationRead,
  dbMarkNotificationRead,
  dbMarkProctoringVideosExpired,
  dbPublishDisciplineToHonors,
  dbUpdateHonorStudent,
  dbDeleteHonorStudent,
  dbRecordQuizAttemptAndSync,
  dbReplaceBellSchedule,
  dbReplyParentMessage,
  dbResetUserPassword,
  dbReviewApprovalRequest,
  dbReviewHomeworkSubmission,
  dbReviewRoomBooking,
  dbSaveAttendanceBatch,
  dbSendParentRiskNotification,
  dbSendUrgentBroadcast,
  dbSetStudentArchiveStatus,
  dbStartAssessmentLock,
  dbToggleHomeworkForStudent,
  dbTransferStudentClass,
  dbUpdateDirectorAppointment,
  dbUpdateFeedbackStatus,
  dbUpdateKsqBsqRecord,
  dbUpdateQuizAttemptGradeAndSync,
  dbUpdateTeacherAssignments,
  dbUpsertHomeworkSubmission,
  dbUpsertNewsItem,
  dbUpsertTimetableSlot,
  ensureSeeded,
  getSchoolUserById,
  getSchoolUserByRoleOrEmail,
  getSensitiveTermsForUser,
  loadFullSchoolState,
  loadPublicSchoolSnapshotJson,
  loadScopedSchoolStateForUser,
  resetDatabaseToSeed,
  sanitizeQuizForStudent,
} from '../../src/db/schoolStore.ts';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_PARENT_PASSWORD,
  DEFAULT_STUDENT_PASSWORD,
  DEFAULT_TEACHER_PASSWORD,
} from '../../src/db/seedCredentials.ts';
import {
  AuthRequest,
  requireAuth,
  requireRole,
  resolveSchoolUserFromToken,
  signPortalSessionToken,
} from '../../src/middleware/auth.ts';
import { scoreToFivePointGrade } from '../../src/utils/grading.ts';
import { parseQuizDocumentBuffer } from '../../src/utils/docxQuizParser.ts';
import {
  isValidEmail,
  isValidId,
  isValidIsoDate,
  sanitizePlainText,
  sanitizeSafeExternalUrl,
  sanitizeSafeImageUrl,
} from '../../src/utils/sanitize.ts';
import type {
  ActiveProctoringStudentSnapshot,
  AppointmentStatus,
  ApprovalKind,
  ApprovalRequest,
  ApprovalStatus,
  AttendanceStatus,
  BellSlot,
  ChatMessage,
  DayOfWeek,
  DirectorAppointment,
  DisciplinePraiseRecord,
  DisciplineRecordType,
  FeedbackCategory,
  FeedbackItem,
  FeedbackStatus,
  HomeworkSubmissionStatus,
  HonorsStudent,
  LibraryResource,
  LibraryResourceType,
  NewsCategory,
  OlympiadMedal,
  OnlineQuiz,
  ParentMessage,
  ProctoringRecording,
  ProctoringViolationEvent,
  ProctoringViolationType,
  QuizAttempt,
  RoomResourceBooking,
  SchoolClass,
  SchoolRoom,
  SchoolUser,
  SectionType,
  StemCategory,
  StemProjectStatus,
  TeacherSubstitution,
  UserRole,
} from '../../src/types/school.ts';

import {
  canTeacherAccessClass,
  consumeMindAiDailyQuota,
  getNowDateTimeStr,
  getTodayStr,
  isProd,
  MEDAL_POINTS,
  MIND_AI_DAILY_LIMIT,
  safePinEqual,
  scrubAiPrivacyData,
  type ProctoringHub,
  type ServerRateLimiters,
} from '../helpers.ts';


export function registerAcademicRoutes(app: express.Express): void {
  // Add daily grade (numeric, text, or both) + optional date & period + notifications
  app.post(
    '/api/school/grades/daily',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          studentId?: string;
          classId?: string;
          subject?: string;
          value?: number | null;
          note?: string;
          date?: string;
          period?: number;
        };
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const noteClean = sanitizePlainText(body.note, { maxLength: 240 });
        const hasValue =
          body.value !== null && body.value !== undefined && String(body.value).trim() !== '';
        const numericValue = hasValue ? Number(body.value) : null;
        if (hasValue && (Number.isNaN(numericValue) || (numericValue as number) < 0 || (numericValue as number) > 100)) {
          res.status(400).json({ error: 'Rəqəmli qiymət 0–100 arası olmalıdır.' });
          return;
        }
        if (
          !isValidId(body.studentId) ||
          !isValidId(body.classId) ||
          !subjectClean ||
          (numericValue === null && !noteClean)
        ) {
          res.status(400).json({ error: 'Qiymət və ya yazı qeydi daxil edilməlidir.' });
          return;
        }
        const dateClean =
          body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date.trim())
            ? body.date.trim()
            : getTodayStr();
        const periodNum =
          typeof body.period === 'number' && Number.isInteger(body.period) && body.period >= 1 && body.period <= 10
            ? body.period
            : undefined;
        if (!canTeacherAccessClass(req.schoolUser, body.classId!)) {
          res.status(403).json({ error: 'Bu sinif üzrə qiymət yazmaq icazəniz yoxdur.' });
          return;
        }
        if (
          req.schoolUser?.role === 'teacher' &&
          req.schoolUser.subject &&
          req.schoolUser.subject.trim().toLowerCase() !== subjectClean.toLowerCase()
        ) {
          res.status(403).json({ error: 'Yalnız öz fənniniz üzrə qiymət yaza bilərsiniz.' });
          return;
        }
        const student = await getSchoolUserById(body.studentId!);
        if (!student || student.role !== 'student') {
          res.status(404).json({ error: 'Şagird tapılmadı.' });
          return;
        }
        if (student.classId && student.classId !== body.classId) {
          res.status(400).json({ error: 'Şagird seçilmiş sinfə aid deyil.' });
          return;
        }
        const result = await dbAddDailyGradeAndNotify({
          studentId: body.studentId!,
          classId: body.classId!,
          subject: subjectClean,
          value: numericValue !== null ? Math.round(numericValue * 10) / 10 : null,
          note: noteClean || undefined,
          period: periodNum,
          date: dateClean,
          dateTime: getNowDateTimeStr(),
        });
        const detailLabel =
          numericValue !== null && noteClean
            ? `"${numericValue}" (${noteClean})`
            : numericValue !== null
            ? `"${numericValue}"`
            : `"${noteClean}"`;
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Müəllim',
          actorRole: req.schoolUser?.role || 'teacher',
          actionType: 'Gündəlik qiymət',
          targetSummary: `${student.fullName} · ${subjectClean} · ${dateClean}`,
          details: `Gündəliyə ${detailLabel} əlavə edildi.`,
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Qiymət yadda saxlanılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Update existing daily grade entry
  app.patch(
    '/api/school/grades/daily/:gradeRecordId/:dailyId',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const { gradeRecordId, dailyId } = req.params;
        if (!isValidId(gradeRecordId) || !isValidId(dailyId)) {
          res.status(400).json({ error: 'Yanlış identifikator.' });
          return;
        }
        const existingRec = await dbGetGradeRecordById(gradeRecordId);
        if (!existingRec) {
          res.status(404).json({ error: 'Gündəlik qeydi tapılmadı.' });
          return;
        }
        if (req.schoolUser?.role === 'teacher') {
          if (!canTeacherAccessClass(req.schoolUser, existingRec.classId)) {
            res.status(403).json({ error: 'Bu sinif üzrə düzəliş icazəniz yoxdur.' });
            return;
          }
          if (
            req.schoolUser.subject &&
            existingRec.subject.trim().toLowerCase() !== req.schoolUser.subject.trim().toLowerCase()
          ) {
            res.status(403).json({ error: 'Müəllim yalnız öz fənni üzrə qiymətləri redaktə edə bilər.' });
            return;
          }
        }
        const body = req.body as {
          value?: number | null;
          note?: string;
          date?: string;
          period?: number;
        };
        const noteClean = sanitizePlainText(body.note, { maxLength: 240 });
        const hasValue =
          body.value !== null && body.value !== undefined && String(body.value).trim() !== '';
        const numericValue = hasValue ? Number(body.value) : null;
        if (hasValue && (Number.isNaN(numericValue) || (numericValue as number) < 0 || (numericValue as number) > 100)) {
          res.status(400).json({ error: 'Rəqəmli qiymət 0–100 arası olmalıdır.' });
          return;
        }
        if (numericValue === null && !noteClean) {
          res.status(400).json({ error: 'Qiymət və ya yazı qeydi boş ola bilməz.' });
          return;
        }
        const updated = await dbUpdateDailyGrade({
          gradeRecordId,
          dailyGradeId: dailyId,
          value: numericValue !== null ? Math.round(numericValue * 10) / 10 : null,
          note: noteClean || undefined,
          date:
            body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date.trim())
              ? body.date.trim()
              : undefined,
          period:
            typeof body.period === 'number' && Number.isInteger(body.period)
              ? body.period
              : undefined,
        });
        if (!updated) {
          res.status(404).json({ error: 'Gündəlik qeydi tapılmadı.' });
          return;
        }
        res.json({ ok: true, gradeRecord: updated });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Qeyd yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Delete daily grade entry
  app.delete(
    '/api/school/grades/daily/:gradeRecordId/:dailyId',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const { gradeRecordId, dailyId } = req.params;
        if (!isValidId(gradeRecordId) || !isValidId(dailyId)) {
          res.status(400).json({ error: 'Yanlış identifikator.' });
          return;
        }
        const existingRec = await dbGetGradeRecordById(gradeRecordId);
        if (!existingRec) {
          res.status(404).json({ error: 'Gündəlik qeydi tapılmadı.' });
          return;
        }
        if (req.schoolUser?.role === 'teacher') {
          if (!canTeacherAccessClass(req.schoolUser, existingRec.classId)) {
            res.status(403).json({ error: 'Bu sinif üzrə silmə icazəniz yoxdur.' });
            return;
          }
          if (
            req.schoolUser.subject &&
            existingRec.subject.trim().toLowerCase() !== req.schoolUser.subject.trim().toLowerCase()
          ) {
            res.status(403).json({ error: 'Müəllim yalnız öz fənni üzrə qiymətləri silə bilər.' });
            return;
          }
        }
        const updated = await dbDeleteDailyGrade(gradeRecordId, dailyId);
        if (!updated) {
          res.status(404).json({ error: 'Gündəlik qeydi tapılmadı.' });
          return;
        }
        res.json({ ok: true, gradeRecord: updated });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Qeyd silinmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Update KSQ / BSQ
  app.post(
    '/api/school/grades/ksq-bsq',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          studentId?: string;
          classId?: string;
          subject?: string;
          ksq?: number[];
          bsq?: number | null;
        };
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        if (!isValidId(body.studentId) || !isValidId(body.classId) || !subjectClean || !Array.isArray(body.ksq)) {
          res.status(400).json({ error: 'KSQ / BSQ məlumatları düzgün deyil.' });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId!)) {
          res.status(403).json({ error: 'Bu sinif üzrə KSQ/BSQ yeniləmək icazəniz yoxdur.' });
          return;
        }
        if (
          req.schoolUser?.role === 'teacher' &&
          req.schoolUser.subject &&
          req.schoolUser.subject.trim().toLowerCase() !== subjectClean.toLowerCase()
        ) {
          res.status(403).json({ error: 'Yalnız öz fənniniz üzrə KSQ/BSQ yaza bilərsiniz.' });
          return;
        }
        const student = await getSchoolUserById(body.studentId!);
        if (!student || student.role !== 'student') {
          res.status(404).json({ error: 'Şagird tapılmadı.' });
          return;
        }
        if (student.classId && student.classId !== body.classId) {
          res.status(400).json({ error: 'Şagird seçilmiş sinfə aid deyil.' });
          return;
        }
        const cleanKsq = body.ksq
          .slice(0, 12)
          .map(Number)
          .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 100);
        const cleanBsq =
          body.bsq === null || body.bsq === undefined
            ? null
            : Math.min(100, Math.max(0, Number(body.bsq)));

        const gradeRecord = await dbUpdateKsqBsqRecord({
          studentId: body.studentId!,
          classId: body.classId!,
          subject: subjectClean,
          ksq: cleanKsq,
          bsq: Number.isNaN(cleanBsq as number) ? null : cleanBsq,
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Müəllim',
          actorRole: req.schoolUser?.role || 'teacher',
          actionType: 'Qiymət yenilənməsi',
          targetSummary: `${student.fullName} · ${subjectClean}`,
          details: `KSQ: [${cleanKsq.join(', ')}] · BSQ: ${gradeRecord.bsq ?? '—'}`,
        });
        res.json({ ok: true, gradeRecord });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'KSQ/BSQ yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Attendance batch
  app.post(
    '/api/school/attendance/batch',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          classId?: string;
          date?: string;
          period?: number;
          subject?: string;
          entries?: { studentId: string; status: AttendanceStatus; reason?: string }[];
        };
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        if (
          !isValidId(body.classId) ||
          !isValidIsoDate(body.date) ||
          !body.period ||
          !subjectClean ||
          !Array.isArray(body.entries)
        ) {
          res.status(400).json({ error: 'Davamiyyət məlumatları tam deyil.' });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId!)) {
          res.status(403).json({ error: 'Bu sinif üzrə davamiyyət yazmaq icazəniz yoxdur.' });
          return;
        }
        if (
          req.schoolUser?.role === 'teacher' &&
          req.schoolUser.subject &&
          req.schoolUser.subject.trim().toLowerCase() !== subjectClean.toLowerCase()
        ) {
          res.status(403).json({ error: 'Yalnız öz fənniniz üzrə davamiyyət yaza bilərsiniz.' });
          return;
        }
        const validStatuses: AttendanceStatus[] = ['present', 'absent', 'excused'];
        const added = body.entries
          .filter((e) => isValidId(e?.studentId) && validStatuses.includes(e.status))
          .slice(0, 60)
          .map((e, idx) => ({
            id: `att_${Date.now()}_${idx}`,
            studentId: e.studentId,
            classId: body.classId as string,
            date: body.date as string,
            period: Math.min(10, Math.max(1, Number(body.period))),
            subject: subjectClean,
            status: e.status,
            reason: sanitizePlainText(e.reason, { maxLength: 200 }) || undefined,
          }));
        await dbSaveAttendanceBatch(body.classId!, body.date!, Number(body.period), added);
        res.json({ ok: true, added });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Davamiyyət yadda saxlanılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Homeworks
  app.post(
    '/api/school/homeworks',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          classId?: string;
          subject?: string;
          title?: string;
          description?: string;
          dueDate?: string;
          teacherName?: string;
          requiresFileSubmission?: boolean;
          attachmentFileId?: string;
        };
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const titleClean = sanitizePlainText(body.title, { maxLength: 160 });
        const descClean = sanitizePlainText(body.description, { maxLength: 1000, multiline: true });
        if (!isValidId(body.classId) || !subjectClean || !titleClean || !isValidIsoDate(body.dueDate)) {
          res.status(400).json({ error: 'Ev tapşırığı məlumatları tam deyil.' });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId!)) {
          res.status(403).json({ error: 'Bu sinfə tapşırıq əlavə etmək icazəniz yoxdur.' });
          return;
        }

        let attachmentMeta:
          | {
              attachmentFileId: string;
              attachmentFileName: string;
              attachmentMimeType: string;
              attachmentSizeBytes: number;
            }
          | undefined;

        if (body.attachmentFileId) {
          if (!isValidId(body.attachmentFileId)) {
            res.status(400).json({ error: 'Əlavə fayl identifikatoru düzgün deyil.' });
            return;
          }
          const storedFile = await dbGetUploadedFileById(body.attachmentFileId);
          if (!storedFile) {
            res.status(404).json({ error: 'Əlavə edilən fayl tapılmadı.' });
            return;
          }
          attachmentMeta = {
            attachmentFileId: storedFile.id,
            attachmentFileName: storedFile.fileName,
            attachmentMimeType: storedFile.mimeType,
            attachmentSizeBytes: storedFile.sizeBytes,
          };
        }

        const hw = {
          id: `hw_${Date.now()}`,
          classId: body.classId!,
          subject: subjectClean,
          title: titleClean,
          description: descClean || 'Dərslikdəki mövzunu təkrar edin.',
          dueDate: body.dueDate!,
          teacherName: req.schoolUser?.fullName || 'Müəllim',
          completedByStudentIds: [],
          requiresFileSubmission: Boolean(body.requiresFileSubmission),
          ...(attachmentMeta || {}),
        };
        await dbInsertHomework(hw);
        const notifs = await dbBroadcastClassNotification({
          classId: hw.classId,
          title: `Yeni ev tapşırığı: ${hw.subject}`,
          message: `"${hw.title}" — Son təhvil: ${hw.dueDate}`,
          dateTime: getNowDateTimeStr(),
        });
        res.json({ ok: true, homework: hw, notifications: notifs });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Ev tapşırığı əlavə edilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/homeworks/toggle',
    requireAuth,
    requireRole('student', 'teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as { homeworkId?: string; studentId?: string };
        const targetStudentId =
          req.schoolUser?.role === 'student'
            ? req.schoolUser.id
            : body.studentId || req.schoolUser?.id;
        if (!isValidId(body.homeworkId) || !isValidId(targetStudentId)) {
          res.status(400).json({ error: 'Tapşırıq identifikatoru tələb olunur.' });
          return;
        }
        const full = await loadFullSchoolState();
        const hw = full.homeworks.find((h) => h.id === body.homeworkId);
        if (!hw) {
          res.status(404).json({ error: 'Ev tapşırığı tapılmadı.' });
          return;
        }
        if (req.schoolUser?.role === 'student' && hw.classId !== req.schoolUser.classId) {
          res.status(403).json({ error: 'Bu tapşırıq sizin sinfə aid deyil.' });
          return;
        }
        if (req.schoolUser?.role === 'teacher' && !canTeacherAccessClass(req.schoolUser, hw.classId)) {
          res.status(403).json({ error: 'Bu sinfin tapşırığını dəyişmək icazəniz yoxdur.' });
          return;
        }
        if (req.schoolUser?.role !== 'student') {
          const targetStudent = await getSchoolUserById(targetStudentId!);
          if (!targetStudent || targetStudent.role !== 'student' || targetStudent.classId !== hw.classId) {
            res.status(400).json({ error: 'Şagird bu ev tapşırığının sinfinə aid deyil.' });
            return;
          }
        }
        const completedByStudentIds = await dbToggleHomeworkForStudent(
          body.homeworkId!,
          targetStudentId!
        );
        res.json({ ok: true, completedByStudentIds });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Tapşırıq statusu yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/homeworks/submit',
    requireAuth,
    requireRole('student', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          homeworkId?: string;
          fileId?: string;
          studentNote?: string;
        };
        if (!req.schoolUser || !isValidId(body.homeworkId) || !isValidId(body.fileId)) {
          res.status(400).json({ error: 'Ev tapşırığı və yüklənmiş fayl tələb olunur.' });
          return;
        }
        const full = await loadFullSchoolState();
        const hw = full.homeworks.find((h) => h.id === body.homeworkId);
        if (!hw) {
          res.status(404).json({ error: 'Ev tapşırığı tapılmadı.' });
          return;
        }
        if (req.schoolUser.role === 'student' && hw.classId !== req.schoolUser.classId) {
          res.status(403).json({ error: 'Bu tapşırıq sizin sinfə aid deyil.' });
          return;
        }
        const storedFile = await dbGetUploadedFileById(body.fileId!);
        if (!storedFile) {
          res.status(404).json({ error: 'Yüklənmiş fayl tapılmadı.' });
          return;
        }
        if (
          req.schoolUser.role === 'student' &&
          storedFile.uploadedByUserId !== req.schoolUser.id
        ) {
          res.status(403).json({ error: 'Bu fayla istifadə icazəniz yoxdur.' });
          return;
        }
        const noteClean = sanitizePlainText(body.studentNote, { maxLength: 500, multiline: true });
        const result = await dbUpsertHomeworkSubmission({
          homeworkId: hw.id,
          studentId: req.schoolUser.id,
          studentName: req.schoolUser.fullName,
          classId: hw.classId,
          fileId: storedFile.id,
          fileName: storedFile.fileName,
          mimeType: storedFile.mimeType,
          sizeBytes: storedFile.sizeBytes,
          studentNote: noteClean || undefined,
          submittedAt: getNowDateTimeStr(),
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Ev tapşırığı təhvil verilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/homeworks/review',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          submissionId?: string;
          status?: HomeworkSubmissionStatus;
          grade?: number | null;
          teacherFeedback?: string;
        };
        const allowedStatuses: HomeworkSubmissionStatus[] = ['Yoxlanılıb', 'Yenidən işlənməli'];
        if (
          !req.schoolUser ||
          !isValidId(body.submissionId) ||
          !body.status ||
          !allowedStatuses.includes(body.status)
        ) {
          res.status(400).json({ error: 'Yoxlama statusu və ya təhvil identifikatoru düzgün deyil.' });
          return;
        }
        const submission = await dbGetHomeworkSubmissionById(body.submissionId!);
        if (!submission) {
          res.status(404).json({ error: 'Şagirdin təhvil verdiyi iş tapılmadı.' });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, submission.classId)) {
          res.status(403).json({ error: 'Bu sinfin tapşırığını yoxlamaq icazəniz yoxdur.' });
          return;
        }

        let cleanGrade: number | null = null;
        if (body.grade !== null && body.grade !== undefined && String(body.grade).trim() !== '') {
          const num = Math.round(Number(body.grade));
          if (Number.isNaN(num) || num < 0 || num > 100) {
            res.status(400).json({ error: 'Qiymət / bal 0–100 aralığında tam ədəd olmalıdır.' });
            return;
          }
          cleanGrade = num;
        }

        const feedbackClean = sanitizePlainText(body.teacherFeedback, {
          maxLength: 800,
          multiline: true,
        });
        const full = await loadFullSchoolState();
        const hw = full.homeworks.find((h) => h.id === submission.homeworkId);
        const reviewedAt = getNowDateTimeStr();
        const reviewedBy = req.schoolUser.fullName;

        const { notification } = await dbReviewHomeworkSubmission({
          id: submission.id,
          status: body.status,
          grade: cleanGrade,
          teacherFeedback: feedbackClean || undefined,
          reviewedBy,
          reviewedAt,
          homeworkTitle: hw?.title || 'Ev tapşırığı',
          studentId: submission.studentId,
        });

        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: reviewedAt,
          actorName: reviewedBy,
          actorRole: req.schoolUser.role,
          actionType: 'Ev tapşırığı yoxlanışı',
          targetSummary: `${submission.studentName} · ${hw?.title || submission.homeworkId}`,
          details: `Status: ${body.status}${cleanGrade !== null ? ` · Qiymət: ${cleanGrade}` : ''}`,
        });

        res.json({
          ok: true,
          status: body.status,
          grade: cleanGrade,
          teacherFeedback: feedbackClean || undefined,
          reviewedBy,
          reviewedAt,
          notification,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Tapşırıq yoxlanışı qeydə alınmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Exams
  app.post(
    '/api/school/exams',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          classId?: string;
          subject?: string;
          type?: 'KSQ' | 'BSQ';
          title?: string;
          date?: string;
          time?: string;
          room?: string;
          topics?: string;
        };
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const titleClean = sanitizePlainText(body.title, { maxLength: 160 });
        const timeClean = sanitizePlainText(body.time, { maxLength: 20 });
        if (!isValidId(body.classId) || !subjectClean || !titleClean || !isValidIsoDate(body.date) || !timeClean) {
          res.status(400).json({ error: 'İmtahan məlumatları tam deyil.' });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId!)) {
          res.status(403).json({ error: 'Bu sinfə imtahan əlavə etmək icazəniz yoxdur.' });
          return;
        }
        const exam = {
          id: `ex_${Date.now()}`,
          classId: body.classId!,
          subject: subjectClean,
          type: (body.type === 'BSQ' ? 'BSQ' : 'KSQ') as 'KSQ' | 'BSQ',
          title: titleClean,
          date: body.date!,
          time: timeClean,
          room: sanitizePlainText(body.room, { maxLength: 40 }) || '204',
          topics: sanitizePlainText(body.topics, { maxLength: 500 }) || 'Cari bölmə üzrə tapşırıqlar',
        };
        await dbInsertExam(exam);
        res.json({ ok: true, exam });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'İmtahan əlavə edilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Parent formal requests & teacher replies
  app.post(
    '/api/school/parent-messages',
    requireAuth,
    requireRole('parent', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as Omit<ParentMessage, 'id' | 'createdAt' | 'status'>;
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 160 });
        const bodyClean = sanitizePlainText(body.body, { maxLength: 2000, multiline: true });
        if (!isValidId(body.studentId) || !isValidId(body.recipientTeacherId) || !subjectClean || !bodyClean) {
          res.status(400).json({ error: 'Müraciət məlumatları tam deyil.' });
          return;
        }
        if (
          req.schoolUser?.role === 'parent' &&
          !req.schoolUser.childIds?.includes(body.studentId!)
        ) {
          res.status(403).json({ error: 'Yalnız öz övladınız üçün müraciət göndərə bilərsiniz.' });
          return;
        }
        const student = await getSchoolUserById(body.studentId!);
        const teacher = await getSchoolUserById(body.recipientTeacherId!);
        if (!student || !teacher) {
          res.status(404).json({ error: 'Şagird və ya müəllim tapılmadı.' });
          return;
        }
        const allowedTypes: ParentMessage['type'][] = ['İcazə ərizəsi', 'Müraciət'];
        const safeType = allowedTypes.includes(body.type) ? body.type : 'Müraciət';
        const resolvedParentId =
          req.schoolUser?.role === 'parent'
            ? req.schoolUser.id
            : student.parentId || req.schoolUser?.id || '';
        const resolvedParentUser =
          resolvedParentId && resolvedParentId !== req.schoolUser?.id
            ? await getSchoolUserById(resolvedParentId)
            : req.schoolUser;
        const newMsg: ParentMessage = {
          id: `msg_${Date.now()}`,
          parentId: resolvedParentId,
          parentName: resolvedParentUser?.fullName || req.schoolUser?.fullName || 'Valideyn',
          studentId: student.id,
          studentName: student.fullName,
          classId: student.classId || body.classId,
          recipientTeacherId: teacher.id,
          recipientName: teacher.fullName,
          type: safeType,
          absenceDate: isValidIsoDate(body.absenceDate) ? body.absenceDate : undefined,
          subject: subjectClean,
          body: bodyClean,
          createdAt: getNowDateTimeStr(),
          status: 'Gözləmədə',
        };
        await dbInsertParentMessage(newMsg);
        res.json({ ok: true, message: newMsg });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Müraciət göndərilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/parent-messages/reply',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          messageId?: string;
          reply?: string;
          status?: ParentMessage['status'];
        };
        const replyClean = sanitizePlainText(body.reply, { maxLength: 1500, multiline: true });
        const validStatuses: ParentMessage['status'][] = ['Gözləmədə', 'Təsdiqləndi', 'Cavablandı'];
        if (!isValidId(body.messageId) || !replyClean || !body.status || !validStatuses.includes(body.status)) {
          res.status(400).json({ error: 'Cavab mətni və status tələb olunur.' });
          return;
        }
        const targetMsg = await dbGetParentMessageById(body.messageId!);
        if (!targetMsg) {
          res.status(404).json({ error: 'Müraciət tapılmadı.' });
          return;
        }
        if (
          req.schoolUser?.role === 'teacher' &&
          targetMsg.recipientTeacherId !== req.schoolUser.id &&
          req.schoolUser.homeroomClassId !== targetMsg.classId
        ) {
          res.status(403).json({ error: 'Bu müraciəti cavablandırmaq icazəniz yoxdur.' });
          return;
        }
        await dbReplyParentMessage(body.messageId!, replyClean, body.status);
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Cavab göndərilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Notifications (Broadcast, Risk Alert, Mark Read)
  app.post(
    '/api/school/notifications/broadcast',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as { classId?: string; title?: string; message?: string };
        const titleClean = sanitizePlainText(body.title, { maxLength: 160 });
        const msgClean = sanitizePlainText(body.message, { maxLength: 1200, multiline: true });
        if (!isValidId(body.classId) || !titleClean || !msgClean) {
          res.status(400).json({ error: 'Bildiriş məlumatları tam deyil.' });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId!)) {
          res.status(403).json({ error: 'Bu sinfə bildiriş göndərmək icazəniz yoxdur.' });
          return;
        }
        const created = await dbBroadcastClassNotification({
          classId: body.classId!,
          title: titleClean,
          message: msgClean,
          dateTime: getNowDateTimeStr(),
        });
        res.json({ ok: true, notifications: created });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Bildiriş göndərilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/notifications/risk-alert',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as { studentId?: string; reasons?: string[] };
        if (!isValidId(body.studentId)) {
          res.status(400).json({ error: 'Şagird seçilməyib.' });
          return;
        }
        const student = await getSchoolUserById(body.studentId!);
        if (!student || student.role !== 'student') {
          res.status(404).json({ error: 'Şagird tapılmadı.' });
          return;
        }
        if (student.classId && !canTeacherAccessClass(req.schoolUser, student.classId)) {
          res.status(403).json({ error: 'Bu sinfin şagirdi üçün risk xəbərdarlığı göndərmək icazəniz yoxdur.' });
          return;
        }
        const reasonsClean = Array.isArray(body.reasons)
          ? body.reasons
              .map((r) => sanitizePlainText(r, { maxLength: 200 }))
              .filter(Boolean)
              .slice(0, 6)
          : [];
        const reasonsText =
          reasonsClean.length > 0
            ? reasonsClean.join('; ')
            : 'Akademik göstəricilər və davamiyyət üzrə fərdi diqqət tələb olunur.';
        const created = await dbSendParentRiskNotification({
          studentId: student.id,
          title: `Erkən Risk Radarı: ${student.fullName}`,
          message: `${req.schoolUser?.fullName || 'Müəllim'} tərəfindən xəbərdarlıq: ${reasonsText}`,
          dateTime: getNowDateTimeStr(),
        });
        res.json({ ok: true, notifications: created });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Risk xəbərdarlığı göndərilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post('/api/school/notifications/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const body = (req.body || {}) as { id?: string };
      if (body.id !== undefined && !isValidId(body.id)) {
        res.status(400).json({ error: 'Bildiriş identifikatoru düzgün deyil.' });
        return;
      }
      await dbMarkNotificationRead(req.schoolUser, body.id);
      res.json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Bildiriş yenilənmədi.';
      res.status(500).json({ error: message });
    }
  });
}
