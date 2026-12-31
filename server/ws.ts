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
  getNowDateTimeStr,
  isOriginAllowed,
  type InternalProctoringSession,
  type ProctoringHub,
} from './helpers.ts';

export function attachWebSocketServer(
  server: http.Server,
  allowedOrigins: Set<string>,
  hub: ProctoringHub
): WebSocketServer {
  const {
    proctoringSessions,
    proctorMonitors,
    canMonitorClass,
    emitToProctorMonitors,
    scheduleProctorFrameFlush,
    getVisibleProctoringSnapshots,
    pendingProctorFrameUpdates,
    VALID_VIOLATION_TYPES,
    MAX_PROCTOR_FRAME_CHARS,
  } = hub;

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

  return wss;
}
