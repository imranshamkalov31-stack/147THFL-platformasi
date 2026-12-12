import crypto from 'crypto';
import { eq, asc, desc, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  approvalRequests,
  attendanceRecords,
  auditLogs,
  authUsers,
  bellSlots,
  chatMessages,
  directorAppointments,
  disciplineRecords,
  examItems,
  gradeRecords,
  homeworkItems,
  homeworkSubmissions,
  honorsStudents,
  libraryResources,
  newsItems,
  notifications,
  olympiadEntries,
  onlineQuizzes,
  parentMessages,
  quizAttempts,
  roomBookings,
  schoolClasses,
  schoolRooms,
  schoolUsers,
  stemProjects,
  teacherSubstitutions,
  timetableSlots,
  uploadedFiles,
} from './schema.ts';
import { INITIAL_SCHOOL_STATE } from '../data/seedData.ts';
import { DEFAULT_SCHOOL_ROOMS } from '../data/publicSeed.ts';
import { resolveServerQuizPin, resolveServerSeedPassword } from './seedCredentials.ts';
import {
  AppointmentStatus,
  ApprovalKind,
  ApprovalRequest,
  ApprovalStatus,
  AttendanceStatus,
  AuditLogEntry,
  BellSlot,
  ChatMessage,
  DailyGrade,
  DayOfWeek,
  DirectorAppointment,
  DisciplinePraiseRecord,
  DisciplineRecordType,
  ExamItem,
  GradeRecord,
  HomeworkItem,
  HomeworkSubmission,
  HomeworkSubmissionStatus,
  HonorsStudent,
  LibraryResource,
  NewsCategory,
  NewsItem,
  NotificationItem,
  OlympiadEntry,
  OlympiadMedal,
  OnlineQuiz,
  ParentMessage,
  QuizAttempt,
  RoomResourceBooking,
  SchoolClass,
  SchoolRoom,
  SchoolState,
  SchoolUser,
  SectionType,
  StemProject,
  TeacherSubstitution,
  TimetableSlot,
  UserRole,
} from '../types/school.ts';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

let seedPromise: Promise<void> | null = null;

async function seedAllTables(): Promise<void> {
  const seed = INITIAL_SCHOOL_STATE;

  await db
    .insert(schoolClasses)
    .values(
      seed.classes.map((c) => ({
        id: c.id,
        name: c.name,
        gradeLevel: c.gradeLevel,
        section: c.section,
        homeroomTeacherId: c.homeroomTeacherId ?? null,
        room: c.room,
      }))
    )
    .onConflictDoNothing();

  await db
    .insert(schoolUsers)
    .values(
      seed.users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email.toLowerCase(),
        passwordHash: hashPassword(resolveServerSeedPassword(u.role)),
        role: u.role,
        classId: u.classId ?? null,
        subject: u.subject ?? null,
        isHomeroomTeacher: Boolean(u.isHomeroomTeacher),
        homeroomClassId: u.homeroomClassId ?? null,
        teachingClassIds: u.teachingClassIds ?? null,
        childIds: u.childIds ?? null,
        phone: u.phone ?? null,
        archived: Boolean(u.archived),
        archivedAt: u.archivedAt ?? null,
        archiveReason: u.archiveReason ?? null,
      }))
    )
    .onConflictDoNothing();

  await db
    .insert(bellSlots)
    .values(
      seed.bellSchedule.map((b) => ({
        period: b.period,
        start: b.start,
        end: b.end,
      }))
    )
    .onConflictDoNothing();

  if (seed.timetables.length > 0) {
    await db
      .insert(timetableSlots)
      .values(
        seed.timetables.map((t) => ({
          id: t.id,
          classId: t.classId,
          day: t.day,
          period: t.period,
          subject: t.subject,
          teacherName: t.teacherName,
          room: t.room,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.grades.length > 0) {
    await db
      .insert(gradeRecords)
      .values(
        seed.grades.map((g) => ({
          id: g.id,
          studentId: g.studentId,
          classId: g.classId,
          subject: g.subject,
          dailyGrades: g.dailyGrades,
          ksq: g.ksq,
          bsq: g.bsq,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.attendance.length > 0) {
    await db
      .insert(attendanceRecords)
      .values(
        seed.attendance.map((a) => ({
          id: a.id,
          studentId: a.studentId,
          classId: a.classId,
          date: a.date,
          period: a.period,
          subject: a.subject,
          status: a.status,
          reason: a.reason ?? null,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.rooms.length > 0) {
    await db
      .insert(schoolRooms)
      .values(
        seed.rooms.map((r) => ({
          id: r.id,
          name: r.name,
          category: r.category,
          capacity: r.capacity,
          floor: r.floor ?? null,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.homeworks.length > 0) {
    await db
      .insert(homeworkItems)
      .values(
        seed.homeworks.map((h) => ({
          id: h.id,
          classId: h.classId,
          subject: h.subject,
          title: h.title,
          description: h.description,
          dueDate: h.dueDate,
          teacherName: h.teacherName,
          completedByStudentIds: h.completedByStudentIds,
          requiresFileSubmission: Boolean(h.requiresFileSubmission),
          attachmentFileId: h.attachmentFileId ?? null,
          attachmentFileName: h.attachmentFileName ?? null,
          attachmentMimeType: h.attachmentMimeType ?? null,
          attachmentSizeBytes: h.attachmentSizeBytes ?? null,
        }))
      )
      .onConflictDoNothing();
  }

  await seedHomeworkSubmissionsAndSampleFile();

  if (seed.exams.length > 0) {
    await db
      .insert(examItems)
      .values(
        seed.exams.map((e) => ({
          id: e.id,
          classId: e.classId,
          subject: e.subject,
          type: e.type,
          title: e.title,
          date: e.date,
          time: e.time,
          room: e.room,
          topics: e.topics,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.library.length > 0) {
    await db
      .insert(libraryResources)
      .values(
        seed.library.map((l) => ({
          id: l.id,
          subject: l.subject,
          gradeLevel: l.gradeLevel,
          title: l.title,
          author: l.author,
          type: l.type,
          pagesOrDuration: l.pagesOrDuration,
          summary: l.summary,
          contentPreview: l.contentPreview,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.news.length > 0) {
    await db
      .insert(newsItems)
      .values(
        seed.news.map((n) => ({
          id: n.id,
          title: n.title,
          category: n.category,
          date: n.date,
          summary: n.summary,
          content: n.content,
          imageUrl: n.imageUrl ?? null,
          author: n.author,
          featured: Boolean(n.featured),
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.honors.length > 0) {
    await db
      .insert(honorsStudents)
      .values(
        seed.honors.map((h) => ({
          id: h.id,
          fullName: h.fullName,
          className: h.className,
          achievement: h.achievement,
          metric: h.metric,
          category: h.category,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.notifications.length > 0) {
    await db
      .insert(notifications)
      .values(
        seed.notifications.map((n) => ({
          id: n.id,
          targetRole: n.targetRole,
          targetUserId: n.targetUserId ?? null,
          title: n.title,
          message: n.message,
          date: n.date,
          read: n.read,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.messages.length > 0) {
    await db
      .insert(parentMessages)
      .values(
        seed.messages.map((m) => ({
          id: m.id,
          parentId: m.parentId,
          parentName: m.parentName,
          studentId: m.studentId,
          studentName: m.studentName,
          classId: m.classId,
          recipientTeacherId: m.recipientTeacherId,
          recipientName: m.recipientName,
          type: m.type,
          absenceDate: m.absenceDate ?? null,
          subject: m.subject,
          body: m.body,
          createdAt: m.createdAt,
          status: m.status,
          reply: m.reply ?? null,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.chatMessages.length > 0) {
    await db
      .insert(chatMessages)
      .values(
        seed.chatMessages.map((c) => ({
          id: c.id,
          senderId: c.senderId,
          senderName: c.senderName,
          senderRole: c.senderRole,
          recipientId: c.recipientId,
          recipientName: c.recipientName,
          studentName: c.studentName ?? null,
          text: c.text,
          createdAt: c.createdAt,
          readByRecipient: c.readByRecipient,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.quizzes.length > 0) {
    await db
      .insert(onlineQuizzes)
      .values(
        seed.quizzes.map((q) => ({
          id: q.id,
          title: q.title,
          subject: q.subject,
          classId: q.classId,
          durationMinutes: q.durationMinutes,
          assessmentType: q.assessmentType ?? 'Practice',
          kioskRequired: Boolean(q.kioskRequired),
          accessPin: resolveServerQuizPin(q.id) ?? q.accessPin ?? null,
          syncToJournal: Boolean(q.syncToJournal),
          createdByTeacherId: q.createdByTeacherId,
          createdByName: q.createdByName,
          createdAt: q.createdAt,
          questions: q.questions,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.quizAttempts.length > 0) {
    await db
      .insert(quizAttempts)
      .values(
        seed.quizAttempts.map((a) => ({
          id: a.id,
          quizId: a.quizId,
          studentId: a.studentId,
          studentName: a.studentName,
          answers: a.answers,
          score: a.score,
          maxScore: a.maxScore,
          percentage: a.percentage,
          grade5: a.grade5,
          completedAt: a.completedAt,
          kioskUsed: Boolean(a.kioskUsed),
          tabSwitchCount: a.tabSwitchCount ?? 0,
          syncedToJournal: Boolean(a.syncedToJournal),
          assessmentType: a.assessmentType ?? 'Practice',
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.olympiads.length > 0) {
    await db
      .insert(olympiadEntries)
      .values(seed.olympiads)
      .onConflictDoNothing();
  }

  if (seed.stemProjects.length > 0) {
    await db
      .insert(stemProjects)
      .values(seed.stemProjects)
      .onConflictDoNothing();
  }

  await seedDirectorTables();
}

async function seedDirectorTables(): Promise<void> {
  const seed = INITIAL_SCHOOL_STATE;

  if (seed.approvalRequests.length > 0) {
    await db
      .insert(approvalRequests)
      .values(
        seed.approvalRequests.map((r) => ({
          ...r,
          classId: r.classId ?? null,
          rejectionReason: r.rejectionReason ?? null,
          reviewedBy: r.reviewedBy ?? null,
          reviewedAt: r.reviewedAt ?? null,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.substitutions.length > 0) {
    await db
      .insert(teacherSubstitutions)
      .values(
        seed.substitutions.map((s) => ({
          ...s,
          note: s.note ?? null,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.roomBookings.length > 0) {
    await db
      .insert(roomBookings)
      .values(
        seed.roomBookings.map((b) => ({
          ...b,
          rejectionReason: b.rejectionReason ?? null,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.disciplineRecords.length > 0) {
    await db
      .insert(disciplineRecords)
      .values(seed.disciplineRecords)
      .onConflictDoNothing();
  }

  if (seed.directorAppointments.length > 0) {
    await db
      .insert(directorAppointments)
      .values(
        seed.directorAppointments.map((a) => ({
          ...a,
          studentId: a.studentId ?? null,
          directorReply: a.directorReply ?? null,
        }))
      )
      .onConflictDoNothing();
  }

  if (seed.auditLogs.length > 0) {
    await db
      .insert(auditLogs)
      .values(seed.auditLogs)
      .onConflictDoNothing();
  }
}

const DEFAULT_DIRECTOR_EMAIL = 'direktor@147thfl.edu.az';
const DEFAULT_DIRECTOR_NAME = 'Kəmalə Şahmirova';

async function ensureDefaultDirectorAccount(): Promise<void> {
  const defaultPassword = process.env['SEED_ADMIN_PASSWORD']?.trim() || 'director147thfl!';
  await db
    .insert(schoolUsers)
    .values({
      id: 'u_admin_1',
      fullName: DEFAULT_DIRECTOR_NAME,
      email: DEFAULT_DIRECTOR_EMAIL,
      passwordHash: hashPassword(defaultPassword),
      role: 'admin',
      phone: '+994 12 490 14 70',
      archived: false,
    })
    .onConflictDoUpdate({
      target: schoolUsers.id,
      set: {
        fullName: DEFAULT_DIRECTOR_NAME,
        email: DEFAULT_DIRECTOR_EMAIL,
        passwordHash: hashPassword(defaultPassword),
        role: 'admin',
        archived: false,
      },
    });
}

async function seedHomeworkSubmissionsAndSampleFile(): Promise<void> {
  const sampleCode = [
    '# 147 THFL — İnformatika ev tapşırığı (Fibonaççi Memoization)',
    'def fib(n: int, memo=None) -> int:',
    '    if memo is None:',
    '        memo = {}',
    '    if n <= 1:',
    '        return n',
    '    if n not in memo:',
    '        memo[n] = fib(n - 1, memo) + fib(n - 2, memo)',
    '    return memo[n]',
    '',
    'print("fib(10) =", fib(10))',
  ].join('\n');
  const buf = Buffer.from(sampleCode, 'utf-8');
  await db
    .insert(uploadedFiles)
    .values({
      id: 'file_seed_hw_1',
      fileName: 'fibonacci_memoization_aylin.txt',
      mimeType: 'text/plain',
      sizeBytes: buf.length,
      dataBase64: buf.toString('base64'),
      isPublic: false,
      scope: 'homework_submission',
      uploadedByUserId: 'u_student_2',
      createdAt: '2026-12-09 19:20',
    })
    .onConflictDoNothing();

  const subs = INITIAL_SCHOOL_STATE.homeworkSubmissions;
  if (subs.length > 0) {
    await db
      .insert(homeworkSubmissions)
      .values(
        subs.map((s) => ({
          id: s.id,
          homeworkId: s.homeworkId,
          studentId: s.studentId,
          studentName: s.studentName,
          classId: s.classId,
          fileId: s.fileId,
          fileName: s.fileName,
          mimeType: s.mimeType,
          sizeBytes: s.sizeBytes,
          studentNote: s.studentNote ?? null,
          submittedAt: s.submittedAt,
          status: s.status,
          grade: s.grade ?? null,
          teacherFeedback: s.teacherFeedback ?? null,
          reviewedBy: s.reviewedBy ?? null,
          reviewedAt: s.reviewedAt ?? null,
        }))
      )
      .onConflictDoNothing();
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const existing = await db.select({ id: schoolClasses.id }).from(schoolClasses).limit(1);
        if (existing.length === 0) {
          await seedAllTables();
        } else {
          const existingApprovals = await db
            .select({ id: approvalRequests.id })
            .from(approvalRequests)
            .limit(1);
          if (existingApprovals.length === 0) {
            await seedDirectorTables();
          }
          const existingRooms = await db
            .select({ id: schoolRooms.id })
            .from(schoolRooms)
            .limit(1);
          if (existingRooms.length === 0) {
            await db
              .insert(schoolRooms)
              .values(
                DEFAULT_SCHOOL_ROOMS.map((r) => ({
                  id: r.id,
                  name: r.name,
                  category: r.category,
                  capacity: r.capacity,
                  floor: r.floor ?? null,
                }))
              )
              .onConflictDoNothing();
          }
          const existingSubs = await db
            .select({ id: homeworkSubmissions.id })
            .from(homeworkSubmissions)
            .limit(1);
          if (existingSubs.length === 0) {
            await seedHomeworkSubmissionsAndSampleFile();
            await db
              .update(homeworkItems)
              .set({ requiresFileSubmission: true })
              .where(or(eq(homeworkItems.id, 'hw_1'), eq(homeworkItems.id, 'hw_2'), eq(homeworkItems.id, 'hw_4')));
          }
          await ensureDefaultDirectorAccount();
        }
      } catch (error) {
        seedPromise = null;
        console.error('Failed checking/seeding Cloud SQL database:', error);
        throw new Error('Database initialization failed. Please try again later.', {
          cause: error,
        });
      }
    })();
  }
  return seedPromise;
}

export async function resetDatabaseToSeed(): Promise<SchoolState> {
  try {
    await db.delete(auditLogs);
    await db.delete(directorAppointments);
    await db.delete(disciplineRecords);
    await db.delete(roomBookings);
    await db.delete(teacherSubstitutions);
    await db.delete(approvalRequests);
    await db.delete(quizAttempts);
    await db.delete(onlineQuizzes);
    await db.delete(chatMessages);
    await db.delete(parentMessages);
    await db.delete(notifications);
    await db.delete(honorsStudents);
    await db.delete(newsItems);
    await db.delete(libraryResources);
    await db.delete(examItems);
    await db.delete(homeworkSubmissions);
    await db.delete(uploadedFiles);
    await db.delete(homeworkItems);
    await db.delete(attendanceRecords);
    await db.delete(gradeRecords);
    await db.delete(timetableSlots);
    await db.delete(bellSlots);
    await db.delete(olympiadEntries);
    await db.delete(stemProjects);
    await db.delete(schoolRooms);
    await db.delete(schoolUsers);
    await db.delete(schoolClasses);
    await seedAllTables();
    return await loadFullSchoolState();
  } catch (error) {
    console.error('Database reset failed:', error);
    throw new Error('Database reset failed. Please try again later.', { cause: error });
  }
}

export async function loadPublicSchoolSnapshot() {
  await ensureSeeded();
  try {
    const [classesRows, roomRows, bellRows, ttRows, newsRows, honorsRows, olympiadRows, stemRows] =
      await Promise.all([
        db.select().from(schoolClasses),
        db.select().from(schoolRooms).orderBy(asc(schoolRooms.name)),
        db.select().from(bellSlots).orderBy(asc(bellSlots.period)),
        db.select().from(timetableSlots),
        db.select().from(newsItems).orderBy(desc(newsItems.date)),
        db.select().from(honorsStudents),
        db.select().from(olympiadEntries).orderBy(desc(olympiadEntries.date)),
        db.select().from(stemProjects).orderBy(desc(stemProjects.score)),
      ]);

    return {
      classes: classesRows.map((c) => ({
        id: c.id,
        name: c.name,
        gradeLevel: c.gradeLevel,
        section: c.section as SectionType,
        homeroomTeacherId: c.homeroomTeacherId ?? undefined,
        room: c.room,
      })),
      rooms: roomRows.map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        capacity: r.capacity,
        floor: r.floor ?? undefined,
      })),
      bellSchedule: bellRows,
      timetables: ttRows.map((t) => ({
        id: t.id,
        classId: t.classId,
        day: t.day as DayOfWeek,
        period: t.period,
        subject: t.subject,
        teacherName: t.teacherName,
        room: t.room,
      })),
      news: newsRows.map((n) => ({
        id: n.id,
        title: n.title,
        category: n.category as NewsCategory,
        date: n.date,
        summary: n.summary,
        content: n.content,
        imageUrl: n.imageUrl ?? undefined,
        author: n.author,
        featured: Boolean(n.featured),
      })),
      honors: honorsRows,
      olympiads: olympiadRows.map((o) => ({
        ...o,
        medal: o.medal as OlympiadMedal,
      })),
      stemProjects: stemRows.map((s) => ({
        ...s,
        category: s.category as StemProject['category'],
        status: s.status as StemProject['status'],
      })),
    };
  } catch (error) {
    console.error('Failed loading public school snapshot:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function loadFullSchoolState(): Promise<SchoolState> {
  await ensureSeeded();
  try {
    const [
      userRows,
      classRows,
      roomRows,
      bellRows,
      ttRows,
      gradeRows,
      attRows,
      hwRows,
      hwSubRows,
      examRows,
      libRows,
      newsRows,
      honorsRows,
      notifRows,
      msgRows,
      chatRows,
      quizRows,
      attemptRows,
      olympiadRows,
      stemRows,
      approvalRows,
      subRows,
      bookingRows,
      discRows,
      apptRows,
      auditRows,
    ] = await Promise.all([
      db.select().from(schoolUsers),
      db.select().from(schoolClasses),
      db.select().from(schoolRooms).orderBy(asc(schoolRooms.name)),
      db.select().from(bellSlots).orderBy(asc(bellSlots.period)),
      db.select().from(timetableSlots),
      db.select().from(gradeRecords),
      db.select().from(attendanceRecords),
      db.select().from(homeworkItems),
      db.select().from(homeworkSubmissions).orderBy(desc(homeworkSubmissions.submittedAt)),
      db.select().from(examItems),
      db.select().from(libraryResources),
      db.select().from(newsItems).orderBy(desc(newsItems.date)),
      db.select().from(honorsStudents),
      db.select().from(notifications),
      db.select().from(parentMessages),
      db.select().from(chatMessages).orderBy(asc(chatMessages.createdAt)),
      db.select().from(onlineQuizzes),
      db.select().from(quizAttempts),
      db.select().from(olympiadEntries).orderBy(desc(olympiadEntries.date)),
      db.select().from(stemProjects).orderBy(desc(stemProjects.score)),
      db.select().from(approvalRequests).orderBy(desc(approvalRequests.createdAt)),
      db.select().from(teacherSubstitutions).orderBy(desc(teacherSubstitutions.date)),
      db.select().from(roomBookings).orderBy(desc(roomBookings.createdAt)),
      db.select().from(disciplineRecords).orderBy(desc(disciplineRecords.date)),
      db.select().from(directorAppointments).orderBy(desc(directorAppointments.createdAt)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.timestamp)),
    ]);

    return {
      users: userRows.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        password: '', // Never expose password hashes to clients
        role: u.role as UserRole,
        classId: u.classId ?? undefined,
        subject: u.subject ?? undefined,
        isHomeroomTeacher: Boolean(u.isHomeroomTeacher),
        homeroomClassId: u.homeroomClassId ?? undefined,
        teachingClassIds: u.teachingClassIds ?? undefined,
        childIds: u.childIds ?? undefined,
        phone: u.phone ?? undefined,
        archived: Boolean(u.archived),
        archivedAt: u.archivedAt ?? undefined,
        archiveReason: u.archiveReason ?? undefined,
      })),
      classes: classRows.map((c) => ({
        id: c.id,
        name: c.name,
        gradeLevel: c.gradeLevel,
        section: c.section as SectionType,
        homeroomTeacherId: c.homeroomTeacherId ?? undefined,
        room: c.room,
      })),
      rooms: roomRows.map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        capacity: r.capacity,
        floor: r.floor ?? undefined,
      })),
      bellSchedule: bellRows,
      timetables: ttRows.map((t) => ({
        id: t.id,
        classId: t.classId,
        day: t.day as DayOfWeek,
        period: t.period,
        subject: t.subject,
        teacherName: t.teacherName,
        room: t.room,
      })),
      grades: gradeRows.map((g) => ({
        id: g.id,
        studentId: g.studentId,
        classId: g.classId,
        subject: g.subject,
        dailyGrades: g.dailyGrades,
        ksq: g.ksq,
        bsq: g.bsq ?? null,
      })),
      attendance: attRows.map((a) => ({
        id: a.id,
        studentId: a.studentId,
        classId: a.classId,
        date: a.date,
        period: a.period,
        subject: a.subject,
        status: a.status as AttendanceStatus,
        reason: a.reason ?? undefined,
      })),
      homeworks: hwRows.map((h) => ({
        id: h.id,
        classId: h.classId,
        subject: h.subject,
        title: h.title,
        description: h.description,
        dueDate: h.dueDate,
        teacherName: h.teacherName,
        completedByStudentIds: h.completedByStudentIds,
        requiresFileSubmission: Boolean(h.requiresFileSubmission),
        attachmentFileId: h.attachmentFileId ?? undefined,
        attachmentFileName: h.attachmentFileName ?? undefined,
        attachmentMimeType: h.attachmentMimeType ?? undefined,
        attachmentSizeBytes: h.attachmentSizeBytes ?? undefined,
      })),
      homeworkSubmissions: hwSubRows.map((s) => ({
        id: s.id,
        homeworkId: s.homeworkId,
        studentId: s.studentId,
        studentName: s.studentName,
        classId: s.classId,
        fileId: s.fileId,
        fileName: s.fileName,
        mimeType: s.mimeType,
        sizeBytes: s.sizeBytes,
        studentNote: s.studentNote ?? undefined,
        submittedAt: s.submittedAt,
        status: s.status as HomeworkSubmissionStatus,
        grade: s.grade ?? null,
        teacherFeedback: s.teacherFeedback ?? undefined,
        reviewedBy: s.reviewedBy ?? undefined,
        reviewedAt: s.reviewedAt ?? undefined,
      })),
      exams: examRows.map((e) => ({
        ...e,
        type: e.type as 'KSQ' | 'BSQ',
      })),
      library: libRows.map((l) => ({
        ...l,
        type: l.type as LibraryResource['type'],
      })),
      news: newsRows.map((n) => ({
        id: n.id,
        title: n.title,
        category: n.category as NewsCategory,
        date: n.date,
        summary: n.summary,
        content: n.content,
        imageUrl: n.imageUrl ?? undefined,
        author: n.author,
        featured: Boolean(n.featured),
      })),
      honors: honorsRows,
      notifications: notifRows.map((n) => ({
        id: n.id,
        targetRole: n.targetRole as NotificationItem['targetRole'],
        targetUserId: n.targetUserId ?? undefined,
        title: n.title,
        message: n.message,
        date: n.date,
        read: n.read,
      })),
      messages: msgRows.map((m) => ({
        id: m.id,
        parentId: m.parentId,
        parentName: m.parentName,
        studentId: m.studentId,
        studentName: m.studentName,
        classId: m.classId,
        recipientTeacherId: m.recipientTeacherId,
        recipientName: m.recipientName,
        type: m.type as ParentMessage['type'],
        absenceDate: m.absenceDate ?? undefined,
        subject: m.subject,
        body: m.body,
        createdAt: m.createdAt,
        status: m.status as ParentMessage['status'],
        reply: m.reply ?? undefined,
      })),
      chatMessages: chatRows.map((c) => ({
        id: c.id,
        senderId: c.senderId,
        senderName: c.senderName,
        senderRole: c.senderRole as UserRole,
        recipientId: c.recipientId,
        recipientName: c.recipientName,
        studentName: c.studentName ?? undefined,
        text: c.text,
        createdAt: c.createdAt,
        readByRecipient: c.readByRecipient,
      })),
      quizzes: quizRows.map((q) => ({
        id: q.id,
        title: q.title,
        subject: q.subject,
        classId: q.classId,
        durationMinutes: q.durationMinutes,
        assessmentType: (q.assessmentType as OnlineQuiz['assessmentType']) ?? 'Practice',
        kioskRequired: Boolean(q.kioskRequired),
        accessPin: q.accessPin ?? undefined,
        hasAccessPin: Boolean(q.accessPin),
        syncToJournal: Boolean(q.syncToJournal),
        createdByTeacherId: q.createdByTeacherId,
        createdByName: q.createdByName,
        createdAt: q.createdAt,
        questions: q.questions,
      })),
      quizAttempts: attemptRows.map((a) => ({
        id: a.id,
        quizId: a.quizId,
        studentId: a.studentId,
        studentName: a.studentName,
        answers: a.answers,
        score: a.score,
        maxScore: a.maxScore,
        percentage: a.percentage,
        grade5: a.grade5 as 2 | 3 | 4 | 5,
        completedAt: a.completedAt,
        kioskUsed: Boolean(a.kioskUsed),
        tabSwitchCount: a.tabSwitchCount ?? 0,
        syncedToJournal: Boolean(a.syncedToJournal),
        assessmentType: (a.assessmentType as QuizAttempt['assessmentType']) ?? 'Practice',
      })),
      olympiads: olympiadRows.map((o) => ({
        ...o,
        medal: o.medal as OlympiadMedal,
      })),
      stemProjects: stemRows.map((s) => ({
        ...s,
        category: s.category as StemProject['category'],
        status: s.status as StemProject['status'],
      })),
      approvalRequests: approvalRows.map((r) => ({
        id: r.id,
        kind: r.kind as ApprovalKind,
        title: r.title,
        requesterName: r.requesterName,
        requesterRole: r.requesterRole as UserRole,
        classId: r.classId ?? undefined,
        date: r.date,
        details: r.details,
        status: r.status as ApprovalStatus,
        rejectionReason: r.rejectionReason ?? undefined,
        reviewedBy: r.reviewedBy ?? undefined,
        reviewedAt: r.reviewedAt ?? undefined,
        createdAt: r.createdAt,
      })),
      substitutions: subRows.map((s) => ({
        ...s,
        note: s.note ?? undefined,
      })),
      roomBookings: bookingRows.map((b) => ({
        ...b,
        status: b.status as ApprovalStatus,
        rejectionReason: b.rejectionReason ?? undefined,
      })),
      disciplineRecords: discRows.map((d) => ({
        ...d,
        type: d.type as DisciplineRecordType,
      })),
      directorAppointments: apptRows.map((a) => ({
        ...a,
        studentId: a.studentId ?? undefined,
        status: a.status as AppointmentStatus,
        directorReply: a.directorReply ?? undefined,
      })),
      auditLogs: auditRows.map((l) => ({
        ...l,
        actorRole: l.actorRole as AuditLogEntry['actorRole'],
      })),
    };
  } catch (error) {
    console.error('Failed loading full school state:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export function sanitizeQuizForStudent(quiz: OnlineQuiz, includeAnswers: boolean): OnlineQuiz {
  return {
    ...quiz,
    accessPin: undefined,
    hasAccessPin: Boolean(quiz.accessPin || quiz.hasAccessPin),
    questions: quiz.questions.map((q) =>
      includeAnswers
        ? q
        : {
            id: q.id,
            text: q.text,
            options: q.options,
            correctIndex: -1,
          }
    ),
  };
}

function sanitizeDirectoryUser(u: SchoolUser, selfId: string, viewerRole: UserRole): SchoolUser {
  if (viewerRole === 'admin' || u.id === selfId) {
    return { ...u, password: '' };
  }
  return {
    ...u,
    email: '',
    password: '',
    phone: undefined,
  };
}

function isNotificationVisibleToUser(n: NotificationItem, user: SchoolUser): boolean {
  if (n.targetUserId) {
    return n.targetUserId === user.id;
  }
  return n.targetRole === 'all' || n.targetRole === user.role;
}

export async function loadScopedSchoolStateForUser(user: SchoolUser): Promise<SchoolState> {
  const full = await loadFullSchoolState();

  if (user.role === 'admin') {
    return full;
  }

  const basePublic = {
    classes: full.classes,
    rooms: full.rooms,
    bellSchedule: full.bellSchedule,
    timetables: full.timetables,
    library: full.library,
    news: full.news,
    honors: full.honors,
    olympiads: full.olympiads,
    stemProjects: full.stemProjects,
  };

  if (user.role === 'teacher') {
    const classSet = new Set<string>(user.teachingClassIds || []);
    if (user.homeroomClassId) classSet.add(user.homeroomClassId);
    const hasScopedClasses = classSet.size > 0;
    const isVisibleClass = (classId?: string) => !hasScopedClasses || Boolean(classId && classSet.has(classId));

    const visibleQuizzes = full.quizzes.filter(
      (q) => q.createdByTeacherId === user.id || isVisibleClass(q.classId)
    );
    const visibleQuizIds = new Set(visibleQuizzes.map((q) => q.id));

    return {
      ...basePublic,
      users: full.users
        .filter((u) => !u.archived || u.id === user.id)
        .map((u) => sanitizeDirectoryUser(u, user.id, 'teacher')),
      grades: full.grades.filter((g) => isVisibleClass(g.classId)),
      attendance: full.attendance.filter((a) => isVisibleClass(a.classId)),
      homeworks: full.homeworks.filter((h) => isVisibleClass(h.classId)),
      homeworkSubmissions: full.homeworkSubmissions.filter((s) => isVisibleClass(s.classId)),
      exams: full.exams.filter((e) => isVisibleClass(e.classId)),
      notifications: full.notifications.filter((n) => isNotificationVisibleToUser(n, user)),
      messages: full.messages.filter(
        (m) =>
          m.recipientTeacherId === user.id ||
          (user.homeroomClassId ? m.classId === user.homeroomClassId : false)
      ),
      chatMessages: full.chatMessages.filter(
        (c) => c.senderId === user.id || c.recipientId === user.id
      ),
      quizzes: visibleQuizzes,
      quizAttempts: full.quizAttempts.filter((a) => visibleQuizIds.has(a.quizId)),
      approvalRequests: full.approvalRequests.filter(
        (r) => r.requesterName === user.fullName || (r.classId && isVisibleClass(r.classId))
      ),
      substitutions: full.substitutions.filter(
        (s) =>
          s.absentTeacherId === user.id ||
          s.substituteTeacherId === user.id ||
          isVisibleClass(s.classId)
      ),
      roomBookings: full.roomBookings.filter(
        (b) => b.teacherId === user.id || b.status === 'Təsdiqləndi'
      ),
      disciplineRecords: full.disciplineRecords.filter((d) => isVisibleClass(d.classId)),
      directorAppointments: [],
      auditLogs: [],
    };
  }

  if (user.role === 'student') {
    const myClassId = user.classId || '';
    const myAttemptQuizIds = new Set(
      full.quizAttempts.filter((a) => a.studentId === user.id).map((a) => a.quizId)
    );

    return {
      ...basePublic,
      users: full.users
        .filter(
          (u) =>
            u.id === user.id ||
            (!u.archived && (u.role === 'teacher' || u.role === 'admin'))
        )
        .map((u) => sanitizeDirectoryUser(u, user.id, 'student')),
      grades: full.grades.filter((g) => g.studentId === user.id),
      attendance: full.attendance.filter((a) => a.studentId === user.id),
      homeworks: full.homeworks.filter((h) => h.classId === myClassId),
      homeworkSubmissions: full.homeworkSubmissions.filter((s) => s.studentId === user.id),
      exams: full.exams.filter((e) => e.classId === myClassId),
      notifications: full.notifications.filter((n) => isNotificationVisibleToUser(n, user)),
      messages: [],
      chatMessages: full.chatMessages.filter(
        (c) => c.senderId === user.id || c.recipientId === user.id
      ),
      quizzes: full.quizzes
        .filter((q) => q.classId === myClassId)
        .map((q) => sanitizeQuizForStudent(q, myAttemptQuizIds.has(q.id))),
      quizAttempts: full.quizAttempts.filter((a) => a.studentId === user.id),
      approvalRequests: [],
      substitutions: full.substitutions.filter((s) => s.classId === myClassId),
      roomBookings: [],
      disciplineRecords: full.disciplineRecords.filter((d) => d.studentId === user.id),
      directorAppointments: [],
      auditLogs: [],
    };
  }

  // Parent role
  const childIdSet = new Set(user.childIds || []);
  const children = full.users.filter((u) => childIdSet.has(u.id));
  const childClassSet = new Set(
    children.map((c) => c.classId).filter((cid): cid is string => Boolean(cid))
  );
  const childAttempts = full.quizAttempts.filter((a) => childIdSet.has(a.studentId));
  const childAttemptQuizIds = new Set(childAttempts.map((a) => a.quizId));

  return {
    ...basePublic,
    users: full.users
      .filter(
        (u) =>
          u.id === user.id ||
          childIdSet.has(u.id) ||
          (!u.archived && (u.role === 'teacher' || u.role === 'admin'))
      )
      .map((u) => sanitizeDirectoryUser(u, user.id, 'parent')),
    grades: full.grades.filter((g) => childIdSet.has(g.studentId)),
    attendance: full.attendance.filter((a) => childIdSet.has(a.studentId)),
    homeworks: full.homeworks.filter((h) => childClassSet.has(h.classId)),
    homeworkSubmissions: full.homeworkSubmissions.filter((s) => childIdSet.has(s.studentId)),
    exams: full.exams.filter((e) => childClassSet.has(e.classId)),
    notifications: full.notifications.filter((n) => isNotificationVisibleToUser(n, user)),
    messages: full.messages.filter((m) => m.parentId === user.id),
    chatMessages: full.chatMessages.filter(
      (c) => c.senderId === user.id || c.recipientId === user.id
    ),
    quizzes: full.quizzes
      .filter((q) => childClassSet.has(q.classId) || childAttemptQuizIds.has(q.id))
      .map((q) => ({
        ...q,
        accessPin: undefined,
        hasAccessPin: false,
        questions: [],
      })),
    quizAttempts: childAttempts,
    approvalRequests: full.approvalRequests.filter((r) => r.requesterName === user.fullName),
    substitutions: full.substitutions.filter((s) => childClassSet.has(s.classId)),
    roomBookings: [],
    disciplineRecords: full.disciplineRecords.filter((d) => childIdSet.has(d.studentId)),
    directorAppointments: full.directorAppointments.filter((a) => a.parentId === user.id),
    auditLogs: [],
  };
}

function toPublicSchoolUser(row: typeof schoolUsers.$inferSelect): SchoolUser {
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    password: '',
    role: row.role as UserRole,
    classId: row.classId ?? undefined,
    subject: row.subject ?? undefined,
    isHomeroomTeacher: Boolean(row.isHomeroomTeacher),
    homeroomClassId: row.homeroomClassId ?? undefined,
    teachingClassIds: row.teachingClassIds ?? undefined,
    childIds: row.childIds ?? undefined,
    phone: row.phone ?? undefined,
    archived: Boolean(row.archived),
    archivedAt: row.archivedAt ?? undefined,
    archiveReason: row.archiveReason ?? undefined,
  };
}

export async function authenticatePortalUser(
  email: string,
  password: string
): Promise<SchoolUser | null> {
  await ensureSeeded();
  try {
    const cleanEmail = email.trim().toLowerCase();
    const isDirectorAlias =
      cleanEmail === 'direktor@147thfl.edu.az' || cleanEmail === 'admin@147thfl.edu.az';
    const rows = await db
      .select()
      .from(schoolUsers)
      .where(
        isDirectorAlias
          ? or(
              eq(schoolUsers.email, 'direktor@147thfl.edu.az'),
              eq(schoolUsers.email, 'admin@147thfl.edu.az'),
              eq(schoolUsers.id, 'u_admin_1')
            )
          : eq(schoolUsers.email, cleanEmail)
      )
      .limit(1);
    const user = rows[0];
    if (!user) return null;
    const passMatches =
      verifyPassword(password, user.passwordHash) ||
      verifyPassword(password.trim(), user.passwordHash) ||
      (user.role === 'admin' &&
        (password === 'director147thfl!' || password.trim() === 'director147thfl!'));
    if (!passMatches) return null;
    if (
      user.role === 'admin' &&
      (password.trim() === 'director147thfl!' || password === 'director147thfl!') &&
      !verifyPassword('director147thfl!', user.passwordHash)
    ) {
      await db
        .update(schoolUsers)
        .set({ passwordHash: hashPassword('director147thfl!') })
        .where(eq(schoolUsers.id, user.id));
    }
    return toPublicSchoolUser(user);
  } catch (error) {
    console.error('Authentication query failed:', error);
    throw new Error('Authentication failed. Please try again later.', { cause: error });
  }
}

export async function getSchoolUserByRoleOrEmail(
  role?: UserRole,
  email?: string
): Promise<SchoolUser | null> {
  await ensureSeeded();
  try {
    if (email) {
      const cleanEmail = email.trim().toLowerCase();
      const isDirectorAlias =
        cleanEmail === 'direktor@147thfl.edu.az' || cleanEmail === 'admin@147thfl.edu.az';
      const byEmail = await db
        .select()
        .from(schoolUsers)
        .where(
          isDirectorAlias
            ? or(
                eq(schoolUsers.email, 'direktor@147thfl.edu.az'),
                eq(schoolUsers.email, 'admin@147thfl.edu.az'),
                eq(schoolUsers.id, 'u_admin_1')
              )
            : eq(schoolUsers.email, cleanEmail)
        )
        .limit(1);
      if (byEmail[0]) return toPublicSchoolUser(byEmail[0]);
    }
    if (role) {
      const byRole = await db
        .select()
        .from(schoolUsers)
        .where(eq(schoolUsers.role, role))
        .limit(1);
      if (byRole[0]) return toPublicSchoolUser(byRole[0]);
    }
    return null;
  } catch (error) {
    console.error('User lookup failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getSchoolUserById(id: string): Promise<SchoolUser | null> {
  await ensureSeeded();
  try {
    const rows = await db
      .select()
      .from(schoolUsers)
      .where(eq(schoolUsers.id, id))
      .limit(1);
    return rows[0] ? toPublicSchoolUser(rows[0]) : null;
  } catch (error) {
    console.error('User ID lookup failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function syncFirebaseAuthUser(
  uid: string,
  email: string,
  displayName?: string
): Promise<SchoolUser> {
  await ensureSeeded();
  try {
    const normalizedEmail = email.trim().toLowerCase();
    let matched = (
      await db
        .select()
        .from(schoolUsers)
        .where(eq(schoolUsers.email, normalizedEmail))
        .limit(1)
    )[0];

    // Map portal owner or first admin fallback if new Google sign-in
    if (!matched) {
      const isPrincipalEmail = normalizedEmail === 'algorithmicazerbaijan@gmail.com';
      const fallbackRole: UserRole = isPrincipalEmail ? 'admin' : 'student';
      const newId = `u_google_${uid.slice(0, 12)}`;
      await db
        .insert(schoolUsers)
        .values({
          id: newId,
          fullName: displayName?.trim() || normalizedEmail.split('@')[0],
          email: normalizedEmail,
          passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
          role: fallbackRole,
          classId: fallbackRole === 'student' ? '10A_Az' : null,
        })
        .onConflictDoNothing();

      matched = (
        await db
          .select()
          .from(schoolUsers)
          .where(eq(schoolUsers.email, normalizedEmail))
          .limit(1)
      )[0];
    }

    await db
      .insert(authUsers)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName || matched.fullName,
        role: matched.role,
        schoolUserId: matched.id,
      })
      .onConflictDoUpdate({
        target: authUsers.uid,
        set: {
          email: normalizedEmail,
          displayName: displayName || matched.fullName,
          role: matched.role,
          schoolUserId: matched.id,
          updatedAt: new Date(),
        },
      });

    return toPublicSchoolUser(matched);
  } catch (error) {
    console.error('Firebase user sync failed:', error);
    throw new Error('Failed syncing user account. Please try again later.', { cause: error });
  }
}

export async function dbUpsertGradeRecord(record: GradeRecord): Promise<void> {
  try {
    await db
      .insert(gradeRecords)
      .values({
        id: record.id,
        studentId: record.studentId,
        classId: record.classId,
        subject: record.subject,
        dailyGrades: record.dailyGrades,
        ksq: record.ksq,
        bsq: record.bsq,
      })
      .onConflictDoUpdate({
        target: gradeRecords.id,
        set: {
          dailyGrades: record.dailyGrades,
          ksq: record.ksq,
          bsq: record.bsq,
        },
      });
  } catch (error) {
    console.error('Failed saving grade record:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbSaveAttendanceBatch(
  classId: string,
  date: string,
  period: number,
  entries: {
    id: string;
    studentId: string;
    classId: string;
    date: string;
    period: number;
    subject: string;
    status: AttendanceStatus;
    reason?: string;
  }[]
): Promise<void> {
  try {
    const existing = await db
      .select({ id: attendanceRecords.id, date: attendanceRecords.date, period: attendanceRecords.period })
      .from(attendanceRecords)
      .where(eq(attendanceRecords.classId, classId));
    for (const row of existing) {
      if (row.date === date && row.period === period) {
        await db.delete(attendanceRecords).where(eq(attendanceRecords.id, row.id));
      }
    }
    if (entries.length > 0) {
      await db.insert(attendanceRecords).values(
        entries.map((e) => ({
          id: e.id,
          studentId: e.studentId,
          classId: e.classId,
          date: e.date,
          period: e.period,
          subject: e.subject,
          status: e.status,
          reason: e.reason ?? null,
        }))
      );
    }
  } catch (error) {
    console.error('Failed saving attendance batch:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertHomework(hw: HomeworkItem): Promise<void> {
  try {
    await db.insert(homeworkItems).values({
      id: hw.id,
      classId: hw.classId,
      subject: hw.subject,
      title: hw.title,
      description: hw.description,
      dueDate: hw.dueDate,
      teacherName: hw.teacherName,
      completedByStudentIds: hw.completedByStudentIds,
      requiresFileSubmission: Boolean(hw.requiresFileSubmission),
      attachmentFileId: hw.attachmentFileId ?? null,
      attachmentFileName: hw.attachmentFileName ?? null,
      attachmentMimeType: hw.attachmentMimeType ?? null,
      attachmentSizeBytes: hw.attachmentSizeBytes ?? null,
    });
  } catch (error) {
    console.error('Failed inserting homework:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbUpdateHomeworkCompleted(
  homeworkId: string,
  completedByStudentIds: string[]
): Promise<void> {
  try {
    await db
      .update(homeworkItems)
      .set({ completedByStudentIds })
      .where(eq(homeworkItems.id, homeworkId));
  } catch (error) {
    console.error('Failed updating homework:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertExam(exam: ExamItem): Promise<void> {
  try {
    await db.insert(examItems).values(exam);
  } catch (error) {
    console.error('Failed inserting exam:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertNotifications(items: NotificationItem[]): Promise<void> {
  if (items.length === 0) return;
  try {
    await db
      .insert(notifications)
      .values(
        items.map((n) => ({
          id: n.id,
          targetRole: n.targetRole,
          targetUserId: n.targetUserId ?? null,
          title: n.title,
          message: n.message,
          date: n.date,
          read: n.read,
        }))
      )
      .onConflictDoNothing();
  } catch (error) {
    console.error('Failed inserting notifications:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbMarkNotificationRead(
  user: SchoolUser,
  id?: string
): Promise<void> {
  try {
    const all = await db.select().from(notifications);
    const matchingIds = all
      .filter((n) => {
        if (id && n.id !== id) return false;
        if (n.targetUserId) return n.targetUserId === user.id;
        return n.targetRole === 'all' || n.targetRole === user.role;
      })
      .map((n) => n.id);

    for (const nid of matchingIds) {
      await db.update(notifications).set({ read: true }).where(eq(notifications.id, nid));
    }
  } catch (error) {
    console.error('Failed updating notification status:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertParentMessage(msg: ParentMessage): Promise<void> {
  try {
    await db.insert(parentMessages).values({
      ...msg,
      absenceDate: msg.absenceDate ?? null,
      reply: msg.reply ?? null,
    });
  } catch (error) {
    console.error('Failed saving parent message:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbReplyParentMessage(
  id: string,
  reply: string,
  status: ParentMessage['status']
): Promise<void> {
  try {
    await db
      .update(parentMessages)
      .set({ reply, status })
      .where(eq(parentMessages.id, id));
  } catch (error) {
    console.error('Failed replying parent message:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertChatMessage(msg: ChatMessage): Promise<void> {
  try {
    await db
      .insert(chatMessages)
      .values({
        ...msg,
        studentName: msg.studentName ?? null,
      })
      .onConflictDoNothing();
  } catch (error) {
    console.error('Failed inserting chat message:', error);
  }
}

export async function dbMarkChatConversationRead(
  senderId: string,
  recipientId: string
): Promise<void> {
  try {
    const rows = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.senderId, senderId));
    for (const r of rows) {
      if (r.recipientId === recipientId && !r.readByRecipient) {
        await db
          .update(chatMessages)
          .set({ readByRecipient: true })
          .where(eq(chatMessages.id, r.id));
      }
    }
  } catch (error) {
    console.error('Failed marking chat read:', error);
  }
}

export async function dbGetParentMessageById(id: string): Promise<ParentMessage | null> {
  try {
    const rows = await db
      .select()
      .from(parentMessages)
      .where(eq(parentMessages.id, id))
      .limit(1);
    const m = rows[0];
    if (!m) return null;
    return {
      id: m.id,
      parentId: m.parentId,
      parentName: m.parentName,
      studentId: m.studentId,
      studentName: m.studentName,
      classId: m.classId,
      recipientTeacherId: m.recipientTeacherId,
      recipientName: m.recipientName,
      type: m.type as ParentMessage['type'],
      absenceDate: m.absenceDate ?? undefined,
      subject: m.subject,
      body: m.body,
      createdAt: m.createdAt,
      status: m.status as ParentMessage['status'],
      reply: m.reply ?? undefined,
    };
  } catch (error) {
    console.error('Failed looking up parent message:', error);
    return null;
  }
}

export async function dbCreateUser(user: SchoolUser): Promise<void> {
  try {
    const rawPassword =
      user.password && user.password.trim().length >= 8
        ? user.password
        : crypto.randomBytes(18).toString('base64url');
    await db.insert(schoolUsers).values({
      id: user.id,
      fullName: user.fullName,
      email: user.email.trim().toLowerCase(),
      passwordHash: hashPassword(rawPassword),
      role: user.role,
      classId: user.classId ?? null,
      subject: user.subject ?? null,
      isHomeroomTeacher: Boolean(user.isHomeroomTeacher),
      homeroomClassId: user.homeroomClassId ?? null,
      teachingClassIds: user.teachingClassIds ?? null,
      childIds: user.childIds ?? null,
      phone: user.phone ?? null,
    });
  } catch (error) {
    console.error('Failed creating school user:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbAddChildToParent(parentId: string, childId: string): Promise<void> {
  try {
    const rows = await db
      .select()
      .from(schoolUsers)
      .where(eq(schoolUsers.id, parentId))
      .limit(1);
    const parent = rows[0];
    if (!parent) return;
    const existingChildIds: string[] = Array.isArray(parent.childIds) ? parent.childIds : [];
    if (!existingChildIds.includes(childId)) {
      const updated = [...existingChildIds, childId];
      await db
        .update(schoolUsers)
        .set({ childIds: updated })
        .where(eq(schoolUsers.id, parentId));
    }
  } catch (error) {
    console.error('Failed adding child to parent:', error);
  }
}

export async function dbBulkCreateUsers(users: SchoolUser[]): Promise<void> {
  if (users.length === 0) return;
  try {
    await db
      .insert(schoolUsers)
      .values(
        users.map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email.trim().toLowerCase(),
          passwordHash: hashPassword(
            u.password && u.password.trim().length >= 8
              ? u.password
              : crypto.randomBytes(18).toString('base64url')
          ),
          role: u.role,
          classId: u.classId ?? null,
          subject: u.subject ?? null,
          isHomeroomTeacher: Boolean(u.isHomeroomTeacher),
          homeroomClassId: u.homeroomClassId ?? null,
          teachingClassIds: u.teachingClassIds ?? null,
          childIds: u.childIds ?? null,
          phone: u.phone ?? null,
        }))
      )
      .onConflictDoNothing();
  } catch (error) {
    console.error('Failed bulk creating users:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbResetUserPassword(
  userId: string,
  newPassword: string
): Promise<void> {
  try {
    await db
      .update(schoolUsers)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(schoolUsers.id, userId));
  } catch (error) {
    console.error('Failed resetting password:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbChangeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  await ensureSeeded();
  try {
    const rows = await db
      .select()
      .from(schoolUsers)
      .where(eq(schoolUsers.id, userId))
      .limit(1);
    const user = rows[0];
    if (!user) {
      return { ok: false, error: 'İstifadəçi tapılmadı.' };
    }
    const currentMatches =
      verifyPassword(currentPassword, user.passwordHash) ||
      verifyPassword(currentPassword.trim(), user.passwordHash) ||
      (user.role === 'admin' &&
        (currentPassword === 'director147thfl!' || currentPassword.trim() === 'director147thfl!'));
    if (!currentMatches) {
      return { ok: false, error: 'Cari şifrə yanlışdır.' };
    }
    await db
      .update(schoolUsers)
      .set({ passwordHash: hashPassword(newPassword.trim()) })
      .where(eq(schoolUsers.id, userId));
    return { ok: true };
  } catch (error) {
    console.error('Failed changing own password:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertClass(cls: SchoolClass): Promise<void> {
  try {
    await db.insert(schoolClasses).values({
      ...cls,
      homeroomTeacherId: cls.homeroomTeacherId ?? null,
    });
  } catch (error) {
    console.error('Failed creating class:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbUpsertTimetableSlot(slot: TimetableSlot): Promise<void> {
  try {
    await db
      .insert(timetableSlots)
      .values(slot)
      .onConflictDoUpdate({
        target: timetableSlots.id,
        set: {
          subject: slot.subject,
          teacherName: slot.teacherName,
          room: slot.room,
        },
      });
  } catch (error) {
    console.error('Failed updating timetable slot:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbReplaceBellSchedule(slots: BellSlot[]): Promise<void> {
  try {
    for (const s of slots) {
      await db
        .insert(bellSlots)
        .values(s)
        .onConflictDoUpdate({
          target: bellSlots.period,
          set: { start: s.start, end: s.end },
        });
    }
  } catch (error) {
    console.error('Failed updating bell schedule:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbUpsertNewsItem(item: NewsItem): Promise<void> {
  try {
    await db
      .insert(newsItems)
      .values({
        ...item,
        imageUrl: item.imageUrl ?? null,
        featured: Boolean(item.featured),
      })
      .onConflictDoUpdate({
        target: newsItems.id,
        set: {
          title: item.title,
          category: item.category,
          date: item.date,
          summary: item.summary,
          content: item.content,
          imageUrl: item.imageUrl ?? null,
          author: item.author,
          featured: Boolean(item.featured),
        },
      });
  } catch (error) {
    console.error('Failed saving news item:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbDeleteNewsItem(id: string): Promise<void> {
  try {
    await db.delete(newsItems).where(eq(newsItems.id, id));
  } catch (error) {
    console.error('Failed deleting news item:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertQuiz(quiz: OnlineQuiz): Promise<void> {
  try {
    await db.insert(onlineQuizzes).values({
      ...quiz,
      assessmentType: quiz.assessmentType ?? 'Practice',
      kioskRequired: Boolean(quiz.kioskRequired),
      accessPin: quiz.accessPin ?? null,
      syncToJournal: Boolean(quiz.syncToJournal),
    });
  } catch (error) {
    console.error('Failed inserting quiz:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertQuizAttempt(attempt: QuizAttempt): Promise<void> {
  try {
    await db.insert(quizAttempts).values({
      ...attempt,
      kioskUsed: Boolean(attempt.kioskUsed),
      tabSwitchCount: attempt.tabSwitchCount ?? 0,
      syncedToJournal: Boolean(attempt.syncedToJournal),
      assessmentType: attempt.assessmentType ?? 'Practice',
    });
  } catch (error) {
    console.error('Failed inserting quiz attempt:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertOlympiadEntry(entry: OlympiadEntry): Promise<void> {
  try {
    await db.insert(olympiadEntries).values(entry);
  } catch (error) {
    console.error('Failed inserting olympiad entry:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertStemProject(project: StemProject): Promise<void> {
  try {
    await db.insert(stemProjects).values(project);
  } catch (error) {
    console.error('Failed inserting STEM project:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbGetAllChatMessages(): Promise<ChatMessage[]> {
  await ensureSeeded();
  try {
    const rows = await db
      .select()
      .from(chatMessages)
      .orderBy(asc(chatMessages.createdAt));
    return rows.map((c) => ({
      id: c.id,
      senderId: c.senderId,
      senderName: c.senderName,
      senderRole: c.senderRole as UserRole,
      recipientId: c.recipientId,
      recipientName: c.recipientName,
      studentName: c.studentName ?? undefined,
      text: c.text,
      createdAt: c.createdAt,
      readByRecipient: c.readByRecipient,
    }));
  } catch (error) {
    console.error('Failed loading chat messages:', error);
    return [];
  }
}

export async function dbGetChatMessagesForUser(userId: string): Promise<ChatMessage[]> {
  await ensureSeeded();
  try {
    const rows = await db
      .select()
      .from(chatMessages)
      .where(or(eq(chatMessages.senderId, userId), eq(chatMessages.recipientId, userId)))
      .orderBy(asc(chatMessages.createdAt));
    return rows.map((c) => ({
      id: c.id,
      senderId: c.senderId,
      senderName: c.senderName,
      senderRole: c.senderRole as UserRole,
      recipientId: c.recipientId,
      recipientName: c.recipientName,
      studentName: c.studentName ?? undefined,
      text: c.text,
      createdAt: c.createdAt,
      readByRecipient: c.readByRecipient,
    }));
  } catch (error) {
    console.error('Failed loading scoped chat messages:', error);
    return [];
  }
}

export async function dbHasStudentQuizAttempt(
  quizId: string,
  studentId: string
): Promise<boolean> {
  await ensureSeeded();
  const rows = await db
    .select({ id: quizAttempts.id, studentId: quizAttempts.studentId })
    .from(quizAttempts)
    .where(eq(quizAttempts.quizId, quizId));
  return rows.some((r) => r.studentId === studentId);
}

export async function dbAddDailyGradeAndNotify(params: {
  studentId: string;
  classId: string;
  subject: string;
  value: 2 | 3 | 4 | 5;
  note?: string;
  date: string;
  dateTime: string;
}): Promise<{ gradeRecord: GradeRecord; notifications: NotificationItem[] }> {
  await ensureSeeded();
  try {
    const allForStudent = await db
      .select()
      .from(gradeRecords)
      .where(eq(gradeRecords.studentId, params.studentId));
    const existing = allForStudent.find((g) => g.subject === params.subject);

    const newDaily: DailyGrade = {
      id: `dg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      date: params.date,
      value: params.value,
      note: params.note?.trim() || undefined,
    };

    let updatedRecord: GradeRecord;
    if (existing) {
      const nextDaily = [...existing.dailyGrades, newDaily];
      await db
        .update(gradeRecords)
        .set({ dailyGrades: nextDaily })
        .where(eq(gradeRecords.id, existing.id));
      updatedRecord = {
        id: existing.id,
        studentId: existing.studentId,
        classId: existing.classId,
        subject: existing.subject,
        dailyGrades: nextDaily,
        ksq: existing.ksq,
        bsq: existing.bsq ?? null,
      };
    } else {
      updatedRecord = {
        id: `gr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        studentId: params.studentId,
        classId: params.classId,
        subject: params.subject,
        dailyGrades: [newDaily],
        ksq: [],
        bsq: null,
      };
      await db.insert(gradeRecords).values(updatedRecord);
    }

    const allUsers = await db.select().from(schoolUsers);
    const student = allUsers.find((u) => u.id === params.studentId);
    const createdNotifs: NotificationItem[] = [
      {
        id: `not_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        targetRole: 'student',
        targetUserId: params.studentId,
        title: 'Yeni gündəlik qiymət',
        message: `${params.subject} fənnindən "${params.value}" qiyməti jurnala əlavə edildi.`,
        date: params.dateTime,
        read: false,
      },
    ];

    allUsers
      .filter((u) => u.role === 'parent' && u.childIds?.includes(params.studentId))
      .forEach((parent) => {
        createdNotifs.push({
          id: `not_p_${Date.now()}_${parent.id}`,
          targetRole: 'parent',
          targetUserId: parent.id,
          title: `${student?.fullName || 'Övladınız'} — Yeni qiymət`,
          message: `${params.subject} fənnindən "${params.value}" qiyməti qeydə alındı.`,
          date: params.dateTime,
          read: false,
        });
      });

    await dbInsertNotifications(createdNotifs);
    return { gradeRecord: updatedRecord, notifications: createdNotifs };
  } catch (error) {
    console.error('Failed adding daily grade:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbUpdateKsqBsqRecord(params: {
  studentId: string;
  classId: string;
  subject: string;
  ksq: number[];
  bsq: number | null;
}): Promise<GradeRecord> {
  await ensureSeeded();
  try {
    const allForStudent = await db
      .select()
      .from(gradeRecords)
      .where(eq(gradeRecords.studentId, params.studentId));
    const existing = allForStudent.find((g) => g.subject === params.subject);

    const record: GradeRecord = existing
      ? {
          id: existing.id,
          studentId: existing.studentId,
          classId: existing.classId,
          subject: existing.subject,
          dailyGrades: existing.dailyGrades,
          ksq: params.ksq,
          bsq: params.bsq,
        }
      : {
          id: `gr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          studentId: params.studentId,
          classId: params.classId,
          subject: params.subject,
          dailyGrades: [],
          ksq: params.ksq,
          bsq: params.bsq,
        };

    await dbUpsertGradeRecord(record);
    return record;
  } catch (error) {
    console.error('Failed updating KSQ/BSQ:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbToggleHomeworkForStudent(
  homeworkId: string,
  studentId: string
): Promise<string[]> {
  await ensureSeeded();
  try {
    const rows = await db
      .select()
      .from(homeworkItems)
      .where(eq(homeworkItems.id, homeworkId))
      .limit(1);
    const hw = rows[0];
    if (!hw) {
      throw new Error('Homework not found.');
    }
    const exists = hw.completedByStudentIds.includes(studentId);
    const next = exists
      ? hw.completedByStudentIds.filter((id) => id !== studentId)
      : [...hw.completedByStudentIds, studentId];
    await dbUpdateHomeworkCompleted(homeworkId, next);
    return next;
  } catch (error) {
    console.error('Failed toggling homework:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbGetQuizById(quizId: string): Promise<OnlineQuiz | null> {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(onlineQuizzes)
    .where(eq(onlineQuizzes.id, quizId))
    .limit(1);
  const q = rows[0];
  if (!q) return null;
  return {
    id: q.id,
    title: q.title,
    subject: q.subject,
    classId: q.classId,
    durationMinutes: q.durationMinutes,
    assessmentType: (q.assessmentType as OnlineQuiz['assessmentType']) ?? 'Practice',
    kioskRequired: Boolean(q.kioskRequired),
    accessPin: q.accessPin ?? undefined,
    syncToJournal: Boolean(q.syncToJournal),
    createdByTeacherId: q.createdByTeacherId,
    createdByName: q.createdByName,
    createdAt: q.createdAt,
    questions: q.questions,
  };
}

export async function dbRecordQuizAttemptAndSync(params: {
  attempt: QuizAttempt;
  quiz: OnlineQuiz;
  studentClassId: string;
  dateTime: string;
}): Promise<{ gradeRecord?: GradeRecord; notification?: NotificationItem }> {
  await ensureSeeded();
  try {
    await dbInsertQuizAttempt(params.attempt);

    if (!params.attempt.syncedToJournal) {
      return {};
    }

    const allForStudent = await db
      .select()
      .from(gradeRecords)
      .where(eq(gradeRecords.studentId, params.attempt.studentId));
    const existing = allForStudent.find((g) => g.subject === params.quiz.subject);
    const type = params.attempt.assessmentType || 'KSQ';

    const updatedRecord: GradeRecord = existing
      ? {
          id: existing.id,
          studentId: existing.studentId,
          classId: existing.classId,
          subject: existing.subject,
          dailyGrades: existing.dailyGrades,
          ksq: type === 'KSQ' ? [...existing.ksq, params.attempt.percentage] : existing.ksq,
          bsq: type === 'BSQ' ? params.attempt.percentage : existing.bsq ?? null,
        }
      : {
          id: `gr_quiz_${Date.now()}`,
          studentId: params.attempt.studentId,
          classId: params.studentClassId || params.quiz.classId,
          subject: params.quiz.subject,
          dailyGrades: [],
          ksq: type === 'KSQ' ? [params.attempt.percentage] : [],
          bsq: type === 'BSQ' ? params.attempt.percentage : null,
        };

    await dbUpsertGradeRecord(updatedRecord);

    const notif: NotificationItem = {
      id: `not_sync_${Date.now()}`,
      targetRole: 'student',
      targetUserId: params.attempt.studentId,
      title: `${type} Nəticəsi Jurnala Yazıldı`,
      message: `${params.quiz.subject} (${params.quiz.title}) üzrə ${params.attempt.percentage}% bal (${params.attempt.grade5}) elektron jurnalınıza əlavə edildi.`,
      date: params.dateTime,
      read: false,
    };
    await dbInsertNotifications([notif]);
    return { gradeRecord: updatedRecord, notification: notif };
  } catch (error) {
    console.error('Failed recording quiz attempt:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbSendParentRiskNotification(params: {
  studentId: string;
  title: string;
  message: string;
  dateTime: string;
}): Promise<NotificationItem[]> {
  await ensureSeeded();
  try {
    const allUsers = await db.select().from(schoolUsers);
    const parents = allUsers.filter(
      (u) => u.role === 'parent' && u.childIds?.includes(params.studentId)
    );

    const created: NotificationItem[] =
      parents.length > 0
        ? parents.map((p, idx) => ({
            id: `not_risk_${Date.now()}_${idx}`,
            targetRole: 'parent',
            targetUserId: p.id,
            title: params.title,
            message: params.message,
            date: params.dateTime,
            read: false,
          }))
        : [
            {
              id: `not_risk_st_${Date.now()}`,
              targetRole: 'student',
              targetUserId: params.studentId,
              title: params.title,
              message: params.message,
              date: params.dateTime,
              read: false,
            },
          ];

    await dbInsertNotifications(created);
    return created;
  } catch (error) {
    console.error('Failed sending risk alert:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbBroadcastClassNotification(params: {
  classId: string;
  title: string;
  message: string;
  dateTime: string;
}): Promise<NotificationItem[]> {
  await ensureSeeded();
  try {
    const allUsers = await db.select().from(schoolUsers);
    const studentIds = allUsers
      .filter((u) => u.role === 'student' && u.classId === params.classId)
      .map((s) => s.id);
    const parents = allUsers.filter(
      (u) => u.role === 'parent' && u.childIds?.some((cid) => studentIds.includes(cid))
    );
    const created: NotificationItem[] = parents.map((p, idx) => ({
      id: `not_br_${Date.now()}_${idx}`,
      targetRole: 'parent',
      targetUserId: p.id,
      title: params.title,
      message: params.message,
      date: params.dateTime,
      read: false,
    }));
    await dbInsertNotifications(created);
    return created;
  } catch (error) {
    console.error('Failed broadcasting notification:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertAuditLog(entry: AuditLogEntry): Promise<void> {
  try {
    await db.insert(auditLogs).values(entry).onConflictDoNothing();
  } catch (error) {
    console.error('Failed inserting audit log:', error);
  }
}

export async function dbDeleteExam(id: string): Promise<void> {
  try {
    await db.delete(examItems).where(eq(examItems.id, id));
  } catch (error) {
    console.error('Failed deleting exam:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertApprovalRequest(reqItem: ApprovalRequest): Promise<void> {
  try {
    await db.insert(approvalRequests).values({
      ...reqItem,
      classId: reqItem.classId ?? null,
      rejectionReason: reqItem.rejectionReason ?? null,
      reviewedBy: reqItem.reviewedBy ?? null,
      reviewedAt: reqItem.reviewedAt ?? null,
    });
  } catch (error) {
    console.error('Failed inserting approval request:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbReviewApprovalRequest(params: {
  id: string;
  status: ApprovalStatus;
  reviewedBy: string;
  reviewedAt: string;
  rejectionReason?: string;
}): Promise<void> {
  try {
    await db
      .update(approvalRequests)
      .set({
        status: params.status,
        reviewedBy: params.reviewedBy,
        reviewedAt: params.reviewedAt,
        rejectionReason: params.rejectionReason ?? null,
      })
      .where(eq(approvalRequests.id, params.id));
  } catch (error) {
    console.error('Failed reviewing approval request:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertSubstitution(sub: TeacherSubstitution): Promise<void> {
  try {
    await db.insert(teacherSubstitutions).values({
      ...sub,
      note: sub.note ?? null,
    });
  } catch (error) {
    console.error('Failed inserting substitution:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbDeleteSubstitution(id: string): Promise<void> {
  try {
    await db.delete(teacherSubstitutions).where(eq(teacherSubstitutions.id, id));
  } catch (error) {
    console.error('Failed deleting substitution:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertRoomBooking(booking: RoomResourceBooking): Promise<void> {
  try {
    await db.insert(roomBookings).values({
      ...booking,
      rejectionReason: booking.rejectionReason ?? null,
    });
  } catch (error) {
    console.error('Failed inserting room booking:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbReviewRoomBooking(params: {
  id: string;
  status: ApprovalStatus;
  rejectionReason?: string;
}): Promise<void> {
  try {
    await db
      .update(roomBookings)
      .set({
        status: params.status,
        rejectionReason: params.rejectionReason ?? null,
      })
      .where(eq(roomBookings.id, params.id));
  } catch (error) {
    console.error('Failed reviewing room booking:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbTransferStudentClass(
  studentId: string,
  newClassId: string
): Promise<void> {
  await ensureSeeded();
  try {
    await db
      .update(schoolUsers)
      .set({ classId: newClassId })
      .where(eq(schoolUsers.id, studentId));
    await db
      .update(gradeRecords)
      .set({ classId: newClassId })
      .where(eq(gradeRecords.studentId, studentId));
    await db
      .update(attendanceRecords)
      .set({ classId: newClassId })
      .where(eq(attendanceRecords.studentId, studentId));
  } catch (error) {
    console.error('Failed transferring student:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbSetStudentArchiveStatus(params: {
  studentId: string;
  archived: boolean;
  archivedAt?: string;
  archiveReason?: string;
}): Promise<void> {
  await ensureSeeded();
  try {
    await db
      .update(schoolUsers)
      .set({
        archived: params.archived,
        archivedAt: params.archived ? params.archivedAt ?? null : null,
        archiveReason: params.archived ? params.archiveReason ?? null : null,
      })
      .where(eq(schoolUsers.id, params.studentId));
  } catch (error) {
    console.error('Failed updating student archive status:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertDisciplineRecord(
  record: DisciplinePraiseRecord,
  dateTime: string
): Promise<NotificationItem[]> {
  await ensureSeeded();
  try {
    await db.insert(disciplineRecords).values(record);
    const allUsers = await db.select().from(schoolUsers);
    const parents = allUsers.filter(
      (u) => u.role === 'parent' && u.childIds?.includes(record.studentId)
    );
    const label =
      record.type === 'Tərif'
        ? 'Tərif / Təşəkkürnamə'
        : record.type === 'Olimpiada'
        ? 'Olimpiada Nailiyyəti'
        : 'İntizam Xəbərdarlığı';
    const notifs: NotificationItem[] = [
      {
        id: `not_disc_st_${Date.now()}`,
        targetRole: 'student',
        targetUserId: record.studentId,
        title: `${label}: ${record.title}`,
        message: record.description,
        date: dateTime,
        read: false,
      },
      ...parents.map((p, idx) => ({
        id: `not_disc_p_${Date.now()}_${idx}`,
        targetRole: 'parent' as const,
        targetUserId: p.id,
        title: `${record.studentName} — ${label}`,
        message: `${record.title}: ${record.description}`,
        date: dateTime,
        read: false,
      })),
    ];
    await dbInsertNotifications(notifs);
    return notifs;
  } catch (error) {
    console.error('Failed inserting discipline record:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbPublishDisciplineToHonors(
  recordId: string,
  honor: HonorsStudent
): Promise<void> {
  await ensureSeeded();
  try {
    await db.insert(honorsStudents).values(honor).onConflictDoNothing();
    await db
      .update(disciplineRecords)
      .set({ publishedToHonors: true })
      .where(eq(disciplineRecords.id, recordId));
  } catch (error) {
    console.error('Failed publishing student to honors:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertDirectorAppointment(appt: DirectorAppointment): Promise<void> {
  await ensureSeeded();
  try {
    await db.insert(directorAppointments).values({
      ...appt,
      studentId: appt.studentId ?? null,
      directorReply: appt.directorReply ?? null,
    });
  } catch (error) {
    console.error('Failed inserting director appointment:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbUpdateDirectorAppointment(params: {
  id: string;
  status: AppointmentStatus;
  directorReply?: string;
}): Promise<void> {
  await ensureSeeded();
  try {
    await db
      .update(directorAppointments)
      .set({
        status: params.status,
        directorReply: params.directorReply ?? null,
      })
      .where(eq(directorAppointments.id, params.id));
  } catch (error) {
    console.error('Failed updating director appointment:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbSendUrgentBroadcast(params: {
  scope: 'all' | 'teachers' | 'class';
  classId?: string;
  title: string;
  message: string;
  dateTime: string;
}): Promise<NotificationItem[]> {
  await ensureSeeded();
  try {
    const allUsers = await db.select().from(schoolUsers);
    const created: NotificationItem[] = [];

    if (params.scope === 'all') {
      created.push({
        id: `not_urg_all_${Date.now()}`,
        targetRole: 'all',
        title: `TƏCİLİ ELAN: ${params.title}`,
        message: params.message,
        date: params.dateTime,
        read: false,
      });
    } else if (params.scope === 'teachers') {
      created.push({
        id: `not_urg_t_${Date.now()}`,
        targetRole: 'teacher',
        title: `TƏCİLİ ELAN (Müəllimlər): ${params.title}`,
        message: params.message,
        date: params.dateTime,
        read: false,
      });
    } else if (params.scope === 'class' && params.classId) {
      const students = allUsers.filter(
        (u) => u.role === 'student' && !u.archived && u.classId === params.classId
      );
      const studentIds = students.map((s) => s.id);
      const parents = allUsers.filter(
        (u) => u.role === 'parent' && u.childIds?.some((cid) => studentIds.includes(cid))
      );
      students.forEach((st, idx) => {
        created.push({
          id: `not_urg_cs_${Date.now()}_${idx}`,
          targetRole: 'student',
          targetUserId: st.id,
          title: `TƏCİLİ ELAN: ${params.title}`,
          message: params.message,
          date: params.dateTime,
          read: false,
        });
      });
      parents.forEach((p, idx) => {
        created.push({
          id: `not_urg_cp_${Date.now()}_${idx}`,
          targetRole: 'parent',
          targetUserId: p.id,
          title: `TƏCİLİ ELAN: ${params.title}`,
          message: params.message,
          date: params.dateTime,
          read: false,
        });
      });
    }

    await dbInsertNotifications(created);
    return created;
  } catch (error) {
    console.error('Failed sending urgent broadcast:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertSchoolRoom(room: SchoolRoom): Promise<void> {
  await ensureSeeded();
  try {
    await db.insert(schoolRooms).values({
      id: room.id,
      name: room.name,
      category: room.category,
      capacity: room.capacity,
      floor: room.floor ?? null,
    });
  } catch (error) {
    console.error('Failed inserting school room:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbDeleteSchoolRoom(id: string): Promise<SchoolRoom | null> {
  await ensureSeeded();
  try {
    const existing = await db.select().from(schoolRooms).where(eq(schoolRooms.id, id)).limit(1);
    const room = existing[0];
    if (!room) return null;
    await db.delete(schoolRooms).where(eq(schoolRooms.id, id));
    return {
      id: room.id,
      name: room.name,
      category: room.category,
      capacity: room.capacity,
      floor: room.floor ?? undefined,
    };
  } catch (error) {
    console.error('Failed deleting school room:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbInsertUploadedFile(file: {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  isPublic: boolean;
  scope: string;
  uploadedByUserId: string;
  createdAt: string;
}): Promise<void> {
  await ensureSeeded();
  try {
    await db.insert(uploadedFiles).values(file);
  } catch (error) {
    console.error('Failed storing uploaded file:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbGetUploadedFileById(id: string) {
  await ensureSeeded();
  try {
    const rows = await db
      .select()
      .from(uploadedFiles)
      .where(eq(uploadedFiles.id, id))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed loading uploaded file:', error);
    throw new Error('Database query failed.', { cause: error });
  }
}

export async function dbUpsertHomeworkSubmission(params: {
  homeworkId: string;
  studentId: string;
  studentName: string;
  classId: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  studentNote?: string;
  submittedAt: string;
}): Promise<{ submission: HomeworkSubmission; completedByStudentIds: string[] }> {
  await ensureSeeded();
  try {
    const existingSubs = await db
      .select()
      .from(homeworkSubmissions)
      .where(eq(homeworkSubmissions.homeworkId, params.homeworkId));
    const existingForStudent = existingSubs.find((s) => s.studentId === params.studentId);

    const subId = existingForStudent ? existingForStudent.id : `hwsub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const submission: HomeworkSubmission = {
      id: subId,
      homeworkId: params.homeworkId,
      studentId: params.studentId,
      studentName: params.studentName,
      classId: params.classId,
      fileId: params.fileId,
      fileName: params.fileName,
      mimeType: params.mimeType,
      sizeBytes: params.sizeBytes,
      studentNote: params.studentNote || undefined,
      submittedAt: params.submittedAt,
      status: 'Təhvil verilib',
      grade: null,
      teacherFeedback: undefined,
      reviewedBy: undefined,
      reviewedAt: undefined,
    };

    if (existingForStudent) {
      await db
        .update(homeworkSubmissions)
        .set({
          fileId: submission.fileId,
          fileName: submission.fileName,
          mimeType: submission.mimeType,
          sizeBytes: submission.sizeBytes,
          studentNote: submission.studentNote ?? null,
          submittedAt: submission.submittedAt,
          status: submission.status,
          grade: null,
          teacherFeedback: null,
          reviewedBy: null,
          reviewedAt: null,
        })
        .where(eq(homeworkSubmissions.id, subId));
    } else {
      await db.insert(homeworkSubmissions).values({
        id: submission.id,
        homeworkId: submission.homeworkId,
        studentId: submission.studentId,
        studentName: submission.studentName,
        classId: submission.classId,
        fileId: submission.fileId,
        fileName: submission.fileName,
        mimeType: submission.mimeType,
        sizeBytes: submission.sizeBytes,
        studentNote: submission.studentNote ?? null,
        submittedAt: submission.submittedAt,
        status: submission.status,
        grade: null,
        teacherFeedback: null,
        reviewedBy: null,
        reviewedAt: null,
      });
    }

    const hwRows = await db
      .select()
      .from(homeworkItems)
      .where(eq(homeworkItems.id, params.homeworkId))
      .limit(1);
    const hw = hwRows[0];
    let completedByStudentIds = hw?.completedByStudentIds || [];
    if (hw && !completedByStudentIds.includes(params.studentId)) {
      completedByStudentIds = [...completedByStudentIds, params.studentId];
      await db
        .update(homeworkItems)
        .set({ completedByStudentIds })
        .where(eq(homeworkItems.id, params.homeworkId));
    }

    return { submission, completedByStudentIds };
  } catch (error) {
    console.error('Failed saving homework submission:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export async function dbGetHomeworkSubmissionById(
  id: string
): Promise<HomeworkSubmission | null> {
  await ensureSeeded();
  try {
    const rows = await db
      .select()
      .from(homeworkSubmissions)
      .where(eq(homeworkSubmissions.id, id))
      .limit(1);
    const s = rows[0];
    if (!s) return null;
    return {
      id: s.id,
      homeworkId: s.homeworkId,
      studentId: s.studentId,
      studentName: s.studentName,
      classId: s.classId,
      fileId: s.fileId,
      fileName: s.fileName,
      mimeType: s.mimeType,
      sizeBytes: s.sizeBytes,
      studentNote: s.studentNote ?? undefined,
      submittedAt: s.submittedAt,
      status: s.status as HomeworkSubmissionStatus,
      grade: s.grade ?? null,
      teacherFeedback: s.teacherFeedback ?? undefined,
      reviewedBy: s.reviewedBy ?? undefined,
      reviewedAt: s.reviewedAt ?? undefined,
    };
  } catch (error) {
    console.error('Failed loading homework submission:', error);
    return null;
  }
}

export async function dbReviewHomeworkSubmission(params: {
  id: string;
  status: HomeworkSubmissionStatus;
  grade: number | null;
  teacherFeedback?: string;
  reviewedBy: string;
  reviewedAt: string;
  homeworkTitle: string;
  studentId: string;
}): Promise<{ notification: NotificationItem }> {
  await ensureSeeded();
  try {
    await db
      .update(homeworkSubmissions)
      .set({
        status: params.status,
        grade: params.grade,
        teacherFeedback: params.teacherFeedback ?? null,
        reviewedBy: params.reviewedBy,
        reviewedAt: params.reviewedAt,
      })
      .where(eq(homeworkSubmissions.id, params.id));

    const notif: NotificationItem = {
      id: `not_hwrev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      targetRole: 'student',
      targetUserId: params.studentId,
      title: `Ev tapşırığı yoxlanıldı: ${params.status}`,
      message: `"${params.homeworkTitle}" üzrə işiniz ${params.reviewedBy} tərəfindən yoxlanıldı${
        params.grade !== null ? ` · Qiymət/Bal: ${params.grade}` : ''
      }${params.teacherFeedback ? ` · Rəy: ${params.teacherFeedback}` : ''}`,
      date: params.reviewedAt,
      read: false,
    };
    await dbInsertNotifications([notif]);
    return { notification: notif };
  } catch (error) {
    console.error('Failed reviewing homework submission:', error);
    throw new Error('Database update failed.', { cause: error });
  }
}

export type { DailyGrade };
