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


export function useCommunityActions(
  deps: SchoolActionDeps,
  appendLocalAudit: (actionType: string, targetSummary: string, details: string) => AuditLogEntry
) {
  const { state, setState, stateRef, currentUser, currentUserRef, apiRequest, showToast, wsRef } = deps;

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

  return {
    sendParentMessage,
    replyParentMessage,
    sendBroadcastToParents,
    sendRiskAlertToParent,
    markNotificationRead,
    markAllNotificationsRead,
    unreadChatCount,
    sendChatMessage,
    markConversationRead,
    addOlympiadEntry,
    addStemProject,
    sendUrgentBroadcast,
  };
}
