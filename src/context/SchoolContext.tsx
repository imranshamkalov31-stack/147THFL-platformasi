import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
} from 'react';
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
} from '../types/school';
import { INITIAL_PUBLIC_SCHOOL_STATE } from '../data/publicSeed';
import {
  AppLanguage,
  AZ_TRANSLATIONS,
  getCachedTranslationDict,
  loadTranslationDict,
  TranslationDict,
  TranslationKey,
} from '../i18n/translations';
import { sanitizePlainText } from '../utils/sanitize';

const THEME_KEY = 'thfl147_theme_v1';
const LANG_KEY = 'thfl147_lang_v1';
const AUTH_TOKEN_KEY = 'thfl147_auth_token';

function readStoredAuthToken(): string | null {
  try {
    const raw = localStorage.getItem(AUTH_TOKEN_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

interface SchoolContextValue {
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
    questions?: import('../types/school').QuizQuestion[];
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

const SchoolContext = createContext<SchoolContextValue | null>(null);

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getNowDateTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${getTodayStr()} ${h}:${min}`;
}

const MEDAL_POINTS: Record<OlympiadMedal, number> = {
  Qızıl: 50,
  Gümüş: 35,
  Bürünc: 20,
  Fərqlənmə: 10,
};

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SchoolState>(INITIAL_PUBLIC_SCHOOL_STATE);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const initialStoredToken = readStoredAuthToken();
  const authTokenRef = useRef<string | null>(initialStoredToken);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => Boolean(initialStoredToken));

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('thfl147_snow');
      if (saved === 'off') return false;
      if (saved === 'on') return true;
    } catch {
      // ignore
    }
    return true;
  });
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'az' || saved === 'ru' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return 'az';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isAssessmentLockActive, setIsAssessmentLockActive] = useState(false);
  const [activeAssessmentName, setActiveAssessmentName] = useState<string | null>(null);

  const setAssessmentLock = useCallback((locked: boolean, examTitle?: string | null) => {
    setIsAssessmentLockActive(locked);
    setActiveAssessmentName(locked ? examTitle || null : null);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const [langDicts, setLangDicts] = useState<Partial<Record<AppLanguage, TranslationDict>>>(() => {
    const cached = getCachedTranslationDict(lang);
    return cached && lang !== 'az'
      ? { az: AZ_TRANSLATIONS, [lang]: cached }
      : { az: AZ_TRANSLATIONS };
  });

  useEffect(() => {
    if (lang === 'az' || langDicts[lang]) return;
    let active = true;
    void loadTranslationDict(lang).then((dict) => {
      if (!active) return;
      setLangDicts((prev) => (prev[lang] === dict ? prev : { ...prev, [lang]: dict }));
    });
    return () => {
      active = false;
    };
  }, [lang, langDicts]);

  const setLang = useCallback((nextLang: AppLanguage) => {
    setLangState(nextLang);
    if (nextLang !== 'az' && !getCachedTranslationDict(nextLang)) {
      void loadTranslationDict(nextLang).then((dict) => {
        setLangDicts((prev) => (prev[nextLang] === dict ? prev : { ...prev, [nextLang]: dict }));
      });
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return langDicts[lang]?.[key] || AZ_TRANSLATIONS[key] || key;
    },
    [lang, langDicts]
  );

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    return state.users.find((u) => u.id === currentUserId) || null;
  }, [state.users, currentUserId]);
  const currentUserRef = useRef<SchoolUser | null>(currentUser);
  currentUserRef.current = currentUser;
  const stateRef = useRef<SchoolState>(state);
  stateRef.current = state;

  const wsRef = useRef<WebSocket | null>(null);
  const proctorListenersRef = useRef<Set<(event: Record<string, unknown>) => void>>(new Set());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, type: ToastMessage['type'] = 'success') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, type }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const getBearerToken = useCallback(async (): Promise<string | null> => {
    return authTokenRef.current || null;
  }, []);

  const apiRequest = useCallback(
    async <T = Record<string, unknown>>(
      url: string,
      options: { method?: string; body?: unknown; silentError?: boolean } = {}
    ): Promise<T | null> => {
      try {
        const token = await getBearerToken();
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch(url, {
          method: options.method || 'POST',
          headers,
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        });
        const data = (await res.json().catch(() => ({}))) as T & { error?: string };
        if (!res.ok) {
          if (!options.silentError) {
            showToast(data.error || 'Server əməliyyatı tamamlanmadı.', 'error');
          }
          return null;
        }
        return data;
      } catch {
        if (!options.silentError) {
          showToast('Şəbəkə xətası baş verdi.', 'error');
        }
        return null;
      }
    },
    [getBearerToken, showToast]
  );

  const deleteUser = useCallback(
    async (userId: string) => {
      try {
        const res = await apiRequest<{ ok?: boolean; error?: string; state?: SchoolState }>(
          `/api/school/users/${userId}`,
          { method: 'DELETE' }
        );
        if (!res?.ok) {
          showToast(res?.error || 'İstifadəçi silinmədi.', 'error');
          return { ok: false, error: res?.error };
        }
        if (res.state) {
          setState(res.state);
        } else {
          setState((prev) => ({
            ...prev,
            users: prev.users.filter((u) => u.id !== userId),
          }));
        }
        showToast('İstifadəçi sistemdən silindi', 'success');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'İstifadəçi silinərkən xəta baş verdi.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [apiRequest, showToast]
  );

  // Hydrate public homepage data and restore persistent authenticated session on mount
  useEffect(() => {
    let cancelled = false;
    let sessionRestored = false;

    (async () => {
      try {
        const res = await fetch('/api/public/bootstrap');
        const snapshot = res.ok ? ((await res.json()) as Partial<SchoolState>) : null;
        if (!cancelled && !sessionRestored && snapshot) {
          setState((prev) => ({
            ...prev,
            classes: snapshot.classes || prev.classes,
            rooms: (snapshot.rooms || prev.rooms)
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name)),
            bellSchedule: snapshot.bellSchedule || prev.bellSchedule,
            timetables: snapshot.timetables || prev.timetables,
            news: (snapshot.news || prev.news)
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date)),
            honors: snapshot.honors || prev.honors,
            olympiads: snapshot.olympiads || prev.olympiads,
            stemProjects: snapshot.stemProjects || prev.stemProjects,
          }));
        }
      } catch {
        // Fallback smoothly to initial seed if server warming up
      }
    })();

    const storedToken = authTokenRef.current;
    if (storedToken) {
      (async () => {
        const maxAttempts = 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          if (cancelled) return;
          try {
            const res = await fetch('/api/school/state', {
              method: 'GET',
              headers: {
                Authorization: `Bearer ${storedToken}`,
              },
            });
            if (cancelled) return;

            if (res.status === 401 || res.status === 403) {
              authTokenRef.current = null;
              try {
                localStorage.removeItem(AUTH_TOKEN_KEY);
              } catch {
                // ignore
              }
              setCurrentUserId(null);
              setIsAuthChecking(false);
              return;
            }

            if (res.ok) {
              const data = (await res.json().catch(() => ({}))) as {
                user?: SchoolUser;
                state?: SchoolState;
              };
              if (!cancelled && data.user && data.state) {
                sessionRestored = true;
                setState(data.state);
                setCurrentUserId(data.user.id);
                setIsAuthChecking(false);
                return;
              }
            }

            if (attempt < maxAttempts) {
              await new Promise((r) => setTimeout(r, attempt * 1200));
            }
          } catch {
            // Network or cold-start error: preserve token in localStorage and retry
            if (attempt < maxAttempts) {
              await new Promise((r) => setTimeout(r, attempt * 1200));
            }
          }
        }
        if (!cancelled) {
          setIsAuthChecking(false);
        }
      })();
    } else {
      setIsAuthChecking(false);
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Real-time WebSocket connection for instant internal messaging (authenticated handshake)
  useEffect(() => {
    if (!currentUserId) {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
      return;
    }

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
        wsRef.current = ws;

        ws.onopen = () => {
          void getBearerToken().then((token) => {
            if (ws.readyState === WebSocket.OPEN && token) {
              ws.send(JSON.stringify({ type: 'auth', token }));
            } else if (ws.readyState === WebSocket.OPEN) {
              ws.close();
            }
          });
        };

        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data) as {
              type?: string;
              messages?: ChatMessage[];
              message?: ChatMessage;
              senderId?: string;
              recipientId?: string;
            };

            if (payload.type === 'auth:error') {
              disposed = true;
              ws.close();
              return;
            }

            if (payload.type === 'chat:init' && Array.isArray(payload.messages)) {
              setState((prev) => {
                const map = new Map<string, ChatMessage>();
                prev.chatMessages.forEach((m) => map.set(m.id, m));
                payload.messages?.forEach((m) => {
                  map.set(m.id, m);
                });
                return {
                  ...prev,
                  chatMessages: Array.from(map.values()).sort((a, b) =>
                    a.createdAt.localeCompare(b.createdAt)
                  ),
                };
              });
              proctorListenersRef.current.forEach((listener) => {
                try {
                  listener({ type: 'ws:ready' });
                } catch {
                  // ignore listener error
                }
              });
            } else if (payload.type === 'chat:message' && payload.message) {
              const incoming = payload.message;
              let isNew = false;
              setState((prev) => {
                if (prev.chatMessages.some((m) => m.id === incoming.id)) {
                  return prev;
                }
                isNew = true;
                return {
                  ...prev,
                  chatMessages: [...prev.chatMessages, incoming],
                };
              });
              const active = currentUserRef.current;
              if (
                isNew &&
                active &&
                incoming.recipientId === active.id &&
                incoming.senderId !== active.id
              ) {
                showToast(
                  `Yeni mesaj (${incoming.senderName}): ${incoming.text.slice(0, 48)}${
                    incoming.text.length > 48 ? '...' : ''
                  }`,
                  'info'
                );
              }
            } else if (
              payload.type === 'chat:read' &&
              payload.senderId &&
              payload.recipientId
            ) {
              setState((prev) => ({
                ...prev,
                chatMessages: prev.chatMessages.map((m) =>
                  m.senderId === payload.senderId && m.recipientId === payload.recipientId
                    ? { ...m, readByRecipient: true }
                    : m
                ),
              }));
            } else if (payload.type && payload.type.startsWith('proctor:')) {
              const rawPayload = payload as unknown as Record<string, unknown>;
              if (payload.type === 'proctor:recording_saved' && rawPayload.recording) {
                const rec = rawPayload.recording as ProctoringRecording;
                setState((prev) => ({
                  ...prev,
                  proctoringRecordings: [
                    rec,
                    ...(prev.proctoringRecordings || []).filter((r) => r.id !== rec.id),
                  ],
                }));
              } else if (payload.type === 'proctor:recording_deleted' && typeof rawPayload.recordingId === 'string') {
                const delId = rawPayload.recordingId;
                setState((prev) => ({
                  ...prev,
                  proctoringRecordings: (prev.proctoringRecordings || []).filter(
                    (r) => r.id !== delId
                  ),
                }));
              }
              proctorListenersRef.current.forEach((listener) => {
                try {
                  listener(rawPayload);
                } catch {
                  // ignore listener error
                }
              });
            }
          } catch {
            // ignore malformed frame
          }
        };

        ws.onclose = () => {
          if (!disposed) {
            reconnectTimer = setTimeout(connect, 2500);
          }
        };
      } catch {
        // ignore connection errors
      }
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [currentUserId, getBearerToken, showToast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('thfl147_snow', next ? 'on' : 'off');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: SchoolUser;
          state?: SchoolState;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user || !data.state) {
          return {
            ok: false,
            error: data.error || `Giriş uğursuz oldu (HTTP ${res.status}).`,
          };
        }
        authTokenRef.current = data.token;
        try {
          localStorage.setItem(AUTH_TOKEN_KEY, data.token);
        } catch {
          // ignore
        }
        setState(data.state);
        setCurrentUserId(data.user.id);
        setIsAuthChecking(false);
        showToast(`Xoş gəldiniz, ${data.user.fullName}`, 'success');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Serverə qoşularkən xəta baş verdi.' };
      }
    },
    [showToast]
  );

  const quickLogin = useCallback(
    async (role: UserRole): Promise<boolean> => {
      if (import.meta.env.VITE_ENABLE_DEMO_LOGIN !== 'true') {
        showToast('Demo giriş bu mühitdə deaktiv edilib.', 'error');
        return false;
      }
      try {
        const res = await fetch('/api/auth/demo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: SchoolUser;
          state?: SchoolState;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user || !data.state) {
          showToast(data.error || 'Demo giriş uğursuz oldu.', 'error');
          return false;
        }
        authTokenRef.current = data.token;
        try {
          localStorage.setItem(AUTH_TOKEN_KEY, data.token);
        } catch {
          // ignore
        }
        setState(data.state);
        setCurrentUserId(data.user.id);
        setIsAuthChecking(false);
        showToast(`${data.user.fullName} hesabına daxil olundu`, 'success');
        return true;
      } catch {
        showToast('Serverə qoşularkən xəta baş verdi.', 'error');
        return false;
      }
    },
    [showToast]
  );

  const logout = useCallback(() => {
    authTokenRef.current = null;
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch {
      // ignore
    }
    setCurrentUserId(null);
    setIsAuthChecking(false);

    // Close active WebSocket connection immediately
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    // Clear portal view keys from sessionStorage
    try {
      sessionStorage.removeItem('thfl147_view');
      sessionStorage.removeItem('thfl147_public_page');
    } catch {
      // ignore
    }

    // Reset all private arrays in memory so zero user data remains after sign-out
    setState((prev) => ({
      ...prev,
      users: [],
      grades: [],
      attendance: [],
      homeworks: [],
      homeworkSubmissions: [],
      exams: [],
      library: [],
      messages: [],
      chatMessages: [],
      notifications: [],
      quizzes: [],
      quizAttempts: [],
      approvalRequests: [],
      substitutions: [],
      roomBookings: [],
      disciplineRecords: [],
      directorAppointments: [],
      auditLogs: [],
      feedbacks: [],
    }));

    showToast('Çıxış edildi', 'info');
  }, [showToast]);

  const addDailyGrade = useCallback(
    (
      studentId: string,
      classId: string,
      subject: string,
      value: number | null,
      note?: string,
      options?: { date?: string; period?: number }
    ) => {
      const cleanNote = note?.trim() || undefined;
      if (value === null && !cleanNote) {
        showToast('Qiymət və ya yazı qeydi daxil edin', 'warning');
        return;
      }
      const targetDate = options?.date || getTodayStr();
      const targetPeriod = options?.period;
      const label =
        value !== null && cleanNote
          ? `"${value}" (${cleanNote})`
          : value !== null
          ? `"${value}"`
          : `"${cleanNote}"`;

      setState((prev) => {
        const existingIdx = prev.grades.findIndex(
          (g) => g.studentId === studentId && g.subject === subject
        );
        const newDaily = {
          id: `dg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          date: targetDate,
          value,
          ...(cleanNote ? { note: cleanNote } : {}),
          ...(typeof targetPeriod === 'number' ? { period: targetPeriod } : {}),
        };
        const updatedGrades = [...prev.grades];
        if (existingIdx >= 0) {
          updatedGrades[existingIdx] = {
            ...updatedGrades[existingIdx],
            dailyGrades: [...updatedGrades[existingIdx].dailyGrades, newDaily],
          };
        } else {
          updatedGrades.push({
            id: `gr_${Date.now()}`,
            studentId,
            classId,
            subject,
            dailyGrades: [newDaily],
            ksq: [],
            bsq: null,
          });
        }
        const student = prev.users.find((u) => u.id === studentId);
        const newNotifications = [...prev.notifications];
        newNotifications.unshift({
          id: `not_${Date.now()}`,
          targetRole: 'student',
          targetUserId: studentId,
          title: 'Yeni gündəlik qiymət',
          message: `${subject} fənnindən (${targetDate}) ${label} gündəliyə əlavə edildi.`,
          date: getNowDateTimeStr(),
          read: false,
        });
        prev.users
          .filter(
            (u) =>
              u.role === 'parent' &&
              (u.childIds?.includes(studentId) || student?.parentId === u.id)
          )
          .forEach((parent) => {
            newNotifications.unshift({
              id: `not_p_${Date.now()}_${parent.id}`,
              targetRole: 'parent',
              targetUserId: parent.id,
              title: `${student?.fullName || 'Övladınız'} — Yeni gündəlik qeyd`,
              message: `${subject} fənnindən (${targetDate}) ${label} qeydə alındı.`,
              date: getNowDateTimeStr(),
              read: false,
            });
          });
        return {
          ...prev,
          grades: updatedGrades,
          notifications: newNotifications,
        };
      });
      void apiRequest<{
        ok?: boolean;
        gradeRecord?: GradeRecord;
        notifications?: NotificationItem[];
      }>('/api/school/grades/daily', {
        body: {
          studentId,
          classId,
          subject,
          value,
          note: cleanNote,
          date: targetDate,
          period: targetPeriod,
        },
      }).then((res) => {
        if (res?.gradeRecord) {
          setState((prev) => {
            const exists = prev.grades.some((g) => g.id === res.gradeRecord!.id);
            if (exists) {
              return {
                ...prev,
                grades: prev.grades.map((g) =>
                  g.id === res.gradeRecord!.id ? res.gradeRecord! : g
                ),
              };
            }
            return {
              ...prev,
              grades: prev.grades.map((g) =>
                g.studentId === studentId && g.subject === subject ? res.gradeRecord! : g
              ),
            };
          });
        }
      });
      showToast('Gündəlik qeydi yadda saxlandı', 'success');
    },
    [apiRequest, showToast]
  );

  const updateDailyGrade = useCallback(
    (
      gradeRecordId: string,
      dailyGradeId: string,
      updates: { value: number | null; note?: string; period?: number }
    ) => {
      const cleanNote = updates.note?.trim() || undefined;
      if (updates.value === null && !cleanNote) {
        showToast('Qiymət və ya yazı qeydi boş ola bilməz', 'warning');
        return;
      }
      setState((prev) => ({
        ...prev,
        grades: prev.grades.map((g) =>
          g.id === gradeRecordId
            ? {
                ...g,
                dailyGrades: g.dailyGrades.map((dg) =>
                  dg.id === dailyGradeId
                    ? {
                        ...dg,
                        value: updates.value,
                        note: cleanNote,
                        ...(updates.period !== undefined ? { period: updates.period } : {}),
                      }
                    : dg
                ),
              }
            : g
        ),
      }));
      void apiRequest<{ ok?: boolean; gradeRecord?: GradeRecord }>(
        `/api/school/grades/daily/${encodeURIComponent(gradeRecordId)}/${encodeURIComponent(dailyGradeId)}`,
        {
          method: 'PATCH',
          body: {
            value: updates.value,
            note: cleanNote,
            period: updates.period,
          },
        }
      ).then((res) => {
        if (res?.gradeRecord) {
          setState((prev) => ({
            ...prev,
            grades: prev.grades.map((g) =>
              g.id === res.gradeRecord!.id ? res.gradeRecord! : g
            ),
          }));
        }
      });
      showToast('Gündəlik qeydi yeniləndi', 'success');
    },
    [apiRequest, showToast]
  );

  const deleteDailyGrade = useCallback(
    (gradeRecordId: string, dailyGradeId: string) => {
      setState((prev) => ({
        ...prev,
        grades: prev.grades.map((g) =>
          g.id === gradeRecordId
            ? {
                ...g,
                dailyGrades: g.dailyGrades.filter((dg) => dg.id !== dailyGradeId),
              }
            : g
        ),
      }));
      void apiRequest<{ ok?: boolean; gradeRecord?: GradeRecord }>(
        `/api/school/grades/daily/${encodeURIComponent(gradeRecordId)}/${encodeURIComponent(dailyGradeId)}`,
        { method: 'DELETE' }
      ).then((res) => {
        if (res?.gradeRecord) {
          setState((prev) => ({
            ...prev,
            grades: prev.grades.map((g) =>
              g.id === res.gradeRecord!.id ? res.gradeRecord! : g
            ),
          }));
        }
      });
      showToast('Gündəlik qeydi silindi', 'info');
    },
    [apiRequest, showToast]
  );

  const updateKsqBsq = useCallback(
    (
      studentId: string,
      classId: string,
      subject: string,
      ksq: number[],
      bsq: number | null
    ) => {
      setState((prev) => {
        const existingIdx = prev.grades.findIndex(
          (g) => g.studentId === studentId && g.subject === subject
        );
        const updatedGrades = [...prev.grades];
        if (existingIdx >= 0) {
          updatedGrades[existingIdx] = {
            ...updatedGrades[existingIdx],
            ksq,
            bsq,
          };
        } else {
          updatedGrades.push({
            id: `gr_${Date.now()}`,
            studentId,
            classId,
            subject,
            dailyGrades: [],
            ksq,
            bsq,
          });
        }
        return {
          ...prev,
          grades: updatedGrades,
        };
      });
      void apiRequest<{ ok?: boolean; gradeRecord?: GradeRecord }>(
        '/api/school/grades/ksq-bsq',
        {
          body: { studentId, classId, subject, ksq, bsq },
        }
      );
      showToast('KSQ / BSQ balları yeniləndi', 'success');
    },
    [apiRequest, showToast]
  );

  const saveAttendanceBatch = useCallback(
    (
      classId: string,
      date: string,
      period: number,
      subject: string,
      entries: { studentId: string; status: AttendanceStatus; reason?: string }[]
    ) => {
      setState((prev) => {
        const filtered = prev.attendance.filter(
          (a) => !(a.classId === classId && a.date === date && a.period === period)
        );
        const added = entries.map((e, idx) => ({
          id: `att_${Date.now()}_${idx}`,
          studentId: e.studentId,
          classId,
          date,
          period,
          subject,
          status: e.status,
          reason: e.reason,
        }));
        return {
          ...prev,
          attendance: [...added, ...filtered],
        };
      });
      void apiRequest<{ ok?: boolean; added?: AttendanceRecord[] }>(
        '/api/school/attendance/batch',
        {
          body: { classId, date, period, subject, entries },
        }
      );
      showToast('Davamiyyət yadda saxlandı', 'success');
    },
    [apiRequest, showToast]
  );

  const addHomework = useCallback(
    (hw: Omit<HomeworkItem, 'id' | 'completedByStudentIds'>) => {
      const tempId = `hw_${Date.now()}`;
      setState((prev) => {
        const newHw: HomeworkItem = {
          ...hw,
          id: tempId,
          completedByStudentIds: [],
        };
        const classStudents = prev.users.filter(
          (u) => u.role === 'student' && u.classId === hw.classId
        );
        const addedNotifs = classStudents.map((st, idx) => ({
          id: `not_hw_${Date.now()}_${idx}`,
          targetRole: 'student' as const,
          targetUserId: st.id,
          title: `Yeni ev tapşırığı: ${hw.subject}`,
          message: `"${hw.title}" — Son təhvil: ${hw.dueDate}`,
          date: getNowDateTimeStr(),
          read: false,
        }));
        return {
          ...prev,
          homeworks: [newHw, ...prev.homeworks],
          notifications: [...addedNotifs, ...prev.notifications],
        };
      });
      void apiRequest<{
        homework?: HomeworkItem;
        notifications?: NotificationItem[];
      }>('/api/school/homeworks', { body: hw }).then((res) => {
        if (res?.homework) {
          setState((prev) => ({
            ...prev,
            homeworks: prev.homeworks.map((h) => (h.id === tempId ? res.homework! : h)),
          }));
        }
      });
      showToast('Ev tapşırığı əlavə edildi', 'success');
    },
    [apiRequest, showToast]
  );

  const toggleHomeworkComplete = useCallback(
    (homeworkId: string, studentId: string) => {
      setState((prev) => ({
        ...prev,
        homeworks: prev.homeworks.map((hw) => {
          if (hw.id !== homeworkId) return hw;
          const exists = hw.completedByStudentIds.includes(studentId);
          return {
            ...hw,
            completedByStudentIds: exists
              ? hw.completedByStudentIds.filter((id) => id !== studentId)
              : [...hw.completedByStudentIds, studentId],
          };
        }),
      }));
      void apiRequest<{ ok?: boolean; completedByStudentIds?: string[] }>(
        '/api/school/homeworks/toggle',
        {
          body: { homeworkId, studentId },
        }
      );
      showToast('Tapşırıq statusu yeniləndi', 'info');
    },
    [apiRequest, showToast]
  );

  const addExam = useCallback(
    (exam: Omit<ExamItem, 'id'>) => {
      const tempId = `ex_${Date.now()}`;
      setState((prev) => {
        const newExam: ExamItem = {
          ...exam,
          id: tempId,
        };
        const classStudents = prev.users.filter(
          (u) => u.role === 'student' && u.classId === exam.classId
        );
        const addedNotifs = classStudents.map((st, idx) => ({
          id: `not_ex_${Date.now()}_${idx}`,
          targetRole: 'student' as const,
          targetUserId: st.id,
          title: `${exam.type} imtahanı təyin edildi`,
          message: `${exam.subject} — ${exam.date} saat ${exam.time} (Otaq ${exam.room})`,
          date: getNowDateTimeStr(),
          read: false,
        }));
        return {
          ...prev,
          exams: [newExam, ...prev.exams],
          notifications: [...addedNotifs, ...prev.notifications],
        };
      });
      void apiRequest<{ exam?: ExamItem }>('/api/school/exams', { body: exam }).then((res) => {
        if (res?.exam) {
          setState((prev) => ({
            ...prev,
            exams: prev.exams.map((e) => (e.id === tempId ? res.exam! : e)),
          }));
        }
      });
      showToast('İmtahan cədvələ əlavə edildi', 'success');
    },
    [apiRequest, showToast]
  );

  const sendParentMessage = useCallback(
    (msg: Omit<ParentMessage, 'id' | 'createdAt' | 'status'>) => {
      const tempId = `msg_${Date.now()}`;
      setState((prev) => {
        const newMsg: ParentMessage = {
          ...msg,
          id: tempId,
          createdAt: getNowDateTimeStr(),
          status: 'Gözləmədə',
        };
        const newNotif = {
          id: `not_msg_${Date.now()}`,
          targetRole: 'teacher' as const,
          targetUserId: msg.recipientTeacherId,
          title: `Yeni valideyn müraciəti (${msg.type})`,
          message: `${msg.parentName} (${msg.studentName}): ${msg.subject}`,
          date: getNowDateTimeStr(),
          read: false,
        };
        return {
          ...prev,
          messages: [newMsg, ...prev.messages],
          notifications: [newNotif, ...prev.notifications],
        };
      });
      void apiRequest<{ message?: ParentMessage }>('/api/school/parent-messages', {
        body: msg,
      }).then((res) => {
        if (res?.message) {
          setState((prev) => ({
            ...prev,
            messages: prev.messages.map((m) => (m.id === tempId ? res.message! : m)),
          }));
        }
      });
      showToast('Müraciətiniz müəllimə göndərildi', 'success');
    },
    [apiRequest, showToast]
  );

  const replyParentMessage = useCallback(
    (messageId: string, reply: string, newStatus: ParentMessage['status']) => {
      setState((prev) => {
        const msg = prev.messages.find((m) => m.id === messageId);
        const updatedMessages = prev.messages.map((m) =>
          m.id === messageId ? { ...m, reply, status: newStatus } : m
        );
        const newNotifs = [...prev.notifications];
        if (msg) {
          newNotifs.unshift({
            id: `not_rep_${Date.now()}`,
            targetRole: 'parent',
            targetUserId: msg.parentId,
            title: 'Müraciətinizə cavab verildi',
            message: `${msg.recipientName}: "${reply.slice(0, 70)}..."`,
            date: getNowDateTimeStr(),
            read: false,
          });
        }
        return {
          ...prev,
          messages: updatedMessages,
          notifications: newNotifs,
        };
      });
      void apiRequest('/api/school/parent-messages/reply', {
        body: { messageId, reply, status: newStatus },
      });
      showToast('Cavab göndərildi və status yeniləndi', 'success');
    },
    [apiRequest, showToast]
  );

  const sendBroadcastToParents = useCallback(
    (classId: string, title: string, message: string) => {
      setState((prev) => {
        const studentIds = prev.users
          .filter((u) => u.role === 'student' && u.classId === classId)
          .map((s) => s.id);
        const parents = prev.users.filter(
          (u) => u.role === 'parent' && u.childIds?.some((cid) => studentIds.includes(cid))
        );
        const newNotifs = parents.map((p, idx) => ({
          id: `not_br_${Date.now()}_${idx}`,
          targetRole: 'parent' as const,
          targetUserId: p.id,
          title,
          message,
          date: getNowDateTimeStr(),
          read: false,
        }));
        return {
          ...prev,
          notifications: [...newNotifs, ...prev.notifications],
        };
      });
      void apiRequest<{ ok?: boolean; notifications?: NotificationItem[] }>(
        '/api/school/notifications/broadcast',
        {
          body: { classId, title, message },
        }
      );
      showToast('Sinif valideynlərinə bildiriş göndərildi', 'success');
    },
    [apiRequest, showToast]
  );

  const sendRiskAlertToParent = useCallback(
    (studentId: string, reasons: string[]) => {
      setState((prev) => {
        const student = prev.users.find((u) => u.id === studentId);
        const parents = prev.users.filter(
          (u) => u.role === 'parent' && u.childIds?.includes(studentId)
        );
        const messageText = `${
          currentUserRef.current?.fullName || 'Müəllim'
        } tərəfindən xəbərdarlıq: ${reasons.join('; ')}`;
        const created =
          parents.length > 0
            ? parents.map((p, idx) => ({
                id: `not_risk_${Date.now()}_${idx}`,
                targetRole: 'parent' as const,
                targetUserId: p.id,
                title: `Erkən risk radarı: ${student?.fullName || ''}`,
                message: messageText,
                date: getNowDateTimeStr(),
                read: false,
              }))
            : [
                {
                  id: `not_risk_st_${Date.now()}`,
                  targetRole: 'student' as const,
                  targetUserId: studentId,
                  title: `Erkən risk radarı: ${student?.fullName || ''}`,
                  message: messageText,
                  date: getNowDateTimeStr(),
                  read: false,
                },
              ];
        return {
          ...prev,
          notifications: [...created, ...prev.notifications],
        };
      });
      void apiRequest<{ ok?: boolean; notifications?: NotificationItem[] }>(
        '/api/school/notifications/risk-alert',
        {
          body: { studentId, reasons },
        }
      );
      showToast('Valideynə rəsmi risk xəbərdarlığı göndərildi', 'success');
    },
    [apiRequest, showToast]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
      void apiRequest('/api/school/notifications/read', {
        body: { id },
        silentError: true,
      });
    },
    [apiRequest]
  );

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    void apiRequest('/api/school/notifications/read', {
      body: {},
      silentError: true,
    });
  }, [apiRequest]);

  const createUser = useCallback(
    async (user: Omit<SchoolUser, 'id'> & { parentId?: string }) => {
      const exists = state.users.some(
        (u) => u.email.toLowerCase() === user.email.trim().toLowerCase()
      );
      if (exists) {
        return { ok: false, error: 'Bu e-poçt ünvanı ilə artıq istifadəçi mövcuddur.' };
      }
      const res = await apiRequest<{ user?: SchoolUser; state?: SchoolState }>('/api/school/users', { body: user });
      if (!res?.user) {
        return { ok: false, error: 'İstifadəçi yaradılmadı.' };
      }
      if (res.state) {
        setState(res.state);
      } else {
        setState((prev) => {
          const createdUser: SchoolUser = user.parentId
            ? { ...res.user!, parentId: user.parentId }
            : res.user!;
          let updatedUsers = [createdUser, ...prev.users];
          if (user.parentId) {
            updatedUsers = updatedUsers.map((u) => {
              if (u.id === user.parentId) {
                const currentChildIds = Array.isArray(u.childIds) ? u.childIds : [];
                if (!currentChildIds.includes(res.user!.id)) {
                  return { ...u, childIds: [...currentChildIds, res.user!.id] };
                }
              }
              return u;
            });
          }
          return {
            ...prev,
            users: updatedUsers,
          };
        });
      }
      showToast(`${res.user.fullName} hesabı yaradıldı`, 'success');
      return { ok: true };
    },
    [state.users, apiRequest, showToast]
  );

  const updateUser = useCallback(
    async (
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
    ): Promise<{ ok: boolean; error?: string }> => {
      const res = await apiRequest<{
        ok?: boolean;
        user?: SchoolUser;
        state?: SchoolState;
        error?: string;
      }>(`/api/school/users/${userId}`, {
        method: 'PATCH',
        body: updates,
      });
      if (!res?.ok) {
        return { ok: false, error: res?.error || 'İstifadəçi yenilənmədi.' };
      }
      if (res.state) {
        setState(res.state);
      }
      showToast(
        `${res.user?.fullName || 'İstifadəçi'} məlumatları yeniləndi`,
        'success'
      );
      return { ok: true };
    },
    [apiRequest, showToast]
  );

  const bulkImportStudents = useCallback(
    (rows: { fullName: string; email: string; className: string; password?: string }[]) => {
      let addedCount = 0;
      setState((prev) => {
        const existingEmails = new Set(prev.users.map((u) => u.email.toLowerCase()));
        const newUsers: SchoolUser[] = [];
        rows.forEach((row, idx) => {
          const email = row.email.trim().toLowerCase();
          if (!email || !row.fullName.trim() || existingEmails.has(email)) return;
          const matchedClass =
            prev.classes.find(
              (c) => c.name.toLowerCase() === row.className.trim().toLowerCase()
            ) || prev.classes[0];
          existingEmails.add(email);
          addedCount++;
          newUsers.push({
            id: `u_student_bulk_${Date.now()}_${idx}`,
            fullName: row.fullName.trim(),
            email,
            password: '',
            role: 'student',
            classId: matchedClass?.id,
          });
        });
        return {
          ...prev,
          users: [...newUsers, ...prev.users],
        };
      });
      if (addedCount > 0) {
        void apiRequest<{ users?: SchoolUser[] }>('/api/school/users/bulk', {
          body: { rows },
        }).then((res) => {
          if (res?.users) {
            void apiRequest<{ state?: SchoolState }>('/api/school/state', {
              method: 'GET',
              silentError: true,
            }).then((full) => {
              if (full?.state) setState(full.state);
            });
          }
        });
        showToast(`${addedCount} şagird hesabı toplu əlavə edildi`, 'success');
      } else {
        showToast('Yeni şagird əlavə edilmədi (e-poçtlar mövcud və ya boşdur)', 'warning');
      }
      return addedCount;
    },
    [apiRequest, showToast]
  );

  const resetUserPassword = useCallback(
    async (
      userId: string,
      newPassword: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiRequest<{ ok?: boolean; error?: string }>(
          '/api/school/users/reset-password',
          {
            body: { userId, newPassword },
          }
        );
        if (res && res.ok !== false) {
          showToast('İstifadəçi şifrəsi yeniləndi', 'success');
          return { ok: true };
        }
        const errMsg = res?.error || 'Şifrə yenilənmədi.';
        showToast(errMsg, 'error');
        return { ok: false, error: errMsg };
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Şifrə yenilənmədi.';
        showToast(errMsg, 'error');
        return { ok: false, error: errMsg };
      }
    },
    [apiRequest, showToast]
  );

  const changeOwnPassword = useCallback(
    async (
      currentPassword: string,
      newPassword: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const token = await getBearerToken();
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch('/api/auth/change-password', {
          method: 'POST',
          headers,
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Şifrə dəyişdirilmədi.' };
        }
        showToast('Şifrəniz yeniləndi', 'success');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Serverə qoşularkən xəta baş verdi.' };
      }
    },
    [getBearerToken, showToast]
  );

  const createClass = useCallback(
    (name: string, gradeLevel: number, section: SectionType, room: string) => {
      const id = `${name.replace(/\s+/g, '_')}_${Date.now().toString().slice(-4)}`;
      const newClass: SchoolClass = {
        id,
        name: name.trim(),
        gradeLevel,
        section,
        room: room.trim() || '101',
      };
      setState((prev) => ({
        ...prev,
        classes: [...prev.classes, newClass],
      }));
      void apiRequest<{ classItem?: SchoolClass }>('/api/school/classes', {
        body: { name, gradeLevel, section, room },
      }).then((res) => {
        if (res?.classItem) {
          setState((prev) => ({
            ...prev,
            classes: prev.classes.map((c) => (c.id === id ? res.classItem! : c)),
          }));
        }
      });
      showToast(`${newClass.name} sinfi yaradıldı`, 'success');
    },
    [apiRequest, showToast]
  );

  const createClassWithDetails = useCallback(
    async (params: {
      name: string;
      gradeLevel: number;
      section: SectionType;
      room: string;
      homeroomTeacherId?: string;
      subjectTeacherIds?: string[];
      students?: { fullName: string; email: string; password?: string }[];
    }) => {
      try {
        const res = await apiRequest<{ ok?: boolean; error?: string; classItem?: SchoolClass; state?: SchoolState }>(
          '/api/school/classes/advanced',
          { body: params }
        );
        if (!res?.ok) {
          return { ok: false, error: res?.error || 'Sinif yaradılmadı.' };
        }
        if (res.state) {
          setState(res.state);
        } else {
          const full = await apiRequest<{ state?: SchoolState }>('/api/school/state', { method: 'GET', silentError: true });
          if (full?.state) setState(full.state);
        }
        showToast(`${params.name} sinfi yaradıldı`, 'success');
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Sinif yaradılarkən xəta baş verdi.';
        return { ok: false, error: msg };
      }
    },
    [apiRequest, showToast]
  );

  const updateTimetableSlot = useCallback(
    (slot: Omit<TimetableSlot, 'id'> & { id?: string }) => {
      setState((prev) => {
        const existingIdx = prev.timetables.findIndex(
          (t) =>
            t.classId === slot.classId && t.day === slot.day && t.period === slot.period
        );
        const updated = [...prev.timetables];
        if (existingIdx >= 0) {
          updated[existingIdx] = {
            ...updated[existingIdx],
            subject: slot.subject,
            teacherName: slot.teacherName,
            room: slot.room,
          };
        } else {
          updated.push({
            id: slot.id || `tt_${Date.now()}`,
            classId: slot.classId,
            day: slot.day,
            period: slot.period,
            subject: slot.subject,
            teacherName: slot.teacherName,
            room: slot.room,
          });
        }
        return {
          ...prev,
          timetables: updated,
        };
      });
      void apiRequest('/api/school/timetable', { body: slot });
      showToast('Dərs cədvəli yeniləndi', 'success');
    },
    [apiRequest, showToast]
  );

  const updateBellSchedule = useCallback(
    (slots: BellSlot[]) => {
      setState((prev) => ({
        ...prev,
        bellSchedule: [...slots].sort((a, b) => a.period - b.period),
      }));
      void apiRequest('/api/school/bell-schedule', { body: { slots } });
      showToast('Zəng cədvəli yeniləndi', 'success');
    },
    [apiRequest, showToast]
  );

  const addNewsItem = useCallback(
    (item: Omit<NewsItem, 'id'>) => {
      const tempId = `news_${Date.now()}`;
      setState((prev) => ({
        ...prev,
        news: [{ ...item, id: tempId }, ...prev.news],
      }));
      void apiRequest<{ item?: NewsItem }>('/api/school/news', { body: item }).then((res) => {
        if (res?.item) {
          setState((prev) => ({
            ...prev,
            news: prev.news.map((n) => (n.id === tempId ? res.item! : n)),
          }));
        }
      });
      showToast('Yeni yazı dərc edildi', 'success');
    },
    [apiRequest, showToast]
  );

  const updateNewsItem = useCallback(
    (item: NewsItem) => {
      setState((prev) => ({
        ...prev,
        news: prev.news.map((n) => (n.id === item.id ? item : n)),
      }));
      void apiRequest<{ item?: NewsItem }>(`/api/school/news/${encodeURIComponent(item.id)}`, {
        method: 'PUT',
        body: item,
      });
      showToast('Yazı yeniləndi', 'success');
    },
    [apiRequest, showToast]
  );

  const deleteNewsItem = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        news: prev.news.filter((n) => n.id !== id),
      }));
      void apiRequest(`/api/school/news/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      showToast('Yazı silindi', 'info');
    },
    [apiRequest, showToast]
  );

  const unreadChatCount = useMemo(() => {
    if (!currentUser) return 0;
    return state.chatMessages.filter(
      (m) => m.recipientId === currentUser.id && !m.readByRecipient
    ).length;
  }, [state.chatMessages, currentUser]);

  const sendChatMessage = useCallback(
    (recipientId: string, text: string, studentName?: string) => {
      const sender = currentUserRef.current;
      const cleanText = sanitizePlainText(text, { maxLength: 2000, multiline: true });
      if (!sender || !cleanText) return;
      const recipient = state.users.find((u) => u.id === recipientId);
      if (!recipient) return;

      const msg: ChatMessage = {
        id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: sender.id,
        senderName: sender.fullName,
        senderRole: sender.role,
        recipientId: recipient.id,
        recipientName: recipient.fullName,
        studentName: studentName ? sanitizePlainText(studentName, { maxLength: 140 }) : undefined,
        text: cleanText,
        createdAt: getNowDateTimeStr(),
        readByRecipient: false,
      };

      setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, msg],
      }));

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'chat:send', message: msg }));
      }
      showToast('Mesaj göndərildi', 'success');
    },
    [state.users, showToast]
  );

  const markConversationRead = useCallback((otherUserId: string) => {
    const active = currentUserRef.current;
    if (!active) return;

    setState((prev) => {
      const hasUnread = prev.chatMessages.some(
        (m) =>
          m.senderId === otherUserId &&
          m.recipientId === active.id &&
          !m.readByRecipient
      );
      if (!hasUnread) return prev;
      return {
        ...prev,
        chatMessages: prev.chatMessages.map((m) =>
          m.senderId === otherUserId && m.recipientId === active.id
            ? { ...m, readByRecipient: true }
            : m
        ),
      };
    });

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'chat:markRead',
          senderId: otherUserId,
          recipientId: active.id,
        })
      );
    }
  }, []);

  const createOnlineQuiz = useCallback(
    (quiz: Omit<OnlineQuiz, 'id' | 'createdAt'>) => {
      const tempId = `quiz_${Date.now()}`;
      const newQuiz: OnlineQuiz = {
        ...quiz,
        id: tempId,
        createdAt: getTodayStr(),
      };
      setState((prev) => {
        const students = prev.users.filter(
          (u) => u.role === 'student' && u.classId === quiz.classId
        );
        const newNotifs = students.map((st, idx) => ({
          id: `not_quiz_${Date.now()}_${idx}`,
          targetRole: 'student' as const,
          targetUserId: st.id,
          title: `Yeni imtahan: ${quiz.subject}`,
          message: `"${quiz.title}" (${quiz.questions.length} sual, ${quiz.durationMinutes} dəq) imtahanlar bölməsinə əlavə edildi.`,
          date: getNowDateTimeStr(),
          read: false,
        }));
        return {
          ...prev,
          quizzes: [newQuiz, ...prev.quizzes],
          notifications: [...newNotifs, ...prev.notifications],
        };
      });
      void apiRequest<{ quiz?: OnlineQuiz }>('/api/school/quizzes', { body: quiz }).then(
        (res) => {
          if (res?.quiz) {
            setState((prev) => ({
              ...prev,
              quizzes: prev.quizzes.map((q) => (q.id === tempId ? res.quiz! : q)),
            }));
          }
        }
      );
      showToast('Yeni imtahan dərc edildi', 'success');
    },
    [apiRequest, showToast]
  );

  const verifyQuizPin = useCallback(
    async (
      quizId: string,
      pin: string
    ): Promise<{ ok: boolean; quiz?: OnlineQuiz; error?: string }> => {
      try {
        const token = await getBearerToken();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch('/api/school/quizzes/verify-pin', {
          method: 'POST',
          headers,
          body: JSON.stringify({ quizId, pin: sanitizePlainText(pin, { maxLength: 16 }) }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          quiz?: OnlineQuiz;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || t('kioskPinError') };
        }
        return { ok: true, quiz: data.quiz };
      } catch {
        return { ok: false, error: 'Şəbəkə xətası baş verdi.' };
      }
    },
    [getBearerToken, t]
  );

  const startQuizSession = useCallback(
    async (quizId: string): Promise<void> => {
      await apiRequest('/api/school/quizzes/start', {
        body: { quizId },
        silentError: true,
      });
    },
    [apiRequest]
  );

  const fetchQuizReview = useCallback(
    async (quizId: string): Promise<OnlineQuiz | null> => {
      const res = await apiRequest<{ quiz?: OnlineQuiz }>(
        `/api/school/quizzes/${encodeURIComponent(quizId)}/review`,
        { method: 'GET' }
      );
      return res?.quiz || null;
    },
    [apiRequest]
  );

  const submitQuizAttempt = useCallback(
    async (
      quizId: string,
      answers: Record<string, number>,
      options?: {
        openAnswers?: Record<string, string>;
        kioskUsed?: boolean;
        tabSwitchCount?: number;
      }
    ): Promise<{ attempt: QuizAttempt; gradedQuiz?: OnlineQuiz } | null> => {
      const active = currentUserRef.current;
      if (!active) return null;

      const res = await apiRequest<{
        attempt?: QuizAttempt;
        gradedQuiz?: OnlineQuiz;
        gradeRecord?: import('../types/school').GradeRecord;
        notification?: import('../types/school').NotificationItem;
      }>('/api/school/quizzes/attempt', {
        body: {
          quizId,
          answers,
          openAnswers: options?.openAnswers,
          kioskUsed: Boolean(options?.kioskUsed),
          tabSwitchCount: options?.tabSwitchCount ?? 0,
        },
      });

      if (!res?.attempt) {
        return null;
      }

      const serverAttempt = res.attempt;
      setState((prev) => {
        let updatedGrades = prev.grades;
        if (res.gradeRecord) {
          const idx = prev.grades.findIndex((g) => g.id === res.gradeRecord!.id);
          if (idx >= 0) {
            updatedGrades = [...prev.grades];
            updatedGrades[idx] = res.gradeRecord;
          } else {
            updatedGrades = [...prev.grades, res.gradeRecord];
          }
        }
        return {
          ...prev,
          quizAttempts: [serverAttempt, ...prev.quizAttempts],
          grades: updatedGrades,
          notifications: res.notification
            ? [res.notification, ...prev.notifications]
            : prev.notifications,
        };
      });

      const assessmentType = serverAttempt.assessmentType || 'Practice';
      showToast(
        serverAttempt.pendingManualReview
          ? 'Test göndərildi. Açıq suallar yoxlanıldıqdan sonra yekun bal görünəcək.'
          : serverAttempt.syncedToJournal
          ? `${assessmentType} tamamlandı: ${serverAttempt.percentage}% (${serverAttempt.grade5}) — Jurnala yazıldı`
          : `Test tamamlandı: ${serverAttempt.percentage}% (Qiymət: ${serverAttempt.grade5})`,
        'success'
      );

      return { attempt: serverAttempt, gradedQuiz: res.gradedQuiz };
    },
    [apiRequest, showToast]
  );

  const gradeQuizAttempt = useCallback(
    async (params: {
      attemptId: string;
      openScores: Record<string, number>;
      openFeedback: Record<string, string>;
    }): Promise<QuizAttempt | null> => {
      const res = await apiRequest<{
        attempt?: QuizAttempt;
        gradeRecord?: import('../types/school').GradeRecord;
        notification?: import('../types/school').NotificationItem;
      }>(`/api/school/quiz-attempts/${encodeURIComponent(params.attemptId)}/grade`, {
        method: 'PUT',
        body: {
          openScores: params.openScores,
          openFeedback: params.openFeedback,
        },
      });
      if (!res?.attempt) return null;

      const updatedAttempt = res.attempt;
      setState((prev) => {
        let updatedGrades = prev.grades;
        if (res.gradeRecord) {
          const idx = prev.grades.findIndex((g) => g.id === res.gradeRecord!.id);
          if (idx >= 0) {
            updatedGrades = [...prev.grades];
            updatedGrades[idx] = res.gradeRecord;
          } else {
            updatedGrades = [...prev.grades, res.gradeRecord];
          }
        }
        return {
          ...prev,
          quizAttempts: prev.quizAttempts.map((a) =>
            a.id === updatedAttempt.id ? updatedAttempt : a
          ),
          grades: updatedGrades,
          notifications: res.notification
            ? [res.notification, ...prev.notifications]
            : prev.notifications,
        };
      });
      showToast(
        `Yoxlama təsdiqləndi: ${updatedAttempt.percentage}% (${updatedAttempt.grade5})`,
        'success'
      );
      return updatedAttempt;
    },
    [apiRequest, showToast]
  );

  const addOlympiadEntry = useCallback(
    (payload: {
      studentId: string;
      subject: string;
      competition: string;
      level?: 'Respublika' | 'Beynəlxalq' | 'Şəhər';
      medal: OlympiadMedal;
      mentorTeacher?: string;
      date?: string;
    }) => {
      const active = currentUserRef.current;
      const student = state.users.find((u) => u.id === payload.studentId);
      const cls = state.classes.find((c) => c.id === student?.classId);
      const tempId = `oly_${Date.now()}`;
      const newEntry: OlympiadEntry = {
        id: tempId,
        studentId: payload.studentId,
        studentName: student?.fullName || 'Şagird',
        classId: student?.classId || '10A_Az',
        className: cls?.name || '10A Az',
        subject: payload.subject.trim(),
        competition: payload.competition.trim(),
        medal: payload.medal,
        points: MEDAL_POINTS[payload.medal] || 10,
        date: payload.date || getTodayStr(),
        mentorTeacher: payload.mentorTeacher?.trim() || active?.fullName || 'Fənn müəllimi',
      };
      setState((prev) => ({
        ...prev,
        olympiads: [newEntry, ...prev.olympiads],
      }));
      void apiRequest<{ entry?: OlympiadEntry }>('/api/school/olympiads', {
        body: payload,
      }).then((res) => {
        if (res?.entry) {
          setState((prev) => ({
            ...prev,
            olympiads: prev.olympiads.map((o) => (o.id === tempId ? res.entry! : o)),
          }));
        }
      });
      showToast('Olimpiada nailiyyəti liqaya əlavə edildi', 'success');
    },
    [state.users, state.classes, apiRequest, showToast]
  );

  const addStemProject = useCallback(
    (payload: {
      title: string;
      category: StemCategory;
      classId?: string;
      summary: string;
      teamMembers?: string;
      mentorName?: string;
      status?: StemProjectStatus;
      score?: number;
    }) => {
      const active = currentUserRef.current;
      const targetClassId = payload.classId || active?.classId || state.classes[0]?.id || '10A_Az';
      const cls = state.classes.find((c) => c.id === targetClassId);
      const tempId = `stem_${Date.now()}`;
      const newProject: StemProject = {
        id: tempId,
        title: payload.title.trim(),
        category: payload.category,
        classId: targetClassId,
        className: cls?.name || '10A Az',
        teamMembers: payload.teamMembers?.trim() || active?.fullName || 'Komanda',
        mentorName: payload.mentorName?.trim() || 'Həsənov Tural',
        summary: payload.summary.trim(),
        status: payload.status || 'Hazırlanır',
        score: payload.score ?? 85,
        createdAt: getTodayStr(),
      };
      setState((prev) => ({
        ...prev,
        stemProjects: [newProject, ...prev.stemProjects],
      }));
      void apiRequest<{ project?: StemProject }>('/api/school/stem-projects', {
        body: payload,
      }).then((res) => {
        if (res?.project) {
          setState((prev) => ({
            ...prev,
            stemProjects: prev.stemProjects.map((p) => (p.id === tempId ? res.project! : p)),
          }));
        }
      });
      showToast('STEM layihəsi qeydə alındı', 'success');
    },
    [state.classes, apiRequest, showToast]
  );

  const appendLocalAudit = useCallback(
    (actionType: string, targetSummary: string, details: string): AuditLogEntry => {
      const actor = currentUserRef.current;
      return {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: getNowDateTimeStr(),
        actorName: actor?.fullName || 'Direktor',
        actorRole: actor?.role || 'admin',
        actionType,
        targetSummary,
        details,
      };
    },
    []
  );

  const deleteExam = useCallback(
    (examId: string) => {
      setState((prev) => ({
        ...prev,
        exams: prev.exams.filter((e) => e.id !== examId),
        auditLogs: [
          appendLocalAudit('KSQ/BSQ ləğvi', `İmtahan #${examId}`, 'Planlanmış summativ cədvəldən silindi.'),
          ...prev.auditLogs,
        ],
      }));
      void apiRequest(`/api/school/exams/${encodeURIComponent(examId)}`, { method: 'DELETE' });
      showToast('İmtahan cədvəldən silindi', 'info');
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const submitApprovalRequest = useCallback(
    (payload: {
      kind: ApprovalKind;
      title: string;
      classId?: string;
      date: string;
      details: string;
    }) => {
      const actor = currentUserRef.current;
      const tempId = `appr_${Date.now()}`;
      const newReq: ApprovalRequest = {
        id: tempId,
        kind: payload.kind,
        title: payload.title.trim(),
        requesterName: actor?.fullName || 'İstifadəçi',
        requesterRole: actor?.role || 'teacher',
        classId: payload.classId,
        date: payload.date,
        details: payload.details.trim(),
        status: 'Gözləmədə',
        createdAt: getNowDateTimeStr(),
      };
      setState((prev) => ({
        ...prev,
        approvalRequests: [newReq, ...prev.approvalRequests],
      }));
      void apiRequest<{ approval?: ApprovalRequest }>('/api/school/approvals', {
        body: payload,
      }).then((res) => {
        if (res?.approval) {
          setState((prev) => ({
            ...prev,
            approvalRequests: prev.approvalRequests.map((a) => (a.id === tempId ? res.approval! : a)),
          }));
        }
      });
      showToast('Sorğu direktor təsdiqinə göndərildi', 'success');
    },
    [apiRequest, showToast]
  );

  const reviewApprovalRequest = useCallback(
    (id: string, status: ApprovalStatus, rejectionReason?: string) => {
      const actor = currentUserRef.current;
      const reviewedAt = getNowDateTimeStr();
      const reviewedBy = actor?.fullName || 'Direktor';
      setState((prev) => {
        const target = prev.approvalRequests.find((a) => a.id === id);
        return {
          ...prev,
          approvalRequests: prev.approvalRequests.map((a) =>
            a.id === id
              ? {
                  ...a,
                  status,
                  reviewedBy,
                  reviewedAt,
                  rejectionReason: status === 'Rədd edildi' ? rejectionReason?.trim() : undefined,
                }
              : a
          ),
          auditLogs: [
            appendLocalAudit(
              'Təsdiq əməliyyatı',
              target?.title || `Sorğu #${id}`,
              status === 'Təsdiqləndi'
                ? 'Direktor tərəfindən təsdiqləndi.'
                : `Rədd edildi. Səbəb: ${rejectionReason?.trim() || 'Qeyd edilməyib'}`
            ),
            ...prev.auditLogs,
          ],
        };
      });
      void apiRequest('/api/school/approvals/review', {
        body: { id, status, rejectionReason },
      });
      showToast(
        status === 'Təsdiqləndi' ? 'Sorğu təsdiqləndi' : 'Sorğu rədd edildi',
        status === 'Təsdiqləndi' ? 'success' : 'warning'
      );
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const addSubstitution = useCallback(
    (payload: {
      absentTeacherId: string;
      substituteTeacherId: string;
      classId: string;
      subject: string;
      date: string;
      period: number;
      note?: string;
    }) => {
      const absent = state.users.find((u) => u.id === payload.absentTeacherId);
      const sub = state.users.find((u) => u.id === payload.substituteTeacherId);
      const tempId = `sub_${Date.now()}`;
      const newSub: TeacherSubstitution = {
        id: tempId,
        absentTeacherId: payload.absentTeacherId,
        absentTeacherName: absent?.fullName || 'Müəllim',
        substituteTeacherId: payload.substituteTeacherId,
        substituteTeacherName: sub?.fullName || 'Əvəzedici müəllim',
        classId: payload.classId,
        subject: payload.subject.trim(),
        date: payload.date,
        period: payload.period,
        note: payload.note?.trim(),
        createdAt: getNowDateTimeStr(),
      };
      setState((prev) => ({
        ...prev,
        substitutions: [newSub, ...prev.substitutions],
        auditLogs: [
          appendLocalAudit(
            'Əvəzetmə təyinatı',
            `${newSub.subject} (${newSub.period}-ci dərs)`,
            `${newSub.absentTeacherName} əvəzinə ${newSub.substituteTeacherName} təyin edildi (${newSub.date}).`
          ),
          ...prev.auditLogs,
        ],
      }));
      void apiRequest<{ substitution?: TeacherSubstitution }>('/api/school/substitutions', {
        body: payload,
      }).then((res) => {
        if (res?.substitution) {
          setState((prev) => ({
            ...prev,
            substitutions: prev.substitutions.map((s) => (s.id === tempId ? res.substitution! : s)),
          }));
        }
      });
      showToast('Əvəzedici müəllim təyin edildi', 'success');
    },
    [state.users, apiRequest, appendLocalAudit, showToast]
  );

  const deleteSubstitution = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        substitutions: prev.substitutions.filter((s) => s.id !== id),
      }));
      void apiRequest(`/api/school/substitutions/${encodeURIComponent(id)}`, { method: 'DELETE' });
      showToast('Əvəzetmə qeydi silindi', 'info');
    },
    [apiRequest, showToast]
  );

  const createRoomBooking = useCallback(
    (payload: { roomName: string; date: string; period: number; purpose: string }) => {
      const actor = currentUserRef.current;
      const tempId = `rb_${Date.now()}`;
      const newBooking: RoomResourceBooking = {
        id: tempId,
        roomName: payload.roomName.trim(),
        date: payload.date,
        period: payload.period,
        teacherId: actor?.id || '',
        teacherName: actor?.fullName || 'Müəllim',
        purpose: payload.purpose.trim(),
        status: actor?.role === 'admin' ? 'Təsdiqləndi' : 'Gözləmədə',
        createdAt: getNowDateTimeStr(),
      };
      setState((prev) => ({
        ...prev,
        roomBookings: [newBooking, ...prev.roomBookings],
      }));
      void apiRequest<{ booking?: RoomResourceBooking }>('/api/school/room-bookings', {
        body: payload,
      }).then((res) => {
        if (res?.booking) {
          setState((prev) => ({
            ...prev,
            roomBookings: prev.roomBookings.map((b) => (b.id === tempId ? res.booking! : b)),
          }));
        }
      });
      showToast(
        actor?.role === 'admin' ? 'Otaq bronu təsdiq edildi' : 'Otaq bron sorğusu göndərildi',
        'success'
      );
    },
    [apiRequest, showToast]
  );

  const reviewRoomBooking = useCallback(
    (id: string, status: ApprovalStatus, rejectionReason?: string) => {
      setState((prev) => {
        const booking = prev.roomBookings.find((b) => b.id === id);
        return {
          ...prev,
          roomBookings: prev.roomBookings.map((b) =>
            b.id === id
              ? {
                  ...b,
                  status,
                  rejectionReason: status === 'Rədd edildi' ? rejectionReason?.trim() : undefined,
                }
              : b
          ),
          auditLogs: [
            appendLocalAudit(
              'Otaq bronu qərarı',
              booking ? `${booking.roomName} (${booking.date})` : `Bron #${id}`,
              `Status: ${status}${rejectionReason ? ` (${rejectionReason})` : ''}`
            ),
            ...prev.auditLogs,
          ],
        };
      });
      void apiRequest('/api/school/room-bookings/review', {
        body: { id, status, rejectionReason },
      });
      showToast(
        status === 'Təsdiqləndi' ? 'Otaq bronu təsdiqləndi' : 'Otaq bronu rədd edildi',
        status === 'Təsdiqləndi' ? 'success' : 'warning'
      );
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const transferStudentClass = useCallback(
    async (studentId: string, newClassId: string) => {
      setState((prev) => {
        const student = prev.users.find((u) => u.id === studentId);
        const oldCls = prev.classes.find((c) => c.id === student?.classId)?.name || '—';
        const newCls = prev.classes.find((c) => c.id === newClassId)?.name || newClassId;
        return {
          ...prev,
          users: prev.users.map((u) => (u.id === studentId ? { ...u, classId: newClassId } : u)),
          grades: prev.grades.map((g) => (g.studentId === studentId ? { ...g, classId: newClassId } : g)),
          attendance: prev.attendance.map((a) =>
            a.studentId === studentId ? { ...a, classId: newClassId } : a
          ),
          auditLogs: [
            appendLocalAudit(
              'Şagird sinif köçürməsi',
              student?.fullName || studentId,
              `${oldCls} → ${newCls} (bütün qiymət və davamiyyət tarixçəsi daşındı).`
            ),
            ...prev.auditLogs,
          ],
        };
      });
      await apiRequest('/api/school/students/transfer', { body: { studentId, newClassId } });
      showToast('Şagird yeni sinfə köçürüldü', 'success');
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const archiveStudent = useCallback(
    async (studentId: string, archived: boolean, archiveReason?: string) => {
      const archivedAt = archived ? getTodayStr() : undefined;
      setState((prev) => {
        const student = prev.users.find((u) => u.id === studentId);
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === studentId
              ? {
                  ...u,
                  archived,
                  archivedAt,
                  archiveReason: archived ? archiveReason?.trim() : undefined,
                }
              : u
          ),
          auditLogs: [
            appendLocalAudit(
              archived ? 'Şagird arxivləmə' : 'Arxivdən bərpa',
              student?.fullName || studentId,
              archived
                ? `Arxivə keçirildi. Səbəb: ${archiveReason?.trim() || 'Məzun / Başqa məktəbə keçid'}`
                : 'Şagird aktiv siyahıya bərpa edildi.'
            ),
            ...prev.auditLogs,
          ],
        };
      });
      await apiRequest('/api/school/students/archive', {
        body: { studentId, archived, archiveReason },
      });
      showToast(
        archived ? 'Şagird arxivə keçirildi' : 'Şagird aktiv siyahıya bərpa edildi',
        'info'
      );
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const addDisciplineRecord = useCallback(
    (payload: {
      studentId: string;
      type: DisciplineRecordType;
      title: string;
      description: string;
    }) => {
      const actor = currentUserRef.current;
      const student = state.users.find((u) => u.id === payload.studentId);
      if (!student) return;
      const tempId = `disc_${Date.now()}`;
      const record: DisciplinePraiseRecord = {
        id: tempId,
        studentId: student.id,
        studentName: student.fullName,
        classId: student.classId || '10A_Az',
        type: payload.type,
        title: payload.title.trim(),
        description: payload.description.trim(),
        date: getTodayStr(),
        issuedBy: actor?.fullName || 'Direktor',
        publishedToHonors: false,
      };

      setState((prev) => {
        const parents = prev.users.filter(
          (u) => u.role === 'parent' && u.childIds?.includes(student.id)
        );
        const label =
          record.type === 'Tərif'
            ? 'Tərif / təşəkkürnamə'
            : record.type === 'Olimpiada'
            ? 'Olimpiada nailiyyəti'
            : 'İntizam xəbərdarlığı';
        const notifs = [
          {
            id: `not_disc_st_${Date.now()}`,
            targetRole: 'student' as const,
            targetUserId: student.id,
            title: `${label}: ${record.title}`,
            message: record.description,
            date: getNowDateTimeStr(),
            read: false,
          },
          ...parents.map((p, idx) => ({
            id: `not_disc_p_${Date.now()}_${idx}`,
            targetRole: 'parent' as const,
            targetUserId: p.id,
            title: `${student.fullName} — ${label}`,
            message: `${record.title}: ${record.description}`,
            date: getNowDateTimeStr(),
            read: false,
          })),
        ];
        return {
          ...prev,
          disciplineRecords: [record, ...prev.disciplineRecords],
          notifications: [...notifs, ...prev.notifications],
          auditLogs: [
            appendLocalAudit(
              `${record.type} qeydiyyatı`,
              student.fullName,
              `${record.title} — Valideynə bildiriş göndərildi.`
            ),
            ...prev.auditLogs,
          ],
        };
      });

      void apiRequest<{ record?: DisciplinePraiseRecord }>('/api/school/discipline', {
        body: payload,
      }).then((res) => {
        if (res?.record) {
          setState((prev) => ({
            ...prev,
            disciplineRecords: prev.disciplineRecords.map((r) =>
              r.id === tempId ? res.record! : r
            ),
          }));
        }
      });
      showToast('Qeydiyyat əlavə edildi və valideynə bildiriş göndərildi', 'success');
    },
    [state.users, apiRequest, appendLocalAudit, showToast]
  );

  const publishDisciplineToHonors = useCallback(
    (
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
    ) => {
      const tempHonor: HonorsStudent = {
        id: `h_${Date.now()}`,
        fullName: payload.fullName.trim(),
        className: payload.className.trim(),
        achievement: payload.achievement.trim(),
        metric: payload.metric.trim(),
        category: payload.category.trim(),
        ...(payload.description?.trim() ? { description: payload.description.trim() } : {}),
        ...(payload.mentorName?.trim() ? { mentorName: payload.mentorName.trim() } : {}),
        ...(payload.competition?.trim() ? { competition: payload.competition.trim() } : {}),
        ...(payload.year?.trim() ? { year: payload.year.trim() } : {}),
        ...(payload.photoUrl?.trim() ? { photoUrl: payload.photoUrl.trim() } : {}),
        ...(payload.highlights && payload.highlights.length > 0
          ? { highlights: payload.highlights.map((h) => h.trim()).filter(Boolean) }
          : {}),
      };
      setState((prev) => ({
        ...prev,
        honors: [tempHonor, ...prev.honors],
        disciplineRecords: prev.disciplineRecords.map((d) =>
          d.id === recordId ? { ...d, publishedToHonors: true } : d
        ),
        auditLogs: [
          appendLocalAudit(
            'Şərəf lövhəsi nəşri',
            tempHonor.fullName,
            `"${tempHonor.achievement}" ana səhifədəki şərəf lövhəsinə çıxarıldı.`
          ),
          ...prev.auditLogs,
        ],
      }));
      void apiRequest('/api/school/discipline/publish-honors', {
        body: { recordId, ...payload },
      });
      showToast('Şagird ana səhifədəki şərəf lövhəsinə əlavə edildi', 'success');
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const updateHonorStudent = useCallback(
    (id: string, payload: Omit<HonorsStudent, 'id'>) => {
      const updated: HonorsStudent = {
        id,
        fullName: payload.fullName.trim(),
        className: payload.className.trim(),
        achievement: payload.achievement.trim(),
        metric: payload.metric.trim(),
        category: payload.category.trim(),
        ...(payload.description?.trim() ? { description: payload.description.trim() } : {}),
        ...(payload.mentorName?.trim() ? { mentorName: payload.mentorName.trim() } : {}),
        ...(payload.competition?.trim() ? { competition: payload.competition.trim() } : {}),
        ...(payload.year?.trim() ? { year: payload.year.trim() } : {}),
        ...(payload.photoUrl?.trim() ? { photoUrl: payload.photoUrl.trim() } : {}),
        ...(payload.highlights && payload.highlights.length > 0
          ? { highlights: payload.highlights.map((h) => h.trim()).filter(Boolean) }
          : {}),
      };
      setState((prev) => ({
        ...prev,
        honors: prev.honors.map((h) => (h.id === id ? updated : h)),
        auditLogs: [
          appendLocalAudit(
            'Şərəf lövhəsi redaktəsi',
            updated.fullName,
            `"${updated.achievement}" yazısı yeniləndi.`
          ),
          ...prev.auditLogs,
        ],
      }));
      void apiRequest(`/api/school/honors/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: updated,
      });
      showToast('Şərəf lövhəsi yazısı yeniləndi', 'success');
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const deleteHonorStudent = useCallback(
    (id: string) => {
      const target = state.honors.find((h) => h.id === id);
      setState((prev) => ({
        ...prev,
        honors: prev.honors.filter((h) => h.id !== id),
        auditLogs: [
          appendLocalAudit(
            'Şərəf lövhəsindən silmə',
            target?.fullName || id,
            `"${target?.achievement || ''}" şərəf lövhəsindən silindi.`
          ),
          ...prev.auditLogs,
        ],
      }));
      void apiRequest(`/api/school/honors/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      showToast('Şərəf lövhəsi yazısı silindi', 'info');
    },
    [state.honors, apiRequest, appendLocalAudit, showToast]
  );

  const createDirectorAppointment = useCallback(
    (payload: {
      studentId?: string;
      studentName: string;
      preferredDate: string;
      preferredTime: string;
      topic: string;
      notes: string;
    }) => {
      const actor = currentUserRef.current;
      const tempId = `appt_${Date.now()}`;
      const newAppt: DirectorAppointment = {
        id: tempId,
        parentId: actor?.id || '',
        parentName: actor?.fullName || 'Valideyn',
        studentId: payload.studentId,
        studentName: payload.studentName,
        preferredDate: payload.preferredDate,
        preferredTime: payload.preferredTime,
        topic: payload.topic.trim(),
        notes: payload.notes.trim(),
        status: 'Gözləmədə',
        createdAt: getNowDateTimeStr(),
      };
      setState((prev) => ({
        ...prev,
        directorAppointments: [newAppt, ...prev.directorAppointments],
      }));
      void apiRequest<{ appointment?: DirectorAppointment }>('/api/school/director-appointments', {
        body: payload,
      }).then((res) => {
        if (res?.appointment) {
          setState((prev) => ({
            ...prev,
            directorAppointments: prev.directorAppointments.map((a) =>
              a.id === tempId ? res.appointment! : a
            ),
          }));
        }
      });
      showToast('Direktorla görüş müraciətiniz göndərildi', 'success');
    },
    [apiRequest, showToast]
  );

  const updateDirectorAppointment = useCallback(
    (id: string, status: AppointmentStatus, directorReply?: string) => {
      setState((prev) => {
        const appt = prev.directorAppointments.find((a) => a.id === id);
        return {
          ...prev,
          directorAppointments: prev.directorAppointments.map((a) =>
            a.id === id
              ? { ...a, status, directorReply: directorReply?.trim() || a.directorReply }
              : a
          ),
          notifications: appt
            ? [
                {
                  id: `not_appt_${Date.now()}`,
                  targetRole: 'parent' as const,
                  targetUserId: appt.parentId,
                  title: `Direktor görüşü: ${status}`,
                  message: `${appt.preferredDate} ${appt.preferredTime} · ${directorReply?.trim() || appt.topic}`,
                  date: getNowDateTimeStr(),
                  read: false,
                },
                ...prev.notifications,
              ]
            : prev.notifications,
          auditLogs: [
            appendLocalAudit(
              'Direktor görüşü cavabı',
              appt ? `${appt.parentName} (${appt.studentName})` : `Görüş #${id}`,
              `Status: ${status}${directorReply ? ` · Qeyd: ${directorReply.trim()}` : ''}`
            ),
            ...prev.auditLogs,
          ],
        };
      });
      void apiRequest('/api/school/director-appointments/update', {
        body: { id, status, directorReply },
      });
      showToast('Görüş müraciəti yeniləndi', 'success');
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const submitFeedback = useCallback(
    async (payload: {
      category: FeedbackCategory;
      message: string;
      senderName?: string;
      senderClass?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const actor = currentUserRef.current;
      try {
        if (actor) {
          const res = await fetch('/api/school/feedback', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(authTokenRef.current
                ? { Authorization: `Bearer ${authTokenRef.current}` }
                : {}),
            },
            body: JSON.stringify({
              category: payload.category,
              message: payload.message,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            error?: string;
            feedback?: FeedbackItem;
          };
          if (!res.ok || !data.ok) {
            return { ok: false, error: data.error || 'Geri bildirim göndərilmədi.' };
          }
          if (actor.role === 'admin' && data.feedback) {
            setState((prev) => ({
              ...prev,
              feedbacks: [data.feedback!, ...(prev.feedbacks || [])],
            }));
          }
          return { ok: true };
        }

        const res = await fetch('/api/public/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: payload.category,
            message: payload.message,
            senderName: payload.senderName,
            senderClass: payload.senderClass,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Geri bildirim göndərilmədi.' };
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Şəbəkə xətası baş verdi.' };
      }
    },
    []
  );

  const updateFeedbackStatus = useCallback(
    async (id: string, status: FeedbackStatus): Promise<boolean> => {
      const res = await apiRequest<{ ok?: boolean; feedback?: FeedbackItem }>(
        `/api/school/feedback/${encodeURIComponent(id)}/status`,
        {
          method: 'POST',
          body: { status },
        }
      );
      if (!res?.ok || !res.feedback) return false;
      setState((prev) => ({
        ...prev,
        feedbacks: (prev.feedbacks || []).map((f) => (f.id === id ? res.feedback! : f)),
      }));
      return true;
    },
    [apiRequest]
  );

  const deleteFeedback = useCallback(
    async (id: string): Promise<boolean> => {
      const res = await apiRequest<{ ok?: boolean }>(
        `/api/school/feedback/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (!res?.ok) return false;
      setState((prev) => ({
        ...prev,
        feedbacks: (prev.feedbacks || []).filter((f) => f.id !== id),
      }));
      return true;
    },
    [apiRequest]
  );

  const sendUrgentBroadcast = useCallback(
    (payload: {
      scope: 'all' | 'teachers' | 'class';
      classId?: string;
      title: string;
      message: string;
    }) => {
      setState((prev) => {
        const created = [];
        const dt = getNowDateTimeStr();
        if (payload.scope === 'all') {
          created.push({
            id: `not_urg_all_${Date.now()}`,
            targetRole: 'all' as const,
            title: `Təcili elan: ${payload.title.trim()}`,
            message: payload.message.trim(),
            date: dt,
            read: false,
          });
        } else if (payload.scope === 'teachers') {
          created.push({
            id: `not_urg_t_${Date.now()}`,
            targetRole: 'teacher' as const,
            title: `Təcili elan (müəllimlər): ${payload.title.trim()}`,
            message: payload.message.trim(),
            date: dt,
            read: false,
          });
        } else if (payload.scope === 'class' && payload.classId) {
          const students = prev.users.filter(
            (u) => u.role === 'student' && !u.archived && u.classId === payload.classId
          );
          const studentIds = students.map((s) => s.id);
          const parents = prev.users.filter(
            (u) => u.role === 'parent' && u.childIds?.some((cid) => studentIds.includes(cid))
          );
          students.forEach((st, idx) => {
            created.push({
              id: `not_urg_cs_${Date.now()}_${idx}`,
              targetRole: 'student' as const,
              targetUserId: st.id,
              title: `Təcili elan: ${payload.title.trim()}`,
              message: payload.message.trim(),
              date: dt,
              read: false,
            });
          });
          parents.forEach((p, idx) => {
            created.push({
              id: `not_urg_cp_${Date.now()}_${idx}`,
              targetRole: 'parent' as const,
              targetUserId: p.id,
              title: `Təcili elan: ${payload.title.trim()}`,
              message: payload.message.trim(),
              date: dt,
              read: false,
            });
          });
        }
        return {
          ...prev,
          notifications: [...created, ...prev.notifications],
          auditLogs: [
            appendLocalAudit(
              'Təcili elan yayımı',
              payload.scope === 'all'
                ? 'Bütün məktəb'
                : payload.scope === 'teachers'
                ? 'Müəllim heyəti'
                : `Sinif: ${payload.classId}`,
              `${payload.title.trim()} — ${payload.message.trim().slice(0, 100)}`
            ),
            ...prev.auditLogs,
          ],
        };
      });
      void apiRequest<{ ok?: boolean; notifications?: NotificationItem[] }>(
        '/api/school/notifications/urgent',
        { body: payload }
      );
      showToast('Təcili elan göndərildi', 'success');
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const createSchoolRoom = useCallback(
    async (payload: {
      name: string;
      category?: string;
      capacity?: number;
      floor?: string;
    }): Promise<boolean> => {
      const res = await apiRequest<{ ok?: boolean; room?: SchoolRoom }>('/api/school/rooms', {
        body: payload,
      });
      if (!res?.room) return false;
      setState((prev) => ({
        ...prev,
        rooms: [...prev.rooms, res.room!],
        auditLogs: [
          appendLocalAudit(
            'Kabinet yaradılması',
            res.room!.name,
            `Kateqoriya: ${res.room!.category} · Tutum: ${res.room!.capacity}`
          ),
          ...prev.auditLogs,
        ],
      }));
      showToast(`${res.room.name} kabineti yaradıldı`, 'success');
      return true;
    },
    [apiRequest, appendLocalAudit, showToast]
  );

  const deleteSchoolRoom = useCallback(
    async (id: string) => {
      const target = state.rooms.find((r) => r.id === id);
      const res = await apiRequest<{ ok?: boolean }>(
        `/api/school/rooms/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (!res?.ok) return;
      setState((prev) => ({
        ...prev,
        rooms: prev.rooms.filter((r) => r.id !== id),
        auditLogs: [
          appendLocalAudit(
            'Kabinet silinməsi',
            target?.name || id,
            'Məktəb kabinet siyahısından silindi.'
          ),
          ...prev.auditLogs,
        ],
      }));
      showToast('Kabinet siyahıdan silindi', 'info');
    },
    [apiRequest, appendLocalAudit, showToast, state.rooms]
  );

  const resolveClientUploadMime = (file: File): string => {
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

  const uploadSchoolFile = useCallback(
    async (
      file: File,
      scope:
        | 'news_image'
        | 'homework_attachment'
        | 'homework_submission'
        | 'quiz_document'
        | 'library_resource'
        | 'proctoring_recording'
    ): Promise<{
      ok: boolean;
      file?: { id: string; fileName: string; mimeType: string; sizeBytes: number; url: string };
      error?: string;
    }> => {
      if (file.size <= 0) {
        const msg = 'Fayl məzmunu boşdur.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      if (file.size > 200 * 1024 * 1024) {
        const msg = 'Fayl ölçüsü maksimum 200 MB ola bilər.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      try {
        const resolvedMime = resolveClientUploadMime(file);
        const chunkSize = 4 * 1024 * 1024;
        const totalChunks = Math.max(1, Math.ceil(file.size / chunkSize));
        const initToken = await getBearerToken();
        const initHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
        if (initToken) initHeaders.Authorization = `Bearer ${initToken}`;

        const initRes = await fetch('/api/school/files/init', {
          method: 'POST',
          headers: initHeaders,
          body: JSON.stringify({
            fileName: file.name,
            mimeType: resolvedMime,
            sizeBytes: file.size,
            totalChunks,
            scope,
          }),
        });

        const initData = (await initRes.json().catch(() => ({}))) as {
          ok?: boolean;
          uploadId?: string;
          chunkSize?: number;
          error?: string;
        };

        if (!initRes.ok || !initData.uploadId) {
          const msg =
            initData.error ||
            (initRes.status === 401
              ? 'Sessiya müddəti bitib. Zəhmət olmasa yenidən daxil olun.'
              : `Fayl yüklənmədi (${initRes.status}).`);
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }

        const effectiveChunkSize = initData.chunkSize || chunkSize;
        const effectiveTotalChunks = Math.max(1, Math.ceil(file.size / effectiveChunkSize));
        let finalFile:
          | { id: string; fileName: string; mimeType: string; sizeBytes: number; url: string }
          | undefined;

        for (let idx = 0; idx < effectiveTotalChunks; idx += 1) {
          const start = idx * effectiveChunkSize;
          const end = Math.min(file.size, start + effectiveChunkSize);
          const slice = file.slice(start, end);
          const token = await getBearerToken();
          const chunkHeaders: Record<string, string> = {
            'Content-Type': 'application/octet-stream',
          };
          if (token) chunkHeaders.Authorization = `Bearer ${token}`;

          const chunkRes = await fetch(
            `/api/school/files/chunk?uploadId=${encodeURIComponent(initData.uploadId)}&chunkIndex=${idx}`,
            {
              method: 'POST',
              headers: chunkHeaders,
              body: slice,
            }
          );

          const chunkData = (await chunkRes.json().catch(() => ({}))) as {
            ok?: boolean;
            completed?: boolean;
            file?: { id: string; fileName: string; mimeType: string; sizeBytes: number; url: string };
            error?: string;
          };

          if (!chunkRes.ok || !chunkData.ok) {
            const msg =
              chunkData.error ||
              (chunkRes.status === 413
                ? 'Fayl hissəsi server limitini aşdı (413).'
                : `Fayl yüklənmədi (${chunkRes.status}).`);
            showToast(msg, 'error');
            return { ok: false, error: msg };
          }

          if (chunkData.completed && chunkData.file) {
            finalFile = chunkData.file;
          }
        }

        if (!finalFile) {
          const msg = 'Fayl yüklənməsi tamamlanmadı.';
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }

        return { ok: true, file: finalFile };
      } catch {
        const msg = 'Fayl yüklənərkən şəbəkə xətası baş verdi.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [getBearerToken, showToast]
  );

  const parseQuizDocx = useCallback(
    async (
      file: File
    ): Promise<{
      ok: boolean;
      questions?: import('../types/school').QuizQuestion[];
      rawTextPreview?: string;
      warnings?: string[];
      uploadedFile?: {
        id: string;
        fileName: string;
        mimeType: string;
        sizeBytes: number;
      };
      error?: string;
    }> => {
      const lowerName = file.name.toLowerCase();
      if (!lowerName.endsWith('.docx') && !lowerName.endsWith('.pdf')) {
        const msg = 'Zəhmət olmasa yalnız .docx (Word) və ya .pdf faylı seçin.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      if (file.size <= 0) {
        const msg = 'Fayl məzmunu boşdur.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      if (file.size > 200 * 1024 * 1024) {
        const msg = 'Fayl ölçüsü maksimum 200 MB ola bilər.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      try {
        const uploadRes = await uploadSchoolFile(file, 'quiz_document');
        if (!uploadRes.ok || !uploadRes.file) {
          return { ok: false, error: uploadRes.error || 'Fayl yüklənmədi.' };
        }

        const token = await getBearerToken();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const parseRes = await fetch('/api/school/quizzes/parse-docx', {
          method: 'POST',
          headers,
          body: JSON.stringify({ fileId: uploadRes.file.id, fileName: file.name }),
        });

        const parsedData = (await parseRes.json().catch(() => ({}))) as {
          ok?: boolean;
          questions?: import('../types/school').QuizQuestion[];
          rawTextPreview?: string;
          warnings?: string[];
          error?: string;
        };

        if (!parseRes.ok || !parsedData.ok) {
          const msg = parsedData.error || 'Fayl oxunmadı.';
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }

        return {
          ok: true,
          questions: parsedData.questions || [],
          rawTextPreview: parsedData.rawTextPreview,
          warnings: parsedData.warnings || [],
          uploadedFile: {
            id: uploadRes.file.id,
            fileName: uploadRes.file.fileName,
            mimeType: uploadRes.file.mimeType,
            sizeBytes: uploadRes.file.sizeBytes,
          },
        };
      } catch {
        const msg = 'Fayl emal edilərkən xəta baş verdi.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [getBearerToken, showToast, uploadSchoolFile]
  );

  const downloadProtectedFile = useCallback(
    async (fileId: string, fileName: string, options?: { inline?: boolean }) => {
      try {
        const useInline = Boolean(options?.inline);
        const token = await getBearerToken();
        const authHeaders: Record<string, string> = {};
        if (token) authHeaders.Authorization = `Bearer ${token}`;

        // Ask backend for direct Backblaze B2 presigned URL first (avoids routing file bytes through Express/Render)
        const metaUrl = `/api/school/files/${encodeURIComponent(fileId)}?format=json${useInline ? '' : '&download=1'}`;
        const metaRes = await fetch(metaUrl, { headers: authHeaders });
        if (metaRes.status === 401 || metaRes.status === 403 || metaRes.status === 404) {
          showToast('Faylı yükləmək mümkün olmadı.', 'error');
          return;
        }
        if (metaRes.ok) {
          const meta = (await metaRes.json().catch(() => null)) as {
            ok?: boolean;
            mode?: 'direct' | 'proxy';
            url?: string;
            fileName?: string;
          } | null;
          if (meta?.ok && meta.mode === 'direct' && meta.url) {
            const link = document.createElement('a');
            link.href = meta.url;
            link.rel = 'noopener noreferrer';
            if (useInline) {
              link.target = '_blank';
            } else {
              link.download = fileName || meta.fileName || 'fayl';
            }
            document.body.appendChild(link);
            link.click();
            link.remove();
            return;
          }
        }

        // Local disk / proxy fallback when Backblaze B2 is not configured
        const chunkBytes = 16 * 1024 * 1024;
        const proxyUrl = `/api/school/files/${encodeURIComponent(fileId)}?proxy=1${useInline ? '&inline=1' : '&download=1'}`;
        const firstHeaders: Record<string, string> = {
          ...authHeaders,
          Range: `bytes=0-${chunkBytes - 1}`,
        };
        const firstRes = await fetch(proxyUrl, { headers: firstHeaders });
        if (!firstRes.ok) {
          showToast('Faylı yükləmək mümkün olmadı.', 'error');
          return;
        }

        let blob: Blob;
        if (firstRes.status === 206) {
          const contentRange = firstRes.headers.get('Content-Range') || '';
          const match = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(contentRange.trim());
          const firstBlob = await firstRes.blob();
          const mimeType = firstBlob.type || 'application/octet-stream';
          if (match) {
            const firstEnd = Number(match[2]);
            const totalSize = Number(match[3]);
            if (firstEnd + 1 < totalSize) {
              const parts: Blob[] = [firstBlob];
              let offset = firstEnd + 1;
              while (offset < totalSize) {
                const nextEnd = Math.min(totalSize - 1, offset + chunkBytes - 1);
                const nextToken = await getBearerToken();
                const nextHeaders: Record<string, string> = {
                  Range: `bytes=${offset}-${nextEnd}`,
                };
                if (nextToken) nextHeaders.Authorization = `Bearer ${nextToken}`;
                const nextRes = await fetch(proxyUrl, { headers: nextHeaders });
                if (!nextRes.ok) {
                  showToast('Faylı yükləmək mümkün olmadı.', 'error');
                  return;
                }
                parts.push(await nextRes.blob());
                offset = nextEnd + 1;
              }
              blob = new Blob(parts, { type: mimeType });
            } else {
              blob = firstBlob;
            }
          } else {
            blob = firstBlob;
          }
        } else {
          blob = await firstRes.blob();
        }

        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.rel = 'noopener noreferrer';
        if (useInline) {
          link.target = '_blank';
        } else {
          link.download = fileName || 'fayl';
        }
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), useInline ? 60_000 : 1500);
      } catch {
        showToast('Fayl endirilərkən şəbəkə xətası baş verdi.', 'error');
      }
    },
    [getBearerToken, showToast]
  );

  const fetchProtectedFileBlobUrl = useCallback(
    async (
      fileId: string,
      options?: { inline?: boolean; forceProxy?: boolean }
    ): Promise<{ ok: boolean; url?: string; mode?: 'direct' | 'proxy'; error?: string }> => {
      try {
        const useInline = options?.inline !== false;
        const token = await getBearerToken();
        const authHeaders: Record<string, string> = {};
        if (token) authHeaders.Authorization = `Bearer ${token}`;

        if (!options?.forceProxy) {
          const metaUrl = `/api/school/files/${encodeURIComponent(fileId)}?format=json${useInline ? '' : '&download=1'}`;
          const metaRes = await fetch(metaUrl, { headers: authHeaders });
          if (metaRes.ok) {
            const meta = (await metaRes.json().catch(() => null)) as {
              ok?: boolean;
              mode?: 'direct' | 'proxy';
              url?: string;
            } | null;
            if (meta?.ok && meta.mode === 'direct' && meta.url) {
              return { ok: true, url: meta.url, mode: 'direct' };
            }
          } else if (metaRes.status === 401 || metaRes.status === 403 || metaRes.status === 404) {
            return { ok: false, error: `Video yüklənmədi (${metaRes.status}).` };
          }
        }

        const fileUrl = `/api/school/files/${encodeURIComponent(fileId)}?proxy=1${useInline ? '&inline=1' : '&download=1'}`;
        const chunkBytes = 16 * 1024 * 1024;
        const headers: Record<string, string> = {
          ...authHeaders,
          Range: `bytes=0-${chunkBytes - 1}`,
        };
        const firstRes = await fetch(fileUrl, { headers });
        if (!firstRes.ok) {
          return { ok: false, error: `Video yüklənmədi (${firstRes.status}).` };
        }
        let blob: Blob;
        if (firstRes.status === 206) {
          const contentRange = firstRes.headers.get('Content-Range') || '';
          const match = /^bytes\s+(\d+)-(\d+)\/(\d+)$/i.exec(contentRange.trim());
          const firstBlob = await firstRes.blob();
          const mimeType = firstBlob.type || 'video/webm';
          if (match) {
            const firstEnd = Number(match[2]);
            const totalSize = Number(match[3]);
            if (firstEnd + 1 < totalSize) {
              const parts: Blob[] = [firstBlob];
              let offset = firstEnd + 1;
              while (offset < totalSize) {
                const nextEnd = Math.min(totalSize - 1, offset + chunkBytes - 1);
                const nextToken = await getBearerToken();
                const nextHeaders: Record<string, string> = {
                  Range: `bytes=${offset}-${nextEnd}`,
                };
                if (nextToken) nextHeaders.Authorization = `Bearer ${nextToken}`;
                const nextRes = await fetch(fileUrl, { headers: nextHeaders });
                if (!nextRes.ok) {
                  return { ok: false, error: `Video hissəsi yüklənmədi (${nextRes.status}).` };
                }
                parts.push(await nextRes.blob());
                offset = nextEnd + 1;
              }
              blob = new Blob(parts, { type: mimeType });
            } else {
              blob = firstBlob;
            }
          } else {
            blob = firstBlob;
          }
        } else {
          blob = await firstRes.blob();
        }
        return { ok: true, url: URL.createObjectURL(blob), mode: 'proxy' };
      } catch {
        return { ok: false, error: 'Video yüklənərkən şəbəkə xətası baş verdi.' };
      }
    },
    [getBearerToken]
  );

  const sendWsMessage = useCallback((payload: Record<string, unknown>): boolean => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      // Backpressure protection: skip heavy proctor frame if socket buffer exceeds 256 KB
      if (payload.type === 'proctor:frame' && ws.bufferedAmount > 256 * 1024) {
        return false;
      }
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const subscribeProctoringWs = useCallback(
    (listener: (event: Record<string, unknown>) => void): (() => void) => {
      proctorListenersRef.current.add(listener);
      return () => {
        proctorListenersRef.current.delete(listener);
      };
    },
    []
  );

  const saveProctoringRecording = useCallback(
    async (payload: {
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
    }): Promise<{ ok: boolean; recording?: ProctoringRecording; error?: string }> => {
      const res = await apiRequest<{
        ok?: boolean;
        recording?: ProctoringRecording;
        error?: string;
      }>('/api/school/proctoring/recordings', { body: payload });
      if (!res?.ok || !res.recording) {
        return { ok: false, error: res?.error || 'Proktorinq qeydi saxlanılmadı.' };
      }
      const saved = res.recording;
      setState((prev) => ({
        ...prev,
        proctoringRecordings: [
          saved,
          ...(prev.proctoringRecordings || []).filter((r) => r.id !== saved.id),
        ],
      }));
      return { ok: true, recording: saved };
    },
    [apiRequest]
  );

  const deleteProctoringRecording = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await apiRequest<{ ok?: boolean; error?: string }>(
        `/api/school/proctoring/recordings/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      if (!res?.ok) {
        const msg = res?.error || 'Proktorinq qeydi silinmədi.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      setState((prev) => ({
        ...prev,
        proctoringRecordings: (prev.proctoringRecordings || []).filter((r) => r.id !== id),
      }));
      showToast('Proktorinq qeydi silindi', 'info');
      return { ok: true };
    },
    [apiRequest, showToast]
  );

  const submitHomeworkFile = useCallback(
    async (homeworkId: string, file: File, studentNote?: string): Promise<boolean> => {
      const uploaded = await uploadSchoolFile(file, 'homework_submission');
      if (!uploaded.ok || !uploaded.file) return false;
      const res = await apiRequest<{
        ok?: boolean;
        submission?: HomeworkSubmission;
        completedByStudentIds?: string[];
      }>('/api/school/homeworks/submit', {
        body: {
          homeworkId,
          fileId: uploaded.file.id,
          studentNote,
        },
      });
      if (!res?.submission) return false;
      setState((prev) => {
        const filteredSubs = prev.homeworkSubmissions.filter(
          (s) => !(s.homeworkId === homeworkId && s.studentId === res.submission!.studentId)
        );
        return {
          ...prev,
          homeworkSubmissions: [res.submission!, ...filteredSubs],
          homeworks: prev.homeworks.map((h) =>
            h.id === homeworkId && Array.isArray(res.completedByStudentIds)
              ? { ...h, completedByStudentIds: res.completedByStudentIds }
              : h
          ),
        };
      });
      showToast('Tapşırıq faylı göndərildi', 'success');
      return true;
    },
    [apiRequest, showToast, uploadSchoolFile]
  );

  const reviewHomeworkSubmission = useCallback(
    async (params: {
      submissionId: string;
      status: HomeworkSubmissionStatus;
      grade: number | null;
      teacherFeedback?: string;
    }): Promise<boolean> => {
      const res = await apiRequest<{
        ok?: boolean;
        status?: HomeworkSubmissionStatus;
        grade?: number | null;
        teacherFeedback?: string;
        reviewedBy?: string;
        reviewedAt?: string;
        notification?: SchoolState['notifications'][number];
      }>('/api/school/homeworks/review', { body: params });
      if (!res?.ok) return false;
      setState((prev) => ({
        ...prev,
        homeworkSubmissions: prev.homeworkSubmissions.map((s) =>
          s.id === params.submissionId
            ? {
                ...s,
                status: res.status || params.status,
                grade: res.grade !== undefined ? res.grade : params.grade,
                teacherFeedback: res.teacherFeedback,
                reviewedBy: res.reviewedBy,
                reviewedAt: res.reviewedAt,
              }
            : s
        ),
        notifications: res.notification
          ? [res.notification, ...prev.notifications]
          : prev.notifications,
      }));
      showToast('Tapşırıq qiymətləndirildi', 'success');
      return true;
    },
    [apiRequest, showToast]
  );

  const createLibraryResource = useCallback(
    async (payload: {
      title: string;
      subject?: string;
      gradeLevel?: string;
      type?: LibraryResourceType;
      pagesOrDuration?: string;
      summary?: string;
      contentPreview?: string;
      attachmentFileId?: string;
      externalUrl?: string;
    }): Promise<{ ok: boolean; item?: LibraryResource; error?: string }> => {
      const res = await apiRequest<{ ok?: boolean; item?: LibraryResource; error?: string }>(
        '/api/school/library',
        {
          body: payload,
        }
      );
      if (!res?.ok || !res.item) {
        const errorMsg = res?.error || 'Material əlavə edilmədi.';
        showToast(errorMsg, 'error');
        return { ok: false, error: errorMsg };
      }
      const newItem = res.item;
      setState((prev) => ({
        ...prev,
        library: [newItem, ...prev.library.filter((l) => l.id !== newItem.id)],
      }));
      showToast('Material kitabxanaya əlavə edildi', 'success');
      return { ok: true, item: newItem };
    },
    [apiRequest, showToast]
  );

  const deleteLibraryResource = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await apiRequest<{ ok?: boolean; error?: string }>(
        `/api/school/library/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
        }
      );
      if (!res?.ok) {
        const errorMsg = res?.error || 'Material silinmədi.';
        showToast(errorMsg, 'error');
        return { ok: false, error: errorMsg };
      }
      setState((prev) => ({
        ...prev,
        library: prev.library.filter((l) => l.id !== id),
      }));
      showToast('Material kitabxanadan silindi', 'info');
      return { ok: true };
    },
    [apiRequest, showToast]
  );

  const contextValue = useMemo<SchoolContextValue>(
    () => ({
      state,
      currentUser,
      isAuthChecking,
      theme,
      snowEnabled,
      lang,
      setLang,
      t,
      toasts,
      toggleTheme,
      toggleSnow,
      showToast,
      dismissToast,
      login,
      quickLogin,
      logout,
      getBearerToken,
      addDailyGrade,
      updateDailyGrade,
      deleteDailyGrade,
      updateKsqBsq,
      saveAttendanceBatch,
      addHomework,
      toggleHomeworkComplete,
      addExam,
      sendParentMessage,
      replyParentMessage,
      sendBroadcastToParents,
      sendRiskAlertToParent,
      markNotificationRead,
      markAllNotificationsRead,
      createUser,
      updateUser,
      bulkImportStudents,
      resetUserPassword,
      changeOwnPassword,
      deleteUser,
      createClass,
      createClassWithDetails,
      updateTimetableSlot,
      updateBellSchedule,
      addNewsItem,
      updateNewsItem,
      deleteNewsItem,
      unreadChatCount,
      sendChatMessage,
      markConversationRead,
      createOnlineQuiz,
      parseQuizDocx,
      verifyQuizPin,
      startQuizSession,
      fetchQuizReview,
      submitQuizAttempt,
      gradeQuizAttempt,
      addOlympiadEntry,
      addStemProject,
      isAssessmentLockActive,
      activeAssessmentName,
      setAssessmentLock,
      deleteExam,
      submitApprovalRequest,
      reviewApprovalRequest,
      addSubstitution,
      deleteSubstitution,
      createRoomBooking,
      reviewRoomBooking,
      transferStudentClass,
      archiveStudent,
      addDisciplineRecord,
      publishDisciplineToHonors,
      updateHonorStudent,
      deleteHonorStudent,
      createDirectorAppointment,
      updateDirectorAppointment,
      sendUrgentBroadcast,
      createSchoolRoom,
      deleteSchoolRoom,
      createLibraryResource,
      deleteLibraryResource,
      uploadSchoolFile,
      downloadProtectedFile,
      fetchProtectedFileBlobUrl,
      saveProctoringRecording,
      deleteProctoringRecording,
      sendWsMessage,
      subscribeProctoringWs,
      submitHomeworkFile,
      reviewHomeworkSubmission,
      submitFeedback,
      updateFeedbackStatus,
      deleteFeedback,
    }),
    [
      state,
      currentUser,
      isAuthChecking,
      theme,
      snowEnabled,
      lang,
      setLang,
      t,
      toasts,
      toggleTheme,
      toggleSnow,
      showToast,
      dismissToast,
      login,
      quickLogin,
      logout,
      getBearerToken,
      addDailyGrade,
      updateDailyGrade,
      deleteDailyGrade,
      updateKsqBsq,
      saveAttendanceBatch,
      addHomework,
      toggleHomeworkComplete,
      addExam,
      sendParentMessage,
      replyParentMessage,
      sendBroadcastToParents,
      sendRiskAlertToParent,
      markNotificationRead,
      markAllNotificationsRead,
      createUser,
      updateUser,
      bulkImportStudents,
      resetUserPassword,
      changeOwnPassword,
      deleteUser,
      createClass,
      createClassWithDetails,
      updateTimetableSlot,
      updateBellSchedule,
      addNewsItem,
      updateNewsItem,
      deleteNewsItem,
      unreadChatCount,
      sendChatMessage,
      markConversationRead,
      createOnlineQuiz,
      parseQuizDocx,
      verifyQuizPin,
      startQuizSession,
      fetchQuizReview,
      submitQuizAttempt,
      gradeQuizAttempt,
      addOlympiadEntry,
      addStemProject,
      isAssessmentLockActive,
      activeAssessmentName,
      setAssessmentLock,
      deleteExam,
      submitApprovalRequest,
      reviewApprovalRequest,
      addSubstitution,
      deleteSubstitution,
      createRoomBooking,
      reviewRoomBooking,
      transferStudentClass,
      archiveStudent,
      addDisciplineRecord,
      publishDisciplineToHonors,
      updateHonorStudent,
      deleteHonorStudent,
      createDirectorAppointment,
      updateDirectorAppointment,
      sendUrgentBroadcast,
      createSchoolRoom,
      deleteSchoolRoom,
      createLibraryResource,
      deleteLibraryResource,
      uploadSchoolFile,
      downloadProtectedFile,
      fetchProtectedFileBlobUrl,
      saveProctoringRecording,
      deleteProctoringRecording,
      sendWsMessage,
      subscribeProctoringWs,
      submitHomeworkFile,
      reviewHomeworkSubmission,
      submitFeedback,
      updateFeedbackStatus,
      deleteFeedback,
    ]
  );

  return (
    <SchoolContext.Provider value={contextValue}>
      {children}
    </SchoolContext.Provider>
  );
};

export function useSchool(): SchoolContextValue {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error('useSchool must be used within SchoolProvider');
  return ctx;
}
