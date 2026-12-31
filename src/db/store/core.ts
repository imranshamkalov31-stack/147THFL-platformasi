import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  initPocketBase,
  isPocketBaseReady,
  pbLoadMainState,
  pbSaveMainState,
  pbSyncCollectionRecords,
} from '../pocketbase.ts';
import {
  buildB2ObjectKey,
  deleteB2Object,
  getB2ObjectStream,
  isB2Configured,
  uploadBufferToB2,
  uploadFileToB2,
} from '../../services/b2Storage.ts';
import { INITIAL_SCHOOL_STATE } from '../../data/seedData.ts';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  resolveServerSeedEmail,
  resolveServerSeedPassword,
} from '../seedCredentials.ts';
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

export interface AuthUserMapping {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  schoolUserId: string;
  updatedAt: string;
}

export interface ActiveAssessmentLock {
  quizId: string;
  title: string;
  startedAtMs: number;
  expiresAtMs: number;
}

export interface PortalStoreData {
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
export const UPLOADS_DIR = path.resolve(process.cwd(), '.data', 'uploads');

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

export function getUploadFilePath(id: string): string | null {
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) return null;
  return path.join(UPLOADS_DIR, `${id}.bin`);
}

let store: PortalStoreData | null = null;

export interface PublicSchoolSnapshot {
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

export function invalidateUserCache(): void {
  userByIdCache = null;
  fullStateCache = null;
}

export function getUserByIdMap(): Map<string, SchoolUser> {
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

export function syncParentChildLinks(users: SchoolUser[]): SchoolUser[] {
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

export function persistStore(): void {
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

export function getStore(): PortalStoreData {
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

