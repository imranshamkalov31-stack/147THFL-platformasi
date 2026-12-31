import { useCallback, useMemo } from 'react';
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
import { sanitizePlainText } from '../../utils/sanitize';
import {
  getNowDateTimeStr,
  getTodayStr,
  MEDAL_POINTS,
  resolveClientUploadMime,
  SchoolActionDeps,
} from './types';


export function useAdminActions(
  deps: SchoolActionDeps,
  appendLocalAudit: (actionType: string, targetSummary: string, details: string) => AuditLogEntry
) {
  const { state, setState, stateRef, currentUserRef, apiRequest, getBearerToken, showToast, authTokenRef } = deps;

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

  return {
    deleteUser,
    createUser,
    updateUser,
    bulkImportStudents,
    resetUserPassword,
    changeOwnPassword,
    createClass,
    createClassWithDetails,
    updateTimetableSlot,
    updateBellSchedule,
    addNewsItem,
    updateNewsItem,
    deleteNewsItem,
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
    submitFeedback,
    updateFeedbackStatus,
    deleteFeedback,
    createSchoolRoom,
    deleteSchoolRoom,
    createLibraryResource,
    deleteLibraryResource,
  };
}
