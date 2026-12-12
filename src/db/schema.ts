import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. Firebase Auth linked users
export const authUsers = pgTable('auth_users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  role: text('role').notNull().default('student'),
  schoolUserId: text('school_user_id'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// 2. School Portal Users (Students, Teachers, Parents, Admins)
export const schoolUsers = pgTable('school_users', {
  id: text('id').primaryKey(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull(), // 'admin' | 'teacher' | 'student' | 'parent'
  classId: text('class_id'),
  subject: text('subject'),
  isHomeroomTeacher: boolean('is_homeroom_teacher').default(false),
  homeroomClassId: text('homeroom_class_id'),
  teachingClassIds: jsonb('teaching_class_ids').$type<string[]>(),
  childIds: jsonb('child_ids').$type<string[]>(),
  phone: text('phone'),
  archived: boolean('archived').notNull().default(false),
  archivedAt: text('archived_at'),
  archiveReason: text('archive_reason'),
  createdAt: timestamp('created_at').defaultNow(),
});

// 3. Classes
export const schoolClasses = pgTable('school_classes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  gradeLevel: integer('grade_level').notNull(),
  section: text('section').notNull(), // 'Az' | 'Rus'
  homeroomTeacherId: text('homeroom_teacher_id'),
  room: text('room').notNull(),
});

// 4. Bell Schedule
export const bellSlots = pgTable('bell_slots', {
  period: integer('period').primaryKey(),
  start: text('start').notNull(),
  end: text('end').notNull(),
});

// 5. Timetables
export const timetableSlots = pgTable('timetable_slots', {
  id: text('id').primaryKey(),
  classId: text('class_id').notNull(),
  day: text('day').notNull(),
  period: integer('period').notNull(),
  subject: text('subject').notNull(),
  teacherName: text('teacher_name').notNull(),
  room: text('room').notNull(),
});

// 6. Grades (Daily + KSQ + BSQ)
export const gradeRecords = pgTable('grade_records', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  classId: text('class_id').notNull(),
  subject: text('subject').notNull(),
  dailyGrades: jsonb('daily_grades')
    .$type<{ id: string; date: string; value: 2 | 3 | 4 | 5; note?: string }[]>()
    .notNull(),
  ksq: jsonb('ksq').$type<number[]>().notNull(),
  bsq: integer('bsq'),
});

// 7. Attendance
export const attendanceRecords = pgTable('attendance_records', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  classId: text('class_id').notNull(),
  date: text('date').notNull(),
  period: integer('period').notNull(),
  subject: text('subject').notNull(),
  status: text('status').notNull(), // 'present' | 'absent' | 'excused'
  reason: text('reason'),
});

// 8. Homeworks
export const homeworkItems = pgTable('homework_items', {
  id: text('id').primaryKey(),
  classId: text('class_id').notNull(),
  subject: text('subject').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  dueDate: text('due_date').notNull(),
  teacherName: text('teacher_name').notNull(),
  completedByStudentIds: jsonb('completed_by_student_ids').$type<string[]>().notNull(),
  requiresFileSubmission: boolean('requires_file_submission').notNull().default(false),
  attachmentFileId: text('attachment_file_id'),
  attachmentFileName: text('attachment_file_name'),
  attachmentMimeType: text('attachment_mime_type'),
  attachmentSizeBytes: integer('attachment_size_bytes'),
});

// 9. Scheduled Exams
export const examItems = pgTable('exam_items', {
  id: text('id').primaryKey(),
  classId: text('class_id').notNull(),
  subject: text('subject').notNull(),
  type: text('type').notNull(), // 'KSQ' | 'BSQ'
  title: text('title').notNull(),
  date: text('date').notNull(),
  time: text('time').notNull(),
  room: text('room').notNull(),
  topics: text('topics').notNull(),
});

// 10. Library Resources
export const libraryResources = pgTable('library_resources', {
  id: text('id').primaryKey(),
  subject: text('subject').notNull(),
  gradeLevel: text('grade_level').notNull(),
  title: text('title').notNull(),
  author: text('author').notNull(),
  type: text('type').notNull(),
  pagesOrDuration: text('pages_or_duration').notNull(),
  summary: text('summary').notNull(),
  contentPreview: text('content_preview').notNull(),
});

// 11. News & Announcements
export const newsItems = pgTable('news_items', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  date: text('date').notNull(),
  summary: text('summary').notNull(),
  content: text('content').notNull(),
  imageUrl: text('image_url'),
  author: text('author').notNull(),
  featured: boolean('featured').default(false),
});

// 12. Honors
export const honorsStudents = pgTable('honors_students', {
  id: text('id').primaryKey(),
  fullName: text('full_name').notNull(),
  className: text('class_name').notNull(),
  achievement: text('achievement').notNull(),
  metric: text('metric').notNull(),
  category: text('category').notNull(),
});

// 13. Notifications
export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  targetRole: text('target_role').notNull(),
  targetUserId: text('target_user_id'),
  title: text('title').notNull(),
  message: text('message').notNull(),
  date: text('date').notNull(),
  read: boolean('read').notNull().default(false),
});

// 14. Parent Requests
export const parentMessages = pgTable('parent_messages', {
  id: text('id').primaryKey(),
  parentId: text('parent_id').notNull(),
  parentName: text('parent_name').notNull(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  classId: text('class_id').notNull(),
  recipientTeacherId: text('recipient_teacher_id').notNull(),
  recipientName: text('recipient_name').notNull(),
  type: text('type').notNull(),
  absenceDate: text('absence_date'),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  createdAt: text('created_at').notNull(),
  status: text('status').notNull(),
  reply: text('reply'),
});

// 15. Real-Time Chat Messages
export const chatMessages = pgTable('chat_messages', {
  id: text('id').primaryKey(),
  senderId: text('sender_id').notNull(),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull(),
  recipientId: text('recipient_id').notNull(),
  recipientName: text('recipient_name').notNull(),
  studentName: text('student_name'),
  text: text('text').notNull(),
  createdAt: text('created_at').notNull(),
  readByRecipient: boolean('read_by_recipient').notNull().default(false),
});

// 16. Online Quizzes & Kiosk KSQ/BSQ Exams
export const onlineQuizzes = pgTable('online_quizzes', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  classId: text('class_id').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  assessmentType: text('assessment_type').default('Practice'),
  kioskRequired: boolean('kiosk_required').default(false),
  accessPin: text('access_pin'),
  syncToJournal: boolean('sync_to_journal').default(false),
  createdByTeacherId: text('created_by_teacher_id').notNull(),
  createdByName: text('created_by_name').notNull(),
  createdAt: text('created_at').notNull(),
  questions: jsonb('questions')
    .$type<
      {
        id: string;
        text: string;
        options: string[];
        correctIndex: number;
        explanation?: string;
      }[]
    >()
    .notNull(),
});

// 17. Quiz & Kiosk Exam Attempts
export const quizAttempts = pgTable('quiz_attempts', {
  id: text('id').primaryKey(),
  quizId: text('quiz_id').notNull(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  answers: jsonb('answers').$type<Record<string, number>>().notNull(),
  score: integer('score').notNull(),
  maxScore: integer('max_score').notNull(),
  percentage: integer('percentage').notNull(),
  grade5: integer('grade5').notNull(),
  completedAt: text('completed_at').notNull(),
  kioskUsed: boolean('kiosk_used').default(false),
  tabSwitchCount: integer('tab_switch_count').default(0),
  syncedToJournal: boolean('synced_to_journal').default(false),
  assessmentType: text('assessment_type').default('Practice'),
});

// 18. Olympiad League Entries (147 THFL Olimpiada Liqası)
export const olympiadEntries = pgTable('olympiad_entries', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  classId: text('class_id').notNull(),
  className: text('class_name').notNull(),
  competition: text('competition').notNull(),
  subject: text('subject').notNull(),
  medal: text('medal').notNull(), // 'Qızıl' | 'Gümüş' | 'Bürünc' | 'Fərqlənmə'
  points: integer('points').notNull(),
  date: text('date').notNull(),
  mentorTeacher: text('mentor_teacher').notNull(),
});

// 19. STEM Projects (147 THFL STEM Liqası)
export const stemProjects = pgTable('stem_projects', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  classId: text('class_id').notNull(),
  className: text('class_name').notNull(),
  teamMembers: text('team_members').notNull(),
  mentorName: text('mentor_name').notNull(),
  status: text('status').notNull(),
  score: integer('score').notNull(),
  summary: text('summary').notNull(),
  createdAt: text('created_at').notNull(),
});

// 20. Director Approval Requests (Exams, Announcements, Parent Excuses)
export const approvalRequests = pgTable('approval_requests', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(), // 'exam' | 'announcement' | 'parent_request'
  title: text('title').notNull(),
  requesterName: text('requester_name').notNull(),
  requesterRole: text('requester_role').notNull(),
  classId: text('class_id'),
  date: text('date').notNull(),
  details: text('details').notNull(),
  status: text('status').notNull(), // 'Gözləmədə' | 'Təsdiqləndi' | 'Rədd edildi'
  rejectionReason: text('rejection_reason'),
  reviewedBy: text('reviewed_by'),
  reviewedAt: text('reviewed_at'),
  createdAt: text('created_at').notNull(),
});

// 21. Teacher Substitutions
export const teacherSubstitutions = pgTable('teacher_substitutions', {
  id: text('id').primaryKey(),
  absentTeacherId: text('absent_teacher_id').notNull(),
  absentTeacherName: text('absent_teacher_name').notNull(),
  substituteTeacherId: text('substitute_teacher_id').notNull(),
  substituteTeacherName: text('substitute_teacher_name').notNull(),
  classId: text('class_id').notNull(),
  subject: text('subject').notNull(),
  date: text('date').notNull(),
  period: integer('period').notNull(),
  note: text('note'),
  createdAt: text('created_at').notNull(),
});

// 22. Room & Resource Bookings
export const roomBookings = pgTable('room_bookings', {
  id: text('id').primaryKey(),
  roomName: text('room_name').notNull(),
  date: text('date').notNull(),
  period: integer('period').notNull(),
  teacherId: text('teacher_id').notNull(),
  teacherName: text('teacher_name').notNull(),
  purpose: text('purpose').notNull(),
  status: text('status').notNull(),
  rejectionReason: text('rejection_reason'),
  createdAt: text('created_at').notNull(),
});

// 23. Discipline, Praise & Honors Records
export const disciplineRecords = pgTable('discipline_records', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  classId: text('class_id').notNull(),
  type: text('type').notNull(), // 'Tərif' | 'Olimpiada' | 'İntizam'
  title: text('title').notNull(),
  description: text('description').notNull(),
  date: text('date').notNull(),
  issuedBy: text('issued_by').notNull(),
  publishedToHonors: boolean('published_to_honors').notNull().default(false),
});

// 24. Parent-to-Director Appeals & Meeting Appointments
export const directorAppointments = pgTable('director_appointments', {
  id: text('id').primaryKey(),
  parentId: text('parent_id').notNull(),
  parentName: text('parent_name').notNull(),
  studentId: text('student_id'),
  studentName: text('student_name').notNull(),
  preferredDate: text('preferred_date').notNull(),
  preferredTime: text('preferred_time').notNull(),
  topic: text('topic').notNull(),
  notes: text('notes').notNull(),
  status: text('status').notNull(),
  directorReply: text('director_reply'),
  createdAt: text('created_at').notNull(),
});

// 25. Security & Administrative Audit Logs
export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  timestamp: text('timestamp').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  actionType: text('action_type').notNull(),
  targetSummary: text('target_summary').notNull(),
  details: text('details').notNull(),
});

// 26. School Rooms / Cabinets (Managed by Director)
export const schoolRooms = pgTable('school_rooms', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  category: text('category').notNull().default('Kabinet'),
  capacity: integer('capacity').notNull().default(30),
  floor: text('floor'),
});

// 27. Uploaded Files (News Images & Homework Files)
export const uploadedFiles = pgTable('uploaded_files', {
  id: text('id').primaryKey(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  dataBase64: text('data_base64').notNull(),
  isPublic: boolean('is_public').notNull().default(false),
  scope: text('scope').notNull().default('homework_submission'),
  uploadedByUserId: text('uploaded_by_user_id').notNull(),
  createdAt: text('created_at').notNull(),
});

// 28. Student Homework File Submissions & Teacher Reviews
export const homeworkSubmissions = pgTable('homework_submissions', {
  id: text('id').primaryKey(),
  homeworkId: text('homework_id').notNull(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  classId: text('class_id').notNull(),
  fileId: text('file_id').notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  studentNote: text('student_note'),
  submittedAt: text('submitted_at').notNull(),
  status: text('status').notNull().default('Təhvil verilib'),
  grade: integer('grade'),
  teacherFeedback: text('teacher_feedback'),
  reviewedBy: text('reviewed_by'),
  reviewedAt: text('reviewed_at'),
});
