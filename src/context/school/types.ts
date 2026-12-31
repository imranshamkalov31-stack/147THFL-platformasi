import React from 'react';
import {
  AppointmentStatus,
  ApprovalKind,
  ApprovalRequest,
  ApprovalStatus,
  AttendanceRecord,
  AttendanceStatus,
  AuditLogEntry,
  BellSlot,
  ChatMessage,
  DirectorAppointment,
  DisciplinePraiseRecord,
  DisciplineRecordType,
  ExamItem,
  FeedbackCategory,
  FeedbackItem,
  FeedbackStatus,
  GradeRecord,
  HomeworkItem,
  HomeworkSubmission,
  HomeworkSubmissionStatus,
  HonorsStudent,
  LibraryResource,
  LibraryResourceType,
  NewsItem,
  NotificationItem,
  OlympiadEntry,
  OlympiadMedal,
  OnlineQuiz,
  ParentMessage,
  ProctoringRecording,
  ProctoringViolationEvent,
  QuizAttempt,
  RoomResourceBooking,
  SchoolClass,
  SchoolRoom,
  SchoolState,
  SchoolUser,
  SectionType,
  StemCategory,
  StemProject,
  StemProjectStatus,
  TeacherSubstitution,
  TimetableSlot,
  ToastMessage,
  UserRole,
} from '../../types/school';
import { AppLanguage, TranslationKey } from '../../i18n/translations';

export const THEME_KEY = 'thfl147_theme_v1';
export const LANG_KEY = 'thfl147_lang_v1';
export const AUTH_TOKEN_KEY = 'thfl147_auth_token';

export const MEDAL_POINTS: Record<OlympiadMedal, number> = {
  Qızıl: 50,
  Gümüş: 35,
  Bürünc: 20,
  Fərqlənmə: 10,
};

export function readStoredAuthToken(): string | null {
  try {
    const raw = localStorage.getItem(AUTH_TOKEN_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowDateTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${getTodayStr()} ${h}:${min}`;
}

export const resolveClientUploadMime = (file: File): string => {
  const raw = (file.type || '').split(';')[0].trim().toLowerCase();
  if (raw && raw !== 'application/octet-stream') {
    if (raw === 'application/x-pdf') return 'application/pdf';
    if (raw === 'application/x-zip-compressed' || raw === 'application/x-zip') {
      return 'application/zip';
    }
    if (raw === 'image/jpg') return 'image/jpeg';
    return raw;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.txt')) return 'text/plain';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.ppt')) return 'application/vnd.ms-powerpoint';
  if (lower.endsWith('.pptx')) {
    return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  }
  if (lower.endsWith('.xls')) return 'application/vnd.ms-excel';
  if (lower.endsWith('.xlsx')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (lower.endsWith('.zip')) return 'application/zip';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'application/octet-stream';
};

export type ApiRequestFn = <T = Record<string, unknown>>(
  url: string,
  options?: { method?: string; body?: unknown; silentError?: boolean }
) => Promise<T | null>;

export interface SchoolActionDeps {
  state: SchoolState;
  setState: React.Dispatch<React.SetStateAction<SchoolState>>;
  stateRef: React.MutableRefObject<SchoolState>;
  currentUser: SchoolUser | null;
  currentUserRef: React.MutableRefObject<SchoolUser | null>;
  apiRequest: ApiRequestFn;
  getBearerToken: () => Promise<string | null>;
  showToast: (title: string, type?: ToastMessage['type']) => void;
  wsRef: React.MutableRefObject<WebSocket | null>;
  authTokenRef: React.MutableRefObject<string | null>;
  t: (key: TranslationKey) => string;
}

export interface SchoolContextValue {
  state: SchoolState;
  currentUser: SchoolUser | null;
  isAuthChecking: boolean;
  theme: 'light' | 'dark';
  snowEnabled: boolean;
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: (key: TranslationKey) => string;
  toasts: ToastMessage[];
  toggleTheme: () => void;
  toggleSnow: () => void;
  showToast: (title: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  quickLogin: (role: UserRole) => Promise<boolean>;
  logout: () => void;
  getBearerToken: () => Promise<string | null>;
  // Teacher / Journal / Attendance / Homework / Exams
  addDailyGrade: (
    studentId: string,
    classId: string,
    subject: string,
    value: number | null,
    note?: string,
    options?: { date?: string; period?: number }
  ) => void;
  updateDailyGrade: (
    gradeRecordId: string,
    dailyGradeId: string,
    updates: { value: number | null; note?: string; period?: number }
  ) => void;
  deleteDailyGrade: (gradeRecordId: string, dailyGradeId: string) => void;
  updateKsqBsq: (
    studentId: string,
    classId: string,
    subject: string,
    ksq: number[],
    bsq: number | null
  ) => void;
  saveAttendanceBatch: (
    classId: string,
    date: string,
    period: number,
    subject: string,
    entries: { studentId: string; status: AttendanceStatus; reason?: string }[]
  ) => void;
  addHomework: (hw: Omit<HomeworkItem, 'id' | 'completedByStudentIds'>) => void;
  toggleHomeworkComplete: (homeworkId: string, studentId: string) => void;
  addExam: (exam: Omit<ExamItem, 'id'>) => void;
  // Messages & Notifications & Risk Radar
  sendParentMessage: (msg: Omit<ParentMessage, 'id' | 'createdAt' | 'status'>) => void;
  replyParentMessage: (
    messageId: string,
    reply: string,
    newStatus: ParentMessage['status']
  ) => void;
  sendBroadcastToParents: (classId: string, title: string, message: string) => void;
  sendRiskAlertToParent: (studentId: string, reasons: string[]) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  // Admin actions
  createUser: (
    user: Omit<SchoolUser, 'id'> & { parentId?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  updateUser: (
    userId: string,
    updates: {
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
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  bulkImportStudents: (
    rows: { fullName: string; email: string; className: string; password?: string }[]
  ) => number;
  resetUserPassword: (
    userId: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  changeOwnPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteUser: (userId: string) => Promise<{ ok: boolean; error?: string }>;
  createClass: (name: string, gradeLevel: number, section: SectionType, room: string) => void;
  createClassWithDetails: (params: {
    name: string;
    gradeLevel: number;
    section: SectionType;
    room: string;
    homeroomTeacherId?: string;
    subjectTeacherIds?: string[];
    students?: { fullName: string; email: string; password?: string }[];
    selectedStudentIds?: string[];
  }) => Promise<{ ok: boolean; error?: string }>;
  updateTimetableSlot: (slot: Omit<TimetableSlot, 'id'> & { id?: string }) => void;
  updateBellSchedule: (slots: BellSlot[]) => void;
  addNewsItem: (item: Omit<NewsItem, 'id'>) => void;
  updateNewsItem: (item: NewsItem) => void;
  deleteNewsItem: (id: string) => void;
  // Real-time Internal Chat
  unreadChatCount: number;
  sendChatMessage: (recipientId: string, text: string, studentName?: string) => void;
  markConversationRead: (otherUserId: string) => void;
  // Online Exam & Test Center
  createOnlineQuiz: (quiz: Omit<OnlineQuiz, 'id' | 'createdAt'>) => void;
  parseQuizDocx: (file: File) => Promise<{
    ok: boolean;
    questions?: import('../../types/school').QuizQuestion[];
    rawTextPreview?: string;
    warnings?: string[];
    uploadedFile?: {
      id: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    };
    error?: string;
  }>;
  verifyQuizPin: (
    quizId: string,
    pin: string
  ) => Promise<{ ok: boolean; quiz?: OnlineQuiz; error?: string }>;
  startQuizSession: (quizId: string) => Promise<void>;
  fetchQuizReview: (quizId: string) => Promise<OnlineQuiz | null>;
  submitQuizAttempt: (
    quizId: string,
    answers: Record<string, number>,
    options?: {
      openAnswers?: Record<string, string>;
      kioskUsed?: boolean;
      tabSwitchCount?: number;
    }
  ) => Promise<{ attempt: QuizAttempt; gradedQuiz?: OnlineQuiz } | null>;
  gradeQuizAttempt: (params: {
    attemptId: string;
    openScores: Record<string, number>;
    openFeedback: Record<string, string>;
  }) => Promise<QuizAttempt | null>;
  // Olympiad & STEM League
  addOlympiadEntry: (payload: {
    studentId: string;
    subject: string;
    competition: string;
    level?: 'Respublika' | 'Beynəlxalq' | 'Şəhər';
    medal: OlympiadMedal;
    mentorTeacher?: string;
    date?: string;
  }) => void;
  addStemProject: (payload: {
    title: string;
    category: StemCategory;
    classId?: string;
    summary: string;
    teamMembers?: string;
    mentorName?: string;
    status?: StemProjectStatus;
    score?: number;
  }) => void;
  // KSQ/BSQ Academic Integrity Lock for Mind AI
  isAssessmentLockActive: boolean;
  activeAssessmentName: string | null;
  setAssessmentLock: (locked: boolean, examTitle?: string | null) => void;
  // Director / Admin Extended Operations
  deleteExam: (examId: string) => void;
  submitApprovalRequest: (payload: {
    kind: ApprovalKind;
    title: string;
    classId?: string;
    date: string;
    details: string;
  }) => void;
  reviewApprovalRequest: (
    id: string,
    status: ApprovalStatus,
    rejectionReason?: string
  ) => void;
  addSubstitution: (payload: {
    absentTeacherId: string;
    substituteTeacherId: string;
    classId: string;
    subject: string;
    date: string;
    period: number;
    note?: string;
  }) => void;
  deleteSubstitution: (id: string) => void;
  createRoomBooking: (payload: {
    roomName: string;
    date: string;
    period: number;
    purpose: string;
  }) => void;
  reviewRoomBooking: (
    id: string,
    status: ApprovalStatus,
    rejectionReason?: string
  ) => void;
  transferStudentClass: (studentId: string, newClassId: string) => Promise<void>;
  archiveStudent: (studentId: string, archived: boolean, archiveReason?: string) => Promise<void>;
  addDisciplineRecord: (payload: {
    studentId: string;
    type: DisciplineRecordType;
    title: string;
    description: string;
  }) => void;
  publishDisciplineToHonors: (
    recordId: string,
    payload: {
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
  ) => void;
  updateHonorStudent: (
    id: string,
    payload: Omit<HonorsStudent, 'id'>
  ) => void;
  deleteHonorStudent: (id: string) => void;
  createDirectorAppointment: (payload: {
    studentId?: string;
    studentName: string;
    preferredDate: string;
    preferredTime: string;
    topic: string;
    notes: string;
  }) => void;
  updateDirectorAppointment: (
    id: string,
    status: AppointmentStatus,
    directorReply?: string
  ) => void;
  sendUrgentBroadcast: (payload: {
    scope: 'all' | 'teachers' | 'class';
    classId?: string;
    title: string;
    message: string;
  }) => void;
    createSchoolRoom: (payload: {
    name: string;
    category?: string;
    capacity?: number;
    floor?: string;
  }) => Promise<boolean>;
  deleteSchoolRoom: (id: string) => Promise<void>;
  createLibraryResource: (payload: {
    title: string;
    subject?: string;
    gradeLevel?: string;
    type?: LibraryResourceType;
    pagesOrDuration?: string;
    summary?: string;
    contentPreview?: string;
    attachmentFileId?: string;
    externalUrl?: string;
  }) => Promise<{ ok: boolean; item?: LibraryResource; error?: string }>;
  deleteLibraryResource: (id: string) => Promise<{ ok: boolean; error?: string }>;
  uploadSchoolFile: (
    file: File,
    scope:
      | 'news_image'
      | 'homework_attachment'
      | 'homework_submission'
      | 'quiz_document'
      | 'library_resource'
      | 'proctoring_recording'
  ) => Promise<{
    ok: boolean;
    file?: { id: string; fileName: string; mimeType: string; sizeBytes: number; url: string };
    error?: string;
  }>;
  downloadProtectedFile: (
    fileId: string,
    fileName: string,
    options?: { inline?: boolean }
  ) => Promise<void>;
  fetchProtectedFileBlobUrl: (
    fileId: string,
    options?: { inline?: boolean; forceProxy?: boolean }
  ) => Promise<{ ok: boolean; url?: string; mode?: 'direct' | 'proxy'; error?: string }>;
  saveProctoringRecording: (payload: {
    quizId: string;
    fileId: string;
    durationSec: number;
    startedAt: string;
    endedAt: string;
    tabSwitchCount: number;
    violations: ProctoringViolationEvent[];
    cameraEnabled: boolean;
    micEnabled: boolean;
    screenEnabled: boolean;
    attemptId?: string;
  }) => Promise<{ ok: boolean; recording?: ProctoringRecording; error?: string }>;
  deleteProctoringRecording: (id: string) => Promise<{ ok: boolean; error?: string }>;
  sendWsMessage: (payload: Record<string, unknown>) => boolean;
  subscribeProctoringWs: (listener: (event: Record<string, unknown>) => void) => () => void;
  submitHomeworkFile: (
    homeworkId: string,
    file: File,
    studentNote?: string
  ) => Promise<boolean>;
  reviewHomeworkSubmission: (params: {
    submissionId: string;
    status: HomeworkSubmissionStatus;
    grade: number | null;
    teacherFeedback?: string;
  }) => Promise<boolean>;
  submitFeedback: (payload: {
    category: FeedbackCategory;
    message: string;
    senderName?: string;
    senderClass?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateFeedbackStatus: (id: string, status: FeedbackStatus) => Promise<boolean>;
  deleteFeedback: (id: string) => Promise<boolean>;
}
