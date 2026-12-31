import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  initPocketBase,
  isPocketBaseReady,
  pbLoadMainState,
  pbSaveMainState,
  pbSyncCollectionRecords,
} from './pocketbase.ts';
import {
  buildB2ObjectKey,
  deleteB2Object,
  getB2ObjectStream,
  isB2Configured,
  uploadBufferToB2,
  uploadFileToB2,
} from '../services/b2Storage.ts';
import { INITIAL_SCHOOL_STATE } from '../data/seedData.ts';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  resolveServerSeedEmail,
  resolveServerSeedPassword,
} from './seedCredentials.ts';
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
} from '../types/school.ts';

function scryptAsync(password: string, salt: string, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scryptAsync(password, salt, 64)).toString('hex');
  return `${salt}:${hash}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const computed = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export interface UploadedFileRecord {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  isPublic: boolean;
  scope: string;
  uploadedByUserId: string;
  createdAt: string;
  b2Key?: string;
  storageProvider?: 'local' | 'b2';
}

interface AuthUserMapping {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  schoolUserId: string;
  updatedAt: string;
}

interface ActiveAssessmentLock {
  quizId: string;
  title: string;
  startedAtMs: number;
  expiresAtMs: number;
}

interface PortalStoreData {
  state: SchoolState;
  passwordHashes: Record<string, string>;
  authUsers: Record<string, AuthUserMapping>;
  uploadedFiles: Record<string, UploadedFileRecord>;
  activeAssessments: Record<string, ActiveAssessmentLock>;
  demoPurgedV1?: boolean;
}

const DEFAULT_DIRECTOR_EMAIL = 'direktor@147thfl.edu.az';
const DEFAULT_DIRECTOR_NAME = 'Kəmalə Şahmirova';

const STORE_FILE_PATH = path.resolve(process.cwd(), '.data', 'portal-store.json');
const UPLOADS_DIR = path.resolve(process.cwd(), '.data', 'uploads');

const PERSIST_DEBOUNCE_MS = 2000;
const COLLECTION_SYNC_INTERVAL_MS = 15_000;

let storeLoadedFromPocketBase = false;
let persistInFlight: Promise<void> | null = null;
let persistDirty = false;
let persistDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let diskPersistDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let diskPersistInFlight: Promise<void> | null = null;
let diskPersistDirty = false;
let collectionSyncDirty = false;
let collectionSyncInFlight: Promise<void> | null = null;
let collectionSyncTimer: ReturnType<typeof setTimeout> | null = null;

export { initPocketBase, isPocketBaseReady };

function getUploadFilePath(id: string): string | null {
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) return null;
  return path.join(UPLOADS_DIR, `${id}.bin`);
}

let store: PortalStoreData | null = null;

interface PublicSchoolSnapshot {
  classes: SchoolClass[];
  rooms: SchoolRoom[];
  bellSchedule: BellSlot[];
  timetables: TimetableSlot[];
  news: NewsItem[];
  honors: HonorsStudent[];
  olympiads: OlympiadEntry[];
  stemProjects: StemProject[];
}

interface CachedPublicSnapshot {
  data: PublicSchoolSnapshot;
  json: string;
}

let publicSnapshotCache: CachedPublicSnapshot | null = null;
let fullStateCache: SchoolState | null = null;
let userByIdCache: Map<string, SchoolUser> | null = null;

export function invalidatePublicSnapshotCache(): void {
  publicSnapshotCache = null;
  fullStateCache = null;
}

function invalidateUserCache(): void {
  userByIdCache = null;
  fullStateCache = null;
}

function getUserByIdMap(): Map<string, SchoolUser> {
  if (userByIdCache) return userByIdCache;
  const map = new Map<string, SchoolUser>();
  for (const u of getStore().state.users) {
    map.set(u.id, u);
  }
  userByIdCache = map;
  return map;
}

function getOrBuildPublicSnapshot(): CachedPublicSnapshot {
  if (publicSnapshotCache) {
    return publicSnapshotCache;
  }
  const s = getStore().state;
  const data: PublicSchoolSnapshot = {
    classes: s.classes.slice(),
    rooms: s.rooms.slice().sort((a, b) => a.name.localeCompare(b.name)),
    bellSchedule: s.bellSchedule.slice().sort((a, b) => a.period - b.period),
    timetables: s.timetables.slice(),
    news: s.news.slice().sort((a, b) => b.date.localeCompare(a.date)),
    honors: s.honors.slice(),
    olympiads: s.olympiads.slice().sort((a, b) => b.date.localeCompare(a.date)),
    stemProjects: s.stemProjects.slice().sort((a, b) => b.score - a.score),
  };
  publicSnapshotCache = {
    data,
    json: JSON.stringify(data),
  };
  return publicSnapshotCache;
}

function clearLocalUploadsDir(): void {
  try {
    if (fs.existsSync(UPLOADS_DIR)) {
      for (const entry of fs.readdirSync(UPLOADS_DIR)) {
        if (entry.endsWith('.bin')) {
          fs.unlinkSync(path.join(UPLOADS_DIR, entry));
        }
      }
    }
  } catch {
    // Ignore cleanup errors
  }
}

function syncParentChildLinks(users: SchoolUser[]): SchoolUser[] {
  const parentIds = new Set(users.filter((u) => u.role === 'parent').map((u) => u.id));
  const studentIds = new Set(users.filter((u) => u.role === 'student').map((u) => u.id));
  const parentByChild = new Map<string, string>();
  const childrenByParent = new Map<string, Set<string>>();

  // Pass 1: authoritative student.parentId (only if parent exists and has role 'parent')
  for (const u of users) {
    if (u.role === 'student' && u.parentId && parentIds.has(u.parentId)) {
      parentByChild.set(u.id, u.parentId);
      const set = childrenByParent.get(u.parentId) || new Set<string>();
      set.add(u.id);
      childrenByParent.set(u.parentId, set);
    }
  }

  // Pass 2: fill missing student.parentId from parent.childIds (ignoring deleted/wrong-role/already-assigned)
  for (const u of users) {
    if (u.role === 'parent' && Array.isArray(u.childIds)) {
      for (const cid of u.childIds) {
        if (cid && studentIds.has(cid) && !parentByChild.has(cid)) {
          parentByChild.set(cid, u.id);
          const set = childrenByParent.get(u.id) || new Set<string>();
          set.add(cid);
          childrenByParent.set(u.id, set);
        }
      }
    }
  }

  return users.map((u) => {
    if (u.role === 'parent') {
      const merged = childrenByParent.get(u.id);
      return {
        ...u,
        childIds: merged ? Array.from(merged) : [],
      };
    }
    if (u.role === 'student') {
      const pid = parentByChild.get(u.id);
      return {
        ...u,
        parentId: pid || undefined,
      };
    }
    return u;
  });
}

function buildSeedStateSkeleton(): SchoolState {
  const adminEmail = resolveServerSeedEmail('admin');
  const existingDirector = INITIAL_SCHOOL_STATE.users.find(
    (u) => u.id === 'u_admin_1' || u.role === 'admin'
  );
  const directorUser: SchoolUser = {
    id: existingDirector?.id || 'u_admin_1',
    fullName: existingDirector?.fullName || DEFAULT_DIRECTOR_NAME,
    email: adminEmail,
    password: '',
    role: 'admin',
    phone: existingDirector?.phone || '+994 12 490 14 70',
    archived: false,
  };

  return {
    bellSchedule: INITIAL_SCHOOL_STATE.bellSchedule.map((b) => ({ ...b })),
    users: [directorUser],
    classes: [],
    rooms: [],
    timetables: [],
    grades: [],
    attendance: [],
    homeworks: [],
    homeworkSubmissions: [],
    exams: [],
    library: [],
    news: [],
    honors: [],
    notifications: [],
    messages: [],
    chatMessages: [],
    quizzes: [],
    quizAttempts: [],
    olympiads: [],
    stemProjects: [],
    approvalRequests: [],
    substitutions: [],
    roomBookings: [],
    disciplineRecords: [],
    directorAppointments: [],
    auditLogs: [],
    proctoringRecordings: [],
    feedbacks: [],
  };
}

async function createSeedStore(): Promise<PortalStoreData> {
  const state = buildSeedStateSkeleton();
  const passwordHashes: Record<string, string> = {};

  const defaultPassword = resolveServerSeedPassword('admin');
  const directorId = state.users[0]?.id || 'u_admin_1';
  passwordHashes[directorId] = await hashPassword(defaultPassword);

  return {
    state,
    passwordHashes,
    authUsers: {},
    uploadedFiles: {},
    activeAssessments: {},
    demoPurgedV1: true,
  };
}

async function syncSeedAdminFromEnv(data: PortalStoreData): Promise<boolean> {
  const rawEnvEmail = process.env['SEED_ADMIN_EMAIL']?.trim().toLowerCase();
  const rawEnvPassword = process.env['SEED_ADMIN_PASSWORD']?.trim();
  const hasSeedEnv = Boolean(rawEnvEmail || rawEnvPassword);
  if (!hasSeedEnv) {
    return false;
  }

  let changed = false;
  const targetEmail = resolveServerSeedEmail('admin');
  const targetPassword = resolveServerSeedPassword('admin');

  let adminUser = data.state.users.find(
    (u) => u.email.trim().toLowerCase() === targetEmail
  );
  if (!adminUser) {
    adminUser = data.state.users.find((u) => u.id === 'u_admin_1' || u.role === 'admin');
  }

  if (adminUser) {
    if (adminUser.email.trim().toLowerCase() !== targetEmail) {
      adminUser.email = targetEmail;
      changed = true;
    }
    if (adminUser.role !== 'admin') {
      adminUser.role = 'admin';
      changed = true;
    }
    if (adminUser.archived) {
      adminUser.archived = false;
      changed = true;
    }
    if (adminUser.password !== '') {
      adminUser.password = '';
      changed = true;
    }
  } else {
    adminUser = {
      id: 'u_admin_1',
      fullName: DEFAULT_DIRECTOR_NAME,
      email: targetEmail,
      password: '',
      role: 'admin',
      phone: '+994 12 490 14 70',
      archived: false,
    };
    data.state.users.unshift(adminUser);
    changed = true;
  }

  const existingHash = data.passwordHashes[adminUser.id] || '';
  if (!existingHash || !(await verifyPassword(targetPassword, existingHash))) {
    data.passwordHashes[adminUser.id] = await hashPassword(targetPassword);
    changed = true;
  }

  return changed;
}

function persistStoreToDiskSync(): void {
  if (!store) return;
  try {
    const dir = path.dirname(STORE_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE_PATH, JSON.stringify(store), 'utf8');
  } catch {
    // Non-fatal in read-only environments; in-memory state stays authoritative
  }
}

async function flushDiskStoreAsync(): Promise<void> {
  if (!store) return;
  if (diskPersistInFlight) {
    diskPersistDirty = true;
    return;
  }
  const serialized = JSON.stringify(store);
  diskPersistInFlight = (async () => {
    try {
      const dir = path.dirname(STORE_FILE_PATH);
      if (!fs.existsSync(dir)) {
        await fs.promises.mkdir(dir, { recursive: true });
      }
      await fs.promises.writeFile(STORE_FILE_PATH, serialized, 'utf8');
    } catch {
      // Non-fatal in read-only environments; in-memory state stays authoritative
    } finally {
      diskPersistInFlight = null;
      if (diskPersistDirty) {
        diskPersistDirty = false;
        scheduleDiskPersist();
      }
    }
  })();
}

function scheduleDiskPersist(): void {
  if (diskPersistDebounceTimer) {
    clearTimeout(diskPersistDebounceTimer);
  }
  diskPersistDebounceTimer = setTimeout(() => {
    diskPersistDebounceTimer = null;
    void flushDiskStoreAsync();
  }, PERSIST_DEBOUNCE_MS);
  diskPersistDebounceTimer.unref();
}

process.once('beforeExit', () => {
  if (diskPersistDebounceTimer) {
    clearTimeout(diskPersistDebounceTimer);
    diskPersistDebounceTimer = null;
    persistStoreToDiskSync();
  }
});

async function syncDedicatedPocketBaseCollections(snapshot: PortalStoreData): Promise<void> {
  if (!isPocketBaseReady()) return;
  const s = snapshot.state;
  await Promise.all([
    pbSyncCollectionRecords('portal_users', s.users, (u) => ({
      email: u.email || '',
      role: u.role || '',
      full_name: u.fullName || '',
    })),
    pbSyncCollectionRecords('grades', s.grades, (g) => ({
      student_id: g.studentId || '',
      class_id: g.classId || '',
      subject: g.subject || '',
    })),
    pbSyncCollectionRecords('attendance', s.attendance, (a) => ({
      student_id: a.studentId || '',
      class_id: a.classId || '',
      date: a.date || '',
      status: a.status || '',
    })),
    pbSyncCollectionRecords('schedule', s.timetables, (t) => ({
      class_id: t.classId || '',
      day: t.day || '',
    })),
    pbSyncCollectionRecords('chat', s.chatMessages, (m) => ({
      sender_id: m.senderId || '',
      recipient_id: m.recipientId || '',
      created_at_str: m.createdAt || '',
    })),
    pbSyncCollectionRecords('news', s.news, (n) => ({
      title: n.title || '',
      date: n.date || '',
    })),
    pbSyncCollectionRecords('exams', s.exams, (e) => ({
      class_id: e.classId || '',
      subject: e.subject || '',
      date: e.date || '',
    })),
    pbSyncCollectionRecords('proctoring_records', s.proctoringRecordings || [], (r) => ({
      quiz_id: r.quizId || '',
      student_id: r.studentId || '',
      class_id: r.classId || '',
      b2_key: r.b2Key || '',
      video_expired: Boolean(r.videoExpired),
    })),
  ]);
}

function scheduleDedicatedCollectionSync(): void {
  if (!isPocketBaseReady()) return;
  collectionSyncDirty = true;
  if (collectionSyncTimer) return;
  collectionSyncTimer = setTimeout(() => {
    collectionSyncTimer = null;
    if (!collectionSyncDirty || !isPocketBaseReady() || !store) return;
    if (collectionSyncInFlight) {
      scheduleDedicatedCollectionSync();
      return;
    }
    collectionSyncDirty = false;
    const current = store;
    collectionSyncInFlight = syncDedicatedPocketBaseCollections(current)
      .catch((err) => {
        console.error(
          '[STORE] PocketBase kolleksiya sinxronizasiya xətası:',
          err instanceof Error ? err.message : err
        );
      })
      .finally(() => {
        collectionSyncInFlight = null;
        if (collectionSyncDirty) {
          scheduleDedicatedCollectionSync();
        }
      });
  }, COLLECTION_SYNC_INTERVAL_MS);
  collectionSyncTimer.unref();
}

async function writeStoreToPocketBase(
  data: PortalStoreData,
  options: { syncCollectionsNow?: boolean } = {}
): Promise<void> {
  if (!isPocketBaseReady()) return;
  await pbSaveMainState({
    ...data,
    updatedAt: new Date().toISOString(),
  });
  if (options.syncCollectionsNow) {
    await syncDedicatedPocketBaseCollections(data);
  } else {
    scheduleDedicatedCollectionSync();
  }
}

function flushPocketBasePersist(): void {
  if (!isPocketBaseReady() || !store) return;
  if (persistInFlight) {
    persistDirty = true;
    return;
  }
  const current = store;
  persistInFlight = writeStoreToPocketBase(current, { syncCollectionsNow: false })
    .then(() => undefined)
    .catch((err) => {
      console.error('[STORE] PocketBase yazma xətası:', err instanceof Error ? err.message : err);
    })
    .finally(() => {
      persistInFlight = null;
      if (persistDirty) {
        persistDirty = false;
        persistStore();
      }
    });
}

function persistStore(): void {
  if (!store) return;
  fullStateCache = null;
  if (isPocketBaseReady()) {
    collectionSyncDirty = true;
    if (persistDebounceTimer) {
      clearTimeout(persistDebounceTimer);
    }
    persistDebounceTimer = setTimeout(() => {
      persistDebounceTimer = null;
      flushPocketBasePersist();
    }, PERSIST_DEBOUNCE_MS);
    return;
  }
  scheduleDiskPersist();
}

/**
 * Lightweight, zero-clone file access control check reading directly from in-memory store.
 */
export function canUserAccessFile(
  user: SchoolUser,
  file: { id: string; isPublic: boolean; uploadedByUserId: string }
): { allowed: boolean; reason?: string } {
  const s = getStore().state;
  const isProctoringFile = (s.proctoringRecordings || []).some((r) => r.fileId === file.id);
  if (isProctoringFile && user.role !== 'admin' && user.role !== 'teacher') {
    return {
      allowed: false,
      reason: 'Proktorinq qeydlərinə yalnız direktor və müəllimlər baxa bilər.',
    };
  }

  if (user.role === 'student') {
    if (file.uploadedByUserId === user.id || file.isPublic) {
      return { allowed: true };
    }
    const isAccessibleFile =
      s.homeworks.some((h) => h.classId === user.classId && h.attachmentFileId === file.id) ||
      s.quizzes.some((q) => q.classId === user.classId && q.attachmentFileId === file.id) ||
      s.library.some((l) => l.attachmentFileId === file.id);
    if (!isAccessibleFile) {
      return { allowed: false, reason: 'Bu faylı yükləmək icazəniz yoxdur.' };
    }
    return { allowed: true };
  }

  if (user.role === 'parent') {
    if (file.isPublic) return { allowed: true };
    const childSet = new Set(user.childIds || []);
    const childrenClasses = new Set<string>();
    for (const u of s.users) {
      if (childSet.has(u.id) && u.classId) {
        childrenClasses.add(u.classId);
      }
    }
    const allowed =
      s.library.some((l) => l.attachmentFileId === file.id) ||
      s.homeworks.some((h) => childrenClasses.has(h.classId) && h.attachmentFileId === file.id) ||
      s.quizzes.some((q) => childrenClasses.has(q.classId) && q.attachmentFileId === file.id) ||
      s.homeworkSubmissions.some((sub) => childSet.has(sub.studentId) && sub.fileId === file.id);
    if (!allowed) {
      return { allowed: false, reason: 'Bu faylı yükləmək icazəniz yoxdur.' };
    }
    return { allowed: true };
  }

  return { allowed: true };
}

async function hydrateLoadedStore(parsed: Partial<PortalStoreData>): Promise<{
  loaded: PortalStoreData;
  needsPersist: boolean;
} | null> {
  if (!parsed || !parsed.state || !Array.isArray(parsed.state.classes) || !Array.isArray(parsed.state.users)) {
    return null;
  }
  const fallbackState = buildSeedStateSkeleton();

  // One-time purge of legacy demo data while strictly preserving the director's email and password hash
  if (parsed.demoPurgedV1 !== true) {
    const existingDirector =
      parsed.state.users.find((u) => u.id === 'u_admin_1') ||
      parsed.state.users.find((u) => u.role === 'admin');
    const directorId = existingDirector?.id || 'u_admin_1';
    const directorUser: SchoolUser = {
      id: directorId,
      fullName: existingDirector?.fullName || DEFAULT_DIRECTOR_NAME,
      email: (existingDirector?.email || resolveServerSeedEmail('admin')).trim().toLowerCase(),
      password: '',
      role: 'admin',
      phone: existingDirector?.phone || '+994 12 490 14 70',
      archived: false,
    };

    const existingHash =
      parsed.passwordHashes?.[directorId] || parsed.passwordHashes?.['u_admin_1'] || '';
    const directorHash = existingHash || (await hashPassword(resolveServerSeedPassword('admin')));

    clearLocalUploadsDir();

    const cleanLoaded: PortalStoreData = {
      state: {
        ...fallbackState,
        users: [directorUser],
        bellSchedule:
          Array.isArray(parsed.state.bellSchedule) && parsed.state.bellSchedule.length > 0
            ? parsed.state.bellSchedule
            : fallbackState.bellSchedule,
      },
      passwordHashes: { [directorId]: directorHash },
      authUsers: {},
      uploadedFiles: {},
      activeAssessments: {},
      demoPurgedV1: true,
    };

    await syncSeedAdminFromEnv(cleanLoaded);
    return { loaded: cleanLoaded, needsPersist: true };
  }

  const hydratedUsers = syncParentChildLinks(
    parsed.state.users.map((u) => ({ ...u, password: '' }))
  );

  // Only hash missing admin password entry if needed
  const mergedPasswordHashes: Record<string, string> = { ...(parsed.passwordHashes || {}) };
  let hashesAdded = false;
  for (const user of hydratedUsers) {
    if (user.role === 'admin' && !mergedPasswordHashes[user.id]) {
      mergedPasswordHashes[user.id] = await hashPassword(resolveServerSeedPassword('admin'));
      hashesAdded = true;
    }
  }

  const loaded: PortalStoreData = {
    state: {
      ...fallbackState,
      ...parsed.state,
      users: hydratedUsers,
      news: Array.isArray(parsed.state.news) ? parsed.state.news : [],
      rooms: Array.isArray(parsed.state.rooms) ? parsed.state.rooms : [],
      proctoringRecordings: Array.isArray(parsed.state.proctoringRecordings)
        ? parsed.state.proctoringRecordings
        : [],
      feedbacks: Array.isArray(parsed.state.feedbacks)
        ? parsed.state.feedbacks
        : [],
    },
    passwordHashes: mergedPasswordHashes,
    authUsers: parsed.authUsers || {},
    uploadedFiles: { ...(parsed.uploadedFiles || {}) },
    activeAssessments: parsed.activeAssessments || {},
    demoPurgedV1: true,
  };

  const adminChanged = await syncSeedAdminFromEnv(loaded);
  return { loaded, needsPersist: adminChanged || hashesAdded };
}

function loadStoreFromDiskSyncFallback(): PortalStoreData {
  try {
    if (fs.existsSync(STORE_FILE_PATH)) {
      const raw = fs.readFileSync(STORE_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PortalStoreData>;
      if (parsed && parsed.state && Array.isArray(parsed.state.classes) && Array.isArray(parsed.state.users)) {
        const fallbackState = buildSeedStateSkeleton();
        if (parsed.demoPurgedV1 !== true) {
          const existingDirector =
            parsed.state.users.find((u) => u.id === 'u_admin_1') ||
            parsed.state.users.find((u) => u.role === 'admin');
          const directorId = existingDirector?.id || 'u_admin_1';
          const directorHash =
            parsed.passwordHashes?.[directorId] || parsed.passwordHashes?.['u_admin_1'] || '';
          return {
            state: {
              ...fallbackState,
              users: existingDirector
                ? [{ ...existingDirector, password: '', role: 'admin', archived: false }]
                : fallbackState.users,
            },
            passwordHashes: directorHash ? { [directorId]: directorHash } : {},
            authUsers: {},
            uploadedFiles: {},
            activeAssessments: {},
            demoPurgedV1: false,
          };
        }
        return {
          state: {
            ...fallbackState,
            ...parsed.state,
            users: syncParentChildLinks(parsed.state.users.map((u) => ({ ...u, password: '' }))),
            news: Array.isArray(parsed.state.news) ? parsed.state.news : [],
            rooms: Array.isArray(parsed.state.rooms) ? parsed.state.rooms : [],
            proctoringRecordings: Array.isArray(parsed.state.proctoringRecordings)
              ? parsed.state.proctoringRecordings
              : [],
            feedbacks: Array.isArray(parsed.state.feedbacks) ? parsed.state.feedbacks : [],
          },
          passwordHashes: { ...(parsed.passwordHashes || {}) },
          authUsers: parsed.authUsers || {},
          uploadedFiles: { ...(parsed.uploadedFiles || {}) },
          activeAssessments: parsed.activeAssessments || {},
          demoPurgedV1: true,
        };
      }
    }
  } catch {
    // Fallback to skeleton seed on corrupted/unreadable file
  }
  return {
    state: buildSeedStateSkeleton(),
    passwordHashes: {},
    authUsers: {},
    uploadedFiles: {},
    activeAssessments: {},
    demoPurgedV1: true,
  };
}

async function loadStoreFromDiskOrSeed(): Promise<PortalStoreData> {
  try {
    if (fs.existsSync(STORE_FILE_PATH)) {
      const raw = fs.readFileSync(STORE_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PortalStoreData>;
      const hydrated = await hydrateLoadedStore(parsed);
      if (hydrated) {
        if (hydrated.needsPersist) {
          store = hydrated.loaded;
          persistStoreToDiskSync();
        }
        invalidatePublicSnapshotCache();
        return hydrated.loaded;
      }
    }
  } catch {
    // Fallback to clean seed on corrupted/unreadable file
  }
  const seeded = await createSeedStore();
  await syncSeedAdminFromEnv(seeded);
  store = seeded;
  invalidatePublicSnapshotCache();
  persistStoreToDiskSync();
  return seeded;
}

function getStore(): PortalStoreData {
  if (!store) {
    store = loadStoreFromDiskSyncFallback();
  }
  return store;
}

export async function ensureSeeded(): Promise<void> {
  const pbOk = await initPocketBase();
  if (pbOk && isPocketBaseReady()) {
    if (storeLoadedFromPocketBase && store) {
      if (await syncSeedAdminFromEnv(store)) {
        invalidatePublicSnapshotCache();
        invalidateUserCache();
        await writeStoreToPocketBase(store);
      }
      return;
    }
    try {
      const rawData = await pbLoadMainState<Partial<PortalStoreData>>();
      if (rawData) {
        const hydrated = await hydrateLoadedStore(rawData);
        if (hydrated) {
          store = hydrated.loaded;
          storeLoadedFromPocketBase = true;
          invalidatePublicSnapshotCache();
          invalidateUserCache();
          if (hydrated.needsPersist) {
            await writeStoreToPocketBase(store, { syncCollectionsNow: true });
          } else {
            await syncDedicatedPocketBaseCollections(store);
          }
          console.info('[STORE] Portal məlumatları PocketBase bazasından yükləndi.');
          return;
        }
      }
      // PocketBase boşdursa: yerli JSON-dan miqrasiya et və ya təmiz seed yarat
      let initialData: PortalStoreData;
      try {
        if (fs.existsSync(STORE_FILE_PATH)) {
          const raw = fs.readFileSync(STORE_FILE_PATH, 'utf8');
          const hydrated = await hydrateLoadedStore(JSON.parse(raw) as Partial<PortalStoreData>);
          initialData = hydrated ? hydrated.loaded : await createSeedStore();
        } else {
          initialData = await createSeedStore();
        }
      } catch {
        initialData = await createSeedStore();
      }
      await syncSeedAdminFromEnv(initialData);
      store = initialData;
      invalidatePublicSnapshotCache();
      invalidateUserCache();
      await writeStoreToPocketBase(store, { syncCollectionsNow: true });
      storeLoadedFromPocketBase = true;
      console.info('[STORE] Portal məlumatları PocketBase bazasına ilkin olaraq yazıldı.');
      return;
    } catch (err) {
      console.warn(
        '[STORE] PocketBase-dən yükləmə alınmadı, yerli JSON fallback aktiv edilir:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  if (!store) {
    store = await loadStoreFromDiskOrSeed();
    return;
  }
  if (await syncSeedAdminFromEnv(store)) {
    invalidatePublicSnapshotCache();
    persistStore();
  }
}

export async function resetDatabaseToSeed(): Promise<SchoolState> {
  store = await createSeedStore();
  await syncSeedAdminFromEnv(store);
  invalidatePublicSnapshotCache();
  invalidateUserCache();
  clearLocalUploadsDir();
  if (isPocketBaseReady()) {
    if (persistDebounceTimer) {
      clearTimeout(persistDebounceTimer);
      persistDebounceTimer = null;
    }
    await writeStoreToPocketBase(store, { syncCollectionsNow: true });
    storeLoadedFromPocketBase = true;
  } else {
    if (diskPersistDebounceTimer) {
      clearTimeout(diskPersistDebounceTimer);
      diskPersistDebounceTimer = null;
    }
    persistStoreToDiskSync();
  }
  return loadFullSchoolState();
}

export async function loadPublicSchoolSnapshot(): Promise<PublicSchoolSnapshot> {
  return getOrBuildPublicSnapshot().data;
}

export async function loadPublicSchoolSnapshotJson(): Promise<string> {
  return getOrBuildPublicSnapshot().json;
}

export async function loadFullSchoolState(): Promise<SchoolState> {
  if (fullStateCache) {
    return fullStateCache;
  }
  const s = getStore().state;
  const pub = getOrBuildPublicSnapshot().data;
  fullStateCache = {
    users: s.users.map((u) => ({ ...u, password: '' })),
    classes: pub.classes,
    rooms: pub.rooms,
    bellSchedule: pub.bellSchedule,
    timetables: pub.timetables,
    grades: s.grades.slice(),
    attendance: s.attendance.slice(),
    homeworks: s.homeworks.slice(),
    homeworkSubmissions: s.homeworkSubmissions.slice().sort((a, b) =>
      b.submittedAt.localeCompare(a.submittedAt)
    ),
    exams: s.exams.slice(),
    library: s.library.slice(),
    news: pub.news,
    honors: pub.honors,
    notifications: s.notifications.slice(),
    messages: s.messages.slice(),
    chatMessages: s.chatMessages.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    quizzes: s.quizzes.map((q) => ({
      ...q,
      hasAccessPin: Boolean(q.accessPin || q.hasAccessPin),
    })),
    quizAttempts: s.quizAttempts.slice(),
    olympiads: pub.olympiads,
    stemProjects: pub.stemProjects,
    approvalRequests: s.approvalRequests.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    substitutions: s.substitutions.slice().sort((a, b) => b.date.localeCompare(a.date)),
    roomBookings: s.roomBookings.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    disciplineRecords: s.disciplineRecords.slice().sort((a, b) => b.date.localeCompare(a.date)),
    directorAppointments: s.directorAppointments.slice().sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    auditLogs: s.auditLogs.slice().sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    proctoringRecordings: (s.proctoringRecordings || []).slice(),
    feedbacks: (s.feedbacks || []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
  return fullStateCache;
}

export function sanitizeQuizForStudent(quiz: OnlineQuiz, includeAnswers: boolean): OnlineQuiz {
  return {
    ...quiz,
    accessPin: undefined,
    hasAccessPin: Boolean(quiz.accessPin || quiz.hasAccessPin),
    questions: quiz.questions.map((q) =>
      includeAnswers
        ? {
            ...q,
            type: q.type === 'open' ? 'open' : 'mcq',
            points: q.points ?? 1,
          }
        : {
            id: q.id,
            type: q.type === 'open' ? 'open' : 'mcq',
            text: q.text,
            options: q.type === 'open' ? [] : q.options,
            correctIndex: -1,
            points: q.points ?? 1,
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
  if (user.role === 'admin') {
    return loadFullSchoolState();
  }

  // Zero-full-clone path: read and filter directly from in-memory store arrays
  const s = getStore().state;
  const pub = getOrBuildPublicSnapshot().data;

  const basePublic = {
    classes: pub.classes,
    rooms: pub.rooms,
    bellSchedule: pub.bellSchedule,
    timetables: pub.timetables,
    library: s.library.slice(),
    news: pub.news,
    honors: pub.honors,
    olympiads: pub.olympiads,
    stemProjects: pub.stemProjects,
  };

  if (user.role === 'teacher') {
    const classSet = new Set<string>(user.teachingClassIds || []);
    if (user.homeroomClassId) classSet.add(user.homeroomClassId);
    const hasScopedClasses = classSet.size > 0;
    const isVisibleClass = (classId?: string) =>
      !hasScopedClasses || Boolean(classId && classSet.has(classId));

    const visibleQuizzes = s.quizzes
      .filter((q) => q.createdByTeacherId === user.id || isVisibleClass(q.classId))
      .map((q) => ({ ...q, hasAccessPin: Boolean(q.accessPin || q.hasAccessPin) }));
    const visibleQuizIds = new Set(visibleQuizzes.map((q) => q.id));

    return {
      ...basePublic,
      users: s.users
        .filter((u) => !u.archived || u.id === user.id)
        .map((u) => sanitizeDirectoryUser(u, user.id, 'teacher')),
      grades: s.grades.filter((g) => isVisibleClass(g.classId)),
      attendance: s.attendance.filter((a) => isVisibleClass(a.classId)),
      homeworks: s.homeworks.filter((h) => isVisibleClass(h.classId)),
      homeworkSubmissions: s.homeworkSubmissions
        .filter((sub) => isVisibleClass(sub.classId))
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
      exams: s.exams.filter((e) => isVisibleClass(e.classId)),
      notifications: s.notifications.filter((n) => isNotificationVisibleToUser(n, user)),
      messages: s.messages.filter(
        (m) =>
          m.recipientTeacherId === user.id ||
          (user.homeroomClassId ? m.classId === user.homeroomClassId : false)
      ),
      chatMessages: s.chatMessages
        .filter((c) => c.senderId === user.id || c.recipientId === user.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      quizzes: visibleQuizzes,
      quizAttempts: s.quizAttempts.filter((a) => visibleQuizIds.has(a.quizId)),
      approvalRequests: s.approvalRequests
        .filter((r) => r.requesterName === user.fullName || (r.classId && isVisibleClass(r.classId)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      substitutions: s.substitutions
        .filter(
          (sub) =>
            sub.absentTeacherId === user.id ||
            sub.substituteTeacherId === user.id ||
            isVisibleClass(sub.classId)
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
      roomBookings: s.roomBookings
        .filter((b) => b.teacherId === user.id || b.status === 'Təsdiqləndi')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      disciplineRecords: s.disciplineRecords
        .filter((d) => isVisibleClass(d.classId))
        .sort((a, b) => b.date.localeCompare(a.date)),
      directorAppointments: [],
      auditLogs: [],
      proctoringRecordings: (s.proctoringRecordings || []).filter(
        (r) => visibleQuizIds.has(r.quizId) || isVisibleClass(r.classId)
      ),
      feedbacks: [],
    };
  }

  if (user.role === 'student') {
    const myClassId = user.classId || '';
    const myAttempts = s.quizAttempts.filter((a) => a.studentId === user.id);
    const myAttemptQuizIds = new Set(myAttempts.map((a) => a.quizId));

    return {
      ...basePublic,
      users: s.users
        .filter(
          (u) =>
            u.id === user.id ||
            (!u.archived && (u.role === 'teacher' || u.role === 'admin'))
        )
        .map((u) => sanitizeDirectoryUser(u, user.id, 'student')),
      grades: s.grades.filter((g) => g.studentId === user.id),
      attendance: s.attendance.filter((a) => a.studentId === user.id),
      homeworks: s.homeworks.filter((h) => h.classId === myClassId),
      homeworkSubmissions: s.homeworkSubmissions
        .filter((sub) => sub.studentId === user.id)
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
      exams: s.exams.filter((e) => e.classId === myClassId),
      notifications: s.notifications.filter((n) => isNotificationVisibleToUser(n, user)),
      messages: [],
      chatMessages: s.chatMessages
        .filter((c) => c.senderId === user.id || c.recipientId === user.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      quizzes: s.quizzes
        .filter((q) => q.classId === myClassId)
        .map((q) => sanitizeQuizForStudent(q, myAttemptQuizIds.has(q.id))),
      quizAttempts: myAttempts,
      approvalRequests: [],
      substitutions: s.substitutions
        .filter((sub) => sub.classId === myClassId)
        .sort((a, b) => b.date.localeCompare(a.date)),
      roomBookings: [],
      disciplineRecords: s.disciplineRecords
        .filter((d) => d.studentId === user.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
      directorAppointments: [],
      auditLogs: [],
      proctoringRecordings: [],
      feedbacks: [],
    };
  }

  // Parent role (derive children from both childIds and student.parentId)
  const childIdSet = new Set(user.childIds || []);
  for (const u of s.users) {
    if (u.role === 'student' && u.parentId === user.id) {
      childIdSet.add(u.id);
    }
  }
  const childClassSet = new Set<string>();
  for (const u of s.users) {
    if (childIdSet.has(u.id) && u.classId) {
      childClassSet.add(u.classId);
    }
  }
  const childAttempts = s.quizAttempts.filter((a) => childIdSet.has(a.studentId));
  const childAttemptQuizIds = new Set(childAttempts.map((a) => a.quizId));

  return {
    ...basePublic,
    users: s.users
      .filter(
        (u) =>
          u.id === user.id ||
          childIdSet.has(u.id) ||
          (!u.archived && (u.role === 'teacher' || u.role === 'admin'))
      )
      .map((u) => sanitizeDirectoryUser(u, user.id, 'parent')),
    grades: s.grades.filter((g) => childIdSet.has(g.studentId)),
    attendance: s.attendance.filter((a) => childIdSet.has(a.studentId)),
    homeworks: s.homeworks.filter((h) => childClassSet.has(h.classId)),
    homeworkSubmissions: s.homeworkSubmissions
      .filter((sub) => childIdSet.has(sub.studentId))
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    exams: s.exams.filter((e) => childClassSet.has(e.classId)),
    notifications: s.notifications.filter((n) => isNotificationVisibleToUser(n, user)),
    messages: s.messages.filter((m) => m.parentId === user.id),
    chatMessages: s.chatMessages
      .filter((c) => c.senderId === user.id || c.recipientId === user.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    quizzes: s.quizzes
      .filter((q) => childClassSet.has(q.classId) || childAttemptQuizIds.has(q.id))
      .map((q) => ({
        ...q,
        accessPin: undefined,
        hasAccessPin: false,
        questions: [],
      })),
    quizAttempts: childAttempts,
    approvalRequests: s.approvalRequests
      .filter((r) => r.requesterName === user.fullName)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    substitutions: s.substitutions
      .filter((sub) => childClassSet.has(sub.classId))
      .sort((a, b) => b.date.localeCompare(a.date)),
    roomBookings: [],
    disciplineRecords: s.disciplineRecords
      .filter((d) => childIdSet.has(d.studentId))
      .sort((a, b) => b.date.localeCompare(a.date)),
    directorAppointments: s.directorAppointments
      .filter((a) => a.parentId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    auditLogs: [],
    proctoringRecordings: [],
    feedbacks: [],
  };
}

export type PortalAuthFailureReason =
  | 'user_not_found'
  | 'user_archived'
  | 'missing_password_hash'
  | 'password_mismatch';

export type PortalAuthResult =
  | { ok: true; user: SchoolUser }
  | {
      ok: false;
      reason: PortalAuthFailureReason;
      email: string;
      userId?: string;
      role?: UserRole;
    };

export async function authenticatePortalUserDetailed(
  email: string,
  password: string
): Promise<PortalAuthResult> {
  const data = getStore();
  const cleanEmail = email.trim().toLowerCase();
  const adminEmail = resolveServerSeedEmail('admin');
  const isDirectorAlias =
    cleanEmail === adminEmail ||
    cleanEmail === 'direktor@147thfl.edu.az' ||
    cleanEmail === 'admin@147thfl.edu.az';

  const user = isDirectorAlias
    ? data.state.users.find(
        (u) =>
          u.email.toLowerCase() === cleanEmail ||
          u.email.toLowerCase() === adminEmail ||
          u.email.toLowerCase() === 'direktor@147thfl.edu.az' ||
          u.email.toLowerCase() === 'admin@147thfl.edu.az' ||
          u.id === 'u_admin_1' ||
          u.role === 'admin'
      )
    : data.state.users.find((u) => u.email.toLowerCase() === cleanEmail);

  if (!user) {
    return { ok: false, reason: 'user_not_found', email: cleanEmail };
  }

  if (user.archived) {
    return {
      ok: false,
      reason: 'user_archived',
      email: cleanEmail,
      userId: user.id,
      role: user.role,
    };
  }

  const storedHash = data.passwordHashes[user.id] || '';
  let passMatches =
    Boolean(storedHash) &&
    ((await verifyPassword(password, storedHash)) ||
      (password.trim() !== password && (await verifyPassword(password.trim(), storedHash))));

  if (!passMatches && (user.role === 'admin' || user.id === 'u_admin_1')) {
    const configuredSeedPass = process.env['SEED_ADMIN_PASSWORD']?.trim();
    const hasCustomSeedPass =
      Boolean(configuredSeedPass) &&
      configuredSeedPass !== 'info147admin!passwd' &&
      configuredSeedPass !== 'Demo1234!';
    const expectedSeedPass = resolveServerSeedPassword('admin');
    const isAcceptedSeedPass =
      password === expectedSeedPass ||
      password.trim() === expectedSeedPass ||
      (!hasCustomSeedPass &&
        (password === DEFAULT_ADMIN_PASSWORD || password.trim() === DEFAULT_ADMIN_PASSWORD));

    if (isAcceptedSeedPass) {
      passMatches = true;
      data.passwordHashes[user.id] = await hashPassword(expectedSeedPass);
      persistStore();
    }
  }

  if (!passMatches) {
    return {
      ok: false,
      reason: storedHash ? 'password_mismatch' : 'missing_password_hash',
      email: cleanEmail,
      userId: user.id,
      role: user.role,
    };
  }

  return { ok: true, user: { ...user, password: '' } };
}

export async function authenticatePortalUser(
  email: string,
  password: string
): Promise<SchoolUser | null> {
  const result = await authenticatePortalUserDetailed(email, password);
  return result.ok ? result.user : null;
}

export async function getSchoolUserByRoleOrEmail(
  role?: UserRole,
  email?: string
): Promise<SchoolUser | null> {
  const data = getStore();
  const adminEmail = resolveServerSeedEmail('admin');
  if (email) {
    const cleanEmail = email.trim().toLowerCase();
    const isDirectorAlias =
      cleanEmail === adminEmail ||
      cleanEmail === 'direktor@147thfl.edu.az' ||
      cleanEmail === 'admin@147thfl.edu.az';
    const byEmail = isDirectorAlias
      ? data.state.users.find(
          (u) =>
            u.email.toLowerCase() === adminEmail ||
            u.email.toLowerCase() === 'direktor@147thfl.edu.az' ||
            u.email.toLowerCase() === 'admin@147thfl.edu.az' ||
            u.id === 'u_admin_1' ||
            u.role === 'admin'
        )
      : data.state.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (byEmail) return { ...byEmail, password: '' };
  }
  if (role) {
    const byRole = data.state.users.find((u) => u.role === role);
    if (byRole) return { ...byRole, password: '' };
  }
  return null;
}

export async function getSchoolUserById(id: string): Promise<SchoolUser | null> {
  const found = getUserByIdMap().get(id);
  return found ? { ...found, password: '' } : null;
}

export async function dbUpsertGradeRecord(record: GradeRecord): Promise<void> {
  const data = getStore();
  const idx = data.state.grades.findIndex((g) => g.id === record.id);
  if (idx >= 0) {
    data.state.grades[idx] = { ...record };
  } else {
    data.state.grades.push({ ...record });
  }
  persistStore();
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
  const data = getStore();
  data.state.attendance = data.state.attendance.filter(
    (a) => !(a.classId === classId && a.date === date && a.period === period)
  );
  if (entries.length > 0) {
    data.state.attendance.push(...entries.map((e) => ({ ...e })));
  }
  persistStore();
}

export async function dbInsertHomework(hw: HomeworkItem): Promise<void> {
  const data = getStore();
  data.state.homeworks.unshift({ ...hw, completedByStudentIds: [...hw.completedByStudentIds] });
  persistStore();
}

export async function dbUpdateHomeworkCompleted(
  homeworkId: string,
  completedByStudentIds: string[]
): Promise<void> {
  const data = getStore();
  const hw = data.state.homeworks.find((h) => h.id === homeworkId);
  if (hw) {
    hw.completedByStudentIds = [...completedByStudentIds];
    persistStore();
  }
}

export async function dbInsertExam(exam: ExamItem): Promise<void> {
  const data = getStore();
  data.state.exams.push({ ...exam });
  persistStore();
}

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

export async function dbCreateUser(user: SchoolUser): Promise<void> {
  const data = getStore();
  const rawPassword =
    user.password && user.password.trim().length >= 8
      ? user.password
      : crypto.randomBytes(18).toString('base64url');

  data.passwordHashes[user.id] = await hashPassword(rawPassword);
  const storedUser: SchoolUser = {
    ...user,
    email: user.email.trim().toLowerCase(),
    password: '',
  };

  // If creating a teacher with a homeroom class, detach previous homeroom teacher of that class
  if (storedUser.role === 'teacher' && storedUser.homeroomClassId) {
    storedUser.isHomeroomTeacher = true;
    const tClasses = new Set(storedUser.teachingClassIds || []);
    tClasses.add(storedUser.homeroomClassId);
    storedUser.teachingClassIds = Array.from(tClasses);
    data.state.users.forEach((u) => {
      if (u.role === 'teacher' && u.homeroomClassId === storedUser.homeroomClassId) {
        u.homeroomClassId = undefined;
        u.isHomeroomTeacher = false;
      }
    });
    const cls = data.state.classes.find((c) => c.id === storedUser.homeroomClassId);
    if (cls) {
      cls.homeroomTeacherId = storedUser.id;
    }
  }

  // If creating a parent with initial children, reassign those students cleanly
  if (storedUser.role === 'parent' && Array.isArray(storedUser.childIds) && storedUser.childIds.length > 0) {
    const picked = new Set(storedUser.childIds);
    data.state.users.forEach((u) => {
      if (u.role === 'parent' && Array.isArray(u.childIds)) {
        u.childIds = u.childIds.filter((cid) => !picked.has(cid));
      }
      if (u.role === 'student' && picked.has(u.id)) {
        u.parentId = storedUser.id;
      }
    });
  }

  data.state.users.unshift(storedUser);
  data.state.users = syncParentChildLinks(data.state.users);
  invalidateUserCache();
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbUpdateUser(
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
): Promise<{ ok: boolean; user?: SchoolUser; error?: string }> {
  const data = getStore();
  const target = data.state.users.find((u) => u.id === userId);
  if (!target) return { ok: false, error: 'İstifadəçi tapılmadı.' };

  const prevRole = target.role;
  const nextRole = updates.role || target.role;

  // Prevent removing the last admin
  if (
    prevRole === 'admin' &&
    nextRole !== 'admin' &&
    data.state.users.filter((u) => u.role === 'admin').length <= 1
  ) {
    return { ok: false, error: 'Sonuncu admin (direktor) hesabının rolunu dəyişmək olmaz.' };
  }

  if (updates.email !== undefined) {
    const normalizedEmail = updates.email.trim().toLowerCase();
    const conflict = data.state.users.find(
      (u) => u.id !== userId && u.email.trim().toLowerCase() === normalizedEmail
    );
    if (conflict) {
      return { ok: false, error: 'Bu e-poçt ünvanı başqa istifadəçiyə məxsusdur.' };
    }
    target.email = normalizedEmail;
  }

  if (updates.fullName !== undefined && updates.fullName.trim()) {
    target.fullName = updates.fullName.trim();
  }
  if (updates.phone !== undefined) {
    target.phone = updates.phone.trim() || undefined;
  }

  // If role changed, clean up old role's links
  if (prevRole !== nextRole) {
    if (prevRole === 'student') {
      data.state.users.forEach((u) => {
        if (u.role === 'parent' && Array.isArray(u.childIds)) {
          u.childIds = u.childIds.filter((cid) => cid !== userId);
        }
      });
      target.parentId = undefined;
      target.classId = undefined;
    } else if (prevRole === 'parent') {
      data.state.users.forEach((u) => {
        if (u.role === 'student' && u.parentId === userId) {
          u.parentId = undefined;
        }
      });
      target.childIds = undefined;
    } else if (prevRole === 'teacher') {
      data.state.classes.forEach((c) => {
        if (c.homeroomTeacherId === userId) {
          c.homeroomTeacherId = undefined;
        }
      });
      target.homeroomClassId = undefined;
      target.isHomeroomTeacher = undefined;
      target.teachingClassIds = undefined;
      target.subject = undefined;
    }
    target.role = nextRole;
  }

  if (nextRole === 'student') {
    if (updates.classId !== undefined) {
      target.classId =
        updates.classId && data.state.classes.some((c) => c.id === updates.classId)
          ? updates.classId
          : undefined;
    }
    if (updates.parentId !== undefined) {
      const nextParentId =
        updates.parentId &&
        data.state.users.some((u) => u.id === updates.parentId && u.role === 'parent')
          ? updates.parentId
          : undefined;
      // Remove student from ALL parents first so no stale parent keeps the child
      data.state.users.forEach((u) => {
        if (u.role === 'parent' && Array.isArray(u.childIds)) {
          u.childIds = u.childIds.filter((cid) => cid !== userId);
        }
      });
      target.parentId = nextParentId;
      if (nextParentId) {
        const newParent = data.state.users.find((u) => u.id === nextParentId && u.role === 'parent');
        if (newParent) {
          const existing = Array.isArray(newParent.childIds) ? newParent.childIds : [];
          if (!existing.includes(userId)) {
            newParent.childIds = [...existing, userId];
          }
        }
      }
    }
  } else if (nextRole === 'parent') {
    if (updates.childIds !== undefined) {
      const validStudentIds = new Set(
        updates.childIds.filter((cid) =>
          data.state.users.some((u) => u.id === cid && u.role === 'student')
        )
      );
      // Detach students that were previously linked to this parent but are now unchecked
      data.state.users.forEach((u) => {
        if (u.role === 'student' && u.parentId === userId && !validStudentIds.has(u.id)) {
          u.parentId = undefined;
        }
      });
      // Detach newly picked students from any other parent
      data.state.users.forEach((u) => {
        if (u.role === 'parent' && u.id !== userId && Array.isArray(u.childIds)) {
          u.childIds = u.childIds.filter((cid) => !validStudentIds.has(cid));
        }
        if (u.role === 'student' && validStudentIds.has(u.id)) {
          u.parentId = userId;
        }
      });
      target.childIds = Array.from(validStudentIds);
    }
  } else if (nextRole === 'teacher') {
    if (updates.subject !== undefined) {
      target.subject = updates.subject.trim() || 'Ümumi';
    }
    if (updates.teachingClassIds !== undefined) {
      target.teachingClassIds = updates.teachingClassIds.filter((cid) =>
        data.state.classes.some((c) => c.id === cid)
      );
    }
    if (updates.homeroomClassId !== undefined || updates.isHomeroomTeacher !== undefined) {
      const requestedClassId =
        updates.isHomeroomTeacher === false
          ? undefined
          : updates.homeroomClassId !== undefined
          ? updates.homeroomClassId || undefined
          : target.homeroomClassId;
      const validClass = requestedClassId
        ? data.state.classes.find((c) => c.id === requestedClassId)
        : undefined;

      // Clear previous class link for this teacher
      data.state.classes.forEach((c) => {
        if (c.homeroomTeacherId === userId && c.id !== validClass?.id) {
          c.homeroomTeacherId = undefined;
        }
      });

      if (validClass) {
        // Clear any other teacher claiming this same class as homeroom
        data.state.users.forEach((u) => {
          if (u.id !== userId && u.role === 'teacher' && u.homeroomClassId === validClass.id) {
            u.homeroomClassId = undefined;
            u.isHomeroomTeacher = false;
          }
        });
        validClass.homeroomTeacherId = userId;
        target.homeroomClassId = validClass.id;
        target.isHomeroomTeacher = true;
        const teachingSet = new Set(target.teachingClassIds || []);
        teachingSet.add(validClass.id);
        target.teachingClassIds = Array.from(teachingSet);
      } else {
        target.homeroomClassId = undefined;
        target.isHomeroomTeacher = false;
      }
    }
  }

  data.state.users = syncParentChildLinks(data.state.users);
  invalidateUserCache();
  invalidatePublicSnapshotCache();
  persistStore();
  const refreshed = data.state.users.find((u) => u.id === userId);
  return { ok: true, user: refreshed ? { ...refreshed, password: '' } : undefined };
}

export async function dbDeleteUser(userId: string): Promise<{ ok: boolean; error?: string }> {
  const data = getStore();
  const idx = data.state.users.findIndex((u) => u.id === userId);
  if (idx < 0) return { ok: false, error: 'İstifadəçi tapılmadı.' };
  const user = data.state.users[idx];
  if (user.role === 'admin' && data.state.users.filter((u) => u.role === 'admin').length <= 1) {
    return { ok: false, error: 'Sonuncu admin (direktor) hesabını silmək qadağandır.' };
  }
  data.state.users.splice(idx, 1);
  delete data.passwordHashes[userId];
  // Clean up dangling references across parents, students, and classes
  data.state.users.forEach((u) => {
    if (u.role === 'parent' && Array.isArray(u.childIds)) {
      u.childIds = u.childIds.filter((cid) => cid !== userId);
    }
    if (u.role === 'student' && u.parentId === userId) {
      u.parentId = undefined;
    }
  });
  data.state.classes.forEach((c) => {
    if (c.homeroomTeacherId === userId) {
      c.homeroomTeacherId = undefined;
    }
  });
  data.state.users = syncParentChildLinks(data.state.users);
  invalidateUserCache();
  invalidatePublicSnapshotCache();
  persistStore();
  return { ok: true };
}

export async function dbAddChildToParent(parentId: string, childId: string): Promise<void> {
  const data = getStore();
  const parent = data.state.users.find((u) => u.id === parentId && u.role === 'parent');
  const child = data.state.users.find((u) => u.id === childId && u.role === 'student');
  if (!parent || !child) return;

  // Remove child from any previous parent first to prevent dual-parent conflicts
  data.state.users.forEach((u) => {
    if (u.role === 'parent' && u.id !== parentId && Array.isArray(u.childIds)) {
      u.childIds = u.childIds.filter((cid) => cid !== childId);
    }
  });

  const existing = Array.isArray(parent.childIds) ? parent.childIds : [];
  if (!existing.includes(childId)) {
    parent.childIds = [...existing, childId];
  }
  child.parentId = parentId;
  data.state.users = syncParentChildLinks(data.state.users);
  invalidateUserCache();
  persistStore();
}

export async function dbBulkCreateUsers(users: SchoolUser[]): Promise<void> {
  if (users.length === 0) return;
  const data = getStore();
  const existingEmails = new Set(data.state.users.map((u) => u.email.toLowerCase()));

  for (const u of users) {
    const normalizedEmail = u.email.trim().toLowerCase();
    if (existingEmails.has(normalizedEmail)) continue;
    existingEmails.add(normalizedEmail);
    const rawPassword =
      u.password && u.password.trim().length >= 8
        ? u.password
        : crypto.randomBytes(18).toString('base64url');
    data.passwordHashes[u.id] = await hashPassword(rawPassword);
    data.state.users.unshift({
      ...u,
      email: normalizedEmail,
      password: '',
    });
  }
  data.state.users = syncParentChildLinks(data.state.users);
  invalidateUserCache();
  persistStore();
}

export async function dbResetUserPassword(
  userId: string,
  newPassword: string
): Promise<void> {
  const data = getStore();
  data.passwordHashes[userId] = await hashPassword(newPassword);
  persistStore();
}

export async function dbChangeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const data = getStore();
  const user = data.state.users.find((u) => u.id === userId);
  if (!user) {
    return { ok: false, error: 'İstifadəçi tapılmadı.' };
  }
  const storedHash = data.passwordHashes[userId] || '';
  const currentMatches =
    Boolean(storedHash) &&
    ((await verifyPassword(currentPassword, storedHash)) ||
      (currentPassword.trim() !== currentPassword &&
        (await verifyPassword(currentPassword.trim(), storedHash))));
  if (!currentMatches) {
    return { ok: false, error: 'Cari şifrə yanlışdır.' };
  }
  data.passwordHashes[userId] = await hashPassword(newPassword.trim());
  persistStore();
  return { ok: true };
}

export async function dbInsertClass(cls: SchoolClass): Promise<void> {
  const data = getStore();
  data.state.classes.push({ ...cls });
  invalidatePublicSnapshotCache();
  persistStore();
}

export async function dbUpdateTeacherAssignments(params: {
  teacherId: string;
  homeroomClassId?: string;
  teachingClassIds?: string[];
}): Promise<void> {
  const data = getStore();
  const teacher = data.state.users.find((u) => u.id === params.teacherId && u.role === 'teacher');
  if (!teacher) return;
  if (params.homeroomClassId !== undefined) {
    const nextClassId = params.homeroomClassId || undefined;
    // Clear old class reference if teacher moved
    data.state.classes.forEach((c) => {
      if (c.homeroomTeacherId === teacher.id && c.id !== nextClassId) {
        c.homeroomTeacherId = undefined;
      }
    });
    if (nextClassId) {
      // Clear any other teacher claiming this same class as homeroom
      data.state.users.forEach((u) => {
        if (u.id !== teacher.id && u.role === 'teacher' && u.homeroomClassId === nextClassId) {
          u.homeroomClassId = undefined;
          u.isHomeroomTeacher = false;
        }
      });
      const cls = data.state.classes.find((c) => c.id === nextClassId);
      if (cls) {
        cls.homeroomTeacherId = teacher.id;
      }
      teacher.homeroomClassId = nextClassId;
      teacher.isHomeroomTeacher = true;
      const teachingSet = new Set(teacher.teachingClassIds || []);
      teachingSet.add(nextClassId);
      teacher.teachingClassIds = Array.from(teachingSet);
    } else {
      teacher.homeroomClassId = undefined;
      teacher.isHomeroomTeacher = false;
    }
  }
  if (params.teachingClassIds !== undefined) {
    teacher.teachingClassIds = params.teachingClassIds;
  }
  invalidateUserCache();
  invalidatePublicSnapshotCache();
  persistStore();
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

export async function dbInsertQuiz(quiz: OnlineQuiz): Promise<void> {
  const data = getStore();
  const assessmentType = quiz.assessmentType ?? 'Practice';
  const proctoringMode: 'light' | 'video' =
    quiz.proctoringMode === 'video' || quiz.proctoringMode === 'light'
      ? quiz.proctoringMode
      : quiz.proctoringRequired !== undefined
        ? quiz.proctoringRequired
          ? 'video'
          : 'light'
        : assessmentType === 'BSQ'
          ? 'video'
          : 'light';
  data.state.quizzes.unshift({
    ...quiz,
    assessmentType,
    kioskRequired: Boolean(quiz.kioskRequired),
    proctoringMode,
    proctoringRequired: proctoringMode === 'video',
    hasAccessPin: Boolean(quiz.accessPin),
    syncToJournal: Boolean(quiz.syncToJournal),
  });
  persistStore();
}

export async function dbInsertProctoringRecording(
  recording: ProctoringRecording
): Promise<void> {
  const data = getStore();
  if (!Array.isArray(data.state.proctoringRecordings)) {
    data.state.proctoringRecordings = [];
  }
  data.state.proctoringRecordings.unshift({ ...recording });
  if (data.state.proctoringRecordings.length > 500) {
    data.state.proctoringRecordings = data.state.proctoringRecordings.slice(0, 500);
  }
  persistStore();
}

export async function dbListProctoringRecordings(): Promise<ProctoringRecording[]> {
  const data = getStore();
  return (data.state.proctoringRecordings || []).slice();
}

export async function dbGetProctoringRecordingById(
  id: string
): Promise<ProctoringRecording | null> {
  const data = getStore();
  return (data.state.proctoringRecordings || []).find((r) => r.id === id) || null;
}

export async function dbMarkProctoringVideosExpired(
  deletedKeys: string[],
  deletedAtIso: string
): Promise<number> {
  if (!deletedKeys.length) return 0;
  const keySet = new Set(deletedKeys);
  const data = getStore();
  const list = data.state.proctoringRecordings || [];
  let updated = 0;

  for (const rec of list) {
    const fileRec = rec.fileId ? data.uploadedFiles[rec.fileId] : undefined;
    const recB2Key = rec.b2Key || fileRec?.b2Key || '';
    if (recB2Key && keySet.has(recB2Key)) {
      rec.videoExpired = true;
      rec.videoDeletedAt = deletedAtIso;
      rec.b2Key = '';
      if (fileRec) {
        fileRec.b2Key = '';
      }
      updated += 1;
    }
  }

  if (updated > 0) {
    persistStore();
  }
  return updated;
}

export async function dbDeleteProctoringRecording(
  id: string
): Promise<ProctoringRecording | null> {
  const data = getStore();
  const list = data.state.proctoringRecordings || [];
  const existing = list.find((r) => r.id === id);
  if (!existing) return null;
  data.state.proctoringRecordings = list.filter((r) => r.id !== id);
  if (existing.fileId) {
    const fileId = existing.fileId;
    const stillReferenced =
      data.state.library.some((l) => l.attachmentFileId === fileId) ||
      data.state.homeworks.some((h) => h.attachmentFileId === fileId) ||
      data.state.quizzes.some((q) => q.attachmentFileId === fileId) ||
      data.state.homeworkSubmissions.some((s) => s.fileId === fileId) ||
      data.state.proctoringRecordings.some((r) => r.fileId === fileId);
    if (!stillReferenced) {
      const fileRec = data.uploadedFiles[fileId];
      const b2KeyToDelete = existing.b2Key || fileRec?.b2Key || '';
      if (b2KeyToDelete) {
        void deleteB2Object(b2KeyToDelete);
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

export async function dbInsertQuizAttempt(attempt: QuizAttempt): Promise<void> {
  const data = getStore();
  data.state.quizAttempts.unshift({
    ...attempt,
    kioskUsed: Boolean(attempt.kioskUsed),
    tabSwitchCount: attempt.tabSwitchCount ?? 0,
    syncedToJournal: Boolean(attempt.syncedToJournal),
    assessmentType: attempt.assessmentType ?? 'Practice',
  });
  persistStore();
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

export async function dbHasStudentQuizAttempt(
  quizId: string,
  studentId: string
): Promise<boolean> {
  return getStore().state.quizAttempts.some(
    (a) => a.quizId === quizId && a.studentId === studentId
  );
}

export async function dbAddDailyGradeAndNotify(params: {
  studentId: string;
  classId: string;
  subject: string;
  value: number | null;
  note?: string;
  period?: number;
  date: string;
  dateTime: string;
}): Promise<{ gradeRecord: GradeRecord; notifications: NotificationItem[] }> {
  const data = getStore();
  const existing = data.state.grades.find(
    (g) => g.studentId === params.studentId && g.subject === params.subject
  );

  const cleanNote = params.note?.trim() || undefined;
  const newDaily: DailyGrade = {
    id: `dg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    date: params.date,
    value: params.value,
    ...(cleanNote ? { note: cleanNote } : {}),
    ...(typeof params.period === 'number' && params.period >= 1 && params.period <= 10
      ? { period: params.period }
      : {}),
  };

  let updatedRecord: GradeRecord;
  if (existing) {
    existing.dailyGrades.push(newDaily);
    updatedRecord = existing;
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
    data.state.grades.push(updatedRecord);
  }

  const label =
    params.value !== null && cleanNote
      ? `"${params.value}" (${cleanNote})`
      : params.value !== null
      ? `"${params.value}"`
      : `"${cleanNote}"`;

  const student = data.state.users.find((u) => u.id === params.studentId);
  const createdNotifs: NotificationItem[] = [
    {
      id: `not_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      targetRole: 'student',
      targetUserId: params.studentId,
      title: 'Yeni gündəlik qiymət',
      message: `${params.subject} fənnindən (${params.date}) ${label} gündəliyə əlavə edildi.`,
      date: params.dateTime,
      read: false,
    },
  ];

  data.state.users
    .filter(
      (u) =>
        u.role === 'parent' &&
        (u.childIds?.includes(params.studentId) || student?.parentId === u.id)
    )
    .forEach((parent) => {
      createdNotifs.push({
        id: `not_p_${Date.now()}_${parent.id}`,
        targetRole: 'parent',
        targetUserId: parent.id,
        title: `${student?.fullName || 'Övladınız'} — Yeni gündəlik qeyd`,
        message: `${params.subject} fənnindən (${params.date}) ${label} qeydə alındı.`,
        date: params.dateTime,
        read: false,
      });
    });

  await dbInsertNotifications(createdNotifs);
  persistStore();
  return { gradeRecord: updatedRecord, notifications: createdNotifs };
}

export async function dbGetGradeRecordById(id: string): Promise<GradeRecord | null> {
  const data = getStore();
  const rec = data.state.grades.find((g) => g.id === id);
  return rec ? { ...rec, dailyGrades: rec.dailyGrades.slice(), ksq: rec.ksq.slice() } : null;
}

export async function dbUpdateDailyGrade(params: {
  gradeRecordId: string;
  dailyGradeId: string;
  value: number | null;
  note?: string;
  date?: string;
  period?: number;
}): Promise<GradeRecord | null> {
  const data = getStore();
  const rec = data.state.grades.find((g) => g.id === params.gradeRecordId);
  if (!rec) return null;
  const idx = rec.dailyGrades.findIndex((dg) => dg.id === params.dailyGradeId);
  if (idx < 0) return null;
  const prev = rec.dailyGrades[idx];
  const cleanNote = params.note?.trim() || undefined;
  rec.dailyGrades[idx] = {
    ...prev,
    value: params.value,
    note: cleanNote,
    ...(params.date ? { date: params.date } : {}),
    ...(params.period !== undefined
      ? params.period >= 1 && params.period <= 10
        ? { period: params.period }
        : { period: undefined }
      : {}),
  };
  persistStore();
  return rec;
}

export async function dbDeleteDailyGrade(
  gradeRecordId: string,
  dailyGradeId: string
): Promise<GradeRecord | null> {
  const data = getStore();
  const rec = data.state.grades.find((g) => g.id === gradeRecordId);
  if (!rec) return null;
  const prevLen = rec.dailyGrades.length;
  rec.dailyGrades = rec.dailyGrades.filter((dg) => dg.id !== dailyGradeId);
  if (rec.dailyGrades.length === prevLen) return null;
  persistStore();
  return rec;
}

export async function dbUpdateKsqBsqRecord(params: {
  studentId: string;
  classId: string;
  subject: string;
  ksq: number[];
  bsq: number | null;
}): Promise<GradeRecord> {
  const data = getStore();
  const existing = data.state.grades.find(
    (g) => g.studentId === params.studentId && g.subject === params.subject
  );

  const record: GradeRecord = existing
    ? {
        ...existing,
        ksq: [...params.ksq],
        bsq: params.bsq,
      }
    : {
        id: `gr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        studentId: params.studentId,
        classId: params.classId,
        subject: params.subject,
        dailyGrades: [],
        ksq: [...params.ksq],
        bsq: params.bsq,
      };

  await dbUpsertGradeRecord(record);
  return record;
}

export async function dbToggleHomeworkForStudent(
  homeworkId: string,
  studentId: string
): Promise<string[]> {
  const data = getStore();
  const hw = data.state.homeworks.find((h) => h.id === homeworkId);
  if (!hw) {
    throw new Error('Homework not found.');
  }
  const exists = hw.completedByStudentIds.includes(studentId);
  const next = exists
    ? hw.completedByStudentIds.filter((id) => id !== studentId)
    : [...hw.completedByStudentIds, studentId];
  hw.completedByStudentIds = next;
  persistStore();
  return [...next];
}

export async function dbGetQuizById(quizId: string): Promise<OnlineQuiz | null> {
  return getStore().state.quizzes.find((q) => q.id === quizId) || null;
}

export async function dbGetQuizAttemptById(attemptId: string): Promise<QuizAttempt | null> {
  return getStore().state.quizAttempts.find((a) => a.id === attemptId) || null;
}

export async function dbRecordQuizAttemptAndSync(params: {
  attempt: QuizAttempt;
  quiz: OnlineQuiz;
  studentClassId: string;
  dateTime: string;
}): Promise<{ gradeRecord?: GradeRecord; notification?: NotificationItem }> {
  const data = getStore();
  await dbInsertQuizAttempt(params.attempt);
  dbClearAssessmentLock(params.attempt.studentId, params.quiz.id);

  // Defer journal sync if attempt contains open-ended questions awaiting teacher review
  if (!params.attempt.syncedToJournal || params.attempt.pendingManualReview) {
    return {};
  }

  const existing = data.state.grades.find(
    (g) => g.studentId === params.attempt.studentId && g.subject === params.quiz.subject
  );
  const type = params.attempt.assessmentType || 'KSQ';

  const updatedRecord: GradeRecord = existing
    ? {
        ...existing,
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
}

export async function dbUpdateQuizAttemptGradeAndSync(params: {
  attemptId: string;
  quiz: OnlineQuiz;
  openScores: Record<string, number>;
  openFeedback: Record<string, string>;
  score: number;
  maxScore: number;
  percentage: number;
  grade5: 2 | 3 | 4 | 5;
  teacherName: string;
  dateTime: string;
}): Promise<{
  attempt: QuizAttempt;
  gradeRecord?: GradeRecord;
  notification?: NotificationItem;
}> {
  const data = getStore();
  const idx = data.state.quizAttempts.findIndex((a) => a.id === params.attemptId);
  if (idx < 0) {
    throw new Error('Şagirdin test nəticəsi tapılmadı.');
  }

  const prevAttempt = data.state.quizAttempts[idx];
  const wasDeferredSync = Boolean(prevAttempt.syncedToJournal && prevAttempt.pendingManualReview);
  const updatedAttempt: QuizAttempt = {
    ...prevAttempt,
    openScores: { ...params.openScores },
    openFeedback: { ...params.openFeedback },
    score: params.score,
    maxScore: params.maxScore,
    percentage: params.percentage,
    grade5: params.grade5,
    pendingManualReview: false,
    reviewedByTeacher: params.teacherName,
    reviewedAt: params.dateTime,
  };
  data.state.quizAttempts[idx] = updatedAttempt;

  let gradeRecord: GradeRecord | undefined;
  let notification: NotificationItem | undefined;

  if (updatedAttempt.syncedToJournal && (params.quiz.assessmentType === 'KSQ' || params.quiz.assessmentType === 'BSQ')) {
    const type = params.quiz.assessmentType;
    const student = data.state.users.find((u) => u.id === updatedAttempt.studentId);
    const existing = data.state.grades.find(
      (g) => g.studentId === updatedAttempt.studentId && g.subject === params.quiz.subject
    );

    if (existing) {
      const nextKsq = [...existing.ksq];
      let nextBsq = existing.bsq ?? null;
      if (type === 'KSQ') {
        if (wasDeferredSync || nextKsq.length === 0) {
          nextKsq.push(params.percentage);
        } else {
          nextKsq[nextKsq.length - 1] = params.percentage;
        }
      } else if (type === 'BSQ') {
        nextBsq = params.percentage;
      }
      gradeRecord = {
        ...existing,
        ksq: nextKsq,
        bsq: nextBsq,
      };
    } else {
      gradeRecord = {
        id: `gr_quiz_${Date.now()}`,
        studentId: updatedAttempt.studentId,
        classId: student?.classId || params.quiz.classId,
        subject: params.quiz.subject,
        dailyGrades: [],
        ksq: type === 'KSQ' ? [params.percentage] : [],
        bsq: type === 'BSQ' ? params.percentage : null,
      };
    }

    await dbUpsertGradeRecord(gradeRecord);
    notification = {
      id: `not_grade_rev_${Date.now()}`,
      targetRole: 'student',
      targetUserId: updatedAttempt.studentId,
      title: `${params.quiz.subject} — Müəllim yoxlaması tamamlandı`,
      message: `${params.quiz.title} üzrə açıq suallar yoxlanıldı. Yekun nəticə: ${params.percentage}% (${params.grade5}).`,
      date: params.dateTime,
      read: false,
    };
    await dbInsertNotifications([notification]);
  } else {
    notification = {
      id: `not_grade_rev_${Date.now()}`,
      targetRole: 'student',
      targetUserId: updatedAttempt.studentId,
      title: `${params.quiz.subject} — Test yoxlanıldı`,
      message: `${params.quiz.title} üzrə açıq suallar ${params.teacherName} tərəfindən yoxlanıldı: ${params.percentage}% (${params.grade5}).`,
      date: params.dateTime,
      read: false,
    };
    await dbInsertNotifications([notification]);
  }

  persistStore();
  return { attempt: updatedAttempt, gradeRecord, notification };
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

export async function dbDeleteExam(id: string): Promise<void> {
  const data = getStore();
  data.state.exams = data.state.exams.filter((e) => e.id !== id);
  persistStore();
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

export async function dbTransferStudentClass(
  studentId: string,
  newClassId: string
): Promise<void> {
  const data = getStore();
  const student = data.state.users.find((u) => u.id === studentId);
  if (student) student.classId = newClassId;
  for (const g of data.state.grades) {
    if (g.studentId === studentId) g.classId = newClassId;
  }
  for (const a of data.state.attendance) {
    if (a.studentId === studentId) a.classId = newClassId;
  }
  invalidateUserCache();
  persistStore();
}

export async function dbSetStudentArchiveStatus(params: {
  studentId: string;
  archived: boolean;
  archivedAt?: string;
  archiveReason?: string;
}): Promise<void> {
  const data = getStore();
  const student = data.state.users.find((u) => u.id === params.studentId);
  if (student) {
    student.archived = params.archived;
    student.archivedAt = params.archived ? params.archivedAt : undefined;
    student.archiveReason = params.archived ? params.archiveReason : undefined;
    invalidateUserCache();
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

export function dbGetClassNameById(classId?: string): string | undefined {
  if (!classId) return undefined;
  const cls = getStore().state.classes.find((c) => c.id === classId);
  return cls?.name;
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

export function dbGetUploadDiskPath(id: string): string | null {
  return getUploadFilePath(id);
}

export function dbGetTempUploadDiskPath(uploadId: string): string | null {
  if (!/^upl_[a-zA-Z0-9_-]{8,80}$/.test(uploadId)) return null;
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  return path.join(UPLOADS_DIR, `${uploadId}.part`);
}

export function dbCleanupStaleTempUploads(maxAgeMs = 60 * 60 * 1000): void {
  try {
    if (!fs.existsSync(UPLOADS_DIR)) return;
    const now = Date.now();
    for (const entry of fs.readdirSync(UPLOADS_DIR)) {
      if (!entry.endsWith('.part')) continue;
      const fullPath = path.join(UPLOADS_DIR, entry);
      const stat = fs.statSync(fullPath);
      if (now - stat.mtimeMs > maxAgeMs) {
        fs.unlinkSync(fullPath);
      }
    }
  } catch {
    // Ignore stale temp cleanup errors
  }
}

export async function dbRegisterDiskUploadedFile(
  file: Omit<UploadedFileRecord, 'dataBase64'>
): Promise<void> {
  const diskPath = getUploadFilePath(file.id);
  if (!diskPath || !fs.existsSync(diskPath)) {
    throw new Error('Yüklənmiş fayl diskdə tapılmadı.');
  }
  let b2Key = file.b2Key || '';
  let storageProvider: 'local' | 'b2' = 'local';
  if (isB2Configured()) {
    try {
      const targetKey = buildB2ObjectKey(file.scope, file.id, file.fileName);
      const uploaded = await uploadFileToB2(targetKey, diskPath, file.mimeType);
      if (uploaded?.ok) {
        b2Key = uploaded.key;
        storageProvider = 'b2';
        try {
          fs.unlinkSync(diskPath);
        } catch {
          // Keep disk copy ignored if unlink fails
        }
      }
    } catch (err) {
      console.warn(
        '[B2] Faylın Backblaze B2-yə yüklənməsi alınmadı, yerli diskdə saxlanıldı:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  const data = getStore();
  data.uploadedFiles[file.id] = {
    ...file,
    b2Key,
    storageProvider,
    dataBase64: '',
  };
  persistStore();
}

export async function dbInsertUploadedFileBuffer(
  file: Omit<UploadedFileRecord, 'dataBase64'>,
  buffer: Buffer
): Promise<void> {
  let b2Key = file.b2Key || '';
  let storageProvider: 'local' | 'b2' = 'local';
  if (isB2Configured()) {
    try {
      const targetKey = buildB2ObjectKey(file.scope, file.id, file.fileName);
      const uploaded = await uploadBufferToB2(targetKey, buffer, file.mimeType);
      if (uploaded?.ok) {
        b2Key = uploaded.key;
        storageProvider = 'b2';
      }
    } catch (err) {
      console.warn(
        '[B2] Buferin Backblaze B2-yə yüklənməsi alınmadı, yerli diskdə saxlanıldı:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  if (storageProvider === 'local') {
    const diskPath = getUploadFilePath(file.id);
    if (!diskPath) {
      throw new Error('Invalid file identifier.');
    }
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    await fs.promises.writeFile(diskPath, buffer);
  }

  const data = getStore();
  data.uploadedFiles[file.id] = {
    ...file,
    b2Key,
    storageProvider,
    dataBase64: '',
  };
  persistStore();
}

export async function dbInsertUploadedFile(file: UploadedFileRecord): Promise<void> {
  if (file.dataBase64) {
    const buf = Buffer.from(file.dataBase64, 'base64');
    await dbInsertUploadedFileBuffer(
      {
        id: file.id,
        fileName: file.fileName,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes || buf.length,
        isPublic: file.isPublic,
        scope: file.scope,
        uploadedByUserId: file.uploadedByUserId,
        createdAt: file.createdAt,
        b2Key: file.b2Key,
        storageProvider: file.storageProvider,
      },
      buf
    );
    return;
  }
  const data = getStore();
  data.uploadedFiles[file.id] = { ...file };
  persistStore();
}

export async function dbGetUploadedFileById(id: string): Promise<UploadedFileRecord | null> {
  return getStore().uploadedFiles[id] || null;
}

export async function dbGetUploadedFilePayload(
  id: string
): Promise<{ file: UploadedFileRecord; buffer: Buffer } | null> {
  const found = getStore().uploadedFiles[id];
  if (!found) return null;
  const diskPath = getUploadFilePath(id);
  if (diskPath && fs.existsSync(diskPath)) {
    return {
      file: found,
      buffer: await fs.promises.readFile(diskPath),
    };
  }
  if (found.dataBase64) {
    return {
      file: found,
      buffer: Buffer.from(found.dataBase64, 'base64'),
    };
  }
  if (found.b2Key) {
    const MAX_PAYLOAD_BUFFER_BYTES = 200 * 1024 * 1024;
    try {
      const b2Res = await getB2ObjectStream(found.b2Key);
      if (b2Res) {
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        for await (const chunk of b2Res.stream) {
          const bufChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += bufChunk.length;
          if (totalBytes > MAX_PAYLOAD_BUFFER_BYTES) {
            b2Res.stream.destroy();
            throw new Error('Fayl ölçüsü maksimum 200 MB ola bilər.');
          }
          chunks.push(bufChunk);
        }
        return {
          file: found,
          buffer: Buffer.concat(chunks),
        };
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('maksimum')) {
        throw err;
      }
      console.warn(
        '[B2] Fayl məzmunu Backblaze B2-dən oxunmadı:',
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  return {
    file: found,
    buffer: Buffer.alloc(0),
  };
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
  const data = getStore();
  const existingIdx = data.state.homeworkSubmissions.findIndex(
    (s) => s.homeworkId === params.homeworkId && s.studentId === params.studentId
  );

  const subId =
    existingIdx >= 0
      ? data.state.homeworkSubmissions[existingIdx].id
      : `hwsub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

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

  if (existingIdx >= 0) {
    data.state.homeworkSubmissions[existingIdx] = submission;
  } else {
    data.state.homeworkSubmissions.unshift(submission);
  }

  const hw = data.state.homeworks.find((h) => h.id === params.homeworkId);
  let completedByStudentIds = hw?.completedByStudentIds || [];
  if (hw && !completedByStudentIds.includes(params.studentId)) {
    completedByStudentIds = [...completedByStudentIds, params.studentId];
    hw.completedByStudentIds = completedByStudentIds;
  }

  persistStore();
  return { submission, completedByStudentIds: [...completedByStudentIds] };
}

export async function dbGetHomeworkSubmissionById(
  id: string
): Promise<HomeworkSubmission | null> {
  return getStore().state.homeworkSubmissions.find((s) => s.id === id) || null;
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
  const data = getStore();
  const sub = data.state.homeworkSubmissions.find((s) => s.id === params.id);
  if (sub) {
    sub.status = params.status;
    sub.grade = params.grade;
    sub.teacherFeedback = params.teacherFeedback;
    sub.reviewedBy = params.reviewedBy;
    sub.reviewedAt = params.reviewedAt;
  }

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
  persistStore();
  return { notification: notif };
}

export function dbStartAssessmentLock(
  userId: string,
  quizId: string,
  title: string,
  durationMinutes: number
): void {
  const data = getStore();
  const safeDuration = Math.min(240, Math.max(5, Number(durationMinutes) || 15));
  const now = Date.now();
  data.activeAssessments[userId] = {
    quizId,
    title,
    startedAtMs: now,
    expiresAtMs: now + (safeDuration + 2) * 60 * 1000,
  };
  persistStore();
}

export function dbClearAssessmentLock(userId: string, quizId?: string): void {
  const data = getStore();
  const current = data.activeAssessments[userId];
  if (!current) return;
  if (!quizId || current.quizId === quizId) {
    delete data.activeAssessments[userId];
    persistStore();
  }
}

export function dbGetActiveAssessmentLock(userId: string): {
  active: boolean;
  quizId?: string;
  title?: string;
} {
  const data = getStore();
  const entry = data.activeAssessments[userId];
  if (!entry) return { active: false };
  if (Date.now() > entry.expiresAtMs) {
    delete data.activeAssessments[userId];
    persistStore();
    return { active: false };
  }
  return { active: true, quizId: entry.quizId, title: entry.title };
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
