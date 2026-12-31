import './src/loadEnv.ts';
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
import { getPocketBaseUrl } from './src/db/pocketbase.ts';
import {
  getB2ObjectStream,
  getB2PresignedDownloadUrl,
  startProctoringCleanupScheduler,
} from './src/services/b2Storage.ts';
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
} from './src/db/schoolStore.ts';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_PARENT_PASSWORD,
  DEFAULT_STUDENT_PASSWORD,
  DEFAULT_TEACHER_PASSWORD,
} from './src/db/seedCredentials.ts';
import {
  AuthRequest,
  requireAuth,
  requireRole,
  resolveSchoolUserFromToken,
  signPortalSessionToken,
} from './src/middleware/auth.ts';
import { scoreToFivePointGrade } from './src/utils/grading.ts';
import { parseQuizDocumentBuffer } from './src/utils/docxQuizParser.ts';
import {
  isValidEmail,
  isValidId,
  isValidIsoDate,
  sanitizePlainText,
  sanitizeSafeExternalUrl,
  sanitizeSafeImageUrl,
} from './src/utils/sanitize.ts';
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
} from './src/types/school.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 7860;
const isProd = process.env.NODE_ENV === 'production';

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNowDateTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${getTodayStr()} ${h}:${min}`;
}

const MEDAL_POINTS: Record<OlympiadMedal, number> = {
  Qızıl: 50,
  Gümüş: 35,
  Bürünc: 20,
  Fərqlənmə: 10,
};

function parseAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const rawList = [process.env.APP_URL, process.env.ALLOWED_ORIGINS]
    .filter(Boolean)
    .join(',')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const item of rawList) {
    try {
      const parsed = new URL(item);
      if (parsed.protocol === 'https:' || (!isProd && parsed.protocol === 'http:')) {
        allowed.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin values
    }
  }
  return allowed;
}

function isOriginAllowed(
  origin: string | undefined,
  hostHeader: string | undefined,
  allowedOrigins: Set<string>,
  forwardedHostHeader?: string | string[]
): boolean {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const hosts = [
      hostHeader,
      typeof forwardedHostHeader === 'string'
        ? forwardedHostHeader.split(',')[0]?.trim()
        : Array.isArray(forwardedHostHeader)
        ? forwardedHostHeader[0]?.trim()
        : undefined,
    ].filter((h): h is string => Boolean(h));

    if (hosts.some((h) => parsed.host === h)) {
      return isProd ? parsed.protocol === 'https:' : true;
    }
    if (allowedOrigins.has(parsed.origin)) {
      return true;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (
      parsed.protocol === 'https:' &&
      (hostname === 'ai.studio' ||
        hostname.endsWith('.ai.studio') ||
        hostname === 'run.app' ||
        hostname.endsWith('.run.app'))
    ) {
      return true;
    }
    if (
      !isProd &&
      (hostname === 'localhost' || hostname === '127.0.0.1')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function safePinEqual(submitted: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(submitted.trim()).digest();
  const b = crypto.createHash('sha256').update(expected.trim()).digest();
  return crypto.timingSafeEqual(a, b);
}

function canTeacherAccessClass(user: SchoolUser | undefined, classId: string): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'teacher') return false;
  const scoped = new Set<string>(user.teachingClassIds || []);
  if (user.homeroomClassId) scoped.add(user.homeroomClassId);
  if (scoped.size === 0) return true;
  return scoped.has(classId);
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = hits.get(ip);
    if (!record || now > record.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      if (hits.size > 2000) {
        for (const [k, v] of hits.entries()) {
          if (now > v.resetAt) hits.delete(k);
        }
      }
      next();
      return;
    }
    record.count += 1;
    if (record.count > maxRequests) {
      res.status(429).json({
        error: 'Çox sayda sorğu göndərildi. Zəhmət olmasa bir neçə dəqiqədən sonra yenidən cəhd edin.',
      });
      return;
    }
    next();
  };
}

const MIND_AI_DAILY_LIMIT = 10;
const mindAiDailyUsage = new Map<string, { date: string; count: number }>();

export function getMindAiRemainingForUser(userId: string): number {
  const today = getTodayStr();
  const entry = mindAiDailyUsage.get(userId);
  if (!entry || entry.date !== today) return MIND_AI_DAILY_LIMIT;
  return Math.max(0, MIND_AI_DAILY_LIMIT - entry.count);
}

function consumeMindAiDailyQuota(userId: string): { allowed: boolean; remaining: number } {
  const today = getTodayStr();
  if (mindAiDailyUsage.size > 5000) {
    for (const [k, v] of mindAiDailyUsage.entries()) {
      if (v.date !== today) mindAiDailyUsage.delete(k);
    }
  }
  const existing = mindAiDailyUsage.get(userId);
  if (!existing || existing.date !== today) {
    mindAiDailyUsage.set(userId, { date: today, count: 1 });
    return { allowed: true, remaining: MIND_AI_DAILY_LIMIT - 1 };
  }
  if (existing.count >= MIND_AI_DAILY_LIMIT) {
    return { allowed: false, remaining: 0 };
  }
  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, MIND_AI_DAILY_LIMIT - existing.count) };
}

function scrubAiPrivacyData(text: string, sensitiveTerms: string[] = []): string {
  let cleaned = text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[e-poçt gizlədildi]')
    .replace(/(?:\+?\d[\d\s\-()]{6,}\d)/g, '[əlaqə gizlədildi]')
    .replace(/\b(?:GPA|KSQ|BSQ|Yarımillik)\s*[:=]\s*[^\n.|;]+/gi, '[qiymət gizlədildi]');

  for (const term of sensitiveTerms) {
    const cleanTerm = term.trim();
    if (cleanTerm.length >= 3) {
      const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      cleaned = cleaned.replace(new RegExp(escaped, 'gi'), '[məxfi məlumat]');
    }
  }
  return cleaned;
}

export async function createConfiguredApp() {
  await ensureSeeded();
  const app = express();
  const allowedOrigins = parseAllowedOrigins();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Production HTTPS redirect (preserves /api/health probe)
  app.use((req, res, next) => {
    if (
      isProd &&
      req.path !== '/api/health' &&
      req.headers['x-forwarded-proto'] === 'http' &&
      req.headers.host
    ) {
      res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
      return;
    }
    next();
  });

  // Security headers (NO X-Frame-Options to preserve AI Studio iframe embedding)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), microphone=(self), display-capture=(self), geolocation=()'
    );
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    const scriptEval = !isProd ? " 'unsafe-eval'" : '';
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'self'; script-src 'self' 'unsafe-inline'${scriptEval}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; media-src 'self' blob: https:; connect-src 'self' https: wss: ws:; worker-src 'self'; manifest-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com https://huggingface.co https://*.hf.space;`
    );
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // Strict CORS origin validation (never wildcard * on authenticated routes)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      if (
        !isOriginAllowed(
          origin,
          req.headers.host,
          allowedOrigins,
          req.headers['x-forwarded-host']
        )
      ) {
        if (req.path.startsWith('/api')) {
          console.warn(
            `[CORS BLOCKED] method=${req.method} path=${req.path} origin=${origin} host=${req.headers.host || ''} forwardedHost=${String(req.headers['x-forwarded-host'] || '')}`
          );
          res.status(403).json({
            error: 'Sorğu mənbəyi (Origin) təhlükəsizlik siyasəti tərəfindən qəbul edilmədi.',
            code: 'ORIGIN_NOT_ALLOWED',
          });
          return;
        }
      } else {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type,Authorization,X-File-Name,X-File-Mime,X-File-Scope'
        );
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Proxy PocketBase Admin UI (/_/) and API (/api/pb/) before JSON body parsing
  const pocketBaseTarget = getPocketBaseUrl();
  const handlePbProxyError = (
    _err: Error,
    _req: http.IncomingMessage,
    res: http.ServerResponse | import('net').Socket
  ) => {
    if ('writeHead' in res && !res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          error: 'PocketBase serveri (127.0.0.1:8090) hazırda əlçatan deyil.',
        })
      );
    }
  };

  app.use(
    createProxyMiddleware({
      target: pocketBaseTarget,
      changeOrigin: true,
      pathFilter: [
        '/_',
        '/api/collections/_superusers',
        '/api/collections',
        '/api/admins',
        '/api/settings',
        '/api/logs',
        '/api/backups',
        '/api/realtime',
      ],
      on: { error: handlePbProxyError },
    })
  );

  app.use(
    createProxyMiddleware({
      target: pocketBaseTarget,
      changeOrigin: true,
      pathFilter: '/api/pb',
      pathRewrite: { '^/api/pb': '/api' },
      on: { error: handlePbProxyError },
    })
  );

  app.use(
    compression({
      level: 3,
      threshold: 1024,
      filter: (req, res) => {
        if (
          req.headers.range ||
          req.path.startsWith('/api/school/files/') ||
          req.path.startsWith('/api/public/files/')
        ) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );
  app.use(express.json({ limit: '10mb' }));

  const loginRateLimiter = createRateLimiter(20, 5 * 60 * 1000);
  const demoRateLimiter = createRateLimiter(30, 5 * 60 * 1000);
  const pinRateLimiter = createRateLimiter(25, 5 * 60 * 1000);
  const aiRateLimiter = createRateLimiter(35, 5 * 60 * 1000);
  const feedbackRateLimiter = createRateLimiter(10, 10 * 60 * 1000);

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

  // Admin: Users, Classes, Timetable, Bell Schedule, News, Demo Reset
  app.post(
    '/api/school/users',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as Omit<SchoolUser, 'id'>;
        const fullNameClean = sanitizePlainText(body.fullName, { maxLength: 100 });
        if (!fullNameClean || !isValidEmail(body.email) || !body.role) {
          res.status(400).json({ error: 'Ad, keçərli e-poçt və rol tələb olunur.' });
          return;
        }
        const rawPassword = typeof body.password === 'string' ? body.password.trim() : '';
        if (rawPassword.length < 8) {
          res.status(400).json({ error: 'Şifrə ən azı 8 simvoldan ibarət olmalıdır.' });
          return;
        }
        const normalizedEmail = body.email.trim().toLowerCase();
        const existing = await getSchoolUserByRoleOrEmail(undefined, normalizedEmail);
        if (existing) {
          res.status(409).json({ error: 'Bu e-poçt ünvanı ilə artıq istifadəçi mövcuddur.' });
          return;
        }
        const validRoles: UserRole[] = ['admin', 'teacher', 'student', 'parent'];
        const safeRole = validRoles.includes(body.role) ? body.role : 'student';
        const parentIdRaw = typeof (body as { parentId?: string }).parentId === 'string'
          ? (body as { parentId?: string }).parentId!.trim()
          : '';
        let resolvedParentId: string | undefined = undefined;
        let linkedParentName = '';
        if (safeRole === 'student' && parentIdRaw && isValidId(parentIdRaw)) {
          const parentUser = await getSchoolUserById(parentIdRaw);
          if (parentUser && parentUser.role === 'parent') {
            resolvedParentId = parentUser.id;
            linkedParentName = parentUser.fullName;
          }
        }
        const resolvedHomeroomClassId =
          safeRole === 'teacher' && isValidId(body.homeroomClassId)
            ? body.homeroomClassId
            : undefined;
        const resolvedTeachingClassIds =
          safeRole === 'teacher'
            ? Array.from(
                new Set([
                  ...(Array.isArray(body.teachingClassIds)
                    ? body.teachingClassIds.filter((cid) => isValidId(cid)).slice(0, 20)
                    : []),
                  ...(resolvedHomeroomClassId ? [resolvedHomeroomClassId] : []),
                ])
              )
            : undefined;
        const requestedChildIds =
          safeRole === 'parent' && Array.isArray(body.childIds)
            ? body.childIds.filter((cid) => isValidId(cid)).slice(0, 15)
            : [];
        const newUser: SchoolUser = {
          id: `u_${safeRole}_${Date.now()}`,
          fullName: fullNameClean,
          email: normalizedEmail,
          password: rawPassword,
          role: safeRole,
          classId: safeRole === 'student' && isValidId(body.classId) ? body.classId : undefined,
          parentId: resolvedParentId,
          subject:
            safeRole === 'teacher' && body.subject
              ? sanitizePlainText(body.subject, { maxLength: 80 })
              : undefined,
          isHomeroomTeacher: safeRole === 'teacher' ? Boolean(resolvedHomeroomClassId) : undefined,
          homeroomClassId: resolvedHomeroomClassId,
          teachingClassIds: resolvedTeachingClassIds,
          childIds: safeRole === 'parent' ? requestedChildIds : undefined,
          phone: body.phone ? sanitizePlainText(body.phone, { maxLength: 32 }) : undefined,
        };
        await dbCreateUser(newUser);

        if (resolvedParentId) {
          await dbAddChildToParent(resolvedParentId, newUser.id);
        }

        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: req.schoolUser?.role || 'admin',
          actionType: 'İstifadəçi əlavəsi',
          targetSummary: `${newUser.fullName} (${newUser.role})`,
          details: `Yeni portal hesabı yaradıldı: ${newUser.email}${linkedParentName ? ` · Valideyn: ${linkedParentName}` : ''}`,
        });
        const updatedState = await loadFullSchoolState();
        const createdFresh = updatedState.users.find((u) => u.id === newUser.id) || { ...newUser, password: '' };
        res.json({ ok: true, user: createdFresh, state: updatedState });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'İstifadəçi yaradılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.patch(
    '/api/school/users/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const id = req.params.id;
        if (!isValidId(id)) {
          res.status(400).json({ error: 'Keçərli istifadəçi identifikatoru tələb olunur.' });
          return;
        }
        const body = req.body as {
          fullName?: string;
          email?: string;
          role?: UserRole;
          phone?: string;
          classId?: string | null;
          parentId?: string | null;
          childIds?: string[];
          subject?: string;
          isHomeroomTeacher?: boolean;
          homeroomClassId?: string | null;
          teachingClassIds?: string[];
        };

        const validRoles: UserRole[] = ['admin', 'teacher', 'student', 'parent'];
        if (body.email !== undefined && !isValidEmail(body.email)) {
          res.status(400).json({ error: 'Keçərli e-poçt ünvanı daxil edin.' });
          return;
        }
        const nextRole =
          body.role && validRoles.includes(body.role) ? body.role : undefined;

        const updateRes = await dbUpdateUser(id, {
          fullName:
            body.fullName !== undefined
              ? sanitizePlainText(body.fullName, { maxLength: 100 })
              : undefined,
          email: body.email !== undefined ? body.email.trim().toLowerCase() : undefined,
          role: nextRole,
          phone:
            body.phone !== undefined
              ? sanitizePlainText(body.phone, { maxLength: 32 })
              : undefined,
          classId:
            body.classId === null || body.classId === ''
              ? null
              : isValidId(body.classId)
              ? body.classId
              : undefined,
          parentId:
            body.parentId === null || body.parentId === ''
              ? null
              : isValidId(body.parentId)
              ? body.parentId
              : undefined,
          childIds: Array.isArray(body.childIds)
            ? body.childIds.filter((cid) => isValidId(cid)).slice(0, 20)
            : undefined,
          subject:
            body.subject !== undefined
              ? sanitizePlainText(body.subject, { maxLength: 80 })
              : undefined,
          isHomeroomTeacher:
            typeof body.isHomeroomTeacher === 'boolean' ? body.isHomeroomTeacher : undefined,
          homeroomClassId:
            body.homeroomClassId === null || body.homeroomClassId === ''
              ? null
              : isValidId(body.homeroomClassId)
              ? body.homeroomClassId
              : undefined,
          teachingClassIds: Array.isArray(body.teachingClassIds)
            ? body.teachingClassIds.filter((cid) => isValidId(cid)).slice(0, 25)
            : undefined,
        });

        if (!updateRes.ok) {
          res.status(400).json({ error: updateRes.error || 'İstifadəçi yenilənmədi.' });
          return;
        }

        const updatedState = await loadFullSchoolState();
        const refreshed = updatedState.users.find((u) => u.id === id) || updateRes.user;
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: req.schoolUser?.role || 'admin',
          actionType: 'İstifadəçi yenilənməsi',
          targetSummary: `${refreshed?.fullName || id} (${refreshed?.role || ''})`,
          details: 'İstifadəçi məlumatları və əlaqələri (sinif / valideyn / rəhbərlik) yeniləndi.',
        });

        res.json({ ok: true, user: refreshed, state: updatedState });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'İstifadəçi yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/school/users/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const id = req.params.id;
        if (!isValidId(id)) {
          res.status(400).json({ error: 'Keçərli istifadəçi identifikatoru tələb olunur.' });
          return;
        }
        const result = await dbDeleteUser(id);
        if (!result.ok) {
          res.status(400).json({ error: result.error || 'İstifadəçi silinmədi.' });
          return;
        }
        const updatedState = await loadFullSchoolState();
        res.json({ ok: true, state: updatedState });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'İstifadəçi silinmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/users/bulk',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          rows?: { fullName: string; email: string; className: string; password?: string }[];
        };
        if (!Array.isArray(body.rows)) {
          res.status(400).json({ error: 'CSV sətirləri düzgün deyil.' });
          return;
        }
        const state = await loadFullSchoolState();
        const existingEmails = new Set(state.users.map((u) => u.email.toLowerCase()));
        const toCreate: SchoolUser[] = [];

        body.rows.slice(0, 200).forEach((row, idx) => {
          const email = (row.email || '').trim().toLowerCase();
          const fullName = sanitizePlainText(row.fullName, { maxLength: 100 });
          if (!isValidEmail(email) || !fullName || existingEmails.has(email)) return;
          const matchedClass =
            state.classes.find(
              (c) => c.name.toLowerCase() === sanitizePlainText(row.className, { maxLength: 40 }).toLowerCase()
            ) || state.classes[0];
          existingEmails.add(email);
          toCreate.push({
            id: `u_student_bulk_${Date.now()}_${idx}`,
            fullName,
            email,
            password:
              row.password?.trim() && row.password.trim().length >= 8
                ? row.password.trim()
                : crypto.randomBytes(18).toString('base64url'),
            role: 'student',
            classId: matchedClass?.id,
          });
        });

        await dbBulkCreateUsers(toCreate);
        if (toCreate.length > 0) {
          await dbInsertAuditLog({
            id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            timestamp: getNowDateTimeStr(),
            actorName: req.schoolUser?.fullName || 'Direktor',
            actorRole: req.schoolUser?.role || 'admin',
            actionType: 'Toplu istifadəçi idxalı',
            targetSummary: `${toCreate.length} yeni şagird`,
            details: `CSV idxalı ilə ${toCreate.length} şagird hesabı yaradıldı.`,
          });
        }
        res.json({
          ok: true,
          addedCount: toCreate.length,
          users: toCreate.map((u) => ({ ...u, password: '' })),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Toplu idxal uğursuz oldu.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/users/reset-password',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }

        const body = req.body as { userId?: string; newPassword?: string };
        const cleanPass = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
        if (!isValidId(body.userId) || cleanPass.length < 8) {
          res.status(400).json({ error: 'İstifadəçi və ən azı 8 simvollu yeni şifrə tələb olunur.' });
          return;
        }

        // Students cannot reset any password
        if (req.schoolUser.role === 'student') {
          res.status(403).json({ error: 'Şagirdlərin şifrə sıfırlama hüququ yoxdur.' });
          return;
        }

        const target = await getSchoolUserById(body.userId!);
        if (!target) {
          res.status(404).json({ error: 'İstifadəçi tapılmadı.' });
          return;
        }

        // Parent can only reset password for their own child (who is a student)
        if (req.schoolUser.role === 'parent') {
          const isOwnChild =
            target.role === 'student' &&
            Array.isArray(req.schoolUser.childIds) &&
            req.schoolUser.childIds.includes(target.id);
          if (!isOwnChild) {
            res.status(403).json({ error: 'Valideyn yalnız öz övladının (şagirdin) şifrəsini dəyişə bilər.' });
            return;
          }
        }

        // Teacher can only reset password for students
        if (req.schoolUser.role === 'teacher') {
          if (target.role !== 'student') {
            res.status(403).json({ error: 'Müəllim yalnız şagirdlərin şifrəsini dəyişə bilər.' });
            return;
          }
        }

        // Admin can reset any user's password

        await dbResetUserPassword(body.userId!, cleanPass);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser.fullName,
          actorRole: req.schoolUser.role,
          actionType: 'Şifrə sıfırlanması',
          targetSummary: `${target.fullName} (${target.email})`,
          details: `${req.schoolUser.fullName} (${req.schoolUser.role}) tərəfindən ${target.fullName} istifadəçisinin şifrəsi yeniləndi.`,
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Şifrə yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/classes',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          name?: string;
          gradeLevel?: number;
          section?: SectionType;
          room?: string;
        };
        const nameClean = sanitizePlainText(body.name, { maxLength: 32 });
        if (!nameClean) {
          res.status(400).json({ error: 'Sinif adı tələb olunur.' });
          return;
        }
        const cls: SchoolClass = {
          id: `${nameClean.replace(/[^a-zA-Z0-9_-]+/g, '_')}_${Date.now().toString().slice(-4)}`,
          name: nameClean,
          gradeLevel: Math.min(11, Math.max(1, Number(body.gradeLevel) || 10)),
          section: body.section === 'Rus' ? 'Rus' : 'Az',
          room: sanitizePlainText(body.room, { maxLength: 32 }) || '101',
        };
        await dbInsertClass(cls);
        res.json({ ok: true, classItem: cls });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sinif yaradılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/classes/advanced',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          name?: string;
          gradeLevel?: number;
          section?: SectionType;
          room?: string;
          homeroomTeacherId?: string;
          subjectTeacherIds?: string[];
          students?: { fullName: string; email: string; password?: string }[];
          selectedStudentIds?: string[];
        };
        const nameClean = sanitizePlainText(body.name, { maxLength: 32 });
        if (!nameClean) {
          res.status(400).json({ error: 'Sinif adı tələb olunur.' });
          return;
        }
        const classId = `${nameClean.replace(/[^a-zA-Z0-9_-]+/g, '_')}_${Date.now().toString().slice(-4)}`;
        const cls: SchoolClass = {
          id: classId,
          name: nameClean,
          gradeLevel: Math.min(11, Math.max(1, Number(body.gradeLevel) || 10)),
          section: body.section === 'Rus' ? 'Rus' : 'Az',
          room: sanitizePlainText(body.room, { maxLength: 32 }) || '101',
        };
        await dbInsertClass(cls);

        if (body.homeroomTeacherId && isValidId(body.homeroomTeacherId)) {
          await dbUpdateTeacherAssignments({
            teacherId: body.homeroomTeacherId,
            homeroomClassId: classId,
          });
        }

        if (Array.isArray(body.subjectTeacherIds)) {
          const fullState = await loadFullSchoolState();
          for (const tId of body.subjectTeacherIds) {
            if (isValidId(tId)) {
              const teacher = fullState.users.find((u) => u.id === tId && u.role === 'teacher');
              if (teacher) {
                const currentTeaching = teacher.teachingClassIds || [];
                if (!currentTeaching.includes(classId)) {
                  await dbUpdateTeacherAssignments({
                    teacherId: tId,
                    teachingClassIds: [...currentTeaching, classId],
                  });
                }
              }
            }
          }
        }

        if (Array.isArray(body.selectedStudentIds) && body.selectedStudentIds.length > 0) {
          const fullState = await loadFullSchoolState();
          for (const sId of body.selectedStudentIds) {
            if (isValidId(sId)) {
              const student = fullState.users.find((u) => u.id === sId && u.role === 'student');
              if (student) {
                await dbTransferStudentClass(sId, classId);
              }
            }
          }
        }

        if (Array.isArray(body.students) && body.students.length > 0) {
          const fullState = await loadFullSchoolState();
          const existingEmails = new Set(fullState.users.map((u) => u.email.toLowerCase()));
          const studentUsers: SchoolUser[] = [];
          body.students.forEach((s, idx) => {
            const email = (s.email || '').trim().toLowerCase();
            const fullName = sanitizePlainText(s.fullName, { maxLength: 100 });
            if (!isValidEmail(email) || !fullName || existingEmails.has(email)) return;
            existingEmails.add(email);
            studentUsers.push({
              id: `u_student_cls_${Date.now()}_${idx}`,
              fullName,
              email,
              password: s.password?.trim() && s.password.trim().length >= 8 ? s.password.trim() : 'student123!',
              role: 'student',
              classId,
            });
          });
          if (studentUsers.length > 0) {
            await dbBulkCreateUsers(studentUsers);
          }
        }

        const updatedState = await loadFullSchoolState();
        res.json({ ok: true, classItem: cls, state: updatedState });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sinif və təyinatlar yaradılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/timetable',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          id?: string;
          classId?: string;
          day?: DayOfWeek;
          period?: number;
          subject?: string;
          teacherName?: string;
          room?: string;
        };
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const teacherClean = sanitizePlainText(body.teacherName, { maxLength: 100 });
        if (!isValidId(body.classId) || !body.day || !body.period || !subjectClean || !teacherClean) {
          res.status(400).json({ error: 'Cədvəl məlumatları tam deyil.' });
          return;
        }
        const slot = {
          id: isValidId(body.id) ? body.id! : `tt_${body.classId}_${body.day}_${body.period}`,
          classId: body.classId!,
          day: body.day,
          period: Math.min(10, Math.max(1, Number(body.period))),
          subject: subjectClean,
          teacherName: teacherClean,
          room: sanitizePlainText(body.room, { maxLength: 32 }) || '101',
        };
        await dbUpsertTimetableSlot(slot);
        res.json({ ok: true, slot });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Dərs cədvəli yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/bell-schedule',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as { slots?: BellSlot[] };
        if (!Array.isArray(body.slots) || body.slots.length === 0) {
          res.status(400).json({ error: 'Zəng cədvəli boş ola bilməz.' });
          return;
        }
        const safeSlots = body.slots.slice(0, 12).map((s) => ({
          period: Number(s.period),
          start: sanitizePlainText(s.start, { maxLength: 16 }),
          end: sanitizePlainText(s.end, { maxLength: 16 }),
        }));
        await dbReplaceBellSchedule(safeSlots);
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Zəng cədvəli yenilənmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/news',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          id?: string;
          title?: string;
          titleRu?: string;
          titleEn?: string;
          category?: NewsCategory;
          date?: string;
          summary?: string;
          summaryRu?: string;
          summaryEn?: string;
          content?: string;
          contentRu?: string;
          contentEn?: string;
          author?: string;
          imageUrl?: string;
          featured?: boolean;
        };
        const titleClean = sanitizePlainText(body.title, { maxLength: 200 });
        const titleRuClean = sanitizePlainText(body.titleRu, { maxLength: 200 }) || undefined;
        const titleEnClean = sanitizePlainText(body.titleEn, { maxLength: 200 }) || undefined;
        const summaryClean = sanitizePlainText(body.summary, { maxLength: 600, multiline: true });
        const summaryRuClean = sanitizePlainText(body.summaryRu, { maxLength: 600, multiline: true }) || undefined;
        const summaryEnClean = sanitizePlainText(body.summaryEn, { maxLength: 600, multiline: true }) || undefined;
        const contentClean = sanitizePlainText(body.content || body.summary, {
          maxLength: 5000,
          multiline: true,
        });
        const contentRuClean = sanitizePlainText(body.contentRu || body.summaryRu, {
          maxLength: 5000,
          multiline: true,
        }) || undefined;
        const contentEnClean = sanitizePlainText(body.contentEn || body.summaryEn, {
          maxLength: 5000,
          multiline: true,
        }) || undefined;
        if (!titleClean || !summaryClean) {
          res.status(400).json({ error: 'Başlıq və xülasə tələb olunur.' });
          return;
        }
        const safeImg = body.imageUrl ? sanitizeSafeImageUrl(body.imageUrl) : undefined;
        if (body.imageUrl && !safeImg) {
          res.status(400).json({ error: 'Şəkil URL-i yalnız təhlükəsiz HTTPS və ya daxili /assets/ yolu ola bilər.' });
          return;
        }
        const validCategories: NewsCategory[] = ['Xəbərlər', 'Elanlar', 'Nailiyyətlər'];
        const item = {
          id: isValidId(body.id) ? body.id! : `news_${Date.now()}`,
          title: titleClean,
          titleRu: titleRuClean,
          titleEn: titleEnClean,
          category: validCategories.includes(body.category as NewsCategory)
            ? (body.category as NewsCategory)
            : 'Xəbərlər',
          date: isValidIsoDate(body.date) ? body.date! : getTodayStr(),
          summary: summaryClean,
          summaryRu: summaryRuClean,
          summaryEn: summaryEnClean,
          content: contentClean || summaryClean,
          contentRu: contentRuClean,
          contentEn: contentEnClean,
          author:
            sanitizePlainText(body.author, { maxLength: 100 }) ||
            req.schoolUser?.fullName ||
            'Admin / Lisey Rəhbərliyi',
          imageUrl: safeImg,
          featured: Boolean(body.featured),
        };
        await dbUpsertNewsItem(item);
        res.json({ ok: true, item });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Xəbər dərc edilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.put(
    '/api/school/news/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        const id = req.params.id;
        if (!isValidId(id)) {
          res.status(400).json({ error: 'Keçərli xəbər identifikatoru tələb olunur.' });
          return;
        }
        const body = req.body as {
          title?: string;
          titleRu?: string;
          titleEn?: string;
          category?: NewsCategory;
          date?: string;
          summary?: string;
          summaryRu?: string;
          summaryEn?: string;
          content?: string;
          contentRu?: string;
          contentEn?: string;
          author?: string;
          imageUrl?: string;
          featured?: boolean;
        };
        const titleClean = sanitizePlainText(body.title, { maxLength: 200 });
        const titleRuClean = sanitizePlainText(body.titleRu, { maxLength: 200 }) || undefined;
        const titleEnClean = sanitizePlainText(body.titleEn, { maxLength: 200 }) || undefined;
        const summaryClean = sanitizePlainText(body.summary, { maxLength: 600, multiline: true });
        const summaryRuClean = sanitizePlainText(body.summaryRu, { maxLength: 600, multiline: true }) || undefined;
        const summaryEnClean = sanitizePlainText(body.summaryEn, { maxLength: 600, multiline: true }) || undefined;
        const contentClean = sanitizePlainText(body.content || body.summary, {
          maxLength: 5000,
          multiline: true,
        });
        const contentRuClean = sanitizePlainText(body.contentRu || body.summaryRu, {
          maxLength: 5000,
          multiline: true,
        }) || undefined;
        const contentEnClean = sanitizePlainText(body.contentEn || body.summaryEn, {
          maxLength: 5000,
          multiline: true,
        }) || undefined;
        if (!titleClean || !summaryClean) {
          res.status(400).json({ error: 'Başlıq və xülasə tələb olunur.' });
          return;
        }
        const safeImg = body.imageUrl ? sanitizeSafeImageUrl(body.imageUrl) : undefined;
        if (body.imageUrl && !safeImg) {
          res.status(400).json({ error: 'Şəkil URL-i yalnız təhlükəsiz HTTPS və ya daxili /assets/ yolu ola bilər.' });
          return;
        }
        const validCategories: NewsCategory[] = ['Xəbərlər', 'Elanlar', 'Nailiyyətlər'];
        const item = {
          id,
          title: titleClean,
          titleRu: titleRuClean,
          titleEn: titleEnClean,
          category: validCategories.includes(body.category as NewsCategory)
            ? (body.category as NewsCategory)
            : 'Xəbərlər',
          date: isValidIsoDate(body.date) ? body.date! : getTodayStr(),
          summary: summaryClean,
          summaryRu: summaryRuClean,
          summaryEn: summaryEnClean,
          content: contentClean || summaryClean,
          contentRu: contentRuClean,
          contentEn: contentEnClean,
          author:
            sanitizePlainText(body.author, { maxLength: 100 }) || 'Admin / Lisey Rəhbərliyi',
          imageUrl: safeImg,
          featured: Boolean(body.featured),
        };
        await dbUpsertNewsItem(item);
        res.json({ ok: true, item });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Xəbər redaktə edilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/school/news/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: 'Keçərli xəbər identifikatoru tələb olunur.' });
          return;
        }
        await dbDeleteNewsItem(req.params.id);
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Xəbər silinmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Digital Library Resource Management (Admin: all subjects & delete any; Teacher: own subject only & delete own only)
  const VALID_LIBRARY_TYPES: LibraryResourceType[] = [
    'PDF Konspekt',
    'DOCX Material',
    'Təqdimat (PPTX)',
    'Test Toplusu',
    'Laboratoriya',
    'Şəkil / Sxem',
    'Video Dərs',
    'Elektron Link',
  ];

  app.post(
    '/api/school/library',
    requireAuth,
    requireRole('admin', 'teacher'),
    async (req: AuthRequest, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }
        const body = (req.body || {}) as {
          title?: string;
          subject?: string;
          gradeLevel?: string;
          type?: LibraryResourceType;
          pagesOrDuration?: string;
          summary?: string;
          contentPreview?: string;
          attachmentFileId?: string;
          externalUrl?: string;
        };

        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        if (!titleClean) {
          res.status(400).json({ error: 'Materialın adı tələb olunur.' });
          return;
        }

        let effectiveSubject = '';
        if (req.schoolUser.role === 'teacher') {
          const teacherSubject = sanitizePlainText(req.schoolUser.subject, { maxLength: 80 });
          if (!teacherSubject) {
            res.status(403).json({
              error: 'Müəllim hesabınıza fənn təyin edilmədiyi üçün kitabxana materialı yükləyə bilməzsiniz.',
            });
            return;
          }
          const requestedSubject = sanitizePlainText(body.subject, { maxLength: 80 });
          if (requestedSubject && requestedSubject.toLowerCase() !== teacherSubject.toLowerCase()) {
            res.status(403).json({
              error: `Müəllim yalnız öz fənni (${teacherSubject}) üzrə material yükləyə bilər.`,
            });
            return;
          }
          effectiveSubject = teacherSubject;
        } else {
          effectiveSubject = sanitizePlainText(body.subject, { maxLength: 80 });
          if (!effectiveSubject) {
            res.status(400).json({ error: 'Fənn seçilməlidir.' });
            return;
          }
        }

        const gradeLevelClean =
          sanitizePlainText(body.gradeLevel, { maxLength: 60 }) || 'Bütün siniflər';
        const typeClean: LibraryResourceType = VALID_LIBRARY_TYPES.includes(
          body.type as LibraryResourceType
        )
          ? (body.type as LibraryResourceType)
          : 'PDF Konspekt';
        const summaryClean = sanitizePlainText(body.summary, {
          maxLength: 600,
          multiline: true,
        });
        const contentPreviewClean = sanitizePlainText(body.contentPreview, {
          maxLength: 4000,
          multiline: true,
        });

        let safeExternalUrl: string | undefined;
        if (typeof body.externalUrl === 'string' && body.externalUrl.trim()) {
          safeExternalUrl = sanitizeSafeExternalUrl(body.externalUrl);
          if (!safeExternalUrl) {
            res.status(400).json({
              error: 'Xarici keçid yalnız təhlükəsiz https:// və ya http:// ünvanı ola bilər.',
            });
            return;
          }
        }

        let attachmentFile:
          | {
              id: string;
              fileName: string;
              mimeType: string;
              sizeBytes: number;
            }
          | undefined;

        if (typeof body.attachmentFileId === 'string' && body.attachmentFileId.trim()) {
          if (!isValidId(body.attachmentFileId)) {
            res.status(400).json({ error: 'Fayl identifikatoru düzgün deyil.' });
            return;
          }
          const uploaded = await dbGetUploadedFileById(body.attachmentFileId);
          if (!uploaded || uploaded.scope !== 'library_resource') {
            res.status(400).json({ error: 'Yüklənmiş kitabxana faylı tapılmadı.' });
            return;
          }
          if (
            req.schoolUser.role !== 'admin' &&
            uploaded.uploadedByUserId !== req.schoolUser.id
          ) {
            res.status(403).json({ error: 'Bu fayldan istifadə icazəniz yoxdur.' });
            return;
          }
          attachmentFile = {
            id: uploaded.id,
            fileName: uploaded.fileName,
            mimeType: uploaded.mimeType,
            sizeBytes: uploaded.sizeBytes,
          };
        }

        if (!attachmentFile && !safeExternalUrl && !contentPreviewClean && !summaryClean) {
          res.status(400).json({
            error: 'Zəhmət olmasa fayl yükləyin, keçid linki daxil edin və ya material məzmunu yazın.',
          });
          return;
        }

        const customPages = sanitizePlainText(body.pagesOrDuration, { maxLength: 40 });
        const pagesOrDuration =
          customPages ||
          (attachmentFile
            ? attachmentFile.sizeBytes >= 1024 * 1024
              ? `${(attachmentFile.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
              : `${Math.max(1, Math.round(attachmentFile.sizeBytes / 1024))} KB`
            : safeExternalUrl
            ? 'Onlayn link'
            : 'Konspekt');

        const item: LibraryResource = {
          id: `lib_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          subject: effectiveSubject,
          gradeLevel: gradeLevelClean,
          title: titleClean,
          author: req.schoolUser.fullName,
          type: typeClean,
          pagesOrDuration,
          summary:
            summaryClean ||
            (attachmentFile ? attachmentFile.fileName : titleClean),
          contentPreview:
            contentPreviewClean ||
            summaryClean ||
            (safeExternalUrl
              ? `Keçid: ${safeExternalUrl}`
              : attachmentFile
              ? `Fayl: ${attachmentFile.fileName}`
              : titleClean),
          ...(attachmentFile
            ? {
                attachmentFileId: attachmentFile.id,
                attachmentFileName: attachmentFile.fileName,
                attachmentMimeType: attachmentFile.mimeType,
                attachmentSizeBytes: attachmentFile.sizeBytes,
              }
            : {}),
          ...(safeExternalUrl ? { externalUrl: safeExternalUrl } : {}),
          uploadedByUserId: req.schoolUser.id,
          uploadedByRole: req.schoolUser.role,
          createdAt: getNowDateTimeStr(),
        };

        await dbInsertLibraryResource(item);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser.fullName,
          actorRole: req.schoolUser.role,
          actionType: 'Kitabxana materialı əlavəsi',
          targetSummary: `${item.subject} · ${item.title}`,
          details: attachmentFile
            ? `Fayl: ${attachmentFile.fileName}`
            : safeExternalUrl
            ? 'Xarici link əlavə edildi'
            : 'Mətn materialı əlavə edildi',
        });

        res.json({ ok: true, item });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Material əlavə edilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/school/library/:id',
    requireAuth,
    requireRole('admin', 'teacher'),
    async (req: AuthRequest, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: 'Keçərli material identifikatoru tələb olunur.' });
          return;
        }
        const full = await loadFullSchoolState();
        const existing = full.library.find((l) => l.id === req.params.id);
        if (!existing) {
          res.status(404).json({ error: 'Material tapılmadı.' });
          return;
        }

        if (
          req.schoolUser.role !== 'admin' &&
          existing.uploadedByUserId !== req.schoolUser.id
        ) {
          res.status(403).json({
            error: 'Siz yalnız öz yüklədiyiniz materialı silə bilərsiniz.',
          });
          return;
        }

        const deleted = await dbDeleteLibraryResource(req.params.id);
        if (deleted) {
          await dbInsertAuditLog({
            id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            timestamp: getNowDateTimeStr(),
            actorName: req.schoolUser.fullName,
            actorRole: req.schoolUser.role,
            actionType: 'Kitabxana materialı silinməsi',
            targetSummary: `${deleted.subject} · ${deleted.title}`,
            details: 'Material rəqəmsal kitabxanadan silindi.',
          });
        }
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Material silinmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Quizzes, Word (.docx) & PDF (.pdf) import, PIN verification, Review, Kiosk Attempts & Manual Grading
  app.post(
    '/api/school/quizzes/parse-docx',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = (req.body || {}) as { fileId?: string; fileName?: string; dataBase64?: string };
        let buf: Buffer;
        let resolvedFileName = '';

        if (typeof body.fileId === 'string' && body.fileId.trim()) {
          if (!isValidId(body.fileId.trim())) {
            res.status(400).json({ error: 'Fayl identifikatoru düzgün deyil.' });
            return;
          }
          const payload = await dbGetUploadedFilePayload(body.fileId.trim());
          if (!payload) {
            res.status(404).json({ error: 'Yüklənmiş fayl tapılmadı.' });
            return;
          }
          if (
            req.schoolUser?.role !== 'admin' &&
            payload.file.uploadedByUserId !== req.schoolUser?.id
          ) {
            res.status(403).json({ error: 'Bu faylı oxumaq icazəniz yoxdur.' });
            return;
          }
          resolvedFileName = payload.file.fileName;
          const lowerName = resolvedFileName.toLowerCase();
          if (!lowerName.endsWith('.docx') && !lowerName.endsWith('.pdf')) {
            res
              .status(400)
              .json({ error: 'Zəhmət olmasa yalnız .docx (Word) və ya .pdf faylı seçin.' });
            return;
          }
          buf = payload.buffer;
        } else {
          resolvedFileName = sanitizePlainText(body.fileName, { maxLength: 160 });
          const lowerName = resolvedFileName.toLowerCase();
          if (!lowerName.endsWith('.docx') && !lowerName.endsWith('.pdf')) {
            res
              .status(400)
              .json({ error: 'Zəhmət olmasa yalnız .docx (Word) və ya .pdf faylı seçin.' });
            return;
          }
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
          buf = Buffer.from(strippedBase64.replace(/\s+/g, ''), 'base64');
        }

        if (buf.length === 0) {
          res.status(400).json({
            error: 'Fayl məzmunu boşdur və ya yaddaşdan oxuna bilmədi. Zəhmət olmasa yenidən yükləyin.',
          });
          return;
        }
        if (buf.length > 200 * 1024 * 1024) {
          res.status(400).json({ error: 'Fayl ölçüsü maksimum 200 MB ola bilər.' });
          return;
        }
        const parsed = await parseQuizDocumentBuffer(buf, resolvedFileName);
        res.json({ ok: true, ...parsed });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Fayl oxunmadı.';
        res.status(400).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/quizzes',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as Omit<OnlineQuiz, 'id' | 'createdAt'>;
        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        if (
          !titleClean ||
          !subjectClean ||
          !isValidId(body.classId) ||
          !Array.isArray(body.questions) ||
          body.questions.length === 0
        ) {
          res.status(400).json({ error: 'Test sualları və məlumatları tam deyil.' });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId)) {
          res.status(403).json({ error: 'Bu sinfə test əlavə etmək icazəniz yoxdur.' });
          return;
        }
        const cleanQuestions = body.questions
          .slice(0, 60)
          .map((q, idx) => {
            const qType = q.type === 'open' ? ('open' as const) : ('mcq' as const);
            const points = Math.min(20, Math.max(1, Math.round(Number(q.points) || 1)));
            const textClean = sanitizePlainText(q.text, { maxLength: 1000, multiline: true });
            const explanationClean =
              sanitizePlainText(q.explanation, { maxLength: 600, multiline: true }) || undefined;

            if (qType === 'open') {
              return {
                id: isValidId(q.id) ? q.id : `q_${Date.now()}_${idx}`,
                type: 'open' as const,
                text: textClean,
                options: [],
                correctIndex: -1,
                expectedAnswer:
                  sanitizePlainText(q.expectedAnswer, { maxLength: 1000, multiline: true }) ||
                  undefined,
                points,
                explanation: explanationClean,
              };
            }

            const opts = Array.isArray(q.options)
              ? q.options.slice(0, 6).map((o) => sanitizePlainText(o, { maxLength: 300 }))
              : [];
            const cIdx = Number(q.correctIndex);
            return {
              id: isValidId(q.id) ? q.id : `q_${Date.now()}_${idx}`,
              type: 'mcq' as const,
              text: textClean,
              options: opts,
              correctIndex:
                Number.isInteger(cIdx) && cIdx >= 0 && cIdx < opts.length ? cIdx : 0,
              points,
              explanation: explanationClean,
            };
          })
          .filter(
            (q) =>
              Boolean(q.text) &&
              (q.type === 'open' || (q.options.length >= 2 && q.options.every((o) => o !== '')))
          );

        if (cleanQuestions.length === 0) {
          res.status(400).json({ error: 'Ən azı bir düzgün tərtib edilmiş sual tələb olunur.' });
          return;
        }

        let attachmentFields: Pick<
          OnlineQuiz,
          'attachmentFileId' | 'attachmentFileName' | 'attachmentMimeType' | 'attachmentSizeBytes'
        > = {};
        if (isValidId(body.attachmentFileId)) {
          const uploaded = await dbGetUploadedFileById(body.attachmentFileId!);
          if (
            uploaded &&
            (uploaded.uploadedByUserId === req.schoolUser?.id || req.schoolUser?.role === 'admin')
          ) {
            attachmentFields = {
              attachmentFileId: uploaded.id,
              attachmentFileName: uploaded.fileName,
              attachmentMimeType: uploaded.mimeType,
              attachmentSizeBytes: uploaded.sizeBytes,
            };
          }
        }

        const cleanPin = body.accessPin
          ? sanitizePlainText(body.accessPin, { maxLength: 24 })
          : undefined;
        const resolvedAssessmentType =
          body.assessmentType === 'KSQ' || body.assessmentType === 'BSQ'
            ? body.assessmentType
            : 'Practice';
        const resolvedProctoringMode: 'light' | 'video' =
          body.proctoringMode === 'video' || body.proctoringMode === 'light'
            ? body.proctoringMode
            : body.proctoringRequired !== undefined
              ? body.proctoringRequired
                ? 'video'
                : 'light'
              : resolvedAssessmentType === 'BSQ'
                ? 'video'
                : 'light';

        const quiz: OnlineQuiz = {
          id: `quiz_${Date.now()}`,
          title: titleClean,
          subject: subjectClean,
          classId: body.classId,
          durationMinutes: Math.min(180, Math.max(5, Number(body.durationMinutes) || 15)),
          assessmentType: resolvedAssessmentType,
          kioskRequired: Boolean(body.kioskRequired),
          proctoringMode: resolvedProctoringMode,
          proctoringRequired: resolvedProctoringMode === 'video',
          accessPin: cleanPin || undefined,
          hasAccessPin: Boolean(cleanPin),
          syncToJournal: Boolean(body.syncToJournal),
          ...attachmentFields,
          createdByTeacherId: req.schoolUser?.id || body.createdByTeacherId,
          createdByName: req.schoolUser?.fullName || body.createdByName,
          createdAt: getTodayStr(),
          questions: cleanQuestions,
        };
        await dbInsertQuiz(quiz);
        res.json({ ok: true, quiz });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Test yaradılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/school/quizzes/verify-pin',
    requireAuth,
    pinRateLimiter,
    async (req: AuthRequest, res) => {
      try {
        const body = (req.body || {}) as { quizId?: string; pin?: string };
        if (!isValidId(body.quizId) || !req.schoolUser) {
          res.status(400).json({ error: 'Test identifikatoru tələb olunur.' });
          return;
        }
        const quiz = await dbGetQuizById(body.quizId!);
        if (!quiz) {
          res.status(404).json({ error: 'Test tapılmadı.' });
          return;
        }
        if (req.schoolUser.role === 'student' && quiz.classId !== req.schoolUser.classId) {
          res.status(403).json({ error: 'Bu test sizin sinfə aid deyil.' });
          return;
        }
        if (quiz.accessPin && !safePinEqual(String(body.pin || ''), quiz.accessPin)) {
          res.status(403).json({ error: 'Daxil etdiyiniz imtahan PIN kodu yanlışdır.' });
          return;
        }
        if (
          req.schoolUser.role === 'student' &&
          (quiz.kioskRequired || quiz.assessmentType === 'KSQ' || quiz.assessmentType === 'BSQ')
        ) {
          dbStartAssessmentLock(req.schoolUser.id, quiz.id, quiz.title, quiz.durationMinutes);
        }
        const includeAnswers = req.schoolUser.role === 'teacher' || req.schoolUser.role === 'admin';
        res.json({ ok: true, quiz: sanitizeQuizForStudent(quiz, includeAnswers) });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'PIN yoxlanılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Server-authoritative KSQ/BSQ / Kiosk assessment lock registration
  app.post('/api/school/quizzes/start', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = (req.body || {}) as { quizId?: string };
      if (!isValidId(body.quizId) || !req.schoolUser) {
        res.status(400).json({ error: 'Test identifikatoru tələb olunur.' });
        return;
      }
      const quiz = await dbGetQuizById(body.quizId!);
      if (!quiz) {
        res.status(404).json({ error: 'Test tapılmadı.' });
        return;
      }
      if (req.schoolUser.role === 'student' && quiz.classId !== req.schoolUser.classId) {
        res.status(403).json({ error: 'Bu test sizin sinfə aid deyil.' });
        return;
      }
      const shouldLock =
        req.schoolUser.role === 'student' &&
        (Boolean(quiz.kioskRequired) ||
          quiz.assessmentType === 'KSQ' ||
          quiz.assessmentType === 'BSQ');
      if (shouldLock) {
        dbStartAssessmentLock(req.schoolUser.id, quiz.id, quiz.title, quiz.durationMinutes);
      }
      res.json({ ok: true, locked: shouldLock });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'İmtahan sessiyası başladılmadı.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/school/quizzes/:id/review', requireAuth, async (req: AuthRequest, res) => {
    try {
      const quizId = req.params.id;
      if (!isValidId(quizId) || !req.schoolUser) {
        res.status(400).json({ error: 'Test identifikatoru düzgün deyil.' });
        return;
      }
      const quiz = await dbGetQuizById(quizId);
      if (!quiz) {
        res.status(404).json({ error: 'Test tapılmadı.' });
        return;
      }
      if (req.schoolUser.role === 'parent') {
        res.status(403).json({ error: 'Valideyn hesabı sual açarlarına baxa bilməz.' });
        return;
      }
      if (req.schoolUser.role === 'student') {
        if (quiz.classId !== req.schoolUser.classId) {
          res.status(403).json({ error: 'Bu testə giriş icazəniz yoxdur.' });
          return;
        }
        const attempted = await dbHasStudentQuizAttempt(quiz.id, req.schoolUser.id);
        if (!attempted) {
          res.status(403).json({
            error: 'Düzgün cavablar yalnız testi tamamladıqdan sonra görünə bilər.',
          });
          return;
        }
      }
      res.json({ quiz: sanitizeQuizForStudent(quiz, true) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Test cavabları yüklənmədi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/school/quizzes/attempt', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body as {
        quizId?: string;
        answers?: Record<string, number>;
        openAnswers?: Record<string, string>;
        kioskUsed?: boolean;
        tabSwitchCount?: number;
      };
      if (
        !isValidId(body.quizId) ||
        !body.answers ||
        typeof body.answers !== 'object' ||
        Array.isArray(body.answers) ||
        !req.schoolUser
      ) {
        res.status(400).json({ error: 'Test cavabları düzgün deyil.' });
        return;
      }
      const quiz = await dbGetQuizById(body.quizId!);
      if (!quiz) {
        res.status(404).json({ error: 'Test tapılmadı.' });
        return;
      }
      if (req.schoolUser.role === 'student' && quiz.classId !== req.schoolUser.classId) {
        res.status(403).json({ error: 'Bu test sizin sinfə aid deyil.' });
        return;
      }

      const cleanAnswers: Record<string, number> = {};
      const cleanOpenAnswers: Record<string, string> = {};
      let score = 0;
      let maxScore = 0;
      let hasOpenQuestions = false;

      quiz.questions.forEach((q) => {
        const qPoints = q.points ?? 1;
        maxScore += qPoints;
        if (q.type === 'open') {
          hasOpenQuestions = true;
          const rawOpen = body.openAnswers?.[q.id];
          if (typeof rawOpen === 'string' && rawOpen.trim()) {
            cleanOpenAnswers[q.id] = sanitizePlainText(rawOpen, {
              maxLength: 2500,
              multiline: true,
            });
          }
          return;
        }
        const chosen = body.answers?.[q.id];
        if (
          typeof chosen === 'number' &&
          Number.isInteger(chosen) &&
          chosen >= 0 &&
          chosen < q.options.length
        ) {
          cleanAnswers[q.id] = chosen;
          if (chosen === q.correctIndex) score += qPoints;
        }
      });

      const safeMaxScore = maxScore > 0 ? maxScore : 1;
      const percentage = Math.round((score / safeMaxScore) * 100);
      const grade5 = scoreToFivePointGrade(percentage);
      const assessmentType = quiz.assessmentType || 'Practice';
      const shouldSync =
        Boolean(quiz.syncToJournal) &&
        (assessmentType === 'KSQ' || assessmentType === 'BSQ');

      const attempt: QuizAttempt = {
        id: `attempt_${Date.now()}`,
        quizId: quiz.id,
        studentId: req.schoolUser.id,
        studentName: req.schoolUser.fullName,
        answers: cleanAnswers,
        openAnswers: hasOpenQuestions ? cleanOpenAnswers : undefined,
        openScores: hasOpenQuestions ? {} : undefined,
        openFeedback: hasOpenQuestions ? {} : undefined,
        pendingManualReview: hasOpenQuestions,
        score,
        maxScore: safeMaxScore,
        percentage,
        grade5,
        completedAt: getNowDateTimeStr(),
        kioskUsed: Boolean(body.kioskUsed),
        tabSwitchCount: Math.min(999, Math.max(0, Math.floor(Number(body.tabSwitchCount) || 0))),
        syncedToJournal: shouldSync,
        assessmentType,
      };

      const synced = await dbRecordQuizAttemptAndSync({
        attempt,
        quiz,
        studentClassId: req.schoolUser.classId || quiz.classId,
        dateTime: getNowDateTimeStr(),
      });

      res.json({
        ok: true,
        attempt,
        gradedQuiz: sanitizeQuizForStudent(quiz, true),
        ...synced,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Test nəticəsi yadda saxlanılmadı.';
      res.status(500).json({ error: message });
    }
  });

  app.put(
    '/api/school/quiz-attempts/:id/grade',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const attemptId = req.params.id;
        if (!isValidId(attemptId) || !req.schoolUser) {
          res.status(400).json({ error: 'Nəticə identifikatoru düzgün deyil.' });
          return;
        }
        const existingAttempt = await dbGetQuizAttemptById(attemptId);
        if (!existingAttempt) {
          res.status(404).json({ error: 'Şagirdin test nəticəsi tapılmadı.' });
          return;
        }
        const quiz = await dbGetQuizById(existingAttempt.quizId);
        if (!quiz) {
          res.status(404).json({ error: 'Əlaqəli test tapılmadı.' });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, quiz.classId)) {
          res.status(403).json({ error: 'Bu sinfin testini yoxlamaq icazəniz yoxdur.' });
          return;
        }

        const body = (req.body || {}) as {
          openScores?: Record<string, number>;
          openFeedback?: Record<string, string>;
        };
        const rawScores = body.openScores && typeof body.openScores === 'object' ? body.openScores : {};
        const rawFeedback =
          body.openFeedback && typeof body.openFeedback === 'object' ? body.openFeedback : {};

        const cleanOpenScores: Record<string, number> = {};
        const cleanOpenFeedback: Record<string, string> = {};
        let totalScore = 0;
        let maxScore = 0;

        for (const q of quiz.questions) {
          const qPoints = q.points ?? 1;
          maxScore += qPoints;
          if (q.type === 'open') {
            const submitted = Number(rawScores[q.id]);
            const clamped = Number.isFinite(submitted)
              ? Math.min(qPoints, Math.max(0, Math.round(submitted * 10) / 10))
              : 0;
            cleanOpenScores[q.id] = clamped;
            totalScore += clamped;
            const fb = sanitizePlainText(rawFeedback[q.id], { maxLength: 600, multiline: true });
            if (fb) cleanOpenFeedback[q.id] = fb;
          } else {
            const chosen = existingAttempt.answers?.[q.id];
            if (typeof chosen === 'number' && chosen === q.correctIndex) {
              totalScore += qPoints;
            }
          }
        }

        const safeMaxScore = maxScore > 0 ? maxScore : 1;
        const roundedScore = Math.round(totalScore * 10) / 10;
        const percentage = Math.min(100, Math.max(0, Math.round((roundedScore / safeMaxScore) * 100)));
        const grade5 = scoreToFivePointGrade(percentage);

        const updated = await dbUpdateQuizAttemptGradeAndSync({
          attemptId,
          quiz,
          openScores: cleanOpenScores,
          openFeedback: cleanOpenFeedback,
          score: roundedScore,
          maxScore: safeMaxScore,
          percentage,
          grade5,
          teacherName: req.schoolUser.fullName,
          dateTime: getNowDateTimeStr(),
        });

        res.json({ ok: true, ...updated });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Qiymətləndirmə yadda saxlanılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Olympiad & STEM League
  app.post(
    '/api/school/olympiads',
    requireAuth,
    requireRole('teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body as {
          studentId?: string;
          subject?: string;
          competition?: string;
          level?: 'Respublika' | 'Beynəlxalq' | 'Şəhər';
          medal?: OlympiadMedal;
          mentorTeacher?: string;
          date?: string;
        };
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const competitionClean = sanitizePlainText(body.competition, { maxLength: 180 });
        if (!isValidId(body.studentId) || !subjectClean || !competitionClean || !body.medal) {
          res.status(400).json({ error: 'Olimpiada nailiyyəti məlumatları tam deyil.' });
          return;
        }
        const student = await getSchoolUserById(body.studentId!);
        if (!student || student.role !== 'student') {
          res.status(404).json({ error: 'Şagird tapılmadı.' });
          return;
        }
        if (student.classId && !canTeacherAccessClass(req.schoolUser, student.classId)) {
          res.status(403).json({ error: 'Bu sinfin şagirdi üçün olimpiada qeydiyyatı icazəniz yoxdur.' });
          return;
        }
        const full = await loadFullSchoolState();
        const cls = full.classes.find((c) => c.id === student.classId);

        const entry = {
          id: `oly_${Date.now()}`,
          studentId: student.id,
          studentName: student.fullName,
          classId: student.classId || '10A_Az',
          className: cls?.name || '10A Az',
          subject: subjectClean,
          competition: competitionClean,
          medal: body.medal,
          points: MEDAL_POINTS[body.medal] || 10,
          date: isValidIsoDate(body.date) ? body.date! : getTodayStr(),
          mentorTeacher:
            sanitizePlainText(body.mentorTeacher, { maxLength: 100 }) ||
            req.schoolUser?.fullName ||
            'Fənn müəllimi',
        };
        await dbInsertOlympiadEntry(entry);
        res.json({ ok: true, entry });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Olimpiada nəticəsi əlavə edilmədi.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post('/api/school/stem-projects', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body as {
        title?: string;
        category?: StemCategory;
        classId?: string;
        summary?: string;
        teamMembers?: string;
        mentorName?: string;
        status?: StemProjectStatus;
        score?: number;
      };
      const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
      const summaryClean = sanitizePlainText(body.summary, { maxLength: 1000, multiline: true });
      if (!titleClean || !summaryClean || !req.schoolUser) {
        res.status(400).json({ error: 'STEM layihəsi məlumatları tam deyil.' });
        return;
      }
      const full = await loadFullSchoolState();
      const targetClassId =
        req.schoolUser.role === 'student'
          ? req.schoolUser.classId || full.classes[0]?.id || '10A_Az'
          : isValidId(body.classId)
          ? body.classId!
          : req.schoolUser.classId || full.classes[0]?.id || '10A_Az';
      const cls = full.classes.find((c) => c.id === targetClassId);
      const teamMembersClean = sanitizePlainText(body.teamMembers, { maxLength: 300 });
      const teamMembersText = teamMembersClean || req.schoolUser.fullName;

      const project = {
        id: `stem_${Date.now()}`,
        title: titleClean,
        category: body.category || 'Robototexnika',
        classId: targetClassId,
        className: cls?.name || '10A Az',
        teamMembers: teamMembersText,
        mentorName: sanitizePlainText(body.mentorName, { maxLength: 100 }) || 'Həsənov Tural',
        summary: summaryClean,
        status:
          req.schoolUser.role === 'student'
            ? ('Hazırlanır' as StemProjectStatus)
            : body.status || 'Hazırlanır',
        score:
          req.schoolUser.role === 'student'
            ? 85
            : Math.min(100, Math.max(20, Number(body.score) || 88)),
        createdAt: getTodayStr(),
      };
      await dbInsertStemProject(project);
      res.json({ ok: true, project });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'STEM layihəsi yaradılmadı.';
      res.status(500).json({ error: message });
    }
  });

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

  app.post('/api/mind-ai/chat', requireAuth, aiRateLimiter, async (req: AuthRequest, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const body = (req.body || {}) as {
        messages?: { role: 'user' | 'model'; text: string }[];
        lang?: 'az' | 'ru' | 'en';
      };

      const lang = body.lang === 'ru' || body.lang === 'en' ? body.lang : 'az';

      // Enforce KSQ/BSQ lock exclusively from server-tracked active assessment session
      const serverLock = dbGetActiveAssessmentLock(req.schoolUser.id);
      if (serverLock.active) {
        const lockMsg =
          lang === 'ru'
            ? 'Во время экзамена KSQ/BSQ ассистент Mind AI временно отключён.'
            : lang === 'en'
            ? 'Mind AI is locked during an active KSQ/BSQ assessment.'
            : 'KSQ / BSQ imtahanı zamanı Mind AI akademik dürüstlük qaydalarına uyğun olaraq müvəqqəti deaktiv edilib.';
        res.status(403).json({
          error: lockMsg,
          code: 'ASSESSMENT_LOCKED',
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: getMindAiRemainingForUser(req.schoolUser.id),
        });
        return;
      }

      const sensitiveTerms = await getSensitiveTermsForUser(req.schoolUser);
      const incomingMessages = Array.isArray(body.messages) ? body.messages : [];
      const cleanedMessages = incomingMessages
        .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
        .slice(-3)
        .map((m) => ({
          role: m.role === 'model' ? 'model' : 'user',
          text: scrubAiPrivacyData(
            sanitizePlainText(m.text, { maxLength: 3500, multiline: true }),
            sensitiveTerms
          ),
        }))
        .filter((m) => m.text.length > 0);

      if (cleanedMessages.length === 0) {
        res.status(400).json({
          error: 'Sual mətni boş ola bilməz.',
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: getMindAiRemainingForUser(req.schoolUser.id),
        });
        return;
      }

      const quota = consumeMindAiDailyQuota(req.schoolUser.id);
      if (!quota.allowed) {
        const limitMsg =
          lang === 'ru'
            ? 'Вы достигли дневного лимита в 10 запросов к Mind AI. Попробуйте снова завтра.'
            : lang === 'en'
            ? 'Daily limit of 10 Mind AI requests reached. Please try again tomorrow.'
            : 'İstifadəçi başına gündəlik 10 Mind AI sorğu limitinə çatmısınız. Sabah yenidən cəhd edin.';
        res.status(429).json({
          error: limitMsg,
          code: 'DAILY_LIMIT_EXCEEDED',
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: 0,
        });
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        const missingKeyMsg =
          lang === 'ru'
            ? 'Ключ GEMINI_API_KEY не настроен в Settings > Secrets.'
            : lang === 'en'
            ? 'GEMINI_API_KEY is not configured in Settings > Secrets.'
            : 'GEMINI_API_KEY konfiqurasiya edilməyib (Settings > Secrets bölməsindən yoxlayın).';
        res.status(503).json({
          error: missingKeyMsg,
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: quota.remaining,
        });
        return;
      }

      // Derive role and zero-PII academic context exclusively on the server (never trust client contextSummary)
      const userRole = req.schoolUser.role;
      const contextSummary = await buildAnonymizedMindAiContext(req.schoolUser);

      const languageRule =
        lang === 'ru'
          ? 'Отвечай строго на грамотном, доброжелательном русском языке.'
          : lang === 'en'
          ? 'Respond strictly in clear, encouraging academic English.'
          : 'Cavablarını yalnız səlis, aydın və rəsmi Azərbaycan dilində yaz.';

      const rolePolicyMap: Record<'student' | 'teacher' | 'admin' | 'parent', string> = {
        student: `İstifadəçi rolu: ŞAGİRD (anonim akademik rejim).
Sən şagirdə mövzunu dərk etməkdə kömək edən Sokratik müəllimsən.
QƏTİ QAYDA:
- Heç vaxt test sualının, ev tapşırığının, tənliyin və ya çalışmanın hazır son cavabını (variant hərfini A/B/C/D və ya yekun rəqəm/həlli) birbaşa DEMƏ!
- Şagird "cavabı de", "hansı variantdır?", "hazır həll et" desə belə, nəzakətlə izah et ki, Mind AI hazır cavab vermir — əvəzində qaydanı/düsturu izah et, ilk kiçik addımı göstər və növbəti addımı şagirdin tapması üçün yönləndirici sual ver.
- İstəsə, fərqli rəqəmlərlə oxşar nümunə üzərində izah ver.`,
        teacher: `İstifadəçi rolu: MÜƏLLİM (anonim pedaqoji rejim).
Sən müəllimin pedaqoji köməkçisisən: dərs planı strukturu, differensial tapşırıq ideyaları, KSQ/BSQ qiymətləndirmə rubrikaları və valideynlərə nəzakətli rəsmi məktub şablonları hazırlamağa kömək edirsən.
QAYDA: Şagirdlərin şəxsi məlumatlarını və ya aktiv KSQ/BSQ imtahan cavablarını yayma; yalnız tədris metodikası və pedaqoji tövsiyələr ver.`,
        admin: `İstifadəçi rolu: DİREKTOR / İNZİBATÇI (anonim idarəetmə rejimi).
Sən 147 THFL rəhbərliyinin idarəetmə müşavirisən: ümumi tədris planlaması, tədbirlər cədvəli və rəsmi elan/xəbər mətnlərinin hazırlanmasında dəstək olursan. Qısa və icra oluna bilən təkliflər ver.`,
        parent: `İstifadəçi rolu: VALİDEYN (anonim bələdçi rejim).
Sən valideyn bələdçisisən: KSQ/BSQ qiymətləndirmə qaydasını (40% KSQ + 60% BSQ) sadə dildə izah et, evdə öyrənmə dəstəyi üsulları təklif et, müəllimə göndəriləcək nəzakətli müraciət şablonları yazmağa kömək et.
QAYDA: Ev tapşırığı və ya test sualları üçün birbaşa hazır cavab vermə.`,
      };

      const systemInstruction = `Sən 147 nömrəli Texniki-Humanitar Fənlər Liseyinin (147 THFL) rəsmi süni intellekt köməkçisi "Mind AI"-san.
${languageRule}
${rolePolicyMap[userRole]}

Ümumi prinsiplər:
- Cavabları yığcam, strukturlaşdırılmış (qısa abzaslar və nöqtəli siyahılarla) yaz.
- Şagird və ya istifadəçi tapşırıq/imtahan sualının birbaşa cavabını istədikdə ƏSLA yekun cavabı vermə — həmişə ipucu, düstur və addım-addım düşünmə istiqaməti ver.
- Heç bir fərdi şəxs adı, qiymət və ya əlaqə məlumatı soruşma və ya paylaşma.

Anonim portal konteksti:
${contextSummary || 'Əlavə kontekst təqdim edilməyib.'}`;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents = cleanedMessages.map((m) => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: m.text }],
      }));

      let replyText = '';
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          },
        });
        replyText = (response.text || '').trim();
      } catch (aiErr) {
        const rawErr = aiErr instanceof Error ? aiErr.message : String(aiErr);
        const statusCode =
          typeof (aiErr as { status?: unknown })?.status === 'number'
            ? (aiErr as { status: number }).status
            : undefined;
        const isRateLimited =
          statusCode === 429 ||
          rawErr.includes('429') ||
          rawErr.toUpperCase().includes('RESOURCE_EXHAUSTED');

        if (isRateLimited) {
          const busyMsg =
            lang === 'ru'
              ? 'Сервис Mind AI сейчас перегружен (429). Пожалуйста, повторите попытку чуть позже.'
              : lang === 'en'
              ? 'Mind AI service is temporarily rate-limited (429). Please try again shortly.'
              : 'Mind AI xidmətində müvəqqəti sorğu sıxlığı (429) yaranıb. Zəhmət olmasa bir neçə saniyə sonra yenidən cəhd edin.';
          res.status(429).json({
            error: busyMsg,
            code: 'UPSTREAM_RATE_LIMIT',
            dailyLimit: MIND_AI_DAILY_LIMIT,
            remaining: quota.remaining,
          });
          return;
        }

        console.error('Mind AI upstream error:', rawErr);
        res.status(502).json({
          error:
            lang === 'ru'
              ? 'Не удалось получить ответ от Mind AI. Портал работает в штатном режиме.'
              : lang === 'en'
              ? 'Unable to reach Mind AI right now. Other portal features remain unaffected.'
              : 'Mind AI xidmətindən müvəqqəti cavab alına bilmədi. Portalın digər bölmələri normal işləyir.',
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: quota.remaining,
        });
        return;
      }

      if (!replyText) {
        res.status(502).json({
          error: 'Mind AI cavab formalaşdıra bilmədi. Zəhmət olmasa sualı bir qədər fərqli yazın.',
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: quota.remaining,
        });
        return;
      }

      res.json({
        reply: replyText,
        dailyLimit: MIND_AI_DAILY_LIMIT,
        remaining: quota.remaining,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Mind AI xətası baş verdi.';
      console.error('Mind AI error:', err);
      res.status(500).json({ error: msg });
    }
  });

  // Proctoring live relay state (server-authoritative)
  interface InternalProctoringSession {
    snapshot: ActiveProctoringStudentSnapshot;
    socket: WebSocket;
  }
  const VALID_VIOLATION_TYPES = new Set<ProctoringViolationType>([
    'tab_switch',
    'fullscreen_exit',
    'camera_stopped',
    'mic_stopped',
    'screen_stopped',
    'audio_spike',
  ]);
  const MAX_PROCTOR_FRAME_CHARS = 280_000;
  const proctoringSessions = new Map<string, InternalProctoringSession>();
  const proctorMonitors = new Map<WebSocket, SchoolUser>();

  const canMonitorClass = (user: SchoolUser, classId?: string) => {
    if (user.role === 'admin') return true;
    if (user.role !== 'teacher') return false;
    return canTeacherAccessClass(user, classId || '');
  };

  const PROCTOR_FRAME_THROTTLE_MS = 2000;
  const pendingProctorFrameUpdates = new Map<string, ActiveProctoringStudentSnapshot>();
  let proctorFrameFlushTimer: ReturnType<typeof setTimeout> | null = null;

  const emitToProctorMonitors = (payload: unknown, classId?: string) => {
    if (proctorMonitors.size === 0) return;
    const encoded = JSON.stringify(payload);
    for (const [monitorWs, monitorUser] of proctorMonitors.entries()) {
      if (monitorWs.readyState !== WebSocket.OPEN) continue;
      if (classId && !canMonitorClass(monitorUser, classId)) continue;
      monitorWs.send(encoded);
    }
  };

  const scheduleProctorFrameFlush = () => {
    if (proctorFrameFlushTimer || proctorMonitors.size === 0) return;
    proctorFrameFlushTimer = setTimeout(() => {
      proctorFrameFlushTimer = null;
      if (pendingProctorFrameUpdates.size === 0) return;
      const batch = Array.from(pendingProctorFrameUpdates.values());
      pendingProctorFrameUpdates.clear();
      if (proctorMonitors.size === 0) return;
      for (const session of batch) {
        emitToProctorMonitors({ type: 'proctor:student_update', session }, session.classId);
      }
    }, PROCTOR_FRAME_THROTTLE_MS);
    proctorFrameFlushTimer.unref();
  };

  const getVisibleProctoringSnapshots = (user: SchoolUser): ActiveProctoringStudentSnapshot[] => {
    const list: ActiveProctoringStudentSnapshot[] = [];
    for (const entry of proctoringSessions.values()) {
      if (canMonitorClass(user, entry.snapshot.classId)) {
        list.push(entry.snapshot);
      }
    }
    return list;
  };

  // Proctoring REST APIs
  app.get(
    '/api/school/proctoring/active',
    requireAuth,
    requireRole('admin', 'teacher'),
    async (req: AuthRequest, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }
        res.json({ ok: true, sessions: getVisibleProctoringSnapshots(req.schoolUser) });
      } catch {
        res.status(500).json({ error: 'Aktiv proktorinq sessiyaları yüklənmədi.' });
      }
    }
  );

  app.get(
    '/api/school/proctoring/recordings',
    requireAuth,
    requireRole('admin', 'teacher'),
    async (req: AuthRequest, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }
        const all = await dbListProctoringRecordings();
        const recordings =
          req.schoolUser.role === 'admin'
            ? all
            : all.filter((r) => canMonitorClass(req.schoolUser!, r.classId));
        res.json({ ok: true, recordings });
      } catch {
        res.status(500).json({ error: 'Proktorinq qeydləri yüklənmədi.' });
      }
    }
  );

  app.post(
    '/api/school/proctoring/recordings',
    requireAuth,
    requireRole('student', 'teacher', 'admin'),
    async (req: AuthRequest, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: 'Unauthorized' });
          return;
        }
        const body = (req.body || {}) as {
          quizId?: string;
          fileId?: string;
          durationSec?: number;
          startedAt?: string;
          endedAt?: string;
          tabSwitchCount?: number;
          violations?: ProctoringViolationEvent[];
          cameraEnabled?: boolean;
          micEnabled?: boolean;
          screenEnabled?: boolean;
          attemptId?: string;
        };
        if (!isValidId(body.quizId) || !isValidId(body.fileId)) {
          res.status(400).json({ error: 'Proktorinq məlumatları tam deyil.' });
          return;
        }
        const quiz = await dbGetQuizById(body.quizId!);
        if (!quiz) {
          res.status(404).json({ error: 'İmtahan tapılmadı.' });
          return;
        }
        const uploaded = await dbGetUploadedFileById(body.fileId!);
        if (!uploaded) {
          res.status(404).json({ error: 'Video qeyd faylı tapılmadı.' });
          return;
        }
        if (
          uploaded.uploadedByUserId !== req.schoolUser.id &&
          req.schoolUser.role !== 'admin'
        ) {
          res.status(403).json({ error: 'Bu qeyd faylı sizə məxsus deyil.' });
          return;
        }
        const full = await loadFullSchoolState();
        const studentClassId = req.schoolUser.classId || quiz.classId;
        const cls = full.classes.find((c) => c.id === studentClassId);
        const cleanViolations: ProctoringViolationEvent[] = Array.isArray(body.violations)
          ? body.violations
              .slice(0, 100)
              .filter((v) => v && VALID_VIOLATION_TYPES.has(v.type))
              .map((v, idx) => ({
                id: isValidId(v.id) ? v.id : `pv_${Date.now()}_${idx}`,
                type: v.type,
                timestamp: sanitizePlainText(v.timestamp || getNowDateTimeStr(), { maxLength: 40 }),
                detail: v.detail ? sanitizePlainText(v.detail, { maxLength: 160 }) : undefined,
              }))
          : [];

        const recording: ProctoringRecording = {
          id: `prec_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          quizId: quiz.id,
          quizTitle: quiz.title,
          subject: quiz.subject,
          assessmentType: quiz.assessmentType || 'KSQ',
          studentId: req.schoolUser.id,
          studentName: req.schoolUser.fullName,
          classId: studentClassId,
          className: cls?.name || studentClassId,
          fileId: uploaded.id,
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          durationSec: Math.max(0, Math.min(21600, Math.round(Number(body.durationSec) || 0))),
          startedAt: sanitizePlainText(body.startedAt || getNowDateTimeStr(), { maxLength: 40 }),
          endedAt: sanitizePlainText(body.endedAt || getNowDateTimeStr(), { maxLength: 40 }),
          tabSwitchCount: Math.max(0, Math.min(500, Math.round(Number(body.tabSwitchCount) || 0))),
          violations: cleanViolations,
          cameraEnabled: Boolean(body.cameraEnabled),
          micEnabled: Boolean(body.micEnabled),
          screenEnabled: Boolean(body.screenEnabled),
          attemptId: isValidId(body.attemptId) ? body.attemptId : undefined,
          b2Key: uploaded.b2Key || undefined,
          storageProvider: uploaded.storageProvider || 'local',
          videoExpired: false,
        };

        await dbInsertProctoringRecording(recording);
        emitToProctorMonitors({ type: 'proctor:recording_saved', recording }, recording.classId);
        res.json({ ok: true, recording });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Proktorinq qeydi saxlanılmadı.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.delete(
    '/api/school/proctoring/recordings/:id',
    requireAuth,
    requireRole('admin'),
    async (req: AuthRequest, res) => {
      try {
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: 'Qeyd identifikatoru düzgün deyil.' });
          return;
        }
        const existing = await dbGetProctoringRecordingById(req.params.id);
        if (!existing) {
          res.status(404).json({ error: 'Proktorinq qeydi tapılmadı.' });
          return;
        }
        await dbDeleteProctoringRecording(req.params.id);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || 'Direktor',
          actorRole: req.schoolUser?.role || 'admin',
          actionType: 'Proktorinq qeydi silindi',
          targetSummary: `${existing.studentName} · ${existing.quizTitle}`,
          details: `Video qeyd (${existing.fileName}) direktor tərəfindən silindi.`,
        });
        emitToProctorMonitors({ type: 'proctor:recording_deleted', recordingId: existing.id });
        res.json({ ok: true });
      } catch {
        res.status(500).json({ error: 'Proktorinq qeydi silinmədi.' });
      }
    }
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = fs.existsSync(path.join(__dirname, 'index.html'))
      ? __dirname
      : path.resolve(process.cwd(), 'dist');
    const manifestPath = path.join(distDir, 'manifest.json');
    const swPath = path.join(distDir, 'sw.js');

    app.get('/manifest.json', (_req, res) => {
      if (!fs.existsSync(manifestPath)) {
        res.status(404).json({ error: 'manifest.json not found' });
        return;
      }
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(manifestPath);
    });

    app.get('/sw.js', (_req, res) => {
      if (!fs.existsSync(swPath)) {
        res.status(404).type('application/javascript').send('// sw.js not found');
        return;
      }
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(swPath);
    });

    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        etag: true,
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        etag: true,
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    verifyClient: ({ origin, req }: { origin: string; req: http.IncomingMessage }) =>
      isOriginAllowed(
        origin,
        req.headers.host,
        allowedOrigins,
        req.headers['x-forwarded-host']
      ),
  });

  const wsUsers = new Map<WebSocket, SchoolUser>();
  const userSockets = new Map<string, Set<WebSocket>>();
  const aliveSockets = new Set<WebSocket>();

  const registerSocket = (ws: WebSocket, user: SchoolUser) => {
    wsUsers.set(ws, user);
    let set = userSockets.get(user.id);
    if (!set) {
      set = new Set<WebSocket>();
      userSockets.set(user.id, set);
    }
    set.add(ws);
  };

  const unregisterSocket = (ws: WebSocket) => {
    aliveSockets.delete(ws);
    proctorMonitors.delete(ws);
    const u = wsUsers.get(ws);
    wsUsers.delete(ws);
    if (u) {
      const set = userSockets.get(u.id);
      if (set) {
        set.delete(ws);
        if (set.size === 0) userSockets.delete(u.id);
      }
    }
    for (const [key, entry] of proctoringSessions.entries()) {
      if (entry.socket === ws) {
        const classId = entry.snapshot.classId;
        proctoringSessions.delete(key);
        pendingProctorFrameUpdates.delete(key);
        emitToProctorMonitors({ type: 'proctor:student_left', sessionKey: key }, classId);
      }
    }
  };

  const emitToUsers = (userIds: string[], payload: unknown) => {
    if (userIds.length === 0) return;
    let encoded: string | null = null;
    const seen = new Set<WebSocket>();
    for (const uid of userIds) {
      const sockets = userSockets.get(uid);
      if (!sockets) continue;
      for (const client of sockets) {
        if (!seen.has(client) && client.readyState === WebSocket.OPEN) {
          seen.add(client);
          if (encoded === null) {
            encoded = JSON.stringify(payload);
          }
          client.send(encoded);
        }
      }
    }
  };

  // Heartbeat sweep every 30s to clean up dead/idle WebSocket connections
  const wsHeartbeatTimer = setInterval(() => {
    wss.clients.forEach((client) => {
      if (!aliveSockets.has(client)) {
        unregisterSocket(client);
        try {
          client.terminate();
        } catch {
          // ignore termination error
        }
        return;
      }
      aliveSockets.delete(client);
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.ping();
        } catch {
          // ignore ping error
        }
      }
    });
  }, 30_000);
  wsHeartbeatTimer.unref();

  wss.on('close', () => {
    clearInterval(wsHeartbeatTimer);
  });

  wss.on('connection', (ws) => {
    let authedUser: SchoolUser | null = null;
    aliveSockets.add(ws);
    ws.on('pong', () => {
      aliveSockets.add(ws);
    });

    const authTimeout = setTimeout(() => {
      if (!authedUser && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'auth:error', error: 'Authentication timeout' }));
        ws.close(4001, 'Unauthorized');
      }
    }, 5000);

    ws.on('close', () => {
      clearTimeout(authTimeout);
      unregisterSocket(ws);
    });

    ws.on('message', async (raw) => {
      aliveSockets.add(ws);
      try {
        const data = JSON.parse(raw.toString()) as {
          type?: string;
          token?: string;
          message?: ChatMessage;
          senderId?: string;
          recipientId?: string;
          // Proctoring payload fields
          quizId?: string;
          sessionKey?: string;
          studentId?: string;
          warningText?: string;
          cameraOn?: boolean;
          micOn?: boolean;
          screenOn?: boolean;
          recordingActive?: boolean;
          audioLevel?: number;
          questionIndex?: number;
          totalQuestions?: number;
          tabSwitchCount?: number;
          cameraFrame?: string;
          screenFrame?: string;
          violation?: {
            type?: ProctoringViolationType;
            detail?: string;
          };
        };

        if (!authedUser) {
          if (data.type !== 'auth' || typeof data.token !== 'string') {
            ws.send(JSON.stringify({ type: 'auth:error', error: 'Authentication required' }));
            ws.close(4001, 'Unauthorized');
            return;
          }
          const verifiedUser = await resolveSchoolUserFromToken(data.token);
          if (!verifiedUser) {
            ws.send(JSON.stringify({ type: 'auth:error', error: 'Invalid token' }));
            ws.close(4001, 'Unauthorized');
            return;
          }
          clearTimeout(authTimeout);
          authedUser = verifiedUser;
          registerSocket(ws, authedUser);

          const messages = await dbGetChatMessagesForUser(authedUser.id);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'chat:init', messages }));
          }
          return;
        }

        if (data.type === 'chat:send' && data.message) {
          const incoming = data.message;
          const cleanText = sanitizePlainText(incoming.text, {
            maxLength: 2000,
            multiline: true,
          });
          if (!isValidId(incoming.recipientId) || !cleanText) {
            return;
          }
          const recipient = await getSchoolUserById(incoming.recipientId);
          if (!recipient) return;

          const canonicalMsg: ChatMessage = {
            id: isValidId(incoming.id) ? incoming.id : `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderId: authedUser.id,
            senderName: authedUser.fullName,
            senderRole: authedUser.role,
            recipientId: recipient.id,
            recipientName: recipient.fullName,
            studentName: incoming.studentName
              ? sanitizePlainText(incoming.studentName, { maxLength: 100 })
              : undefined,
            text: cleanText,
            createdAt: getNowDateTimeStr(),
            readByRecipient: false,
          };

          await dbInsertChatMessage(canonicalMsg);
          emitToUsers([authedUser.id, recipient.id], {
            type: 'chat:message',
            message: canonicalMsg,
          });
        } else if (data.type === 'chat:markRead' && isValidId(data.senderId)) {
          await dbMarkChatConversationRead(data.senderId!, authedUser.id);
          emitToUsers([data.senderId!, authedUser.id], {
            type: 'chat:read',
            senderId: data.senderId,
            recipientId: authedUser.id,
          });
        } else if (data.type === 'proctor:subscribe') {
          if (authedUser.role !== 'admin' && authedUser.role !== 'teacher') return;
          proctorMonitors.set(ws, authedUser);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'proctor:snapshot',
                sessions: getVisibleProctoringSnapshots(authedUser),
              })
            );
          }
        } else if (data.type === 'proctor:unsubscribe') {
          proctorMonitors.delete(ws);
        } else if (data.type === 'proctor:join' && isValidId(data.quizId)) {
          const quiz = await dbGetQuizById(data.quizId!);
          if (!quiz) return;
          const full = await loadFullSchoolState();
          const studentClassId = authedUser.classId || quiz.classId;
          const cls = full.classes.find((c) => c.id === studentClassId);
          const sessionKey = `${quiz.id}:${authedUser.id}`;
          const snapshot: ActiveProctoringStudentSnapshot = {
            sessionKey,
            quizId: quiz.id,
            quizTitle: quiz.title,
            subject: quiz.subject,
            assessmentType: quiz.assessmentType || 'KSQ',
            studentId: authedUser.id,
            studentName: authedUser.fullName,
            classId: studentClassId,
            className: cls?.name || studentClassId,
            startedAt: getNowDateTimeStr(),
            lastSeenAt: Date.now(),
            connected: true,
            cameraOn: Boolean(data.cameraOn),
            micOn: Boolean(data.micOn),
            screenOn: Boolean(data.screenOn),
            recordingActive: Boolean(data.recordingActive),
            audioLevel: 0,
            questionIndex: Math.max(0, Math.round(Number(data.questionIndex) || 0)),
            totalQuestions: Math.max(1, quiz.questions.length),
            tabSwitchCount: Math.max(0, Math.round(Number(data.tabSwitchCount) || 0)),
            violations: [],
          };
          proctoringSessions.set(sessionKey, { snapshot, socket: ws });
          emitToProctorMonitors({ type: 'proctor:student_update', session: snapshot }, studentClassId);
        } else if (data.type === 'proctor:frame' && isValidId(data.quizId)) {
          const sessionKey = `${data.quizId}:${authedUser.id}`;
          const entry = proctoringSessions.get(sessionKey);
          if (!entry || entry.socket !== ws) return;
          const s = entry.snapshot;
          s.lastSeenAt = Date.now();
          s.connected = true;
          if (typeof data.cameraOn === 'boolean') s.cameraOn = data.cameraOn;
          if (typeof data.micOn === 'boolean') s.micOn = data.micOn;
          if (typeof data.screenOn === 'boolean') s.screenOn = data.screenOn;
          if (typeof data.recordingActive === 'boolean') s.recordingActive = data.recordingActive;
          if (typeof data.audioLevel === 'number' && Number.isFinite(data.audioLevel)) {
            s.audioLevel = Math.max(0, Math.min(100, Math.round(data.audioLevel)));
          }
          if (typeof data.questionIndex === 'number' && Number.isFinite(data.questionIndex)) {
            s.questionIndex = Math.max(0, Math.round(data.questionIndex));
          }
          if (typeof data.totalQuestions === 'number' && Number.isFinite(data.totalQuestions)) {
            s.totalQuestions = Math.max(1, Math.round(data.totalQuestions));
          }
          if (typeof data.tabSwitchCount === 'number' && Number.isFinite(data.tabSwitchCount)) {
            s.tabSwitchCount = Math.max(s.tabSwitchCount, Math.round(data.tabSwitchCount));
          }
          if (
            typeof data.cameraFrame === 'string' &&
            data.cameraFrame.startsWith('data:image/jpeg;base64,') &&
            data.cameraFrame.length <= MAX_PROCTOR_FRAME_CHARS
          ) {
            s.cameraFrame = data.cameraFrame;
          }
          if (
            typeof data.screenFrame === 'string' &&
            data.screenFrame.startsWith('data:image/jpeg;base64,') &&
            data.screenFrame.length <= MAX_PROCTOR_FRAME_CHARS
          ) {
            s.screenFrame = data.screenFrame;
          }
          if (proctorMonitors.size > 0) {
            pendingProctorFrameUpdates.set(sessionKey, s);
            scheduleProctorFrameFlush();
          }
        } else if (data.type === 'proctor:violation' && isValidId(data.quizId) && data.violation?.type) {
          if (!VALID_VIOLATION_TYPES.has(data.violation.type)) return;
          const sessionKey = `${data.quizId}:${authedUser.id}`;
          const entry = proctoringSessions.get(sessionKey);
          if (!entry || entry.socket !== ws) return;
          const event: ProctoringViolationEvent = {
            id: `pv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: data.violation.type,
            timestamp: getNowDateTimeStr(),
            detail: data.violation.detail
              ? sanitizePlainText(data.violation.detail, { maxLength: 160 })
              : undefined,
          };
          entry.snapshot.violations.unshift(event);
          if (entry.snapshot.violations.length > 50) {
            entry.snapshot.violations = entry.snapshot.violations.slice(0, 50);
          }
          if (event.type === 'tab_switch') {
            entry.snapshot.tabSwitchCount += 1;
          }
          entry.snapshot.lastSeenAt = Date.now();
          emitToProctorMonitors(
            { type: 'proctor:violation', sessionKey, event, session: entry.snapshot },
            entry.snapshot.classId
          );
        } else if (data.type === 'proctor:leave' && isValidId(data.quizId)) {
          const sessionKey = `${data.quizId}:${authedUser.id}`;
          const entry = proctoringSessions.get(sessionKey);
          if (entry && entry.socket === ws) {
            proctoringSessions.delete(sessionKey);
            pendingProctorFrameUpdates.delete(sessionKey);
            emitToProctorMonitors({ type: 'proctor:student_left', sessionKey }, entry.snapshot.classId);
          }
        } else if (data.type === 'proctor:warn_student') {
          if (authedUser.role !== 'admin' && authedUser.role !== 'teacher') return;
          const cleanWarning = sanitizePlainText(data.warningText, { maxLength: 300 });
          if (!cleanWarning) return;
          let targetEntry: InternalProctoringSession | undefined;
          if (typeof data.sessionKey === 'string') {
            targetEntry = proctoringSessions.get(data.sessionKey);
          } else if (isValidId(data.quizId) && isValidId(data.studentId)) {
            targetEntry = proctoringSessions.get(`${data.quizId}:${data.studentId}`);
          }
          if (!targetEntry) return;
          if (!canMonitorClass(authedUser, targetEntry.snapshot.classId)) return;
          if (targetEntry.socket.readyState === WebSocket.OPEN) {
            targetEntry.socket.send(
              JSON.stringify({
                type: 'proctor:warning',
                quizId: targetEntry.snapshot.quizId,
                fromName: authedUser.fullName,
                fromRole: authedUser.role,
                text: cleanWarning,
                timestamp: getNowDateTimeStr(),
              })
            );
          }
        }
      } catch {
        // Ignore malformed frames
      }
    });
  });

  return { app, server };
}

async function startServer() {
  const { server } = await createConfiguredApp();
  startProctoringCleanupScheduler(async (deletedKeys, deletedAtIso) => {
    const count = await dbMarkProctoringVideosExpired(deletedKeys, deletedAtIso);
    console.info(`[B2 CLEANUP] PocketBase qeydlərində ${count} imtahan videosu müddəti bitmiş kimi işarələndi.`);
  });
  server.listen(PORT, '0.0.0.0', () => {
    console.info(`147 THFL Server running on http://0.0.0.0:${PORT}`);
    const defaultHints: string[] = [];
    if (!process.env['SEED_ADMIN_PASSWORD']?.trim()) {
      defaultHints.push(`  - Direktor: ${DEFAULT_ADMIN_EMAIL} / ${DEFAULT_ADMIN_PASSWORD}`);
    }
    if (!process.env['SEED_TEACHER_PASSWORD']?.trim()) {
      defaultHints.push(`  - Müəllim: teacher@147thfl.edu.az / ${DEFAULT_TEACHER_PASSWORD}`);
    }
    if (!process.env['SEED_STUDENT_PASSWORD']?.trim()) {
      defaultHints.push(`  - Şagird: student@147thfl.edu.az / ${DEFAULT_STUDENT_PASSWORD}`);
    }
    if (!process.env['SEED_PARENT_PASSWORD']?.trim()) {
      defaultHints.push(`  - Valideyn: parent@147thfl.edu.az / ${DEFAULT_PARENT_PASSWORD}`);
    }
    if (defaultHints.length > 0) {
      console.info(
        `[SEED INFO] Mühit dəyişəni təyin olunmamış defolt test hesabları (deploydan əvvəl SEED_*_PASSWORD təyin edin):\n${defaultHints.join('\n')}`
      );
    }
  });
}

const isMainEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainEntry) {
  startServer();
}
