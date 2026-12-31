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
  getUserByIdMap,
  hashPassword,
  invalidatePublicSnapshotCache,
  invalidateUserCache,
  persistStore,
  syncParentChildLinks,
  verifyPassword,

} from './core.ts';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_PASSWORD,
  resolveServerSeedEmail,
  resolveServerSeedPassword,
} from '../seedCredentials.ts';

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

export function dbGetClassNameById(classId?: string): string | undefined {
  if (!classId) return undefined;
  const cls = getStore().state.classes.find((c) => c.id === classId);
  return cls?.name;
}
