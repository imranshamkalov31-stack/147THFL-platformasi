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


export function useQuizAndFileActions(deps: SchoolActionDeps) {
  const { setState, currentUser, currentUserRef, apiRequest, getBearerToken, showToast, t } = deps;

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
        gradeRecord?: import('../../types/school').GradeRecord;
        notification?: import('../../types/school').NotificationItem;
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
        gradeRecord?: import('../../types/school').GradeRecord;
        notification?: import('../../types/school').NotificationItem;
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
          questions?: import('../../types/school').QuizQuestion[];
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

  return {
    createOnlineQuiz,
    parseQuizDocx,
    verifyQuizPin,
    startQuizSession,
    fetchQuizReview,
    submitQuizAttempt,
    gradeQuizAttempt,
    uploadSchoolFile,
    downloadProtectedFile,
    fetchProtectedFileBlobUrl,
    saveProctoringRecording,
    deleteProctoringRecording,
  };
}
