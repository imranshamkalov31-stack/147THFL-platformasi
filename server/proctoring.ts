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
import { getPocketBaseUrl } from '../src/db/pocketbase.ts';
import {
  getB2ObjectStream,
  getB2PresignedDownloadUrl,
  startProctoringCleanupScheduler,
} from '../src/services/b2Storage.ts';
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
} from '../src/db/schoolStore.ts';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_PARENT_PASSWORD,
  DEFAULT_STUDENT_PASSWORD,
  DEFAULT_TEACHER_PASSWORD,
} from '../src/db/seedCredentials.ts';
import {
  AuthRequest,
  requireAuth,
  requireRole,
  resolveSchoolUserFromToken,
  signPortalSessionToken,
} from '../src/middleware/auth.ts';
import { scoreToFivePointGrade } from '../src/utils/grading.ts';
import { parseQuizDocumentBuffer } from '../src/utils/docxQuizParser.ts';
import {
  isValidEmail,
  isValidId,
  isValidIsoDate,
  sanitizePlainText,
  sanitizeSafeExternalUrl,
  sanitizeSafeImageUrl,
} from '../src/utils/sanitize.ts';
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
} from '../src/types/school.ts';
import {
  canTeacherAccessClass,
  getNowDateTimeStr,
  type InternalProctoringSession,
  type ProctoringHub,
} from './helpers.ts';

export function createProctoringHub(): ProctoringHub {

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

  return {
    proctoringSessions,
    proctorMonitors,
    canMonitorClass,
    emitToProctorMonitors,
    scheduleProctorFrameFlush,
    getVisibleProctoringSnapshots,
    pendingProctorFrameUpdates,
    VALID_VIOLATION_TYPES,
    MAX_PROCTOR_FRAME_CHARS,
  };
}

export function registerProctoringRoutes(app: express.Express, hub: ProctoringHub): void {
  const { canMonitorClass, emitToProctorMonitors, getVisibleProctoringSnapshots, VALID_VIOLATION_TYPES } = hub;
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
}
