import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  buildB2ObjectKey,
  deleteB2Object,
  getB2ObjectStream,
  isB2Configured,
  uploadBufferToB2,
  uploadFileToB2,
} from '../../services/b2Storage.ts';
import {
  AppointmentStatus,
  ApprovalRequest,
  ApprovalStatus,
  AttendanceStatus,
  AuditLogEntry,
  BellSlot,
  ChatMessage,
  DailyGrade,
  DirectorAppointment,
  DisciplinePraiseRecord,
  ExamItem,
  FeedbackItem,
  FeedbackStatus,
  GradeRecord,
  HomeworkItem,
  HomeworkSubmission,
  HomeworkSubmissionStatus,
  HonorsStudent,
  LibraryResource,
  NewsItem,
  NotificationItem,
  OlympiadEntry,
  OnlineQuiz,
  ParentMessage,
  ProctoringRecording,
  QuizAttempt,
  RoomResourceBooking,
  SchoolClass,
  SchoolRoom,
  SchoolState,
  SchoolUser,
  StemProject,
  TeacherSubstitution,
  TimetableSlot,
  UserRole,
} from '../../types/school.ts';
import {
  
  getStore,
  getUploadFilePath,
  invalidatePublicSnapshotCache,
  persistStore,

} from './core.ts';
export async function dbInsertNotifications(items: NotificationItem[]): Promise<void> {
  if (items.length === 0) return;
  const data = getStore();
  const existingIds = new Set(data.state.notifications.map((n) => n.id));
  const unique = items.filter((n) => !existingIds.has(n.id));
  if (unique.length > 0) {
    data.state.notifications.unshift(...unique.map((n) => ({ ...n })));
    persistStore();
  }
}

export async function dbMarkNotificationRead(
  user: SchoolUser,
  id?: string
): Promise<void> {
  const data = getStore();
  let changed = false;
  for (const n of data.state.notifications) {
    if (id && n.id !== id) continue;
    const matches = n.targetUserId
      ? n.targetUserId === user.id
      : n.targetRole === 'all' || n.targetRole === user.role;
    if (matches && !n.read) {
      n.read = true;
      changed = true;
    }
  }
  if (changed) persistStore();
}

export async function dbInsertParentMessage(msg: ParentMessage): Promise<void> {
  const data = getStore();
  data.state.messages.unshift({ ...msg });
  persistStore();
}

export async function dbReplyParentMessage(
  id: string,
  reply: string,
  status: ParentMessage['status']
): Promise<void> {
  const data = getStore();
  const msg = data.state.messages.find((m) => m.id === id);
  if (msg) {
    msg.reply = reply;
    msg.status = status;
    persistStore();
  }
}

export async function dbInsertChatMessage(msg: ChatMessage): Promise<void> {
  const data = getStore();
  if (!data.state.chatMessages.some((c) => c.id === msg.id)) {
    data.state.chatMessages.push({ ...msg });
    persistStore();
  }
}

export async function dbMarkChatConversationRead(
  senderId: string,
  recipientId: string
): Promise<void> {
  const data = getStore();
  let changed = false;
  for (const c of data.state.chatMessages) {
    if (c.senderId === senderId && c.recipientId === recipientId && !c.readByRecipient) {
      c.readByRecipient = true;
      changed = true;
    }
  }
  if (changed) persistStore();
}

export async function dbGetParentMessageById(id: string): Promise<ParentMessage | null> {
  const data = getStore();
  const found = data.state.messages.find((m) => m.id === id);
  return found ? { ...found } : null;
}

export async function dbUpsertTimetableSlot(slot: TimetableSlot): Promise<void> {
  const data = getStore();
  const idx = data.state.timetables.findIndex((t) => t.id === slot.id);
  if (idx >= 0) {
    data.state.timetables[idx] = { ...slot };
  } else {
    data.state.timetables.push({ ...slot });
  }
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbReplaceBellSchedule(slots: BellSlot[]): Promise<void> {
  const data = getStore();
  data.state.bellSchedule = slots.map((s) => ({ ...s })).sort((a, b) => a.period - b.period);
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbUpsertNewsItem(item: NewsItem): Promise<void> {
  const data = getStore();
  const idx = data.state.news.findIndex((n) => n.id === item.id);
  if (idx >= 0) {
    data.state.news[idx] = { ...item };
  } else {
    data.state.news.unshift({ ...item });
  }
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbDeleteNewsItem(id: string): Promise<void> {
  const data = getStore();
  data.state.news = data.state.news.filter((n) => n.id !== id);
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbInsertLibraryResource(item: LibraryResource): Promise<void> {
  const data = getStore();
  data.state.library.unshift({ ...item });
  persistStore();
}

export async function dbDeleteLibraryResource(id: string): Promise<LibraryResource | null> {
  const data = getStore();
  const existing = data.state.library.find((l) => l.id === id);
  if (!existing) return null;
  data.state.library = data.state.library.filter((l) => l.id !== id);
  if (existing.attachmentFileId) {
    const fileId = existing.attachmentFileId;
    const stillReferenced =
      data.state.library.some((l) => l.attachmentFileId === fileId) ||
      data.state.homeworks.some((h) => h.attachmentFileId === fileId) ||
      data.state.quizzes.some((q) => q.attachmentFileId === fileId) ||
      data.state.homeworkSubmissions.some((s) => s.fileId === fileId) ||
      (data.state.proctoringRecordings || []).some((r) => r.fileId === fileId);
    if (!stillReferenced) {
      const fileRec = data.uploadedFiles[fileId];
      if (fileRec?.b2Key) {
        void deleteB2Object(fileRec.b2Key);
      }
      delete data.uploadedFiles[fileId];
      const diskPath = getUploadFilePath(fileId);
      if (diskPath) {
        try {
          if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
        } catch {
          // Ignore file unlink failure
        }
      }
    }
  }
  persistStore();
  return existing;
}

export async function dbInsertOlympiadEntry(entry: OlympiadEntry): Promise<void> {
  const data = getStore();
  data.state.olympiads.unshift({ ...entry });
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbInsertStemProject(project: StemProject): Promise<void> {
  const data = getStore();
  data.state.stemProjects.unshift({ ...project });
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbGetAllChatMessages(): Promise<ChatMessage[]> {
  return getStore().state.chatMessages.slice().sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt)
  );
}

export async function dbGetChatMessagesForUser(userId: string): Promise<ChatMessage[]> {
  return getStore().state.chatMessages
    .filter((c) => c.senderId === userId || c.recipientId === userId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function dbSendParentRiskNotification(params: {
  studentId: string;
  title: string;
  message: string;
  dateTime: string;
}): Promise<NotificationItem[]> {
  const data = getStore();
  const student = data.state.users.find((u) => u.id === params.studentId);
  const parents = data.state.users.filter(
    (u) =>
      u.role === 'parent' &&
      (u.childIds?.includes(params.studentId) || student?.parentId === u.id)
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
}

export async function dbBroadcastClassNotification(params: {
  classId: string;
  title: string;
  message: string;
  dateTime: string;
}): Promise<NotificationItem[]> {
  const data = getStore();
  const studentIds = data.state.users
    .filter((u) => u.role === 'student' && u.classId === params.classId)
    .map((s) => s.id);
  const parents = data.state.users.filter(
    (u) =>
      u.role === 'parent' &&
      (u.childIds?.some((cid) => studentIds.includes(cid)) ||
        data.state.users.some(
          (st) => st.role === 'student' && st.classId === params.classId && st.parentId === u.id
        ))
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
}

export async function dbInsertAuditLog(entry: AuditLogEntry): Promise<void> {
  const data = getStore();
  if (!data.state.auditLogs.some((a) => a.id === entry.id)) {
    data.state.auditLogs.unshift({ ...entry });
    persistStore();
  }
}

export async function dbInsertApprovalRequest(reqItem: ApprovalRequest): Promise<void> {
  const data = getStore();
  data.state.approvalRequests.unshift({ ...reqItem });
  persistStore();
}

export async function dbReviewApprovalRequest(params: {
  id: string;
  status: ApprovalStatus;
  reviewedBy: string;
  reviewedAt: string;
  rejectionReason?: string;
}): Promise<void> {
  const data = getStore();
  const req = data.state.approvalRequests.find((r) => r.id === params.id);
  if (req) {
    req.status = params.status;
    req.reviewedBy = params.reviewedBy;
    req.reviewedAt = params.reviewedAt;
    req.rejectionReason = params.rejectionReason;
    persistStore();
  }
}

export async function dbInsertSubstitution(sub: TeacherSubstitution): Promise<void> {
  const data = getStore();
  data.state.substitutions.unshift({ ...sub });
  persistStore();
}

export async function dbDeleteSubstitution(id: string): Promise<void> {
  const data = getStore();
  data.state.substitutions = data.state.substitutions.filter((s) => s.id !== id);
  persistStore();
}

export async function dbInsertRoomBooking(booking: RoomResourceBooking): Promise<void> {
  const data = getStore();
  data.state.roomBookings.unshift({ ...booking });
  persistStore();
}

export async function dbReviewRoomBooking(params: {
  id: string;
  status: ApprovalStatus;
  rejectionReason?: string;
}): Promise<void> {
  const data = getStore();
  const booking = data.state.roomBookings.find((b) => b.id === params.id);
  if (booking) {
    booking.status = params.status;
    booking.rejectionReason = params.rejectionReason;
    persistStore();
  }
}

export async function dbInsertDisciplineRecord(
  record: DisciplinePraiseRecord,
  dateTime: string
): Promise<NotificationItem[]> {
  const data = getStore();
  data.state.disciplineRecords.unshift({ ...record });
  const student = data.state.users.find((u) => u.id === record.studentId);
  const parents = data.state.users.filter(
    (u) =>
      u.role === 'parent' &&
      (u.childIds?.includes(record.studentId) || student?.parentId === u.id)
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
  persistStore();
  return notifs;
}

export async function dbPublishDisciplineToHonors(
  recordId: string,
  honor: HonorsStudent
): Promise<void> {
  const data = getStore();
  if (!data.state.honors.some((h) => h.id === honor.id)) {
    data.state.honors.unshift({ ...honor });
  }
  const disc = data.state.disciplineRecords.find((d) => d.id === recordId);
  if (disc) {
    disc.publishedToHonors = true;
  }
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbUpdateHonorStudent(
  id: string,
  updates: Omit<HonorsStudent, 'id'>
): Promise<HonorsStudent | null> {
  const data = getStore();
  const idx = data.state.honors.findIndex((h) => h.id === id);
  if (idx < 0) return null;
  const updated: HonorsStudent = {
    id,
    ...updates,
  };
  data.state.honors[idx] = updated;
  invalidatePublicSnapshotCache();
  persistStore();
  return updated;
}

export async function dbDeleteHonorStudent(id: string): Promise<HonorsStudent | null> {
  const data = getStore();
  const idx = data.state.honors.findIndex((h) => h.id === id);
  if (idx < 0) return null;
  const [removed] = data.state.honors.splice(idx, 1);
  invalidatePublicSnapshotCache();
  persistStore();
  return removed;
}

export async function dbInsertDirectorAppointment(appt: DirectorAppointment): Promise<void> {
  const data = getStore();
  data.state.directorAppointments.unshift({ ...appt });
  persistStore();
}

export async function dbUpdateDirectorAppointment(params: {
  id: string;
  status: AppointmentStatus;
  directorReply?: string;
}): Promise<void> {
  const data = getStore();
  const appt = data.state.directorAppointments.find((a) => a.id === params.id);
  if (appt) {
    appt.status = params.status;
    appt.directorReply = params.directorReply;
    persistStore();
  }
}

export async function dbInsertFeedback(item: FeedbackItem): Promise<void> {
  const data = getStore();
  if (!Array.isArray(data.state.feedbacks)) {
    data.state.feedbacks = [];
  }
  data.state.feedbacks.unshift({ ...item });
  // Cap retained items to protect Render 512 MB RAM budget
  if (data.state.feedbacks.length > 500) {
    data.state.feedbacks = data.state.feedbacks.slice(0, 500);
  }
  persistStore();
}

export async function dbUpdateFeedbackStatus(
  id: string,
  status: FeedbackStatus
): Promise<FeedbackItem | null> {
  const data = getStore();
  if (!Array.isArray(data.state.feedbacks)) return null;
  const target = data.state.feedbacks.find((f) => f.id === id);
  if (!target) return null;
  target.status = status;
  persistStore();
  return target;
}

export async function dbDeleteFeedback(id: string): Promise<boolean> {
  const data = getStore();
  if (!Array.isArray(data.state.feedbacks)) return false;
  const prevLen = data.state.feedbacks.length;
  data.state.feedbacks = data.state.feedbacks.filter((f) => f.id !== id);
  if (data.state.feedbacks.length === prevLen) return false;
  persistStore();
  return true;
}

export async function dbSendUrgentBroadcast(params: {
  scope: 'all' | 'teachers' | 'class';
  classId?: string;
  title: string;
  message: string;
  dateTime: string;
}): Promise<NotificationItem[]> {
  const data = getStore();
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
    const students = data.state.users.filter(
      (u) => u.role === 'student' && !u.archived && u.classId === params.classId
    );
    const studentIds = students.map((s) => s.id);
    const parents = data.state.users.filter(
      (u) =>
        u.role === 'parent' &&
        (u.childIds?.some((cid) => studentIds.includes(cid)) ||
          students.some((st) => st.parentId === u.id))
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
}

export async function dbInsertSchoolRoom(room: SchoolRoom): Promise<void> {
  const data = getStore();
  const idx = data.state.rooms.findIndex((r) => r.id === room.id);
  if (idx >= 0) {
    data.state.rooms[idx] = { ...room };
  } else {
    data.state.rooms.push({ ...room });
  }
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbDeleteSchoolRoom(id: string): Promise<SchoolRoom | null> {
  const data = getStore();
  const existing = data.state.rooms.find((r) => r.id === id);
  if (!existing) return null;
  data.state.rooms = data.state.rooms.filter((r) => r.id !== id);
  invalidatePublicSnapshotCache();
  persistStore();
  return existing;
}

export async function buildAnonymizedMindAiContext(user: SchoolUser): Promise<string> {
  const data = getStore();
  const s = data.state;

  if (user.role === 'student') {
    const cls = s.classes.find((c) => c.id === user.classId);
    const subjectSet = Array.from(
      new Set([
        ...s.timetables.filter((tt) => tt.classId === user.classId).map((tt) => tt.subject),
        ...s.homeworks.filter((h) => h.classId === user.classId).map((h) => h.subject),
      ])
    ).slice(0, 12);
    const pendingHwCount = s.homeworks.filter(
      (h) => h.classId === user.classId && !h.completedByStudentIds.includes(user.id)
    ).length;
    const upcomingExCount = s.exams.filter((e) => e.classId === user.classId).length;
    return `Rol: Şagird, Sinif səviyyəsi: ${
      cls ? `${cls.gradeLevel}-ci sinif (${cls.section} bölməsi)` : 'Ümumi'
    }. Fənlər: ${subjectSet.join(', ') || 'Ümumi'}. Gözləyən tapşırıq sayı: ${pendingHwCount}. Planlaşdırılmış qiymətləndirmə sayı: ${upcomingExCount}.`;
  }

  if (user.role === 'teacher') {
    const scopedClasses = new Set(user.teachingClassIds || []);
    if (user.homeroomClassId) scopedClasses.add(user.homeroomClassId);
    const myClassesCount = scopedClasses.size || s.classes.length;
    const myQuizzesCount = s.quizzes.filter((q) => q.createdByTeacherId === user.id).length;
    return `Rol: Müəllim, Fənn sahəsi: ${
      user.subject || 'Ümumi'
    }, Tədris etdiyi sinif sayı: ${myClassesCount}, Hazırlanmış test sayı: ${myQuizzesCount}.`;
  }

  if (user.role === 'admin') {
    const sections = Array.from(new Set(s.classes.map((c) => c.section))).join(', ');
    return `Rol: Direktor/İnzibatçı. Aktiv sinif sayı: ${s.classes.length} (Bölmələr: ${
      sections || 'Az'
    }), Dərc olunmuş xəbər/elan sayı: ${s.news.length}.`;
  }

  const childIdSet = new Set(user.childIds || []);
  s.users.forEach((u) => {
    if (u.role === 'student' && u.parentId === user.id) childIdSet.add(u.id);
  });
  const childClasses = s.users
    .filter((u) => childIdSet.has(u.id))
    .map((ch) => s.classes.find((c) => c.id === ch.classId))
    .filter((c): c is SchoolClass => Boolean(c));
  const levelSummary = Array.from(
    new Set(childClasses.map((c) => `${c.gradeLevel}-ci sinif (${c.section})`))
  ).join(', ');
  return `Rol: Valideyn. Övlad sayı: ${childIdSet.size}, Sinif səviyyəsi: ${
    levelSummary || 'Ümumi'
  }.`;
}

export async function getSensitiveTermsForUser(user: SchoolUser): Promise<string[]> {
  const data = getStore();
  const terms = new Set<string>();
  const addUserTerms = (u?: SchoolUser) => {
    if (!u) return;
    if (u.fullName && u.fullName.trim().length >= 3) terms.add(u.fullName.trim());
    if (u.email && u.email.trim().length >= 5) terms.add(u.email.trim());
    if (u.phone && u.phone.trim().length >= 6) terms.add(u.phone.trim());
  };
  addUserTerms(user);
  if (user.role === 'parent') {
    const childIds = new Set(user.childIds || []);
    data.state.users.forEach((u) => {
      if (childIds.has(u.id) || u.parentId === user.id) addUserTerms(u);
    });
  } else if (user.role === 'student' && user.classId) {
    data.state.users.forEach((u) => {
      if (u.classId === user.classId) addUserTerms(u);
    });
  }
  return Array.from(terms);
}

export type { DailyGrade };
