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


export function registerAdminRoutes(app: express.Express): void {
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
}
