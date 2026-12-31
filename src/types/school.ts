export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';
export type SectionType = 'Az' | 'Rus';
export type DayOfWeek =
  | 'Bazar ertəsi'
  | 'Çərşənbə axşamı'
  | 'Çərşənbə'
  | 'Cümə axşamı'
  | 'Cümə'
  | 'Şənbə';

export interface SchoolUser {
  id: string;
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  classId?: string; // for students
  subject?: string; // for teachers
  isHomeroomTeacher?: boolean;
  homeroomClassId?: string; // for homeroom teachers
  teachingClassIds?: string[]; // classes a teacher teaches
  childIds?: string[]; // for parents
  parentId?: string; // for students linked to a parent
  phone?: string;
  archived?: boolean;
  archivedAt?: string;
  archiveReason?: string;
}

export interface SchoolClass {
  id: string;
  name: string; // e.g., "10A Az"
  gradeLevel: number; // 5..11
  section: SectionType;
  homeroomTeacherId?: string;
  room: string;
}

export interface BellSlot {
  period: number;
  start: string; // "08:00"
  end: string; // "08:45"
}

export interface TimetableSlot {
  id: string;
  classId: string;
  day: DayOfWeek;
  period: number;
  subject: string;
  teacherName: string;
  room: string;
}

export interface DailyGrade {
  id: string;
  date: string;
  value: number | null;
  note?: string;
  period?: number;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  classId: string;
  subject: string;
  dailyGrades: DailyGrade[];
  ksq: number[]; // 0-100 scores
  bsq: number | null; // 0-100 score
}

export type AttendanceStatus = 'present' | 'absent' | 'excused';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  classId: string;
  date: string; // YYYY-MM-DD
  period: number;
  subject: string;
  status: AttendanceStatus;
  reason?: string;
}

export interface HomeworkItem {
  id: string;
  classId: string;
  subject: string;
  title: string;
  description: string;
  dueDate: string; // YYYY-MM-DD
  teacherName: string;
  completedByStudentIds: string[];
  requiresFileSubmission?: boolean;
  attachmentFileId?: string;
  attachmentFileName?: string;
  attachmentMimeType?: string;
  attachmentSizeBytes?: number;
}

export type HomeworkSubmissionStatus = 'Təhvil verilib' | 'Yoxlanılıb' | 'Yenidən işlənməli';

export interface HomeworkSubmission {
  id: string;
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
  status: HomeworkSubmissionStatus;
  grade?: number | null;
  teacherFeedback?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface SchoolRoom {
  id: string;
  name: string;
  category: string;
  capacity: number;
  floor?: string;
}

export interface ExamItem {
  id: string;
  classId: string;
  subject: string;
  type: 'KSQ' | 'BSQ';
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  room: string;
  topics: string;
}

export type LibraryResourceType =
  | 'PDF Konspekt'
  | 'DOCX Material'
  | 'Təqdimat (PPTX)'
  | 'Test Toplusu'
  | 'Laboratoriya'
  | 'Şəkil / Sxem'
  | 'Video Dərs'
  | 'Elektron Link';

export interface LibraryResource {
  id: string;
  subject: string;
  gradeLevel: string;
  title: string;
  author: string;
  type: LibraryResourceType;
  pagesOrDuration: string;
  summary: string;
  contentPreview: string;
  attachmentFileId?: string;
  attachmentFileName?: string;
  attachmentMimeType?: string;
  attachmentSizeBytes?: number;
  externalUrl?: string;
  uploadedByUserId?: string;
  uploadedByRole?: UserRole;
  createdAt?: string;
}

export type NewsCategory = 'Xəbərlər' | 'Elanlar' | 'Nailiyyətlər';

export interface NewsItem {
  id: string;
  title: string;
  titleRu?: string;
  titleEn?: string;
  category: NewsCategory;
  date: string;
  summary: string;
  summaryRu?: string;
  summaryEn?: string;
  content: string;
  contentRu?: string;
  contentEn?: string;
  imageUrl?: string;
  author: string;
  featured?: boolean;
  pinned?: boolean;
}

export interface HonorsStudent {
  id: string;
  fullName: string;
  className: string;
  achievement: string;
  metric: string;
  category: string;
  description?: string;
  mentorName?: string;
  competition?: string;
  year?: string;
  photoUrl?: string;
  highlights?: string[];
}

export interface NotificationItem {
  id: string;
  targetRole: UserRole | 'all';
  targetUserId?: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
}

export interface ParentMessage {
  id: string;
  parentId: string;
  parentName: string;
  studentId: string;
  studentName: string;
  classId: string;
  recipientTeacherId: string;
  recipientName: string;
  type: 'İcazə ərizəsi' | 'Müraciət';
  absenceDate?: string;
  subject: string;
  body: string;
  createdAt: string;
  status: 'Gözləmədə' | 'Təsdiqləndi' | 'Cavablandı';
  reply?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  recipientId: string;
  recipientName: string;
  studentName?: string;
  text: string;
  createdAt: string;
  readByRecipient: boolean;
}

export type QuizQuestionType = 'mcq' | 'open';

export interface QuizQuestion {
  id: string;
  type?: QuizQuestionType;
  text: string;
  options: string[];
  correctIndex: number;
  expectedAnswer?: string;
  points?: number;
  explanation?: string;
}

export type AssessmentQuizType = 'Practice' | 'KSQ' | 'BSQ';
export type ProctoringMode = 'light' | 'video';

export interface OnlineQuiz {
  id: string;
  title: string;
  subject: string;
  classId: string;
  durationMinutes: number;
  assessmentType?: AssessmentQuizType;
  kioskRequired?: boolean;
  proctoringMode?: ProctoringMode;
  proctoringRequired?: boolean;
  accessPin?: string;
  hasAccessPin?: boolean;
  syncToJournal?: boolean;
  attachmentFileId?: string;
  attachmentFileName?: string;
  attachmentMimeType?: string;
  attachmentSizeBytes?: number;
  createdByTeacherId: string;
  createdByName: string;
  createdAt: string;
  questions: QuizQuestion[];
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  studentId: string;
  studentName: string;
  answers: Record<string, number>;
  openAnswers?: Record<string, string>;
  openScores?: Record<string, number>;
  openFeedback?: Record<string, string>;
  pendingManualReview?: boolean;
  reviewedByTeacher?: string;
  reviewedAt?: string;
  score: number;
  maxScore: number;
  percentage: number;
  grade5: 2 | 3 | 4 | 5;
  completedAt: string;
  kioskUsed?: boolean;
  tabSwitchCount?: number;
  syncedToJournal?: boolean;
  assessmentType?: AssessmentQuizType;
}

export type ProctoringViolationType =
  | 'tab_switch'
  | 'fullscreen_exit'
  | 'camera_stopped'
  | 'mic_stopped'
  | 'screen_stopped'
  | 'audio_spike';

export interface ProctoringViolationEvent {
  id: string;
  type: ProctoringViolationType;
  timestamp: string;
  detail?: string;
}

export interface ProctoringRecording {
  id: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  assessmentType: AssessmentQuizType;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  startedAt: string;
  endedAt: string;
  tabSwitchCount: number;
  violations: ProctoringViolationEvent[];
  cameraEnabled: boolean;
  micEnabled: boolean;
  screenEnabled: boolean;
  attemptId?: string;
  b2Key?: string;
  storageProvider?: 'local' | 'b2';
  videoExpired?: boolean;
  videoDeletedAt?: string;
}

export interface ActiveProctoringStudentSnapshot {
  sessionKey: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  assessmentType: AssessmentQuizType;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  startedAt: string;
  lastSeenAt: number;
  connected: boolean;
  cameraOn: boolean;
  micOn: boolean;
  screenOn: boolean;
  recordingActive: boolean;
  audioLevel: number;
  questionIndex: number;
  totalQuestions: number;
  tabSwitchCount: number;
  violations: ProctoringViolationEvent[];
  cameraFrame?: string;
  screenFrame?: string;
}

export type OlympiadMedal = 'Qızıl' | 'Gümüş' | 'Bürünc' | 'Fərqlənmə';

export interface OlympiadEntry {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  className: string;
  competition: string;
  subject: string;
  medal: OlympiadMedal;
  points: number;
  date: string;
  mentorTeacher: string;
}

export type StemCategory =
  | 'Robototexnika'
  | 'Proqramlaşdırma'
  | 'Fizika/Mühəndislik'
  | 'Yaşıl Enerji';

export type StemProjectStatus = 'Hazırlanır' | 'Təqdimata hazır' | 'Mükafatlı';

export interface StemProject {
  id: string;
  title: string;
  category: StemCategory;
  classId: string;
  className: string;
  teamMembers: string;
  mentorName: string;
  status: StemProjectStatus;
  score: number;
  summary: string;
  createdAt: string;
}

export type ApprovalKind = 'exam' | 'announcement' | 'parent_request';
export type ApprovalStatus = 'Gözləmədə' | 'Təsdiqləndi' | 'Rədd edildi';

export interface ApprovalRequest {
  id: string;
  kind: ApprovalKind;
  title: string;
  requesterName: string;
  requesterRole: UserRole;
  classId?: string;
  date: string;
  details: string;
  status: ApprovalStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface TeacherSubstitution {
  id: string;
  absentTeacherId: string;
  absentTeacherName: string;
  substituteTeacherId: string;
  substituteTeacherName: string;
  classId: string;
  subject: string;
  date: string;
  period: number;
  note?: string;
  createdAt: string;
}

export interface RoomResourceBooking {
  id: string;
  roomName: string;
  date: string;
  period: number;
  teacherId: string;
  teacherName: string;
  purpose: string;
  status: ApprovalStatus;
  rejectionReason?: string;
  createdAt: string;
}

export type DisciplineRecordType = 'Tərif' | 'Olimpiada' | 'İntizam';

export interface DisciplinePraiseRecord {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  type: DisciplineRecordType;
  title: string;
  description: string;
  date: string;
  issuedBy: string;
  publishedToHonors: boolean;
}

export type AppointmentStatus = 'Gözləmədə' | 'Təsdiqləndi' | 'Tamamlandı' | 'Ləğv edildi';

export interface DirectorAppointment {
  id: string;
  parentId: string;
  parentName: string;
  studentId?: string;
  studentName: string;
  preferredDate: string;
  preferredTime: string;
  topic: string;
  notes: string;
  status: AppointmentStatus;
  directorReply?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole | 'system';
  actionType: string;
  targetSummary: string;
  details: string;
}

export type FeedbackCategory = 'Təklif' | 'Texniki xəta' | 'Şikayət / İrad';
export type FeedbackStatus = 'Yeni' | 'Baxıldı';

export interface FeedbackItem {
  id: string;
  senderName: string;
  senderRole: UserRole | 'guest';
  senderClass?: string;
  category: FeedbackCategory;
  message: string;
  createdAt: string;
  status: FeedbackStatus;
}

export interface ToastMessage {
  id: string;
  title: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

export interface SchoolState {
  users: SchoolUser[];
  classes: SchoolClass[];
  rooms: SchoolRoom[];
  bellSchedule: BellSlot[];
  timetables: TimetableSlot[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
  homeworks: HomeworkItem[];
  homeworkSubmissions: HomeworkSubmission[];
  exams: ExamItem[];
  library: LibraryResource[];
  news: NewsItem[];
  honors: HonorsStudent[];
  notifications: NotificationItem[];
  messages: ParentMessage[];
  chatMessages: ChatMessage[];
  quizzes: OnlineQuiz[];
  quizAttempts: QuizAttempt[];
  olympiads: OlympiadEntry[];
  stemProjects: StemProject[];
  approvalRequests: ApprovalRequest[];
  substitutions: TeacherSubstitution[];
  roomBookings: RoomResourceBooking[];
  disciplineRecords: DisciplinePraiseRecord[];
  directorAppointments: DirectorAppointment[];
  auditLogs: AuditLogEntry[];
  proctoringRecordings: ProctoringRecording[];
  feedbacks: FeedbackItem[];
}
