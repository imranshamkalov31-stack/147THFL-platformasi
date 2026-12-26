import crypto from 'crypto';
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
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const PROCTORING_PREFIX = 'proctoring/';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

let s3Client: S3Client | null = null;
let cachedSignature = '';
let cleanupTimer: ReturnType<typeof setInterval> | null = null;
const loggedEndpointWarnings = new Set<string>();

function warnOnce(key: string, message: string): void {
  if (loggedEndpointWarnings.has(key)) return;
  loggedEndpointWarnings.add(key);
  console.warn(message);
}

interface B2Config {
  bucket: string;
  endpoint: string;
  region: string;
  keyId: string;
  applicationKey: string;
}

function sanitizeRegion(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  const match = trimmed.match(/([a-z]{2}-[a-z0-9-]+-\d+)/);
  return match?.[1] || '';
}

function extractRegionFromEndpoint(endpoint: string, explicitRegion: string): string {
  const explicit = sanitizeRegion(explicitRegion);
  if (explicit) return explicit;
  const match = endpoint.match(/s3\.([a-z0-9-]+)\.backblazeb2\.com/i);
  if (match?.[1]) return match[1].toLowerCase();
  return 'us-west-004';
}

function normalizeEndpoint(raw: string, bucket: string, explicitRegion: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const withScheme =
    trimmed.startsWith('https://') || trimmed.startsWith('http://')
      ? trimmed
      : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    warnOnce(`invalid:${trimmed}`, `[B2] B2_ENDPOINT düzgün URL deyil: "${trimmed}".`);
    return '';
  }

  let host = parsed.host.toLowerCase();
  const bucketLower = bucket.trim().toLowerCase();
  const cleanRegion = sanitizeRegion(explicitRegion);

  // Strip accidental virtual-host bucket prefix: <bucket>.s3.<region>.backblazeb2.com -> s3.<region>.backblazeb2.com
  if (bucketLower && host.startsWith(`${bucketLower}.s3.`)) {
    host = host.slice(bucketLower.length + 1);
    warnOnce(
      `vhost:${host}`,
      `[B2] B2_ENDPOINT virtual-host prefiksindən təmizləndi: ${parsed.protocol}//${host}`
    );
  } else if (/^[^.]+\.s3\.[a-z0-9-]+\.backblazeb2\.com$/i.test(host) && !host.startsWith('s3.')) {
    host = host.replace(/^[^.]+\.(s3\.)/i, '$1');
    warnOnce(
      `vhost-generic:${host}`,
      `[B2] B2_ENDPOINT S3 host formatına çevrildi: ${parsed.protocol}//${host}`
    );
  }

  // Handle non-S3 or incomplete Backblaze hosts (backblazeb2.com, www.backblazeb2.com, s3.backblazeb2.com, api*.backblazeb2.com, f00*.backblazeb2.com)
  const isNonS3BackblazeHost =
    /^(?:www\.|s3\.|api\d*\.|f\d+\.)?backblazeb2\.com$/i.test(host);
  if (isNonS3BackblazeHost) {
    if (cleanRegion) {
      const derived = `https://s3.${cleanRegion}.backblazeb2.com`;
      warnOnce(
        `derived:${host}:${derived}`,
        `[B2] B2_ENDPOINT olaraq S3 olmayan Backblaze ünvanı (${host}) verilib. B2_REGION əsasında S3 endpoint avtomatik istifadə olunur: ${derived}`
      );
      return derived;
    }
    warnOnce(
      `missing-region:${host}`,
      `[B2] B2_ENDPOINT olaraq S3 olmayan Backblaze ünvanı (${host}) verilib və B2_REGION təyin edilməyib. Zəhmət olmasa S3 endpoint təyin edin (məs: https://s3.eu-central-003.backblazeb2.com).`
    );
    return '';
  }

  if (parsed.pathname && parsed.pathname !== '/') {
    warnOnce(
      `path:${host}:${parsed.pathname}`,
      `[B2] B2_ENDPOINT içindəki əlavə yol (${parsed.pathname}) çıxarıldı: ${parsed.protocol}//${host}`
    );
  }

  // Strip any accidental path/query so forcePathStyle constructs /<bucket>/<key> cleanly
  return `${parsed.protocol}//${host}`;
}

function cleanEnvValue(raw: string | undefined, varName: string): string {
  const trimmed = (raw || '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    warnOnce(
      `quotes:${varName}`,
      `[B2] ${varName} ətrafındakı dırnaq işarələri avtomatik təmizləndi. Env dəyişənini dırnaqsız daxil etməyiniz tövsiyə olunur.`
    );
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getB2Config(): B2Config | null {
  const bucket = cleanEnvValue(process.env['B2_BUCKET_NAME'], 'B2_BUCKET_NAME');
  const endpointRaw = cleanEnvValue(process.env['B2_ENDPOINT'], 'B2_ENDPOINT');
  const explicitRegion = cleanEnvValue(process.env['B2_REGION'], 'B2_REGION');
  const keyId = cleanEnvValue(process.env['B2_KEY_ID'], 'B2_KEY_ID');
  const applicationKey = cleanEnvValue(process.env['B2_APPLICATION_KEY'], 'B2_APPLICATION_KEY');

  if (!bucket || !endpointRaw || !keyId || !applicationKey) {
    return null;
  }

  if (/^K00\d/i.test(keyId) && /^00\d/i.test(applicationKey)) {
    warnOnce(
      'swapped-keys',
      '[B2] B2_KEY_ID və B2_APPLICATION_KEY yerləri dəyişik görünür (keyID adətən "00...", applicationKey isə "K00..." ilə başlayır).'
    );
  }
  if (/\s/.test(keyId) || /\s/.test(applicationKey)) {
    warnOnce(
      'ws-in-keys',
      '[B2] B2_KEY_ID və ya B2_APPLICATION_KEY daxilində boşluq/sətir sonu simvolu aşkarlandı.'
    );
  }

  const endpoint = normalizeEndpoint(endpointRaw, bucket, explicitRegion);
  if (!endpoint) {
    return null;
  }
  const region = extractRegionFromEndpoint(endpoint, explicitRegion);
  return { bucket, endpoint, region, keyId, applicationKey };
}

function formatB2Error(err: unknown, config?: B2Config | null): string {
  const message = err instanceof Error ? err.message : String(err);
  const resp = (
    err as {
      $response?: {
        statusCode?: number;
        headers?: Record<string, string | undefined>;
      };
    }
  )?.$response;

  const statusCode = resp?.statusCode;
  const contentType =
    resp?.headers?.['content-type'] || resp?.headers?.['Content-Type'] || '';
  const metaParts: string[] = [];
  if (config?.endpoint) metaParts.push(`endpoint=${config.endpoint}`);
  if (config?.region) metaParts.push(`region=${config.region}`);
  if (statusCode) metaParts.push(`HTTP ${statusCode}`);
  if (contentType) metaParts.push(`content-type=${contentType}`);

  const isXmlParseErr =
    message.includes('XML parse error') || message.includes('Deserialization error');
  const isSignatureErr =
    /signature/i.test(message) || message.includes('SignatureDoesNotMatch') || statusCode === 403;

  let hint = '';
  if (isXmlParseErr) {
    hint =
      ' (B2_ENDPOINT dəyərini "https://s3.<region>.backblazeb2.com" formatında, bucket adı və əlavə yol olmadan təyin edin; B2_KEY_ID və B2_APPLICATION_KEY isə S3 uyğun Application Key olmalıdır.)';
  } else if (isSignatureErr) {
    hint =
      ' (B2_KEY_ID və B2_APPLICATION_KEY dəyərlərini yoxlayın: Master Key deyil, bu bucket üçün yaradılmış eyni Application Key cütü olmalıdır, yerləri dəyişik olmamalıdır, ətrafında dırnaq/boşluq qalmamalıdır və "listFiles / readFiles / writeFiles / deleteFiles" icazələri aktiv olmalıdır. Əgər açar köhnəlibsə Backblaze-də yeni Application Key yaradıb env dəyişənlərini yeniləyin.)';
  }

  return `${message}${metaParts.length ? ` [${metaParts.join(', ')}]` : ''}${hint}`;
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

  const secretHash = crypto.createHash('sha256').update(config.applicationKey).digest('hex').slice(0, 12);
  const sig = `${config.bucket}|${config.endpoint}|${config.region}|${config.keyId}|${secretHash}`;
  if (s3Client && cachedSignature === sig) {
    return { client: s3Client, config };
  }

  s3Client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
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

export async function getB2PresignedDownloadUrl(
  key: string,
  options?: {
    fileName?: string;
    contentType?: string;
    inline?: boolean;
    expiresInSec?: number;
  }
): Promise<string | null> {
  const ctx = getS3Client();
  if (!ctx || !key) return null;

  const normalizedType = (options?.contentType || '').split(';')[0].trim().toLowerCase();
  const isMedia = normalizedType.startsWith('video/') || normalizedType.startsWith('audio/');
  const useInline = Boolean(options?.inline || isMedia);
  const safeFileName = (options?.fileName || 'file').replace(/[\r\n"\\]/g, '_');
  const disposition = useInline
    ? `inline; filename*=UTF-8''${encodeURIComponent(safeFileName)}`
    : `attachment; filename*=UTF-8''${encodeURIComponent(safeFileName)}`;

  const command = new GetObjectCommand({
    Bucket: ctx.config.bucket,
    Key: key,
    ResponseContentDisposition: disposition,
    ...(normalizedType ? { ResponseContentType: normalizedType } : {}),
  });

  const expiresIn = Math.max(60, Math.min(3600, Math.round(options?.expiresInSec ?? 900)));
  return getSignedUrl(ctx.client, command, { expiresIn });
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
      console.warn('[B2 CLEANUP] İlkin təmizlik xətası:', formatB2Error(err, getB2Config()));
    });
  }, 30_000);
  initialTimer.unref();

  cleanupTimer = setInterval(() => {
    void cleanupOldProctoringVideos(onDeletedKeys).catch((err) => {
      console.warn('[B2 CLEANUP] Gündəlik təmizlik xətası:', formatB2Error(err, getB2Config()));
    });
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();
}
