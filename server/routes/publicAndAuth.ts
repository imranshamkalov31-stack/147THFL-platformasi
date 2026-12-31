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


export function registerPublicAndAuthRoutes(app: express.Express, limiters: ServerRateLimiters): void {
  const { loginRateLimiter, demoRateLimiter } = limiters;
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Public bootstrap (classes, timetable, bells, news, honors, olympiad & STEM showcase)
  app.get('/api/public/bootstrap', async (req, res) => {
    try {
      const json = await loadPublicSchoolSnapshotJson();
      const etag = `W/"pub-${crypto.createHash('sha1').update(json).digest('base64url')}"`;
      res.setHeader('ETag', etag);
      res.setHeader('Cache-Control', 'public, max-age=15, stale-while-revalidate=60');
      if (req.headers['if-none-match'] === etag) {
        res.status(304).end();
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.send(json);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed loading public data.';
      res.status(500).json({ error: message });
    }
  });

  // Portal email + password sign-in
  app.post('/api/auth/login', loginRateLimiter, async (req, res) => {
    try {
      const { email, password } = (req.body || {}) as { email?: string; password?: string };
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!normalizedEmail || !password || !isValidEmail(normalizedEmail)) {
        console.info(
          `[AUTH] Login rejected reason=invalid_input email=${normalizedEmail || '(empty)'} hasPassword=${Boolean(password)}`
        );
        res.status(400).json({
          error: 'Keçərli e-poçt ünvanı və şifrə daxil edin.',
          code: 'INVALID_INPUT',
        });
        return;
      }

      const authResult = await authenticatePortalUserDetailed(normalizedEmail, password);
      if (!authResult.ok) {
        const failure = authResult;
        console.info(
          `[AUTH] Login rejected reason=${failure.reason} email=${failure.email} userId=${failure.userId || 'none'} role=${failure.role || 'none'}`
        );
        if (failure.reason === 'user_archived') {
          res.status(403).json({
            error: 'Bu hesab deaktiv edilib (arxivləşdirilib). Direktorla əlaqə saxlayın.',
            code: 'USER_ARCHIVED',
          });
          return;
        }
        if (failure.reason === 'user_not_found') {
          res.status(401).json({
            error: 'Bu e-poçt ünvanı ilə qeydiyyatlı hesab tapılmadı.',
            code: 'USER_NOT_FOUND',
          });
          return;
        }
        if (failure.reason === 'missing_password_hash') {
          res.status(401).json({
            error: 'Bu hesab üçün şifrə təyin edilməyib. Direktorla əlaqə saxlayın.',
            code: 'MISSING_PASSWORD_HASH',
          });
          return;
        }
        res.status(401).json({
          error: 'Daxil etdiyiniz şifrə yanlışdır.',
          code: 'PASSWORD_MISMATCH',
        });
        return;
      }

      const user = authResult.user;
      const token = signPortalSessionToken({
        schoolUserId: user.id,
        email: user.email,
        role: user.role,
      });
      const state = await loadScopedSchoolStateForUser(user);
      res.json({ token, user, state });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Giriş zamanı xəta baş verdi.';
      console.error('[AUTH LOGIN ERROR]', err);
      res.status(500).json({ error: `Server giriş xətası: ${message}` });
    }
  });

  // 1-Click demo sign-in (strictly disabled by default; requires ENABLE_DEMO_LOGIN=true)
  app.post('/api/auth/demo', demoRateLimiter, async (req, res) => {
    try {
      const demoEnabled = process.env.ENABLE_DEMO_LOGIN === 'true';
      if (!demoEnabled) {
        res.status(403).json({ error: 'Demo giriş bu mühitdə deaktiv edilib.' });
        return;
      }
      const { role } = (req.body || {}) as { role?: UserRole };
      const validRoles: UserRole[] = ['admin', 'teacher', 'student', 'parent'];
      if (!role || !validRoles.includes(role)) {
        res.status(400).json({ error: 'Keçərli rol seçilməyib.' });
        return;
      }
      const demoEmailMap: Record<UserRole, string> = {
        admin: 'direktor@147thfl.edu.az',
        teacher: 'teacher@147thfl.edu.az',
        student: 'student@147thfl.edu.az',
        parent: 'parent@147thfl.edu.az',
      };
      const user = await getSchoolUserByRoleOrEmail(role, demoEmailMap[role]);
      if (!user) {
        res.status(404).json({ error: 'Demo hesabı tapılmadı.' });
        return;
      }
      const token = signPortalSessionToken({
        schoolUserId: user.id,
        email: user.email,
        role: user.role,
      });
      const state = await loadScopedSchoolStateForUser(user);
      res.json({ token, user, state });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Demo giriş zamanı xəta baş verdi.';
      res.status(500).json({ error: message });
    }
  });

  // Change own portal password (verifies current password)
  app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      if (req.schoolUser.role === 'student') {
        res.status(403).json({
          error: 'Şagirdlərin şifrə dəyişmə hüququ yoxdur. Zəhmət olmasa valideyninizə və ya müəlliminizə müraciət edin.',
        });
        return;
      }
      const body = (req.body || {}) as { currentPassword?: string; newPassword?: string };
      const currentPass = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newPass = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
      if (!currentPass) {
        res.status(400).json({ error: 'Cari şifrəni daxil edin.' });
        return;
      }
      if (newPass.length < 8) {
        res.status(400).json({ error: 'Yeni şifrə ən azı 8 simvoldan ibarət olmalıdır.' });
        return;
      }
      const result = await dbChangeOwnPassword(req.schoolUser.id, currentPass, newPass);
      if (!result.ok) {
        res.status(400).json({ error: result.error || 'Şifrə dəyişdirilmədi.' });
        return;
      }
      await dbInsertAuditLog({
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: getNowDateTimeStr(),
        actorName: req.schoolUser.fullName,
        actorRole: req.schoolUser.role,
        actionType: 'Şifrə dəyişikliyi',
        targetSummary: `${req.schoolUser.fullName} (${req.schoolUser.email})`,
        details: 'İstifadəçi öz hesab şifrəsini yenilədi.',
      });
      res.json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Şifrə yenilənmədi.';
      res.status(500).json({ error: message });
    }
  });

  // Scoped authenticated school state
  app.get('/api/school/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const state = await loadScopedSchoolStateForUser(req.schoolUser);
      res.json({ user: req.schoolUser, state });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Məlumatlar yüklənmədi.';
      res.status(500).json({ error: message });
    }
  });
}
