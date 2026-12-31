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


export function useAcademicActions(
  deps: SchoolActionDeps,
  appendLocalAudit: (actionType: string, targetSummary: string, details: string) => AuditLogEntry,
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
  }>
) {
  const { setState, currentUser, currentUserRef, apiRequest, showToast } = deps;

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

  return {
    addDailyGrade,
    updateDailyGrade,
    deleteDailyGrade,
    updateKsqBsq,
    saveAttendanceBatch,
    addHomework,
    toggleHomeworkComplete,
    addExam,
    deleteExam,
    submitHomeworkFile,
    reviewHomeworkSubmission,
  };
}
