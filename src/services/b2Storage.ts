import fs from 'fs';
import { Readable } from 'stream';
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const PROCTORING_PREFIX = 'proctoring/';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

let s3Client: S3Client | null = null;
let cachedSignature = '';
let cleanupTimer: ReturnType<typeof setInterval> | null = null;

interface B2Config {
  bucket: string;
  endpoint: string;
  region: string;
  keyId: string;
  applicationKey: string;
}

function normalizeEndpoint(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function extractRegionFromEndpoint(endpoint: string): string {
  const explicit = (process.env['B2_REGION'] || '').trim();
  if (explicit) return explicit;
  const match = endpoint.match(/s3\.([a-z0-9-]+)\.backblazeb2\.com/i);
  if (match?.[1]) return match[1];
  return 'us-west-004';
}

function getB2Config(): B2Config | null {
  const bucket = (process.env['B2_BUCKET_NAME'] || '').trim();
  const endpointRaw = (process.env['B2_ENDPOINT'] || '').trim();
  const keyId = (process.env['B2_KEY_ID'] || '').trim();
  const applicationKey = (process.env['B2_APPLICATION_KEY'] || '').trim();

  if (!bucket || !endpointRaw || !keyId || !applicationKey) {
    return null;
  }

  const endpoint = normalizeEndpoint(endpointRaw);
  const region = extractRegionFromEndpoint(endpoint);
  return { bucket, endpoint, region, keyId, applicationKey };
}

export function isB2Configured(): boolean {
  return getB2Config() !== null;
}

export function getB2BucketName(): string {
  return getB2Config()?.bucket || '';
}

function getS3Client(): { client: S3Client; config: B2Config } | null {
  const config = getB2Config();
  if (!config) return null;

  const sig = `${config.bucket}|${config.endpoint}|${config.region}|${config.keyId}`;
  if (s3Client && cachedSignature === sig) {
    return { client: s3Client, config };
  }

  s3Client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.keyId,
      secretAccessKey: config.applicationKey,
    },
  });
  cachedSignature = sig;
  return { client: s3Client, config };
}

function sanitizeFileSegment(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '_')
    .slice(0, 120);
}

export function buildB2ObjectKey(scope: string, fileId: string, fileName: string): string {
  const safeId = sanitizeFileSegment(fileId);
  const safeName = sanitizeFileSegment(fileName || 'file.bin') || 'file.bin';
  if (scope === 'proctoring_recording') {
    return `${PROCTORING_PREFIX}${safeId}_${safeName}`;
  }
  if (scope === 'library_resource') {
    return `library/${safeId}_${safeName}`;
  }
  if (
    scope === 'homework_attachment' ||
    scope === 'homework_submission' ||
    scope === 'quiz_attachment'
  ) {
    return `homework/${safeId}_${safeName}`;
  }
  return `uploads/${safeId}_${safeName}`;
}

export async function uploadBufferToB2(
  key: string,
  buffer: Buffer,
  contentType: string
): Promise<{ ok: boolean; key: string; bucket: string } | null> {
  const ctx = getS3Client();
  if (!ctx) return null;

  await ctx.client.send(
    new PutObjectCommand({
      Bucket: ctx.config.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType || 'application/octet-stream',
    })
  );

  return { ok: true, key, bucket: ctx.config.bucket };
}

export async function uploadFileToB2(
  key: string,
  diskPath: string,
  contentType: string
): Promise<{ ok: boolean; key: string; bucket: string } | null> {
  const ctx = getS3Client();
  if (!ctx) return null;

  const stat = await fs.promises.stat(diskPath);
  const stream = fs.createReadStream(diskPath);
  try {
    await ctx.client.send(
      new PutObjectCommand({
        Bucket: ctx.config.bucket,
        Key: key,
        Body: stream,
        ContentLength: stat.size,
        ContentType: contentType || 'application/octet-stream',
      })
    );
  } finally {
    stream.destroy();
  }

  return { ok: true, key, bucket: ctx.config.bucket };
}

export async function getB2ObjectStream(
  key: string,
  rangeHeader?: string
): Promise<{
  stream: Readable;
  contentType?: string;
  contentLength?: number;
  contentRange?: string;
  statusCode: 200 | 206;
} | null> {
  const ctx = getS3Client();
  if (!ctx || !key) return null;

  try {
    const response = await ctx.client.send(
      new GetObjectCommand({
        Bucket: ctx.config.bucket,
        Key: key,
        ...(rangeHeader ? { Range: rangeHeader } : {}),
      })
    );

    if (!response.Body) return null;
    const bodyStream =
      response.Body instanceof Readable
        ? response.Body
        : Readable.fromWeb(response.Body as unknown as import('stream/web').ReadableStream);

    return {
      stream: bodyStream,
      contentType: response.ContentType,
      contentLength: response.ContentLength,
      contentRange: response.ContentRange,
      statusCode: response.ContentRange ? 206 : 200,
    };
  } catch (err) {
    const status = (err as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
    if (status === 404 || status === 416) {
      return null;
    }
    throw err;
  }
}

export async function headB2Object(key: string): Promise<{ sizeBytes: number; contentType?: string } | null> {
  const ctx = getS3Client();
  if (!ctx || !key) return null;
  try {
    const res = await ctx.client.send(
      new HeadObjectCommand({
        Bucket: ctx.config.bucket,
        Key: key,
      })
    );
    return {
      sizeBytes: Number(res.ContentLength || 0),
      contentType: res.ContentType,
    };
  } catch {
    return null;
  }
}

export async function deleteB2Object(key: string): Promise<boolean> {
  const ctx = getS3Client();
  if (!ctx || !key) return false;
  try {
    await ctx.client.send(
      new DeleteObjectCommand({
        Bucket: ctx.config.bucket,
        Key: key,
      })
    );
    return true;
  } catch (err) {
    console.warn('[B2] Fayl silinmədi:', key, err instanceof Error ? err.message : String(err));
    return false;
  }
}

export async function deleteB2Objects(keys: string[]): Promise<string[]> {
  const ctx = getS3Client();
  if (!ctx || keys.length === 0) return [];

  const deleted: string[] = [];
  for (let i = 0; i < keys.length; i += 1000) {
    const batch = keys.slice(i, i + 1000).filter(Boolean);
    if (batch.length === 0) continue;
    const res = await ctx.client.send(
      new DeleteObjectsCommand({
        Bucket: ctx.config.bucket,
        Delete: {
          Objects: batch.map((Key) => ({ Key })),
          Quiet: false,
        },
      })
    );
    (res.Deleted || []).forEach((item) => {
      if (item.Key) deleted.push(item.Key);
    });
  }
  return deleted;
}

/**
 * Deletes ONLY objects inside the `proctoring/` prefix older than 30 days.
 * Never touches homework/, library/, db-backup/, or uploads/ prefixes.
 */
export async function cleanupOldProctoringVideos(
  onDeletedKeys?: (deletedKeys: string[], deletedAtIso: string) => Promise<void>
): Promise<{ checked: number; deletedCount: number; deletedKeys: string[] }> {
  const ctx = getS3Client();
  if (!ctx) {
    return { checked: 0, deletedCount: 0, deletedKeys: [] };
  }

  const cutoffMs = Date.now() - THIRTY_DAYS_MS;
  const expiredKeys: string[] = [];
  let checked = 0;
  let continuationToken: string | undefined;

  do {
    const listRes = await ctx.client.send(
      new ListObjectsV2Command({
        Bucket: ctx.config.bucket,
        Prefix: PROCTORING_PREFIX,
        ContinuationToken: continuationToken,
      })
    );

    const objects = listRes.Contents || [];
    for (const obj of objects) {
      if (!obj.Key || !obj.Key.startsWith(PROCTORING_PREFIX)) continue;
      checked += 1;
      const lastModifiedMs = obj.LastModified ? obj.LastModified.getTime() : 0;
      if (lastModifiedMs > 0 && lastModifiedMs < cutoffMs) {
        expiredKeys.push(obj.Key);
      }
    }

    continuationToken = listRes.IsTruncated ? listRes.NextContinuationToken : undefined;
  } while (continuationToken);

  if (expiredKeys.length === 0) {
    return { checked, deletedCount: 0, deletedKeys: [] };
  }

  const deletedKeys = await deleteB2Objects(expiredKeys);
  const deletedAtIso = new Date().toISOString();

  if (deletedKeys.length > 0 && onDeletedKeys) {
    await onDeletedKeys(deletedKeys, deletedAtIso);
  }

  console.info(
    `[B2 CLEANUP] proctoring/ qovluğunda ${deletedKeys.length} köhnə video fayl silindi (30+ gün).`
  );

  return {
    checked,
    deletedCount: deletedKeys.length,
    deletedKeys,
  };
}

export function startProctoringCleanupScheduler(
  onDeletedKeys: (deletedKeys: string[], deletedAtIso: string) => Promise<void>
): void {
  if (cleanupTimer) return;
  if (!isB2Configured()) {
    console.info('[B2 CLEANUP] Backblaze B2 dəyişənləri təyin olunmayıb — gündəlik təmizlik gözləmə rejimindədir.');
    return;
  }

  // Run initial check shortly after startup (30s) without blocking boot
  const initialTimer = setTimeout(() => {
    void cleanupOldProctoringVideos(onDeletedKeys).catch((err) => {
      console.warn('[B2 CLEANUP] İlkin təmizlik xətası:', err instanceof Error ? err.message : String(err));
    });
  }, 30_000);
  initialTimer.unref();

  cleanupTimer = setInterval(() => {
    void cleanupOldProctoringVideos(onDeletedKeys).catch((err) => {
      console.warn('[B2 CLEANUP] Gündəlik təmizlik xətası:', err instanceof Error ? err.message : String(err));
    });
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();
}
