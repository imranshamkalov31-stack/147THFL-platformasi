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
  getMindAiRemainingForUser,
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


export function registerMindAiRoutes(app: express.Express, limiters: ServerRateLimiters): void {
  const { aiRateLimiter } = limiters;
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
}
