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
  getUploadFilePath,
  persistStore,
  UPLOADS_DIR,
  type UploadedFileRecord,

} from './core.ts';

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
