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


export function registerQuizRoutes(app: express.Express, limiters: ServerRateLimiters): void {
  const { pinRateLimiter } = limiters;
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
}
