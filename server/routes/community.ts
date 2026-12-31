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


export function registerCommunityRoutes(app: express.Express, limiters: ServerRateLimiters): void {
  const { feedbackRateLimiter } = limiters;
  app.post(
    '/api/school/room-bookings/review',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          id?: string;
          status?: ApprovalStatus;
          rejectionReason?: string;
        };
        if (!isValidId(body.id) || (body.status !== 'Təsdiqləndi' && body.status !== 'Rədd edildi')) {
          res.status(400).json({ error: 'Bron qərarı düzgün deyil.' });
          return;
        }
        const reasonClean = sanitizePlainText(body.rejectionReason, { maxLength: 300 });
        await dbReviewRoomBooking({
          id: body.id!,
          status: body.status,
          rejectionReason: reasonClean || undefined,
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Otaq bronu qərarı',
          targetSummary: `Bron #${body.id}`,
          details: `Status: ${body.status}${reasonClean ? ` (${reasonClean})` : ''}`,
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Bron yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Student Class Transfer & Soft-Archive
  app.post(
    '/api/school/students/transfer',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as { studentId?: string; newClassId?: string };
        if (!isValidId(body.studentId) || !isValidId(body.newClassId)) {
          res.status(400).json({ error: 'Şagird və hədəf sinif seçilməlidir.' });
          return;
        }
        const student = await getSchoolUserById(body.studentId!);
        if (!student) {
          res.status(404).json({ error: 'Şagird tapılmadı.' });
          return;
        }
        await dbTransferStudentClass(body.studentId!, body.newClassId!);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Şagird sinif köçürməsi',
          targetSummary: student.fullName,
          details: `${student.classId || '—'} → ${body.newClassId} (bütün qiymət və davamiyyət tarixçəsi daşındı).`,
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Köçürmə uğursuz oldu.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/students/archive',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          studentId?: string;
          archived?: boolean;
          archiveReason?: string;
        };
        if (!isValidId(body.studentId) || typeof body.archived !== 'boolean') {
          res.status(400).json({ error: 'Arxivləmə parametrləri düzgün deyil.' });
          return;
        }
        const student = await getSchoolUserById(body.studentId!);
        if (!student) {
          res.status(404).json({ error: 'Şagird tapılmadı.' });
          return;
        }
        const reasonClean = sanitizePlainText(body.archiveReason, { maxLength: 300 });
        const archivedAt = body.archived ? getTodayStr() : undefined;
        await dbSetStudentArchiveStatus({
          studentId: body.studentId!,
          archived: body.archived,
          archivedAt,
          archiveReason: reasonClean || undefined,
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: body.archived ? 'Şagird arxivləmə' : 'Arxivdən bərpa',
          targetSummary: student.fullName,
          details: body.archived
            ? `Arxivə keçirildi. Səbəb: ${reasonClean || 'Məzun / Başqa məktəbə keçid'}`
            : 'Şagird aktiv siyahıya bərpa edildi.',
        });
        res.json({ ok: true, archivedAt });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Arxiv əməliyyatı uğursuz oldu.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Discipline, Praise & Honors Board
  app.post(
    '/api/school/discipline',
    requireAuth,
    requireRole('admin', 'teacher'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          studentId?: string;
          type?: DisciplineRecordType;
          title?: string;
          description?: string;
        };
        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        const descClean = sanitizePlainText(body.description, { maxLength: 1000, multiline: true });
        if (!isValidId(body.studentId) || !body.type || !titleClean || !descClean) {
          res.status(400).json({ error: 'Qeydiyyat məlumatları tam deyil.' });
          return;
        }
        const student = await getSchoolUserById(body.studentId!);
        if (!student || student.role !== 'student') {
          res.status(404).json({ error: 'Şagird tapılmadı.' });
          return;
        }
        if (student.classId && !canTeacherAccessClass(req.schoolUser, student.classId)) {
          res.status(403).json({ error: 'Bu sinfin şagirdi üçün intizam/tərif qeydi icazəniz yoxdur.' });
          return;
        }
        const allowedTypes: DisciplineRecordType[] = ['Tərif', 'Olimpiada', 'İntizam'];
        const record: DisciplinePraiseRecord = {
          id: `disc_${Date.now()}`,
          studentId: student.id,
          studentName: student.fullName,
          classId: student.classId || '10A_Az',
          type: allowedTypes.includes(body.type) ? body.type : 'Tərif',
          title: titleClean,
          description: descClean,
          date: getTodayStr(),
          issuedBy: req.schoolUser?.fullName || 'Direktor',
          publishedToHonors: false,
        };
        const notificationsCreated = await dbInsertDisciplineRecord(record, getNowDateTimeStr());
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: req.schoolUser?.role || 'admin',
          actionType: `${record.type} qeydiyyatı`,
          targetSummary: student.fullName,
          details: `${record.title} — Valideynə avtomatik bildiriş göndərildi.`,
        });
        res.json({ ok: true, record, notifications: notificationsCreated });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Qeydiyyat əlavə edilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/discipline/publish-honors',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          recordId?: string;
          fullName?: string;
          className?: string;
          achievement?: string;
          metric?: string;
          category?: string;
          description?: string;
          mentorName?: string;
          competition?: string;
          year?: string;
          photoUrl?: string;
          highlights?: string[];
        };
        const fullNameClean = sanitizePlainText(body.fullName, { maxLength: 100 });
        const achievementClean = sanitizePlainText(body.achievement, { maxLength: 200 });
        if (!isValidId(body.recordId) || !fullNameClean || !achievementClean) {
          res.status(400).json({ error: 'Şərəf lövhəsi məlumatları tam deyil.' });
          return;
        }
        const descriptionClean = sanitizePlainText(body.description, { maxLength: 800 });
        const mentorClean = sanitizePlainText(body.mentorName, { maxLength: 100 });
        const competitionClean = sanitizePlainText(body.competition, { maxLength: 160 });
        const yearClean = sanitizePlainText(body.year, { maxLength: 20 });
        const photoUrlClean =
          typeof body.photoUrl === 'string' &&
          (body.photoUrl.trim().startsWith('https://') ||
            body.photoUrl.trim().startsWith('http://') ||
            body.photoUrl.trim().startsWith('/'))
            ? body.photoUrl.trim().slice(0, 500)
            : '';
        const highlightsClean = Array.isArray(body.highlights)
          ? body.highlights
              .map((h) => sanitizePlainText(h, { maxLength: 140 }))
              .filter(Boolean)
              .slice(0, 8)
          : [];
        const honor: HonorsStudent = {
          id: `h_${Date.now()}`,
          fullName: fullNameClean,
          className: sanitizePlainText(body.className, { maxLength: 32 }) || '10A Az',
          achievement: achievementClean,
          metric: sanitizePlainText(body.metric, { maxLength: 80 }) || 'Direktor Təşəkkürnaməsi',
          category: sanitizePlainText(body.category, { maxLength: 60 }) || 'Akademik Uğur',
          ...(descriptionClean ? { description: descriptionClean } : {}),
          ...(mentorClean ? { mentorName: mentorClean } : {}),
          ...(competitionClean ? { competition: competitionClean } : {}),
          ...(yearClean ? { year: yearClean } : {}),
          ...(photoUrlClean ? { photoUrl: photoUrlClean } : {}),
          ...(highlightsClean.length > 0 ? { highlights: highlightsClean } : {}),
        };
        await dbPublishDisciplineToHonors(body.recordId!, honor);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Şərəf Lövhəsi nəşri',
          targetSummary: honor.fullName,
          details: `"${honor.achievement}" ictimai ana səhifədəki Şərəf Lövhəsinə çıxarıldı.`,
        });
        res.json({ ok: true, honor });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Şərəf lövhəsinə əlavə edilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.put(
    '/api/school/honors/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const honorId = req.params.id;
        if (!isValidId(honorId)) {
          res.status(400).json({ error: 'Yanlış identifikator.' });
          return;
        }
        const body = req.body as {
          fullName?: string;
          className?: string;
          achievement?: string;
          metric?: string;
          category?: string;
          description?: string;
          mentorName?: string;
          competition?: string;
          year?: string;
          photoUrl?: string;
          highlights?: string[];
        };
        const fullNameClean = sanitizePlainText(body.fullName, { maxLength: 100 });
        const achievementClean = sanitizePlainText(body.achievement, { maxLength: 200 });
        if (!fullNameClean || !achievementClean) {
          res.status(400).json({ error: 'Şagirdin adı və nailiyyəti boş ola bilməz.' });
          return;
        }
        const descriptionClean = sanitizePlainText(body.description, { maxLength: 800 });
        const mentorClean = sanitizePlainText(body.mentorName, { maxLength: 100 });
        const competitionClean = sanitizePlainText(body.competition, { maxLength: 160 });
        const yearClean = sanitizePlainText(body.year, { maxLength: 20 });
        const photoUrlClean =
          typeof body.photoUrl === 'string' &&
          (body.photoUrl.trim().startsWith('https://') ||
            body.photoUrl.trim().startsWith('http://') ||
            body.photoUrl.trim().startsWith('/'))
            ? body.photoUrl.trim().slice(0, 500)
            : '';
        const highlightsClean = Array.isArray(body.highlights)
          ? body.highlights
              .map((h) => sanitizePlainText(h, { maxLength: 140 }))
              .filter(Boolean)
              .slice(0, 8)
          : [];
        const updated = await dbUpdateHonorStudent(honorId, {
          fullName: fullNameClean,
          className: sanitizePlainText(body.className, { maxLength: 32 }) || '10A Az',
          achievement: achievementClean,
          metric: sanitizePlainText(body.metric, { maxLength: 80 }) || 'Fərqlənmə',
          category: sanitizePlainText(body.category, { maxLength: 60 }) || 'Akademik Uğur',
          ...(descriptionClean ? { description: descriptionClean } : {}),
          ...(mentorClean ? { mentorName: mentorClean } : {}),
          ...(competitionClean ? { competition: competitionClean } : {}),
          ...(yearClean ? { year: yearClean } : {}),
          ...(photoUrlClean ? { photoUrl: photoUrlClean } : {}),
          ...(highlightsClean.length > 0 ? { highlights: highlightsClean } : {}),
        });
        if (!updated) {
          res.status(404).json({ error: 'Şərəf lövhəsi qeydi tapılmadı.' });
          return;
        }
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Şərəf Lövhəsi redaktəsi',
          targetSummary: updated.fullName,
          details: `"${updated.achievement}" yazısı yeniləndi.`,
        });
        res.json({ ok: true, honor: updated });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Şərəf lövhəsi qeydi yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/school/honors/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const honorId = req.params.id;
        if (!isValidId(honorId)) {
          res.status(400).json({ error: 'Yanlış identifikator.' });
          return;
        }
        const removed = await dbDeleteHonorStudent(honorId);
        if (!removed) {
          res.status(404).json({ error: 'Şərəf lövhəsi qeydi tapılmadı.' });
          return;
        }
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Şərəf Lövhəsindən silmə',
          targetSummary: removed.fullName,
          details: `"${removed.achievement}" şərəf lövhəsindən silindi.`,
        });
        res.json({ ok: true, deletedId: honorId });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Şərəf lövhəsi qeydi silinmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Director Appointments & Urgent Announcements
  app.post(
    '/api/school/director-appointments',
    requireAuth,
    requireRole('parent', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          studentId?: string;
          studentName?: string;
          preferredDate?: string;
          preferredTime?: string;
          topic?: string;
          notes?: string;
        };
        const topicClean = sanitizePlainText(body.topic, { maxLength: 200 });
        const timeClean = sanitizePlainText(body.preferredTime, { maxLength: 20 });
        if (!isValidIsoDate(body.preferredDate) || !timeClean || !topicClean || !req.schoolUser) {
          res.status(400).json({ error: 'Görüş təyinatı məlumatları tam deyil.' });
          return;
        }
        let resolvedStudentName = sanitizePlainText(body.studentName, { maxLength: 100 }) || 'Ümumi müraciət';
        if (body.studentId) {
          if (!isValidId(body.studentId)) {
            res.status(400).json({ error: 'Şagird identifikatoru düzgün deyil.' });
            return;
          }
          if (
            req.schoolUser.role === 'parent' &&
            !req.schoolUser.childIds?.includes(body.studentId)
          ) {
            res.status(403).json({ error: 'Yalnız öz övladınız üçün görüş təyin edə bilərsiniz.' });
            return;
          }
          const st = await getSchoolUserById(body.studentId);
          if (st) resolvedStudentName = st.fullName;
        }
        const appt: DirectorAppointment = {
          id: `appt_${Date.now()}`,
          parentId: req.schoolUser.id,
          parentName: req.schoolUser.fullName,
          studentId: body.studentId,
          studentName: resolvedStudentName,
          preferredDate: body.preferredDate!,
          preferredTime: timeClean,
          topic: topicClean,
          notes: sanitizePlainText(body.notes, { maxLength: 1000, multiline: true }),
          status: 'Gözləmədə',
          createdAt: getNowDateTimeStr(),
        };
        await dbInsertDirectorAppointment(appt);
        res.json({ ok: true, appointment: appt });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Görüş sorğusu göndərilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/director-appointments/update',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          id?: string;
          status?: AppointmentStatus;
          directorReply?: string;
        };
        const validStatuses: AppointmentStatus[] = ['Gözləmədə', 'Təsdiqləndi', 'Tamamlandı', 'Ləğv edildi'];
        if (!isValidId(body.id) || !body.status || !validStatuses.includes(body.status)) {
          res.status(400).json({ error: 'Müraciət yenilənmə məlumatları tam deyil.' });
          return;
        }
        const replyClean = sanitizePlainText(body.directorReply, { maxLength: 800, multiline: true });
        await dbUpdateDirectorAppointment({
          id: body.id!,
          status: body.status,
          directorReply: replyClean || undefined,
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Direktor görüşü cavabı',
          targetSummary: `Görüş #${body.id}`,
          details: `Status: ${body.status}${replyClean ? ` · Qeyd: ${replyClean}` : ''}`,
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Görüş statusu yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Internal Feedback & Suggestions System ("Geri Bildirim və Təkliflər")
  const VALID_FEEDBACK_CATEGORIES: FeedbackCategory[] = [
    'Təklif',
    'Texniki xəta',
    'Şikayət / İrad',
  ];
  const VALID_FEEDBACK_STATUSES: FeedbackStatus[] = ['Yeni', 'Baxıldı'];

  app.post('/api/public/feedback', feedbackRateLimiter, async (req, res) => {
    try {
      const body = (req.body || {}) as {
        senderName?: string;
        senderClass?: string;
        category?: string;
        message?: string;
      };
      const category = typeof body.category === 'string' ? body.category : '';
      if (!VALID_FEEDBACK_CATEGORIES.includes(category as FeedbackCategory)) {
        res.status(400).json({ error: 'Kateqoriya düzgün seçilməyib.' });
        return;
      }
      const messageClean = sanitizePlainText(body.message, {
        maxLength: 2000,
        multiline: true,
      });
      if (messageClean.length < 5) {
        res.status(400).json({ error: 'Mesaj ən azı 5 simvoldan ibarət olmalıdır.' });
        return;
      }
      const senderNameClean =
        sanitizePlainText(body.senderName, { maxLength: 100 }) || 'Qonaq';
      const senderClassClean = sanitizePlainText(body.senderClass, { maxLength: 40 });
      const item: FeedbackItem = {
        id: `fb_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        senderName: senderNameClean,
        senderRole: 'guest',
        senderClass: senderClassClean || undefined,
        category: category as FeedbackCategory,
        message: messageClean,
        createdAt: getNowDateTimeStr(),
        status: 'Yeni',
      };
      await dbInsertFeedback(item);
      res.status(201).json({ ok: true, id: item.id });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Geri bildirim göndərilmədi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/school/feedback', requireAuth, feedbackRateLimiter, async (req: AuthRequest, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: 'Giriş tələb olunur.' });
        return;
      }
      const body = (req.body || {}) as {
        category?: string;
        message?: string;
      };
      const category = typeof body.category === 'string' ? body.category : '';
      if (!VALID_FEEDBACK_CATEGORIES.includes(category as FeedbackCategory)) {
        res.status(400).json({ error: 'Kateqoriya düzgün seçilməyib.' });
        return;
      }
      const messageClean = sanitizePlainText(body.message, {
        maxLength: 2000,
        multiline: true,
      });
      if (messageClean.length < 5) {
        res.status(400).json({ error: 'Mesaj ən azı 5 simvoldan ibarət olmalıdır.' });
        return;
      }
      const senderClass =
        dbGetClassNameById(req.schoolUser.classId) ||
        dbGetClassNameById(req.schoolUser.homeroomClassId);
      const item: FeedbackItem = {
        id: `fb_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        senderName: req.schoolUser.fullName,
        senderRole: req.schoolUser.role,
        senderClass,
        category: category as FeedbackCategory,
        message: messageClean,
        createdAt: getNowDateTimeStr(),
        status: 'Yeni',
      };
      await dbInsertFeedback(item);
      res.status(201).json({
        ok: true,
        id: item.id,
        feedback: req.schoolUser.role === 'admin' ? item : undefined,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Geri bildirim göndərilmədi.';
      res.status(500).json({ error: message });
    }
  });

  app.post(
    '/api/school/feedback/:id/status',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const id = req.params.id;
        const body = (req.body || {}) as { status?: string };
        const status = typeof body.status === 'string' ? body.status : '';
        if (!isValidId(id) || !VALID_FEEDBACK_STATUSES.includes(status as FeedbackStatus)) {
          res.status(400).json({ error: 'Sorğu parametrləri düzgün deyil.' });
          return;
        }
        const updated = await dbUpdateFeedbackStatus(id, status as FeedbackStatus);
        if (!updated) {
          res.status(404).json({ error: 'Geri bildirim tapılmadı.' });
          return;
        }
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Geri bildirim statusu',
          targetSummary: `${updated.category} · ${updated.senderName}`,
          details: `Status: ${updated.status}`,
        });
        res.json({ ok: true, feedback: updated });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Status yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/school/feedback/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const id = req.params.id;
        if (!isValidId(id)) {
          res.status(400).json({ error: 'İdentifikator düzgün deyil.' });
          return;
        }
        const deleted = await dbDeleteFeedback(id);
        if (!deleted) {
          res.status(404).json({ error: 'Geri bildirim tapılmadı.' });
          return;
        }
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Geri bildirim silindi',
          targetSummary: `Bildirim #${id}`,
          details: 'Direktor tərəfindən silindi.',
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Geri bildirim silinmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/notifications/urgent',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          scope?: 'all' | 'teachers' | 'class';
          classId?: string;
          title?: string;
          message?: string;
        };
        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        const msgClean = sanitizePlainText(body.message, { maxLength: 1500, multiline: true });
        if (!body.scope || !titleClean || !msgClean) {
          res.status(400).json({ error: 'Təcili elan məlumatları tam deyil.' });
          return;
        }
        const created = await dbSendUrgentBroadcast({
          scope: body.scope,
          classId: isValidId(body.classId) ? body.classId : undefined,
          title: titleClean,
          message: msgClean,
          dateTime: getNowDateTimeStr(),
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Təcili Elan yayımı',
          targetSummary:
            body.scope === 'all'
              ? 'Bütün məktəb'
              : body.scope === 'teachers'
              ? 'Müəllim heyəti'
              : `Sinif: ${body.classId}`,
          details: `${titleClean} — ${msgClean.slice(0, 120)}`,
        });
        res.json({ ok: true, notifications: created });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Təcili elan göndərilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.get('/api/chat/messages', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const messages = await dbGetChatMessagesForUser(req.schoolUser.id);
      res.json({ messages });
    } catch {
      res.status(500).json({ error: 'Mesajlar yüklənmədi.' });
    }
  });
}
