import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AttendanceRecord,
  GradeRecord,
  HomeworkItem,
  HomeworkSubmission,
  NewsCategory,
  NewsItem,
  NotificationItem,
  SchoolRoom,
  UserRole,
} from '../types/school';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOutFirebase = () => signOut(auth);

export async function getActiveFirebaseIdToken(): Promise<string | null> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return null;
  return user.getIdToken();
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function getVerifiedFirebaseUser() {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return null;
  return fbUser;
}

// ---------------------------------------------------------------------------
// School Rooms / Cabinets (Keyed by room.id)
// ---------------------------------------------------------------------------
export async function fetchSchoolRoomsFromFirestore(): Promise<SchoolRoom[]> {
  const path = 'school_rooms';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Partial<SchoolRoom>;
      return {
        id: data.id || d.id,
        name: String(data.name || d.id),
        category: String(data.category || 'Kabinet'),
        capacity: Number(data.capacity) || 30,
        floor: data.floor ? String(data.floor) : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSchoolRoomToFirestore(room: SchoolRoom): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `school_rooms/${room.id}`;
  try {
    await setDoc(doc(db, 'school_rooms', room.id), {
      id: room.id,
      name: room.name,
      category: room.category,
      capacity: Math.round(room.capacity),
      ...(room.floor ? { floor: room.floor } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSchoolRoomFromFirestore(roomId: string): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `school_rooms/${roomId}`;
  try {
    await deleteDoc(doc(db, 'school_rooms', roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Student-Parent Linkage (Keyed by studentId with parentId)
// ---------------------------------------------------------------------------
export interface StudentParentLinkRecord {
  studentId: string;
  parentId: string;
  studentName: string;
  parentName: string;
  classId?: string;
}

export async function saveStudentParentLinkToFirestore(
  link: StudentParentLinkRecord
): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `student_parent_links/${link.studentId}`;
  try {
    await setDoc(doc(db, 'student_parent_links', link.studentId), {
      studentId: link.studentId,
      parentId: link.parentId,
      studentName: link.studentName,
      parentName: link.parentName,
      ...(link.classId ? { classId: link.classId } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchStudentParentLinksFromFirestore(
  role: UserRole
): Promise<StudentParentLinkRecord[]> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return [];
  const path = 'student_parent_links';
  try {
    const colRef = collection(db, path);
    const q =
      role === 'admin' || role === 'teacher'
        ? query(colRef, limit(200))
        : role === 'parent'
        ? query(colRef, where('parentId', '==', fbUser.uid), limit(50))
        : query(colRef, where('studentId', '==', fbUser.uid), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Partial<StudentParentLinkRecord>;
      return {
        studentId: String(data.studentId || d.id),
        parentId: String(data.parentId || ''),
        studentName: String(data.studentName || ''),
        parentName: String(data.parentName || ''),
        classId: data.classId ? String(data.classId) : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// News & Public Announcements
// ---------------------------------------------------------------------------
export async function fetchNewsFromFirestore(): Promise<NewsItem[]> {
  const path = 'news';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const validCategories: NewsCategory[] = ['Xəbərlər', 'Elanlar', 'Nailiyyətlər'];
    return snap.docs
      .map((d) => {
        const data = d.data() as Partial<NewsItem>;
        const cat = validCategories.includes(data.category as NewsCategory)
          ? (data.category as NewsCategory)
          : 'Xəbərlər';
        return {
          id: String(data.id || d.id),
          title: String(data.title || ''),
          category: cat,
          date: String(data.date || ''),
          summary: String(data.summary || ''),
          content: String(data.content || data.summary || ''),
          imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
          author: String(data.author || '147 THFL'),
          featured: Boolean(data.featured),
        };
      })
      .filter((item) => Boolean(item.title))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveNewsItemToFirestore(item: NewsItem): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `news/${item.id}`;
  try {
    await setDoc(doc(db, 'news', item.id), {
      id: item.id,
      title: item.title.slice(0, 200),
      category: item.category,
      date: item.date.slice(0, 32),
      summary: item.summary.slice(0, 600),
      content: (item.content || item.summary).slice(0, 6000),
      ...(item.imageUrl ? { imageUrl: item.imageUrl.slice(0, 500) } : {}),
      author: (item.author || 'Admin').slice(0, 120),
      featured: Boolean(item.featured),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteNewsItemFromFirestore(id: string): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `news/${id}`;
  try {
    await deleteDoc(doc(db, 'news', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Academic Grades (Daily, KSQ, BSQ)
// ---------------------------------------------------------------------------
export async function fetchGradesFromFirestore(role: UserRole): Promise<GradeRecord[]> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return [];
  const path = 'grades';
  try {
    const colRef = collection(db, path);
    const q =
      role === 'admin' || role === 'teacher'
        ? query(colRef, limit(500))
        : role === 'parent'
        ? query(colRef, where('parentId', '==', fbUser.uid), limit(100))
        : query(colRef, where('studentId', '==', fbUser.uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Partial<GradeRecord>;
      return {
        id: String(data.id || d.id),
        studentId: String(data.studentId || ''),
        classId: String(data.classId || ''),
        subject: String(data.subject || ''),
        dailyGrades: Array.isArray(data.dailyGrades) ? data.dailyGrades : [],
        ksq: Array.isArray(data.ksq) ? data.ksq.map(Number) : [],
        bsq: typeof data.bsq === 'number' ? data.bsq : null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveGradeRecordToFirestore(
  record: GradeRecord,
  parentId?: string
): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `grades/${record.id}`;
  try {
    await setDoc(doc(db, 'grades', record.id), {
      id: record.id,
      studentId: record.studentId,
      classId: record.classId,
      subject: record.subject.slice(0, 80),
      dailyGrades: record.dailyGrades.slice(0, 120),
      ksq: record.ksq.slice(0, 20),
      bsq: record.bsq ?? null,
      ...(parentId ? { parentId } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Attendance Records
// ---------------------------------------------------------------------------
export async function fetchAttendanceFromFirestore(
  role: UserRole
): Promise<AttendanceRecord[]> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return [];
  const path = 'attendance';
  try {
    const colRef = collection(db, path);
    const q =
      role === 'admin' || role === 'teacher'
        ? query(colRef, limit(500))
        : role === 'parent'
        ? query(colRef, where('parentId', '==', fbUser.uid), limit(150))
        : query(colRef, where('studentId', '==', fbUser.uid), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Partial<AttendanceRecord>;
      return {
        id: String(data.id || d.id),
        studentId: String(data.studentId || ''),
        classId: String(data.classId || ''),
        date: String(data.date || ''),
        period: Number(data.period) || 1,
        subject: String(data.subject || ''),
        status:
          data.status === 'absent' || data.status === 'excused' ? data.status : 'present',
        reason: data.reason ? String(data.reason) : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAttendanceBatchToFirestore(
  records: (AttendanceRecord & { parentId?: string })[]
): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser || records.length === 0) return;
  const path = 'attendance';
  try {
    const batch = writeBatch(db);
    records.slice(0, 60).forEach((rec) => {
      batch.set(doc(db, 'attendance', rec.id), {
        id: rec.id,
        studentId: rec.studentId,
        classId: rec.classId,
        date: rec.date.slice(0, 16),
        period: Math.min(12, Math.max(1, Math.round(rec.period))),
        subject: rec.subject.slice(0, 80),
        status: rec.status,
        ...(rec.reason ? { reason: rec.reason.slice(0, 240) } : {}),
        ...(rec.parentId ? { parentId: rec.parentId } : {}),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Homeworks & Submissions
// ---------------------------------------------------------------------------
export async function fetchHomeworksFromFirestore(
  role: UserRole,
  classId?: string,
  childClassIds?: string[]
): Promise<HomeworkItem[]> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return [];
  const path = 'homeworks';
  try {
    const colRef = collection(db, path);
    let q;
    if (role === 'admin' || role === 'teacher') {
      q = query(colRef, limit(200));
    } else if (role === 'parent') {
      const validChildClasses = Array.from(
        new Set((childClassIds || []).filter((c) => typeof c === 'string' && c.trim().length > 0))
      ).slice(0, 10);
      if (validChildClasses.length === 0) return [];
      q =
        validChildClasses.length === 1
          ? query(colRef, where('classId', '==', validChildClasses[0]), limit(100))
          : query(colRef, where('classId', 'in', validChildClasses), limit(100));
    } else if (role === 'student') {
      if (!classId) return [];
      q = query(colRef, where('classId', '==', classId), limit(100));
    } else {
      return [];
    }
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Partial<HomeworkItem>;
      return {
        id: String(data.id || d.id),
        classId: String(data.classId || ''),
        subject: String(data.subject || ''),
        title: String(data.title || ''),
        description: String(data.description || ''),
        dueDate: String(data.dueDate || ''),
        teacherName: String(data.teacherName || ''),
        completedByStudentIds: Array.isArray(data.completedByStudentIds)
          ? data.completedByStudentIds.map(String)
          : [],
        requiresFileSubmission: Boolean(data.requiresFileSubmission),
        attachmentFileId: data.attachmentFileId ? String(data.attachmentFileId) : undefined,
        attachmentFileName: data.attachmentFileName ? String(data.attachmentFileName) : undefined,
        attachmentMimeType: data.attachmentMimeType ? String(data.attachmentMimeType) : undefined,
        attachmentSizeBytes:
          typeof data.attachmentSizeBytes === 'number' ? data.attachmentSizeBytes : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveHomeworkToFirestore(hw: HomeworkItem): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `homeworks/${hw.id}`;
  try {
    await setDoc(doc(db, 'homeworks', hw.id), {
      id: hw.id,
      classId: hw.classId,
      subject: hw.subject.slice(0, 80),
      title: hw.title.slice(0, 200),
      description: hw.description.slice(0, 1200),
      dueDate: hw.dueDate.slice(0, 16),
      teacherName: hw.teacherName.slice(0, 120),
      completedByStudentIds: hw.completedByStudentIds.slice(0, 200),
      requiresFileSubmission: Boolean(hw.requiresFileSubmission),
      ...(hw.attachmentFileId ? { attachmentFileId: hw.attachmentFileId } : {}),
      ...(hw.attachmentFileName
        ? { attachmentFileName: hw.attachmentFileName.slice(0, 200) }
        : {}),
      ...(hw.attachmentMimeType
        ? { attachmentMimeType: hw.attachmentMimeType.slice(0, 120) }
        : {}),
      ...(typeof hw.attachmentSizeBytes === 'number'
        ? { attachmentSizeBytes: Math.round(hw.attachmentSizeBytes) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateHomeworkCompletionInFirestore(
  homeworkId: string,
  completedByStudentIds: string[]
): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `homeworks/${homeworkId}`;
  try {
    await updateDoc(doc(db, 'homeworks', homeworkId), {
      completedByStudentIds: completedByStudentIds.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchHomeworkSubmissionsFromFirestore(
  role: UserRole
): Promise<HomeworkSubmission[]> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return [];
  if (role === 'parent') return [];
  const path = 'homework_submissions';
  try {
    const colRef = collection(db, path);
    const q =
      role === 'admin' || role === 'teacher'
        ? query(colRef, limit(200))
        : query(colRef, where('studentId', '==', fbUser.uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Partial<HomeworkSubmission>;
      return {
        id: String(data.id || d.id),
        homeworkId: String(data.homeworkId || ''),
        studentId: String(data.studentId || ''),
        studentName: String(data.studentName || ''),
        classId: String(data.classId || ''),
        fileId: String(data.fileId || ''),
        fileName: String(data.fileName || ''),
        mimeType: String(data.mimeType || ''),
        sizeBytes: Number(data.sizeBytes) || 0,
        studentNote: data.studentNote ? String(data.studentNote) : undefined,
        submittedAt: String(data.submittedAt || ''),
        status: data.status || 'Təhvil verilib',
        grade: typeof data.grade === 'number' ? data.grade : null,
        teacherFeedback: data.teacherFeedback ? String(data.teacherFeedback) : undefined,
        reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
        reviewedAt: data.reviewedAt ? String(data.reviewedAt) : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveHomeworkSubmissionToFirestore(
  sub: HomeworkSubmission
): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `homework_submissions/${sub.id}`;
  try {
    await setDoc(doc(db, 'homework_submissions', sub.id), {
      id: sub.id,
      homeworkId: sub.homeworkId,
      studentId: sub.studentId,
      studentName: sub.studentName.slice(0, 120),
      classId: sub.classId,
      fileId: sub.fileId,
      fileName: sub.fileName.slice(0, 200),
      mimeType: sub.mimeType.slice(0, 120),
      sizeBytes: Math.max(1, Math.round(sub.sizeBytes)),
      ...(sub.studentNote ? { studentNote: sub.studentNote.slice(0, 600) } : {}),
      submittedAt: sub.submittedAt.slice(0, 32),
      status: sub.status,
      grade: sub.grade ?? null,
      ...(sub.teacherFeedback ? { teacherFeedback: sub.teacherFeedback.slice(0, 1000) } : {}),
      ...(sub.reviewedBy ? { reviewedBy: sub.reviewedBy.slice(0, 120) } : {}),
      ...(sub.reviewedAt ? { reviewedAt: sub.reviewedAt.slice(0, 32) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Announcements / Notifications (Elanlar & Urgent Alerts)
// ---------------------------------------------------------------------------
export async function fetchNotificationsFromFirestore(
  role: UserRole
): Promise<NotificationItem[]> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return [];
  const path = 'notifications';
  try {
    const colRef = collection(db, path);
    if (role === 'admin') {
      const snap = await getDocs(query(colRef, limit(200)));
      return snap.docs.map((d) => {
        const data = d.data() as Partial<NotificationItem>;
        return {
          id: String(data.id || d.id),
          targetRole: (data.targetRole || 'all') as NotificationItem['targetRole'],
          targetUserId: data.targetUserId ? String(data.targetUserId) : undefined,
          title: String(data.title || ''),
          message: String(data.message || ''),
          date: String(data.date || ''),
          read: Boolean(data.read),
        };
      });
    }

    const queries = [
      getDocs(query(colRef, where('targetUserId', '==', fbUser.uid), limit(100))),
      getDocs(query(colRef, where('targetRole', '==', 'all'), limit(50))),
    ];
    if (role === 'teacher') {
      queries.push(getDocs(query(colRef, where('targetRole', '==', 'teacher'), limit(50))));
    }
    const snaps = await Promise.all(queries);
    const map = new Map<string, NotificationItem>();
    snaps.forEach((snap) => {
      snap.docs.forEach((d) => {
        const data = d.data() as Partial<NotificationItem>;
        const id = String(data.id || d.id);
        map.set(id, {
          id,
          targetRole: (data.targetRole || 'all') as NotificationItem['targetRole'],
          targetUserId: data.targetUserId ? String(data.targetUserId) : undefined,
          title: String(data.title || ''),
          message: String(data.message || ''),
          date: String(data.date || ''),
          read: Boolean(data.read),
        });
      });
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveNotificationsToFirestore(
  items: NotificationItem[]
): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser || items.length === 0) return;
  const path = 'notifications';
  try {
    const batch = writeBatch(db);
    items.slice(0, 60).forEach((item) => {
      batch.set(doc(db, 'notifications', item.id), {
        id: item.id,
        targetRole: item.targetRole,
        ...(item.targetUserId ? { targetUserId: item.targetUserId } : {}),
        title: item.title.slice(0, 200),
        message: item.message.slice(0, 1500),
        date: item.date.slice(0, 32),
        read: Boolean(item.read),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markNotificationReadInFirestore(id: string): Promise<void> {
  const fbUser = getVerifiedFirebaseUser();
  if (!fbUser) return;
  const path = `notifications/${id}`;
  try {
    await updateDoc(doc(db, 'notifications', id), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
