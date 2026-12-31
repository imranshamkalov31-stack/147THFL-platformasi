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


export function registerOperationsAndFileRoutes(app: express.Express): void {
  // Admin: Reset database to demo seed
  app.post(
    '/api/school/reset-demo',
    requireAuth,
    requireRole('admin'),
    async (_req: AuthRequest, res) => {
      try {
        const state = await resetDatabaseToSeed();
        res.json({ ok: true, state });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sıfırlama uğursuz oldu.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Director: Delete Exam (KSQ/BSQ schedule management)
  app.delete(
    '/api/school/exams/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: 'Keçərli imtahan identifikatoru tələb olunur.' });
          return;
        }
        await dbDeleteExam(req.params.id);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'KSQ/BSQ ləğvi',
          targetSummary: `İmtahan ID: ${req.params.id}`,
          details: 'Planlanmış summativ imtahan akademik təqvimdən çıxarıldı.',
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'İmtahan silinmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Approvals & Control Center
  app.post(
    '/api/school/approvals',
    requireAuth,
    requireRole('teacher', 'admin', 'parent'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          kind?: ApprovalKind;
          title?: string;
          classId?: string;
          date?: string;
          details?: string;
        };
        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        const detailsClean = sanitizePlainText(body.details, { maxLength: 1500, multiline: true });
        if (!body.kind || !titleClean || !detailsClean || !req.schoolUser) {
          res.status(400).json({ error: 'Təsdiq sorğusu məlumatları tam deyil.' });
          return;
        }
        if (req.schoolUser.role === 'parent' && body.kind !== 'parent_request') {
          res.status(403).json({ error: 'Valideyn yalnız icazə/müraciət sorğusu yarada bilər.' });
          return;
        }
        const item: ApprovalRequest = {
          id: `appr_${Date.now()}`,
          kind: body.kind,
          title: titleClean,
          requesterName: req.schoolUser.fullName,
          requesterRole: req.schoolUser.role,
          classId: isValidId(body.classId) ? body.classId : undefined,
          date: isValidIsoDate(body.date) ? body.date! : getTodayStr(),
          details: detailsClean,
          status: 'Gözləmədə',
          createdAt: getNowDateTimeStr(),
        };
        await dbInsertApprovalRequest(item);
        res.json({ ok: true, approval: item });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sorğu göndərilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/approvals/review',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          id?: string;
          status?: ApprovalStatus;
          rejectionReason?: string;
        };
        if (!body.id || (body.status !== 'Təsdiqləndi' && body.status !== 'Rədd edildi')) {
          res.status(400).json({ error: 'Təsdiq qərarı düzgün deyil.' });
          return;
        }
        const reviewedAt = getNowDateTimeStr();
        const reviewedBy = req.schoolUser?.fullName || 'Direktor';
        await dbReviewApprovalRequest({
          id: body.id,
          status: body.status,
          reviewedBy,
          reviewedAt,
          rejectionReason: body.rejectionReason?.trim(),
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: reviewedAt,
          actorName: reviewedBy,
          actorRole: 'admin',
          actionType: 'Təsdiq əməliyyatı',
          targetSummary: `Sorğu #${body.id}`,
          details:
            body.status === 'Təsdiqləndi'
              ? 'Direktor tərəfindən təsdiqləndi.'
              : `Rədd edildi. Səbəb: ${body.rejectionReason?.trim() || 'Qeyd edilməyib'}`,
        });
        res.json({ ok: true, reviewedBy, reviewedAt });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Qərar qeydə alınmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Teacher Substitutions
  app.post(
    '/api/school/substitutions',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          absentTeacherId?: string;
          substituteTeacherId?: string;
          classId?: string;
          subject?: string;
          date?: string;
          period?: number;
          note?: string;
        };
        if (
          !body.absentTeacherId ||
          !body.substituteTeacherId ||
          !body.classId ||
          !body.subject?.trim() ||
          !body.date ||
          !body.period
        ) {
          res.status(400).json({ error: 'Əvəzetmə məlumatları tam deyil.' });
          return;
        }
        const absentTeacher = await getSchoolUserById(body.absentTeacherId);
        const subTeacher = await getSchoolUserById(body.substituteTeacherId);
        if (!absentTeacher || !subTeacher) {
          res.status(404).json({ error: 'Müəllim tapılmadı.' });
          return;
        }
        const sub: TeacherSubstitution = {
          id: `sub_${Date.now()}`,
          absentTeacherId: absentTeacher.id,
          absentTeacherName: absentTeacher.fullName,
          substituteTeacherId: subTeacher.id,
          substituteTeacherName: subTeacher.fullName,
          classId: body.classId,
          subject: body.subject.trim(),
          date: body.date,
          period: Number(body.period),
          note: body.note?.trim(),
          createdAt: getNowDateTimeStr(),
        };
        await dbInsertSubstitution(sub);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Əvəzetmə təyinatı',
          targetSummary: `${sub.classId} · ${sub.subject} (${sub.period}-ci dərs)`,
          details: `${sub.absentTeacherName} əvəzinə ${sub.substituteTeacherName} təyin edildi (${sub.date}).`,
        });
        res.json({ ok: true, substitution: sub });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Əvəzetmə qeydə alınmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/school/substitutions/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        await dbDeleteSubstitution(req.params.id);
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Əvəzetmə silinmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // School Rooms / Cabinets Management (Director only)
  app.post(
    '/api/school/rooms',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          name?: string;
          category?: string;
          capacity?: number;
          floor?: string;
        };
        const nameClean = sanitizePlainText(body.name, { maxLength: 80 });
        if (!nameClean) {
          res.status(400).json({ error: 'Kabinet adı tələb olunur.' });
          return;
        }
        const full = await loadFullSchoolState();
        if (full.rooms.some((r) => r.name.trim().toLowerCase() === nameClean.toLowerCase())) {
          res.status(409).json({ error: 'Bu adda kabinet artıq mövcuddur.' });
          return;
        }
        const room: SchoolRoom = {
          id: `room_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          name: nameClean,
          category: sanitizePlainText(body.category, { maxLength: 40 }) || 'Kabinet',
          capacity: Math.min(500, Math.max(1, Math.round(Number(body.capacity) || 30))),
          floor: sanitizePlainText(body.floor, { maxLength: 40 }) || undefined,
        };
        await dbInsertSchoolRoom(room);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Kabinet yaradılması',
          targetSummary: room.name,
          details: `Kateqoriya: ${room.category} · Tutum: ${room.capacity}${room.floor ? ` · ${room.floor}` : ''}`,
        });
        res.json({ ok: true, room });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Kabinet yaradılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/school/rooms/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: 'Keçərli kabinet identifikatoru tələb olunur.' });
          return;
        }
        const deleted = await dbDeleteSchoolRoom(req.params.id);
        if (!deleted) {
          res.status(404).json({ error: 'Kabinet tapılmadı.' });
          return;
        }
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: 'admin',
          actionType: 'Kabinet silinməsi',
          targetSummary: deleted.name,
          details: `Məktəb kabinet siyahısından silindi (${deleted.category}).`,
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Kabinet silinmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Secure File Upload & Retrieval (News images, Digital Library, Quiz docs & Homework attachments/submissions)
  dbCleanupStaleTempUploads();
  type UploadScope =
    | 'news_image'
    | 'homework_attachment'
    | 'homework_submission'
    | 'quiz_document'
    | 'library_resource'
    | 'proctoring_recording';

  const PUBLIC_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  const HOMEWORK_FILE_MIMES = new Set([
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/x-zip-compressed',
    'video/mp4',
    'video/webm',
    'audio/mpeg',
    'audio/webm',
    'image/png',
    'image/jpeg',
    'image/webp',
    'image/gif',
  ]);
  const EXT_TO_MIME: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.txt': 'text/plain',
    '.csv': 'text/csv',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.zip': 'application/zip',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mp3': 'audio/mpeg',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
  };
  const MIME_ALIASES: Record<string, string> = {
    'application/x-pdf': 'application/pdf',
    'application/x-zip': 'application/zip',
    'application/x-zip-compressed': 'application/zip',
    'image/jpg': 'image/jpeg',
  };

  function resolveUploadScope(raw: unknown): UploadScope {
    if (
      raw === 'news_image' ||
      raw === 'homework_attachment' ||
      raw === 'homework_submission' ||
      raw === 'quiz_document' ||
      raw === 'library_resource' ||
      raw === 'proctoring_recording'
    ) {
      return raw;
    }
    return 'homework_submission';
  }

  function resolveAllowedUploadMime(
    rawMimeInput: unknown,
    fileName: string,
    scope: UploadScope
  ): string | null {
    const allowedSet = scope === 'news_image' ? PUBLIC_IMAGE_MIMES : HOMEWORK_FILE_MIMES;
    let candidate =
      typeof rawMimeInput === 'string'
        ? rawMimeInput.split(';')[0].trim().toLowerCase()
        : '';
    if (MIME_ALIASES[candidate]) {
      candidate = MIME_ALIASES[candidate];
    }
    if (!candidate || candidate === 'application/octet-stream' || !allowedSet.has(candidate)) {
      const extMatch = fileName.toLowerCase().match(/(\.[a-z0-9]+)$/);
      const extMime = extMatch ? EXT_TO_MIME[extMatch[1]] : undefined;
      if (extMime && allowedSet.has(extMime)) {
        return extMime;
      }
    }
    return allowedSet.has(candidate) ? candidate : null;
  }

  const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
  const UPLOAD_CHUNK_SIZE = 4 * 1024 * 1024;

  interface PendingChunkUpload {
    uploadId: string;
    userId: string;
    fileId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    scope: UploadScope;
    totalChunks: number;
    nextChunkIndex: number;
    receivedBytes: number;
    tempPath: string;
    finalPath: string;
    createdAtMs: number;
  }
  const pendingChunkUploads = new Map<string, PendingChunkUpload>();

  function cleanupExpiredPendingUploads() {
    const now = Date.now();
    for (const [id, session] of pendingChunkUploads.entries()) {
      if (now - session.createdAtMs > 60 * 60 * 1000) {
        pendingChunkUploads.delete(id);
        try {
          if (fs.existsSync(session.tempPath)) fs.unlinkSync(session.tempPath);
        } catch {
          // Ignore unlink error
        }
      }
    }
  }

  app.post('/api/school/files/init', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      cleanupExpiredPendingUploads();

      const body = (req.body || {}) as {
        fileName?: string;
        mimeType?: string;
        sizeBytes?: number;
        totalChunks?: number;
        scope?: UploadScope;
      };
      const scope = resolveUploadScope(body.scope);

      if (scope === 'news_image' && req.schoolUser.role !== 'admin') {
        res.status(403).json({ error: 'Xəbər şəkli yalnız direktor tərəfindən yüklənə bilər.' });
        return;
      }
      if (
        (scope === 'homework_attachment' ||
          scope === 'quiz_document' ||
          scope === 'library_resource') &&
        req.schoolUser.role !== 'teacher' &&
        req.schoolUser.role !== 'admin'
      ) {
        res
          .status(403)
          .json({ error: 'Sənəd yalnız müəllim və ya direktor tərəfindən yüklənə bilər.' });
        return;
      }

      const rawName = sanitizePlainText(body.fileName, { maxLength: 120 })
        .replace(/[/\\:*?"<>|]/g, '_')
        .trim();
      const safeFileName = rawName || `file_${Date.now()}`;

      const resolvedMime = resolveAllowedUploadMime(body.mimeType, safeFileName, scope);
      if (!resolvedMime) {
        res.status(400).json({
          error:
            scope === 'news_image'
              ? 'Yalnız PNG, JPG, WEBP və ya GIF şəkillər yüklənə bilər.'
              : 'İcazə verilməyən fayl növü (PDF, DOCX, PPTX, XLSX, TXT, ZIP, MP4, MP3, PNG, JPG, WEBP dəstəklənir).',
        });
        return;
      }

      const sizeBytes = Number(body.sizeBytes);
      if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
        res.status(400).json({ error: 'Fayl məzmunu boşdur.' });
        return;
      }
      if (sizeBytes > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'Fayl ölçüsü maksimum 200 MB ola bilər.' });
        return;
      }

      const expectedChunks = Math.ceil(sizeBytes / UPLOAD_CHUNK_SIZE);
      const totalChunks = Number(body.totalChunks);
      if (
        !Number.isInteger(totalChunks) ||
        totalChunks < 1 ||
        totalChunks > expectedChunks + 2
      ) {
        res.status(400).json({ error: 'Fayl hissələrinin sayı düzgün deyil.' });
        return;
      }

      const uploadId = `upl_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
      const fileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const tempPath = dbGetTempUploadDiskPath(uploadId);
      const finalPath = dbGetUploadDiskPath(fileId);
      if (!tempPath || !finalPath) {
        res.status(500).json({ error: 'Fayl yaddaş yolu yaradılmadı.' });
        return;
      }

      fs.writeFileSync(tempPath, Buffer.alloc(0));
      pendingChunkUploads.set(uploadId, {
        uploadId,
        userId: req.schoolUser.id,
        fileId,
        fileName: safeFileName,
        mimeType: resolvedMime,
        sizeBytes,
        scope,
        totalChunks,
        nextChunkIndex: 0,
        receivedBytes: 0,
        tempPath,
        finalPath,
        createdAtMs: Date.now(),
      });

      res.json({
        ok: true,
        uploadId,
        chunkSize: UPLOAD_CHUNK_SIZE,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Fayl yüklənmədi.';
      res.status(500).json({ error: message });
    }
  });

  const rawChunkUploadMiddleware = express.raw({
    type: () => true,
    limit: 6 * 1024 * 1024,
  });

  app.post(
    '/api/school/files/chunk',
    requireAuth,
    (req, res, next) => {
      rawChunkUploadMiddleware(req, res, (err) => {
        if (err) {
          const isTooLarge =
            typeof err === 'object' &&
            err !== null &&
            'type' in err &&
            (err as { type?: string }).type === 'entity.too.large';
          res.status(isTooLarge ? 413 : 400).json({
            error: isTooLarge
              ? 'Fayl hissəsi maksimum 6 MB ola bilər.'
              : 'Fayl hissəsi qəbul edilmədi.',
          });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }
        const uploadId = typeof req.query.uploadId === 'string' ? req.query.uploadId.trim() : '';
        const chunkIndex = Number(req.query.chunkIndex);
        const session = pendingChunkUploads.get(uploadId);

        if (!session || session.userId !== req.schoolUser.id) {
          res.status(404).json({ error: 'Yükləmə sessiyası tapılmadı və ya vaxtı bitib.' });
          return;
        }
        if (!Number.isInteger(chunkIndex) || chunkIndex !== session.nextChunkIndex) {
          res.status(400).json({ error: 'Fayl hissələrinin ardıcıllığı pozulub.' });
          return;
        }
        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'Fayl hissəsi boşdur.' });
          return;
        }
        if (
          req.body.length > UPLOAD_CHUNK_SIZE + 1024 ||
          session.receivedBytes + req.body.length > session.sizeBytes ||
          session.receivedBytes + req.body.length > MAX_UPLOAD_BYTES
        ) {
          pendingChunkUploads.delete(uploadId);
          try {
            if (fs.existsSync(session.tempPath)) fs.unlinkSync(session.tempPath);
          } catch {
            // Ignore
          }
          res.status(400).json({ error: 'Fayl ölçüsü maksimum 200 MB və ya elan edilmiş həcmi aşır.' });
          return;
        }

        fs.appendFileSync(session.tempPath, req.body);
        session.receivedBytes += req.body.length;
        session.nextChunkIndex += 1;

        if (session.nextChunkIndex < session.totalChunks) {
          res.json({
            ok: true,
            completed: false,
            receivedBytes: session.receivedBytes,
          });
          return;
        }

        pendingChunkUploads.delete(uploadId);
        if (session.receivedBytes !== session.sizeBytes) {
          try {
            if (fs.existsSync(session.tempPath)) fs.unlinkSync(session.tempPath);
          } catch {
            // Ignore
          }
          res.status(400).json({ error: 'Yüklənən fayl tam ötürülmədi.' });
          return;
        }

        fs.renameSync(session.tempPath, session.finalPath);
        const isPublic = session.scope === 'news_image';
        await dbRegisterDiskUploadedFile({
          id: session.fileId,
          fileName: session.fileName,
          mimeType: session.mimeType,
          sizeBytes: session.sizeBytes,
          isPublic,
          scope: session.scope,
          uploadedByUserId: req.schoolUser.id,
          createdAt: getNowDateTimeStr(),
        });

        res.json({
          ok: true,
          completed: true,
          file: {
            id: session.fileId,
            fileName: session.fileName,
            mimeType: session.mimeType,
            sizeBytes: session.sizeBytes,
            url: isPublic
              ? `/api/public/files/${session.fileId}`
              : `/api/school/files/${session.fileId}`,
          },
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Fayl yüklənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  const rawBinaryUploadMiddleware = express.raw({
    type: 'application/octet-stream',
    limit: MAX_UPLOAD_BYTES,
  });

  app.post(
    '/api/school/files',
    requireAuth,
    (req, res, next) => {
      rawBinaryUploadMiddleware(req, res, (err) => {
        if (err) {
          const isTooLarge =
            typeof err === 'object' &&
            err !== null &&
            ('type' in err && (err as { type?: string }).type === 'entity.too.large');
          res.status(isTooLarge ? 413 : 400).json({
            error: isTooLarge
              ? 'Fayl ölçüsü maksimum 200 MB ola bilər.'
              : 'Fayl yüklənərkən xəta baş verdi.',
          });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }
        const isBinaryUpload = Buffer.isBuffer(req.body);
        const body = (!isBinaryUpload && req.body ? req.body : {}) as {
          fileName?: string;
          mimeType?: string;
          dataBase64?: string;
          scope?: UploadScope;
        };

        const rawHeaderName =
          typeof req.headers['x-file-name'] === 'string' ? req.headers['x-file-name'] : '';
        let decodedHeaderName = rawHeaderName;
        if (rawHeaderName) {
          try {
            decodedHeaderName = decodeURIComponent(rawHeaderName);
          } catch {
            decodedHeaderName = rawHeaderName;
          }
        }
        const rawHeaderMime =
          typeof req.headers['x-file-mime'] === 'string' ? req.headers['x-file-mime'] : '';
        const rawHeaderScope =
          typeof req.headers['x-file-scope'] === 'string' ? req.headers['x-file-scope'] : '';

        const scope = resolveUploadScope(isBinaryUpload ? rawHeaderScope : body.scope);

        if (scope === 'news_image' && req.schoolUser.role !== 'admin') {
          res.status(403).json({ error: 'Xəbər şəkli yalnız direktor tərəfindən yüklənə bilər.' });
          return;
        }
        if (
          (scope === 'homework_attachment' ||
            scope === 'quiz_document' ||
            scope === 'library_resource') &&
          req.schoolUser.role !== 'teacher' &&
          req.schoolUser.role !== 'admin'
        ) {
          res
            .status(403)
            .json({ error: 'Sənəd yalnız müəllim və ya direktor tərəfindən yüklənə bilər.' });
          return;
        }

        const rawName = sanitizePlainText(isBinaryUpload ? decodedHeaderName : body.fileName, {
          maxLength: 120,
        })
          .replace(/[/\\:*?"<>|]/g, '_')
          .trim();
        const safeFileName = rawName || `file_${Date.now()}`;

        const rawMime = resolveAllowedUploadMime(
          isBinaryUpload ? rawHeaderMime : body.mimeType,
          safeFileName,
          scope
        );
        if (!rawMime) {
          res.status(400).json({
            error:
              scope === 'news_image'
                ? 'Yalnız PNG, JPG, WEBP və ya GIF şəkillər yüklənə bilər.'
                : 'İcazə verilməyən fayl növü (PDF, DOCX, PPTX, XLSX, TXT, ZIP, MP4, MP3, PNG, JPG, WEBP dəstəklənir).',
          });
          return;
        }

        let buf: Buffer;
        if (isBinaryUpload) {
          buf = req.body as Buffer;
          if (buf.length === 0) {
            res.status(400).json({ error: 'Fayl məzmunu boşdur.' });
            return;
          }
        } else {
          if (typeof body.dataBase64 !== 'string' || !body.dataBase64.trim()) {
            res.status(400).json({ error: 'Fayl məzmunu boşdur.' });
            return;
          }

          const strippedBase64 = body.dataBase64.includes(',')
            ? body.dataBase64.slice(body.dataBase64.indexOf(',') + 1).trim()
            : body.dataBase64.trim();

          if (!/^[A-Za-z0-9+/=\s]+$/.test(strippedBase64)) {
            res.status(400).json({ error: 'Fayl formatı düzgün deyil.' });
            return;
          }

          const cleanBase64 = strippedBase64.replace(/\s+/g, '');
          buf = Buffer.from(cleanBase64, 'base64');
        }

        if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
          res.status(400).json({ error: 'Fayl ölçüsü maksimum 200 MB ola bilər.' });
          return;
        }

        const fileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const isPublic = scope === 'news_image';
        await dbInsertUploadedFileBuffer(
          {
            id: fileId,
            fileName: safeFileName,
            mimeType: rawMime,
            sizeBytes: buf.length,
            isPublic,
            scope,
            uploadedByUserId: req.schoolUser.id,
            createdAt: getNowDateTimeStr(),
          },
          buf
        );

        res.json({
          ok: true,
          file: {
            id: fileId,
            fileName: safeFileName,
            mimeType: rawMime,
            sizeBytes: buf.length,
            url: isPublic ? `/api/public/files/${fileId}` : `/api/school/files/${fileId}`,
          },
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Fayl yüklənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.get('/api/public/files/:id', async (req, res) => {
    try {
      if (!isValidId(req.params.id)) {
        res.status(400).json({ error: 'Invalid file id' });
        return;
      }
      const file = await dbGetUploadedFileById(req.params.id);
      if (!file || !file.isPublic || !PUBLIC_IMAGE_MIMES.has(file.mimeType)) {
        res.status(404).json({ error: 'File not found' });
        return;
      }

      if (file.b2Key && req.query.proxy !== '1') {
        const presignedUrl = await getB2PresignedDownloadUrl(file.b2Key, {
          fileName: file.fileName,
          contentType: file.mimeType,
          download: req.query.download === '1' || req.query.download === 'true',
          expiresInSec: 900,
        });
        if (presignedUrl) {
          res.setHeader('Cache-Control', 'private, max-age=300');
          res.redirect(302, presignedUrl);
          return;
        }
      }

      const etag = `"pub-${file.id}-${file.sizeBytes || 0}"`;
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
      res.setHeader('Accept-Ranges', 'bytes');
      if (req.headers['if-none-match'] === etag && !req.headers.range) {
        res.status(304).end();
        return;
      }

      if (file.b2Key) {
        const b2Res = await getB2ObjectStream(file.b2Key, req.headers.range);
        if (b2Res) {
          res.status(b2Res.statusCode);
          if (b2Res.contentRange) res.setHeader('Content-Range', b2Res.contentRange);
          if (b2Res.contentLength !== undefined) {
            res.setHeader('Content-Length', String(b2Res.contentLength));
          }
          b2Res.stream.pipe(res);
          return;
        }
      }
      const diskPath = dbGetUploadDiskPath(req.params.id);
      if (diskPath && fs.existsSync(diskPath)) {
        const stat = await fs.promises.stat(diskPath);
        res.setHeader('Content-Length', String(stat.size));
        fs.createReadStream(diskPath, { highWaterMark: 128 * 1024 }).pipe(res);
        return;
      }
      const payload = await dbGetUploadedFilePayload(req.params.id);
      if (!payload) {
        res.status(404).json({ error: 'File not found' });
        return;
      }
      res.send(payload.buffer);
    } catch {
      res.status(500).json({ error: 'Failed loading file' });
    }
  });

  app.get('/api/school/files/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.schoolUser || !isValidId(req.params.id)) {
        res.status(400).json({ error: 'Fayl identifikatoru düzgün deyil.' });
        return;
      }
      const file = await dbGetUploadedFileById(req.params.id);
      if (!file) {
        res.status(404).json({ error: 'Fayl tapılmadı.' });
        return;
      }

      const acl = canUserAccessFile(req.schoolUser, file);
      if (!acl.allowed) {
        res.status(403).json({
          error: acl.reason || 'Bu faylı yükləmək icazəniz yoxdur.',
        });
        return;
      }

      const safeMime =
        PUBLIC_IMAGE_MIMES.has(file.mimeType) || HOMEWORK_FILE_MIMES.has(file.mimeType)
          ? file.mimeType
          : 'application/octet-stream';
      const isDownloadRequested = req.query.download === '1' || req.query.download === 'true';
      const isJsonRequested = req.query.format === 'json' || req.query.redirect === '0';
      const isProxyForced = req.query.proxy === '1';

      // Bypass Express/Render proxy bandwidth via 15-minute Backblaze B2 presigned GET URL
      if (file.b2Key && !isProxyForced) {
        const presignedUrl = await getB2PresignedDownloadUrl(file.b2Key, {
          fileName: file.fileName,
          contentType: safeMime,
          download: isDownloadRequested,
          expiresInSec: 900,
        });
        if (presignedUrl) {
          res.setHeader('Cache-Control', 'private, no-store');
          if (isJsonRequested) {
            res.json({
              ok: true,
              mode: 'direct',
              url: presignedUrl,
              mimeType: safeMime,
              fileName: file.fileName,
              expiresInSec: 900,
            });
            return;
          }
          res.redirect(302, presignedUrl);
          return;
        }
      }

      if (isJsonRequested) {
        res.setHeader('Cache-Control', 'private, no-store');
        res.json({
          ok: true,
          mode: 'proxy',
          url: `/api/school/files/${encodeURIComponent(file.id)}?proxy=1${isDownloadRequested ? '&download=1' : '&inline=1'}`,
          mimeType: safeMime,
          fileName: file.fileName,
        });
        return;
      }

      const isInlineRequested =
        !isDownloadRequested && (req.query.inline === '1' || req.query.inline === 'true');
      const isMediaMime = safeMime.startsWith('video/') || safeMime.startsWith('audio/');
      const dispositionType = !isDownloadRequested && (isInlineRequested || isMediaMime) ? 'inline' : 'attachment';
      const safeHeaderFileName = file.fileName.replace(/[\r\n"\\]/g, '_');
      const etag = `"file-${file.id}-${file.sizeBytes || 0}"`;
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', safeMime);
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader(
        'Content-Disposition',
        dispositionType === 'inline'
          ? 'inline'
          : `attachment; filename*=UTF-8''${encodeURIComponent(safeHeaderFileName)}`
      );

      if (req.headers['if-none-match'] === etag && !req.headers.range) {
        res.status(304).end();
        return;
      }

      // Proxy fallback if client explicitly requested ?proxy=1 for a B2 object
      if (file.b2Key) {
        const b2Res = await getB2ObjectStream(file.b2Key, req.headers.range);
        if (!b2Res) {
          res.status(404).json({ error: 'Fayl Backblaze B2 yaddaşında tapılmadı (silinmiş ola bilər).' });
          return;
        }
        res.status(b2Res.statusCode);
        if (b2Res.contentRange) res.setHeader('Content-Range', b2Res.contentRange);
        if (b2Res.contentLength !== undefined) {
          res.setHeader('Content-Length', String(b2Res.contentLength));
        }
        b2Res.stream.pipe(res);
        return;
      }

      const diskPath = dbGetUploadDiskPath(req.params.id);
      const hasDisk = Boolean(diskPath && fs.existsSync(diskPath));
      const totalSize = hasDisk
        ? (await fs.promises.stat(diskPath!)).size
        : ((await dbGetUploadedFilePayload(req.params.id))?.buffer.length ?? 0);

      const rangeHeader = req.headers.range;
      if (rangeHeader && totalSize > 0) {
        const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
        if (!match) {
          res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
          return;
        }
        const start = Number(match[1]);
        const rawEnd = match[2] ? Number(match[2]) : Math.min(totalSize - 1, start + 16 * 1024 * 1024 - 1);
        const end = Math.min(rawEnd, totalSize - 1);
        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= totalSize) {
          res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
          return;
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
        res.setHeader('Content-Length', String(end - start + 1));
        if (hasDisk) {
          fs.createReadStream(diskPath!, { start, end, highWaterMark: 256 * 1024 }).pipe(res);
          return;
        }
        const payload = await dbGetUploadedFilePayload(req.params.id);
        res.send(payload!.buffer.subarray(start, end + 1));
        return;
      }

      if (hasDisk) {
        res.setHeader('Content-Length', String(totalSize));
        fs.createReadStream(diskPath!, { highWaterMark: 256 * 1024 }).pipe(res);
        return;
      }
      const payload = await dbGetUploadedFilePayload(req.params.id);
      if (!payload) {
        res.status(404).json({ error: 'Fayl tapılmadı.' });
        return;
      }
      res.send(payload.buffer);
    } catch {
      res.status(500).json({ error: 'Fayl yüklənərkən xəta baş verdi.' });
    }
  });

  app.get('/api/school/files/:id/stream-url', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.schoolUser || !isValidId(req.params.id)) {
        res.status(400).json({ error: 'Fayl identifikatoru düzgün deyil.' });
        return;
      }
      const file = await dbGetUploadedFileById(req.params.id);
      if (!file) {
        res.status(404).json({ error: 'Fayl tapılmadı.' });
        return;
      }
      const acl = canUserAccessFile(req.schoolUser, file);
      if (!acl.allowed) {
        res.status(403).json({
          error: acl.reason || 'Bu faylı izləmək icazəniz yoxdur.',
        });
        return;
      }

      const safeMime =
        PUBLIC_IMAGE_MIMES.has(file.mimeType) || HOMEWORK_FILE_MIMES.has(file.mimeType)
          ? file.mimeType
          : 'application/octet-stream';
      const isDownload =
        req.query.download === '1' ||
        req.query.download === 'true' ||
        req.query.inline === '0' ||
        req.query.inline === 'false';

      if (file.b2Key) {
        const presignedUrl = await getB2PresignedDownloadUrl(file.b2Key, {
          fileName: file.fileName,
          contentType: safeMime,
          download: isDownload,
          expiresInSec: 900,
        });
        if (presignedUrl) {
          res.setHeader('Cache-Control', 'private, no-store');
          res.json({
            ok: true,
            mode: 'direct',
            url: presignedUrl,
            mimeType: safeMime,
            fileName: file.fileName,
            expiresInSec: 900,
          });
          return;
        }
      }

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        ok: true,
        mode: 'proxy',
        url: `/api/school/files/${encodeURIComponent(file.id)}?proxy=1${isDownload ? '&download=1' : '&inline=1'}`,
        mimeType: safeMime,
        fileName: file.fileName,
      });
    } catch {
      res.status(500).json({ error: 'Video axını URL-i hazırlanarkən xəta baş verdi.' });
    }
  });

  // Room & Resource Bookings
  app.post(
    '/api/school/room-bookings',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          roomName?: string;
          date?: string;
          period?: number;
          purpose?: string;
        };
        const roomClean = sanitizePlainText(body.roomName, { maxLength: 80 });
        const purposeClean = sanitizePlainText(body.purpose, { maxLength: 300 });
        if (!roomClean || !isValidIsoDate(body.date) || !body.period || !purposeClean || !req.schoolUser) {
          res.status(400).json({ error: 'Otaq bron məlumatları tam deyil.' });
          return;
        }
        const booking: RoomResourceBooking = {
          id: `rb_${Date.now()}`,
          roomName: roomClean,
          date: body.date!,
          period: Math.min(10, Math.max(1, Number(body.period))),
          teacherId: req.schoolUser.id,
          teacherName: req.schoolUser.fullName,
          purpose: purposeClean,
          status: req.schoolUser.role === 'admin' ? 'Təsdiqləndi' : 'Gözləmədə',
          createdAt: getNowDateTimeStr(),
        };
        await dbInsertRoomBooking(booking);
        res.json({ ok: true, booking });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Otaq bronu göndərilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );
}
