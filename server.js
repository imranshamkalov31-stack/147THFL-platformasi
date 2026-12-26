// src/loadEnv.ts
import dotenv from "dotenv";
var legacyAdminPlaceholders = /* @__PURE__ */ new Set(["info147admin!passwd", "Demo1234!"]);
if (process.env.SEED_ADMIN_PASSWORD && legacyAdminPlaceholders.has(process.env.SEED_ADMIN_PASSWORD.trim())) {
  delete process.env.SEED_ADMIN_PASSWORD;
}
dotenv.config();

// server.ts
import crypto4 from "crypto";
import express from "express";
import compression from "compression";
import fs3 from "fs";
import http from "http";
import path2 from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { createProxyMiddleware } from "http-proxy-middleware";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// src/db/pocketbase.ts
import PocketBase from "pocketbase";
var DEFAULT_POCKETBASE_URL = "http://127.0.0.1:8090";
var pbClient = null;
var pbReady = false;
var pbInitPromise = null;
function getPocketBaseUrl() {
  const raw = (process.env["POCKETBASE_URL"] || DEFAULT_POCKETBASE_URL).trim();
  return raw.replace(/\/+$/, "");
}
function isPocketBaseReady() {
  return pbReady && pbClient !== null;
}
function getPocketBaseClient() {
  return pbReady ? pbClient : null;
}
function baseKeyDataFields() {
  return [
    {
      name: "record_key",
      type: "text",
      required: true
    },
    {
      name: "data",
      type: "json",
      required: false,
      maxSize: 2e7
    }
  ];
}
function buildCollectionDefinitions() {
  return [
    {
      name: "portal_state",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "state_key", type: "text", required: true },
        { name: "payload", type: "json", required: false, maxSize: 5e7 }
      ],
      indexes: ["CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_state_key ON portal_state (state_key)"]
    },
    {
      name: "portal_users",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "record_key", type: "text", required: true },
        { name: "email", type: "text", required: false },
        { name: "role", type: "text", required: false },
        { name: "full_name", type: "text", required: false },
        { name: "data", type: "json", required: false, maxSize: 2e6 }
      ],
      indexes: ["CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_users_key ON portal_users (record_key)"]
    },
    {
      name: "grades",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "record_key", type: "text", required: true },
        { name: "student_id", type: "text", required: false },
        { name: "class_id", type: "text", required: false },
        { name: "subject", type: "text", required: false },
        { name: "data", type: "json", required: false, maxSize: 5e6 }
      ],
      indexes: ["CREATE UNIQUE INDEX IF NOT EXISTS idx_grades_key ON grades (record_key)"]
    },
    {
      name: "attendance",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "record_key", type: "text", required: true },
        { name: "student_id", type: "text", required: false },
        { name: "class_id", type: "text", required: false },
        { name: "date", type: "text", required: false },
        { name: "status", type: "text", required: false },
        { name: "data", type: "json", required: false, maxSize: 2e6 }
      ],
      indexes: ["CREATE UNIQUE INDEX IF NOT EXISTS idx_attendance_key ON attendance (record_key)"]
    },
    {
      name: "schedule",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "record_key", type: "text", required: true },
        { name: "class_id", type: "text", required: false },
        { name: "day", type: "text", required: false },
        { name: "data", type: "json", required: false, maxSize: 2e6 }
      ],
      indexes: ["CREATE UNIQUE INDEX IF NOT EXISTS idx_schedule_key ON schedule (record_key)"]
    },
    {
      name: "chat",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "record_key", type: "text", required: true },
        { name: "sender_id", type: "text", required: false },
        { name: "recipient_id", type: "text", required: false },
        { name: "created_at_str", type: "text", required: false },
        { name: "data", type: "json", required: false, maxSize: 2e6 }
      ],
      indexes: ["CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_key ON chat (record_key)"]
    },
    {
      name: "news",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "record_key", type: "text", required: true },
        { name: "title", type: "text", required: false },
        { name: "date", type: "text", required: false },
        { name: "data", type: "json", required: false, maxSize: 5e6 }
      ],
      indexes: ["CREATE UNIQUE INDEX IF NOT EXISTS idx_news_key ON news (record_key)"]
    },
    {
      name: "exams",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "record_key", type: "text", required: true },
        { name: "class_id", type: "text", required: false },
        { name: "subject", type: "text", required: false },
        { name: "date", type: "text", required: false },
        { name: "data", type: "json", required: false, maxSize: 2e6 }
      ],
      indexes: ["CREATE UNIQUE INDEX IF NOT EXISTS idx_exams_key ON exams (record_key)"]
    },
    {
      name: "proctoring_records",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: [
        { name: "record_key", type: "text", required: true },
        { name: "quiz_id", type: "text", required: false },
        { name: "student_id", type: "text", required: false },
        { name: "class_id", type: "text", required: false },
        { name: "b2_key", type: "text", required: false },
        { name: "video_expired", type: "bool", required: false },
        { name: "data", type: "json", required: false, maxSize: 5e6 }
      ],
      indexes: [
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_proctoring_records_key ON proctoring_records (record_key)"
      ]
    },
    {
      name: "portal_files_meta",
      type: "base",
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
      fields: baseKeyDataFields(),
      indexes: [
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_files_meta_key ON portal_files_meta (record_key)"
      ]
    }
  ];
}
async function ensureCollections(pb) {
  const existing = await pb.collections.getFullList({ requestKey: null });
  const existingNames = new Set(existing.map((c) => c.name));
  for (const def of buildCollectionDefinitions()) {
    if (existingNames.has(def.name)) continue;
    try {
      await pb.collections.create(def, { requestKey: null });
      console.info(`[POCKETBASE] Kolleksiya yarad\u0131ld\u0131: ${def.name}`);
    } catch (err) {
      console.warn(
        `[POCKETBASE] Kolleksiya yarad\u0131lmad\u0131 (${def.name}):`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }
}
async function authenticateSuperuser(pb) {
  const email = (process.env["ADMIN_EMAIL"] || process.env["SEED_ADMIN_EMAIL"] || "").trim();
  const password = (process.env["ADMIN_PASSWORD"] || process.env["SEED_ADMIN_PASSWORD"] || "").trim();
  if (!email || !password) {
    console.warn(
      "[POCKETBASE] ADMIN_EMAIL / ADMIN_PASSWORD t\u0259yin olunmay\u0131b \u2014 kolleksiyalar\u0131n yarad\u0131lmas\u0131 \xFC\xE7\xFCn superuser giri\u015Fi t\u0259l\u0259b olunur."
    );
    return false;
  }
  try {
    await pb.collection("_superusers").authWithPassword(email, password, { requestKey: null });
    return true;
  } catch (err) {
    console.warn(
      "[POCKETBASE] Superuser giri\u015Fi u\u011Fursuz oldu:",
      err instanceof Error ? err.message : String(err)
    );
    return false;
  }
}
async function initPocketBase() {
  if (pbInitPromise) return pbInitPromise;
  pbInitPromise = (async () => {
    const url = getPocketBaseUrl();
    const client = new PocketBase(url);
    client.autoCancellation(false);
    try {
      const healthRes = await fetch(`${url}/api/health`, {
        signal: AbortSignal.timeout(2500)
      });
      if (!healthRes.ok) {
        throw new Error(`HTTP ${healthRes.status}`);
      }
    } catch {
      console.info(
        `[POCKETBASE] ${url} \u0259l\xE7atan deyil \u2014 avtomatik yerli JSON fallback rejimi aktiv edildi.`
      );
      pbClient = null;
      pbReady = false;
      return false;
    }
    const authed = await authenticateSuperuser(client);
    if (!authed) {
      pbClient = null;
      pbReady = false;
      return false;
    }
    try {
      await ensureCollections(client);
      pbClient = client;
      pbReady = true;
      console.info(`[POCKETBASE] U\u011Furla qo\u015Fuldu v\u0259 kolleksiyalar haz\u0131rd\u0131r (${url}).`);
      return true;
    } catch (err) {
      console.warn(
        "[POCKETBASE] Ba\u015Flatma x\u0259tas\u0131 \u2014 yerli JSON fallback istifad\u0259 olunacaq:",
        err instanceof Error ? err.message : String(err)
      );
      pbClient = null;
      pbReady = false;
      return false;
    }
  })();
  return pbInitPromise;
}
async function pbLoadMainState() {
  const pb = getPocketBaseClient();
  if (!pb) return null;
  try {
    const record = await pb.collection("portal_state").getFirstListItem(`state_key = "main_store"`, { requestKey: null });
    return record?.payload ?? null;
  } catch {
    return null;
  }
}
async function pbSaveMainState(payload) {
  const pb = getPocketBaseClient();
  if (!pb) return;
  try {
    const existing = await pb.collection("portal_state").getFirstListItem(`state_key = "main_store"`, { requestKey: null });
    await pb.collection("portal_state").update(existing.id, { state_key: "main_store", payload }, { requestKey: null });
  } catch {
    await pb.collection("portal_state").create({ state_key: "main_store", payload }, { requestKey: null });
  }
}
async function pbSyncCollectionRecords(collectionName, items, mapExtraFields) {
  const pb = getPocketBaseClient();
  if (!pb) return;
  try {
    const existingList = await pb.collection(collectionName).getFullList({
      fields: "id,record_key",
      requestKey: null
    });
    const existingByKey = /* @__PURE__ */ new Map();
    for (const row of existingList) {
      if (typeof row.record_key === "string") {
        existingByKey.set(row.record_key, row.id);
      }
    }
    const activeKeys = /* @__PURE__ */ new Set();
    for (const item of items) {
      const key = String(item.id);
      activeKeys.add(key);
      const body = {
        record_key: key,
        ...mapExtraFields(item),
        data: item
      };
      const existingId = existingByKey.get(key);
      if (existingId) {
        await pb.collection(collectionName).update(existingId, body, { requestKey: null });
      } else {
        await pb.collection(collectionName).create(body, { requestKey: null });
      }
    }
    for (const [key, pbId] of existingByKey.entries()) {
      if (!activeKeys.has(key)) {
        await pb.collection(collectionName).delete(pbId, { requestKey: null }).catch(() => void 0);
      }
    }
  } catch (err) {
    console.warn(
      `[POCKETBASE] ${collectionName} sinxronizasiyas\u0131 u\u011Fursuz oldu:`,
      err instanceof Error ? err.message : String(err)
    );
  }
}

// src/services/b2Storage.ts
import crypto from "crypto";
import fs from "fs";
import { Readable } from "stream";
import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
var PROCTORING_PREFIX = "proctoring/";
var THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1e3;
var CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1e3;
var s3Client = null;
var cachedSignature = "";
var cleanupTimer = null;
var loggedEndpointWarnings = /* @__PURE__ */ new Set();
function warnOnce(key, message) {
  if (loggedEndpointWarnings.has(key)) return;
  loggedEndpointWarnings.add(key);
  console.warn(message);
}
function sanitizeRegion(raw) {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "";
  const match = trimmed.match(/([a-z]{2}-[a-z0-9-]+-\d+)/);
  return match?.[1] || "";
}
function extractRegionFromEndpoint(endpoint, explicitRegion) {
  const explicit = sanitizeRegion(explicitRegion);
  if (explicit) return explicit;
  const match = endpoint.match(/s3\.([a-z0-9-]+)\.backblazeb2\.com/i);
  if (match?.[1]) return match[1].toLowerCase();
  return "us-west-004";
}
function normalizeEndpoint(raw, bucket, explicitRegion) {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  const withScheme = trimmed.startsWith("https://") || trimmed.startsWith("http://") ? trimmed : `https://${trimmed}`;
  let parsed;
  try {
    parsed = new URL(withScheme);
  } catch {
    warnOnce(`invalid:${trimmed}`, `[B2] B2_ENDPOINT d\xFCzg\xFCn URL deyil: "${trimmed}".`);
    return "";
  }
  let host = parsed.host.toLowerCase();
  const bucketLower = bucket.trim().toLowerCase();
  const cleanRegion = sanitizeRegion(explicitRegion);
  if (bucketLower && host.startsWith(`${bucketLower}.s3.`)) {
    host = host.slice(bucketLower.length + 1);
    warnOnce(
      `vhost:${host}`,
      `[B2] B2_ENDPOINT virtual-host prefiksind\u0259n t\u0259mizl\u0259ndi: ${parsed.protocol}//${host}`
    );
  } else if (/^[^.]+\.s3\.[a-z0-9-]+\.backblazeb2\.com$/i.test(host) && !host.startsWith("s3.")) {
    host = host.replace(/^[^.]+\.(s3\.)/i, "$1");
    warnOnce(
      `vhost-generic:${host}`,
      `[B2] B2_ENDPOINT S3 host format\u0131na \xE7evrildi: ${parsed.protocol}//${host}`
    );
  }
  const isNonS3BackblazeHost = /^(?:www\.|s3\.|api\d*\.|f\d+\.)?backblazeb2\.com$/i.test(host);
  if (isNonS3BackblazeHost) {
    if (cleanRegion) {
      const derived = `https://s3.${cleanRegion}.backblazeb2.com`;
      warnOnce(
        `derived:${host}:${derived}`,
        `[B2] B2_ENDPOINT olaraq S3 olmayan Backblaze \xFCnvan\u0131 (${host}) verilib. B2_REGION \u0259sas\u0131nda S3 endpoint avtomatik istifad\u0259 olunur: ${derived}`
      );
      return derived;
    }
    warnOnce(
      `missing-region:${host}`,
      `[B2] B2_ENDPOINT olaraq S3 olmayan Backblaze \xFCnvan\u0131 (${host}) verilib v\u0259 B2_REGION t\u0259yin edilm\u0259yib. Z\u0259hm\u0259t olmasa S3 endpoint t\u0259yin edin (m\u0259s: https://s3.eu-central-003.backblazeb2.com).`
    );
    return "";
  }
  if (parsed.pathname && parsed.pathname !== "/") {
    warnOnce(
      `path:${host}:${parsed.pathname}`,
      `[B2] B2_ENDPOINT i\xE7ind\u0259ki \u0259lav\u0259 yol (${parsed.pathname}) \xE7\u0131xar\u0131ld\u0131: ${parsed.protocol}//${host}`
    );
  }
  return `${parsed.protocol}//${host}`;
}
function cleanEnvValue(raw, varName) {
  const trimmed = (raw || "").trim();
  if (trimmed.length >= 2 && (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    warnOnce(
      `quotes:${varName}`,
      `[B2] ${varName} \u0259traf\u0131ndak\u0131 d\u0131rnaq i\u015Far\u0259l\u0259ri avtomatik t\u0259mizl\u0259ndi. Env d\u0259yi\u015F\u0259nini d\u0131rnaqs\u0131z daxil etm\u0259yiniz t\xF6vsiy\u0259 olunur.`
    );
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}
function getB2Config() {
  const bucket = cleanEnvValue(process.env["B2_BUCKET_NAME"], "B2_BUCKET_NAME");
  const endpointRaw = cleanEnvValue(process.env["B2_ENDPOINT"], "B2_ENDPOINT");
  const explicitRegion = cleanEnvValue(process.env["B2_REGION"], "B2_REGION");
  const keyId = cleanEnvValue(process.env["B2_KEY_ID"], "B2_KEY_ID");
  const applicationKey = cleanEnvValue(process.env["B2_APPLICATION_KEY"], "B2_APPLICATION_KEY");
  if (!bucket || !endpointRaw || !keyId || !applicationKey) {
    return null;
  }
  if (/^K00\d/i.test(keyId) && /^00\d/i.test(applicationKey)) {
    warnOnce(
      "swapped-keys",
      '[B2] B2_KEY_ID v\u0259 B2_APPLICATION_KEY yerl\u0259ri d\u0259yi\u015Fik g\xF6r\xFCn\xFCr (keyID ad\u0259t\u0259n "00...", applicationKey is\u0259 "K00..." il\u0259 ba\u015Flay\u0131r).'
    );
  }
  if (/\s/.test(keyId) || /\s/.test(applicationKey)) {
    warnOnce(
      "ws-in-keys",
      "[B2] B2_KEY_ID v\u0259 ya B2_APPLICATION_KEY daxilind\u0259 bo\u015Fluq/s\u0259tir sonu simvolu a\u015Fkarland\u0131."
    );
  }
  const endpoint = normalizeEndpoint(endpointRaw, bucket, explicitRegion);
  if (!endpoint) {
    return null;
  }
  const region = extractRegionFromEndpoint(endpoint, explicitRegion);
  return { bucket, endpoint, region, keyId, applicationKey };
}
function formatB2Error(err, config) {
  const message = err instanceof Error ? err.message : String(err);
  const resp = err?.$response;
  const statusCode = resp?.statusCode;
  const contentType = resp?.headers?.["content-type"] || resp?.headers?.["Content-Type"] || "";
  const metaParts = [];
  if (config?.endpoint) metaParts.push(`endpoint=${config.endpoint}`);
  if (config?.region) metaParts.push(`region=${config.region}`);
  if (statusCode) metaParts.push(`HTTP ${statusCode}`);
  if (contentType) metaParts.push(`content-type=${contentType}`);
  const isXmlParseErr = message.includes("XML parse error") || message.includes("Deserialization error");
  const isSignatureErr = /signature/i.test(message) || message.includes("SignatureDoesNotMatch") || statusCode === 403;
  let hint = "";
  if (isXmlParseErr) {
    hint = ' (B2_ENDPOINT d\u0259y\u0259rini "https://s3.<region>.backblazeb2.com" format\u0131nda, bucket ad\u0131 v\u0259 \u0259lav\u0259 yol olmadan t\u0259yin edin; B2_KEY_ID v\u0259 B2_APPLICATION_KEY is\u0259 S3 uy\u011Fun Application Key olmal\u0131d\u0131r.)';
  } else if (isSignatureErr) {
    hint = ' (B2_KEY_ID v\u0259 B2_APPLICATION_KEY d\u0259y\u0259rl\u0259rini yoxlay\u0131n: Master Key deyil, bu bucket \xFC\xE7\xFCn yarad\u0131lm\u0131\u015F eyni Application Key c\xFCt\xFC olmal\u0131d\u0131r, yerl\u0259ri d\u0259yi\u015Fik olmamal\u0131d\u0131r, \u0259traf\u0131nda d\u0131rnaq/bo\u015Fluq qalmamal\u0131d\u0131r v\u0259 "listFiles / readFiles / writeFiles / deleteFiles" icaz\u0259l\u0259ri aktiv olmal\u0131d\u0131r. \u018Fg\u0259r a\xE7ar k\xF6hn\u0259libs\u0259 Backblaze-d\u0259 yeni Application Key yarad\u0131b env d\u0259yi\u015F\u0259nl\u0259rini yenil\u0259yin.)';
  }
  return `${message}${metaParts.length ? ` [${metaParts.join(", ")}]` : ""}${hint}`;
}
function isB2Configured() {
  return getB2Config() !== null;
}
function getS3Client() {
  const config = getB2Config();
  if (!config) return null;
  const secretHash = crypto.createHash("sha256").update(config.applicationKey).digest("hex").slice(0, 12);
  const sig = `${config.bucket}|${config.endpoint}|${config.region}|${config.keyId}|${secretHash}`;
  if (s3Client && cachedSignature === sig) {
    return { client: s3Client, config };
  }
  s3Client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: config.keyId,
      secretAccessKey: config.applicationKey
    }
  });
  cachedSignature = sig;
  return { client: s3Client, config };
}
function sanitizeFileSegment(raw) {
  return raw.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.{2,}/g, "_").slice(0, 120);
}
function buildB2ObjectKey(scope, fileId, fileName) {
  const safeId = sanitizeFileSegment(fileId);
  const safeName = sanitizeFileSegment(fileName || "file.bin") || "file.bin";
  if (scope === "proctoring_recording") {
    return `${PROCTORING_PREFIX}${safeId}_${safeName}`;
  }
  if (scope === "library_resource") {
    return `library/${safeId}_${safeName}`;
  }
  if (scope === "homework_attachment" || scope === "homework_submission" || scope === "quiz_attachment") {
    return `homework/${safeId}_${safeName}`;
  }
  return `uploads/${safeId}_${safeName}`;
}
async function uploadBufferToB2(key, buffer, contentType) {
  const ctx = getS3Client();
  if (!ctx) return null;
  await ctx.client.send(
    new PutObjectCommand({
      Bucket: ctx.config.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType || "application/octet-stream"
    })
  );
  return { ok: true, key, bucket: ctx.config.bucket };
}
async function uploadFileToB2(key, diskPath, contentType) {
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
        ContentType: contentType || "application/octet-stream"
      })
    );
  } finally {
    stream.destroy();
  }
  return { ok: true, key, bucket: ctx.config.bucket };
}
async function getB2ObjectStream(key, rangeHeader) {
  const ctx = getS3Client();
  if (!ctx || !key) return null;
  try {
    const response = await ctx.client.send(
      new GetObjectCommand({
        Bucket: ctx.config.bucket,
        Key: key,
        ...rangeHeader ? { Range: rangeHeader } : {}
      })
    );
    if (!response.Body) return null;
    const bodyStream = response.Body instanceof Readable ? response.Body : Readable.fromWeb(response.Body);
    return {
      stream: bodyStream,
      contentType: response.ContentType,
      contentLength: response.ContentLength,
      contentRange: response.ContentRange,
      statusCode: response.ContentRange ? 206 : 200
    };
  } catch (err) {
    const status = err?.$metadata?.httpStatusCode;
    if (status === 404 || status === 416) {
      return null;
    }
    throw err;
  }
}
async function getB2PresignedDownloadUrl(key, options) {
  const ctx = getS3Client();
  if (!ctx || !key) return null;
  const normalizedType = (options?.contentType || "").split(";")[0].trim().toLowerCase();
  const isMedia = normalizedType.startsWith("video/") || normalizedType.startsWith("audio/");
  const useInline = Boolean(options?.inline || isMedia);
  const safeFileName = (options?.fileName || "file").replace(/[\r\n"\\]/g, "_");
  const disposition = useInline ? `inline; filename*=UTF-8''${encodeURIComponent(safeFileName)}` : `attachment; filename*=UTF-8''${encodeURIComponent(safeFileName)}`;
  const command = new GetObjectCommand({
    Bucket: ctx.config.bucket,
    Key: key,
    ResponseContentDisposition: disposition,
    ...normalizedType ? { ResponseContentType: normalizedType } : {}
  });
  const expiresIn = Math.max(60, Math.min(3600, Math.round(options?.expiresInSec ?? 900)));
  return getSignedUrl(ctx.client, command, { expiresIn });
}
async function deleteB2Object(key) {
  const ctx = getS3Client();
  if (!ctx || !key) return false;
  try {
    await ctx.client.send(
      new DeleteObjectCommand({
        Bucket: ctx.config.bucket,
        Key: key
      })
    );
    return true;
  } catch (err) {
    console.warn("[B2] Fayl silinm\u0259di:", key, err instanceof Error ? err.message : String(err));
    return false;
  }
}
async function deleteB2Objects(keys) {
  const ctx = getS3Client();
  if (!ctx || keys.length === 0) return [];
  const deleted = [];
  for (let i = 0; i < keys.length; i += 1e3) {
    const batch = keys.slice(i, i + 1e3).filter(Boolean);
    if (batch.length === 0) continue;
    const res = await ctx.client.send(
      new DeleteObjectsCommand({
        Bucket: ctx.config.bucket,
        Delete: {
          Objects: batch.map((Key) => ({ Key })),
          Quiet: false
        }
      })
    );
    (res.Deleted || []).forEach((item) => {
      if (item.Key) deleted.push(item.Key);
    });
  }
  return deleted;
}
async function cleanupOldProctoringVideos(onDeletedKeys) {
  const ctx = getS3Client();
  if (!ctx) {
    return { checked: 0, deletedCount: 0, deletedKeys: [] };
  }
  const cutoffMs = Date.now() - THIRTY_DAYS_MS;
  const expiredKeys = [];
  let checked = 0;
  let continuationToken;
  do {
    const listRes = await ctx.client.send(
      new ListObjectsV2Command({
        Bucket: ctx.config.bucket,
        Prefix: PROCTORING_PREFIX,
        ContinuationToken: continuationToken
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
    continuationToken = listRes.IsTruncated ? listRes.NextContinuationToken : void 0;
  } while (continuationToken);
  if (expiredKeys.length === 0) {
    return { checked, deletedCount: 0, deletedKeys: [] };
  }
  const deletedKeys = await deleteB2Objects(expiredKeys);
  const deletedAtIso = (/* @__PURE__ */ new Date()).toISOString();
  if (deletedKeys.length > 0 && onDeletedKeys) {
    await onDeletedKeys(deletedKeys, deletedAtIso);
  }
  console.info(
    `[B2 CLEANUP] proctoring/ qovlu\u011Funda ${deletedKeys.length} k\xF6hn\u0259 video fayl silindi (30+ g\xFCn).`
  );
  return {
    checked,
    deletedCount: deletedKeys.length,
    deletedKeys
  };
}
function startProctoringCleanupScheduler(onDeletedKeys) {
  if (cleanupTimer) return;
  if (!isB2Configured()) {
    console.info("[B2 CLEANUP] Backblaze B2 d\u0259yi\u015F\u0259nl\u0259ri t\u0259yin olunmay\u0131b \u2014 g\xFCnd\u0259lik t\u0259mizlik g\xF6zl\u0259m\u0259 rejimind\u0259dir.");
    return;
  }
  const initialTimer = setTimeout(() => {
    void cleanupOldProctoringVideos(onDeletedKeys).catch((err) => {
      console.warn("[B2 CLEANUP] \u0130lkin t\u0259mizlik x\u0259tas\u0131:", formatB2Error(err, getB2Config()));
    });
  }, 3e4);
  initialTimer.unref();
  cleanupTimer = setInterval(() => {
    void cleanupOldProctoringVideos(onDeletedKeys).catch((err) => {
      console.warn("[B2 CLEANUP] G\xFCnd\u0259lik t\u0259mizlik x\u0259tas\u0131:", formatB2Error(err, getB2Config()));
    });
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref();
}

// src/db/schoolStore.ts
import crypto2 from "crypto";
import fs2 from "fs";
import path from "path";

// src/data/publicSeed.ts
var STEM_LAB_IMAGE = "/src/assets/images/stem_robotics_lab_1796849847393.jpg";
var OLYMPIAD_IMAGE = "/src/assets/images/olympiad_awards_ceremony_1796849847982.jpg";
var LIBRARY_IMAGE = "/src/assets/images/academic_library_study_1796849847914.jpg";
var DEFAULT_SCHOOL_ROOMS = [
  { id: "room_1", name: "Komp\xFCter Laboratoriyas\u0131", category: "Laboratoriya", capacity: 24, floor: "2-ci m\u0259rt\u0259b\u0259" },
  { id: "room_2", name: "Akt Zal\u0131", category: "Zal", capacity: 180, floor: "1-ci m\u0259rt\u0259b\u0259" },
  { id: "room_3", name: "\u0130dman Zal\u0131", category: "Zal", capacity: 60, floor: "1-ci m\u0259rt\u0259b\u0259" },
  { id: "room_4", name: "Fizika Laboratoriyas\u0131", category: "Laboratoriya", capacity: 28, floor: "3-c\xFC m\u0259rt\u0259b\u0259" },
  { id: "room_5", name: "Kimya Laboratoriyas\u0131", category: "Laboratoriya", capacity: 26, floor: "3-c\xFC m\u0259rt\u0259b\u0259" },
  { id: "room_6", name: "Lab-1", category: "\u0130nformatika", capacity: 20, floor: "2-ci m\u0259rt\u0259b\u0259" },
  { id: "room_7", name: "Lab-2", category: "\u0130nformatika", capacity: 20, floor: "2-ci m\u0259rt\u0259b\u0259" },
  { id: "room_8", name: "204", category: "Sinif Ota\u011F\u0131", capacity: 30, floor: "2-ci m\u0259rt\u0259b\u0259" }
];
var buildPublicTimetableForClass = (classId, section, gradeLevel) => {
  const azSubjects = [
    { subject: "Riyaziyyat", teacher: "Quliyeva Sevinc", room: "204" },
    { subject: "Fizika", teacher: "M\u0259mm\u0259dov El\xE7in", room: "308" },
    { subject: "Az\u0259rbaycan dili", teacher: "\u018Fliyeva N\u0259rgiz", room: "112" },
    { subject: "\u0130nformatika", teacher: "H\u0259s\u0259nov Tural", room: "Lab-2" },
    { subject: "\u0130ngilis dili", teacher: "\u0130smay\u0131lova L\u0259man", room: "215" },
    { subject: "Tarix", teacher: "Babayev V\xFCqar", room: "105" },
    { subject: "Kimya", teacher: "R\u0259himova G\xFCnel", room: "302" },
    { subject: "Biologiya", teacher: "S\u0259f\u0259rova Aynur", room: "305" },
    { subject: "\u018Fd\u0259biyyat", teacher: "\u018Fliyeva N\u0259rgiz", room: "112" },
    { subject: "Co\u011Frafiya", teacher: "K\u0259rimov Orxan", room: "109" }
  ];
  const rusSubjects = [
    { subject: "\u041C\u0430\u0442\u0435\u043C\u0430\u0442\u0438\u043A\u0430", teacher: "Quliyeva Sevinc", room: "206" },
    { subject: "\u0424\u0438\u0437\u0438\u043A\u0430", teacher: "M\u0259mm\u0259dov El\xE7in", room: "308" },
    { subject: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439 \u044F\u0437\u044B\u043A", teacher: "N\u0259sirova Yelena", room: "118" },
    { subject: "\u0418\u043D\u0444\u043E\u0440\u043C\u0430\u0442\u0438\u043A\u0430", teacher: "H\u0259s\u0259nov Tural", room: "Lab-1" },
    { subject: "Az\u0259rbaycan dili", teacher: "\u018Fliyeva N\u0259rgiz", room: "112" },
    { subject: "\u0410\u043D\u0433\u043B\u0438\u0439\u0441\u043A\u0438\u0439 \u044F\u0437\u044B\u043A", teacher: "\u0130smay\u0131lova L\u0259man", room: "215" },
    { subject: "\u0418\u0441\u0442\u043E\u0440\u0438\u044F", teacher: "Babayev V\xFCqar", room: "105" },
    { subject: "\u0425\u0438\u043C\u0438\u044F", teacher: "R\u0259himova G\xFCnel", room: "302" }
  ];
  const pool = section === "Rus" ? rusSubjects : azSubjects;
  const days = [
    "Bazar ert\u0259si",
    "\xC7\u0259r\u015F\u0259nb\u0259 ax\u015Fam\u0131",
    "\xC7\u0259r\u015F\u0259nb\u0259",
    "C\xFCm\u0259 ax\u015Fam\u0131",
    "C\xFCm\u0259",
    "\u015E\u0259nb\u0259"
  ];
  const slots = [];
  days.forEach((day, dayIdx) => {
    const periodsCount = day === "\u015E\u0259nb\u0259" ? 4 : gradeLevel >= 9 ? 6 : 5;
    for (let p = 1; p <= periodsCount; p++) {
      const item = pool[(dayIdx * 3 + p + gradeLevel) % pool.length];
      slots.push({
        id: `${classId}-${dayIdx}-${p}`,
        classId,
        day,
        period: p,
        subject: item.subject,
        teacherName: item.teacher,
        room: item.room
      });
    }
  });
  return slots;
};
var publicClasses = [
  { id: "5A_Az", name: "5A Az", gradeLevel: 5, section: "Az", room: "101" },
  { id: "6A_Az", name: "6A Az", gradeLevel: 6, section: "Az", room: "104" },
  { id: "7A_Az", name: "7A Az", gradeLevel: 7, section: "Az", room: "108" },
  {
    id: "8B_Az",
    name: "8B Az",
    gradeLevel: 8,
    section: "Az",
    homeroomTeacherId: "u_teacher_2",
    room: "201"
  },
  { id: "9A_Az", name: "9A Az", gradeLevel: 9, section: "Az", room: "202" },
  {
    id: "10A_Az",
    name: "10A Az",
    gradeLevel: 10,
    section: "Az",
    homeroomTeacherId: "u_teacher_1",
    room: "204"
  },
  { id: "10B_Az", name: "10B Az", gradeLevel: 10, section: "Az", room: "207" },
  { id: "10R_Rus", name: "10R Rus", gradeLevel: 10, section: "Rus", room: "209" },
  { id: "11A_Az", name: "11A Az", gradeLevel: 11, section: "Az", room: "301" },
  { id: "11R_Rus", name: "11R Rus", gradeLevel: 11, section: "Rus", room: "304" }
];
var INITIAL_PUBLIC_SCHOOL_STATE = {
  users: [],
  classes: publicClasses,
  rooms: DEFAULT_SCHOOL_ROOMS,
  bellSchedule: [
    { period: 1, start: "08:00", end: "08:45" },
    { period: 2, start: "08:55", end: "09:40" },
    { period: 3, start: "09:50", end: "10:35" },
    { period: 4, start: "10:50", end: "11:35" },
    { period: 5, start: "11:45", end: "12:30" },
    { period: 6, start: "12:40", end: "13:25" },
    { period: 7, start: "13:35", end: "14:20" }
  ],
  timetables: publicClasses.flatMap(
    (c) => buildPublicTimetableForClass(c.id, c.section, c.gradeLevel)
  ),
  grades: [],
  attendance: [],
  homeworks: [],
  homeworkSubmissions: [],
  exams: [],
  library: [],
  news: [
    {
      id: "n_1",
      title: "147 THFL \u015Fagirdl\u0259ri Respublika F\u0259nn Olimpiadas\u0131nda 4 q\u0131z\u0131l v\u0259 3 g\xFCm\xFC\u015F medal qazand\u0131",
      titleRu: "\u0423\u0447\u0430\u0449\u0438\u0435\u0441\u044F 147 \u0422\u0413\u0424\u041B \u0437\u0430\u0432\u043E\u0435\u0432\u0430\u043B\u0438 4 \u0437\u043E\u043B\u043E\u0442\u044B\u0435 \u0438 3 \u0441\u0435\u0440\u0435\u0431\u0440\u044F\u043D\u044B\u0435 \u043C\u0435\u0434\u0430\u043B\u0438 \u043D\u0430 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0430\u043D\u0441\u043A\u043E\u0439 \u043E\u043B\u0438\u043C\u043F\u0438\u0430\u0434\u0435",
      titleEn: "147 THFL Students Win 4 Gold and 3 Silver Medals at the National Subject Olympiad",
      category: "Nailiyy\u0259tl\u0259r",
      date: "2026-12-06",
      summary: "Riyaziyyat, fizika v\u0259 informatika f\u0259nl\u0259ri \xFCzr\u0259 final m\u0259rh\u0259l\u0259sind\u0259 liseyimizin 7 \u015Fagirdi m\xFCkafat\xE7\u0131lar s\u0131ras\u0131na daxil oldu.",
      summaryRu: "\u0412 \u0444\u0438\u043D\u0430\u043B\u044C\u043D\u043E\u043C \u044D\u0442\u0430\u043F\u0435 \u043F\u043E \u043C\u0430\u0442\u0435\u043C\u0430\u0442\u0438\u043A\u0435, \u0444\u0438\u0437\u0438\u043A\u0435 \u0438 \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0442\u0438\u043A\u0435 7 \u0443\u0447\u0435\u043D\u0438\u043A\u043E\u0432 \u043D\u0430\u0448\u0435\u0433\u043E \u043B\u0438\u0446\u0435\u044F \u0432\u043E\u0448\u043B\u0438 \u0432 \u0447\u0438\u0441\u043B\u043E \u043F\u0440\u0438\u0437\u0451\u0440\u043E\u0432.",
      summaryEn: "Seven students of our lyceum earned awards in the national finals in mathematics, physics, and computer science.",
      content: "Az\u0259rbaycan Respublikas\u0131 Elm v\u0259 T\u0259hsil Nazirliyinin t\u0259\u015Fkilat\xE7\u0131l\u0131\u011F\u0131 il\u0259 ke\xE7iril\u0259n Respublika F\u0259nn Olimpiadalar\u0131n\u0131n final m\u0259rh\u0259l\u0259sind\u0259 147 n\xF6mr\u0259li Texniki-Humanitar Liseyin komandas\u0131 m\xF6ht\u0259\u015F\u0259m n\u0259tic\u0259 g\xF6st\u0259rib. 10A sinif \u015Fagirdi M\u0259mm\u0259dova Aylin riyaziyyat \xFCzr\u0259, \u018Fliyev Murad is\u0259 informatika \xFCzr\u0259 q\u0131z\u0131l medala layiq g\xF6r\xFCl\xFCb. Liseyin direktoru v\u0259 pedaqoji kollektivi qalibl\u0259ri v\u0259 onlar\u0131n mentor m\xFC\u0259lliml\u0259rini t\u0259brik edir.",
      contentRu: "\u041D\u0430 \u0444\u0438\u043D\u0430\u043B\u044C\u043D\u043E\u043C \u044D\u0442\u0430\u043F\u0435 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0430\u043D\u0441\u043A\u0438\u0445 \u043F\u0440\u0435\u0434\u043C\u0435\u0442\u043D\u044B\u0445 \u043E\u043B\u0438\u043C\u043F\u0438\u0430\u0434, \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u043E\u0432\u0430\u043D\u043D\u044B\u0445 \u041C\u0438\u043D\u0438\u0441\u0442\u0435\u0440\u0441\u0442\u0432\u043E\u043C \u043D\u0430\u0443\u043A\u0438 \u0438 \u043E\u0431\u0440\u0430\u0437\u043E\u0432\u0430\u043D\u0438\u044F \u0410\u0437\u0435\u0440\u0431\u0430\u0439\u0434\u0436\u0430\u043D\u0441\u043A\u043E\u0439 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0438, \u043A\u043E\u043C\u0430\u043D\u0434\u0430 \u0422\u0435\u0445\u043D\u0438\u043A\u043E-\u0433\u0443\u043C\u0430\u043D\u0438\u0442\u0430\u0440\u043D\u043E\u0433\u043E \u043B\u0438\u0446\u0435\u044F \u2116147 \u043F\u0440\u043E\u0434\u0435\u043C\u043E\u043D\u0441\u0442\u0440\u0438\u0440\u043E\u0432\u0430\u043B\u0430 \u0432\u044B\u0434\u0430\u044E\u0449\u0438\u0439\u0441\u044F \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442. \u0423\u0447\u0435\u043D\u0438\u0446\u0430 10\u0410 \u043A\u043B\u0430\u0441\u0441\u0430 \u041C\u0430\u043C\u0435\u0434\u043E\u0432\u0430 \u0410\u0439\u043B\u0438\u043D \u0437\u0430\u0432\u043E\u0435\u0432\u0430\u043B\u0430 \u0437\u043E\u043B\u043E\u0442\u0443\u044E \u043C\u0435\u0434\u0430\u043B\u044C \u043F\u043E \u043C\u0430\u0442\u0435\u043C\u0430\u0442\u0438\u043A\u0435, \u0430 \u0410\u043B\u0438\u0435\u0432 \u041C\u0443\u0440\u0430\u0434 \u2014 \u043F\u043E \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0442\u0438\u043A\u0435. \u0414\u0438\u0440\u0435\u043A\u0442\u043E\u0440 \u0438 \u043F\u0435\u0434\u0430\u0433\u043E\u0433\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u043E\u043B\u043B\u0435\u043A\u0442\u0438\u0432 \u043B\u0438\u0446\u0435\u044F \u043F\u043E\u0437\u0434\u0440\u0430\u0432\u043B\u044F\u044E\u0442 \u043F\u043E\u0431\u0435\u0434\u0438\u0442\u0435\u043B\u0435\u0439 \u0438 \u0438\u0445 \u043D\u0430\u0441\u0442\u0430\u0432\u043D\u0438\u043A\u043E\u0432.",
      contentEn: "At the national finals organized by the Ministry of Science and Education of the Republic of Azerbaijan, the team of Technical-Humanitarian Lyceum No. 147 achieved outstanding results. Grade 10A student Aylin Mammadova claimed the gold medal in mathematics, and Murad Aliyev won gold in computer science. The lyceum director and faculty congratulate the winners and their mentor teachers.",
      imageUrl: OLYMPIAD_IMAGE,
      author: "Lisey R\u0259hb\u0259rliyi",
      featured: true
    },
    {
      id: "n_2",
      title: "Yeni STEM v\u0259 Robototexnika Laboratoriyas\u0131 istifad\u0259y\u0259 verildi",
      titleRu: "\u041E\u0442\u043A\u0440\u044B\u0442\u0430 \u043D\u043E\u0432\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F STEM \u0438 \u0440\u043E\u0431\u043E\u0442\u043E\u0442\u0435\u0445\u043D\u0438\u043A\u0438",
      titleEn: "New STEM and Robotics Innovation Laboratory Inaugurated",
      category: "X\u0259b\u0259rl\u0259r",
      date: "2026-12-02",
      summary: "147 THFL-d\u0259 m\xFCasir 3D printerl\u0259r, Arduino v\u0259 robot qollar\u0131 il\u0259 t\u0259chiz olunmu\u015F yeni innovasiya laboratoriyas\u0131 a\xE7\u0131l\u0131b.",
      summaryRu: "\u0412 147 \u0422\u0413\u0424\u041B \u043E\u0442\u043A\u0440\u044B\u043B\u0430\u0441\u044C \u043D\u043E\u0432\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F \u0438\u043D\u043D\u043E\u0432\u0430\u0446\u0438\u0439, \u043E\u0441\u043D\u0430\u0449\u0451\u043D\u043D\u0430\u044F 3D-\u043F\u0440\u0438\u043D\u0442\u0435\u0440\u0430\u043C\u0438, \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u0430\u043C\u0438 Arduino \u0438 \u0440\u043E\u0431\u043E\u0442\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u043C\u0438 \u043C\u0430\u043D\u0438\u043F\u0443\u043B\u044F\u0442\u043E\u0440\u0430\u043C\u0438.",
      summaryEn: "A new innovation laboratory equipped with modern 3D printers, Arduino hardware, and robotic arms has opened at 147 THFL.",
      content: "Liseyimizin texniki t\u0259may\xFCl istiqam\u0259tini g\xFCcl\u0259ndirm\u0259k m\u0259qs\u0259dil\u0259 24 n\u0259f\u0259rlik yeni STEM v\u0259 Robototexnika laboratoriyas\u0131 \u015Fagirdl\u0259rin istifad\u0259sin\u0259 t\u0259qdim olunub. Laboratoriyada h\u0259ft\u0259d\u0259 4 d\u0259f\u0259 beyn\u0259lxalq FIRST Robotics v\u0259 Teknofest m\xFCsabiq\u0259l\u0259rin\u0259 haz\u0131rl\u0131q m\u0259\u015F\u011F\u0259l\u0259l\u0259ri ke\xE7iril\u0259c\u0259k.",
      contentRu: "\u0421 \u0446\u0435\u043B\u044C\u044E \u0443\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u0438\u044F \u0442\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u043E\u0433\u043E \u043F\u0440\u043E\u0444\u0438\u043B\u044F \u043D\u0430\u0448\u0435\u0433\u043E \u043B\u0438\u0446\u0435\u044F \u0434\u043B\u044F \u0443\u0447\u0430\u0449\u0438\u0445\u0441\u044F \u043E\u0442\u043A\u0440\u044B\u0442\u0430 \u043D\u043E\u0432\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F STEM \u0438 \u0440\u043E\u0431\u043E\u0442\u043E\u0442\u0435\u0445\u043D\u0438\u043A\u0438 \u043D\u0430 24 \u0440\u0430\u0431\u043E\u0447\u0438\u0445 \u043C\u0435\u0441\u0442\u0430. \u0412 \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u0438 \u0447\u0435\u0442\u044B\u0440\u0435 \u0440\u0430\u0437\u0430 \u0432 \u043D\u0435\u0434\u0435\u043B\u044E \u0431\u0443\u0434\u0443\u0442 \u043F\u0440\u043E\u0445\u043E\u0434\u0438\u0442\u044C \u043F\u0440\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0435 \u0437\u0430\u043D\u044F\u0442\u0438\u044F \u0438 \u043F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u043C\u0435\u0436\u0434\u0443\u043D\u0430\u0440\u043E\u0434\u043D\u044B\u043C \u0441\u043E\u0440\u0435\u0432\u043D\u043E\u0432\u0430\u043D\u0438\u044F\u043C FIRST Robotics \u0438 Teknofest.",
      contentEn: "To reinforce our technical specialization, a new 24-station STEM and Robotics laboratory is now open to students. The laboratory will host regular training sessions 4 times a week for international competitions including FIRST Robotics and Teknofest.",
      imageUrl: STEM_LAB_IMAGE,
      author: "T\u0259dris Hiss\u0259si"
    },
    {
      id: "n_3",
      title: "I Yar\u0131mil KSQ v\u0259 BSQ \u0130mtahan H\u0259ft\u0259si \xFCzr\u0259 R\u0259smi Qrafik",
      titleRu: "\u041E\u0444\u0438\u0446\u0438\u0430\u043B\u044C\u043D\u044B\u0439 \u0433\u0440\u0430\u0444\u0438\u043A \u043D\u0435\u0434\u0435\u043B\u0438 \u0441\u0443\u043C\u043C\u0430\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u043E\u0446\u0435\u043D\u0438\u0432\u0430\u043D\u0438\u044F (\u041C\u0421\u041E \u0438 \u0411\u0421\u041E) \u0437\u0430 I \u043F\u043E\u043B\u0443\u0433\u043E\u0434\u0438\u0435",
      titleEn: "Official Schedule for First-Semester Summative Exams (KSQ & BSQ)",
      category: "Elanlar",
      date: "2026-12-08",
      summary: "5\u201311-ci sinifl\u0259r \xFCzr\u0259 I yar\u0131mil B\xF6y\xFCk Summativ Qiym\u0259tl\u0259ndirm\u0259 imtahanlar\u0131 18\u201326 dekabr tarixl\u0259rind\u0259 ke\xE7iril\u0259c\u0259k.",
      summaryRu: "\u0411\u043E\u043B\u044C\u0448\u043E\u0435 \u0441\u0443\u043C\u043C\u0430\u0442\u0438\u0432\u043D\u043E\u0435 \u043E\u0446\u0435\u043D\u0438\u0432\u0430\u043D\u0438\u0435 (\u0411\u0421\u041E) \u0437\u0430 I \u043F\u043E\u043B\u0443\u0433\u043E\u0434\u0438\u0435 \u0434\u043B\u044F 5\u201311 \u043A\u043B\u0430\u0441\u0441\u043E\u0432 \u043F\u0440\u043E\u0439\u0434\u0451\u0442 \u0441 18 \u043F\u043E 26 \u0434\u0435\u043A\u0430\u0431\u0440\u044F.",
      summaryEn: "First-semester Big Summative Assessments (BSQ) for grades 5\u201311 will take place from December 18 to 26.",
      content: "B\xFCt\xFCn \u015Fagirdl\u0259rin v\u0259 valideynl\u0259rin n\u0259z\u0259rin\u0259 \xE7atd\u0131r\u0131l\u0131r ki, I yar\u0131mil \xFCzr\u0259 BSQ imtahan c\u0259dv\u0259li elektron kabinetl\u0259r\u0259 \u0259lav\u0259 edilmi\u015Fdir. \u015Eagirdl\u0259r imtahan g\xFCnl\u0259rind\u0259 d\u0259rs ba\u015Flanmazdan 15 d\u0259qiq\u0259 \u0259vv\u0259l m\u0259kt\u0259b formas\u0131nda sinif otaqlar\u0131nda olmal\u0131d\u0131rlar. Elektron Jurnalda KSQ \u0259d\u0259di ortas\u0131n\u0131n 40%-i v\u0259 BSQ bal\u0131n\u0131n 60%-i avtomatik hesablanacaqd\u0131r.",
      contentRu: "\u0414\u043E\u0432\u043E\u0434\u0438\u043C \u0434\u043E \u0441\u0432\u0435\u0434\u0435\u043D\u0438\u044F \u0443\u0447\u0430\u0449\u0438\u0445\u0441\u044F \u0438 \u0440\u043E\u0434\u0438\u0442\u0435\u043B\u0435\u0439, \u0447\u0442\u043E \u0440\u0430\u0441\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u044D\u043A\u0437\u0430\u043C\u0435\u043D\u043E\u0432 \u0411\u0421\u041E \u0437\u0430 I \u043F\u043E\u043B\u0443\u0433\u043E\u0434\u0438\u0435 \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u043E \u0432 \u044D\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u044B\u0435 \u043A\u0430\u0431\u0438\u043D\u0435\u0442\u044B. \u0412 \u0434\u043D\u0438 \u044D\u043A\u0437\u0430\u043C\u0435\u043D\u043E\u0432 \u0443\u0447\u0435\u043D\u0438\u043A\u0438 \u0434\u043E\u043B\u0436\u043D\u044B \u043F\u0440\u0438\u0431\u044B\u0442\u044C \u0432 \u0448\u043A\u043E\u043B\u044C\u043D\u043E\u0439 \u0444\u043E\u0440\u043C\u0435 \u0437\u0430 15 \u043C\u0438\u043D\u0443\u0442 \u0434\u043E \u043D\u0430\u0447\u0430\u043B\u0430. \u0412 \u044D\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u043E\u043C \u0436\u0443\u0440\u043D\u0430\u043B\u0435 \u0438\u0442\u043E\u0433\u043E\u0432\u044B\u0439 \u0431\u0430\u043B\u043B \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438 \u0440\u0430\u0441\u0441\u0447\u0438\u0442\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u043F\u043E \u0444\u043E\u0440\u043C\u0443\u043B\u0435: 40% \u0441\u0440\u0435\u0434\u043D\u0435\u0433\u043E \u0431\u0430\u043B\u043B\u0430 \u041C\u0421\u041E + 60% \u0431\u0430\u043B\u043B\u0430 \u0411\u0421\u041E.",
      contentEn: "Please be advised that the first-semester BSQ exam timetable is now published in user cabinets. Students must arrive in school uniform 15 minutes before the start of examinations. In the Electronic Journal, semester scores are computed automatically: 40% of the KSQ average plus 60% of the BSQ score.",
      imageUrl: LIBRARY_IMAGE,
      author: "\u0130mtahan Komissiyas\u0131"
    },
    {
      id: "n_4",
      title: "D\u0130M Burax\u0131l\u0131\u015F \u0130mtahanlar\u0131nda 147 THFL m\u0259zunlar\u0131ndan rekord g\xF6st\u0259rici: 98% q\u0259bul",
      titleRu: "\u0420\u0435\u043A\u043E\u0440\u0434\u043D\u044B\u0439 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u044C \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u0438\u043A\u043E\u0432 147 \u0422\u0413\u0424\u041B \u043D\u0430 \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u044B\u0445 \u044D\u043A\u0437\u0430\u043C\u0435\u043D\u0430\u0445 \u0413\u042D\u0426: 98% \u043F\u043E\u0441\u0442\u0443\u043F\u043B\u0435\u043D\u0438\u044F",
      titleEn: "Record Success for 147 THFL Graduates in SEC Exams: 98% University Admission",
      category: "Nailiyy\u0259tl\u0259r",
      date: "2026-11-24",
      summary: "\xD6t\u0259n t\u0259dris ilinin m\u0259zunlar\u0131ndan 14 n\u0259f\u0259ri 650-d\u0259n yuxar\u0131 bal toplayaraq \xF6lk\u0259nin v\u0259 d\xFCnyan\u0131n n\xFCfuzlu ali m\u0259kt\u0259bl\u0259rin\u0259 q\u0259bul olub.",
      summaryRu: "14 \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u0438\u043A\u043E\u0432 \u043F\u0440\u043E\u0448\u043B\u043E\u0433\u043E \u0443\u0447\u0435\u0431\u043D\u043E\u0433\u043E \u0433\u043E\u0434\u0430 \u043D\u0430\u0431\u0440\u0430\u043B\u0438 \u0431\u043E\u043B\u0435\u0435 650 \u0431\u0430\u043B\u043B\u043E\u0432 \u0438 \u043F\u043E\u0441\u0442\u0443\u043F\u0438\u043B\u0438 \u0432 \u0432\u0435\u0434\u0443\u0449\u0438\u0435 \u0443\u043D\u0438\u0432\u0435\u0440\u0441\u0438\u0442\u0435\u0442\u044B \u0441\u0442\u0440\u0430\u043D\u044B \u0438 \u043C\u0438\u0440\u0430.",
      summaryEn: "14 graduates from the previous school year scored over 650 points, gaining admission to premier national and international universities.",
      content: "D\xF6vl\u0259t \u0130mtahan M\u0259rk\u0259zinin r\u0259smi statistikas\u0131na \u0259sas\u0259n, 147 n\xF6mr\u0259li Texniki-Humanitar F\u0259nl\u0259r Liseyinin m\u0259zunlar\u0131 98% ali m\u0259kt\u0259b\u0259 q\u0259bul g\xF6st\u0259ricisi il\u0259 respublika \xFCzr\u0259 \xF6n s\u0131ralarda q\u0259rarla\u015F\u0131b. M\u0259zunlar\u0131m\u0131z\u0131n orta burax\u0131l\u0131\u015F bal\u0131 264.5 t\u0259\u015Fkil edib.",
      contentRu: "\u0421\u043E\u0433\u043B\u0430\u0441\u043D\u043E \u043E\u0444\u0438\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0439 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0435 \u0413\u043E\u0441\u0443\u0434\u0430\u0440\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0433\u043E \u044D\u043A\u0437\u0430\u043C\u0435\u043D\u0430\u0446\u0438\u043E\u043D\u043D\u043E\u0433\u043E \u0446\u0435\u043D\u0442\u0440\u0430, \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u0438\u043A\u0438 \u0422\u0435\u0445\u043D\u0438\u043A\u043E-\u0433\u0443\u043C\u0430\u043D\u0438\u0442\u0430\u0440\u043D\u043E\u0433\u043E \u043B\u0438\u0446\u0435\u044F \u2116147 \u0437\u0430\u043D\u044F\u043B\u0438 \u043B\u0438\u0434\u0438\u0440\u0443\u044E\u0449\u0438\u0435 \u043F\u043E\u0437\u0438\u0446\u0438\u0438 \u043F\u043E \u0441\u0442\u0440\u0430\u043D\u0435 \u0441 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u0435\u043C \u043F\u043E\u0441\u0442\u0443\u043F\u043B\u0435\u043D\u0438\u044F \u0432 \u0432\u0443\u0437\u044B 98%. \u0421\u0440\u0435\u0434\u043D\u0438\u0439 \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u043E\u0439 \u0431\u0430\u043B\u043B \u0441\u043E\u0441\u0442\u0430\u0432\u0438\u043B 264.5.",
      contentEn: "According to official State Examination Center statistics, graduates of Technical-Humanitarian Lyceum No. 147 ranked among the top nationwide with a 98% higher-education admission rate. The average graduation score was 264.5 points.",
      author: "Analitika M\u0259rk\u0259zi"
    }
  ],
  honors: [
    {
      id: "h_1",
      fullName: "M\u0259mm\u0259dova Aylin",
      className: "10A Az",
      achievement: "RFO Riyaziyyat \u2014 Q\u0131z\u0131l Medal",
      metric: "Orta bal: 96.4 / 100",
      category: "Texniki t\u0259may\xFCl"
    },
    {
      id: "h_2",
      fullName: "\u018Fliyev Murad",
      className: "10A Az",
      achievement: "RFO \u0130nformatika \u2014 Q\u0131z\u0131l Medal",
      metric: "Orta bal: 94.8 / 100",
      category: "\u0130nformatika v\u0259 STEM"
    },
    {
      id: "h_3",
      fullName: "Abdullayeva Z\u0259hra",
      className: "9A Az",
      achievement: "Az\u0259rbaycan dili \xFCzr\u0259 Respublika M\xFCsabiq\u0259si \u2014 I yer",
      metric: "Orta bal: 93.2 / 100",
      category: "Humanitar t\u0259may\xFCl"
    },
    {
      id: "h_4",
      fullName: "H\u0259s\u0259nli \xD6m\u0259r",
      className: "8B Az",
      achievement: "Kenquru Beyn\u0259lxalq Riyaziyyat M\xFCsabiq\u0259si \u2014 G\xFCm\xFC\u015F Sertifikat",
      metric: "Orta bal: 91.5 / 100",
      category: "Riyaziyyat"
    }
  ],
  notifications: [],
  messages: [],
  chatMessages: [],
  quizzes: [],
  quizAttempts: [],
  olympiads: [
    {
      id: "oly_1",
      studentId: "u_student_2",
      studentName: "M\u0259mm\u0259dova Aylin",
      classId: "10A_Az",
      className: "10A Az",
      competition: "Respublika F\u0259nn Olimpiadas\u0131 (Final)",
      subject: "Riyaziyyat",
      medal: "Q\u0131z\u0131l",
      points: 50,
      date: "2026-12-06",
      mentorTeacher: "Quliyeva Sevinc"
    },
    {
      id: "oly_2",
      studentId: "u_student_1",
      studentName: "\u018Fliyev Murad",
      classId: "10A_Az",
      className: "10A Az",
      competition: "Respublika \u0130nformatika Olimpiadas\u0131 (RFO)",
      subject: "\u0130nformatika",
      medal: "Q\u0131z\u0131l",
      points: 50,
      date: "2026-12-06",
      mentorTeacher: "H\u0259s\u0259nov Tural"
    },
    {
      id: "oly_3",
      studentId: "u_student_7",
      studentName: "Abdullayeva Z\u0259hra",
      classId: "9A_Az",
      className: "9A Az",
      competition: "Az\u0259rbaycan dili Respublika M\xFCsabiq\u0259si",
      subject: "Az\u0259rbaycan dili",
      medal: "Q\u0131z\u0131l",
      points: 50,
      date: "2026-11-29",
      mentorTeacher: "\u018Fliyeva N\u0259rgiz"
    },
    {
      id: "oly_4",
      studentId: "u_student_4",
      studentName: "H\u0259s\u0259nli \xD6m\u0259r",
      classId: "8B_Az",
      className: "8B Az",
      competition: "Kenquru Beyn\u0259lxalq Riyaziyyat M\xFCsabiq\u0259si",
      subject: "Riyaziyyat",
      medal: "G\xFCm\xFC\u015F",
      points: 35,
      date: "2026-11-22",
      mentorTeacher: "Quliyeva Sevinc"
    },
    {
      id: "oly_5",
      studentId: "u_student_3",
      studentName: "H\u0259s\u0259nli Leyla",
      classId: "10A_Az",
      className: "10A Az",
      competition: "Bak\u0131 \u015E\u0259h\u0259r Fizika Turniri",
      subject: "Fizika",
      medal: "B\xFCr\xFCnc",
      points: 20,
      date: "2026-11-18",
      mentorTeacher: "M\u0259mm\u0259dov El\xE7in"
    }
  ],
  stemProjects: [
    {
      id: "stem_1",
      title: "Arduino A\u011F\u0131ll\u0131 Lisey \u0130stixanas\u0131 (IoT Sensor)",
      category: "Robototexnika",
      classId: "10A_Az",
      className: "10A Az",
      teamMembers: "\u018Fliyev Murad, M\u0259mm\u0259dova Aylin",
      mentorName: "H\u0259s\u0259nov Tural",
      status: "M\xFCkafatl\u0131",
      score: 96,
      summary: "Torpaq r\xFCtub\u0259ti v\u0259 temperaturunu real vaxtda \xF6l\xE7\xFCb avtomatik suvarma ed\u0259n STEM prototipi.",
      createdAt: "2026-12-03"
    },
    {
      id: "stem_2",
      title: "Qraf Alqoritml\u0259ri \u0130nteraktiv Vizualizatoru",
      category: "Proqramla\u015Fd\u0131rma",
      classId: "10A_Az",
      className: "10A Az",
      teamMembers: "\u018Fliyev Murad, H\u0259s\u0259nli Leyla",
      mentorName: "H\u0259s\u0259nov Tural",
      status: "T\u0259qdimata haz\u0131r",
      score: 92,
      summary: "BFS, DFS v\u0259 Dijkstra alqoritml\u0259rini \u015Fagirdl\u0259r \xFC\xE7\xFCn add\u0131m-add\u0131m animasiya il\u0259 g\xF6st\u0259r\u0259n veb al\u0259t.",
      createdAt: "2026-12-05"
    },
    {
      id: "stem_3",
      title: "G\xFCn\u0259\u015F \u0130zl\u0259y\u0259n Mikro-Enerji Stansiyas\u0131",
      category: "Ya\u015F\u0131l Enerji",
      classId: "8B_Az",
      className: "8B Az",
      teamMembers: "H\u0259s\u0259nli \xD6m\u0259r",
      mentorName: "M\u0259mm\u0259dov El\xE7in",
      status: "M\xFCkafatl\u0131",
      score: 89,
      summary: "\u0130\u015F\u0131q sensorlar\u0131 il\u0259 g\xFCn\u0259\u015F buca\u011F\u0131n\u0131 izl\u0259y\u0259r\u0259k enerji s\u0259m\u0259r\u0259liliyini 28% art\u0131ran fizika modeli.",
      createdAt: "2026-12-01"
    },
    {
      id: "stem_4",
      title: "S\u0259s Dal\u011Falar\u0131 il\u0259 M\u0259saf\u0259 \xD6l\xE7\u0259n Ultrasonik Radar",
      category: "Fizika/M\xFCh\u0259ndislik",
      classId: "9A_Az",
      className: "9A Az",
      teamMembers: "Abdullayeva Z\u0259hra",
      mentorName: "M\u0259mm\u0259dov El\xE7in",
      status: "Haz\u0131rlan\u0131r",
      score: 84,
      summary: "Ultrasonik sensor v\u0259 servo m\xFCh\u0259rrikl\u0259 180 d\u0259r\u0259c\u0259 mane\u0259 x\u0259rit\u0259si \xE7\u0131xaran m\xFCh\u0259ndislik i\u015Fi.",
      createdAt: "2026-12-07"
    }
  ],
  approvalRequests: [],
  substitutions: [],
  roomBookings: [],
  disciplineRecords: [],
  directorAppointments: [],
  auditLogs: [],
  proctoringRecordings: [],
  feedbacks: []
};

// src/data/seedData.ts
var STEM_LAB_IMAGE2 = "/src/assets/images/stem_robotics_lab_1796849847393.jpg";
var OLYMPIAD_IMAGE2 = "/src/assets/images/olympiad_awards_ceremony_1796849847982.jpg";
var LIBRARY_IMAGE2 = "/src/assets/images/academic_library_study_1796849847914.jpg";
var buildTimetableForClass = (classId, section, gradeLevel) => {
  const azSubjects = [
    { subject: "Riyaziyyat", teacher: "Quliyeva Sevinc", room: "204" },
    { subject: "Fizika", teacher: "M\u0259mm\u0259dov El\xE7in", room: "308" },
    { subject: "Az\u0259rbaycan dili", teacher: "\u018Fliyeva N\u0259rgiz", room: "112" },
    { subject: "\u0130nformatika", teacher: "H\u0259s\u0259nov Tural", room: "Lab-2" },
    { subject: "\u0130ngilis dili", teacher: "\u0130smay\u0131lova L\u0259man", room: "215" },
    { subject: "Tarix", teacher: "Babayev V\xFCqar", room: "105" },
    { subject: "Kimya", teacher: "R\u0259himova G\xFCnel", room: "302" },
    { subject: "Biologiya", teacher: "S\u0259f\u0259rova Aynur", room: "305" },
    { subject: "\u018Fd\u0259biyyat", teacher: "\u018Fliyeva N\u0259rgiz", room: "112" },
    { subject: "Co\u011Frafiya", teacher: "K\u0259rimov Orxan", room: "109" }
  ];
  const rusSubjects = [
    { subject: "\u041C\u0430\u0442\u0435\u043C\u0430\u0442\u0438\u043A\u0430", teacher: "Quliyeva Sevinc", room: "206" },
    { subject: "\u0424\u0438\u0437\u0438\u043A\u0430", teacher: "M\u0259mm\u0259dov El\xE7in", room: "308" },
    { subject: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439 \u044F\u0437\u044B\u043A", teacher: "N\u0259sirova Yelena", room: "118" },
    { subject: "\u0418\u043D\u0444\u043E\u0440\u043C\u0430\u0442\u0438\u043A\u0430", teacher: "H\u0259s\u0259nov Tural", room: "Lab-1" },
    { subject: "Az\u0259rbaycan dili", teacher: "\u018Fliyeva N\u0259rgiz", room: "112" },
    { subject: "\u0410\u043D\u0433\u043B\u0438\u0439\u0441\u043A\u0438\u0439 \u044F\u0437\u044B\u043A", teacher: "\u0130smay\u0131lova L\u0259man", room: "215" },
    { subject: "\u0418\u0441\u0442\u043E\u0440\u0438\u044F", teacher: "Babayev V\xFCqar", room: "105" },
    { subject: "\u0425\u0438\u043C\u0438\u044F", teacher: "R\u0259himova G\xFCnel", room: "302" }
  ];
  const pool = section === "Rus" ? rusSubjects : azSubjects;
  const days = [
    "Bazar ert\u0259si",
    "\xC7\u0259r\u015F\u0259nb\u0259 ax\u015Fam\u0131",
    "\xC7\u0259r\u015F\u0259nb\u0259",
    "C\xFCm\u0259 ax\u015Fam\u0131",
    "C\xFCm\u0259",
    "\u015E\u0259nb\u0259"
  ];
  const slots = [];
  days.forEach((day, dayIdx) => {
    const periodsCount = day === "\u015E\u0259nb\u0259" ? 4 : gradeLevel >= 9 ? 6 : 5;
    for (let p = 1; p <= periodsCount; p++) {
      const item = pool[(dayIdx * 3 + p + gradeLevel) % pool.length];
      slots.push({
        id: `${classId}-${dayIdx}-${p}`,
        classId,
        day,
        period: p,
        subject: item.subject,
        teacherName: item.teacher,
        room: item.room
      });
    }
  });
  return slots;
};
var initialClasses = [
  { id: "5A_Az", name: "5A Az", gradeLevel: 5, section: "Az", room: "101" },
  { id: "6A_Az", name: "6A Az", gradeLevel: 6, section: "Az", room: "104" },
  { id: "7A_Az", name: "7A Az", gradeLevel: 7, section: "Az", room: "108" },
  {
    id: "8B_Az",
    name: "8B Az",
    gradeLevel: 8,
    section: "Az",
    homeroomTeacherId: "u_teacher_2",
    room: "201"
  },
  { id: "9A_Az", name: "9A Az", gradeLevel: 9, section: "Az", room: "202" },
  {
    id: "10A_Az",
    name: "10A Az",
    gradeLevel: 10,
    section: "Az",
    homeroomTeacherId: "u_teacher_1",
    room: "204"
  },
  { id: "10B_Az", name: "10B Az", gradeLevel: 10, section: "Az", room: "207" },
  { id: "10R_Rus", name: "10R Rus", gradeLevel: 10, section: "Rus", room: "209" },
  { id: "11A_Az", name: "11A Az", gradeLevel: 11, section: "Az", room: "301" },
  { id: "11R_Rus", name: "11R Rus", gradeLevel: 11, section: "Rus", room: "304" }
];
var INITIAL_SCHOOL_STATE = {
  users: [
    {
      id: "u_admin_1",
      fullName: "K\u0259mal\u0259 \u015Eahmirova",
      email: "direktor@147thfl.edu.az",
      password: "",
      role: "admin",
      phone: "+994 12 490 14 70"
    },
    {
      id: "u_teacher_1",
      fullName: "Quliyeva Sevinc",
      email: "teacher@147thfl.edu.az",
      password: "",
      role: "teacher",
      subject: "Riyaziyyat",
      isHomeroomTeacher: true,
      homeroomClassId: "10A_Az",
      teachingClassIds: ["10A_Az", "10B_Az", "9A_Az", "11A_Az"],
      phone: "+994 50 312 44 10"
    },
    {
      id: "u_teacher_2",
      fullName: "M\u0259mm\u0259dov El\xE7in",
      email: "elchin.m@147thfl.edu.az",
      password: "",
      role: "teacher",
      subject: "Fizika",
      isHomeroomTeacher: true,
      homeroomClassId: "8B_Az",
      teachingClassIds: ["10A_Az", "8B_Az", "9A_Az"],
      phone: "+994 55 418 90 22"
    },
    {
      id: "u_student_1",
      fullName: "\u018Fliyev Murad",
      email: "student@147thfl.edu.az",
      password: "",
      role: "student",
      classId: "10A_Az"
    },
    {
      id: "u_student_2",
      fullName: "M\u0259mm\u0259dova Aylin",
      email: "aylin.m@147thfl.edu.az",
      password: "",
      role: "student",
      classId: "10A_Az"
    },
    {
      id: "u_student_3",
      fullName: "H\u0259s\u0259nli Leyla",
      email: "leyla.h@147thfl.edu.az",
      password: "",
      role: "student",
      classId: "10A_Az"
    },
    {
      id: "u_student_4",
      fullName: "H\u0259s\u0259nli \xD6m\u0259r",
      email: "omer.h@147thfl.edu.az",
      password: "",
      role: "student",
      classId: "8B_Az"
    },
    {
      id: "u_student_5",
      fullName: "N\u0259sirov F\u0259rid",
      email: "ferid.n@147thfl.edu.az",
      password: "",
      role: "student",
      classId: "10A_Az"
    },
    {
      id: "u_student_6",
      fullName: "K\u0259rimli Nihad",
      email: "nihad.k@147thfl.edu.az",
      password: "",
      role: "student",
      classId: "10B_Az"
    },
    {
      id: "u_student_7",
      fullName: "Abdullayeva Z\u0259hra",
      email: "zehra.a@147thfl.edu.az",
      password: "",
      role: "student",
      classId: "9A_Az"
    },
    {
      id: "u_parent_1",
      fullName: "H\u0259s\u0259nov R\u0259\u015Fad",
      email: "parent@147thfl.edu.az",
      password: "",
      role: "parent",
      childIds: ["u_student_3", "u_student_4"],
      phone: "+994 50 611 78 90"
    }
  ],
  classes: initialClasses,
  rooms: DEFAULT_SCHOOL_ROOMS,
  bellSchedule: [
    { period: 1, start: "08:00", end: "08:45" },
    { period: 2, start: "08:55", end: "09:40" },
    { period: 3, start: "09:50", end: "10:35" },
    { period: 4, start: "10:50", end: "11:35" },
    { period: 5, start: "11:45", end: "12:30" },
    { period: 6, start: "12:40", end: "13:25" },
    { period: 7, start: "13:35", end: "14:20" }
  ],
  timetables: initialClasses.flatMap((c) => buildTimetableForClass(c.id, c.section, c.gradeLevel)),
  grades: [
    // Əliyev Murad (10A_Az)
    {
      id: "g_1",
      studentId: "u_student_1",
      classId: "10A_Az",
      subject: "Riyaziyyat",
      dailyGrades: [
        { id: "d1", date: "2026-11-18", value: 5, note: "Triqonometrik t\u0259nlikl\u0259r" },
        { id: "d2", date: "2026-11-26", value: 4, note: "L\xF6vh\u0259d\u0259 h\u0259ll" },
        { id: "d3", date: "2026-12-03", value: 5, note: "S\u0259rb\u0259st i\u015F" }
      ],
      ksq: [86, 92, 88],
      bsq: 90
    },
    {
      id: "g_2",
      studentId: "u_student_1",
      classId: "10A_Az",
      subject: "Fizika",
      dailyGrades: [
        { id: "d4", date: "2026-11-20", value: 5, note: "Termodinamika" },
        { id: "d5", date: "2026-12-02", value: 4, note: "Laboratoriya i\u015Fi" }
      ],
      ksq: [82, 85],
      bsq: 84
    },
    {
      id: "g_3",
      studentId: "u_student_1",
      classId: "10A_Az",
      subject: "\u0130nformatika",
      dailyGrades: [
        { id: "d6", date: "2026-11-19", value: 5, note: "Python alqoritml\u0259ri" },
        { id: "d7", date: "2026-12-04", value: 5, note: "Qraf n\u0259z\u0259riyy\u0259si" }
      ],
      ksq: [96, 94, 98],
      bsq: 95
    },
    {
      id: "g_4",
      studentId: "u_student_1",
      classId: "10A_Az",
      subject: "Az\u0259rbaycan dili",
      dailyGrades: [
        { id: "d8", date: "2026-11-22", value: 4, note: "Sintaktik t\u0259hlil" },
        { id: "d9", date: "2026-12-01", value: 5, note: "\u0130n\u015Fa yaz\u0131" }
      ],
      ksq: [78, 84],
      bsq: null
    },
    {
      id: "g_5",
      studentId: "u_student_1",
      classId: "10A_Az",
      subject: "\u0130ngilis dili",
      dailyGrades: [
        { id: "d10", date: "2026-11-25", value: 5, note: "Academic Essay" },
        { id: "d11", date: "2026-12-05", value: 5, note: "Dinl\u0259m\u0259 m\u0259tni" }
      ],
      ksq: [88, 91],
      bsq: 89
    },
    {
      id: "g_6",
      studentId: "u_student_1",
      classId: "10A_Az",
      subject: "Kimya",
      dailyGrades: [
        { id: "d12", date: "2026-11-28", value: 4, note: "\xDCzvi birl\u0259\u015Fm\u0259l\u0259r" }
      ],
      ksq: [74, 79],
      bsq: 76
    },
    // Məmmədova Aylin (10A_Az)
    {
      id: "g_7",
      studentId: "u_student_2",
      classId: "10A_Az",
      subject: "Riyaziyyat",
      dailyGrades: [
        { id: "d13", date: "2026-11-18", value: 5 },
        { id: "d14", date: "2026-12-03", value: 5 }
      ],
      ksq: [95, 97, 94],
      bsq: 96
    },
    {
      id: "g_8",
      studentId: "u_student_2",
      classId: "10A_Az",
      subject: "Fizika",
      dailyGrades: [{ id: "d15", date: "2026-11-20", value: 5 }],
      ksq: [90, 92],
      bsq: 91
    },
    // Həsənli Leyla (10A_Az - Parent child 1)
    {
      id: "g_9",
      studentId: "u_student_3",
      classId: "10A_Az",
      subject: "Riyaziyyat",
      dailyGrades: [
        { id: "d16", date: "2026-11-19", value: 5 },
        { id: "d17", date: "2026-12-04", value: 4 }
      ],
      ksq: [84, 88, 86],
      bsq: 85
    },
    {
      id: "g_10",
      studentId: "u_student_3",
      classId: "10A_Az",
      subject: "Fizika",
      dailyGrades: [{ id: "d18", date: "2026-11-21", value: 4 }],
      ksq: [79, 82],
      bsq: 81
    },
    {
      id: "g_11",
      studentId: "u_student_3",
      classId: "10A_Az",
      subject: "\u0130ngilis dili",
      dailyGrades: [{ id: "d19", date: "2026-12-02", value: 5 }],
      ksq: [92, 95],
      bsq: 94
    },
    // Nəsirov Fərid (10A_Az)
    {
      id: "g_12",
      studentId: "u_student_5",
      classId: "10A_Az",
      subject: "Riyaziyyat",
      dailyGrades: [
        { id: "d20", date: "2026-11-24", value: 3 },
        { id: "d21", date: "2026-12-03", value: 2 }
      ],
      ksq: [74, 52],
      bsq: 54
    },
    {
      id: "g_12b",
      studentId: "u_student_5",
      classId: "10A_Az",
      subject: "Fizika",
      dailyGrades: [{ id: "d21b", date: "2026-12-04", value: 3 }],
      ksq: [68, 49],
      bsq: 52
    },
    // Həsənli Ömər (8B_Az - Parent child 2)
    {
      id: "g_13",
      studentId: "u_student_4",
      classId: "8B_Az",
      subject: "Riyaziyyat",
      dailyGrades: [
        { id: "d22", date: "2026-11-25", value: 5 },
        { id: "d23", date: "2026-12-05", value: 5 }
      ],
      ksq: [91, 89],
      bsq: 92
    },
    {
      id: "g_14",
      studentId: "u_student_4",
      classId: "8B_Az",
      subject: "Fizika",
      dailyGrades: [{ id: "d24", date: "2026-12-01", value: 5 }],
      ksq: [88, 86],
      bsq: 89
    },
    // Digər siniflər
    {
      id: "g_15",
      studentId: "u_student_6",
      classId: "10B_Az",
      subject: "Riyaziyyat",
      dailyGrades: [{ id: "d25", date: "2026-12-02", value: 3 }],
      ksq: [82, 67],
      bsq: 70
    },
    {
      id: "g_16",
      studentId: "u_student_7",
      classId: "9A_Az",
      subject: "Riyaziyyat",
      dailyGrades: [{ id: "d26", date: "2026-12-04", value: 5 }],
      ksq: [90, 93],
      bsq: 91
    }
  ],
  attendance: [
    {
      id: "a_1",
      studentId: "u_student_1",
      classId: "10A_Az",
      date: "2026-12-01",
      period: 1,
      subject: "Riyaziyyat",
      status: "present"
    },
    {
      id: "a_2",
      studentId: "u_student_1",
      classId: "10A_Az",
      date: "2026-12-02",
      period: 2,
      subject: "Fizika",
      status: "present"
    },
    {
      id: "a_3",
      studentId: "u_student_1",
      classId: "10A_Az",
      date: "2026-12-03",
      period: 3,
      subject: "Kimya",
      status: "excused",
      reason: "Olimpiada haz\u0131rl\u0131\u011F\u0131"
    },
    {
      id: "a_4",
      studentId: "u_student_1",
      classId: "10A_Az",
      date: "2026-12-05",
      period: 1,
      subject: "Tarix",
      status: "absent"
    },
    {
      id: "a_5",
      studentId: "u_student_1",
      classId: "10A_Az",
      date: "2026-12-07",
      period: 2,
      subject: "\u0130nformatika",
      status: "present"
    },
    {
      id: "a_6",
      studentId: "u_student_1",
      classId: "10A_Az",
      date: "2026-12-08",
      period: 1,
      subject: "Riyaziyyat",
      status: "present"
    },
    {
      id: "a_7",
      studentId: "u_student_3",
      classId: "10A_Az",
      date: "2026-12-04",
      period: 2,
      subject: "Fizika",
      status: "excused",
      reason: "Valideyn \u0259riz\u0259si"
    },
    {
      id: "a_8",
      studentId: "u_student_3",
      classId: "10A_Az",
      date: "2026-12-08",
      period: 1,
      subject: "Riyaziyyat",
      status: "present"
    },
    {
      id: "a_9",
      studentId: "u_student_4",
      classId: "8B_Az",
      date: "2026-12-07",
      period: 3,
      subject: "Fizika",
      status: "present"
    },
    {
      id: "a_10",
      studentId: "u_student_5",
      classId: "10A_Az",
      date: "2026-12-04",
      period: 1,
      subject: "Riyaziyyat",
      status: "absent"
    },
    {
      id: "a_11",
      studentId: "u_student_5",
      classId: "10A_Az",
      date: "2026-12-06",
      period: 2,
      subject: "Fizika",
      status: "absent"
    },
    {
      id: "a_12",
      studentId: "u_student_5",
      classId: "10A_Az",
      date: "2026-12-08",
      period: 1,
      subject: "Riyaziyyat",
      status: "absent"
    },
    {
      id: "a_13",
      studentId: "u_student_6",
      classId: "10B_Az",
      date: "2026-12-05",
      period: 2,
      subject: "Riyaziyyat",
      status: "absent"
    }
  ],
  homeworks: [
    {
      id: "hw_1",
      classId: "10A_Az",
      subject: "Riyaziyyat",
      title: "Triqonometrik b\u0259rab\u0259rsizlikl\u0259r \u2014 D\u0130M tap\u015F\u0131r\u0131qlar\u0131",
      description: "D\u0259rslik s\u0259h. 114\u2013116, \u2116 12, 15, 19, 24 tap\u015F\u0131r\u0131qlar\u0131n\u0131 d\u0259ft\u0259rd\u0259 tam izah\u0131 il\u0259 h\u0259ll edin.",
      dueDate: "2026-12-12",
      teacherName: "Quliyeva Sevinc",
      completedByStudentIds: ["u_student_2"],
      requiresFileSubmission: true
    },
    {
      id: "hw_2",
      classId: "10A_Az",
      subject: "\u0130nformatika",
      title: "Python-da rekursiya v\u0259 dinamik proqramla\u015Fd\u0131rma",
      description: "Fibona\xE7\xE7i ard\u0131c\u0131ll\u0131\u011F\u0131n\u0131 memoization \xFCsulu il\u0259 yaz\u0131n v\u0259 zaman m\xFCr\u0259kk\u0259bliyini hesablay\u0131n.",
      dueDate: "2026-12-14",
      teacherName: "H\u0259s\u0259nov Tural",
      completedByStudentIds: ["u_student_1", "u_student_2"],
      requiresFileSubmission: true
    },
    {
      id: "hw_3",
      classId: "10A_Az",
      subject: "Fizika",
      title: "\u0130deal qaz qanunlar\u0131 v\u0259 izoprosesl\u0259r",
      description: "Boyl-Mariott v\u0259 Gey-L\xFCssak qrafikl\u0259rini P-V v\u0259 V-T koordinat sistemind\u0259 qurun.",
      dueDate: "2026-12-15",
      teacherName: "M\u0259mm\u0259dov El\xE7in",
      completedByStudentIds: [],
      requiresFileSubmission: false
    },
    {
      id: "hw_4",
      classId: "8B_Az",
      subject: "Riyaziyyat",
      title: "Kvadrat k\xF6kl\u0259r v\u0259 rasional \xFCstl\xFC q\xFCvv\u0259t",
      description: "\u0130\u015F d\u0259ft\u0259rind\u0259n 1\u201310 n\xF6mr\u0259li misallar\u0131 yerin\u0259 yetirin.",
      dueDate: "2026-12-13",
      teacherName: "Quliyeva Sevinc",
      completedByStudentIds: [],
      requiresFileSubmission: true
    }
  ],
  homeworkSubmissions: [
    {
      id: "hwsub_seed_1",
      homeworkId: "hw_2",
      studentId: "u_student_2",
      studentName: "M\u0259mm\u0259dova Aylin",
      classId: "10A_Az",
      fileId: "file_seed_hw_1",
      fileName: "fibonacci_memoization_aylin.txt",
      mimeType: "text/plain",
      sizeBytes: 248,
      studentNote: "Memoization l\xFC\u011F\u0259ti il\u0259 O(n) zaman m\xFCr\u0259kk\u0259bliyi hesablanm\u0131\u015Fd\u0131r.",
      submittedAt: "2026-12-09 19:20",
      status: "T\u0259hvil verilib"
    }
  ],
  exams: [
    {
      id: "ex_1",
      classId: "10A_Az",
      subject: "Riyaziyyat",
      type: "KSQ",
      title: "KSQ \u21164 \u2014 Triqonometriya v\u0259 Funksiyalar",
      date: "2026-12-14",
      time: "09:50",
      room: "204",
      topics: "Triqonometrik funksiyalar, toplama d\xFCsturlar\u0131, t\u0259rs triqonometrik funksiyalar"
    },
    {
      id: "ex_2",
      classId: "10A_Az",
      subject: "Fizika",
      type: "BSQ",
      title: "I Yar\u0131mil \xFCzr\u0259 B\xF6y\xFCk Summativ Qiym\u0259tl\u0259ndirm\u0259",
      date: "2026-12-21",
      time: "08:55",
      room: "308",
      topics: "Molekulyar-kinetik n\u0259z\u0259riyy\u0259, termodinamikan\u0131n I v\u0259 II qanunu"
    },
    {
      id: "ex_3",
      classId: "10A_Az",
      subject: "Az\u0259rbaycan dili",
      type: "BSQ",
      title: "I Yar\u0131mil BSQ \u2014 Sintaksis v\u0259 Nitq M\u0259d\u0259niyy\u0259ti",
      date: "2026-12-24",
      time: "10:50",
      room: "112",
      topics: "S\xF6z birl\u0259\u015Fm\u0259l\u0259ri, c\xFCml\u0259 \xFCzvl\u0259ri, m\u0259tn \xFCzr\u0259 oxuyub-anlama"
    },
    {
      id: "ex_4",
      classId: "8B_Az",
      subject: "Fizika",
      type: "KSQ",
      title: "KSQ \u21163 \u2014 Elektrik sah\u0259si v\u0259 c\u0259r\u0259yan",
      date: "2026-12-16",
      time: "10:50",
      room: "308",
      topics: "Kulon qanunu, Om qanunu, naqill\u0259rin ard\u0131c\u0131l v\u0259 paralel birl\u0259\u015Fm\u0259si"
    }
  ],
  library: [
    {
      id: "lib_1",
      subject: "Riyaziyyat",
      gradeLevel: "10-cu sinif",
      title: "Triqonometrik t\u0259nlikl\u0259rin h\u0259ll \xFCsullar\u0131 \u2014 Tam Konspekt",
      author: "Quliyeva Sevinc",
      type: "PDF Konspekt",
      pagesOrDuration: "28 s\u0259hif\u0259",
      summary: "B\xFCt\xFCn \u0259sas triqonometrik eynilikl\u0259r, \xE7evirm\u0259 d\xFCsturlar\u0131 v\u0259 D\u0130M imtahan tipli se\xE7ilmi\u015F 40 m\u0259s\u0259l\u0259.",
      contentPreview: "1. \u018Fsas triqonometrik eynilik: sin\xB2\u03B1 + cos\xB2\u03B1 = 1.\n2. C\xFCt v\u0259 t\u0259k funksiyalar: cos(-\u03B1) = cos\u03B1, sin(-\u03B1) = -sin\u03B1.\n3. K\xF6m\u0259k\xE7i bucaq \xFCsulu: a\xB7sinx + b\xB7cosx = c t\u0259nliyinin \u221A(a\xB2+b\xB2) ifad\u0259sin\u0259 b\xF6l\xFCn\u0259r\u0259k h\u0259lli."
    },
    {
      id: "lib_2",
      subject: "\u0130nformatika",
      gradeLevel: "10\u201311-ci sinifl\u0259r",
      title: "Olimpiada Alqoritml\u0259ri: Qraflar v\u0259 BFS/DFS",
      author: "H\u0259s\u0259nov Tural",
      type: "Laboratoriya",
      pagesOrDuration: "18 laboratoriya",
      summary: "Respublika \u0130nformatika Olimpiadas\u0131 (RFO) haz\u0131rl\u0131\u011F\u0131 \xFC\xE7\xFCn C++ v\u0259 Python kod n\xFCmun\u0259l\u0259ri.",
      contentPreview: "Enin\u0259 axtar\u0131\u015F (BFS) n\xF6vb\u0259 (queue) strukturu \xFCz\u0259rind\u0259 qurulur v\u0259 \xE7\u0259kisiz qraflarda \u0259n q\u0131sa yolu O(V + E) zaman m\xFCr\u0259kk\u0259bliyind\u0259 tap\u0131r."
    },
    {
      id: "lib_3",
      subject: "Fizika",
      gradeLevel: "10-cu sinif",
      title: "Termodinamika v\u0259 \u0130deal Qaz Prosesl\u0259ri",
      author: "M\u0259mm\u0259dov El\xE7in",
      type: "Test Toplusu",
      pagesOrDuration: "65 sual",
      summary: "\u0130zotermik, izobarik, izoxorik v\u0259 adiabatik prosesl\u0259r\u0259 aid qrafik t\u0259hlil tap\u015F\u0131r\u0131qlar\u0131.",
      contentPreview: "\u0130deal qaz\u0131n hal t\u0259nliyi (Mendeleyev-Klapeyron): pV = \u03BDRT. Termodinamikan\u0131n birinci qanunu: Q = \u0394U + A."
    },
    {
      id: "lib_4",
      subject: "Az\u0259rbaycan dili",
      gradeLevel: "9\u201311-ci sinifl\u0259r",
      title: "M\xFCr\u0259kk\u0259b c\xFCml\u0259nin n\xF6vl\u0259ri v\u0259 dur\u011Fu i\u015Far\u0259l\u0259ri",
      author: "\u018Fliyeva N\u0259rgiz",
      type: "PDF Konspekt",
      pagesOrDuration: "22 s\u0259hif\u0259",
      summary: "Tabesiz v\u0259 tabeli m\xFCr\u0259kk\u0259b c\xFCml\u0259l\u0259rd\u0259 ba\u011Flay\u0131c\u0131 vasit\u0259l\u0259r v\u0259 burax\u0131l\u0131\u015F imtahan\u0131 qaydalar\u0131.",
      contentPreview: "Tabeli m\xFCr\u0259kk\u0259b c\xFCml\u0259d\u0259 ba\u015F v\u0259 budaq c\xFCml\u0259ni \u0259laq\u0259l\u0259ndir\u0259n vasit\u0259l\u0259r: tabelilik ba\u011Flay\u0131c\u0131lar\u0131, ba\u011Flay\u0131c\u0131 s\xF6zl\u0259r, -sa\xB2 \u015F\u0259kil\xE7isi v\u0259 intonasiya."
    }
  ],
  news: [
    {
      id: "n_1",
      title: "147 THFL \u015Fagirdl\u0259ri Respublika F\u0259nn Olimpiadas\u0131nda 4 q\u0131z\u0131l v\u0259 3 g\xFCm\xFC\u015F medal qazand\u0131",
      titleRu: "\u0423\u0447\u0430\u0449\u0438\u0435\u0441\u044F 147 \u0422\u0413\u0424\u041B \u0437\u0430\u0432\u043E\u0435\u0432\u0430\u043B\u0438 4 \u0437\u043E\u043B\u043E\u0442\u044B\u0435 \u0438 3 \u0441\u0435\u0440\u0435\u0431\u0440\u044F\u043D\u044B\u0435 \u043C\u0435\u0434\u0430\u043B\u0438 \u043D\u0430 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0430\u043D\u0441\u043A\u043E\u0439 \u043E\u043B\u0438\u043C\u043F\u0438\u0430\u0434\u0435",
      titleEn: "147 THFL Students Win 4 Gold and 3 Silver Medals at the National Subject Olympiad",
      category: "Nailiyy\u0259tl\u0259r",
      date: "2026-12-06",
      summary: "Riyaziyyat, fizika v\u0259 informatika f\u0259nl\u0259ri \xFCzr\u0259 final m\u0259rh\u0259l\u0259sind\u0259 liseyimizin 7 \u015Fagirdi m\xFCkafat\xE7\u0131lar s\u0131ras\u0131na daxil oldu.",
      summaryRu: "\u0412 \u0444\u0438\u043D\u0430\u043B\u044C\u043D\u043E\u043C \u044D\u0442\u0430\u043F\u0435 \u043F\u043E \u043C\u0430\u0442\u0435\u043C\u0430\u0442\u0438\u043A\u0435, \u0444\u0438\u0437\u0438\u043A\u0435 \u0438 \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0442\u0438\u043A\u0435 7 \u0443\u0447\u0435\u043D\u0438\u043A\u043E\u0432 \u043D\u0430\u0448\u0435\u0433\u043E \u043B\u0438\u0446\u0435\u044F \u0432\u043E\u0448\u043B\u0438 \u0432 \u0447\u0438\u0441\u043B\u043E \u043F\u0440\u0438\u0437\u0451\u0440\u043E\u0432.",
      summaryEn: "Seven students of our lyceum earned awards in the national finals in mathematics, physics, and computer science.",
      content: "Az\u0259rbaycan Respublikas\u0131 Elm v\u0259 T\u0259hsil Nazirliyinin t\u0259\u015Fkilat\xE7\u0131l\u0131\u011F\u0131 il\u0259 ke\xE7iril\u0259n Respublika F\u0259nn Olimpiadalar\u0131n\u0131n final m\u0259rh\u0259l\u0259sind\u0259 147 n\xF6mr\u0259li Texniki-Humanitar Liseyin komandas\u0131 m\xF6ht\u0259\u015F\u0259m n\u0259tic\u0259 g\xF6st\u0259rib. 10A sinif \u015Fagirdi M\u0259mm\u0259dova Aylin riyaziyyat \xFCzr\u0259, \u018Fliyev Murad is\u0259 informatika \xFCzr\u0259 q\u0131z\u0131l medala layiq g\xF6r\xFCl\xFCb. Liseyin direktoru v\u0259 pedaqoji kollektivi qalibl\u0259ri v\u0259 onlar\u0131n mentor m\xFC\u0259lliml\u0259rini t\u0259brik edir.",
      contentRu: "\u041D\u0430 \u0444\u0438\u043D\u0430\u043B\u044C\u043D\u043E\u043C \u044D\u0442\u0430\u043F\u0435 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0430\u043D\u0441\u043A\u0438\u0445 \u043F\u0440\u0435\u0434\u043C\u0435\u0442\u043D\u044B\u0445 \u043E\u043B\u0438\u043C\u043F\u0438\u0430\u0434, \u043E\u0440\u0433\u0430\u043D\u0438\u0437\u043E\u0432\u0430\u043D\u043D\u044B\u0445 \u041C\u0438\u043D\u0438\u0441\u0442\u0435\u0440\u0441\u0442\u0432\u043E\u043C \u043D\u0430\u0443\u043A\u0438 \u0438 \u043E\u0431\u0440\u0430\u0437\u043E\u0432\u0430\u043D\u0438\u044F \u0410\u0437\u0435\u0440\u0431\u0430\u0439\u0434\u0436\u0430\u043D\u0441\u043A\u043E\u0439 \u0420\u0435\u0441\u043F\u0443\u0431\u043B\u0438\u043A\u0438, \u043A\u043E\u043C\u0430\u043D\u0434\u0430 \u0422\u0435\u0445\u043D\u0438\u043A\u043E-\u0433\u0443\u043C\u0430\u043D\u0438\u0442\u0430\u0440\u043D\u043E\u0433\u043E \u043B\u0438\u0446\u0435\u044F \u2116147 \u043F\u0440\u043E\u0434\u0435\u043C\u043E\u043D\u0441\u0442\u0440\u0438\u0440\u043E\u0432\u0430\u043B\u0430 \u0432\u044B\u0434\u0430\u044E\u0449\u0438\u0439\u0441\u044F \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442. \u0423\u0447\u0435\u043D\u0438\u0446\u0430 10\u0410 \u043A\u043B\u0430\u0441\u0441\u0430 \u041C\u0430\u043C\u0435\u0434\u043E\u0432\u0430 \u0410\u0439\u043B\u0438\u043D \u0437\u0430\u0432\u043E\u0435\u0432\u0430\u043B\u0430 \u0437\u043E\u043B\u043E\u0442\u0443\u044E \u043C\u0435\u0434\u0430\u043B\u044C \u043F\u043E \u043C\u0430\u0442\u0435\u043C\u0430\u0442\u0438\u043A\u0435, \u0430 \u0410\u043B\u0438\u0435\u0432 \u041C\u0443\u0440\u0430\u0434 \u2014 \u043F\u043E \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0442\u0438\u043A\u0435. \u0414\u0438\u0440\u0435\u043A\u0442\u043E\u0440 \u0438 \u043F\u0435\u0434\u0430\u0433\u043E\u0433\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u043E\u043B\u043B\u0435\u043A\u0442\u0438\u0432 \u043B\u0438\u0446\u0435\u044F \u043F\u043E\u0437\u0434\u0440\u0430\u0432\u043B\u044F\u044E\u0442 \u043F\u043E\u0431\u0435\u0434\u0438\u0442\u0435\u043B\u0435\u0439 \u0438 \u0438\u0445 \u043D\u0430\u0441\u0442\u0430\u0432\u043D\u0438\u043A\u043E\u0432.",
      contentEn: "At the national finals organized by the Ministry of Science and Education of the Republic of Azerbaijan, the team of Technical-Humanitarian Lyceum No. 147 achieved outstanding results. Grade 10A student Aylin Mammadova claimed the gold medal in mathematics, and Murad Aliyev won gold in computer science. The lyceum director and faculty congratulate the winners and their mentor teachers.",
      imageUrl: OLYMPIAD_IMAGE2,
      author: "Lisey R\u0259hb\u0259rliyi",
      featured: true
    },
    {
      id: "n_2",
      title: "Yeni STEM v\u0259 Robototexnika Laboratoriyas\u0131 istifad\u0259y\u0259 verildi",
      titleRu: "\u041E\u0442\u043A\u0440\u044B\u0442\u0430 \u043D\u043E\u0432\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F STEM \u0438 \u0440\u043E\u0431\u043E\u0442\u043E\u0442\u0435\u0445\u043D\u0438\u043A\u0438",
      titleEn: "New STEM and Robotics Innovation Laboratory Inaugurated",
      category: "X\u0259b\u0259rl\u0259r",
      date: "2026-12-02",
      summary: "147 THFL-d\u0259 m\xFCasir 3D printerl\u0259r, Arduino v\u0259 robot qollar\u0131 il\u0259 t\u0259chiz olunmu\u015F yeni innovasiya laboratoriyas\u0131 a\xE7\u0131l\u0131b.",
      summaryRu: "\u0412 147 \u0422\u0413\u0424\u041B \u043E\u0442\u043A\u0440\u044B\u043B\u0430\u0441\u044C \u043D\u043E\u0432\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F \u0438\u043D\u043D\u043E\u0432\u0430\u0446\u0438\u0439, \u043E\u0441\u043D\u0430\u0449\u0451\u043D\u043D\u0430\u044F 3D-\u043F\u0440\u0438\u043D\u0442\u0435\u0440\u0430\u043C\u0438, \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u0430\u043C\u0438 Arduino \u0438 \u0440\u043E\u0431\u043E\u0442\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u043C\u0438 \u043C\u0430\u043D\u0438\u043F\u0443\u043B\u044F\u0442\u043E\u0440\u0430\u043C\u0438.",
      summaryEn: "A new innovation laboratory equipped with modern 3D printers, Arduino hardware, and robotic arms has opened at 147 THFL.",
      content: "Liseyimizin texniki t\u0259may\xFCl istiqam\u0259tini g\xFCcl\u0259ndirm\u0259k m\u0259qs\u0259dil\u0259 24 n\u0259f\u0259rlik yeni STEM v\u0259 Robototexnika laboratoriyas\u0131 \u015Fagirdl\u0259rin istifad\u0259sin\u0259 t\u0259qdim olunub. Laboratoriyada h\u0259ft\u0259d\u0259 4 d\u0259f\u0259 beyn\u0259lxalq FIRST Robotics v\u0259 Teknofest m\xFCsabiq\u0259l\u0259rin\u0259 haz\u0131rl\u0131q m\u0259\u015F\u011F\u0259l\u0259l\u0259ri ke\xE7iril\u0259c\u0259k.",
      contentRu: "\u0421 \u0446\u0435\u043B\u044C\u044E \u0443\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u0438\u044F \u0442\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u043E\u0433\u043E \u043F\u0440\u043E\u0444\u0438\u043B\u044F \u043D\u0430\u0448\u0435\u0433\u043E \u043B\u0438\u0446\u0435\u044F \u0434\u043B\u044F \u0443\u0447\u0430\u0449\u0438\u0445\u0441\u044F \u043E\u0442\u043A\u0440\u044B\u0442\u0430 \u043D\u043E\u0432\u0430\u044F \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u044F STEM \u0438 \u0440\u043E\u0431\u043E\u0442\u043E\u0442\u0435\u0445\u043D\u0438\u043A\u0438 \u043D\u0430 24 \u0440\u0430\u0431\u043E\u0447\u0438\u0445 \u043C\u0435\u0441\u0442\u0430. \u0412 \u043B\u0430\u0431\u043E\u0440\u0430\u0442\u043E\u0440\u0438\u0438 \u0447\u0435\u0442\u044B\u0440\u0435 \u0440\u0430\u0437\u0430 \u0432 \u043D\u0435\u0434\u0435\u043B\u044E \u0431\u0443\u0434\u0443\u0442 \u043F\u0440\u043E\u0445\u043E\u0434\u0438\u0442\u044C \u043F\u0440\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0435 \u0437\u0430\u043D\u044F\u0442\u0438\u044F \u0438 \u043F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043A\u0430 \u043A \u043C\u0435\u0436\u0434\u0443\u043D\u0430\u0440\u043E\u0434\u043D\u044B\u043C \u0441\u043E\u0440\u0435\u0432\u043D\u043E\u0432\u0430\u043D\u0438\u044F\u043C FIRST Robotics \u0438 Teknofest.",
      contentEn: "To reinforce our technical specialization, a new 24-station STEM and Robotics laboratory is now open to students. The laboratory will host regular training sessions 4 times a week for international competitions including FIRST Robotics and Teknofest.",
      imageUrl: STEM_LAB_IMAGE2,
      author: "T\u0259dris Hiss\u0259si"
    },
    {
      id: "n_3",
      title: "I Yar\u0131mil KSQ v\u0259 BSQ \u0130mtahan H\u0259ft\u0259si \xFCzr\u0259 R\u0259smi Qrafik",
      titleRu: "\u041E\u0444\u0438\u0446\u0438\u0430\u043B\u044C\u043D\u044B\u0439 \u0433\u0440\u0430\u0444\u0438\u043A \u043D\u0435\u0434\u0435\u043B\u0438 \u0441\u0443\u043C\u043C\u0430\u0442\u0438\u0432\u043D\u043E\u0433\u043E \u043E\u0446\u0435\u043D\u0438\u0432\u0430\u043D\u0438\u044F (\u041C\u0421\u041E \u0438 \u0411\u0421\u041E) \u0437\u0430 I \u043F\u043E\u043B\u0443\u0433\u043E\u0434\u0438\u0435",
      titleEn: "Official Schedule for First-Semester Summative Exams (KSQ & BSQ)",
      category: "Elanlar",
      date: "2026-12-08",
      summary: "5\u201311-ci sinifl\u0259r \xFCzr\u0259 I yar\u0131mil B\xF6y\xFCk Summativ Qiym\u0259tl\u0259ndirm\u0259 imtahanlar\u0131 18\u201326 dekabr tarixl\u0259rind\u0259 ke\xE7iril\u0259c\u0259k.",
      summaryRu: "\u0411\u043E\u043B\u044C\u0448\u043E\u0435 \u0441\u0443\u043C\u043C\u0430\u0442\u0438\u0432\u043D\u043E\u0435 \u043E\u0446\u0435\u043D\u0438\u0432\u0430\u043D\u0438\u0435 (\u0411\u0421\u041E) \u0437\u0430 I \u043F\u043E\u043B\u0443\u0433\u043E\u0434\u0438\u0435 \u0434\u043B\u044F 5\u201311 \u043A\u043B\u0430\u0441\u0441\u043E\u0432 \u043F\u0440\u043E\u0439\u0434\u0451\u0442 \u0441 18 \u043F\u043E 26 \u0434\u0435\u043A\u0430\u0431\u0440\u044F.",
      summaryEn: "First-semester Big Summative Assessments (BSQ) for grades 5\u201311 will take place from December 18 to 26.",
      content: "B\xFCt\xFCn \u015Fagirdl\u0259rin v\u0259 valideynl\u0259rin n\u0259z\u0259rin\u0259 \xE7atd\u0131r\u0131l\u0131r ki, I yar\u0131mil \xFCzr\u0259 BSQ imtahan c\u0259dv\u0259li elektron kabinetl\u0259r\u0259 \u0259lav\u0259 edilmi\u015Fdir. \u015Eagirdl\u0259r imtahan g\xFCnl\u0259rind\u0259 d\u0259rs ba\u015Flanmazdan 15 d\u0259qiq\u0259 \u0259vv\u0259l m\u0259kt\u0259b formas\u0131nda sinif otaqlar\u0131nda olmal\u0131d\u0131rlar. Elektron Jurnalda KSQ \u0259d\u0259di ortas\u0131n\u0131n 40%-i v\u0259 BSQ bal\u0131n\u0131n 60%-i avtomatik hesablanacaqd\u0131r.",
      contentRu: "\u0414\u043E\u0432\u043E\u0434\u0438\u043C \u0434\u043E \u0441\u0432\u0435\u0434\u0435\u043D\u0438\u044F \u0443\u0447\u0430\u0449\u0438\u0445\u0441\u044F \u0438 \u0440\u043E\u0434\u0438\u0442\u0435\u043B\u0435\u0439, \u0447\u0442\u043E \u0440\u0430\u0441\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u044D\u043A\u0437\u0430\u043C\u0435\u043D\u043E\u0432 \u0411\u0421\u041E \u0437\u0430 I \u043F\u043E\u043B\u0443\u0433\u043E\u0434\u0438\u0435 \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u043E \u0432 \u044D\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u044B\u0435 \u043A\u0430\u0431\u0438\u043D\u0435\u0442\u044B. \u0412 \u0434\u043D\u0438 \u044D\u043A\u0437\u0430\u043C\u0435\u043D\u043E\u0432 \u0443\u0447\u0435\u043D\u0438\u043A\u0438 \u0434\u043E\u043B\u0436\u043D\u044B \u043F\u0440\u0438\u0431\u044B\u0442\u044C \u0432 \u0448\u043A\u043E\u043B\u044C\u043D\u043E\u0439 \u0444\u043E\u0440\u043C\u0435 \u0437\u0430 15 \u043C\u0438\u043D\u0443\u0442 \u0434\u043E \u043D\u0430\u0447\u0430\u043B\u0430. \u0412 \u044D\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u043E\u043C \u0436\u0443\u0440\u043D\u0430\u043B\u0435 \u0438\u0442\u043E\u0433\u043E\u0432\u044B\u0439 \u0431\u0430\u043B\u043B \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438 \u0440\u0430\u0441\u0441\u0447\u0438\u0442\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u043F\u043E \u0444\u043E\u0440\u043C\u0443\u043B\u0435: 40% \u0441\u0440\u0435\u0434\u043D\u0435\u0433\u043E \u0431\u0430\u043B\u043B\u0430 \u041C\u0421\u041E + 60% \u0431\u0430\u043B\u043B\u0430 \u0411\u0421\u041E.",
      contentEn: "Please be advised that the first-semester BSQ exam timetable is now published in user cabinets. Students must arrive in school uniform 15 minutes before the start of examinations. In the Electronic Journal, semester scores are computed automatically: 40% of the KSQ average plus 60% of the BSQ score.",
      imageUrl: LIBRARY_IMAGE2,
      author: "\u0130mtahan Komissiyas\u0131"
    },
    {
      id: "n_4",
      title: "D\u0130M Burax\u0131l\u0131\u015F \u0130mtahanlar\u0131nda 147 THFL m\u0259zunlar\u0131ndan rekord g\xF6st\u0259rici: 98% q\u0259bul",
      titleRu: "\u0420\u0435\u043A\u043E\u0440\u0434\u043D\u044B\u0439 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u044C \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u0438\u043A\u043E\u0432 147 \u0422\u0413\u0424\u041B \u043D\u0430 \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u044B\u0445 \u044D\u043A\u0437\u0430\u043C\u0435\u043D\u0430\u0445 \u0413\u042D\u0426: 98% \u043F\u043E\u0441\u0442\u0443\u043F\u043B\u0435\u043D\u0438\u044F",
      titleEn: "Record Success for 147 THFL Graduates in SEC Exams: 98% University Admission",
      category: "Nailiyy\u0259tl\u0259r",
      date: "2026-11-24",
      summary: "\xD6t\u0259n t\u0259dris ilinin m\u0259zunlar\u0131ndan 14 n\u0259f\u0259ri 650-d\u0259n yuxar\u0131 bal toplayaraq \xF6lk\u0259nin v\u0259 d\xFCnyan\u0131n n\xFCfuzlu ali m\u0259kt\u0259bl\u0259rin\u0259 q\u0259bul olub.",
      summaryRu: "14 \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u0438\u043A\u043E\u0432 \u043F\u0440\u043E\u0448\u043B\u043E\u0433\u043E \u0443\u0447\u0435\u0431\u043D\u043E\u0433\u043E \u0433\u043E\u0434\u0430 \u043D\u0430\u0431\u0440\u0430\u043B\u0438 \u0431\u043E\u043B\u0435\u0435 650 \u0431\u0430\u043B\u043B\u043E\u0432 \u0438 \u043F\u043E\u0441\u0442\u0443\u043F\u0438\u043B\u0438 \u0432 \u0432\u0435\u0434\u0443\u0449\u0438\u0435 \u0443\u043D\u0438\u0432\u0435\u0440\u0441\u0438\u0442\u0435\u0442\u044B \u0441\u0442\u0440\u0430\u043D\u044B \u0438 \u043C\u0438\u0440\u0430.",
      summaryEn: "14 graduates from the previous school year scored over 650 points, gaining admission to premier national and international universities.",
      content: "D\xF6vl\u0259t \u0130mtahan M\u0259rk\u0259zinin r\u0259smi statistikas\u0131na \u0259sas\u0259n, 147 n\xF6mr\u0259li Texniki-Humanitar F\u0259nl\u0259r Liseyinin m\u0259zunlar\u0131 98% ali m\u0259kt\u0259b\u0259 q\u0259bul g\xF6st\u0259ricisi il\u0259 respublika \xFCzr\u0259 \xF6n s\u0131ralarda q\u0259rarla\u015F\u0131b. M\u0259zunlar\u0131m\u0131z\u0131n orta burax\u0131l\u0131\u015F bal\u0131 264.5 t\u0259\u015Fkil edib.",
      contentRu: "\u0421\u043E\u0433\u043B\u0430\u0441\u043D\u043E \u043E\u0444\u0438\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0439 \u0441\u0442\u0430\u0442\u0438\u0441\u0442\u0438\u043A\u0435 \u0413\u043E\u0441\u0443\u0434\u0430\u0440\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0433\u043E \u044D\u043A\u0437\u0430\u043C\u0435\u043D\u0430\u0446\u0438\u043E\u043D\u043D\u043E\u0433\u043E \u0446\u0435\u043D\u0442\u0440\u0430, \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u0438\u043A\u0438 \u0422\u0435\u0445\u043D\u0438\u043A\u043E-\u0433\u0443\u043C\u0430\u043D\u0438\u0442\u0430\u0440\u043D\u043E\u0433\u043E \u043B\u0438\u0446\u0435\u044F \u2116147 \u0437\u0430\u043D\u044F\u043B\u0438 \u043B\u0438\u0434\u0438\u0440\u0443\u044E\u0449\u0438\u0435 \u043F\u043E\u0437\u0438\u0446\u0438\u0438 \u043F\u043E \u0441\u0442\u0440\u0430\u043D\u0435 \u0441 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u0435\u043C \u043F\u043E\u0441\u0442\u0443\u043F\u043B\u0435\u043D\u0438\u044F \u0432 \u0432\u0443\u0437\u044B 98%. \u0421\u0440\u0435\u0434\u043D\u0438\u0439 \u0432\u044B\u043F\u0443\u0441\u043A\u043D\u043E\u0439 \u0431\u0430\u043B\u043B \u0441\u043E\u0441\u0442\u0430\u0432\u0438\u043B 264.5.",
      contentEn: "According to official State Examination Center statistics, graduates of Technical-Humanitarian Lyceum No. 147 ranked among the top nationwide with a 98% higher-education admission rate. The average graduation score was 264.5 points.",
      author: "Analitika M\u0259rk\u0259zi"
    }
  ],
  honors: [
    {
      id: "h_1",
      fullName: "M\u0259mm\u0259dova Aylin",
      className: "10A Az",
      achievement: "RFO Riyaziyyat \u2014 Q\u0131z\u0131l Medal",
      metric: "Orta bal: 96.4 / 100",
      category: "Texniki t\u0259may\xFCl"
    },
    {
      id: "h_2",
      fullName: "\u018Fliyev Murad",
      className: "10A Az",
      achievement: "RFO \u0130nformatika \u2014 Q\u0131z\u0131l Medal",
      metric: "Orta bal: 94.8 / 100",
      category: "\u0130nformatika v\u0259 STEM"
    },
    {
      id: "h_3",
      fullName: "Abdullayeva Z\u0259hra",
      className: "9A Az",
      achievement: "Az\u0259rbaycan dili \xFCzr\u0259 Respublika M\xFCsabiq\u0259si \u2014 I yer",
      metric: "Orta bal: 93.2 / 100",
      category: "Humanitar t\u0259may\xFCl"
    },
    {
      id: "h_4",
      fullName: "H\u0259s\u0259nli \xD6m\u0259r",
      className: "8B Az",
      achievement: "Kenquru Beyn\u0259lxalq Riyaziyyat M\xFCsabiq\u0259si \u2014 G\xFCm\xFC\u015F Sertifikat",
      metric: "Orta bal: 91.5 / 100",
      category: "Riyaziyyat"
    }
  ],
  notifications: [
    {
      id: "not_1",
      targetRole: "student",
      targetUserId: "u_student_1",
      title: "Yeni KSQ \u21164 Tarixi T\u0259yin Edildi",
      message: "Riyaziyyat f\u0259nnind\u0259n KSQ \u21164 imtahan\u0131 14 dekabr saat 09:50-d\u0259 204-c\xFC otaqda ke\xE7iril\u0259c\u0259k.",
      date: "2026-12-09 09:15",
      read: false
    },
    {
      id: "not_2",
      targetRole: "student",
      targetUserId: "u_student_1",
      title: "Qiym\u0259t \u0259lav\u0259 edildi",
      message: "\u0130nformatika f\u0259nnind\u0259n g\xFCnd\u0259lik qiym\u0259t (5) jurnala daxil edildi.",
      date: "2026-12-08 14:20",
      read: false
    },
    {
      id: "not_3",
      targetRole: "teacher",
      targetUserId: "u_teacher_1",
      title: "Valideyn m\xFCraci\u0259ti daxil oldu",
      message: "H\u0259s\u0259nov R\u0259\u015Fad (H\u0259s\u0259nli Leyla \u2014 10A Az) \xFCzrl\xFC qay\u0131b \u0259riz\u0259si g\xF6nd\u0259rib.",
      date: "2026-12-09 10:05",
      read: false
    },
    {
      id: "not_4",
      targetRole: "parent",
      targetUserId: "u_parent_1",
      title: "BSQ \u0130mtahan Qrafiki A\xE7\u0131qland\u0131",
      message: "10A Az v\u0259 8B Az sinifl\u0259ri \xFCzr\u0259 I yar\u0131mil BSQ tarixl\u0259ri kabinetinizd\u0259 aktivdir.",
      date: "2026-12-08 16:40",
      read: false
    },
    {
      id: "not_5",
      targetRole: "admin",
      title: "Sistem Hesabat\u0131 Haz\u0131rd\u0131r",
      message: "Dekabr ay\u0131 \xFCzr\u0259 \xFCmumi m\u0259kt\u0259b davamiyy\u0259ti 96.4% t\u0259\u015Fkil edir.",
      date: "2026-12-09 08:30",
      read: false
    }
  ],
  messages: [
    {
      id: "msg_1",
      parentId: "u_parent_1",
      parentName: "H\u0259s\u0259nov R\u0259\u015Fad",
      studentId: "u_student_3",
      studentName: "H\u0259s\u0259nli Leyla",
      classId: "10A_Az",
      recipientTeacherId: "u_teacher_1",
      recipientName: "Quliyeva Sevinc",
      type: "\u0130caz\u0259 \u0259riz\u0259si",
      absenceDate: "2026-12-04",
      subject: "Tibbi m\xFCayin\u0259 il\u0259 ba\u011Fl\u0131 icaz\u0259",
      body: "H\xF6rm\u0259tli Sevinc m\xFC\u0259llim\u0259, q\u0131z\u0131m H\u0259s\u0259nli Leylan\u0131n 4 dekabr tarixind\u0259 2-ci d\u0259rsd\u0259 planl\u0131 di\u015F h\u0259kimi m\xFCayin\u0259si oldu\u011Fu \xFC\xE7\xFCn \xFCzrl\xFC hesab edilm\u0259sini xahi\u015F edir\u0259m.",
      createdAt: "2026-12-04 08:15",
      status: "T\u0259sdiql\u0259ndi",
      reply: "T\u0259\u015F\u0259kk\xFCr edir\u0259m, R\u0259\u015Fad b\u0259y. Qeyd al\u0131nd\u0131 v\u0259 jurnalda \xFCzrl\xFC kimi i\u015Far\u0259l\u0259ndi."
    }
  ],
  chatMessages: [
    {
      id: "chat_seed_1",
      senderId: "u_parent_1",
      senderName: "H\u0259s\u0259nov R\u0259\u015Fad",
      senderRole: "parent",
      recipientId: "u_teacher_1",
      recipientName: "Quliyeva Sevinc",
      studentName: "H\u0259s\u0259nli Leyla (10A Az)",
      text: "Salam, Sevinc m\xFC\u0259llim\u0259. Leylan\u0131n qar\u015F\u0131dak\u0131 KSQ \u21164 haz\u0131rl\u0131\u011F\u0131 bar\u0259d\u0259 m\u0259lumat ala bil\u0259r\u0259mmi?",
      createdAt: "2026-12-09 09:40",
      readByRecipient: true
    },
    {
      id: "chat_seed_2",
      senderId: "u_teacher_1",
      senderName: "Quliyeva Sevinc",
      senderRole: "teacher",
      recipientId: "u_parent_1",
      recipientName: "H\u0259s\u0259nov R\u0259\u015Fad",
      studentName: "H\u0259s\u0259nli Leyla (10A Az)",
      text: "Salam, R\u0259\u015Fad b\u0259y! Leyla d\u0259rsd\u0259 \xE7ox f\u0259ald\u0131r, son s\u0259rb\u0259st i\u015Fd\u0259n d\u0259 y\xFCks\u0259k n\u0259tic\u0259 g\xF6st\u0259rib. Triqonometriya konspektini r\u0259q\u0259msal kitabxanaya \u0259lav\u0259 etmi\u015F\u0259m.",
      createdAt: "2026-12-09 09:46",
      readByRecipient: false
    }
  ],
  quizzes: [
    {
      id: "quiz_math_10a",
      title: "KSQ \u21164 \u2014 Triqonometrik funksiyalar v\u0259 eynilikl\u0259r",
      subject: "Riyaziyyat",
      classId: "10A_Az",
      durationMinutes: 15,
      assessmentType: "KSQ",
      kioskRequired: true,
      accessPin: "1470",
      syncToJournal: true,
      createdByTeacherId: "u_teacher_1",
      createdByName: "Quliyeva Sevinc",
      createdAt: "2026-12-09",
      questions: [
        {
          id: "q1",
          text: "sin\xB2(30\xB0) + cos\xB2(30\xB0) ifad\u0259sinin qiym\u0259tini tap\u0131n:",
          options: ["0.5", "1", "\u221A3 / 2", "2"],
          correctIndex: 1,
          explanation: "\u018Fsas triqonometrik eyniliy\u0259 g\xF6r\u0259 ist\u0259nil\u0259n \u03B1 buca\u011F\u0131 \xFC\xE7\xFCn sin\xB2\u03B1 + cos\xB2\u03B1 = 1."
        },
        {
          id: "q2",
          text: "cos(\u03C0 / 3) ne\xE7\u0259y\u0259 b\u0259rab\u0259rdir?",
          options: ["1 / 2", "\u221A2 / 2", "\u221A3 / 2", "0"],
          correctIndex: 0,
          explanation: "\u03C0/3 radian = 60\xB0, cos(60\xB0) = 1/2."
        },
        {
          id: "q3",
          text: "y = sin(x) funksiyas\u0131n\u0131n \u0259n ki\xE7ik m\xFCsb\u0259t d\xF6vr\xFC hans\u0131d\u0131r?",
          options: ["\u03C0 / 2", "\u03C0", "2\u03C0", "4\u03C0"],
          correctIndex: 2,
          explanation: "Sinus v\u0259 kosinus funksiyalar\u0131n\u0131n \u0259sas d\xF6vr\xFC 2\u03C0-dir."
        },
        {
          id: "q4",
          text: "tg(45\xB0) \xB7 ctg(45\xB0) hasilini hesablay\u0131n:",
          options: ["0", "1 / 2", "1", "2"],
          correctIndex: 2,
          explanation: "tg(\u03B1) \xB7 ctg(\u03B1) = 1 eyniliyin\u0259 \u0259sas\u0259n cavab 1-dir."
        },
        {
          id: "q5",
          text: "sin(2\u03B1) d\xFCsturu a\u015Fa\u011F\u0131dak\u0131lardan hans\u0131d\u0131r?",
          options: ["sin\u03B1 \xB7 cos\u03B1", "2 \xB7 sin\u03B1 \xB7 cos\u03B1", "cos\xB2\u03B1 - sin\xB2\u03B1", "1 - 2sin\xB2\u03B1"],
          correctIndex: 1,
          explanation: "\u0130kiqat buca\u011F\u0131n sinusu: sin(2\u03B1) = 2\xB7sin\u03B1\xB7cos\u03B1."
        }
      ]
    },
    {
      id: "quiz_bsq_10a",
      title: "I Yar\u0131mil BSQ \u2014 \u0130nformatika v\u0259 Alqoritml\u0259r",
      subject: "\u0130nformatika",
      classId: "10A_Az",
      durationMinutes: 20,
      assessmentType: "BSQ",
      kioskRequired: true,
      accessPin: "2026",
      syncToJournal: true,
      createdByTeacherId: "u_teacher_1",
      createdByName: "H\u0259s\u0259nov Tural",
      createdAt: "2026-12-09",
      questions: [
        {
          id: "qb1",
          text: "S\u0131ralanm\u0131\u015F massivd\u0259 ikili axtar\u0131\u015F (Binary Search) alqoritminin zaman m\xFCr\u0259kk\u0259bliyi n\u0259dir?",
          options: ["O(n)", "O(log n)", "O(n\xB2)", "O(1)"],
          correctIndex: 1,
          explanation: "H\u0259r add\u0131mda axtar\u0131\u015F sah\u0259si yar\u0131ya b\xF6l\xFCnd\xFCy\xFC \xFC\xE7\xFCn m\xFCr\u0259kk\u0259blik O(log n)-dir."
        },
        {
          id: "qb2",
          text: "LIFO (Last In, First Out) prinsipi il\u0259 i\u015Fl\u0259y\u0259n veril\u0259nl\u0259r strukturu hans\u0131d\u0131r?",
          options: ["N\xF6vb\u0259 (Queue)", "Stek (Stack)", "A\u011Fac (Tree)", "Qraf (Graph)"],
          correctIndex: 1,
          explanation: "Stek son daxil olan elementin ilk \xE7\u0131xmas\u0131 (LIFO) prinsipi il\u0259 i\u015Fl\u0259yir."
        },
        {
          id: "qb3",
          text: "BFS (Enin\u0259 axtar\u0131\u015F) alqoritmind\u0259 hans\u0131 veril\u0259nl\u0259r strukturundan istifad\u0259 edilir?",
          options: ["N\xF6vb\u0259 (Queue)", "Stek (Stack)", "Massiv", "Heap"],
          correctIndex: 0,
          explanation: "BFS qon\u015Fu d\xFCy\xFCnl\u0259ri s\u0259viyy\u0259 \xFCzr\u0259 n\xF6vb\u0259 (Queue) il\u0259 g\u0259zir."
        },
        {
          id: "qb4",
          text: "Rekursiv funksiyada sonsuz d\xF6vr\xFCn qar\u015F\u0131s\u0131n\u0131 almaq \xFC\xE7\xFCn n\u0259 m\xFCtl\u0259q olmal\u0131d\u0131r?",
          options: ["Global d\u0259yi\u015F\u0259n", "Baza hal\u0131 (Base case)", "For d\xF6vr\xFC", "Lambda ifad\u0259si"],
          correctIndex: 1,
          explanation: "Baza hal\u0131 (dayanma \u015F\u0259rti) olmazsa rekursiya Stack Overflow x\u0259tas\u0131na s\u0259b\u0259b olur."
        }
      ]
    },
    {
      id: "quiz_cs_10a",
      title: "Alqoritml\u0259r v\u0259 Zaman M\xFCr\u0259kk\u0259bliyi (Big-O)",
      subject: "\u0130nformatika",
      classId: "10A_Az",
      durationMinutes: 12,
      createdByTeacherId: "u_teacher_1",
      createdByName: "H\u0259s\u0259nov Tural",
      createdAt: "2026-12-08",
      questions: [
        {
          id: "qc1",
          text: "S\u0131ralanm\u0131\u015F massivd\u0259 ikili axtar\u0131\u015F (Binary Search) alqoritminin zaman m\xFCr\u0259kk\u0259bliyi n\u0259dir?",
          options: ["O(n)", "O(log n)", "O(n\xB2)", "O(1)"],
          correctIndex: 1,
          explanation: "H\u0259r add\u0131mda axtar\u0131\u015F sah\u0259si yar\u0131ya b\xF6l\xFCnd\xFCy\xFC \xFC\xE7\xFCn m\xFCr\u0259kk\u0259blik O(log n)-dir."
        },
        {
          id: "qc2",
          text: "LIFO (Last In, First Out) prinsipi il\u0259 i\u015Fl\u0259y\u0259n veril\u0259nl\u0259r strukturu hans\u0131d\u0131r?",
          options: ["N\xF6vb\u0259 (Queue)", "Stek (Stack)", "A\u011Fac (Tree)", "Qraf (Graph)"],
          correctIndex: 1,
          explanation: "Stek son daxil olan elementin ilk \xE7\u0131xmas\u0131 (LIFO) prinsipi il\u0259 i\u015Fl\u0259yir."
        },
        {
          id: "qc3",
          text: "Python-da siyah\u0131n\u0131n sonuna element \u0259lav\u0259 ed\u0259n metod hans\u0131d\u0131r?",
          options: [".push()", ".add()", ".append()", ".insert()"],
          correctIndex: 2,
          explanation: "Python list obyektind\u0259 sona element \u0259lav\u0259 etm\u0259k \xFC\xE7\xFCn .append() istifad\u0259 olunur."
        },
        {
          id: "qc4",
          text: "Enin\u0259 axtar\u0131\u015F (BFS) alqoritmi \u0259sas\u0259n hans\u0131 strukturdan istifad\u0259 edir?",
          options: ["Queue (N\xF6vb\u0259)", "Stack (Stek)", "Hash Table", "Heap"],
          correctIndex: 0,
          explanation: "BFS qon\u015Fular\u0131 s\u0259viyy\u0259-s\u0259viyy\u0259 g\u0259zm\u0259k \xFC\xE7\xFCn n\xF6vb\u0259 (Queue) strukturundan istifad\u0259 edir."
        }
      ]
    },
    {
      id: "quiz_phys_8b",
      title: "Elektrik c\u0259r\u0259yan\u0131 v\u0259 Om qanunu",
      subject: "Fizika",
      classId: "8B_Az",
      durationMinutes: 10,
      createdByTeacherId: "u_teacher_2",
      createdByName: "M\u0259mm\u0259dov El\xE7in",
      createdAt: "2026-12-08",
      questions: [
        {
          id: "qp1",
          text: "Elektrik c\u0259r\u0259yan\u0131 \u015Fidd\u0259tinin BS-d\u0259 vahidi n\u0259dir?",
          options: ["Volt (V)", "Om (\u03A9)", "Amper (A)", "Coul (C)"],
          correctIndex: 2,
          explanation: "C\u0259r\u0259yan \u015Fidd\u0259ti Amper (A) il\u0259 \xF6l\xE7\xFCl\xFCr."
        },
        {
          id: "qp2",
          text: "D\xF6vr\u0259 hiss\u0259si \xFC\xE7\xFCn Om qanunu hans\u0131d\u0131r?",
          options: ["I = U / R", "I = U \xB7 R", "R = I / U", "U = I / R"],
          correctIndex: 0,
          explanation: "C\u0259r\u0259yan \u015Fidd\u0259ti g\u0259rginlikl\u0259 d\xFCz, m\xFCqavim\u0259tl\u0259 t\u0259rs m\xFCt\u0259nasibdir: I = U / R."
        },
        {
          id: "qp3",
          text: "M\xFCqavim\u0259tl\u0259ri 4 \u03A9 v\u0259 6 \u03A9 olan iki naqil ard\u0131c\u0131l birl\u0259\u015Fdirilib. \xDCmumi m\xFCqavim\u0259t ne\xE7\u0259 Om-dur?",
          options: ["2.4 \u03A9", "10 \u03A9", "2 \u03A9", "24 \u03A9"],
          correctIndex: 1,
          explanation: "Ard\u0131c\u0131l birl\u0259\u015Fm\u0259d\u0259 \xFCmumi m\xFCqavim\u0259t toplan\u0131r: R = R\u2081 + R\u2082 = 4 + 6 = 10 \u03A9."
        }
      ]
    }
  ],
  quizAttempts: [
    {
      id: "att_q_1",
      quizId: "quiz_cs_10a",
      studentId: "u_student_2",
      studentName: "M\u0259mm\u0259dova Aylin",
      answers: { qc1: 1, qc2: 1, qc3: 2, qc4: 0 },
      score: 4,
      maxScore: 4,
      percentage: 100,
      grade5: 5,
      completedAt: "2026-12-08 18:12"
    }
  ],
  olympiads: [
    {
      id: "oly_1",
      studentId: "u_student_2",
      studentName: "M\u0259mm\u0259dova Aylin",
      classId: "10A_Az",
      className: "10A Az",
      competition: "Respublika F\u0259nn Olimpiadas\u0131 (Final)",
      subject: "Riyaziyyat",
      medal: "Q\u0131z\u0131l",
      points: 50,
      date: "2026-12-06",
      mentorTeacher: "Quliyeva Sevinc"
    },
    {
      id: "oly_2",
      studentId: "u_student_1",
      studentName: "\u018Fliyev Murad",
      classId: "10A_Az",
      className: "10A Az",
      competition: "Respublika \u0130nformatika Olimpiadas\u0131 (RFO)",
      subject: "\u0130nformatika",
      medal: "Q\u0131z\u0131l",
      points: 50,
      date: "2026-12-06",
      mentorTeacher: "H\u0259s\u0259nov Tural"
    },
    {
      id: "oly_3",
      studentId: "u_student_7",
      studentName: "Abdullayeva Z\u0259hra",
      classId: "9A_Az",
      className: "9A Az",
      competition: "Az\u0259rbaycan dili Respublika M\xFCsabiq\u0259si",
      subject: "Az\u0259rbaycan dili",
      medal: "Q\u0131z\u0131l",
      points: 50,
      date: "2026-11-29",
      mentorTeacher: "\u018Fliyeva N\u0259rgiz"
    },
    {
      id: "oly_4",
      studentId: "u_student_4",
      studentName: "H\u0259s\u0259nli \xD6m\u0259r",
      classId: "8B_Az",
      className: "8B Az",
      competition: "Kenquru Beyn\u0259lxalq Riyaziyyat M\xFCsabiq\u0259si",
      subject: "Riyaziyyat",
      medal: "G\xFCm\xFC\u015F",
      points: 35,
      date: "2026-11-22",
      mentorTeacher: "Quliyeva Sevinc"
    },
    {
      id: "oly_5",
      studentId: "u_student_3",
      studentName: "H\u0259s\u0259nli Leyla",
      classId: "10A_Az",
      className: "10A Az",
      competition: "Bak\u0131 \u015E\u0259h\u0259r Fizika Turniri",
      subject: "Fizika",
      medal: "B\xFCr\xFCnc",
      points: 20,
      date: "2026-11-18",
      mentorTeacher: "M\u0259mm\u0259dov El\xE7in"
    }
  ],
  stemProjects: [
    {
      id: "stem_1",
      title: "Arduino A\u011F\u0131ll\u0131 Lisey \u0130stixanas\u0131 (IoT Sensor)",
      category: "Robototexnika",
      classId: "10A_Az",
      className: "10A Az",
      teamMembers: "\u018Fliyev Murad, M\u0259mm\u0259dova Aylin",
      mentorName: "H\u0259s\u0259nov Tural",
      status: "M\xFCkafatl\u0131",
      score: 96,
      summary: "Torpaq r\xFCtub\u0259ti v\u0259 temperaturunu real vaxtda \xF6l\xE7\xFCb avtomatik suvarma ed\u0259n STEM prototipi.",
      createdAt: "2026-12-03"
    },
    {
      id: "stem_2",
      title: "Qraf Alqoritml\u0259ri \u0130nteraktiv Vizualizatoru",
      category: "Proqramla\u015Fd\u0131rma",
      classId: "10A_Az",
      className: "10A Az",
      teamMembers: "\u018Fliyev Murad, H\u0259s\u0259nli Leyla",
      mentorName: "H\u0259s\u0259nov Tural",
      status: "T\u0259qdimata haz\u0131r",
      score: 92,
      summary: "BFS, DFS v\u0259 Dijkstra alqoritml\u0259rini \u015Fagirdl\u0259r \xFC\xE7\xFCn add\u0131m-add\u0131m animasiya il\u0259 g\xF6st\u0259r\u0259n veb al\u0259t.",
      createdAt: "2026-12-05"
    },
    {
      id: "stem_3",
      title: "G\xFCn\u0259\u015F \u0130zl\u0259y\u0259n Mikro-Enerji Stansiyas\u0131",
      category: "Ya\u015F\u0131l Enerji",
      classId: "8B_Az",
      className: "8B Az",
      teamMembers: "H\u0259s\u0259nli \xD6m\u0259r",
      mentorName: "M\u0259mm\u0259dov El\xE7in",
      status: "M\xFCkafatl\u0131",
      score: 89,
      summary: "\u0130\u015F\u0131q sensorlar\u0131 il\u0259 g\xFCn\u0259\u015F buca\u011F\u0131n\u0131 izl\u0259y\u0259r\u0259k enerji s\u0259m\u0259r\u0259liliyini 28% art\u0131ran fizika modeli.",
      createdAt: "2026-12-01"
    },
    {
      id: "stem_4",
      title: "S\u0259s Dal\u011Falar\u0131 il\u0259 M\u0259saf\u0259 \xD6l\xE7\u0259n Ultrasonik Radar",
      category: "Fizika/M\xFCh\u0259ndislik",
      classId: "9A_Az",
      className: "9A Az",
      teamMembers: "Abdullayeva Z\u0259hra",
      mentorName: "M\u0259mm\u0259dov El\xE7in",
      status: "Haz\u0131rlan\u0131r",
      score: 84,
      summary: "Ultrasonik sensor v\u0259 servo m\xFCh\u0259rrikl\u0259 180 d\u0259r\u0259c\u0259 mane\u0259 x\u0259rit\u0259si \xE7\u0131xaran m\xFCh\u0259ndislik i\u015Fi.",
      createdAt: "2026-12-07"
    }
  ],
  approvalRequests: [
    {
      id: "appr_1",
      kind: "exam",
      title: "10A Az \u2014 Riyaziyyat D\u0130M S\u0131naq \u0130mtahan\u0131 \u21162",
      requesterName: "Quliyeva Sevinc",
      requesterRole: "teacher",
      classId: "10A_Az",
      date: "2026-12-19",
      details: "I v\u0259 IV qrup blok proqram\u0131 \xFCzr\u0259 25 suall\u0131q s\u0131naq imtahan\u0131 v\u0259 t\u0259hl\xFCk\u0259siz imtahan n\u0259zar\u0259ti \xFC\xE7\xFCn icaz\u0259.",
      status: "G\xF6zl\u0259m\u0259d\u0259",
      createdAt: "2026-12-09 11:20"
    },
    {
      id: "appr_2",
      kind: "announcement",
      title: "Q\u0131\u015F STEM v\u0259 Robototexnika S\u0259rgisi \u2014 R\u0259smi Elan",
      requesterName: "M\u0259mm\u0259dov El\xE7in",
      requesterRole: "teacher",
      classId: "8B_Az",
      date: "2026-12-22",
      details: "Akt zal\u0131nda \u015Fagirdl\u0259rin Arduino v\u0259 Fizika prototipl\u0259rinin valideynl\u0259r\u0259 a\xE7\u0131q t\u0259qdimat\u0131n\u0131n elan edilm\u0259si.",
      status: "G\xF6zl\u0259m\u0259d\u0259",
      createdAt: "2026-12-09 14:05"
    },
    {
      id: "appr_3",
      kind: "parent_request",
      title: "Respublika Olimpiada Haz\u0131rl\u0131q D\xFC\u015F\u0259rg\u0259si \u2014 3 G\xFCnl\xFCk \u0130caz\u0259",
      requesterName: "H\u0259s\u0259nov R\u0259\u015Fad",
      requesterRole: "parent",
      classId: "10A_Az",
      date: "2026-12-15",
      details: "H\u0259s\u0259nli Leyla \xFC\xE7\xFCn Bak\u0131 \u015E\u0259h\u0259r Fizika Turniri haz\u0131rl\u0131q m\u0259\u015Fql\u0259ri il\u0259 \u0259laq\u0259dar r\u0259smi icaz\u0259 sor\u011Fusu.",
      status: "G\xF6zl\u0259m\u0259d\u0259",
      createdAt: "2026-12-09 16:40"
    },
    {
      id: "appr_4",
      kind: "exam",
      title: "8B Az \u2014 Fizika KSQ \u21163 Praktiki Modul",
      requesterName: "M\u0259mm\u0259dov El\xE7in",
      requesterRole: "teacher",
      classId: "8B_Az",
      date: "2026-12-16",
      details: "Elektrik d\xF6vr\u0259l\u0259ri \xFCzr\u0259 laboratoriya \u0259sasl\u0131 KSQ qiym\u0259tl\u0259ndirm\u0259si.",
      status: "T\u0259sdiql\u0259ndi",
      reviewedBy: "K\u0259mal\u0259 \u015Eahmirova",
      reviewedAt: "2026-12-08 15:10",
      createdAt: "2026-12-08 10:15"
    }
  ],
  substitutions: [
    {
      id: "sub_1",
      absentTeacherId: "u_teacher_2",
      absentTeacherName: "M\u0259mm\u0259dov El\xE7in",
      substituteTeacherId: "u_teacher_1",
      substituteTeacherName: "Quliyeva Sevinc",
      classId: "10A_Az",
      subject: "Fizika (Riyazi modell\u0259\u015Fdirm\u0259 m\u0259\u015F\u011F\u0259l\u0259si)",
      date: "2026-12-10",
      period: 3,
      note: "M\xFC\u0259llim \u015F\u0259h\u0259r olimpiada j\xFCrisind\u0259 oldu\u011Fu \xFC\xE7\xFCn \u0259v\u0259zetm\u0259 t\u0259yin edildi.",
      createdAt: "2026-12-09 17:30"
    }
  ],
  roomBookings: [
    {
      id: "rb_1",
      roomName: "Komp\xFCter Laboratoriyas\u0131",
      date: "2026-12-11",
      period: 2,
      teacherId: "u_teacher_1",
      teacherName: "Quliyeva Sevinc",
      purpose: "10A Az \xB7 Onlayn Riyaziyyat KSQ s\u0131naq imtahan\u0131",
      status: "T\u0259sdiql\u0259ndi",
      createdAt: "2026-12-08 12:00"
    },
    {
      id: "rb_2",
      roomName: "Akt Zal\u0131",
      date: "2026-12-12",
      period: 5,
      teacherId: "u_teacher_2",
      teacherName: "M\u0259mm\u0259dov El\xE7in",
      purpose: "8B Az v\u0259 10A Az \xB7 STEM layih\u0259l\u0259rinin \xFCmumi m\u0259\u015Fqi",
      status: "G\xF6zl\u0259m\u0259d\u0259",
      createdAt: "2026-12-09 13:15"
    },
    {
      id: "rb_3",
      roomName: "\u0130dman Zal\u0131",
      date: "2026-12-11",
      period: 4,
      teacherId: "u_teacher_2",
      teacherName: "M\u0259mm\u0259dov El\xE7in",
      purpose: "Sinifl\u0259raras\u0131 \u015Fahmat v\u0259 fiziki haz\u0131rl\u0131q turniri",
      status: "G\xF6zl\u0259m\u0259d\u0259",
      createdAt: "2026-12-09 15:45"
    }
  ],
  disciplineRecords: [
    {
      id: "disc_1",
      studentId: "u_student_2",
      studentName: "M\u0259mm\u0259dova Aylin",
      classId: "10A_Az",
      type: "Olimpiada",
      title: "Respublika F\u0259nn Olimpiadas\u0131 \u2014 Q\u0131z\u0131l Medal",
      description: "Riyaziyyat f\u0259nni \xFCzr\u0259 final m\u0259rh\u0259l\u0259sind\u0259 \u0259n y\xFCks\u0259k n\u0259tic\u0259 g\xF6st\u0259r\u0259r\u0259k liseyimizi t\u0259msil edib.",
      date: "2026-12-06",
      issuedBy: "K\u0259mal\u0259 \u015Eahmirova",
      publishedToHonors: true
    },
    {
      id: "disc_2",
      studentId: "u_student_1",
      studentName: "\u018Fliyev Murad",
      classId: "10A_Az",
      type: "T\u0259rif",
      title: "T\u0259\u015F\u0259kk\xFCrnam\u0259 \u2014 STEM Mentorlu\u011Fu",
      description: "A\u015Fa\u011F\u0131 sinif \u015Fagirdl\u0259rin\u0259 Python v\u0259 Arduino d\u0259rn\u0259yind\u0259 f\u0259al k\xF6m\u0259k etdiyin\u0259 g\xF6r\u0259 direktor t\u0259\u015F\u0259kk\xFCrnam\u0259si.",
      date: "2026-12-07",
      issuedBy: "K\u0259mal\u0259 \u015Eahmirova",
      publishedToHonors: false
    },
    {
      id: "disc_3",
      studentId: "u_student_5",
      studentName: "N\u0259sirov F\u0259rid",
      classId: "10A_Az",
      type: "\u0130ntizam",
      title: "D\u0259rs\u0259 gecikm\u0259 v\u0259 \xFCzrs\xFCz qay\u0131b x\u0259b\u0259rdarl\u0131\u011F\u0131",
      description: "H\u0259ft\u0259 \u0259rzind\u0259 1-ci d\u0259rs saat\u0131na ard\u0131c\u0131l gecikm\u0259 il\u0259 ba\u011Fl\u0131 \u015Fagird v\u0259 valideynl\u0259 f\u0259rdi s\xF6hb\u0259t.",
      date: "2026-12-08",
      issuedBy: "K\u0259mal\u0259 \u015Eahmirova",
      publishedToHonors: false
    }
  ],
  directorAppointments: [
    {
      id: "appt_1",
      parentId: "u_parent_1",
      parentName: "H\u0259s\u0259nov R\u0259\u015Fad",
      studentId: "u_student_3",
      studentName: "H\u0259s\u0259nli Leyla",
      preferredDate: "2026-12-12",
      preferredTime: "15:00",
      topic: "Olimpiada haz\u0131rl\u0131\u011F\u0131 v\u0259 f\u0259rdi t\u0259dris plan\u0131",
      notes: "\xD6vlad\u0131m\u0131n II yar\u0131mil \xFCzr\u0259 \u0259lav\u0259 fizika m\u0259\u015F\u011F\u0259l\u0259l\u0259rin\u0259 qo\u015Fulmas\u0131 bar\u0259d\u0259 g\xF6r\xFC\u015Fm\u0259k ist\u0259rdim.",
      status: "G\xF6zl\u0259m\u0259d\u0259",
      createdAt: "2026-12-09 10:30"
    }
  ],
  auditLogs: [
    {
      id: "aud_1",
      timestamp: "2026-12-09 16:45",
      actorName: "Quliyeva Sevinc",
      actorRole: "teacher",
      actionType: "Qiym\u0259t yenil\u0259nm\u0259si",
      targetSummary: "\u018Fliyev Murad \xB7 Riyaziyyat",
      details: "BSQ bal\u0131 90 olaraq elektron jurnalda t\u0259sdiql\u0259ndi."
    },
    {
      id: "aud_2",
      timestamp: "2026-12-09 14:10",
      actorName: "K\u0259mal\u0259 \u015Eahmirova",
      actorRole: "admin",
      actionType: "\u018Fv\u0259zetm\u0259 t\u0259yinat\u0131",
      targetSummary: "10A Az \xB7 Fizika (3-c\xFC d\u0259rs)",
      details: "M\u0259mm\u0259dov El\xE7in \u0259v\u0259zin\u0259 Quliyeva Sevinc t\u0259yin edildi (2026-12-10)."
    },
    {
      id: "aud_3",
      timestamp: "2026-12-08 11:00",
      actorName: "K\u0259mal\u0259 \u015Eahmirova",
      actorRole: "admin",
      actionType: "T\u0259sdiq \u0259m\u0259liyyat\u0131",
      targetSummary: "8B Az \u2014 Fizika KSQ \u21163",
      details: "M\xFC\u0259llim t\u0259r\u0259find\u0259n t\u0259qdim edilmi\u015F qiym\u0259tl\u0259ndirm\u0259 modulu t\u0259sdiql\u0259ndi."
    }
  ],
  proctoringRecordings: [],
  feedbacks: []
};

// src/db/seedCredentials.ts
var DEFAULT_ADMIN_EMAIL = "direktor@147thfl.edu.az";
var DEFAULT_ADMIN_PASSWORD = "director147thfl!";
var DEFAULT_TEACHER_PASSWORD = "Teacher123!";
var DEFAULT_STUDENT_PASSWORD = "Student123!";
var DEFAULT_PARENT_PASSWORD = "Parent123!";
function resolveServerSeedEmail(role) {
  if (role === "admin") {
    return process.env["SEED_ADMIN_EMAIL"]?.trim().toLowerCase() || DEFAULT_ADMIN_EMAIL;
  }
  const defaultMap = {
    admin: DEFAULT_ADMIN_EMAIL,
    teacher: "teacher@147thfl.edu.az",
    student: "student@147thfl.edu.az",
    parent: "parent@147thfl.edu.az"
  };
  return defaultMap[role];
}
function resolveServerSeedPassword(role) {
  if (role === "admin") {
    const configured2 = process.env["SEED_ADMIN_PASSWORD"]?.trim();
    if (configured2 && configured2 !== "info147admin!passwd" && configured2 !== "Demo1234!" && configured2.length >= 8) {
      return configured2;
    }
    return DEFAULT_ADMIN_PASSWORD;
  }
  const envMap = {
    admin: DEFAULT_ADMIN_PASSWORD,
    teacher: process.env["SEED_TEACHER_PASSWORD"]?.trim(),
    student: process.env["SEED_STUDENT_PASSWORD"]?.trim(),
    parent: process.env["SEED_PARENT_PASSWORD"]?.trim()
  };
  const fallbackMap = {
    admin: DEFAULT_ADMIN_PASSWORD,
    teacher: DEFAULT_TEACHER_PASSWORD,
    student: DEFAULT_STUDENT_PASSWORD,
    parent: DEFAULT_PARENT_PASSWORD
  };
  const configured = envMap[role]?.trim();
  if (configured && configured.length >= 8) {
    return configured;
  }
  return fallbackMap[role];
}
function resolveServerQuizPin(quizId) {
  const envKey = `SEED_QUIZ_PIN_${quizId.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
  const configured = process.env[envKey]?.trim();
  if (configured) return configured;
  return null;
}

// src/db/schoolStore.ts
function scryptAsync(password, salt, keylen) {
  return new Promise((resolve, reject) => {
    crypto2.scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}
async function hashPassword(password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const hash = (await scryptAsync(password, salt, 64)).toString("hex");
  return `${salt}:${hash}`;
}
async function verifyPassword(password, stored) {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const computed = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (computed.length !== expected.length) return false;
  return crypto2.timingSafeEqual(computed, expected);
}
var DEFAULT_DIRECTOR_NAME = "K\u0259mal\u0259 \u015Eahmirova";
var STORE_FILE_PATH = path.resolve(process.cwd(), ".data", "portal-store.json");
var UPLOADS_DIR = path.resolve(process.cwd(), ".data", "uploads");
var PERSIST_DEBOUNCE_MS = 4e3;
var COLLECTION_SYNC_INTERVAL_MS = 3e4;
var storeLoadedFromPocketBase = false;
var persistInFlight = null;
var persistDirty = false;
var persistDebounceTimer = null;
var collectionSyncDirty = false;
var collectionSyncInFlight = null;
var collectionSyncTimer = null;
function getUploadFilePath(id) {
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) return null;
  return path.join(UPLOADS_DIR, `${id}.bin`);
}
var store = null;
var publicSnapshotCache = null;
function invalidatePublicSnapshotCache() {
  publicSnapshotCache = null;
}
function getOrBuildPublicSnapshot() {
  if (publicSnapshotCache) {
    return publicSnapshotCache;
  }
  const s = getStore().state;
  const data = {
    classes: s.classes.slice(),
    rooms: s.rooms.slice().sort((a, b) => a.name.localeCompare(b.name)),
    bellSchedule: s.bellSchedule.slice().sort((a, b) => a.period - b.period),
    timetables: s.timetables.slice(),
    news: s.news.slice().sort((a, b) => b.date.localeCompare(a.date)),
    honors: s.honors.slice(),
    olympiads: s.olympiads.slice().sort((a, b) => b.date.localeCompare(a.date)),
    stemProjects: s.stemProjects.slice().sort((a, b) => b.score - a.score)
  };
  publicSnapshotCache = {
    data,
    json: JSON.stringify(data)
  };
  return publicSnapshotCache;
}
function clone(value) {
  return structuredClone(value);
}
function buildSampleUploadedFile() {
  const sampleCode = [
    "# 147 THFL \u2014 \u0130nformatika ev tap\u015F\u0131r\u0131\u011F\u0131 (Fibona\xE7\xE7i Memoization)",
    "def fib(n: int, memo=None) -> int:",
    "    if memo is None:",
    "        memo = {}",
    "    if n <= 1:",
    "        return n",
    "    if n not in memo:",
    "        memo[n] = fib(n - 1, memo) + fib(n - 2, memo)",
    "    return memo[n]",
    "",
    'print("fib(10) =", fib(10))'
  ].join("\n");
  const buf = Buffer.from(sampleCode, "utf-8");
  return {
    id: "file_seed_hw_1",
    fileName: "fibonacci_memoization_aylin.txt",
    mimeType: "text/plain",
    sizeBytes: buf.length,
    dataBase64: buf.toString("base64"),
    isPublic: false,
    scope: "homework_submission",
    uploadedByUserId: "u_student_2",
    createdAt: "2026-12-09 19:20"
  };
}
function syncParentChildLinks(users) {
  const parentByChild = /* @__PURE__ */ new Map();
  const childrenByParent = /* @__PURE__ */ new Map();
  for (const u of users) {
    if (u.role === "parent" && Array.isArray(u.childIds)) {
      const set = childrenByParent.get(u.id) || /* @__PURE__ */ new Set();
      for (const cid of u.childIds) {
        if (cid) {
          set.add(cid);
          if (!parentByChild.has(cid)) {
            parentByChild.set(cid, u.id);
          }
        }
      }
      childrenByParent.set(u.id, set);
    }
    if (u.role === "student" && u.parentId) {
      parentByChild.set(u.id, u.parentId);
      const set = childrenByParent.get(u.parentId) || /* @__PURE__ */ new Set();
      set.add(u.id);
      childrenByParent.set(u.parentId, set);
    }
  }
  return users.map((u) => {
    if (u.role === "parent") {
      const merged = childrenByParent.get(u.id);
      return {
        ...u,
        childIds: merged ? Array.from(merged) : u.childIds || []
      };
    }
    if (u.role === "student") {
      const pid = u.parentId || parentByChild.get(u.id);
      return {
        ...u,
        parentId: pid || void 0
      };
    }
    return u;
  });
}
function buildSeedStateSkeleton() {
  const seed = clone(INITIAL_SCHOOL_STATE);
  const users = syncParentChildLinks(
    seed.users.map((u) => ({
      ...u,
      email: u.email.trim().toLowerCase(),
      password: ""
    }))
  );
  const adminEmail = resolveServerSeedEmail("admin");
  const existingDirectorIdx = users.findIndex((u) => u.id === "u_admin_1" || u.role === "admin");
  const directorUser = {
    id: "u_admin_1",
    fullName: DEFAULT_DIRECTOR_NAME,
    email: adminEmail,
    password: "",
    role: "admin",
    phone: "+994 12 490 14 70",
    archived: false
  };
  if (existingDirectorIdx >= 0) {
    users[existingDirectorIdx] = directorUser;
  } else {
    users.unshift(directorUser);
  }
  const rooms = seed.rooms && seed.rooms.length > 0 ? clone(seed.rooms) : clone(DEFAULT_SCHOOL_ROOMS);
  const quizzes = seed.quizzes.map((q) => ({
    ...q,
    assessmentType: q.assessmentType ?? "Practice",
    kioskRequired: Boolean(q.kioskRequired),
    accessPin: resolveServerQuizPin(q.id) ?? q.accessPin ?? void 0,
    hasAccessPin: Boolean(resolveServerQuizPin(q.id) ?? q.accessPin),
    syncToJournal: Boolean(q.syncToJournal)
  }));
  const homeworks = seed.homeworks.map((h) => ({
    ...h,
    requiresFileSubmission: h.requiresFileSubmission || ["hw_1", "hw_2", "hw_4"].includes(h.id)
  }));
  return {
    ...seed,
    users,
    rooms,
    quizzes,
    homeworks
  };
}
async function createSeedStore() {
  const state = buildSeedStateSkeleton();
  const passwordHashes = {};
  const hashEntries = await Promise.all(
    state.users.map(async (u) => {
      const rawPwd = resolveServerSeedPassword(u.role);
      return [u.id, await hashPassword(rawPwd)];
    })
  );
  for (const [uid, hashed] of hashEntries) {
    passwordHashes[uid] = hashed;
  }
  const defaultPassword = resolveServerSeedPassword("admin");
  passwordHashes["u_admin_1"] = await hashPassword(defaultPassword);
  const sampleFile = buildSampleUploadedFile();
  return {
    state,
    passwordHashes,
    authUsers: {},
    uploadedFiles: {
      [sampleFile.id]: sampleFile
    },
    activeAssessments: {}
  };
}
async function syncSeedAdminFromEnv(data) {
  const rawEnvEmail = process.env["SEED_ADMIN_EMAIL"]?.trim().toLowerCase();
  const rawEnvPassword = process.env["SEED_ADMIN_PASSWORD"]?.trim();
  const hasSeedEnv = Boolean(rawEnvEmail || rawEnvPassword);
  if (!hasSeedEnv) {
    return false;
  }
  let changed = false;
  const targetEmail = resolveServerSeedEmail("admin");
  const targetPassword = resolveServerSeedPassword("admin");
  let adminUser = data.state.users.find(
    (u) => u.email.trim().toLowerCase() === targetEmail
  );
  if (!adminUser) {
    adminUser = data.state.users.find((u) => u.id === "u_admin_1" || u.role === "admin");
  }
  if (adminUser) {
    if (adminUser.email.trim().toLowerCase() !== targetEmail) {
      adminUser.email = targetEmail;
      changed = true;
    }
    if (adminUser.role !== "admin") {
      adminUser.role = "admin";
      changed = true;
    }
    if (adminUser.archived) {
      adminUser.archived = false;
      changed = true;
    }
    if (adminUser.password !== "") {
      adminUser.password = "";
      changed = true;
    }
  } else {
    adminUser = {
      id: "u_admin_1",
      fullName: DEFAULT_DIRECTOR_NAME,
      email: targetEmail,
      password: "",
      role: "admin",
      phone: "+994 12 490 14 70",
      archived: false
    };
    data.state.users.unshift(adminUser);
    changed = true;
  }
  const existingHash = data.passwordHashes[adminUser.id] || "";
  if (!existingHash || !await verifyPassword(targetPassword, existingHash)) {
    data.passwordHashes[adminUser.id] = await hashPassword(targetPassword);
    changed = true;
  }
  return changed;
}
function persistStoreToDisk() {
  if (!store) return;
  try {
    const dir = path.dirname(STORE_FILE_PATH);
    if (!fs2.existsSync(dir)) {
      fs2.mkdirSync(dir, { recursive: true });
    }
    fs2.writeFileSync(STORE_FILE_PATH, JSON.stringify(store), "utf8");
  } catch {
  }
}
async function syncDedicatedPocketBaseCollections(snapshot) {
  if (!isPocketBaseReady()) return;
  const s = snapshot.state;
  await Promise.all([
    pbSyncCollectionRecords("portal_users", s.users, (u) => ({
      email: u.email || "",
      role: u.role || "",
      full_name: u.fullName || ""
    })),
    pbSyncCollectionRecords("grades", s.grades, (g) => ({
      student_id: g.studentId || "",
      class_id: g.classId || "",
      subject: g.subject || ""
    })),
    pbSyncCollectionRecords("attendance", s.attendance, (a) => ({
      student_id: a.studentId || "",
      class_id: a.classId || "",
      date: a.date || "",
      status: a.status || ""
    })),
    pbSyncCollectionRecords("schedule", s.timetables, (t) => ({
      class_id: t.classId || "",
      day: t.day || ""
    })),
    pbSyncCollectionRecords("chat", s.chatMessages, (m) => ({
      sender_id: m.senderId || "",
      recipient_id: m.recipientId || "",
      created_at_str: m.createdAt || ""
    })),
    pbSyncCollectionRecords("news", s.news, (n) => ({
      title: n.title || "",
      date: n.date || ""
    })),
    pbSyncCollectionRecords("exams", s.exams, (e) => ({
      class_id: e.classId || "",
      subject: e.subject || "",
      date: e.date || ""
    })),
    pbSyncCollectionRecords("proctoring_records", s.proctoringRecordings || [], (r) => ({
      quiz_id: r.quizId || "",
      student_id: r.studentId || "",
      class_id: r.classId || "",
      b2_key: r.b2Key || "",
      video_expired: Boolean(r.videoExpired)
    }))
  ]);
}
function scheduleDedicatedCollectionSync() {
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
    collectionSyncInFlight = syncDedicatedPocketBaseCollections(current).catch((err) => {
      console.error(
        "[STORE] PocketBase kolleksiya sinxronizasiya x\u0259tas\u0131:",
        err instanceof Error ? err.message : err
      );
    }).finally(() => {
      collectionSyncInFlight = null;
      if (collectionSyncDirty) {
        scheduleDedicatedCollectionSync();
      }
    });
  }, COLLECTION_SYNC_INTERVAL_MS);
  collectionSyncTimer.unref();
}
async function writeStoreToPocketBase(data, options = {}) {
  if (!isPocketBaseReady()) return;
  await pbSaveMainState({
    ...data,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (options.syncCollectionsNow) {
    await syncDedicatedPocketBaseCollections(data);
  } else {
    scheduleDedicatedCollectionSync();
  }
}
function flushPocketBasePersist() {
  if (!isPocketBaseReady() || !store) return;
  if (persistInFlight) {
    persistDirty = true;
    return;
  }
  const current = store;
  persistInFlight = writeStoreToPocketBase(current, { syncCollectionsNow: false }).then(() => void 0).catch((err) => {
    console.error("[STORE] PocketBase yazma x\u0259tas\u0131:", err instanceof Error ? err.message : err);
  }).finally(() => {
    persistInFlight = null;
    if (persistDirty) {
      persistDirty = false;
      persistStore();
    }
  });
}
function persistStore() {
  if (!store) return;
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
  persistStoreToDisk();
}
function canUserAccessFile(user, file) {
  const s = getStore().state;
  const isProctoringFile = (s.proctoringRecordings || []).some((r) => r.fileId === file.id);
  if (isProctoringFile && user.role !== "admin" && user.role !== "teacher") {
    return {
      allowed: false,
      reason: "Proktorinq qeydl\u0259rin\u0259 yaln\u0131z direktor v\u0259 m\xFC\u0259lliml\u0259r baxa bil\u0259r."
    };
  }
  if (user.role === "student") {
    if (file.uploadedByUserId === user.id || file.isPublic) {
      return { allowed: true };
    }
    const isAccessibleFile = s.homeworks.some((h) => h.classId === user.classId && h.attachmentFileId === file.id) || s.quizzes.some((q) => q.classId === user.classId && q.attachmentFileId === file.id) || s.library.some((l) => l.attachmentFileId === file.id);
    if (!isAccessibleFile) {
      return { allowed: false, reason: "Bu fayl\u0131 y\xFCkl\u0259m\u0259k icaz\u0259niz yoxdur." };
    }
    return { allowed: true };
  }
  if (user.role === "parent") {
    if (file.isPublic) return { allowed: true };
    const childSet = new Set(user.childIds || []);
    const childrenClasses = /* @__PURE__ */ new Set();
    for (const u of s.users) {
      if (childSet.has(u.id) && u.classId) {
        childrenClasses.add(u.classId);
      }
    }
    const allowed = s.library.some((l) => l.attachmentFileId === file.id) || s.homeworks.some((h) => childrenClasses.has(h.classId) && h.attachmentFileId === file.id) || s.quizzes.some((q) => childrenClasses.has(q.classId) && q.attachmentFileId === file.id) || s.homeworkSubmissions.some((sub) => childSet.has(sub.studentId) && sub.fileId === file.id);
    if (!allowed) {
      return { allowed: false, reason: "Bu fayl\u0131 y\xFCkl\u0259m\u0259k icaz\u0259niz yoxdur." };
    }
    return { allowed: true };
  }
  return { allowed: true };
}
async function hydrateLoadedStore(parsed) {
  if (!parsed || !parsed.state || !Array.isArray(parsed.state.classes) || !Array.isArray(parsed.state.users)) {
    return null;
  }
  const fallbackState = buildSeedStateSkeleton();
  const sampleFile = buildSampleUploadedFile();
  const hydratedUsers = syncParentChildLinks(
    parsed.state.users.map((u) => ({ ...u, password: "" }))
  );
  const seedNewsMap = new Map(fallbackState.news.map((n) => [n.id, n]));
  let newsTranslated = false;
  const hydratedNews = (Array.isArray(parsed.state.news) && parsed.state.news.length > 0 ? parsed.state.news : fallbackState.news).map((n) => {
    const seedMatch = seedNewsMap.get(n.id);
    if (!seedMatch) return n;
    if (!n.titleRu && seedMatch.titleRu || !n.titleEn && seedMatch.titleEn || !n.summaryRu && seedMatch.summaryRu || !n.summaryEn && seedMatch.summaryEn || !n.contentRu && seedMatch.contentRu || !n.contentEn && seedMatch.contentEn) {
      newsTranslated = true;
      return {
        ...n,
        titleRu: n.titleRu || seedMatch.titleRu,
        titleEn: n.titleEn || seedMatch.titleEn,
        summaryRu: n.summaryRu || seedMatch.summaryRu,
        summaryEn: n.summaryEn || seedMatch.summaryEn,
        contentRu: n.contentRu || seedMatch.contentRu,
        contentEn: n.contentEn || seedMatch.contentEn
      };
    }
    return n;
  });
  const mergedPasswordHashes = { ...parsed.passwordHashes || {} };
  let hashesAdded = false;
  for (const seedUser of fallbackState.users) {
    if (!mergedPasswordHashes[seedUser.id]) {
      mergedPasswordHashes[seedUser.id] = await hashPassword(resolveServerSeedPassword(seedUser.role));
      hashesAdded = true;
    }
  }
  const loaded = {
    state: {
      ...fallbackState,
      ...parsed.state,
      users: hydratedUsers,
      news: hydratedNews,
      rooms: Array.isArray(parsed.state.rooms) && parsed.state.rooms.length > 0 ? parsed.state.rooms : fallbackState.rooms,
      proctoringRecordings: Array.isArray(parsed.state.proctoringRecordings) ? parsed.state.proctoringRecordings : [],
      feedbacks: Array.isArray(parsed.state.feedbacks) ? parsed.state.feedbacks : []
    },
    passwordHashes: mergedPasswordHashes,
    authUsers: parsed.authUsers || {},
    uploadedFiles: {
      [sampleFile.id]: sampleFile,
      ...parsed.uploadedFiles || {}
    },
    activeAssessments: parsed.activeAssessments || {}
  };
  const adminChanged = await syncSeedAdminFromEnv(loaded);
  return { loaded, needsPersist: adminChanged || newsTranslated || hashesAdded };
}
function loadStoreFromDiskSyncFallback() {
  try {
    if (fs2.existsSync(STORE_FILE_PATH)) {
      const raw = fs2.readFileSync(STORE_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && parsed.state && Array.isArray(parsed.state.classes) && Array.isArray(parsed.state.users)) {
        const fallbackState = buildSeedStateSkeleton();
        const sampleFile2 = buildSampleUploadedFile();
        return {
          state: {
            ...fallbackState,
            ...parsed.state,
            users: syncParentChildLinks(parsed.state.users.map((u) => ({ ...u, password: "" }))),
            rooms: Array.isArray(parsed.state.rooms) && parsed.state.rooms.length > 0 ? parsed.state.rooms : fallbackState.rooms,
            proctoringRecordings: Array.isArray(parsed.state.proctoringRecordings) ? parsed.state.proctoringRecordings : [],
            feedbacks: Array.isArray(parsed.state.feedbacks) ? parsed.state.feedbacks : []
          },
          passwordHashes: { ...parsed.passwordHashes || {} },
          authUsers: parsed.authUsers || {},
          uploadedFiles: {
            [sampleFile2.id]: sampleFile2,
            ...parsed.uploadedFiles || {}
          },
          activeAssessments: parsed.activeAssessments || {}
        };
      }
    }
  } catch {
  }
  const sampleFile = buildSampleUploadedFile();
  return {
    state: buildSeedStateSkeleton(),
    passwordHashes: {},
    authUsers: {},
    uploadedFiles: { [sampleFile.id]: sampleFile },
    activeAssessments: {}
  };
}
async function loadStoreFromDiskOrSeed() {
  try {
    if (fs2.existsSync(STORE_FILE_PATH)) {
      const raw = fs2.readFileSync(STORE_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      const hydrated = await hydrateLoadedStore(parsed);
      if (hydrated) {
        if (hydrated.needsPersist) {
          store = hydrated.loaded;
          persistStoreToDisk();
        }
        invalidatePublicSnapshotCache();
        return hydrated.loaded;
      }
    }
  } catch {
  }
  const seeded = await createSeedStore();
  await syncSeedAdminFromEnv(seeded);
  store = seeded;
  invalidatePublicSnapshotCache();
  persistStoreToDisk();
  return seeded;
}
function getStore() {
  if (!store) {
    store = loadStoreFromDiskSyncFallback();
  }
  return store;
}
async function ensureSeeded() {
  const pbOk = await initPocketBase();
  if (pbOk && isPocketBaseReady()) {
    if (storeLoadedFromPocketBase && store) {
      if (await syncSeedAdminFromEnv(store)) {
        invalidatePublicSnapshotCache();
        await writeStoreToPocketBase(store);
      }
      return;
    }
    try {
      const rawData = await pbLoadMainState();
      if (rawData) {
        const hydrated = await hydrateLoadedStore(rawData);
        if (hydrated) {
          store = hydrated.loaded;
          storeLoadedFromPocketBase = true;
          invalidatePublicSnapshotCache();
          if (hydrated.needsPersist) {
            await writeStoreToPocketBase(store);
          } else {
            await syncDedicatedPocketBaseCollections(store);
          }
          console.log("[STORE] Portal m\u0259lumatlar\u0131 PocketBase bazas\u0131ndan y\xFCkl\u0259ndi.");
          return;
        }
      }
      let initialData;
      try {
        if (fs2.existsSync(STORE_FILE_PATH)) {
          const raw = fs2.readFileSync(STORE_FILE_PATH, "utf8");
          const hydrated = await hydrateLoadedStore(JSON.parse(raw));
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
      await writeStoreToPocketBase(store);
      storeLoadedFromPocketBase = true;
      console.log("[STORE] Portal m\u0259lumatlar\u0131 PocketBase bazas\u0131na ilkin olaraq yaz\u0131ld\u0131.");
      return;
    } catch (err) {
      console.warn(
        "[STORE] PocketBase-d\u0259n y\xFCkl\u0259m\u0259 al\u0131nmad\u0131, yerli JSON fallback aktiv edilir:",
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
async function resetDatabaseToSeed() {
  store = await createSeedStore();
  await syncSeedAdminFromEnv(store);
  invalidatePublicSnapshotCache();
  try {
    if (fs2.existsSync(UPLOADS_DIR)) {
      for (const entry of fs2.readdirSync(UPLOADS_DIR)) {
        if (entry.endsWith(".bin")) {
          fs2.unlinkSync(path.join(UPLOADS_DIR, entry));
        }
      }
    }
  } catch {
  }
  if (isPocketBaseReady()) {
    if (persistDebounceTimer) {
      clearTimeout(persistDebounceTimer);
      persistDebounceTimer = null;
    }
    await writeStoreToPocketBase(store);
    storeLoadedFromPocketBase = true;
  } else {
    persistStore();
  }
  return loadFullSchoolState();
}
async function loadPublicSchoolSnapshotJson() {
  return getOrBuildPublicSnapshot().json;
}
async function loadFullSchoolState() {
  const s = getStore().state;
  const pub = getOrBuildPublicSnapshot().data;
  return {
    users: s.users.map((u) => ({ ...u, password: "" })),
    classes: pub.classes,
    rooms: pub.rooms,
    bellSchedule: pub.bellSchedule,
    timetables: pub.timetables,
    grades: s.grades.slice(),
    attendance: s.attendance.slice(),
    homeworks: s.homeworks.slice(),
    homeworkSubmissions: s.homeworkSubmissions.slice().sort(
      (a, b) => b.submittedAt.localeCompare(a.submittedAt)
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
      hasAccessPin: Boolean(q.accessPin || q.hasAccessPin)
    })),
    quizAttempts: s.quizAttempts.slice(),
    olympiads: pub.olympiads,
    stemProjects: pub.stemProjects,
    approvalRequests: s.approvalRequests.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    substitutions: s.substitutions.slice().sort((a, b) => b.date.localeCompare(a.date)),
    roomBookings: s.roomBookings.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    disciplineRecords: s.disciplineRecords.slice().sort((a, b) => b.date.localeCompare(a.date)),
    directorAppointments: s.directorAppointments.slice().sort(
      (a, b) => b.createdAt.localeCompare(a.createdAt)
    ),
    auditLogs: s.auditLogs.slice().sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    proctoringRecordings: (s.proctoringRecordings || []).slice(),
    feedbacks: (s.feedbacks || []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  };
}
function sanitizeQuizForStudent(quiz, includeAnswers) {
  return {
    ...quiz,
    accessPin: void 0,
    hasAccessPin: Boolean(quiz.accessPin || quiz.hasAccessPin),
    questions: quiz.questions.map(
      (q) => includeAnswers ? {
        ...q,
        type: q.type === "open" ? "open" : "mcq",
        points: q.points ?? 1
      } : {
        id: q.id,
        type: q.type === "open" ? "open" : "mcq",
        text: q.text,
        options: q.type === "open" ? [] : q.options,
        correctIndex: -1,
        points: q.points ?? 1
      }
    )
  };
}
function sanitizeDirectoryUser(u, selfId, viewerRole) {
  if (viewerRole === "admin" || u.id === selfId) {
    return { ...u, password: "" };
  }
  return {
    ...u,
    email: "",
    password: "",
    phone: void 0
  };
}
function isNotificationVisibleToUser(n, user) {
  if (n.targetUserId) {
    return n.targetUserId === user.id;
  }
  return n.targetRole === "all" || n.targetRole === user.role;
}
async function loadScopedSchoolStateForUser(user) {
  if (user.role === "admin") {
    return loadFullSchoolState();
  }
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
    stemProjects: pub.stemProjects
  };
  if (user.role === "teacher") {
    const classSet = new Set(user.teachingClassIds || []);
    if (user.homeroomClassId) classSet.add(user.homeroomClassId);
    const hasScopedClasses = classSet.size > 0;
    const isVisibleClass = (classId) => !hasScopedClasses || Boolean(classId && classSet.has(classId));
    const visibleQuizzes = s.quizzes.filter((q) => q.createdByTeacherId === user.id || isVisibleClass(q.classId)).map((q) => ({ ...q, hasAccessPin: Boolean(q.accessPin || q.hasAccessPin) }));
    const visibleQuizIds = new Set(visibleQuizzes.map((q) => q.id));
    return {
      ...basePublic,
      users: s.users.filter((u) => !u.archived || u.id === user.id).map((u) => sanitizeDirectoryUser(u, user.id, "teacher")),
      grades: s.grades.filter((g) => isVisibleClass(g.classId)),
      attendance: s.attendance.filter((a) => isVisibleClass(a.classId)),
      homeworks: s.homeworks.filter((h) => isVisibleClass(h.classId)),
      homeworkSubmissions: s.homeworkSubmissions.filter((sub) => isVisibleClass(sub.classId)).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
      exams: s.exams.filter((e) => isVisibleClass(e.classId)),
      notifications: s.notifications.filter((n) => isNotificationVisibleToUser(n, user)),
      messages: s.messages.filter(
        (m) => m.recipientTeacherId === user.id || (user.homeroomClassId ? m.classId === user.homeroomClassId : false)
      ),
      chatMessages: s.chatMessages.filter((c) => c.senderId === user.id || c.recipientId === user.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      quizzes: visibleQuizzes,
      quizAttempts: s.quizAttempts.filter((a) => visibleQuizIds.has(a.quizId)),
      approvalRequests: s.approvalRequests.filter((r) => r.requesterName === user.fullName || r.classId && isVisibleClass(r.classId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      substitutions: s.substitutions.filter(
        (sub) => sub.absentTeacherId === user.id || sub.substituteTeacherId === user.id || isVisibleClass(sub.classId)
      ).sort((a, b) => b.date.localeCompare(a.date)),
      roomBookings: s.roomBookings.filter((b) => b.teacherId === user.id || b.status === "T\u0259sdiql\u0259ndi").sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      disciplineRecords: s.disciplineRecords.filter((d) => isVisibleClass(d.classId)).sort((a, b) => b.date.localeCompare(a.date)),
      directorAppointments: [],
      auditLogs: [],
      proctoringRecordings: (s.proctoringRecordings || []).filter(
        (r) => visibleQuizIds.has(r.quizId) || isVisibleClass(r.classId)
      ),
      feedbacks: []
    };
  }
  if (user.role === "student") {
    const myClassId = user.classId || "";
    const myAttempts = s.quizAttempts.filter((a) => a.studentId === user.id);
    const myAttemptQuizIds = new Set(myAttempts.map((a) => a.quizId));
    return {
      ...basePublic,
      users: s.users.filter(
        (u) => u.id === user.id || !u.archived && (u.role === "teacher" || u.role === "admin")
      ).map((u) => sanitizeDirectoryUser(u, user.id, "student")),
      grades: s.grades.filter((g) => g.studentId === user.id),
      attendance: s.attendance.filter((a) => a.studentId === user.id),
      homeworks: s.homeworks.filter((h) => h.classId === myClassId),
      homeworkSubmissions: s.homeworkSubmissions.filter((sub) => sub.studentId === user.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
      exams: s.exams.filter((e) => e.classId === myClassId),
      notifications: s.notifications.filter((n) => isNotificationVisibleToUser(n, user)),
      messages: [],
      chatMessages: s.chatMessages.filter((c) => c.senderId === user.id || c.recipientId === user.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      quizzes: s.quizzes.filter((q) => q.classId === myClassId).map((q) => sanitizeQuizForStudent(q, myAttemptQuizIds.has(q.id))),
      quizAttempts: myAttempts,
      approvalRequests: [],
      substitutions: s.substitutions.filter((sub) => sub.classId === myClassId).sort((a, b) => b.date.localeCompare(a.date)),
      roomBookings: [],
      disciplineRecords: s.disciplineRecords.filter((d) => d.studentId === user.id).sort((a, b) => b.date.localeCompare(a.date)),
      directorAppointments: [],
      auditLogs: [],
      proctoringRecordings: [],
      feedbacks: []
    };
  }
  const childIdSet = new Set(user.childIds || []);
  for (const u of s.users) {
    if (u.role === "student" && u.parentId === user.id) {
      childIdSet.add(u.id);
    }
  }
  const childClassSet = /* @__PURE__ */ new Set();
  for (const u of s.users) {
    if (childIdSet.has(u.id) && u.classId) {
      childClassSet.add(u.classId);
    }
  }
  const childAttempts = s.quizAttempts.filter((a) => childIdSet.has(a.studentId));
  const childAttemptQuizIds = new Set(childAttempts.map((a) => a.quizId));
  return {
    ...basePublic,
    users: s.users.filter(
      (u) => u.id === user.id || childIdSet.has(u.id) || !u.archived && (u.role === "teacher" || u.role === "admin")
    ).map((u) => sanitizeDirectoryUser(u, user.id, "parent")),
    grades: s.grades.filter((g) => childIdSet.has(g.studentId)),
    attendance: s.attendance.filter((a) => childIdSet.has(a.studentId)),
    homeworks: s.homeworks.filter((h) => childClassSet.has(h.classId)),
    homeworkSubmissions: s.homeworkSubmissions.filter((sub) => childIdSet.has(sub.studentId)).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    exams: s.exams.filter((e) => childClassSet.has(e.classId)),
    notifications: s.notifications.filter((n) => isNotificationVisibleToUser(n, user)),
    messages: s.messages.filter((m) => m.parentId === user.id),
    chatMessages: s.chatMessages.filter((c) => c.senderId === user.id || c.recipientId === user.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    quizzes: s.quizzes.filter((q) => childClassSet.has(q.classId) || childAttemptQuizIds.has(q.id)).map((q) => ({
      ...q,
      accessPin: void 0,
      hasAccessPin: false,
      questions: []
    })),
    quizAttempts: childAttempts,
    approvalRequests: s.approvalRequests.filter((r) => r.requesterName === user.fullName).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    substitutions: s.substitutions.filter((sub) => childClassSet.has(sub.classId)).sort((a, b) => b.date.localeCompare(a.date)),
    roomBookings: [],
    disciplineRecords: s.disciplineRecords.filter((d) => childIdSet.has(d.studentId)).sort((a, b) => b.date.localeCompare(a.date)),
    directorAppointments: s.directorAppointments.filter((a) => a.parentId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    auditLogs: [],
    proctoringRecordings: [],
    feedbacks: []
  };
}
async function authenticatePortalUserDetailed(email, password) {
  const data = getStore();
  const cleanEmail = email.trim().toLowerCase();
  const adminEmail = resolveServerSeedEmail("admin");
  const isDirectorAlias = cleanEmail === adminEmail || cleanEmail === "direktor@147thfl.edu.az" || cleanEmail === "admin@147thfl.edu.az";
  const user = isDirectorAlias ? data.state.users.find(
    (u) => u.email.toLowerCase() === cleanEmail || u.email.toLowerCase() === adminEmail || u.email.toLowerCase() === "direktor@147thfl.edu.az" || u.email.toLowerCase() === "admin@147thfl.edu.az" || u.id === "u_admin_1" || u.role === "admin"
  ) : data.state.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    return { ok: false, reason: "user_not_found", email: cleanEmail };
  }
  if (user.archived) {
    return {
      ok: false,
      reason: "user_archived",
      email: cleanEmail,
      userId: user.id,
      role: user.role
    };
  }
  const storedHash = data.passwordHashes[user.id] || "";
  let passMatches = Boolean(storedHash) && (await verifyPassword(password, storedHash) || password.trim() !== password && await verifyPassword(password.trim(), storedHash));
  if (!passMatches && (user.role === "admin" || user.id === "u_admin_1")) {
    const configuredSeedPass = process.env["SEED_ADMIN_PASSWORD"]?.trim();
    const hasCustomSeedPass = Boolean(configuredSeedPass) && configuredSeedPass !== "info147admin!passwd" && configuredSeedPass !== "Demo1234!";
    const expectedSeedPass = resolveServerSeedPassword("admin");
    const isAcceptedSeedPass = password === expectedSeedPass || password.trim() === expectedSeedPass || !hasCustomSeedPass && (password === DEFAULT_ADMIN_PASSWORD || password.trim() === DEFAULT_ADMIN_PASSWORD);
    if (isAcceptedSeedPass) {
      passMatches = true;
      data.passwordHashes[user.id] = await hashPassword(expectedSeedPass);
      persistStore();
    }
  }
  if (!passMatches) {
    return {
      ok: false,
      reason: storedHash ? "password_mismatch" : "missing_password_hash",
      email: cleanEmail,
      userId: user.id,
      role: user.role
    };
  }
  return { ok: true, user: { ...clone(user), password: "" } };
}
async function getSchoolUserByRoleOrEmail(role, email) {
  const data = getStore();
  const adminEmail = resolveServerSeedEmail("admin");
  if (email) {
    const cleanEmail = email.trim().toLowerCase();
    const isDirectorAlias = cleanEmail === adminEmail || cleanEmail === "direktor@147thfl.edu.az" || cleanEmail === "admin@147thfl.edu.az";
    const byEmail = isDirectorAlias ? data.state.users.find(
      (u) => u.email.toLowerCase() === adminEmail || u.email.toLowerCase() === "direktor@147thfl.edu.az" || u.email.toLowerCase() === "admin@147thfl.edu.az" || u.id === "u_admin_1" || u.role === "admin"
    ) : data.state.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (byEmail) return { ...clone(byEmail), password: "" };
  }
  if (role) {
    const byRole = data.state.users.find((u) => u.role === role);
    if (byRole) return { ...clone(byRole), password: "" };
  }
  return null;
}
async function getSchoolUserById(id) {
  const data = getStore();
  const found = data.state.users.find((u) => u.id === id);
  return found ? { ...clone(found), password: "" } : null;
}
async function dbUpsertGradeRecord(record) {
  const data = getStore();
  const idx = data.state.grades.findIndex((g) => g.id === record.id);
  if (idx >= 0) {
    data.state.grades[idx] = clone(record);
  } else {
    data.state.grades.push(clone(record));
  }
  persistStore();
}
async function dbSaveAttendanceBatch(classId, date, period, entries) {
  const data = getStore();
  data.state.attendance = data.state.attendance.filter(
    (a) => !(a.classId === classId && a.date === date && a.period === period)
  );
  if (entries.length > 0) {
    data.state.attendance.push(...clone(entries));
  }
  persistStore();
}
async function dbInsertHomework(hw) {
  const data = getStore();
  data.state.homeworks.unshift(clone(hw));
  persistStore();
}
async function dbInsertExam(exam) {
  const data = getStore();
  data.state.exams.push(clone(exam));
  persistStore();
}
async function dbInsertNotifications(items) {
  if (items.length === 0) return;
  const data = getStore();
  const existingIds = new Set(data.state.notifications.map((n) => n.id));
  const unique = items.filter((n) => !existingIds.has(n.id));
  if (unique.length > 0) {
    data.state.notifications.unshift(...clone(unique));
    persistStore();
  }
}
async function dbMarkNotificationRead(user, id) {
  const data = getStore();
  let changed = false;
  for (const n of data.state.notifications) {
    if (id && n.id !== id) continue;
    const matches = n.targetUserId ? n.targetUserId === user.id : n.targetRole === "all" || n.targetRole === user.role;
    if (matches && !n.read) {
      n.read = true;
      changed = true;
    }
  }
  if (changed) persistStore();
}
async function dbInsertParentMessage(msg) {
  const data = getStore();
  data.state.messages.unshift(clone(msg));
  persistStore();
}
async function dbReplyParentMessage(id, reply, status) {
  const data = getStore();
  const msg = data.state.messages.find((m) => m.id === id);
  if (msg) {
    msg.reply = reply;
    msg.status = status;
    persistStore();
  }
}
async function dbInsertChatMessage(msg) {
  const data = getStore();
  if (!data.state.chatMessages.some((c) => c.id === msg.id)) {
    data.state.chatMessages.push(clone(msg));
    persistStore();
  }
}
async function dbMarkChatConversationRead(senderId, recipientId) {
  const data = getStore();
  let changed = false;
  for (const c of data.state.chatMessages) {
    if (c.senderId === senderId && c.recipientId === recipientId && !c.readByRecipient) {
      c.readByRecipient = true;
      changed = true;
    }
  }
  if (changed) persistStore();
}
async function dbGetParentMessageById(id) {
  const data = getStore();
  const found = data.state.messages.find((m) => m.id === id);
  return found ? clone(found) : null;
}
async function dbCreateUser(user) {
  const data = getStore();
  const rawPassword = user.password && user.password.trim().length >= 8 ? user.password : crypto2.randomBytes(18).toString("base64url");
  data.passwordHashes[user.id] = await hashPassword(rawPassword);
  const storedUser = {
    ...clone(user),
    email: user.email.trim().toLowerCase(),
    password: ""
  };
  data.state.users.unshift(storedUser);
  data.state.users = syncParentChildLinks(data.state.users);
  persistStore();
}
async function dbDeleteUser(userId) {
  const data = getStore();
  const idx = data.state.users.findIndex((u) => u.id === userId);
  if (idx < 0) return { ok: false, error: "\u0130stifad\u0259\xE7i tap\u0131lmad\u0131." };
  const user = data.state.users[idx];
  if (user.role === "admin" && data.state.users.filter((u) => u.role === "admin").length <= 1) {
    return { ok: false, error: "Sonuncu admin (direktor) hesab\u0131n\u0131 silm\u0259k qada\u011Fand\u0131r." };
  }
  data.state.users.splice(idx, 1);
  delete data.passwordHashes[userId];
  data.state.users = syncParentChildLinks(data.state.users);
  persistStore();
  return { ok: true };
}
async function dbAddChildToParent(parentId, childId) {
  const data = getStore();
  const parent = data.state.users.find((u) => u.id === parentId && u.role === "parent");
  const child = data.state.users.find((u) => u.id === childId && u.role === "student");
  if (parent) {
    const existing = Array.isArray(parent.childIds) ? parent.childIds : [];
    if (!existing.includes(childId)) {
      parent.childIds = [...existing, childId];
    }
  }
  if (child) {
    child.parentId = parentId;
  }
  data.state.users = syncParentChildLinks(data.state.users);
  persistStore();
}
async function dbBulkCreateUsers(users) {
  if (users.length === 0) return;
  const data = getStore();
  const existingEmails = new Set(data.state.users.map((u) => u.email.toLowerCase()));
  for (const u of users) {
    const normalizedEmail = u.email.trim().toLowerCase();
    if (existingEmails.has(normalizedEmail)) continue;
    existingEmails.add(normalizedEmail);
    const rawPassword = u.password && u.password.trim().length >= 8 ? u.password : crypto2.randomBytes(18).toString("base64url");
    data.passwordHashes[u.id] = await hashPassword(rawPassword);
    data.state.users.unshift({
      ...clone(u),
      email: normalizedEmail,
      password: ""
    });
  }
  data.state.users = syncParentChildLinks(data.state.users);
  persistStore();
}
async function dbResetUserPassword(userId, newPassword) {
  const data = getStore();
  data.passwordHashes[userId] = await hashPassword(newPassword);
  persistStore();
}
async function dbChangeOwnPassword(userId, currentPassword, newPassword) {
  const data = getStore();
  const user = data.state.users.find((u) => u.id === userId);
  if (!user) {
    return { ok: false, error: "\u0130stifad\u0259\xE7i tap\u0131lmad\u0131." };
  }
  const storedHash = data.passwordHashes[userId] || "";
  const currentMatches = Boolean(storedHash) && (await verifyPassword(currentPassword, storedHash) || currentPassword.trim() !== currentPassword && await verifyPassword(currentPassword.trim(), storedHash));
  if (!currentMatches) {
    return { ok: false, error: "Cari \u015Fifr\u0259 yanl\u0131\u015Fd\u0131r." };
  }
  data.passwordHashes[userId] = await hashPassword(newPassword.trim());
  persistStore();
  return { ok: true };
}
async function dbInsertClass(cls) {
  const data = getStore();
  data.state.classes.push(clone(cls));
  invalidatePublicSnapshotCache();
  persistStore();
}
async function dbUpdateTeacherAssignments(params) {
  const data = getStore();
  const teacher = data.state.users.find((u) => u.id === params.teacherId && u.role === "teacher");
  if (!teacher) return;
  if (params.homeroomClassId !== void 0) {
    teacher.homeroomClassId = params.homeroomClassId || void 0;
  }
  if (params.teachingClassIds !== void 0) {
    teacher.teachingClassIds = params.teachingClassIds;
  }
  persistStore();
}
async function dbUpsertTimetableSlot(slot) {
  const data = getStore();
  const idx = data.state.timetables.findIndex((t) => t.id === slot.id);
  if (idx >= 0) {
    data.state.timetables[idx] = clone(slot);
  } else {
    data.state.timetables.push(clone(slot));
  }
  invalidatePublicSnapshotCache();
  persistStore();
}
async function dbReplaceBellSchedule(slots) {
  const data = getStore();
  data.state.bellSchedule = clone(slots).sort((a, b) => a.period - b.period);
  invalidatePublicSnapshotCache();
  persistStore();
}
async function dbUpsertNewsItem(item) {
  const data = getStore();
  const idx = data.state.news.findIndex((n) => n.id === item.id);
  if (idx >= 0) {
    data.state.news[idx] = clone(item);
  } else {
    data.state.news.unshift(clone(item));
  }
  invalidatePublicSnapshotCache();
  persistStore();
}
async function dbDeleteNewsItem(id) {
  const data = getStore();
  data.state.news = data.state.news.filter((n) => n.id !== id);
  invalidatePublicSnapshotCache();
  persistStore();
}
async function dbInsertLibraryResource(item) {
  const data = getStore();
  data.state.library.unshift(clone(item));
  persistStore();
}
async function dbDeleteLibraryResource(id) {
  const data = getStore();
  const existing = data.state.library.find((l) => l.id === id);
  if (!existing) return null;
  data.state.library = data.state.library.filter((l) => l.id !== id);
  if (existing.attachmentFileId) {
    const fileId = existing.attachmentFileId;
    const stillReferenced = data.state.library.some((l) => l.attachmentFileId === fileId) || data.state.homeworks.some((h) => h.attachmentFileId === fileId) || data.state.quizzes.some((q) => q.attachmentFileId === fileId) || data.state.homeworkSubmissions.some((s) => s.fileId === fileId) || (data.state.proctoringRecordings || []).some((r) => r.fileId === fileId);
    if (!stillReferenced) {
      const fileRec = data.uploadedFiles[fileId];
      if (fileRec?.b2Key) {
        void deleteB2Object(fileRec.b2Key);
      }
      delete data.uploadedFiles[fileId];
      const diskPath = getUploadFilePath(fileId);
      if (diskPath) {
        try {
          if (fs2.existsSync(diskPath)) fs2.unlinkSync(diskPath);
        } catch {
        }
      }
    }
  }
  persistStore();
  return clone(existing);
}
async function dbInsertQuiz(quiz) {
  const data = getStore();
  const assessmentType = quiz.assessmentType ?? "Practice";
  const proctoringMode = quiz.proctoringMode === "video" || quiz.proctoringMode === "light" ? quiz.proctoringMode : quiz.proctoringRequired !== void 0 ? quiz.proctoringRequired ? "video" : "light" : assessmentType === "BSQ" ? "video" : "light";
  data.state.quizzes.unshift({
    ...clone(quiz),
    assessmentType,
    kioskRequired: Boolean(quiz.kioskRequired),
    proctoringMode,
    proctoringRequired: proctoringMode === "video",
    hasAccessPin: Boolean(quiz.accessPin),
    syncToJournal: Boolean(quiz.syncToJournal)
  });
  persistStore();
}
async function dbInsertProctoringRecording(recording) {
  const data = getStore();
  if (!Array.isArray(data.state.proctoringRecordings)) {
    data.state.proctoringRecordings = [];
  }
  data.state.proctoringRecordings.unshift(clone(recording));
  if (data.state.proctoringRecordings.length > 500) {
    data.state.proctoringRecordings = data.state.proctoringRecordings.slice(0, 500);
  }
  persistStore();
}
async function dbListProctoringRecordings() {
  const data = getStore();
  return clone(data.state.proctoringRecordings || []);
}
async function dbGetProctoringRecordingById(id) {
  const data = getStore();
  const found = (data.state.proctoringRecordings || []).find((r) => r.id === id);
  return found ? clone(found) : null;
}
async function dbMarkProctoringVideosExpired(deletedKeys, deletedAtIso) {
  if (!deletedKeys.length) return 0;
  const keySet = new Set(deletedKeys);
  const data = getStore();
  const list = data.state.proctoringRecordings || [];
  let updated = 0;
  for (const rec of list) {
    const fileRec = rec.fileId ? data.uploadedFiles[rec.fileId] : void 0;
    const recB2Key = rec.b2Key || fileRec?.b2Key || "";
    if (recB2Key && keySet.has(recB2Key)) {
      rec.videoExpired = true;
      rec.videoDeletedAt = deletedAtIso;
      rec.b2Key = "";
      if (fileRec) {
        fileRec.b2Key = "";
      }
      updated += 1;
    }
  }
  if (updated > 0) {
    persistStore();
  }
  return updated;
}
async function dbDeleteProctoringRecording(id) {
  const data = getStore();
  const list = data.state.proctoringRecordings || [];
  const existing = list.find((r) => r.id === id);
  if (!existing) return null;
  data.state.proctoringRecordings = list.filter((r) => r.id !== id);
  if (existing.fileId) {
    const fileId = existing.fileId;
    const stillReferenced = data.state.library.some((l) => l.attachmentFileId === fileId) || data.state.homeworks.some((h) => h.attachmentFileId === fileId) || data.state.quizzes.some((q) => q.attachmentFileId === fileId) || data.state.homeworkSubmissions.some((s) => s.fileId === fileId) || data.state.proctoringRecordings.some((r) => r.fileId === fileId);
    if (!stillReferenced) {
      const fileRec = data.uploadedFiles[fileId];
      const b2KeyToDelete = existing.b2Key || fileRec?.b2Key || "";
      if (b2KeyToDelete) {
        void deleteB2Object(b2KeyToDelete);
      }
      delete data.uploadedFiles[fileId];
      const diskPath = getUploadFilePath(fileId);
      if (diskPath) {
        try {
          if (fs2.existsSync(diskPath)) fs2.unlinkSync(diskPath);
        } catch {
        }
      }
    }
  }
  persistStore();
  return clone(existing);
}
async function dbInsertQuizAttempt(attempt) {
  const data = getStore();
  data.state.quizAttempts.unshift({
    ...clone(attempt),
    kioskUsed: Boolean(attempt.kioskUsed),
    tabSwitchCount: attempt.tabSwitchCount ?? 0,
    syncedToJournal: Boolean(attempt.syncedToJournal),
    assessmentType: attempt.assessmentType ?? "Practice"
  });
  persistStore();
}
async function dbInsertOlympiadEntry(entry) {
  const data = getStore();
  data.state.olympiads.unshift(clone(entry));
  invalidatePublicSnapshotCache();
  persistStore();
}
async function dbInsertStemProject(project) {
  const data = getStore();
  data.state.stemProjects.unshift(clone(project));
  invalidatePublicSnapshotCache();
  persistStore();
}
async function dbGetChatMessagesForUser(userId) {
  return clone(getStore().state.chatMessages).filter((c) => c.senderId === userId || c.recipientId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
async function dbHasStudentQuizAttempt(quizId, studentId) {
  return getStore().state.quizAttempts.some(
    (a) => a.quizId === quizId && a.studentId === studentId
  );
}
async function dbAddDailyGradeAndNotify(params) {
  const data = getStore();
  const existing = data.state.grades.find(
    (g) => g.studentId === params.studentId && g.subject === params.subject
  );
  const newDaily = {
    id: `dg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    date: params.date,
    value: params.value,
    note: params.note?.trim() || void 0
  };
  let updatedRecord;
  if (existing) {
    existing.dailyGrades.push(newDaily);
    updatedRecord = clone(existing);
  } else {
    updatedRecord = {
      id: `gr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      studentId: params.studentId,
      classId: params.classId,
      subject: params.subject,
      dailyGrades: [newDaily],
      ksq: [],
      bsq: null
    };
    data.state.grades.push(clone(updatedRecord));
  }
  const student = data.state.users.find((u) => u.id === params.studentId);
  const createdNotifs = [
    {
      id: `not_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      targetRole: "student",
      targetUserId: params.studentId,
      title: "Yeni g\xFCnd\u0259lik qiym\u0259t",
      message: `${params.subject} f\u0259nnind\u0259n "${params.value}" qiym\u0259ti jurnala \u0259lav\u0259 edildi.`,
      date: params.dateTime,
      read: false
    }
  ];
  data.state.users.filter(
    (u) => u.role === "parent" && (u.childIds?.includes(params.studentId) || student?.parentId === u.id)
  ).forEach((parent) => {
    createdNotifs.push({
      id: `not_p_${Date.now()}_${parent.id}`,
      targetRole: "parent",
      targetUserId: parent.id,
      title: `${student?.fullName || "\xD6vlad\u0131n\u0131z"} \u2014 Yeni qiym\u0259t`,
      message: `${params.subject} f\u0259nnind\u0259n "${params.value}" qiym\u0259ti qeyd\u0259 al\u0131nd\u0131.`,
      date: params.dateTime,
      read: false
    });
  });
  await dbInsertNotifications(createdNotifs);
  persistStore();
  return { gradeRecord: updatedRecord, notifications: createdNotifs };
}
async function dbUpdateKsqBsqRecord(params) {
  const data = getStore();
  const existing = data.state.grades.find(
    (g) => g.studentId === params.studentId && g.subject === params.subject
  );
  const record = existing ? {
    ...clone(existing),
    ksq: [...params.ksq],
    bsq: params.bsq
  } : {
    id: `gr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    studentId: params.studentId,
    classId: params.classId,
    subject: params.subject,
    dailyGrades: [],
    ksq: [...params.ksq],
    bsq: params.bsq
  };
  await dbUpsertGradeRecord(record);
  return record;
}
async function dbToggleHomeworkForStudent(homeworkId, studentId) {
  const data = getStore();
  const hw = data.state.homeworks.find((h) => h.id === homeworkId);
  if (!hw) {
    throw new Error("Homework not found.");
  }
  const exists = hw.completedByStudentIds.includes(studentId);
  const next = exists ? hw.completedByStudentIds.filter((id) => id !== studentId) : [...hw.completedByStudentIds, studentId];
  hw.completedByStudentIds = next;
  persistStore();
  return [...next];
}
async function dbGetQuizById(quizId) {
  const found = getStore().state.quizzes.find((q) => q.id === quizId);
  return found ? clone(found) : null;
}
async function dbGetQuizAttemptById(attemptId) {
  const found = getStore().state.quizAttempts.find((a) => a.id === attemptId);
  return found ? clone(found) : null;
}
async function dbRecordQuizAttemptAndSync(params) {
  const data = getStore();
  await dbInsertQuizAttempt(params.attempt);
  dbClearAssessmentLock(params.attempt.studentId, params.quiz.id);
  if (!params.attempt.syncedToJournal || params.attempt.pendingManualReview) {
    return {};
  }
  const existing = data.state.grades.find(
    (g) => g.studentId === params.attempt.studentId && g.subject === params.quiz.subject
  );
  const type = params.attempt.assessmentType || "KSQ";
  const updatedRecord = existing ? {
    ...clone(existing),
    ksq: type === "KSQ" ? [...existing.ksq, params.attempt.percentage] : existing.ksq,
    bsq: type === "BSQ" ? params.attempt.percentage : existing.bsq ?? null
  } : {
    id: `gr_quiz_${Date.now()}`,
    studentId: params.attempt.studentId,
    classId: params.studentClassId || params.quiz.classId,
    subject: params.quiz.subject,
    dailyGrades: [],
    ksq: type === "KSQ" ? [params.attempt.percentage] : [],
    bsq: type === "BSQ" ? params.attempt.percentage : null
  };
  await dbUpsertGradeRecord(updatedRecord);
  const notif = {
    id: `not_sync_${Date.now()}`,
    targetRole: "student",
    targetUserId: params.attempt.studentId,
    title: `${type} N\u0259tic\u0259si Jurnala Yaz\u0131ld\u0131`,
    message: `${params.quiz.subject} (${params.quiz.title}) \xFCzr\u0259 ${params.attempt.percentage}% bal (${params.attempt.grade5}) elektron jurnal\u0131n\u0131za \u0259lav\u0259 edildi.`,
    date: params.dateTime,
    read: false
  };
  await dbInsertNotifications([notif]);
  return { gradeRecord: updatedRecord, notification: notif };
}
async function dbUpdateQuizAttemptGradeAndSync(params) {
  const data = getStore();
  const idx = data.state.quizAttempts.findIndex((a) => a.id === params.attemptId);
  if (idx < 0) {
    throw new Error("\u015Eagirdin test n\u0259tic\u0259si tap\u0131lmad\u0131.");
  }
  const prevAttempt = data.state.quizAttempts[idx];
  const wasDeferredSync = Boolean(prevAttempt.syncedToJournal && prevAttempt.pendingManualReview);
  const updatedAttempt = {
    ...clone(prevAttempt),
    openScores: { ...params.openScores },
    openFeedback: { ...params.openFeedback },
    score: params.score,
    maxScore: params.maxScore,
    percentage: params.percentage,
    grade5: params.grade5,
    pendingManualReview: false,
    reviewedByTeacher: params.teacherName,
    reviewedAt: params.dateTime
  };
  data.state.quizAttempts[idx] = updatedAttempt;
  let gradeRecord;
  let notification;
  if (updatedAttempt.syncedToJournal && (params.quiz.assessmentType === "KSQ" || params.quiz.assessmentType === "BSQ")) {
    const type = params.quiz.assessmentType;
    const student = data.state.users.find((u) => u.id === updatedAttempt.studentId);
    const existing = data.state.grades.find(
      (g) => g.studentId === updatedAttempt.studentId && g.subject === params.quiz.subject
    );
    if (existing) {
      const nextKsq = [...existing.ksq];
      let nextBsq = existing.bsq ?? null;
      if (type === "KSQ") {
        if (wasDeferredSync || nextKsq.length === 0) {
          nextKsq.push(params.percentage);
        } else {
          nextKsq[nextKsq.length - 1] = params.percentage;
        }
      } else if (type === "BSQ") {
        nextBsq = params.percentage;
      }
      gradeRecord = {
        ...clone(existing),
        ksq: nextKsq,
        bsq: nextBsq
      };
    } else {
      gradeRecord = {
        id: `gr_quiz_${Date.now()}`,
        studentId: updatedAttempt.studentId,
        classId: student?.classId || params.quiz.classId,
        subject: params.quiz.subject,
        dailyGrades: [],
        ksq: type === "KSQ" ? [params.percentage] : [],
        bsq: type === "BSQ" ? params.percentage : null
      };
    }
    await dbUpsertGradeRecord(gradeRecord);
    notification = {
      id: `not_grade_rev_${Date.now()}`,
      targetRole: "student",
      targetUserId: updatedAttempt.studentId,
      title: `${params.quiz.subject} \u2014 M\xFC\u0259llim yoxlamas\u0131 tamamland\u0131`,
      message: `${params.quiz.title} \xFCzr\u0259 a\xE7\u0131q suallar yoxlan\u0131ld\u0131. Yekun n\u0259tic\u0259: ${params.percentage}% (${params.grade5}).`,
      date: params.dateTime,
      read: false
    };
    await dbInsertNotifications([notification]);
  } else {
    notification = {
      id: `not_grade_rev_${Date.now()}`,
      targetRole: "student",
      targetUserId: updatedAttempt.studentId,
      title: `${params.quiz.subject} \u2014 Test yoxlan\u0131ld\u0131`,
      message: `${params.quiz.title} \xFCzr\u0259 a\xE7\u0131q suallar ${params.teacherName} t\u0259r\u0259find\u0259n yoxlan\u0131ld\u0131: ${params.percentage}% (${params.grade5}).`,
      date: params.dateTime,
      read: false
    };
    await dbInsertNotifications([notification]);
  }
  persistStore();
  return { attempt: clone(updatedAttempt), gradeRecord, notification };
}
async function dbSendParentRiskNotification(params) {
  const data = getStore();
  const student = data.state.users.find((u) => u.id === params.studentId);
  const parents = data.state.users.filter(
    (u) => u.role === "parent" && (u.childIds?.includes(params.studentId) || student?.parentId === u.id)
  );
  const created = parents.length > 0 ? parents.map((p, idx) => ({
    id: `not_risk_${Date.now()}_${idx}`,
    targetRole: "parent",
    targetUserId: p.id,
    title: params.title,
    message: params.message,
    date: params.dateTime,
    read: false
  })) : [
    {
      id: `not_risk_st_${Date.now()}`,
      targetRole: "student",
      targetUserId: params.studentId,
      title: params.title,
      message: params.message,
      date: params.dateTime,
      read: false
    }
  ];
  await dbInsertNotifications(created);
  return created;
}
async function dbBroadcastClassNotification(params) {
  const data = getStore();
  const studentIds = data.state.users.filter((u) => u.role === "student" && u.classId === params.classId).map((s) => s.id);
  const parents = data.state.users.filter(
    (u) => u.role === "parent" && (u.childIds?.some((cid) => studentIds.includes(cid)) || data.state.users.some(
      (st) => st.role === "student" && st.classId === params.classId && st.parentId === u.id
    ))
  );
  const created = parents.map((p, idx) => ({
    id: `not_br_${Date.now()}_${idx}`,
    targetRole: "parent",
    targetUserId: p.id,
    title: params.title,
    message: params.message,
    date: params.dateTime,
    read: false
  }));
  await dbInsertNotifications(created);
  return created;
}
async function dbInsertAuditLog(entry) {
  const data = getStore();
  if (!data.state.auditLogs.some((a) => a.id === entry.id)) {
    data.state.auditLogs.unshift(clone(entry));
    persistStore();
  }
}
async function dbDeleteExam(id) {
  const data = getStore();
  data.state.exams = data.state.exams.filter((e) => e.id !== id);
  persistStore();
}
async function dbInsertApprovalRequest(reqItem) {
  const data = getStore();
  data.state.approvalRequests.unshift(clone(reqItem));
  persistStore();
}
async function dbReviewApprovalRequest(params) {
  const data = getStore();
  const req = data.state.approvalRequests.find((r) => r.id === params.id);
  if (req) {
    req.status = params.status;
    req.reviewedBy = params.reviewedBy;
    req.reviewedAt = params.reviewedAt;
    req.rejectionReason = params.rejectionReason;
    persistStore();
  }
}
async function dbInsertSubstitution(sub) {
  const data = getStore();
  data.state.substitutions.unshift(clone(sub));
  persistStore();
}
async function dbDeleteSubstitution(id) {
  const data = getStore();
  data.state.substitutions = data.state.substitutions.filter((s) => s.id !== id);
  persistStore();
}
async function dbInsertRoomBooking(booking) {
  const data = getStore();
  data.state.roomBookings.unshift(clone(booking));
  persistStore();
}
async function dbReviewRoomBooking(params) {
  const data = getStore();
  const booking = data.state.roomBookings.find((b) => b.id === params.id);
  if (booking) {
    booking.status = params.status;
    booking.rejectionReason = params.rejectionReason;
    persistStore();
  }
}
async function dbTransferStudentClass(studentId, newClassId) {
  const data = getStore();
  const student = data.state.users.find((u) => u.id === studentId);
  if (student) student.classId = newClassId;
  for (const g of data.state.grades) {
    if (g.studentId === studentId) g.classId = newClassId;
  }
  for (const a of data.state.attendance) {
    if (a.studentId === studentId) a.classId = newClassId;
  }
  persistStore();
}
async function dbSetStudentArchiveStatus(params) {
  const data = getStore();
  const student = data.state.users.find((u) => u.id === params.studentId);
  if (student) {
    student.archived = params.archived;
    student.archivedAt = params.archived ? params.archivedAt : void 0;
    student.archiveReason = params.archived ? params.archiveReason : void 0;
    persistStore();
  }
}
async function dbInsertDisciplineRecord(record, dateTime) {
  const data = getStore();
  data.state.disciplineRecords.unshift(clone(record));
  const student = data.state.users.find((u) => u.id === record.studentId);
  const parents = data.state.users.filter(
    (u) => u.role === "parent" && (u.childIds?.includes(record.studentId) || student?.parentId === u.id)
  );
  const label = record.type === "T\u0259rif" ? "T\u0259rif / T\u0259\u015F\u0259kk\xFCrnam\u0259" : record.type === "Olimpiada" ? "Olimpiada Nailiyy\u0259ti" : "\u0130ntizam X\u0259b\u0259rdarl\u0131\u011F\u0131";
  const notifs = [
    {
      id: `not_disc_st_${Date.now()}`,
      targetRole: "student",
      targetUserId: record.studentId,
      title: `${label}: ${record.title}`,
      message: record.description,
      date: dateTime,
      read: false
    },
    ...parents.map((p, idx) => ({
      id: `not_disc_p_${Date.now()}_${idx}`,
      targetRole: "parent",
      targetUserId: p.id,
      title: `${record.studentName} \u2014 ${label}`,
      message: `${record.title}: ${record.description}`,
      date: dateTime,
      read: false
    }))
  ];
  await dbInsertNotifications(notifs);
  persistStore();
  return notifs;
}
async function dbPublishDisciplineToHonors(recordId, honor) {
  const data = getStore();
  if (!data.state.honors.some((h) => h.id === honor.id)) {
    data.state.honors.unshift(clone(honor));
  }
  const disc = data.state.disciplineRecords.find((d) => d.id === recordId);
  if (disc) {
    disc.publishedToHonors = true;
  }
  invalidatePublicSnapshotCache();
  persistStore();
}
async function dbInsertDirectorAppointment(appt) {
  const data = getStore();
  data.state.directorAppointments.unshift(clone(appt));
  persistStore();
}
async function dbUpdateDirectorAppointment(params) {
  const data = getStore();
  const appt = data.state.directorAppointments.find((a) => a.id === params.id);
  if (appt) {
    appt.status = params.status;
    appt.directorReply = params.directorReply;
    persistStore();
  }
}
async function dbInsertFeedback(item) {
  const data = getStore();
  if (!Array.isArray(data.state.feedbacks)) {
    data.state.feedbacks = [];
  }
  data.state.feedbacks.unshift(clone(item));
  if (data.state.feedbacks.length > 500) {
    data.state.feedbacks = data.state.feedbacks.slice(0, 500);
  }
  persistStore();
}
async function dbUpdateFeedbackStatus(id, status) {
  const data = getStore();
  if (!Array.isArray(data.state.feedbacks)) return null;
  const target = data.state.feedbacks.find((f) => f.id === id);
  if (!target) return null;
  target.status = status;
  persistStore();
  return clone(target);
}
async function dbDeleteFeedback(id) {
  const data = getStore();
  if (!Array.isArray(data.state.feedbacks)) return false;
  const prevLen = data.state.feedbacks.length;
  data.state.feedbacks = data.state.feedbacks.filter((f) => f.id !== id);
  if (data.state.feedbacks.length === prevLen) return false;
  persistStore();
  return true;
}
function dbGetClassNameById(classId) {
  if (!classId) return void 0;
  const cls = getStore().state.classes.find((c) => c.id === classId);
  return cls?.name;
}
async function dbSendUrgentBroadcast(params) {
  const data = getStore();
  const created = [];
  if (params.scope === "all") {
    created.push({
      id: `not_urg_all_${Date.now()}`,
      targetRole: "all",
      title: `T\u018FC\u0130L\u0130 ELAN: ${params.title}`,
      message: params.message,
      date: params.dateTime,
      read: false
    });
  } else if (params.scope === "teachers") {
    created.push({
      id: `not_urg_t_${Date.now()}`,
      targetRole: "teacher",
      title: `T\u018FC\u0130L\u0130 ELAN (M\xFC\u0259lliml\u0259r): ${params.title}`,
      message: params.message,
      date: params.dateTime,
      read: false
    });
  } else if (params.scope === "class" && params.classId) {
    const students = data.state.users.filter(
      (u) => u.role === "student" && !u.archived && u.classId === params.classId
    );
    const studentIds = students.map((s) => s.id);
    const parents = data.state.users.filter(
      (u) => u.role === "parent" && (u.childIds?.some((cid) => studentIds.includes(cid)) || students.some((st) => st.parentId === u.id))
    );
    students.forEach((st, idx) => {
      created.push({
        id: `not_urg_cs_${Date.now()}_${idx}`,
        targetRole: "student",
        targetUserId: st.id,
        title: `T\u018FC\u0130L\u0130 ELAN: ${params.title}`,
        message: params.message,
        date: params.dateTime,
        read: false
      });
    });
    parents.forEach((p, idx) => {
      created.push({
        id: `not_urg_cp_${Date.now()}_${idx}`,
        targetRole: "parent",
        targetUserId: p.id,
        title: `T\u018FC\u0130L\u0130 ELAN: ${params.title}`,
        message: params.message,
        date: params.dateTime,
        read: false
      });
    });
  }
  await dbInsertNotifications(created);
  return created;
}
async function dbInsertSchoolRoom(room) {
  const data = getStore();
  const idx = data.state.rooms.findIndex((r) => r.id === room.id);
  if (idx >= 0) {
    data.state.rooms[idx] = clone(room);
  } else {
    data.state.rooms.push(clone(room));
  }
  invalidatePublicSnapshotCache();
  persistStore();
}
async function dbDeleteSchoolRoom(id) {
  const data = getStore();
  const existing = data.state.rooms.find((r) => r.id === id);
  if (!existing) return null;
  data.state.rooms = data.state.rooms.filter((r) => r.id !== id);
  invalidatePublicSnapshotCache();
  persistStore();
  return clone(existing);
}
function dbGetUploadDiskPath(id) {
  return getUploadFilePath(id);
}
function dbGetTempUploadDiskPath(uploadId) {
  if (!/^upl_[a-zA-Z0-9_-]{8,80}$/.test(uploadId)) return null;
  if (!fs2.existsSync(UPLOADS_DIR)) {
    fs2.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  return path.join(UPLOADS_DIR, `${uploadId}.part`);
}
function dbCleanupStaleTempUploads(maxAgeMs = 60 * 60 * 1e3) {
  try {
    if (!fs2.existsSync(UPLOADS_DIR)) return;
    const now = Date.now();
    for (const entry of fs2.readdirSync(UPLOADS_DIR)) {
      if (!entry.endsWith(".part")) continue;
      const fullPath = path.join(UPLOADS_DIR, entry);
      const stat = fs2.statSync(fullPath);
      if (now - stat.mtimeMs > maxAgeMs) {
        fs2.unlinkSync(fullPath);
      }
    }
  } catch {
  }
}
async function dbRegisterDiskUploadedFile(file) {
  const diskPath = getUploadFilePath(file.id);
  if (!diskPath || !fs2.existsSync(diskPath)) {
    throw new Error("Y\xFCkl\u0259nmi\u015F fayl diskd\u0259 tap\u0131lmad\u0131.");
  }
  let b2Key = file.b2Key || "";
  let storageProvider = "local";
  if (isB2Configured()) {
    try {
      const targetKey = buildB2ObjectKey(file.scope, file.id, file.fileName);
      const uploaded = await uploadFileToB2(targetKey, diskPath, file.mimeType);
      if (uploaded?.ok) {
        b2Key = uploaded.key;
        storageProvider = "b2";
        try {
          fs2.unlinkSync(diskPath);
        } catch {
        }
      }
    } catch (err) {
      console.warn(
        "[B2] Fayl\u0131n Backblaze B2-y\u0259 y\xFCkl\u0259nm\u0259si al\u0131nmad\u0131, yerli diskd\u0259 saxlan\u0131ld\u0131:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  const data = getStore();
  data.uploadedFiles[file.id] = clone({
    ...file,
    b2Key,
    storageProvider,
    dataBase64: ""
  });
  persistStore();
}
async function dbInsertUploadedFileBuffer(file, buffer) {
  let b2Key = file.b2Key || "";
  let storageProvider = "local";
  if (isB2Configured()) {
    try {
      const targetKey = buildB2ObjectKey(file.scope, file.id, file.fileName);
      const uploaded = await uploadBufferToB2(targetKey, buffer, file.mimeType);
      if (uploaded?.ok) {
        b2Key = uploaded.key;
        storageProvider = "b2";
      }
    } catch (err) {
      console.warn(
        "[B2] Buferin Backblaze B2-y\u0259 y\xFCkl\u0259nm\u0259si al\u0131nmad\u0131, yerli diskd\u0259 saxlan\u0131ld\u0131:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  if (storageProvider === "local") {
    const diskPath = getUploadFilePath(file.id);
    if (!diskPath) {
      throw new Error("Invalid file identifier.");
    }
    if (!fs2.existsSync(UPLOADS_DIR)) {
      fs2.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    fs2.writeFileSync(diskPath, buffer);
  }
  const data = getStore();
  data.uploadedFiles[file.id] = clone({
    ...file,
    b2Key,
    storageProvider,
    dataBase64: ""
  });
  persistStore();
}
async function dbGetUploadedFileById(id) {
  const found = getStore().uploadedFiles[id];
  return found ? clone(found) : null;
}
async function dbGetUploadedFilePayload(id) {
  const found = getStore().uploadedFiles[id];
  if (!found) return null;
  const diskPath = getUploadFilePath(id);
  if (diskPath && fs2.existsSync(diskPath)) {
    return {
      file: clone(found),
      buffer: fs2.readFileSync(diskPath)
    };
  }
  if (found.dataBase64) {
    return {
      file: clone(found),
      buffer: Buffer.from(found.dataBase64, "base64")
    };
  }
  if (found.b2Key) {
    const MAX_PAYLOAD_BUFFER_BYTES = 200 * 1024 * 1024;
    try {
      const b2Res = await getB2ObjectStream(found.b2Key);
      if (b2Res) {
        const chunks = [];
        let totalBytes = 0;
        for await (const chunk of b2Res.stream) {
          const bufChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += bufChunk.length;
          if (totalBytes > MAX_PAYLOAD_BUFFER_BYTES) {
            b2Res.stream.destroy();
            throw new Error("Fayl \xF6l\xE7\xFCs\xFC maksimum 200 MB ola bil\u0259r.");
          }
          chunks.push(bufChunk);
        }
        return {
          file: clone(found),
          buffer: Buffer.concat(chunks)
        };
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes("maksimum")) {
        throw err;
      }
      console.warn(
        "[B2] Fayl m\u0259zmunu Backblaze B2-d\u0259n oxunmad\u0131:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  return {
    file: clone(found),
    buffer: Buffer.alloc(0)
  };
}
async function dbUpsertHomeworkSubmission(params) {
  const data = getStore();
  const existingIdx = data.state.homeworkSubmissions.findIndex(
    (s) => s.homeworkId === params.homeworkId && s.studentId === params.studentId
  );
  const subId = existingIdx >= 0 ? data.state.homeworkSubmissions[existingIdx].id : `hwsub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const submission = {
    id: subId,
    homeworkId: params.homeworkId,
    studentId: params.studentId,
    studentName: params.studentName,
    classId: params.classId,
    fileId: params.fileId,
    fileName: params.fileName,
    mimeType: params.mimeType,
    sizeBytes: params.sizeBytes,
    studentNote: params.studentNote || void 0,
    submittedAt: params.submittedAt,
    status: "T\u0259hvil verilib",
    grade: null,
    teacherFeedback: void 0,
    reviewedBy: void 0,
    reviewedAt: void 0
  };
  if (existingIdx >= 0) {
    data.state.homeworkSubmissions[existingIdx] = clone(submission);
  } else {
    data.state.homeworkSubmissions.unshift(clone(submission));
  }
  const hw = data.state.homeworks.find((h) => h.id === params.homeworkId);
  let completedByStudentIds = hw?.completedByStudentIds || [];
  if (hw && !completedByStudentIds.includes(params.studentId)) {
    completedByStudentIds = [...completedByStudentIds, params.studentId];
    hw.completedByStudentIds = completedByStudentIds;
  }
  persistStore();
  return { submission, completedByStudentIds: [...completedByStudentIds] };
}
async function dbGetHomeworkSubmissionById(id) {
  const found = getStore().state.homeworkSubmissions.find((s) => s.id === id);
  return found ? clone(found) : null;
}
async function dbReviewHomeworkSubmission(params) {
  const data = getStore();
  const sub = data.state.homeworkSubmissions.find((s) => s.id === params.id);
  if (sub) {
    sub.status = params.status;
    sub.grade = params.grade;
    sub.teacherFeedback = params.teacherFeedback;
    sub.reviewedBy = params.reviewedBy;
    sub.reviewedAt = params.reviewedAt;
  }
  const notif = {
    id: `not_hwrev_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    targetRole: "student",
    targetUserId: params.studentId,
    title: `Ev tap\u015F\u0131r\u0131\u011F\u0131 yoxlan\u0131ld\u0131: ${params.status}`,
    message: `"${params.homeworkTitle}" \xFCzr\u0259 i\u015Finiz ${params.reviewedBy} t\u0259r\u0259find\u0259n yoxlan\u0131ld\u0131${params.grade !== null ? ` \xB7 Qiym\u0259t/Bal: ${params.grade}` : ""}${params.teacherFeedback ? ` \xB7 R\u0259y: ${params.teacherFeedback}` : ""}`,
    date: params.reviewedAt,
    read: false
  };
  await dbInsertNotifications([notif]);
  persistStore();
  return { notification: notif };
}
function dbStartAssessmentLock(userId, quizId, title, durationMinutes) {
  const data = getStore();
  const safeDuration = Math.min(240, Math.max(5, Number(durationMinutes) || 15));
  const now = Date.now();
  data.activeAssessments[userId] = {
    quizId,
    title,
    startedAtMs: now,
    expiresAtMs: now + (safeDuration + 2) * 60 * 1e3
  };
  persistStore();
}
function dbClearAssessmentLock(userId, quizId) {
  const data = getStore();
  const current = data.activeAssessments[userId];
  if (!current) return;
  if (!quizId || current.quizId === quizId) {
    delete data.activeAssessments[userId];
    persistStore();
  }
}
function dbGetActiveAssessmentLock(userId) {
  const data = getStore();
  const entry = data.activeAssessments[userId];
  if (!entry) return { active: false };
  if (Date.now() > entry.expiresAtMs) {
    delete data.activeAssessments[userId];
    persistStore();
    return { active: false };
  }
  return { active: true, quizId: entry.quizId, title: entry.title };
}
async function buildAnonymizedMindAiContext(user) {
  const data = getStore();
  const s = data.state;
  if (user.role === "student") {
    const cls = s.classes.find((c) => c.id === user.classId);
    const subjectSet = Array.from(
      /* @__PURE__ */ new Set([
        ...s.timetables.filter((tt) => tt.classId === user.classId).map((tt) => tt.subject),
        ...s.homeworks.filter((h) => h.classId === user.classId).map((h) => h.subject)
      ])
    ).slice(0, 12);
    const pendingHwCount = s.homeworks.filter(
      (h) => h.classId === user.classId && !h.completedByStudentIds.includes(user.id)
    ).length;
    const upcomingExCount = s.exams.filter((e) => e.classId === user.classId).length;
    return `Rol: \u015Eagird, Sinif s\u0259viyy\u0259si: ${cls ? `${cls.gradeLevel}-ci sinif (${cls.section} b\xF6lm\u0259si)` : "\xDCmumi"}. F\u0259nl\u0259r: ${subjectSet.join(", ") || "\xDCmumi"}. G\xF6zl\u0259y\u0259n tap\u015F\u0131r\u0131q say\u0131: ${pendingHwCount}. Planla\u015Fd\u0131r\u0131lm\u0131\u015F qiym\u0259tl\u0259ndirm\u0259 say\u0131: ${upcomingExCount}.`;
  }
  if (user.role === "teacher") {
    const scopedClasses = new Set(user.teachingClassIds || []);
    if (user.homeroomClassId) scopedClasses.add(user.homeroomClassId);
    const myClassesCount = scopedClasses.size || s.classes.length;
    const myQuizzesCount = s.quizzes.filter((q) => q.createdByTeacherId === user.id).length;
    return `Rol: M\xFC\u0259llim, F\u0259nn sah\u0259si: ${user.subject || "\xDCmumi"}, T\u0259dris etdiyi sinif say\u0131: ${myClassesCount}, Haz\u0131rlanm\u0131\u015F test say\u0131: ${myQuizzesCount}.`;
  }
  if (user.role === "admin") {
    const sections = Array.from(new Set(s.classes.map((c) => c.section))).join(", ");
    return `Rol: Direktor/\u0130nzibat\xE7\u0131. Aktiv sinif say\u0131: ${s.classes.length} (B\xF6lm\u0259l\u0259r: ${sections || "Az"}), D\u0259rc olunmu\u015F x\u0259b\u0259r/elan say\u0131: ${s.news.length}.`;
  }
  const childIdSet = new Set(user.childIds || []);
  s.users.forEach((u) => {
    if (u.role === "student" && u.parentId === user.id) childIdSet.add(u.id);
  });
  const childClasses = s.users.filter((u) => childIdSet.has(u.id)).map((ch) => s.classes.find((c) => c.id === ch.classId)).filter((c) => Boolean(c));
  const levelSummary = Array.from(
    new Set(childClasses.map((c) => `${c.gradeLevel}-ci sinif (${c.section})`))
  ).join(", ");
  return `Rol: Valideyn. \xD6vlad say\u0131: ${childIdSet.size}, Sinif s\u0259viyy\u0259si: ${levelSummary || "\xDCmumi"}.`;
}
async function getSensitiveTermsForUser(user) {
  const data = getStore();
  const terms = /* @__PURE__ */ new Set();
  const addUserTerms = (u) => {
    if (!u) return;
    if (u.fullName && u.fullName.trim().length >= 3) terms.add(u.fullName.trim());
    if (u.email && u.email.trim().length >= 5) terms.add(u.email.trim());
    if (u.phone && u.phone.trim().length >= 6) terms.add(u.phone.trim());
  };
  addUserTerms(user);
  if (user.role === "parent") {
    const childIds = new Set(user.childIds || []);
    data.state.users.forEach((u) => {
      if (childIds.has(u.id) || u.parentId === user.id) addUserTerms(u);
    });
  } else if (user.role === "student" && user.classId) {
    data.state.users.forEach((u) => {
      if (u.classId === user.classId) addUserTerms(u);
    });
  }
  return Array.from(terms);
}

// src/middleware/auth.ts
import crypto3 from "crypto";
var EPHEMERAL_SECRET = crypto3.randomBytes(32).toString("hex");
var configuredSessionSecret = (process.env["SESSION_SECRET"] || "").trim();
if (!configuredSessionSecret || configuredSessionSecret.length < 32) {
  console.warn(
    "[SECURITY WARNING] SESSION_SECRET t\u0259yin olunmay\u0131b v\u0259 ya 32 simvoldan q\u0131sad\u0131r. M\xFCv\u0259qq\u0259ti yadda\u015F a\xE7ar\u0131 istifad\u0259 olunur \u2014 server restart\u0131nda m\xF6vcud sessiyalar s\u0131f\u0131rlanacaq. Pilotdan \u0259vv\u0259l SESSION_SECRET t\u0259yin edin."
  );
}
var getSessionSecret = () => configuredSessionSecret.length >= 32 ? configuredSessionSecret : EPHEMERAL_SECRET;
function signPortalSessionToken(payload) {
  const exp = Date.now() + 1e3 * 60 * 60 * 24 * 7;
  const data = Buffer.from(JSON.stringify({ ...payload, exp }), "utf8").toString("base64url");
  const sig = crypto3.createHmac("sha256", getSessionSecret()).update(data).digest("base64url");
  return `thfl.${data}.${sig}`;
}
function verifyPortalSessionToken(token) {
  if (!token.startsWith("thfl.")) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [, data, sig] = parts;
  const expectedSig = crypto3.createHmac("sha256", getSessionSecret()).update(data).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto3.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return {
      uid: `portal:${parsed.schoolUserId}`,
      email: parsed.email,
      schoolUserId: parsed.schoolUserId,
      role: parsed.role,
      provider: "portal"
    };
  } catch {
    return null;
  }
}
async function verifyBearerToken(token) {
  const trimmed = token.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("thfl.")) {
    const verified = verifyPortalSessionToken(trimmed);
    return verified ? { verified } : null;
  }
  return null;
}
async function resolveBearerUser(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  return verifyBearerToken(authHeader.slice("Bearer ".length));
}
async function resolveSchoolUserFromVerified(verified) {
  if (verified.provider === "portal" && verified.schoolUserId) {
    return getSchoolUserById(verified.schoolUserId);
  }
  return null;
}
async function resolveSchoolUserFromToken(token) {
  const resolved = await verifyBearerToken(token);
  if (!resolved) return null;
  return resolveSchoolUserFromVerified(resolved.verified);
}
var requireAuth = async (req, res, next) => {
  const resolved = await resolveBearerUser(req);
  if (!resolved) {
    res.status(401).json({ error: "Unauthorized: Valid sign-in required." });
    return;
  }
  try {
    const { verified } = resolved;
    const schoolUser = await resolveSchoolUserFromVerified(verified);
    if (!schoolUser) {
      res.status(401).json({ error: "Unauthorized: Account no longer active." });
      return;
    }
    req.verifiedUser = {
      ...verified,
      schoolUserId: schoolUser.id,
      role: schoolUser.role
    };
    req.schoolUser = schoolUser;
    next();
  } catch (err) {
    console.error("Auth resolution error:", err);
    res.status(500).json({ error: "Authentication verification failed." });
  }
};
var requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.schoolUser || !allowedRoles.includes(req.schoolUser.role)) {
      res.status(403).json({ error: "Forbidden: Insufficient permissions." });
      return;
    }
    next();
  };
};

// src/utils/sanitize.ts
var CONTROL_CHARS_SINGLELINE_RE = /[\u0000-\u001F\u007F]/g;
var CONTROL_CHARS_MULTILINE_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
var SCRIPT_STYLE_BLOCK_RE = /<\s*(script|style|iframe|object|embed|svg)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
var HTML_TAG_RE = /<\/?[a-zA-Z!/?][^>]*>/g;
var DANGEROUS_URI_SCHEME_RE = /\b(javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;
var INLINE_EVENT_HANDLER_RE = /\bon[a-z]+\s*=/gi;
function sanitizePlainText(input, options = {}) {
  if (typeof input !== "string") return "";
  const { maxLength = 2e3, multiline = false } = options;
  let clean = input.replace(SCRIPT_STYLE_BLOCK_RE, "").replace(HTML_TAG_RE, "").replace(DANGEROUS_URI_SCHEME_RE, "").replace(INLINE_EVENT_HANDLER_RE, "");
  clean = multiline ? clean.replace(CONTROL_CHARS_MULTILINE_RE, "") : clean.replace(CONTROL_CHARS_SINGLELINE_RE, " ");
  clean = multiline ? clean.replace(/\r\n/g, "\n").replace(/[ \t]{2,}/g, " ").trim() : clean.replace(/\s+/g, " ").trim();
  if (maxLength > 0 && clean.length > maxLength) {
    clean = clean.slice(0, maxLength);
  }
  return clean;
}
function sanitizeSafeImageUrl(url) {
  if (typeof url !== "string") return void 0;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1e3) return void 0;
  if (/^\/api\/public\/files\/[a-zA-Z0-9_-]{1,128}$/.test(trimmed)) {
    return trimmed;
  }
  if ((trimmed.startsWith("/src/assets/") || trimmed.startsWith("/assets/")) && !trimmed.includes("..") && !/[\s"'<>`]/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
    return void 0;
  } catch {
    return void 0;
  }
}
function sanitizeSafeExternalUrl(url) {
  if (typeof url !== "string") return void 0;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1e3 || /[\s"'<>`\u0000-\u001F\u007F]/.test(trimmed)) {
    return void 0;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return void 0;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1" || host === "[::1]" || host.startsWith("169.254.") || host.startsWith("10.") || host.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
      return void 0;
    }
    return parsed.toString();
  } catch {
    return void 0;
  }
}
function isValidEmail(email) {
  if (typeof email !== "string") return false;
  const trimmed = email.trim().toLowerCase();
  if (trimmed.length < 5 || trimmed.length > 160) return false;
  return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(trimmed);
}
function isValidIsoDate(dateStr) {
  if (typeof dateStr !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = /* @__PURE__ */ new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(d.getTime());
}
function isValidId(id) {
  if (typeof id !== "string") return false;
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

// src/utils/grading.ts
function scoreToFivePointGrade(score) {
  if (score <= 30) return 2;
  if (score <= 60) return 3;
  if (score <= 80) return 4;
  return 5;
}

// src/utils/docxQuizParser.ts
import mammoth from "mammoth";
import { extractTextItems } from "unpdf";
var LETTER_TO_INDEX = {
  A: 0,
  \u0410: 0,
  // Cyrillic A
  B: 1,
  \u0412: 1,
  // Cyrillic Ve
  C: 2,
  \u0421: 2,
  // Cyrillic Es
  D: 3,
  E: 4
};
function normalizeOptionLetter(raw) {
  const upper = raw.trim().toUpperCase();
  return upper in LETTER_TO_INDEX ? LETTER_TO_INDEX[upper] : null;
}
function splitInlineOptions(line) {
  const regex = /(?:^|\s)(\*?[A-Ea-eАВС]\s*[).])\s*/g;
  const matches = Array.from(line.matchAll(regex));
  if (matches.length < 2) return null;
  const items = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index ?? line.length : line.length;
    const prefix = m[1];
    const starredPrefix = prefix.includes("*");
    const letterMatch = prefix.match(/[A-Ea-eАВС]/);
    if (!letterMatch) continue;
    let body = line.slice(start, end).trim();
    const starredSuffix = /(?:\*|✓|\(düzgün\)|\(doğru\))$/i.test(body);
    body = body.replace(/(?:\*|✓|\(düzgün\)|\(doğru\))$/i, "").trim();
    items.push({
      letter: letterMatch[0],
      body,
      starred: starredPrefix || starredSuffix
    });
  }
  return items.length >= 2 ? items : null;
}
function parseAnswerKeyBlock(lines) {
  const keyMap = /* @__PURE__ */ new Map();
  const joined = lines.join("\n");
  const keyStartMatch = joined.match(/(?:cavablar|düzgün cavablar|answer key|ответы)\s*[:\-]?\s*([\s\S]+)$/i);
  const target = keyStartMatch ? keyStartMatch[1] : "";
  if (!target) return keyMap;
  const pairRegex = /(\d{1,3})\s*[\-.:)]\s*([A-Ea-eАВС])/g;
  for (const m of target.matchAll(pairRegex)) {
    const qNum = Number(m[1]);
    if (Number.isInteger(qNum) && qNum > 0) {
      keyMap.set(qNum, m[2].toUpperCase());
    }
  }
  return keyMap;
}
async function extractTextFromPdfBuffer(buffer) {
  const data = Uint8Array.from(buffer);
  const { items: pages } = await extractTextItems(data);
  const pageTexts = [];
  for (const pageItems of pages) {
    if (!pageItems || pageItems.length === 0) continue;
    const sorted = [...pageItems].filter((it) => typeof it.str === "string").sort((a, b) => {
      if (Math.abs(b.y - a.y) > 3.5) return b.y - a.y;
      return a.x - b.x;
    });
    const lines = [];
    let currentLine = [];
    let currentY = null;
    const flushLine = () => {
      if (currentLine.length === 0) return;
      currentLine.sort((a, b) => a.x - b.x);
      let lineStr = "";
      let prevRight = -Infinity;
      for (const item of currentLine) {
        const text = item.str;
        if (!text) continue;
        if (lineStr.length > 0 && item.x - prevRight > Math.max(1.5, (item.fontSize || 10) * 0.18)) {
          lineStr += " ";
        }
        lineStr += text;
        prevRight = Math.max(prevRight, item.x + (item.width || 0));
      }
      const trimmed = lineStr.replace(/\s+/g, " ").trim();
      if (trimmed) lines.push(trimmed);
      currentLine = [];
    };
    for (const item of sorted) {
      if (!item.str.trim() && !item.hasEOL) continue;
      if (currentY === null || Math.abs(item.y - currentY) > 3.5) {
        flushLine();
        currentY = item.y;
      }
      if (item.str) currentLine.push(item);
      if (item.hasEOL) {
        flushLine();
        currentY = null;
      }
    }
    flushLine();
    if (lines.length > 0) {
      pageTexts.push(lines.join("\n"));
    }
  }
  return pageTexts.join("\n");
}
function parseQuizTextToQuestions(rawTextInput, sourceType) {
  const rawText = rawTextInput.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = rawText.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
  const answerKeyByNumber = parseAnswerKeyBlock(lines);
  const warnings = [];
  if (sourceType === "pdf" && lines.length === 0) {
    warnings.push(
      "PDF fayl\u0131nda se\xE7il\u0259 bil\u0259n m\u0259tn tap\u0131lmad\u0131 (skan olunmu\u015F \u015F\u0259kil PDF ola bil\u0259r). Fayl test\u0259 \u0259lav\u0259 olundu \u2014 suallar\u0131 a\u015Fa\u011F\u0131da \u0259l il\u0259 \u0259lav\u0259 ed\u0259 bil\u0259rsiniz."
    );
    return {
      questions: [],
      rawTextPreview: "",
      warnings
    };
  }
  const drafts = [];
  let current = null;
  const flushCurrent = () => {
    if (current && current.text.trim()) {
      drafts.push(current);
    }
    current = null;
  };
  for (const line of lines) {
    if (drafts.length > 0 && /^(?:cavablar|düzgün cavablar|answer key|ответы)\s*[:\-]?/i.test(line)) {
      flushCurrent();
      break;
    }
    const qMatch = line.match(/^(?:sual\s*|question\s*|вопрос\s*)?(\d{1,3})\s*[.)\-:]\s+(.+)$/i);
    if (qMatch) {
      const num = Number(qMatch[1]);
      let qBody = qMatch[2].trim();
      const isExplicitOpen = /(?:\[açıq\]|\(açıq(?:\s*sual)?\)|açıq\s*sual\s*:|^\[open\])/i.test(qBody);
      qBody = qBody.replace(/(?:\[açıq\]|\(açıq(?:\s*sual)?\)|açıq\s*sual\s*:|\[open\])/gi, "").trim();
      let points = 1;
      const ptsMatch = qBody.match(/[\[(](\d{1,2})\s*bal[\])]/i);
      if (ptsMatch) {
        points = Math.min(20, Math.max(1, Number(ptsMatch[1]) || 1));
        qBody = qBody.replace(ptsMatch[0], "").trim();
      }
      flushCurrent();
      current = {
        qNum: num,
        text: qBody,
        isExplicitOpen,
        options: [],
        correctIndex: -1,
        expectedAnswer: "",
        explanation: "",
        points
      };
      continue;
    }
    if (!current) {
      if (/^(?:\[açıq\]|açıq\s*sual\s*:)/i.test(line)) {
        const cleaned = line.replace(/^(?:\[açıq\]|açıq\s*sual\s*:)/i, "").trim();
        if (cleaned) {
          current = {
            qNum: null,
            text: cleaned,
            isExplicitOpen: true,
            options: [],
            correctIndex: -1,
            expectedAnswer: "",
            explanation: "",
            points: 1
          };
        }
      }
      continue;
    }
    const expMatch = line.match(/^(?:izah|şərh|explanation|пояснение)\s*[:\-]\s*(.+)$/i);
    if (expMatch) {
      current.explanation = expMatch[1].trim();
      continue;
    }
    const ansMatch = line.match(/^(?:düzgün\s*cavab|doğru\s*cavab|cavab|answer|ответ)\s*[:\-]\s*(.+)$/i);
    if (ansMatch) {
      const val = ansMatch[1].trim();
      const singleLetter = val.match(/^([A-Ea-eАВС])(?:\s*[).])?$/);
      if (singleLetter) {
        const idx = normalizeOptionLetter(singleLetter[1]);
        if (idx !== null) current.correctIndex = idx;
      } else {
        current.expectedAnswer = val;
      }
      continue;
    }
    const inlineOpts = splitInlineOptions(line);
    if (inlineOpts) {
      for (const opt of inlineOpts) {
        const optIdx = current.options.length;
        if (opt.starred && current.correctIndex < 0) {
          current.correctIndex = optIdx;
        }
        current.options.push(opt.body);
      }
      continue;
    }
    const optMatch = line.match(/^(\*?)\s*([A-Ea-eАВС])\s*[).]\s*(.+)$/);
    if (optMatch) {
      const starredPrefix = optMatch[1] === "*";
      let optText = optMatch[3].trim();
      const starredSuffix = /(?:\*|✓|\(düzgün\)|\(doğru\))$/i.test(optText);
      optText = optText.replace(/(?:\*|✓|\(düzgün\)|\(doğru\))$/i, "").trim();
      const optIdx = current.options.length;
      if ((starredPrefix || starredSuffix) && current.correctIndex < 0) {
        current.correctIndex = optIdx;
      }
      current.options.push(optText);
      continue;
    }
    if (current.options.length === 0 && !current.expectedAnswer) {
      current.text = `${current.text} ${line}`.trim();
    }
  }
  flushCurrent();
  const idPrefix = sourceType === "pdf" ? "q_pdf" : "q_docx";
  const questions = drafts.slice(0, 60).map((d, idx) => {
    const cleanText = sanitizePlainText(d.text, { maxLength: 1e3, multiline: true });
    const cleanOpts = d.options.slice(0, 6).map((o) => sanitizePlainText(o, { maxLength: 300 })).filter(Boolean);
    const isOpen = d.isExplicitOpen || cleanOpts.length < 2;
    if (isOpen) {
      return {
        id: `${idPrefix}_${Date.now()}_${idx}`,
        type: "open",
        text: cleanText,
        options: [],
        correctIndex: -1,
        expectedAnswer: sanitizePlainText(d.expectedAnswer, { maxLength: 1e3, multiline: true }) || void 0,
        points: d.points || 1,
        explanation: sanitizePlainText(d.explanation, { maxLength: 600, multiline: true }) || void 0
      };
    }
    let resolvedCorrect = d.correctIndex;
    if (resolvedCorrect < 0 && d.qNum !== null && answerKeyByNumber.has(d.qNum)) {
      const letterIdx = normalizeOptionLetter(answerKeyByNumber.get(d.qNum));
      if (letterIdx !== null) resolvedCorrect = letterIdx;
    }
    if (resolvedCorrect < 0 || resolvedCorrect >= cleanOpts.length) {
      resolvedCorrect = 0;
    }
    return {
      id: `${idPrefix}_${Date.now()}_${idx}`,
      type: "mcq",
      text: cleanText,
      options: cleanOpts,
      correctIndex: resolvedCorrect,
      points: d.points || 1,
      explanation: sanitizePlainText(d.explanation, { maxLength: 600, multiline: true }) || void 0
    };
  });
  if (questions.length === 0) {
    warnings.push(
      "Faylda n\xF6mr\u0259l\u0259nmi\u015F sual strukturu (m\u0259s: 1. Sual ... A) ... B) ...) tap\u0131lmad\u0131. Fayl s\u0259n\u0259d kimi test\u0259 \u0259lav\u0259 olundu \u2014 ist\u0259s\u0259niz a\u015Fa\u011F\u0131da suallar\u0131 \u0259l il\u0259 v\u0259 ya a\xE7\u0131q sual kimi \u0259lav\u0259 ed\u0259 bil\u0259rsiniz."
    );
  }
  return {
    questions,
    rawTextPreview: sanitizePlainText(rawText, { maxLength: 4e3, multiline: true }),
    warnings
  };
}
async function parseDocxQuizBuffer(buffer) {
  if (buffer.length < 4 || buffer[0] !== 80 || buffer[1] !== 75) {
    throw new Error("Fayl d\xFCzg\xFCn Word (.docx) format\u0131nda deyil.");
  }
  const extracted = await mammoth.extractRawText({ buffer });
  return parseQuizTextToQuestions(extracted.value || "", "docx");
}
async function parsePdfQuizBuffer(buffer) {
  const headerSlice = buffer.subarray(0, Math.min(buffer.length, 1024));
  if (buffer.length < 5 || !headerSlice.includes(Buffer.from("%PDF-"))) {
    throw new Error("Fayl d\xFCzg\xFCn PDF (.pdf) format\u0131nda deyil.");
  }
  const rawText = await extractTextFromPdfBuffer(buffer);
  return parseQuizTextToQuestions(rawText, "pdf");
}
async function parseQuizDocumentBuffer(buffer, fileName) {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) {
    return parsePdfQuizBuffer(buffer);
  }
  return parseDocxQuizBuffer(buffer);
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var PORT = Number(process.env.PORT) || 7860;
var isProd = process.env.NODE_ENV === "production";
function getTodayStr() {
  const now = /* @__PURE__ */ new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function getNowDateTimeStr() {
  const now = /* @__PURE__ */ new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `${getTodayStr()} ${h}:${min}`;
}
var MEDAL_POINTS = {
  Q\u0131z\u0131l: 50,
  G\u00FCm\u00FC\u015F: 35,
  B\u00FCr\u00FCnc: 20,
  F\u0259rql\u0259nm\u0259: 10
};
function parseAllowedOrigins() {
  const allowed = /* @__PURE__ */ new Set();
  const rawList = [process.env.APP_URL, process.env.ALLOWED_ORIGINS].filter(Boolean).join(",").split(",").map((s) => s.trim()).filter(Boolean);
  for (const item of rawList) {
    try {
      const parsed = new URL(item);
      if (parsed.protocol === "https:" || !isProd && parsed.protocol === "http:") {
        allowed.add(parsed.origin);
      }
    } catch {
    }
  }
  return allowed;
}
function isOriginAllowed(origin, hostHeader, allowedOrigins, forwardedHostHeader) {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const hosts = [
      hostHeader,
      typeof forwardedHostHeader === "string" ? forwardedHostHeader.split(",")[0]?.trim() : Array.isArray(forwardedHostHeader) ? forwardedHostHeader[0]?.trim() : void 0
    ].filter((h) => Boolean(h));
    if (hosts.some((h) => parsed.host === h)) {
      return isProd ? parsed.protocol === "https:" : true;
    }
    if (allowedOrigins.has(parsed.origin)) {
      return true;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (parsed.protocol === "https:" && (hostname === "ai.studio" || hostname.endsWith(".ai.studio") || hostname === "run.app" || hostname.endsWith(".run.app"))) {
      return true;
    }
    if (!isProd && (hostname === "localhost" || hostname === "127.0.0.1")) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
function safePinEqual(submitted, expected) {
  const a = crypto4.createHash("sha256").update(submitted.trim()).digest();
  const b = crypto4.createHash("sha256").update(expected.trim()).digest();
  return crypto4.timingSafeEqual(a, b);
}
function canTeacherAccessClass(user, classId) {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.role !== "teacher") return false;
  const scoped = new Set(user.teachingClassIds || []);
  if (user.homeroomClassId) scoped.add(user.homeroomClassId);
  if (scoped.size === 0) return true;
  return scoped.has(classId);
}
function createRateLimiter(maxRequests, windowMs) {
  const hits = /* @__PURE__ */ new Map();
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const record = hits.get(ip);
    if (!record || now > record.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      if (hits.size > 2e3) {
        for (const [k, v] of hits.entries()) {
          if (now > v.resetAt) hits.delete(k);
        }
      }
      next();
      return;
    }
    record.count += 1;
    if (record.count > maxRequests) {
      res.status(429).json({
        error: "\xC7ox sayda sor\u011Fu g\xF6nd\u0259rildi. Z\u0259hm\u0259t olmasa bir ne\xE7\u0259 d\u0259qiq\u0259d\u0259n sonra yenid\u0259n c\u0259hd edin."
      });
      return;
    }
    next();
  };
}
var MIND_AI_DAILY_LIMIT = 10;
var mindAiDailyUsage = /* @__PURE__ */ new Map();
function getMindAiRemainingForUser(userId) {
  const today = getTodayStr();
  const entry = mindAiDailyUsage.get(userId);
  if (!entry || entry.date !== today) return MIND_AI_DAILY_LIMIT;
  return Math.max(0, MIND_AI_DAILY_LIMIT - entry.count);
}
function consumeMindAiDailyQuota(userId) {
  const today = getTodayStr();
  if (mindAiDailyUsage.size > 5e3) {
    for (const [k, v] of mindAiDailyUsage.entries()) {
      if (v.date !== today) mindAiDailyUsage.delete(k);
    }
  }
  const existing = mindAiDailyUsage.get(userId);
  if (!existing || existing.date !== today) {
    mindAiDailyUsage.set(userId, { date: today, count: 1 });
    return { allowed: true, remaining: MIND_AI_DAILY_LIMIT - 1 };
  }
  if (existing.count >= MIND_AI_DAILY_LIMIT) {
    return { allowed: false, remaining: 0 };
  }
  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, MIND_AI_DAILY_LIMIT - existing.count) };
}
function scrubAiPrivacyData(text, sensitiveTerms = []) {
  let cleaned = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[e-po\xE7t gizl\u0259dildi]").replace(/(?:\+?\d[\d\s\-()]{6,}\d)/g, "[\u0259laq\u0259 gizl\u0259dildi]").replace(/\b(?:GPA|KSQ|BSQ|Yarımillik)\s*[:=]\s*[^\n.|;]+/gi, "[qiym\u0259t gizl\u0259dildi]");
  for (const term of sensitiveTerms) {
    const cleanTerm = term.trim();
    if (cleanTerm.length >= 3) {
      const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      cleaned = cleaned.replace(new RegExp(escaped, "gi"), "[m\u0259xfi m\u0259lumat]");
    }
  }
  return cleaned;
}
async function createConfiguredApp() {
  await ensureSeeded();
  const app = express();
  const allowedOrigins = parseAllowedOrigins();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    if (isProd && req.path !== "/api/health" && req.headers["x-forwarded-proto"] === "http" && req.headers.host) {
      res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
      return;
    }
    next();
  });
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(self), microphone=(self), display-capture=(self), geolocation=()"
    );
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    const scriptEval = !isProd ? " 'unsafe-eval'" : "";
    res.setHeader(
      "Content-Security-Policy",
      `default-src 'self'; script-src 'self' 'unsafe-inline'${scriptEval}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; media-src 'self' blob: https:; connect-src 'self' https: wss: ws:; worker-src 'self'; manifest-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com https://huggingface.co https://*.hf.space;`
    );
    if (isProd) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    next();
  });
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      if (!isOriginAllowed(
        origin,
        req.headers.host,
        allowedOrigins,
        req.headers["x-forwarded-host"]
      )) {
        if (req.path.startsWith("/api")) {
          console.warn(
            `[CORS BLOCKED] method=${req.method} path=${req.path} origin=${origin} host=${req.headers.host || ""} forwardedHost=${String(req.headers["x-forwarded-host"] || "")}`
          );
          res.status(403).json({
            error: "Sor\u011Fu m\u0259nb\u0259yi (Origin) t\u0259hl\xFCk\u0259sizlik siyas\u0259ti t\u0259r\u0259find\u0259n q\u0259bul edilm\u0259di.",
            code: "ORIGIN_NOT_ALLOWED"
          });
          return;
        }
      } else {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
        res.setHeader(
          "Access-Control-Allow-Headers",
          "Content-Type,Authorization,X-File-Name,X-File-Mime,X-File-Scope"
        );
      }
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });
  const pocketBaseTarget = getPocketBaseUrl();
  const handlePbProxyError = (_err, _req, res) => {
    if ("writeHead" in res && !res.headersSent) {
      res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          error: "PocketBase serveri (127.0.0.1:8090) haz\u0131rda \u0259l\xE7atan deyil."
        })
      );
    }
  };
  app.use(
    createProxyMiddleware({
      target: pocketBaseTarget,
      changeOrigin: true,
      pathFilter: [
        "/_",
        "/api/collections/_superusers",
        "/api/collections",
        "/api/admins",
        "/api/settings",
        "/api/logs",
        "/api/backups",
        "/api/realtime"
      ],
      on: { error: handlePbProxyError }
    })
  );
  app.use(
    createProxyMiddleware({
      target: pocketBaseTarget,
      changeOrigin: true,
      pathFilter: "/api/pb",
      pathRewrite: { "^/api/pb": "/api" },
      on: { error: handlePbProxyError }
    })
  );
  app.use(compression({ level: 3, threshold: 2048 }));
  app.use(express.json({ limit: "10mb" }));
  const loginRateLimiter = createRateLimiter(20, 5 * 60 * 1e3);
  const demoRateLimiter = createRateLimiter(30, 5 * 60 * 1e3);
  const pinRateLimiter = createRateLimiter(25, 5 * 60 * 1e3);
  const aiRateLimiter = createRateLimiter(35, 5 * 60 * 1e3);
  const feedbackRateLimiter = createRateLimiter(10, 10 * 60 * 1e3);
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.get("/api/public/bootstrap", async (_req, res) => {
    try {
      const json = await loadPublicSchoolSnapshotJson();
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.send(json);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed loading public data.";
      res.status(500).json({ error: message });
    }
  });
  app.post("/api/auth/login", loginRateLimiter, async (req, res) => {
    try {
      const { email, password } = req.body || {};
      const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
      if (!normalizedEmail || !password || !isValidEmail(normalizedEmail)) {
        console.info(
          `[AUTH] Login rejected reason=invalid_input email=${normalizedEmail || "(empty)"} hasPassword=${Boolean(password)}`
        );
        res.status(400).json({
          error: "Ke\xE7\u0259rli e-po\xE7t \xFCnvan\u0131 v\u0259 \u015Fifr\u0259 daxil edin.",
          code: "INVALID_INPUT"
        });
        return;
      }
      const authResult = await authenticatePortalUserDetailed(normalizedEmail, password);
      if (!authResult.ok) {
        const failure = authResult;
        console.info(
          `[AUTH] Login rejected reason=${failure.reason} email=${failure.email} userId=${failure.userId || "none"} role=${failure.role || "none"}`
        );
        if (failure.reason === "user_archived") {
          res.status(403).json({
            error: "Bu hesab deaktiv edilib (arxivl\u0259\u015Fdirilib). Direktorla \u0259laq\u0259 saxlay\u0131n.",
            code: "USER_ARCHIVED"
          });
          return;
        }
        if (failure.reason === "user_not_found") {
          res.status(401).json({
            error: "Bu e-po\xE7t \xFCnvan\u0131 il\u0259 qeydiyyatl\u0131 hesab tap\u0131lmad\u0131.",
            code: "USER_NOT_FOUND"
          });
          return;
        }
        if (failure.reason === "missing_password_hash") {
          res.status(401).json({
            error: "Bu hesab \xFC\xE7\xFCn \u015Fifr\u0259 t\u0259yin edilm\u0259yib. Direktorla \u0259laq\u0259 saxlay\u0131n.",
            code: "MISSING_PASSWORD_HASH"
          });
          return;
        }
        res.status(401).json({
          error: "Daxil etdiyiniz \u015Fifr\u0259 yanl\u0131\u015Fd\u0131r.",
          code: "PASSWORD_MISMATCH"
        });
        return;
      }
      const user = authResult.user;
      const token = signPortalSessionToken({
        schoolUserId: user.id,
        email: user.email,
        role: user.role
      });
      const state = await loadScopedSchoolStateForUser(user);
      res.json({ token, user, state });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Giri\u015F zaman\u0131 x\u0259ta ba\u015F verdi.";
      console.error("[AUTH LOGIN ERROR]", err);
      res.status(500).json({ error: `Server giri\u015F x\u0259tas\u0131: ${message}` });
    }
  });
  app.post("/api/auth/demo", demoRateLimiter, async (req, res) => {
    try {
      const demoEnabled = process.env.ENABLE_DEMO_LOGIN === "true";
      if (!demoEnabled) {
        res.status(403).json({ error: "Demo giri\u015F bu m\xFChitd\u0259 deaktiv edilib." });
        return;
      }
      const { role } = req.body || {};
      const validRoles = ["admin", "teacher", "student", "parent"];
      if (!role || !validRoles.includes(role)) {
        res.status(400).json({ error: "Ke\xE7\u0259rli rol se\xE7ilm\u0259yib." });
        return;
      }
      const demoEmailMap = {
        admin: "direktor@147thfl.edu.az",
        teacher: "teacher@147thfl.edu.az",
        student: "student@147thfl.edu.az",
        parent: "parent@147thfl.edu.az"
      };
      const user = await getSchoolUserByRoleOrEmail(role, demoEmailMap[role]);
      if (!user) {
        res.status(404).json({ error: "Demo hesab\u0131 tap\u0131lmad\u0131." });
        return;
      }
      const token = signPortalSessionToken({
        schoolUserId: user.id,
        email: user.email,
        role: user.role
      });
      const state = await loadScopedSchoolStateForUser(user);
      res.json({ token, user, state });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Demo giri\u015F zaman\u0131 x\u0259ta ba\u015F verdi.";
      res.status(500).json({ error: message });
    }
  });
  app.post("/api/auth/change-password", requireAuth, async (req, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
      if (req.schoolUser.role === "student") {
        res.status(403).json({
          error: "\u015Eagirdl\u0259rin \u015Fifr\u0259 d\u0259yi\u015Fm\u0259 h\xFCququ yoxdur. Z\u0259hm\u0259t olmasa valideyniniz\u0259 v\u0259 ya m\xFC\u0259lliminiz\u0259 m\xFCraci\u0259t edin."
        });
        return;
      }
      const body = req.body || {};
      const currentPass = typeof body.currentPassword === "string" ? body.currentPassword : "";
      const newPass = typeof body.newPassword === "string" ? body.newPassword.trim() : "";
      if (!currentPass) {
        res.status(400).json({ error: "Cari \u015Fifr\u0259ni daxil edin." });
        return;
      }
      if (newPass.length < 8) {
        res.status(400).json({ error: "Yeni \u015Fifr\u0259 \u0259n az\u0131 8 simvoldan ibar\u0259t olmal\u0131d\u0131r." });
        return;
      }
      const result = await dbChangeOwnPassword(req.schoolUser.id, currentPass, newPass);
      if (!result.ok) {
        res.status(400).json({ error: result.error || "\u015Eifr\u0259 d\u0259yi\u015Fdirilm\u0259di." });
        return;
      }
      await dbInsertAuditLog({
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: getNowDateTimeStr(),
        actorName: req.schoolUser.fullName,
        actorRole: req.schoolUser.role,
        actionType: "\u015Eifr\u0259 d\u0259yi\u015Fikliyi",
        targetSummary: `${req.schoolUser.fullName} (${req.schoolUser.email})`,
        details: "\u0130stifad\u0259\xE7i \xF6z hesab \u015Fifr\u0259sini yenil\u0259di."
      });
      res.json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "\u015Eifr\u0259 yenil\u0259nm\u0259di.";
      res.status(500).json({ error: message });
    }
  });
  app.get("/api/school/state", requireAuth, async (req, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
      const state = await loadScopedSchoolStateForUser(req.schoolUser);
      res.json({ user: req.schoolUser, state });
    } catch (err) {
      const message = err instanceof Error ? err.message : "M\u0259lumatlar y\xFCkl\u0259nm\u0259di.";
      res.status(500).json({ error: message });
    }
  });
  app.post(
    "/api/school/grades/daily",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const noteClean = sanitizePlainText(body.note, { maxLength: 240 });
        if (!isValidId(body.studentId) || !isValidId(body.classId) || !subjectClean || ![2, 3, 4, 5].includes(Number(body.value))) {
          res.status(400).json({ error: "Qiym\u0259t m\u0259lumatlar\u0131 tam v\u0259 ya d\xFCzg\xFCn deyil." });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId)) {
          res.status(403).json({ error: "Bu sinif \xFCzr\u0259 qiym\u0259t yazmaq icaz\u0259niz yoxdur." });
          return;
        }
        const student = await getSchoolUserById(body.studentId);
        if (!student || student.role !== "student") {
          res.status(404).json({ error: "\u015Eagird tap\u0131lmad\u0131." });
          return;
        }
        if (student.classId && student.classId !== body.classId) {
          res.status(400).json({ error: "\u015Eagird se\xE7ilmi\u015F sinf\u0259 aid deyil." });
          return;
        }
        const result = await dbAddDailyGradeAndNotify({
          studentId: body.studentId,
          classId: body.classId,
          subject: subjectClean,
          value: Number(body.value),
          note: noteClean || void 0,
          date: getTodayStr(),
          dateTime: getNowDateTimeStr()
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "M\xFC\u0259llim",
          actorRole: req.schoolUser?.role || "teacher",
          actionType: "G\xFCnd\u0259lik qiym\u0259t",
          targetSummary: `${student.fullName} \xB7 ${subjectClean}`,
          details: `Jurnala "${body.value}" qiym\u0259ti \u0259lav\u0259 edildi.`
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Qiym\u0259t yadda saxlan\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/grades/ksq-bsq",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        if (!isValidId(body.studentId) || !isValidId(body.classId) || !subjectClean || !Array.isArray(body.ksq)) {
          res.status(400).json({ error: "KSQ / BSQ m\u0259lumatlar\u0131 d\xFCzg\xFCn deyil." });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId)) {
          res.status(403).json({ error: "Bu sinif \xFCzr\u0259 KSQ/BSQ yenil\u0259m\u0259k icaz\u0259niz yoxdur." });
          return;
        }
        const student = await getSchoolUserById(body.studentId);
        if (!student || student.role !== "student") {
          res.status(404).json({ error: "\u015Eagird tap\u0131lmad\u0131." });
          return;
        }
        if (student.classId && student.classId !== body.classId) {
          res.status(400).json({ error: "\u015Eagird se\xE7ilmi\u015F sinf\u0259 aid deyil." });
          return;
        }
        const cleanKsq = body.ksq.slice(0, 12).map(Number).filter((n) => !Number.isNaN(n) && n >= 0 && n <= 100);
        const cleanBsq = body.bsq === null || body.bsq === void 0 ? null : Math.min(100, Math.max(0, Number(body.bsq)));
        const gradeRecord = await dbUpdateKsqBsqRecord({
          studentId: body.studentId,
          classId: body.classId,
          subject: subjectClean,
          ksq: cleanKsq,
          bsq: Number.isNaN(cleanBsq) ? null : cleanBsq
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "M\xFC\u0259llim",
          actorRole: req.schoolUser?.role || "teacher",
          actionType: "Qiym\u0259t yenil\u0259nm\u0259si",
          targetSummary: `${student.fullName} \xB7 ${subjectClean}`,
          details: `KSQ: [${cleanKsq.join(", ")}] \xB7 BSQ: ${gradeRecord.bsq ?? "\u2014"}`
        });
        res.json({ ok: true, gradeRecord });
      } catch (err) {
        const message = err instanceof Error ? err.message : "KSQ/BSQ yenil\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/attendance/batch",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        if (!isValidId(body.classId) || !isValidIsoDate(body.date) || !body.period || !subjectClean || !Array.isArray(body.entries)) {
          res.status(400).json({ error: "Davamiyy\u0259t m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId)) {
          res.status(403).json({ error: "Bu sinif \xFCzr\u0259 davamiyy\u0259t yazmaq icaz\u0259niz yoxdur." });
          return;
        }
        const validStatuses = ["present", "absent", "excused"];
        const added = body.entries.filter((e) => isValidId(e?.studentId) && validStatuses.includes(e.status)).slice(0, 60).map((e, idx) => ({
          id: `att_${Date.now()}_${idx}`,
          studentId: e.studentId,
          classId: body.classId,
          date: body.date,
          period: Math.min(10, Math.max(1, Number(body.period))),
          subject: subjectClean,
          status: e.status,
          reason: sanitizePlainText(e.reason, { maxLength: 200 }) || void 0
        }));
        await dbSaveAttendanceBatch(body.classId, body.date, Number(body.period), added);
        res.json({ ok: true, added });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Davamiyy\u0259t yadda saxlan\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/homeworks",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const titleClean = sanitizePlainText(body.title, { maxLength: 160 });
        const descClean = sanitizePlainText(body.description, { maxLength: 1e3, multiline: true });
        if (!isValidId(body.classId) || !subjectClean || !titleClean || !isValidIsoDate(body.dueDate)) {
          res.status(400).json({ error: "Ev tap\u015F\u0131r\u0131\u011F\u0131 m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId)) {
          res.status(403).json({ error: "Bu sinf\u0259 tap\u015F\u0131r\u0131q \u0259lav\u0259 etm\u0259k icaz\u0259niz yoxdur." });
          return;
        }
        let attachmentMeta;
        if (body.attachmentFileId) {
          if (!isValidId(body.attachmentFileId)) {
            res.status(400).json({ error: "\u018Flav\u0259 fayl identifikatoru d\xFCzg\xFCn deyil." });
            return;
          }
          const storedFile = await dbGetUploadedFileById(body.attachmentFileId);
          if (!storedFile) {
            res.status(404).json({ error: "\u018Flav\u0259 edil\u0259n fayl tap\u0131lmad\u0131." });
            return;
          }
          attachmentMeta = {
            attachmentFileId: storedFile.id,
            attachmentFileName: storedFile.fileName,
            attachmentMimeType: storedFile.mimeType,
            attachmentSizeBytes: storedFile.sizeBytes
          };
        }
        const hw = {
          id: `hw_${Date.now()}`,
          classId: body.classId,
          subject: subjectClean,
          title: titleClean,
          description: descClean || "D\u0259rslikd\u0259ki m\xF6vzunu t\u0259krar edin.",
          dueDate: body.dueDate,
          teacherName: req.schoolUser?.fullName || "M\xFC\u0259llim",
          completedByStudentIds: [],
          requiresFileSubmission: Boolean(body.requiresFileSubmission),
          ...attachmentMeta || {}
        };
        await dbInsertHomework(hw);
        const notifs = await dbBroadcastClassNotification({
          classId: hw.classId,
          title: `Yeni ev tap\u015F\u0131r\u0131\u011F\u0131: ${hw.subject}`,
          message: `"${hw.title}" \u2014 Son t\u0259hvil: ${hw.dueDate}`,
          dateTime: getNowDateTimeStr()
        });
        res.json({ ok: true, homework: hw, notifications: notifs });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Ev tap\u015F\u0131r\u0131\u011F\u0131 \u0259lav\u0259 edilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/homeworks/toggle",
    requireAuth,
    requireRole("student", "teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const targetStudentId = req.schoolUser?.role === "student" ? req.schoolUser.id : body.studentId || req.schoolUser?.id;
        if (!isValidId(body.homeworkId) || !isValidId(targetStudentId)) {
          res.status(400).json({ error: "Tap\u015F\u0131r\u0131q identifikatoru t\u0259l\u0259b olunur." });
          return;
        }
        const full = await loadFullSchoolState();
        const hw = full.homeworks.find((h) => h.id === body.homeworkId);
        if (!hw) {
          res.status(404).json({ error: "Ev tap\u015F\u0131r\u0131\u011F\u0131 tap\u0131lmad\u0131." });
          return;
        }
        if (req.schoolUser?.role === "student" && hw.classId !== req.schoolUser.classId) {
          res.status(403).json({ error: "Bu tap\u015F\u0131r\u0131q sizin sinf\u0259 aid deyil." });
          return;
        }
        if (req.schoolUser?.role === "teacher" && !canTeacherAccessClass(req.schoolUser, hw.classId)) {
          res.status(403).json({ error: "Bu sinfin tap\u015F\u0131r\u0131\u011F\u0131n\u0131 d\u0259yi\u015Fm\u0259k icaz\u0259niz yoxdur." });
          return;
        }
        if (req.schoolUser?.role !== "student") {
          const targetStudent = await getSchoolUserById(targetStudentId);
          if (!targetStudent || targetStudent.role !== "student" || targetStudent.classId !== hw.classId) {
            res.status(400).json({ error: "\u015Eagird bu ev tap\u015F\u0131r\u0131\u011F\u0131n\u0131n sinfin\u0259 aid deyil." });
            return;
          }
        }
        const completedByStudentIds = await dbToggleHomeworkForStudent(
          body.homeworkId,
          targetStudentId
        );
        res.json({ ok: true, completedByStudentIds });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Tap\u015F\u0131r\u0131q statusu yenil\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/homeworks/submit",
    requireAuth,
    requireRole("student", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        if (!req.schoolUser || !isValidId(body.homeworkId) || !isValidId(body.fileId)) {
          res.status(400).json({ error: "Ev tap\u015F\u0131r\u0131\u011F\u0131 v\u0259 y\xFCkl\u0259nmi\u015F fayl t\u0259l\u0259b olunur." });
          return;
        }
        const full = await loadFullSchoolState();
        const hw = full.homeworks.find((h) => h.id === body.homeworkId);
        if (!hw) {
          res.status(404).json({ error: "Ev tap\u015F\u0131r\u0131\u011F\u0131 tap\u0131lmad\u0131." });
          return;
        }
        if (req.schoolUser.role === "student" && hw.classId !== req.schoolUser.classId) {
          res.status(403).json({ error: "Bu tap\u015F\u0131r\u0131q sizin sinf\u0259 aid deyil." });
          return;
        }
        const storedFile = await dbGetUploadedFileById(body.fileId);
        if (!storedFile) {
          res.status(404).json({ error: "Y\xFCkl\u0259nmi\u015F fayl tap\u0131lmad\u0131." });
          return;
        }
        if (req.schoolUser.role === "student" && storedFile.uploadedByUserId !== req.schoolUser.id) {
          res.status(403).json({ error: "Bu fayla istifad\u0259 icaz\u0259niz yoxdur." });
          return;
        }
        const noteClean = sanitizePlainText(body.studentNote, { maxLength: 500, multiline: true });
        const result = await dbUpsertHomeworkSubmission({
          homeworkId: hw.id,
          studentId: req.schoolUser.id,
          studentName: req.schoolUser.fullName,
          classId: hw.classId,
          fileId: storedFile.id,
          fileName: storedFile.fileName,
          mimeType: storedFile.mimeType,
          sizeBytes: storedFile.sizeBytes,
          studentNote: noteClean || void 0,
          submittedAt: getNowDateTimeStr()
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Ev tap\u015F\u0131r\u0131\u011F\u0131 t\u0259hvil verilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/homeworks/review",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const allowedStatuses = ["Yoxlan\u0131l\u0131b", "Yenid\u0259n i\u015Fl\u0259nm\u0259li"];
        if (!req.schoolUser || !isValidId(body.submissionId) || !body.status || !allowedStatuses.includes(body.status)) {
          res.status(400).json({ error: "Yoxlama statusu v\u0259 ya t\u0259hvil identifikatoru d\xFCzg\xFCn deyil." });
          return;
        }
        const submission = await dbGetHomeworkSubmissionById(body.submissionId);
        if (!submission) {
          res.status(404).json({ error: "\u015Eagirdin t\u0259hvil verdiyi i\u015F tap\u0131lmad\u0131." });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, submission.classId)) {
          res.status(403).json({ error: "Bu sinfin tap\u015F\u0131r\u0131\u011F\u0131n\u0131 yoxlamaq icaz\u0259niz yoxdur." });
          return;
        }
        let cleanGrade = null;
        if (body.grade !== null && body.grade !== void 0 && String(body.grade).trim() !== "") {
          const num = Math.round(Number(body.grade));
          if (Number.isNaN(num) || num < 0 || num > 100) {
            res.status(400).json({ error: "Qiym\u0259t / bal 0\u2013100 aral\u0131\u011F\u0131nda tam \u0259d\u0259d olmal\u0131d\u0131r." });
            return;
          }
          cleanGrade = num;
        }
        const feedbackClean = sanitizePlainText(body.teacherFeedback, {
          maxLength: 800,
          multiline: true
        });
        const full = await loadFullSchoolState();
        const hw = full.homeworks.find((h) => h.id === submission.homeworkId);
        const reviewedAt = getNowDateTimeStr();
        const reviewedBy = req.schoolUser.fullName;
        const { notification } = await dbReviewHomeworkSubmission({
          id: submission.id,
          status: body.status,
          grade: cleanGrade,
          teacherFeedback: feedbackClean || void 0,
          reviewedBy,
          reviewedAt,
          homeworkTitle: hw?.title || "Ev tap\u015F\u0131r\u0131\u011F\u0131",
          studentId: submission.studentId
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: reviewedAt,
          actorName: reviewedBy,
          actorRole: req.schoolUser.role,
          actionType: "Ev tap\u015F\u0131r\u0131\u011F\u0131 yoxlan\u0131\u015F\u0131",
          targetSummary: `${submission.studentName} \xB7 ${hw?.title || submission.homeworkId}`,
          details: `Status: ${body.status}${cleanGrade !== null ? ` \xB7 Qiym\u0259t: ${cleanGrade}` : ""}`
        });
        res.json({
          ok: true,
          status: body.status,
          grade: cleanGrade,
          teacherFeedback: feedbackClean || void 0,
          reviewedBy,
          reviewedAt,
          notification
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Tap\u015F\u0131r\u0131q yoxlan\u0131\u015F\u0131 qeyd\u0259 al\u0131nmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/exams",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const titleClean = sanitizePlainText(body.title, { maxLength: 160 });
        const timeClean = sanitizePlainText(body.time, { maxLength: 20 });
        if (!isValidId(body.classId) || !subjectClean || !titleClean || !isValidIsoDate(body.date) || !timeClean) {
          res.status(400).json({ error: "\u0130mtahan m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId)) {
          res.status(403).json({ error: "Bu sinf\u0259 imtahan \u0259lav\u0259 etm\u0259k icaz\u0259niz yoxdur." });
          return;
        }
        const exam = {
          id: `ex_${Date.now()}`,
          classId: body.classId,
          subject: subjectClean,
          type: body.type === "BSQ" ? "BSQ" : "KSQ",
          title: titleClean,
          date: body.date,
          time: timeClean,
          room: sanitizePlainText(body.room, { maxLength: 40 }) || "204",
          topics: sanitizePlainText(body.topics, { maxLength: 500 }) || "Cari b\xF6lm\u0259 \xFCzr\u0259 tap\u015F\u0131r\u0131qlar"
        };
        await dbInsertExam(exam);
        res.json({ ok: true, exam });
      } catch (err) {
        const message = err instanceof Error ? err.message : "\u0130mtahan \u0259lav\u0259 edilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/parent-messages",
    requireAuth,
    requireRole("parent", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 160 });
        const bodyClean = sanitizePlainText(body.body, { maxLength: 2e3, multiline: true });
        if (!isValidId(body.studentId) || !isValidId(body.recipientTeacherId) || !subjectClean || !bodyClean) {
          res.status(400).json({ error: "M\xFCraci\u0259t m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        if (req.schoolUser?.role === "parent" && !req.schoolUser.childIds?.includes(body.studentId)) {
          res.status(403).json({ error: "Yaln\u0131z \xF6z \xF6vlad\u0131n\u0131z \xFC\xE7\xFCn m\xFCraci\u0259t g\xF6nd\u0259r\u0259 bil\u0259rsiniz." });
          return;
        }
        const student = await getSchoolUserById(body.studentId);
        const teacher = await getSchoolUserById(body.recipientTeacherId);
        if (!student || !teacher) {
          res.status(404).json({ error: "\u015Eagird v\u0259 ya m\xFC\u0259llim tap\u0131lmad\u0131." });
          return;
        }
        const allowedTypes = ["\u0130caz\u0259 \u0259riz\u0259si", "M\xFCraci\u0259t"];
        const safeType = allowedTypes.includes(body.type) ? body.type : "M\xFCraci\u0259t";
        const resolvedParentId = req.schoolUser?.role === "parent" ? req.schoolUser.id : student.parentId || req.schoolUser?.id || "";
        const resolvedParentUser = resolvedParentId && resolvedParentId !== req.schoolUser?.id ? await getSchoolUserById(resolvedParentId) : req.schoolUser;
        const newMsg = {
          id: `msg_${Date.now()}`,
          parentId: resolvedParentId,
          parentName: resolvedParentUser?.fullName || req.schoolUser?.fullName || "Valideyn",
          studentId: student.id,
          studentName: student.fullName,
          classId: student.classId || body.classId,
          recipientTeacherId: teacher.id,
          recipientName: teacher.fullName,
          type: safeType,
          absenceDate: isValidIsoDate(body.absenceDate) ? body.absenceDate : void 0,
          subject: subjectClean,
          body: bodyClean,
          createdAt: getNowDateTimeStr(),
          status: "G\xF6zl\u0259m\u0259d\u0259"
        };
        await dbInsertParentMessage(newMsg);
        res.json({ ok: true, message: newMsg });
      } catch (err) {
        const message = err instanceof Error ? err.message : "M\xFCraci\u0259t g\xF6nd\u0259rilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/parent-messages/reply",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const replyClean = sanitizePlainText(body.reply, { maxLength: 1500, multiline: true });
        const validStatuses = ["G\xF6zl\u0259m\u0259d\u0259", "T\u0259sdiql\u0259ndi", "Cavabland\u0131"];
        if (!isValidId(body.messageId) || !replyClean || !body.status || !validStatuses.includes(body.status)) {
          res.status(400).json({ error: "Cavab m\u0259tni v\u0259 status t\u0259l\u0259b olunur." });
          return;
        }
        const targetMsg = await dbGetParentMessageById(body.messageId);
        if (!targetMsg) {
          res.status(404).json({ error: "M\xFCraci\u0259t tap\u0131lmad\u0131." });
          return;
        }
        if (req.schoolUser?.role === "teacher" && targetMsg.recipientTeacherId !== req.schoolUser.id && req.schoolUser.homeroomClassId !== targetMsg.classId) {
          res.status(403).json({ error: "Bu m\xFCraci\u0259ti cavabland\u0131rmaq icaz\u0259niz yoxdur." });
          return;
        }
        await dbReplyParentMessage(body.messageId, replyClean, body.status);
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Cavab g\xF6nd\u0259rilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/notifications/broadcast",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const titleClean = sanitizePlainText(body.title, { maxLength: 160 });
        const msgClean = sanitizePlainText(body.message, { maxLength: 1200, multiline: true });
        if (!isValidId(body.classId) || !titleClean || !msgClean) {
          res.status(400).json({ error: "Bildiri\u015F m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId)) {
          res.status(403).json({ error: "Bu sinf\u0259 bildiri\u015F g\xF6nd\u0259rm\u0259k icaz\u0259niz yoxdur." });
          return;
        }
        const created = await dbBroadcastClassNotification({
          classId: body.classId,
          title: titleClean,
          message: msgClean,
          dateTime: getNowDateTimeStr()
        });
        res.json({ ok: true, notifications: created });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Bildiri\u015F g\xF6nd\u0259rilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/notifications/risk-alert",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        if (!isValidId(body.studentId)) {
          res.status(400).json({ error: "\u015Eagird se\xE7ilm\u0259yib." });
          return;
        }
        const student = await getSchoolUserById(body.studentId);
        if (!student || student.role !== "student") {
          res.status(404).json({ error: "\u015Eagird tap\u0131lmad\u0131." });
          return;
        }
        if (student.classId && !canTeacherAccessClass(req.schoolUser, student.classId)) {
          res.status(403).json({ error: "Bu sinfin \u015Fagirdi \xFC\xE7\xFCn risk x\u0259b\u0259rdarl\u0131\u011F\u0131 g\xF6nd\u0259rm\u0259k icaz\u0259niz yoxdur." });
          return;
        }
        const reasonsClean = Array.isArray(body.reasons) ? body.reasons.map((r) => sanitizePlainText(r, { maxLength: 200 })).filter(Boolean).slice(0, 6) : [];
        const reasonsText = reasonsClean.length > 0 ? reasonsClean.join("; ") : "Akademik g\xF6st\u0259ricil\u0259r v\u0259 davamiyy\u0259t \xFCzr\u0259 f\u0259rdi diqq\u0259t t\u0259l\u0259b olunur.";
        const created = await dbSendParentRiskNotification({
          studentId: student.id,
          title: `Erk\u0259n Risk Radar\u0131: ${student.fullName}`,
          message: `${req.schoolUser?.fullName || "M\xFC\u0259llim"} t\u0259r\u0259find\u0259n x\u0259b\u0259rdarl\u0131q: ${reasonsText}`,
          dateTime: getNowDateTimeStr()
        });
        res.json({ ok: true, notifications: created });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Risk x\u0259b\u0259rdarl\u0131\u011F\u0131 g\xF6nd\u0259rilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post("/api/school/notifications/read", requireAuth, async (req, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
      const body = req.body || {};
      if (body.id !== void 0 && !isValidId(body.id)) {
        res.status(400).json({ error: "Bildiri\u015F identifikatoru d\xFCzg\xFCn deyil." });
        return;
      }
      await dbMarkNotificationRead(req.schoolUser, body.id);
      res.json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Bildiri\u015F yenil\u0259nm\u0259di.";
      res.status(500).json({ error: message });
    }
  });
  app.post(
    "/api/school/users",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const fullNameClean = sanitizePlainText(body.fullName, { maxLength: 100 });
        if (!fullNameClean || !isValidEmail(body.email) || !body.role) {
          res.status(400).json({ error: "Ad, ke\xE7\u0259rli e-po\xE7t v\u0259 rol t\u0259l\u0259b olunur." });
          return;
        }
        const rawPassword = typeof body.password === "string" ? body.password.trim() : "";
        if (rawPassword.length < 8) {
          res.status(400).json({ error: "\u015Eifr\u0259 \u0259n az\u0131 8 simvoldan ibar\u0259t olmal\u0131d\u0131r." });
          return;
        }
        const normalizedEmail = body.email.trim().toLowerCase();
        const existing = await getSchoolUserByRoleOrEmail(void 0, normalizedEmail);
        if (existing) {
          res.status(409).json({ error: "Bu e-po\xE7t \xFCnvan\u0131 il\u0259 art\u0131q istifad\u0259\xE7i m\xF6vcuddur." });
          return;
        }
        const validRoles = ["admin", "teacher", "student", "parent"];
        const safeRole = validRoles.includes(body.role) ? body.role : "student";
        const parentId = typeof body.parentId === "string" ? body.parentId.trim() : "";
        const resolvedParentId = safeRole === "student" && parentId && isValidId(parentId) ? parentId : void 0;
        const newUser = {
          id: `u_${safeRole}_${Date.now()}`,
          fullName: fullNameClean,
          email: normalizedEmail,
          password: rawPassword,
          role: safeRole,
          classId: safeRole === "student" && isValidId(body.classId) ? body.classId : void 0,
          parentId: resolvedParentId,
          subject: safeRole === "teacher" && body.subject ? sanitizePlainText(body.subject, { maxLength: 80 }) : void 0,
          homeroomClassId: safeRole === "teacher" && isValidId(body.homeroomClassId) ? body.homeroomClassId : void 0,
          teachingClassIds: safeRole === "teacher" && Array.isArray(body.teachingClassIds) ? body.teachingClassIds.filter((cid) => isValidId(cid)).slice(0, 20) : void 0,
          childIds: safeRole === "parent" && Array.isArray(body.childIds) ? body.childIds.filter((cid) => isValidId(cid)).slice(0, 10) : void 0,
          phone: body.phone ? sanitizePlainText(body.phone, { maxLength: 32 }) : void 0
        };
        await dbCreateUser(newUser);
        let linkedParentName = "";
        if (resolvedParentId) {
          await dbAddChildToParent(resolvedParentId, newUser.id);
          const parentUser = await getSchoolUserById(resolvedParentId);
          if (parentUser) {
            linkedParentName = parentUser.fullName;
          }
        }
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: req.schoolUser?.role || "admin",
          actionType: "\u0130stifad\u0259\xE7i \u0259lav\u0259si",
          targetSummary: `${newUser.fullName} (${newUser.role})`,
          details: `Yeni portal hesab\u0131 yarad\u0131ld\u0131: ${newUser.email}${linkedParentName ? ` \xB7 Valideyn: ${linkedParentName}` : ""}`
        });
        res.json({ ok: true, user: { ...newUser, password: "" } });
      } catch (err) {
        const message = err instanceof Error ? err.message : "\u0130stifad\u0259\xE7i yarad\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.delete(
    "/api/school/users/:id",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const id = req.params.id;
        if (!isValidId(id)) {
          res.status(400).json({ error: "Ke\xE7\u0259rli istifad\u0259\xE7i identifikatoru t\u0259l\u0259b olunur." });
          return;
        }
        const result = await dbDeleteUser(id);
        if (!result.ok) {
          res.status(400).json({ error: result.error || "\u0130stifad\u0259\xE7i silinm\u0259di." });
          return;
        }
        const updatedState = await loadFullSchoolState();
        res.json({ ok: true, state: updatedState });
      } catch (err) {
        const message = err instanceof Error ? err.message : "\u0130stifad\u0259\xE7i silinm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/users/bulk",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        if (!Array.isArray(body.rows)) {
          res.status(400).json({ error: "CSV s\u0259tirl\u0259ri d\xFCzg\xFCn deyil." });
          return;
        }
        const state = await loadFullSchoolState();
        const existingEmails = new Set(state.users.map((u) => u.email.toLowerCase()));
        const toCreate = [];
        body.rows.slice(0, 200).forEach((row, idx) => {
          const email = (row.email || "").trim().toLowerCase();
          const fullName = sanitizePlainText(row.fullName, { maxLength: 100 });
          if (!isValidEmail(email) || !fullName || existingEmails.has(email)) return;
          const matchedClass = state.classes.find(
            (c) => c.name.toLowerCase() === sanitizePlainText(row.className, { maxLength: 40 }).toLowerCase()
          ) || state.classes[0];
          existingEmails.add(email);
          toCreate.push({
            id: `u_student_bulk_${Date.now()}_${idx}`,
            fullName,
            email,
            password: row.password?.trim() && row.password.trim().length >= 8 ? row.password.trim() : crypto4.randomBytes(18).toString("base64url"),
            role: "student",
            classId: matchedClass?.id
          });
        });
        await dbBulkCreateUsers(toCreate);
        if (toCreate.length > 0) {
          await dbInsertAuditLog({
            id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            timestamp: getNowDateTimeStr(),
            actorName: req.schoolUser?.fullName || "Direktor",
            actorRole: req.schoolUser?.role || "admin",
            actionType: "Toplu istifad\u0259\xE7i idxal\u0131",
            targetSummary: `${toCreate.length} yeni \u015Fagird`,
            details: `CSV idxal\u0131 il\u0259 ${toCreate.length} \u015Fagird hesab\u0131 yarad\u0131ld\u0131.`
          });
        }
        res.json({
          ok: true,
          addedCount: toCreate.length,
          users: toCreate.map((u) => ({ ...u, password: "" }))
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Toplu idxal u\u011Fursuz oldu.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/users/reset-password",
    requireAuth,
    async (req, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: "Unauthorized" });
          return;
        }
        const body = req.body;
        const cleanPass = typeof body.newPassword === "string" ? body.newPassword.trim() : "";
        if (!isValidId(body.userId) || cleanPass.length < 8) {
          res.status(400).json({ error: "\u0130stifad\u0259\xE7i v\u0259 \u0259n az\u0131 8 simvollu yeni \u015Fifr\u0259 t\u0259l\u0259b olunur." });
          return;
        }
        if (req.schoolUser.role === "student") {
          res.status(403).json({ error: "\u015Eagirdl\u0259rin \u015Fifr\u0259 s\u0131f\u0131rlama h\xFCququ yoxdur." });
          return;
        }
        const target = await getSchoolUserById(body.userId);
        if (!target) {
          res.status(404).json({ error: "\u0130stifad\u0259\xE7i tap\u0131lmad\u0131." });
          return;
        }
        if (req.schoolUser.role === "parent") {
          const isOwnChild = target.role === "student" && Array.isArray(req.schoolUser.childIds) && req.schoolUser.childIds.includes(target.id);
          if (!isOwnChild) {
            res.status(403).json({ error: "Valideyn yaln\u0131z \xF6z \xF6vlad\u0131n\u0131n (\u015Fagirdin) \u015Fifr\u0259sini d\u0259yi\u015F\u0259 bil\u0259r." });
            return;
          }
        }
        if (req.schoolUser.role === "teacher") {
          if (target.role !== "student") {
            res.status(403).json({ error: "M\xFC\u0259llim yaln\u0131z \u015Fagirdl\u0259rin \u015Fifr\u0259sini d\u0259yi\u015F\u0259 bil\u0259r." });
            return;
          }
        }
        await dbResetUserPassword(body.userId, cleanPass);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser.fullName,
          actorRole: req.schoolUser.role,
          actionType: "\u015Eifr\u0259 s\u0131f\u0131rlanmas\u0131",
          targetSummary: `${target.fullName} (${target.email})`,
          details: `${req.schoolUser.fullName} (${req.schoolUser.role}) t\u0259r\u0259find\u0259n ${target.fullName} istifad\u0259\xE7isinin \u015Fifr\u0259si yenil\u0259ndi.`
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "\u015Eifr\u0259 yenil\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/classes",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const nameClean = sanitizePlainText(body.name, { maxLength: 32 });
        if (!nameClean) {
          res.status(400).json({ error: "Sinif ad\u0131 t\u0259l\u0259b olunur." });
          return;
        }
        const cls = {
          id: `${nameClean.replace(/[^a-zA-Z0-9_-]+/g, "_")}_${Date.now().toString().slice(-4)}`,
          name: nameClean,
          gradeLevel: Math.min(11, Math.max(1, Number(body.gradeLevel) || 10)),
          section: body.section === "Rus" ? "Rus" : "Az",
          room: sanitizePlainText(body.room, { maxLength: 32 }) || "101"
        };
        await dbInsertClass(cls);
        res.json({ ok: true, classItem: cls });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Sinif yarad\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/classes/advanced",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const nameClean = sanitizePlainText(body.name, { maxLength: 32 });
        if (!nameClean) {
          res.status(400).json({ error: "Sinif ad\u0131 t\u0259l\u0259b olunur." });
          return;
        }
        const classId = `${nameClean.replace(/[^a-zA-Z0-9_-]+/g, "_")}_${Date.now().toString().slice(-4)}`;
        const cls = {
          id: classId,
          name: nameClean,
          gradeLevel: Math.min(11, Math.max(1, Number(body.gradeLevel) || 10)),
          section: body.section === "Rus" ? "Rus" : "Az",
          room: sanitizePlainText(body.room, { maxLength: 32 }) || "101"
        };
        await dbInsertClass(cls);
        if (body.homeroomTeacherId && isValidId(body.homeroomTeacherId)) {
          await dbUpdateTeacherAssignments({
            teacherId: body.homeroomTeacherId,
            homeroomClassId: classId
          });
        }
        if (Array.isArray(body.subjectTeacherIds)) {
          const fullState = await loadFullSchoolState();
          for (const tId of body.subjectTeacherIds) {
            if (isValidId(tId)) {
              const teacher = fullState.users.find((u) => u.id === tId && u.role === "teacher");
              if (teacher) {
                const currentTeaching = teacher.teachingClassIds || [];
                if (!currentTeaching.includes(classId)) {
                  await dbUpdateTeacherAssignments({
                    teacherId: tId,
                    teachingClassIds: [...currentTeaching, classId]
                  });
                }
              }
            }
          }
        }
        if (Array.isArray(body.selectedStudentIds) && body.selectedStudentIds.length > 0) {
          const fullState = await loadFullSchoolState();
          for (const sId of body.selectedStudentIds) {
            if (isValidId(sId)) {
              const student = fullState.users.find((u) => u.id === sId && u.role === "student");
              if (student) {
                await dbTransferStudentClass(sId, classId);
              }
            }
          }
        }
        if (Array.isArray(body.students) && body.students.length > 0) {
          const fullState = await loadFullSchoolState();
          const existingEmails = new Set(fullState.users.map((u) => u.email.toLowerCase()));
          const studentUsers = [];
          body.students.forEach((s, idx) => {
            const email = (s.email || "").trim().toLowerCase();
            const fullName = sanitizePlainText(s.fullName, { maxLength: 100 });
            if (!isValidEmail(email) || !fullName || existingEmails.has(email)) return;
            existingEmails.add(email);
            studentUsers.push({
              id: `u_student_cls_${Date.now()}_${idx}`,
              fullName,
              email,
              password: s.password?.trim() && s.password.trim().length >= 8 ? s.password.trim() : "student123!",
              role: "student",
              classId
            });
          });
          if (studentUsers.length > 0) {
            await dbBulkCreateUsers(studentUsers);
          }
        }
        const updatedState = await loadFullSchoolState();
        res.json({ ok: true, classItem: cls, state: updatedState });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Sinif v\u0259 t\u0259yinatlar yarad\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/timetable",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const teacherClean = sanitizePlainText(body.teacherName, { maxLength: 100 });
        if (!isValidId(body.classId) || !body.day || !body.period || !subjectClean || !teacherClean) {
          res.status(400).json({ error: "C\u0259dv\u0259l m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        const slot = {
          id: isValidId(body.id) ? body.id : `tt_${body.classId}_${body.day}_${body.period}`,
          classId: body.classId,
          day: body.day,
          period: Math.min(10, Math.max(1, Number(body.period))),
          subject: subjectClean,
          teacherName: teacherClean,
          room: sanitizePlainText(body.room, { maxLength: 32 }) || "101"
        };
        await dbUpsertTimetableSlot(slot);
        res.json({ ok: true, slot });
      } catch (err) {
        const message = err instanceof Error ? err.message : "D\u0259rs c\u0259dv\u0259li yenil\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/bell-schedule",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        if (!Array.isArray(body.slots) || body.slots.length === 0) {
          res.status(400).json({ error: "Z\u0259ng c\u0259dv\u0259li bo\u015F ola bilm\u0259z." });
          return;
        }
        const safeSlots = body.slots.slice(0, 12).map((s) => ({
          period: Number(s.period),
          start: sanitizePlainText(s.start, { maxLength: 16 }),
          end: sanitizePlainText(s.end, { maxLength: 16 })
        }));
        await dbReplaceBellSchedule(safeSlots);
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Z\u0259ng c\u0259dv\u0259li yenil\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/news",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const titleClean = sanitizePlainText(body.title, { maxLength: 200 });
        const titleRuClean = sanitizePlainText(body.titleRu, { maxLength: 200 }) || void 0;
        const titleEnClean = sanitizePlainText(body.titleEn, { maxLength: 200 }) || void 0;
        const summaryClean = sanitizePlainText(body.summary, { maxLength: 600, multiline: true });
        const summaryRuClean = sanitizePlainText(body.summaryRu, { maxLength: 600, multiline: true }) || void 0;
        const summaryEnClean = sanitizePlainText(body.summaryEn, { maxLength: 600, multiline: true }) || void 0;
        const contentClean = sanitizePlainText(body.content || body.summary, {
          maxLength: 5e3,
          multiline: true
        });
        const contentRuClean = sanitizePlainText(body.contentRu || body.summaryRu, {
          maxLength: 5e3,
          multiline: true
        }) || void 0;
        const contentEnClean = sanitizePlainText(body.contentEn || body.summaryEn, {
          maxLength: 5e3,
          multiline: true
        }) || void 0;
        if (!titleClean || !summaryClean) {
          res.status(400).json({ error: "Ba\u015Fl\u0131q v\u0259 x\xFClas\u0259 t\u0259l\u0259b olunur." });
          return;
        }
        const safeImg = body.imageUrl ? sanitizeSafeImageUrl(body.imageUrl) : void 0;
        if (body.imageUrl && !safeImg) {
          res.status(400).json({ error: "\u015E\u0259kil URL-i yaln\u0131z t\u0259hl\xFCk\u0259siz HTTPS v\u0259 ya daxili /assets/ yolu ola bil\u0259r." });
          return;
        }
        const validCategories = ["X\u0259b\u0259rl\u0259r", "Elanlar", "Nailiyy\u0259tl\u0259r"];
        const item = {
          id: isValidId(body.id) ? body.id : `news_${Date.now()}`,
          title: titleClean,
          titleRu: titleRuClean,
          titleEn: titleEnClean,
          category: validCategories.includes(body.category) ? body.category : "X\u0259b\u0259rl\u0259r",
          date: isValidIsoDate(body.date) ? body.date : getTodayStr(),
          summary: summaryClean,
          summaryRu: summaryRuClean,
          summaryEn: summaryEnClean,
          content: contentClean || summaryClean,
          contentRu: contentRuClean,
          contentEn: contentEnClean,
          author: sanitizePlainText(body.author, { maxLength: 100 }) || req.schoolUser?.fullName || "Admin / Lisey R\u0259hb\u0259rliyi",
          imageUrl: safeImg,
          featured: Boolean(body.featured)
        };
        await dbUpsertNewsItem(item);
        res.json({ ok: true, item });
      } catch (err) {
        const message = err instanceof Error ? err.message : "X\u0259b\u0259r d\u0259rc edilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.put(
    "/api/school/news/:id",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const id = req.params.id;
        if (!isValidId(id)) {
          res.status(400).json({ error: "Ke\xE7\u0259rli x\u0259b\u0259r identifikatoru t\u0259l\u0259b olunur." });
          return;
        }
        const body = req.body;
        const titleClean = sanitizePlainText(body.title, { maxLength: 200 });
        const titleRuClean = sanitizePlainText(body.titleRu, { maxLength: 200 }) || void 0;
        const titleEnClean = sanitizePlainText(body.titleEn, { maxLength: 200 }) || void 0;
        const summaryClean = sanitizePlainText(body.summary, { maxLength: 600, multiline: true });
        const summaryRuClean = sanitizePlainText(body.summaryRu, { maxLength: 600, multiline: true }) || void 0;
        const summaryEnClean = sanitizePlainText(body.summaryEn, { maxLength: 600, multiline: true }) || void 0;
        const contentClean = sanitizePlainText(body.content || body.summary, {
          maxLength: 5e3,
          multiline: true
        });
        const contentRuClean = sanitizePlainText(body.contentRu || body.summaryRu, {
          maxLength: 5e3,
          multiline: true
        }) || void 0;
        const contentEnClean = sanitizePlainText(body.contentEn || body.summaryEn, {
          maxLength: 5e3,
          multiline: true
        }) || void 0;
        if (!titleClean || !summaryClean) {
          res.status(400).json({ error: "Ba\u015Fl\u0131q v\u0259 x\xFClas\u0259 t\u0259l\u0259b olunur." });
          return;
        }
        const safeImg = body.imageUrl ? sanitizeSafeImageUrl(body.imageUrl) : void 0;
        if (body.imageUrl && !safeImg) {
          res.status(400).json({ error: "\u015E\u0259kil URL-i yaln\u0131z t\u0259hl\xFCk\u0259siz HTTPS v\u0259 ya daxili /assets/ yolu ola bil\u0259r." });
          return;
        }
        const validCategories = ["X\u0259b\u0259rl\u0259r", "Elanlar", "Nailiyy\u0259tl\u0259r"];
        const item = {
          id,
          title: titleClean,
          titleRu: titleRuClean,
          titleEn: titleEnClean,
          category: validCategories.includes(body.category) ? body.category : "X\u0259b\u0259rl\u0259r",
          date: isValidIsoDate(body.date) ? body.date : getTodayStr(),
          summary: summaryClean,
          summaryRu: summaryRuClean,
          summaryEn: summaryEnClean,
          content: contentClean || summaryClean,
          contentRu: contentRuClean,
          contentEn: contentEnClean,
          author: sanitizePlainText(body.author, { maxLength: 100 }) || "Admin / Lisey R\u0259hb\u0259rliyi",
          imageUrl: safeImg,
          featured: Boolean(body.featured)
        };
        await dbUpsertNewsItem(item);
        res.json({ ok: true, item });
      } catch (err) {
        const message = err instanceof Error ? err.message : "X\u0259b\u0259r redakt\u0259 edilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.delete(
    "/api/school/news/:id",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: "Ke\xE7\u0259rli x\u0259b\u0259r identifikatoru t\u0259l\u0259b olunur." });
          return;
        }
        await dbDeleteNewsItem(req.params.id);
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "X\u0259b\u0259r silinm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  const VALID_LIBRARY_TYPES = [
    "PDF Konspekt",
    "DOCX Material",
    "T\u0259qdimat (PPTX)",
    "Test Toplusu",
    "Laboratoriya",
    "\u015E\u0259kil / Sxem",
    "Video D\u0259rs",
    "Elektron Link"
  ];
  app.post(
    "/api/school/library",
    requireAuth,
    requireRole("admin", "teacher"),
    async (req, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: "Unauthorized" });
          return;
        }
        const body = req.body || {};
        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        if (!titleClean) {
          res.status(400).json({ error: "Material\u0131n ad\u0131 t\u0259l\u0259b olunur." });
          return;
        }
        let effectiveSubject = "";
        if (req.schoolUser.role === "teacher") {
          const teacherSubject = sanitizePlainText(req.schoolUser.subject, { maxLength: 80 });
          if (!teacherSubject) {
            res.status(403).json({
              error: "M\xFC\u0259llim hesab\u0131n\u0131za f\u0259nn t\u0259yin edilm\u0259diyi \xFC\xE7\xFCn kitabxana material\u0131 y\xFCkl\u0259y\u0259 bilm\u0259zsiniz."
            });
            return;
          }
          const requestedSubject = sanitizePlainText(body.subject, { maxLength: 80 });
          if (requestedSubject && requestedSubject.toLowerCase() !== teacherSubject.toLowerCase()) {
            res.status(403).json({
              error: `M\xFC\u0259llim yaln\u0131z \xF6z f\u0259nni (${teacherSubject}) \xFCzr\u0259 material y\xFCkl\u0259y\u0259 bil\u0259r.`
            });
            return;
          }
          effectiveSubject = teacherSubject;
        } else {
          effectiveSubject = sanitizePlainText(body.subject, { maxLength: 80 });
          if (!effectiveSubject) {
            res.status(400).json({ error: "F\u0259nn se\xE7ilm\u0259lidir." });
            return;
          }
        }
        const gradeLevelClean = sanitizePlainText(body.gradeLevel, { maxLength: 60 }) || "B\xFCt\xFCn sinifl\u0259r";
        const typeClean = VALID_LIBRARY_TYPES.includes(
          body.type
        ) ? body.type : "PDF Konspekt";
        const summaryClean = sanitizePlainText(body.summary, {
          maxLength: 600,
          multiline: true
        });
        const contentPreviewClean = sanitizePlainText(body.contentPreview, {
          maxLength: 4e3,
          multiline: true
        });
        let safeExternalUrl;
        if (typeof body.externalUrl === "string" && body.externalUrl.trim()) {
          safeExternalUrl = sanitizeSafeExternalUrl(body.externalUrl);
          if (!safeExternalUrl) {
            res.status(400).json({
              error: "Xarici ke\xE7id yaln\u0131z t\u0259hl\xFCk\u0259siz https:// v\u0259 ya http:// \xFCnvan\u0131 ola bil\u0259r."
            });
            return;
          }
        }
        let attachmentFile;
        if (typeof body.attachmentFileId === "string" && body.attachmentFileId.trim()) {
          if (!isValidId(body.attachmentFileId)) {
            res.status(400).json({ error: "Fayl identifikatoru d\xFCzg\xFCn deyil." });
            return;
          }
          const uploaded = await dbGetUploadedFileById(body.attachmentFileId);
          if (!uploaded || uploaded.scope !== "library_resource") {
            res.status(400).json({ error: "Y\xFCkl\u0259nmi\u015F kitabxana fayl\u0131 tap\u0131lmad\u0131." });
            return;
          }
          if (req.schoolUser.role !== "admin" && uploaded.uploadedByUserId !== req.schoolUser.id) {
            res.status(403).json({ error: "Bu fayldan istifad\u0259 icaz\u0259niz yoxdur." });
            return;
          }
          attachmentFile = {
            id: uploaded.id,
            fileName: uploaded.fileName,
            mimeType: uploaded.mimeType,
            sizeBytes: uploaded.sizeBytes
          };
        }
        if (!attachmentFile && !safeExternalUrl && !contentPreviewClean && !summaryClean) {
          res.status(400).json({
            error: "Z\u0259hm\u0259t olmasa fayl y\xFCkl\u0259yin, ke\xE7id linki daxil edin v\u0259 ya material m\u0259zmunu yaz\u0131n."
          });
          return;
        }
        const customPages = sanitizePlainText(body.pagesOrDuration, { maxLength: 40 });
        const pagesOrDuration = customPages || (attachmentFile ? attachmentFile.sizeBytes >= 1024 * 1024 ? `${(attachmentFile.sizeBytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(attachmentFile.sizeBytes / 1024))} KB` : safeExternalUrl ? "Onlayn link" : "Konspekt");
        const item = {
          id: `lib_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          subject: effectiveSubject,
          gradeLevel: gradeLevelClean,
          title: titleClean,
          author: req.schoolUser.fullName,
          type: typeClean,
          pagesOrDuration,
          summary: summaryClean || (attachmentFile ? attachmentFile.fileName : titleClean),
          contentPreview: contentPreviewClean || summaryClean || (safeExternalUrl ? `Ke\xE7id: ${safeExternalUrl}` : attachmentFile ? `Fayl: ${attachmentFile.fileName}` : titleClean),
          ...attachmentFile ? {
            attachmentFileId: attachmentFile.id,
            attachmentFileName: attachmentFile.fileName,
            attachmentMimeType: attachmentFile.mimeType,
            attachmentSizeBytes: attachmentFile.sizeBytes
          } : {},
          ...safeExternalUrl ? { externalUrl: safeExternalUrl } : {},
          uploadedByUserId: req.schoolUser.id,
          uploadedByRole: req.schoolUser.role,
          createdAt: getNowDateTimeStr()
        };
        await dbInsertLibraryResource(item);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser.fullName,
          actorRole: req.schoolUser.role,
          actionType: "Kitabxana material\u0131 \u0259lav\u0259si",
          targetSummary: `${item.subject} \xB7 ${item.title}`,
          details: attachmentFile ? `Fayl: ${attachmentFile.fileName}` : safeExternalUrl ? "Xarici link \u0259lav\u0259 edildi" : "M\u0259tn material\u0131 \u0259lav\u0259 edildi"
        });
        res.json({ ok: true, item });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Material \u0259lav\u0259 edilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.delete(
    "/api/school/library/:id",
    requireAuth,
    requireRole("admin", "teacher"),
    async (req, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: "Unauthorized" });
          return;
        }
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: "Ke\xE7\u0259rli material identifikatoru t\u0259l\u0259b olunur." });
          return;
        }
        const full = await loadFullSchoolState();
        const existing = full.library.find((l) => l.id === req.params.id);
        if (!existing) {
          res.status(404).json({ error: "Material tap\u0131lmad\u0131." });
          return;
        }
        if (req.schoolUser.role !== "admin" && existing.uploadedByUserId !== req.schoolUser.id) {
          res.status(403).json({
            error: "Siz yaln\u0131z \xF6z y\xFCkl\u0259diyiniz material\u0131 sil\u0259 bil\u0259rsiniz."
          });
          return;
        }
        const deleted = await dbDeleteLibraryResource(req.params.id);
        if (deleted) {
          await dbInsertAuditLog({
            id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            timestamp: getNowDateTimeStr(),
            actorName: req.schoolUser.fullName,
            actorRole: req.schoolUser.role,
            actionType: "Kitabxana material\u0131 silinm\u0259si",
            targetSummary: `${deleted.subject} \xB7 ${deleted.title}`,
            details: "Material r\u0259q\u0259msal kitabxanadan silindi."
          });
        }
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Material silinm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/quizzes/parse-docx",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body || {};
        let buf;
        let resolvedFileName = "";
        if (typeof body.fileId === "string" && body.fileId.trim()) {
          if (!isValidId(body.fileId.trim())) {
            res.status(400).json({ error: "Fayl identifikatoru d\xFCzg\xFCn deyil." });
            return;
          }
          const payload = await dbGetUploadedFilePayload(body.fileId.trim());
          if (!payload) {
            res.status(404).json({ error: "Y\xFCkl\u0259nmi\u015F fayl tap\u0131lmad\u0131." });
            return;
          }
          if (req.schoolUser?.role !== "admin" && payload.file.uploadedByUserId !== req.schoolUser?.id) {
            res.status(403).json({ error: "Bu fayl\u0131 oxumaq icaz\u0259niz yoxdur." });
            return;
          }
          resolvedFileName = payload.file.fileName;
          const lowerName = resolvedFileName.toLowerCase();
          if (!lowerName.endsWith(".docx") && !lowerName.endsWith(".pdf")) {
            res.status(400).json({ error: "Z\u0259hm\u0259t olmasa yaln\u0131z .docx (Word) v\u0259 ya .pdf fayl\u0131 se\xE7in." });
            return;
          }
          buf = payload.buffer;
        } else {
          resolvedFileName = sanitizePlainText(body.fileName, { maxLength: 160 });
          const lowerName = resolvedFileName.toLowerCase();
          if (!lowerName.endsWith(".docx") && !lowerName.endsWith(".pdf")) {
            res.status(400).json({ error: "Z\u0259hm\u0259t olmasa yaln\u0131z .docx (Word) v\u0259 ya .pdf fayl\u0131 se\xE7in." });
            return;
          }
          if (typeof body.dataBase64 !== "string" || !body.dataBase64.trim()) {
            res.status(400).json({ error: "Fayl m\u0259zmunu bo\u015Fdur." });
            return;
          }
          const strippedBase64 = body.dataBase64.includes(",") ? body.dataBase64.slice(body.dataBase64.indexOf(",") + 1).trim() : body.dataBase64.trim();
          if (!/^[A-Za-z0-9+/=\s]+$/.test(strippedBase64)) {
            res.status(400).json({ error: "Fayl format\u0131 d\xFCzg\xFCn deyil." });
            return;
          }
          buf = Buffer.from(strippedBase64.replace(/\s+/g, ""), "base64");
        }
        if (buf.length === 0) {
          res.status(400).json({
            error: "Fayl m\u0259zmunu bo\u015Fdur v\u0259 ya yadda\u015Fdan oxuna bilm\u0259di. Z\u0259hm\u0259t olmasa yenid\u0259n y\xFCkl\u0259yin."
          });
          return;
        }
        if (buf.length > 200 * 1024 * 1024) {
          res.status(400).json({ error: "Fayl \xF6l\xE7\xFCs\xFC maksimum 200 MB ola bil\u0259r." });
          return;
        }
        const parsed = await parseQuizDocumentBuffer(buf, resolvedFileName);
        res.json({ ok: true, ...parsed });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Fayl oxunmad\u0131.";
        res.status(400).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/quizzes",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        if (!titleClean || !subjectClean || !isValidId(body.classId) || !Array.isArray(body.questions) || body.questions.length === 0) {
          res.status(400).json({ error: "Test suallar\u0131 v\u0259 m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, body.classId)) {
          res.status(403).json({ error: "Bu sinf\u0259 test \u0259lav\u0259 etm\u0259k icaz\u0259niz yoxdur." });
          return;
        }
        const cleanQuestions = body.questions.slice(0, 60).map((q, idx) => {
          const qType = q.type === "open" ? "open" : "mcq";
          const points = Math.min(20, Math.max(1, Math.round(Number(q.points) || 1)));
          const textClean = sanitizePlainText(q.text, { maxLength: 1e3, multiline: true });
          const explanationClean = sanitizePlainText(q.explanation, { maxLength: 600, multiline: true }) || void 0;
          if (qType === "open") {
            return {
              id: isValidId(q.id) ? q.id : `q_${Date.now()}_${idx}`,
              type: "open",
              text: textClean,
              options: [],
              correctIndex: -1,
              expectedAnswer: sanitizePlainText(q.expectedAnswer, { maxLength: 1e3, multiline: true }) || void 0,
              points,
              explanation: explanationClean
            };
          }
          const opts = Array.isArray(q.options) ? q.options.slice(0, 6).map((o) => sanitizePlainText(o, { maxLength: 300 })) : [];
          const cIdx = Number(q.correctIndex);
          return {
            id: isValidId(q.id) ? q.id : `q_${Date.now()}_${idx}`,
            type: "mcq",
            text: textClean,
            options: opts,
            correctIndex: Number.isInteger(cIdx) && cIdx >= 0 && cIdx < opts.length ? cIdx : 0,
            points,
            explanation: explanationClean
          };
        }).filter(
          (q) => Boolean(q.text) && (q.type === "open" || q.options.length >= 2 && q.options.every((o) => o !== ""))
        );
        if (cleanQuestions.length === 0) {
          res.status(400).json({ error: "\u018Fn az\u0131 bir d\xFCzg\xFCn t\u0259rtib edilmi\u015F sual t\u0259l\u0259b olunur." });
          return;
        }
        let attachmentFields = {};
        if (isValidId(body.attachmentFileId)) {
          const uploaded = await dbGetUploadedFileById(body.attachmentFileId);
          if (uploaded && (uploaded.uploadedByUserId === req.schoolUser?.id || req.schoolUser?.role === "admin")) {
            attachmentFields = {
              attachmentFileId: uploaded.id,
              attachmentFileName: uploaded.fileName,
              attachmentMimeType: uploaded.mimeType,
              attachmentSizeBytes: uploaded.sizeBytes
            };
          }
        }
        const cleanPin = body.accessPin ? sanitizePlainText(body.accessPin, { maxLength: 24 }) : void 0;
        const resolvedAssessmentType = body.assessmentType === "KSQ" || body.assessmentType === "BSQ" ? body.assessmentType : "Practice";
        const resolvedProctoringMode = body.proctoringMode === "video" || body.proctoringMode === "light" ? body.proctoringMode : body.proctoringRequired !== void 0 ? body.proctoringRequired ? "video" : "light" : resolvedAssessmentType === "BSQ" ? "video" : "light";
        const quiz = {
          id: `quiz_${Date.now()}`,
          title: titleClean,
          subject: subjectClean,
          classId: body.classId,
          durationMinutes: Math.min(180, Math.max(5, Number(body.durationMinutes) || 15)),
          assessmentType: resolvedAssessmentType,
          kioskRequired: Boolean(body.kioskRequired),
          proctoringMode: resolvedProctoringMode,
          proctoringRequired: resolvedProctoringMode === "video",
          accessPin: cleanPin || void 0,
          hasAccessPin: Boolean(cleanPin),
          syncToJournal: Boolean(body.syncToJournal),
          ...attachmentFields,
          createdByTeacherId: req.schoolUser?.id || body.createdByTeacherId,
          createdByName: req.schoolUser?.fullName || body.createdByName,
          createdAt: getTodayStr(),
          questions: cleanQuestions
        };
        await dbInsertQuiz(quiz);
        res.json({ ok: true, quiz });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Test yarad\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/quizzes/verify-pin",
    requireAuth,
    pinRateLimiter,
    async (req, res) => {
      try {
        const body = req.body || {};
        if (!isValidId(body.quizId) || !req.schoolUser) {
          res.status(400).json({ error: "Test identifikatoru t\u0259l\u0259b olunur." });
          return;
        }
        const quiz = await dbGetQuizById(body.quizId);
        if (!quiz) {
          res.status(404).json({ error: "Test tap\u0131lmad\u0131." });
          return;
        }
        if (req.schoolUser.role === "student" && quiz.classId !== req.schoolUser.classId) {
          res.status(403).json({ error: "Bu test sizin sinf\u0259 aid deyil." });
          return;
        }
        if (quiz.accessPin && !safePinEqual(String(body.pin || ""), quiz.accessPin)) {
          res.status(403).json({ error: "Daxil etdiyiniz imtahan PIN kodu yanl\u0131\u015Fd\u0131r." });
          return;
        }
        if (req.schoolUser.role === "student" && (quiz.kioskRequired || quiz.assessmentType === "KSQ" || quiz.assessmentType === "BSQ")) {
          dbStartAssessmentLock(req.schoolUser.id, quiz.id, quiz.title, quiz.durationMinutes);
        }
        const includeAnswers = req.schoolUser.role === "teacher" || req.schoolUser.role === "admin";
        res.json({ ok: true, quiz: sanitizeQuizForStudent(quiz, includeAnswers) });
      } catch (err) {
        const message = err instanceof Error ? err.message : "PIN yoxlan\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post("/api/school/quizzes/start", requireAuth, async (req, res) => {
    try {
      const body = req.body || {};
      if (!isValidId(body.quizId) || !req.schoolUser) {
        res.status(400).json({ error: "Test identifikatoru t\u0259l\u0259b olunur." });
        return;
      }
      const quiz = await dbGetQuizById(body.quizId);
      if (!quiz) {
        res.status(404).json({ error: "Test tap\u0131lmad\u0131." });
        return;
      }
      if (req.schoolUser.role === "student" && quiz.classId !== req.schoolUser.classId) {
        res.status(403).json({ error: "Bu test sizin sinf\u0259 aid deyil." });
        return;
      }
      const shouldLock = req.schoolUser.role === "student" && (Boolean(quiz.kioskRequired) || quiz.assessmentType === "KSQ" || quiz.assessmentType === "BSQ");
      if (shouldLock) {
        dbStartAssessmentLock(req.schoolUser.id, quiz.id, quiz.title, quiz.durationMinutes);
      }
      res.json({ ok: true, locked: shouldLock });
    } catch (err) {
      const message = err instanceof Error ? err.message : "\u0130mtahan sessiyas\u0131 ba\u015Flad\u0131lmad\u0131.";
      res.status(500).json({ error: message });
    }
  });
  app.get("/api/school/quizzes/:id/review", requireAuth, async (req, res) => {
    try {
      const quizId = req.params.id;
      if (!isValidId(quizId) || !req.schoolUser) {
        res.status(400).json({ error: "Test identifikatoru d\xFCzg\xFCn deyil." });
        return;
      }
      const quiz = await dbGetQuizById(quizId);
      if (!quiz) {
        res.status(404).json({ error: "Test tap\u0131lmad\u0131." });
        return;
      }
      if (req.schoolUser.role === "parent") {
        res.status(403).json({ error: "Valideyn hesab\u0131 sual a\xE7arlar\u0131na baxa bilm\u0259z." });
        return;
      }
      if (req.schoolUser.role === "student") {
        if (quiz.classId !== req.schoolUser.classId) {
          res.status(403).json({ error: "Bu test\u0259 giri\u015F icaz\u0259niz yoxdur." });
          return;
        }
        const attempted = await dbHasStudentQuizAttempt(quiz.id, req.schoolUser.id);
        if (!attempted) {
          res.status(403).json({
            error: "D\xFCzg\xFCn cavablar yaln\u0131z testi tamamlad\u0131qdan sonra g\xF6r\xFCn\u0259 bil\u0259r."
          });
          return;
        }
      }
      res.json({ quiz: sanitizeQuizForStudent(quiz, true) });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Test cavablar\u0131 y\xFCkl\u0259nm\u0259di.";
      res.status(500).json({ error: message });
    }
  });
  app.post("/api/school/quizzes/attempt", requireAuth, async (req, res) => {
    try {
      const body = req.body;
      if (!isValidId(body.quizId) || !body.answers || typeof body.answers !== "object" || Array.isArray(body.answers) || !req.schoolUser) {
        res.status(400).json({ error: "Test cavablar\u0131 d\xFCzg\xFCn deyil." });
        return;
      }
      const quiz = await dbGetQuizById(body.quizId);
      if (!quiz) {
        res.status(404).json({ error: "Test tap\u0131lmad\u0131." });
        return;
      }
      if (req.schoolUser.role === "student" && quiz.classId !== req.schoolUser.classId) {
        res.status(403).json({ error: "Bu test sizin sinf\u0259 aid deyil." });
        return;
      }
      const cleanAnswers = {};
      const cleanOpenAnswers = {};
      let score = 0;
      let maxScore = 0;
      let hasOpenQuestions = false;
      quiz.questions.forEach((q) => {
        const qPoints = q.points ?? 1;
        maxScore += qPoints;
        if (q.type === "open") {
          hasOpenQuestions = true;
          const rawOpen = body.openAnswers?.[q.id];
          if (typeof rawOpen === "string" && rawOpen.trim()) {
            cleanOpenAnswers[q.id] = sanitizePlainText(rawOpen, {
              maxLength: 2500,
              multiline: true
            });
          }
          return;
        }
        const chosen = body.answers?.[q.id];
        if (typeof chosen === "number" && Number.isInteger(chosen) && chosen >= 0 && chosen < q.options.length) {
          cleanAnswers[q.id] = chosen;
          if (chosen === q.correctIndex) score += qPoints;
        }
      });
      const safeMaxScore = maxScore > 0 ? maxScore : 1;
      const percentage = Math.round(score / safeMaxScore * 100);
      const grade5 = scoreToFivePointGrade(percentage);
      const assessmentType = quiz.assessmentType || "Practice";
      const shouldSync = Boolean(quiz.syncToJournal) && (assessmentType === "KSQ" || assessmentType === "BSQ");
      const attempt = {
        id: `attempt_${Date.now()}`,
        quizId: quiz.id,
        studentId: req.schoolUser.id,
        studentName: req.schoolUser.fullName,
        answers: cleanAnswers,
        openAnswers: hasOpenQuestions ? cleanOpenAnswers : void 0,
        openScores: hasOpenQuestions ? {} : void 0,
        openFeedback: hasOpenQuestions ? {} : void 0,
        pendingManualReview: hasOpenQuestions,
        score,
        maxScore: safeMaxScore,
        percentage,
        grade5,
        completedAt: getNowDateTimeStr(),
        kioskUsed: Boolean(body.kioskUsed),
        tabSwitchCount: Math.min(999, Math.max(0, Math.floor(Number(body.tabSwitchCount) || 0))),
        syncedToJournal: shouldSync,
        assessmentType
      };
      const synced = await dbRecordQuizAttemptAndSync({
        attempt,
        quiz,
        studentClassId: req.schoolUser.classId || quiz.classId,
        dateTime: getNowDateTimeStr()
      });
      res.json({
        ok: true,
        attempt,
        gradedQuiz: sanitizeQuizForStudent(quiz, true),
        ...synced
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Test n\u0259tic\u0259si yadda saxlan\u0131lmad\u0131.";
      res.status(500).json({ error: message });
    }
  });
  app.put(
    "/api/school/quiz-attempts/:id/grade",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const attemptId = req.params.id;
        if (!isValidId(attemptId) || !req.schoolUser) {
          res.status(400).json({ error: "N\u0259tic\u0259 identifikatoru d\xFCzg\xFCn deyil." });
          return;
        }
        const existingAttempt = await dbGetQuizAttemptById(attemptId);
        if (!existingAttempt) {
          res.status(404).json({ error: "\u015Eagirdin test n\u0259tic\u0259si tap\u0131lmad\u0131." });
          return;
        }
        const quiz = await dbGetQuizById(existingAttempt.quizId);
        if (!quiz) {
          res.status(404).json({ error: "\u018Flaq\u0259li test tap\u0131lmad\u0131." });
          return;
        }
        if (!canTeacherAccessClass(req.schoolUser, quiz.classId)) {
          res.status(403).json({ error: "Bu sinfin testini yoxlamaq icaz\u0259niz yoxdur." });
          return;
        }
        const body = req.body || {};
        const rawScores = body.openScores && typeof body.openScores === "object" ? body.openScores : {};
        const rawFeedback = body.openFeedback && typeof body.openFeedback === "object" ? body.openFeedback : {};
        const cleanOpenScores = {};
        const cleanOpenFeedback = {};
        let totalScore = 0;
        let maxScore = 0;
        for (const q of quiz.questions) {
          const qPoints = q.points ?? 1;
          maxScore += qPoints;
          if (q.type === "open") {
            const submitted = Number(rawScores[q.id]);
            const clamped = Number.isFinite(submitted) ? Math.min(qPoints, Math.max(0, Math.round(submitted * 10) / 10)) : 0;
            cleanOpenScores[q.id] = clamped;
            totalScore += clamped;
            const fb = sanitizePlainText(rawFeedback[q.id], { maxLength: 600, multiline: true });
            if (fb) cleanOpenFeedback[q.id] = fb;
          } else {
            const chosen = existingAttempt.answers?.[q.id];
            if (typeof chosen === "number" && chosen === q.correctIndex) {
              totalScore += qPoints;
            }
          }
        }
        const safeMaxScore = maxScore > 0 ? maxScore : 1;
        const roundedScore = Math.round(totalScore * 10) / 10;
        const percentage = Math.min(100, Math.max(0, Math.round(roundedScore / safeMaxScore * 100)));
        const grade5 = scoreToFivePointGrade(percentage);
        const updated = await dbUpdateQuizAttemptGradeAndSync({
          attemptId,
          quiz,
          openScores: cleanOpenScores,
          openFeedback: cleanOpenFeedback,
          score: roundedScore,
          maxScore: safeMaxScore,
          percentage,
          grade5,
          teacherName: req.schoolUser.fullName,
          dateTime: getNowDateTimeStr()
        });
        res.json({ ok: true, ...updated });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Qiym\u0259tl\u0259ndirm\u0259 yadda saxlan\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/olympiads",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const subjectClean = sanitizePlainText(body.subject, { maxLength: 80 });
        const competitionClean = sanitizePlainText(body.competition, { maxLength: 180 });
        if (!isValidId(body.studentId) || !subjectClean || !competitionClean || !body.medal) {
          res.status(400).json({ error: "Olimpiada nailiyy\u0259ti m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        const student = await getSchoolUserById(body.studentId);
        if (!student || student.role !== "student") {
          res.status(404).json({ error: "\u015Eagird tap\u0131lmad\u0131." });
          return;
        }
        if (student.classId && !canTeacherAccessClass(req.schoolUser, student.classId)) {
          res.status(403).json({ error: "Bu sinfin \u015Fagirdi \xFC\xE7\xFCn olimpiada qeydiyyat\u0131 icaz\u0259niz yoxdur." });
          return;
        }
        const full = await loadFullSchoolState();
        const cls = full.classes.find((c) => c.id === student.classId);
        const entry = {
          id: `oly_${Date.now()}`,
          studentId: student.id,
          studentName: student.fullName,
          classId: student.classId || "10A_Az",
          className: cls?.name || "10A Az",
          subject: subjectClean,
          competition: competitionClean,
          medal: body.medal,
          points: MEDAL_POINTS[body.medal] || 10,
          date: isValidIsoDate(body.date) ? body.date : getTodayStr(),
          mentorTeacher: sanitizePlainText(body.mentorTeacher, { maxLength: 100 }) || req.schoolUser?.fullName || "F\u0259nn m\xFC\u0259llimi"
        };
        await dbInsertOlympiadEntry(entry);
        res.json({ ok: true, entry });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Olimpiada n\u0259tic\u0259si \u0259lav\u0259 edilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post("/api/school/stem-projects", requireAuth, async (req, res) => {
    try {
      const body = req.body;
      const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
      const summaryClean = sanitizePlainText(body.summary, { maxLength: 1e3, multiline: true });
      if (!titleClean || !summaryClean || !req.schoolUser) {
        res.status(400).json({ error: "STEM layih\u0259si m\u0259lumatlar\u0131 tam deyil." });
        return;
      }
      const full = await loadFullSchoolState();
      const targetClassId = req.schoolUser.role === "student" ? req.schoolUser.classId || full.classes[0]?.id || "10A_Az" : isValidId(body.classId) ? body.classId : req.schoolUser.classId || full.classes[0]?.id || "10A_Az";
      const cls = full.classes.find((c) => c.id === targetClassId);
      const teamMembersClean = sanitizePlainText(body.teamMembers, { maxLength: 300 });
      const teamMembersText = teamMembersClean || req.schoolUser.fullName;
      const project = {
        id: `stem_${Date.now()}`,
        title: titleClean,
        category: body.category || "Robototexnika",
        classId: targetClassId,
        className: cls?.name || "10A Az",
        teamMembers: teamMembersText,
        mentorName: sanitizePlainText(body.mentorName, { maxLength: 100 }) || "H\u0259s\u0259nov Tural",
        summary: summaryClean,
        status: req.schoolUser.role === "student" ? "Haz\u0131rlan\u0131r" : body.status || "Haz\u0131rlan\u0131r",
        score: req.schoolUser.role === "student" ? 85 : Math.min(100, Math.max(20, Number(body.score) || 88)),
        createdAt: getTodayStr()
      };
      await dbInsertStemProject(project);
      res.json({ ok: true, project });
    } catch (err) {
      const message = err instanceof Error ? err.message : "STEM layih\u0259si yarad\u0131lmad\u0131.";
      res.status(500).json({ error: message });
    }
  });
  app.post(
    "/api/school/reset-demo",
    requireAuth,
    requireRole("admin"),
    async (_req, res) => {
      try {
        const state = await resetDatabaseToSeed();
        res.json({ ok: true, state });
      } catch (err) {
        const message = err instanceof Error ? err.message : "S\u0131f\u0131rlama u\u011Fursuz oldu.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.delete(
    "/api/school/exams/:id",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: "Ke\xE7\u0259rli imtahan identifikatoru t\u0259l\u0259b olunur." });
          return;
        }
        await dbDeleteExam(req.params.id);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "KSQ/BSQ l\u0259\u011Fvi",
          targetSummary: `\u0130mtahan ID: ${req.params.id}`,
          details: "Planlanm\u0131\u015F summativ imtahan akademik t\u0259qvimd\u0259n \xE7\u0131xar\u0131ld\u0131."
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "\u0130mtahan silinm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/approvals",
    requireAuth,
    requireRole("teacher", "admin", "parent"),
    async (req, res) => {
      try {
        const body = req.body;
        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        const detailsClean = sanitizePlainText(body.details, { maxLength: 1500, multiline: true });
        if (!body.kind || !titleClean || !detailsClean || !req.schoolUser) {
          res.status(400).json({ error: "T\u0259sdiq sor\u011Fusu m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        if (req.schoolUser.role === "parent" && body.kind !== "parent_request") {
          res.status(403).json({ error: "Valideyn yaln\u0131z icaz\u0259/m\xFCraci\u0259t sor\u011Fusu yarada bil\u0259r." });
          return;
        }
        const item = {
          id: `appr_${Date.now()}`,
          kind: body.kind,
          title: titleClean,
          requesterName: req.schoolUser.fullName,
          requesterRole: req.schoolUser.role,
          classId: isValidId(body.classId) ? body.classId : void 0,
          date: isValidIsoDate(body.date) ? body.date : getTodayStr(),
          details: detailsClean,
          status: "G\xF6zl\u0259m\u0259d\u0259",
          createdAt: getNowDateTimeStr()
        };
        await dbInsertApprovalRequest(item);
        res.json({ ok: true, approval: item });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Sor\u011Fu g\xF6nd\u0259rilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/approvals/review",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        if (!body.id || body.status !== "T\u0259sdiql\u0259ndi" && body.status !== "R\u0259dd edildi") {
          res.status(400).json({ error: "T\u0259sdiq q\u0259rar\u0131 d\xFCzg\xFCn deyil." });
          return;
        }
        const reviewedAt = getNowDateTimeStr();
        const reviewedBy = req.schoolUser?.fullName || "Direktor";
        await dbReviewApprovalRequest({
          id: body.id,
          status: body.status,
          reviewedBy,
          reviewedAt,
          rejectionReason: body.rejectionReason?.trim()
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: reviewedAt,
          actorName: reviewedBy,
          actorRole: "admin",
          actionType: "T\u0259sdiq \u0259m\u0259liyyat\u0131",
          targetSummary: `Sor\u011Fu #${body.id}`,
          details: body.status === "T\u0259sdiql\u0259ndi" ? "Direktor t\u0259r\u0259find\u0259n t\u0259sdiql\u0259ndi." : `R\u0259dd edildi. S\u0259b\u0259b: ${body.rejectionReason?.trim() || "Qeyd edilm\u0259yib"}`
        });
        res.json({ ok: true, reviewedBy, reviewedAt });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Q\u0259rar qeyd\u0259 al\u0131nmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/substitutions",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        if (!body.absentTeacherId || !body.substituteTeacherId || !body.classId || !body.subject?.trim() || !body.date || !body.period) {
          res.status(400).json({ error: "\u018Fv\u0259zetm\u0259 m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        const absentTeacher = await getSchoolUserById(body.absentTeacherId);
        const subTeacher = await getSchoolUserById(body.substituteTeacherId);
        if (!absentTeacher || !subTeacher) {
          res.status(404).json({ error: "M\xFC\u0259llim tap\u0131lmad\u0131." });
          return;
        }
        const sub = {
          id: `sub_${Date.now()}`,
          absentTeacherId: absentTeacher.id,
          absentTeacherName: absentTeacher.fullName,
          substituteTeacherId: subTeacher.id,
          substituteTeacherName: subTeacher.fullName,
          classId: body.classId,
          subject: body.subject.trim(),
          date: body.date,
          period: Number(body.period),
          note: body.note?.trim(),
          createdAt: getNowDateTimeStr()
        };
        await dbInsertSubstitution(sub);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "\u018Fv\u0259zetm\u0259 t\u0259yinat\u0131",
          targetSummary: `${sub.classId} \xB7 ${sub.subject} (${sub.period}-ci d\u0259rs)`,
          details: `${sub.absentTeacherName} \u0259v\u0259zin\u0259 ${sub.substituteTeacherName} t\u0259yin edildi (${sub.date}).`
        });
        res.json({ ok: true, substitution: sub });
      } catch (err) {
        const message = err instanceof Error ? err.message : "\u018Fv\u0259zetm\u0259 qeyd\u0259 al\u0131nmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.delete(
    "/api/school/substitutions/:id",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        await dbDeleteSubstitution(req.params.id);
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "\u018Fv\u0259zetm\u0259 silinm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/rooms",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const nameClean = sanitizePlainText(body.name, { maxLength: 80 });
        if (!nameClean) {
          res.status(400).json({ error: "Kabinet ad\u0131 t\u0259l\u0259b olunur." });
          return;
        }
        const full = await loadFullSchoolState();
        if (full.rooms.some((r) => r.name.trim().toLowerCase() === nameClean.toLowerCase())) {
          res.status(409).json({ error: "Bu adda kabinet art\u0131q m\xF6vcuddur." });
          return;
        }
        const room = {
          id: `room_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          name: nameClean,
          category: sanitizePlainText(body.category, { maxLength: 40 }) || "Kabinet",
          capacity: Math.min(500, Math.max(1, Math.round(Number(body.capacity) || 30))),
          floor: sanitizePlainText(body.floor, { maxLength: 40 }) || void 0
        };
        await dbInsertSchoolRoom(room);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "Kabinet yarad\u0131lmas\u0131",
          targetSummary: room.name,
          details: `Kateqoriya: ${room.category} \xB7 Tutum: ${room.capacity}${room.floor ? ` \xB7 ${room.floor}` : ""}`
        });
        res.json({ ok: true, room });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Kabinet yarad\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.delete(
    "/api/school/rooms/:id",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: "Ke\xE7\u0259rli kabinet identifikatoru t\u0259l\u0259b olunur." });
          return;
        }
        const deleted = await dbDeleteSchoolRoom(req.params.id);
        if (!deleted) {
          res.status(404).json({ error: "Kabinet tap\u0131lmad\u0131." });
          return;
        }
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "Kabinet silinm\u0259si",
          targetSummary: deleted.name,
          details: `M\u0259kt\u0259b kabinet siyah\u0131s\u0131ndan silindi (${deleted.category}).`
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Kabinet silinm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  dbCleanupStaleTempUploads();
  const PUBLIC_IMAGE_MIMES = /* @__PURE__ */ new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
  const HOMEWORK_FILE_MIMES = /* @__PURE__ */ new Set([
    "application/pdf",
    "text/plain",
    "text/csv",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
    "application/x-zip-compressed",
    "video/mp4",
    "video/webm",
    "audio/mpeg",
    "audio/webm",
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif"
  ]);
  const EXT_TO_MIME = {
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".csv": "text/csv",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".ppt": "application/vnd.ms-powerpoint",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".zip": "application/zip",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mp3": "audio/mpeg",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif"
  };
  const MIME_ALIASES = {
    "application/x-pdf": "application/pdf",
    "application/x-zip": "application/zip",
    "application/x-zip-compressed": "application/zip",
    "image/jpg": "image/jpeg"
  };
  function resolveUploadScope(raw) {
    if (raw === "news_image" || raw === "homework_attachment" || raw === "homework_submission" || raw === "quiz_document" || raw === "library_resource" || raw === "proctoring_recording") {
      return raw;
    }
    return "homework_submission";
  }
  function resolveAllowedUploadMime(rawMimeInput, fileName, scope) {
    const allowedSet = scope === "news_image" ? PUBLIC_IMAGE_MIMES : HOMEWORK_FILE_MIMES;
    let candidate = typeof rawMimeInput === "string" ? rawMimeInput.split(";")[0].trim().toLowerCase() : "";
    if (MIME_ALIASES[candidate]) {
      candidate = MIME_ALIASES[candidate];
    }
    if (!candidate || candidate === "application/octet-stream" || !allowedSet.has(candidate)) {
      const extMatch = fileName.toLowerCase().match(/(\.[a-z0-9]+)$/);
      const extMime = extMatch ? EXT_TO_MIME[extMatch[1]] : void 0;
      if (extMime && allowedSet.has(extMime)) {
        return extMime;
      }
    }
    return allowedSet.has(candidate) ? candidate : null;
  }
  const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
  const UPLOAD_CHUNK_SIZE = 4 * 1024 * 1024;
  const pendingChunkUploads = /* @__PURE__ */ new Map();
  function cleanupExpiredPendingUploads() {
    const now = Date.now();
    for (const [id, session] of pendingChunkUploads.entries()) {
      if (now - session.createdAtMs > 60 * 60 * 1e3) {
        pendingChunkUploads.delete(id);
        try {
          if (fs3.existsSync(session.tempPath)) fs3.unlinkSync(session.tempPath);
        } catch {
        }
      }
    }
  }
  app.post("/api/school/files/init", requireAuth, async (req, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
      cleanupExpiredPendingUploads();
      const body = req.body || {};
      const scope = resolveUploadScope(body.scope);
      if (scope === "news_image" && req.schoolUser.role !== "admin") {
        res.status(403).json({ error: "X\u0259b\u0259r \u015F\u0259kli yaln\u0131z direktor t\u0259r\u0259find\u0259n y\xFCkl\u0259n\u0259 bil\u0259r." });
        return;
      }
      if ((scope === "homework_attachment" || scope === "quiz_document" || scope === "library_resource") && req.schoolUser.role !== "teacher" && req.schoolUser.role !== "admin") {
        res.status(403).json({ error: "S\u0259n\u0259d yaln\u0131z m\xFC\u0259llim v\u0259 ya direktor t\u0259r\u0259find\u0259n y\xFCkl\u0259n\u0259 bil\u0259r." });
        return;
      }
      const rawName = sanitizePlainText(body.fileName, { maxLength: 120 }).replace(/[/\\:*?"<>|]/g, "_").trim();
      const safeFileName = rawName || `file_${Date.now()}`;
      const resolvedMime = resolveAllowedUploadMime(body.mimeType, safeFileName, scope);
      if (!resolvedMime) {
        res.status(400).json({
          error: scope === "news_image" ? "Yaln\u0131z PNG, JPG, WEBP v\u0259 ya GIF \u015F\u0259kill\u0259r y\xFCkl\u0259n\u0259 bil\u0259r." : "\u0130caz\u0259 verilm\u0259y\u0259n fayl n\xF6v\xFC (PDF, DOCX, PPTX, XLSX, TXT, ZIP, MP4, MP3, PNG, JPG, WEBP d\u0259st\u0259kl\u0259nir)."
        });
        return;
      }
      const sizeBytes = Number(body.sizeBytes);
      if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
        res.status(400).json({ error: "Fayl m\u0259zmunu bo\u015Fdur." });
        return;
      }
      if (sizeBytes > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: "Fayl \xF6l\xE7\xFCs\xFC maksimum 200 MB ola bil\u0259r." });
        return;
      }
      const expectedChunks = Math.ceil(sizeBytes / UPLOAD_CHUNK_SIZE);
      const totalChunks = Number(body.totalChunks);
      if (!Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > expectedChunks + 2) {
        res.status(400).json({ error: "Fayl hiss\u0259l\u0259rinin say\u0131 d\xFCzg\xFCn deyil." });
        return;
      }
      const uploadId = `upl_${Date.now()}_${crypto4.randomBytes(8).toString("hex")}`;
      const fileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const tempPath = dbGetTempUploadDiskPath(uploadId);
      const finalPath = dbGetUploadDiskPath(fileId);
      if (!tempPath || !finalPath) {
        res.status(500).json({ error: "Fayl yadda\u015F yolu yarad\u0131lmad\u0131." });
        return;
      }
      fs3.writeFileSync(tempPath, Buffer.alloc(0));
      pendingChunkUploads.set(uploadId, {
        uploadId,
        userId: req.schoolUser.id,
        fileId,
        fileName: safeFileName,
        mimeType: resolvedMime,
        sizeBytes,
        scope,
        totalChunks,
        nextChunkIndex: 0,
        receivedBytes: 0,
        tempPath,
        finalPath,
        createdAtMs: Date.now()
      });
      res.json({
        ok: true,
        uploadId,
        chunkSize: UPLOAD_CHUNK_SIZE
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Fayl y\xFCkl\u0259nm\u0259di.";
      res.status(500).json({ error: message });
    }
  });
  const rawChunkUploadMiddleware = express.raw({
    type: () => true,
    limit: 6 * 1024 * 1024
  });
  app.post(
    "/api/school/files/chunk",
    requireAuth,
    (req, res, next) => {
      rawChunkUploadMiddleware(req, res, (err) => {
        if (err) {
          const isTooLarge = typeof err === "object" && err !== null && "type" in err && err.type === "entity.too.large";
          res.status(isTooLarge ? 413 : 400).json({
            error: isTooLarge ? "Fayl hiss\u0259si maksimum 6 MB ola bil\u0259r." : "Fayl hiss\u0259si q\u0259bul edilm\u0259di."
          });
          return;
        }
        next();
      });
    },
    async (req, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: "Unauthorized" });
          return;
        }
        const uploadId = typeof req.query.uploadId === "string" ? req.query.uploadId.trim() : "";
        const chunkIndex = Number(req.query.chunkIndex);
        const session = pendingChunkUploads.get(uploadId);
        if (!session || session.userId !== req.schoolUser.id) {
          res.status(404).json({ error: "Y\xFCkl\u0259m\u0259 sessiyas\u0131 tap\u0131lmad\u0131 v\u0259 ya vaxt\u0131 bitib." });
          return;
        }
        if (!Number.isInteger(chunkIndex) || chunkIndex !== session.nextChunkIndex) {
          res.status(400).json({ error: "Fayl hiss\u0259l\u0259rinin ard\u0131c\u0131ll\u0131\u011F\u0131 pozulub." });
          return;
        }
        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: "Fayl hiss\u0259si bo\u015Fdur." });
          return;
        }
        if (req.body.length > UPLOAD_CHUNK_SIZE + 1024 || session.receivedBytes + req.body.length > session.sizeBytes || session.receivedBytes + req.body.length > MAX_UPLOAD_BYTES) {
          pendingChunkUploads.delete(uploadId);
          try {
            if (fs3.existsSync(session.tempPath)) fs3.unlinkSync(session.tempPath);
          } catch {
          }
          res.status(400).json({ error: "Fayl \xF6l\xE7\xFCs\xFC maksimum 200 MB v\u0259 ya elan edilmi\u015F h\u0259cmi a\u015F\u0131r." });
          return;
        }
        fs3.appendFileSync(session.tempPath, req.body);
        session.receivedBytes += req.body.length;
        session.nextChunkIndex += 1;
        if (session.nextChunkIndex < session.totalChunks) {
          res.json({
            ok: true,
            completed: false,
            receivedBytes: session.receivedBytes
          });
          return;
        }
        pendingChunkUploads.delete(uploadId);
        if (session.receivedBytes !== session.sizeBytes) {
          try {
            if (fs3.existsSync(session.tempPath)) fs3.unlinkSync(session.tempPath);
          } catch {
          }
          res.status(400).json({ error: "Y\xFCkl\u0259n\u0259n fayl tam \xF6t\xFCr\xFClm\u0259di." });
          return;
        }
        fs3.renameSync(session.tempPath, session.finalPath);
        const isPublic = session.scope === "news_image";
        await dbRegisterDiskUploadedFile({
          id: session.fileId,
          fileName: session.fileName,
          mimeType: session.mimeType,
          sizeBytes: session.sizeBytes,
          isPublic,
          scope: session.scope,
          uploadedByUserId: req.schoolUser.id,
          createdAt: getNowDateTimeStr()
        });
        res.json({
          ok: true,
          completed: true,
          file: {
            id: session.fileId,
            fileName: session.fileName,
            mimeType: session.mimeType,
            sizeBytes: session.sizeBytes,
            url: isPublic ? `/api/public/files/${session.fileId}` : `/api/school/files/${session.fileId}`
          }
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Fayl y\xFCkl\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  const rawBinaryUploadMiddleware = express.raw({
    type: "application/octet-stream",
    limit: MAX_UPLOAD_BYTES
  });
  app.post(
    "/api/school/files",
    requireAuth,
    (req, res, next) => {
      rawBinaryUploadMiddleware(req, res, (err) => {
        if (err) {
          const isTooLarge = typeof err === "object" && err !== null && ("type" in err && err.type === "entity.too.large");
          res.status(isTooLarge ? 413 : 400).json({
            error: isTooLarge ? "Fayl \xF6l\xE7\xFCs\xFC maksimum 200 MB ola bil\u0259r." : "Fayl y\xFCkl\u0259n\u0259rk\u0259n x\u0259ta ba\u015F verdi."
          });
          return;
        }
        next();
      });
    },
    async (req, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: "Unauthorized" });
          return;
        }
        const isBinaryUpload = Buffer.isBuffer(req.body);
        const body = !isBinaryUpload && req.body ? req.body : {};
        const rawHeaderName = typeof req.headers["x-file-name"] === "string" ? req.headers["x-file-name"] : "";
        let decodedHeaderName = rawHeaderName;
        if (rawHeaderName) {
          try {
            decodedHeaderName = decodeURIComponent(rawHeaderName);
          } catch {
            decodedHeaderName = rawHeaderName;
          }
        }
        const rawHeaderMime = typeof req.headers["x-file-mime"] === "string" ? req.headers["x-file-mime"] : "";
        const rawHeaderScope = typeof req.headers["x-file-scope"] === "string" ? req.headers["x-file-scope"] : "";
        const scope = resolveUploadScope(isBinaryUpload ? rawHeaderScope : body.scope);
        if (scope === "news_image" && req.schoolUser.role !== "admin") {
          res.status(403).json({ error: "X\u0259b\u0259r \u015F\u0259kli yaln\u0131z direktor t\u0259r\u0259find\u0259n y\xFCkl\u0259n\u0259 bil\u0259r." });
          return;
        }
        if ((scope === "homework_attachment" || scope === "quiz_document" || scope === "library_resource") && req.schoolUser.role !== "teacher" && req.schoolUser.role !== "admin") {
          res.status(403).json({ error: "S\u0259n\u0259d yaln\u0131z m\xFC\u0259llim v\u0259 ya direktor t\u0259r\u0259find\u0259n y\xFCkl\u0259n\u0259 bil\u0259r." });
          return;
        }
        const rawName = sanitizePlainText(isBinaryUpload ? decodedHeaderName : body.fileName, {
          maxLength: 120
        }).replace(/[/\\:*?"<>|]/g, "_").trim();
        const safeFileName = rawName || `file_${Date.now()}`;
        const rawMime = resolveAllowedUploadMime(
          isBinaryUpload ? rawHeaderMime : body.mimeType,
          safeFileName,
          scope
        );
        if (!rawMime) {
          res.status(400).json({
            error: scope === "news_image" ? "Yaln\u0131z PNG, JPG, WEBP v\u0259 ya GIF \u015F\u0259kill\u0259r y\xFCkl\u0259n\u0259 bil\u0259r." : "\u0130caz\u0259 verilm\u0259y\u0259n fayl n\xF6v\xFC (PDF, DOCX, PPTX, XLSX, TXT, ZIP, MP4, MP3, PNG, JPG, WEBP d\u0259st\u0259kl\u0259nir)."
          });
          return;
        }
        let buf;
        if (isBinaryUpload) {
          buf = req.body;
          if (buf.length === 0) {
            res.status(400).json({ error: "Fayl m\u0259zmunu bo\u015Fdur." });
            return;
          }
        } else {
          if (typeof body.dataBase64 !== "string" || !body.dataBase64.trim()) {
            res.status(400).json({ error: "Fayl m\u0259zmunu bo\u015Fdur." });
            return;
          }
          const strippedBase64 = body.dataBase64.includes(",") ? body.dataBase64.slice(body.dataBase64.indexOf(",") + 1).trim() : body.dataBase64.trim();
          if (!/^[A-Za-z0-9+/=\s]+$/.test(strippedBase64)) {
            res.status(400).json({ error: "Fayl format\u0131 d\xFCzg\xFCn deyil." });
            return;
          }
          const cleanBase64 = strippedBase64.replace(/\s+/g, "");
          buf = Buffer.from(cleanBase64, "base64");
        }
        if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
          res.status(400).json({ error: "Fayl \xF6l\xE7\xFCs\xFC maksimum 200 MB ola bil\u0259r." });
          return;
        }
        const fileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const isPublic = scope === "news_image";
        await dbInsertUploadedFileBuffer(
          {
            id: fileId,
            fileName: safeFileName,
            mimeType: rawMime,
            sizeBytes: buf.length,
            isPublic,
            scope,
            uploadedByUserId: req.schoolUser.id,
            createdAt: getNowDateTimeStr()
          },
          buf
        );
        res.json({
          ok: true,
          file: {
            id: fileId,
            fileName: safeFileName,
            mimeType: rawMime,
            sizeBytes: buf.length,
            url: isPublic ? `/api/public/files/${fileId}` : `/api/school/files/${fileId}`
          }
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Fayl y\xFCkl\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.get("/api/public/files/:id", async (req, res) => {
    try {
      if (!isValidId(req.params.id)) {
        res.status(400).json({ error: "Invalid file id" });
        return;
      }
      const file = await dbGetUploadedFileById(req.params.id);
      if (!file || !file.isPublic || !PUBLIC_IMAGE_MIMES.has(file.mimeType)) {
        res.status(404).json({ error: "File not found" });
        return;
      }
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Type", file.mimeType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      if (file.b2Key) {
        const b2Res = await getB2ObjectStream(file.b2Key);
        if (b2Res) {
          if (b2Res.contentLength) res.setHeader("Content-Length", String(b2Res.contentLength));
          b2Res.stream.pipe(res);
          return;
        }
      }
      const diskPath = dbGetUploadDiskPath(req.params.id);
      if (diskPath && fs3.existsSync(diskPath)) {
        fs3.createReadStream(diskPath).pipe(res);
        return;
      }
      const payload = await dbGetUploadedFilePayload(req.params.id);
      if (!payload) {
        res.status(404).json({ error: "File not found" });
        return;
      }
      res.send(payload.buffer);
    } catch {
      res.status(500).json({ error: "Failed loading file" });
    }
  });
  app.get("/api/school/files/:id", requireAuth, async (req, res) => {
    try {
      if (!req.schoolUser || !isValidId(req.params.id)) {
        res.status(400).json({ error: "Fayl identifikatoru d\xFCzg\xFCn deyil." });
        return;
      }
      const file = await dbGetUploadedFileById(req.params.id);
      if (!file) {
        res.status(404).json({ error: "Fayl tap\u0131lmad\u0131." });
        return;
      }
      const acl = canUserAccessFile(req.schoolUser, file);
      if (!acl.allowed) {
        res.status(403).json({
          error: acl.reason || "Bu fayl\u0131 y\xFCkl\u0259m\u0259k icaz\u0259niz yoxdur."
        });
        return;
      }
      const safeMime = PUBLIC_IMAGE_MIMES.has(file.mimeType) || HOMEWORK_FILE_MIMES.has(file.mimeType) ? file.mimeType : "application/octet-stream";
      const isInlineRequested = req.query.inline === "1" || req.query.inline === "true";
      const isMediaMime = safeMime.startsWith("video/") || safeMime.startsWith("audio/");
      const dispositionType = isInlineRequested || isMediaMime ? "inline" : "attachment";
      const safeHeaderFileName = file.fileName.replace(/[\r\n"\\]/g, "_");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Type", safeMime);
      res.setHeader(
        "Content-Disposition",
        `${dispositionType}; filename*=UTF-8''${encodeURIComponent(safeHeaderFileName)}`
      );
      if (file.b2Key) {
        const b2Res = await getB2ObjectStream(file.b2Key, req.headers.range);
        if (!b2Res) {
          res.status(404).json({ error: "Fayl Backblaze B2 yadda\u015F\u0131nda tap\u0131lmad\u0131 (silinmi\u015F ola bil\u0259r)." });
          return;
        }
        res.status(b2Res.statusCode);
        if (b2Res.contentRange) res.setHeader("Content-Range", b2Res.contentRange);
        if (b2Res.contentLength !== void 0) {
          res.setHeader("Content-Length", String(b2Res.contentLength));
        }
        b2Res.stream.pipe(res);
        return;
      }
      const diskPath = dbGetUploadDiskPath(req.params.id);
      const hasDisk = Boolean(diskPath && fs3.existsSync(diskPath));
      const totalSize = hasDisk ? fs3.statSync(diskPath).size : (await dbGetUploadedFilePayload(req.params.id))?.buffer.length ?? 0;
      const rangeHeader = req.headers.range;
      if (rangeHeader && totalSize > 0) {
        const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
        if (!match) {
          res.status(416).setHeader("Content-Range", `bytes */${totalSize}`).end();
          return;
        }
        const start = Number(match[1]);
        const rawEnd = match[2] ? Number(match[2]) : Math.min(totalSize - 1, start + 16 * 1024 * 1024 - 1);
        const end = Math.min(rawEnd, totalSize - 1);
        if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= totalSize) {
          res.status(416).setHeader("Content-Range", `bytes */${totalSize}`).end();
          return;
        }
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${end}/${totalSize}`);
        res.setHeader("Content-Length", String(end - start + 1));
        if (hasDisk) {
          fs3.createReadStream(diskPath, { start, end }).pipe(res);
          return;
        }
        const payload2 = await dbGetUploadedFilePayload(req.params.id);
        res.send(payload2.buffer.subarray(start, end + 1));
        return;
      }
      if (hasDisk) {
        res.setHeader("Content-Length", String(totalSize));
        fs3.createReadStream(diskPath).pipe(res);
        return;
      }
      const payload = await dbGetUploadedFilePayload(req.params.id);
      if (!payload) {
        res.status(404).json({ error: "Fayl tap\u0131lmad\u0131." });
        return;
      }
      res.send(payload.buffer);
    } catch {
      res.status(500).json({ error: "Fayl y\xFCkl\u0259n\u0259rk\u0259n x\u0259ta ba\u015F verdi." });
    }
  });
  app.get("/api/school/files/:id/stream-url", requireAuth, async (req, res) => {
    try {
      if (!req.schoolUser || !isValidId(req.params.id)) {
        res.status(400).json({ error: "Fayl identifikatoru d\xFCzg\xFCn deyil." });
        return;
      }
      const file = await dbGetUploadedFileById(req.params.id);
      if (!file) {
        res.status(404).json({ error: "Fayl tap\u0131lmad\u0131." });
        return;
      }
      const acl = canUserAccessFile(req.schoolUser, file);
      if (!acl.allowed) {
        res.status(403).json({
          error: acl.reason || "Bu fayl\u0131 izl\u0259m\u0259k icaz\u0259niz yoxdur."
        });
        return;
      }
      const safeMime = PUBLIC_IMAGE_MIMES.has(file.mimeType) || HOMEWORK_FILE_MIMES.has(file.mimeType) ? file.mimeType : "application/octet-stream";
      const isInline = req.query.inline !== "0" && req.query.inline !== "false";
      if (file.b2Key) {
        const presignedUrl = await getB2PresignedDownloadUrl(file.b2Key, {
          fileName: file.fileName,
          contentType: safeMime,
          inline: isInline,
          expiresInSec: 900
        });
        if (presignedUrl) {
          res.json({
            ok: true,
            mode: "direct",
            url: presignedUrl,
            mimeType: safeMime,
            fileName: file.fileName
          });
          return;
        }
      }
      res.json({
        ok: true,
        mode: "proxy",
        url: `/api/school/files/${encodeURIComponent(file.id)}?inline=1`,
        mimeType: safeMime,
        fileName: file.fileName
      });
    } catch {
      res.status(500).json({ error: "Video ax\u0131n\u0131 URL-i haz\u0131rlanark\u0259n x\u0259ta ba\u015F verdi." });
    }
  });
  app.post(
    "/api/school/room-bookings",
    requireAuth,
    requireRole("teacher", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const roomClean = sanitizePlainText(body.roomName, { maxLength: 80 });
        const purposeClean = sanitizePlainText(body.purpose, { maxLength: 300 });
        if (!roomClean || !isValidIsoDate(body.date) || !body.period || !purposeClean || !req.schoolUser) {
          res.status(400).json({ error: "Otaq bron m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        const booking = {
          id: `rb_${Date.now()}`,
          roomName: roomClean,
          date: body.date,
          period: Math.min(10, Math.max(1, Number(body.period))),
          teacherId: req.schoolUser.id,
          teacherName: req.schoolUser.fullName,
          purpose: purposeClean,
          status: req.schoolUser.role === "admin" ? "T\u0259sdiql\u0259ndi" : "G\xF6zl\u0259m\u0259d\u0259",
          createdAt: getNowDateTimeStr()
        };
        await dbInsertRoomBooking(booking);
        res.json({ ok: true, booking });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Otaq bronu g\xF6nd\u0259rilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/room-bookings/review",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        if (!isValidId(body.id) || body.status !== "T\u0259sdiql\u0259ndi" && body.status !== "R\u0259dd edildi") {
          res.status(400).json({ error: "Bron q\u0259rar\u0131 d\xFCzg\xFCn deyil." });
          return;
        }
        const reasonClean = sanitizePlainText(body.rejectionReason, { maxLength: 300 });
        await dbReviewRoomBooking({
          id: body.id,
          status: body.status,
          rejectionReason: reasonClean || void 0
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "Otaq bronu q\u0259rar\u0131",
          targetSummary: `Bron #${body.id}`,
          details: `Status: ${body.status}${reasonClean ? ` (${reasonClean})` : ""}`
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Bron yenil\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/students/transfer",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        if (!isValidId(body.studentId) || !isValidId(body.newClassId)) {
          res.status(400).json({ error: "\u015Eagird v\u0259 h\u0259d\u0259f sinif se\xE7ilm\u0259lidir." });
          return;
        }
        const student = await getSchoolUserById(body.studentId);
        if (!student) {
          res.status(404).json({ error: "\u015Eagird tap\u0131lmad\u0131." });
          return;
        }
        await dbTransferStudentClass(body.studentId, body.newClassId);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "\u015Eagird sinif k\xF6\xE7\xFCrm\u0259si",
          targetSummary: student.fullName,
          details: `${student.classId || "\u2014"} \u2192 ${body.newClassId} (b\xFCt\xFCn qiym\u0259t v\u0259 davamiyy\u0259t tarix\xE7\u0259si da\u015F\u0131nd\u0131).`
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "K\xF6\xE7\xFCrm\u0259 u\u011Fursuz oldu.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/students/archive",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        if (!isValidId(body.studentId) || typeof body.archived !== "boolean") {
          res.status(400).json({ error: "Arxivl\u0259m\u0259 parametrl\u0259ri d\xFCzg\xFCn deyil." });
          return;
        }
        const student = await getSchoolUserById(body.studentId);
        if (!student) {
          res.status(404).json({ error: "\u015Eagird tap\u0131lmad\u0131." });
          return;
        }
        const reasonClean = sanitizePlainText(body.archiveReason, { maxLength: 300 });
        const archivedAt = body.archived ? getTodayStr() : void 0;
        await dbSetStudentArchiveStatus({
          studentId: body.studentId,
          archived: body.archived,
          archivedAt,
          archiveReason: reasonClean || void 0
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: body.archived ? "\u015Eagird arxivl\u0259m\u0259" : "Arxivd\u0259n b\u0259rpa",
          targetSummary: student.fullName,
          details: body.archived ? `Arxiv\u0259 ke\xE7irildi. S\u0259b\u0259b: ${reasonClean || "M\u0259zun / Ba\u015Fqa m\u0259kt\u0259b\u0259 ke\xE7id"}` : "\u015Eagird aktiv siyah\u0131ya b\u0259rpa edildi."
        });
        res.json({ ok: true, archivedAt });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Arxiv \u0259m\u0259liyyat\u0131 u\u011Fursuz oldu.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/discipline",
    requireAuth,
    requireRole("admin", "teacher"),
    async (req, res) => {
      try {
        const body = req.body;
        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        const descClean = sanitizePlainText(body.description, { maxLength: 1e3, multiline: true });
        if (!isValidId(body.studentId) || !body.type || !titleClean || !descClean) {
          res.status(400).json({ error: "Qeydiyyat m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        const student = await getSchoolUserById(body.studentId);
        if (!student || student.role !== "student") {
          res.status(404).json({ error: "\u015Eagird tap\u0131lmad\u0131." });
          return;
        }
        if (student.classId && !canTeacherAccessClass(req.schoolUser, student.classId)) {
          res.status(403).json({ error: "Bu sinfin \u015Fagirdi \xFC\xE7\xFCn intizam/t\u0259rif qeydi icaz\u0259niz yoxdur." });
          return;
        }
        const allowedTypes = ["T\u0259rif", "Olimpiada", "\u0130ntizam"];
        const record = {
          id: `disc_${Date.now()}`,
          studentId: student.id,
          studentName: student.fullName,
          classId: student.classId || "10A_Az",
          type: allowedTypes.includes(body.type) ? body.type : "T\u0259rif",
          title: titleClean,
          description: descClean,
          date: getTodayStr(),
          issuedBy: req.schoolUser?.fullName || "Direktor",
          publishedToHonors: false
        };
        const notificationsCreated = await dbInsertDisciplineRecord(record, getNowDateTimeStr());
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: req.schoolUser?.role || "admin",
          actionType: `${record.type} qeydiyyat\u0131`,
          targetSummary: student.fullName,
          details: `${record.title} \u2014 Valideyn\u0259 avtomatik bildiri\u015F g\xF6nd\u0259rildi.`
        });
        res.json({ ok: true, record, notifications: notificationsCreated });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Qeydiyyat \u0259lav\u0259 edilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/discipline/publish-honors",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const fullNameClean = sanitizePlainText(body.fullName, { maxLength: 100 });
        const achievementClean = sanitizePlainText(body.achievement, { maxLength: 200 });
        if (!isValidId(body.recordId) || !fullNameClean || !achievementClean) {
          res.status(400).json({ error: "\u015E\u0259r\u0259f l\xF6vh\u0259si m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        const honor = {
          id: `h_${Date.now()}`,
          fullName: fullNameClean,
          className: sanitizePlainText(body.className, { maxLength: 32 }) || "10A Az",
          achievement: achievementClean,
          metric: sanitizePlainText(body.metric, { maxLength: 80 }) || "Direktor T\u0259\u015F\u0259kk\xFCrnam\u0259si",
          category: sanitizePlainText(body.category, { maxLength: 60 }) || "Akademik U\u011Fur"
        };
        await dbPublishDisciplineToHonors(body.recordId, honor);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "\u015E\u0259r\u0259f L\xF6vh\u0259si n\u0259\u015Fri",
          targetSummary: honor.fullName,
          details: `"${honor.achievement}" ictimai ana s\u0259hif\u0259d\u0259ki \u015E\u0259r\u0259f L\xF6vh\u0259sin\u0259 \xE7\u0131xar\u0131ld\u0131.`
        });
        res.json({ ok: true, honor });
      } catch (err) {
        const message = err instanceof Error ? err.message : "\u015E\u0259r\u0259f l\xF6vh\u0259sin\u0259 \u0259lav\u0259 edilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/director-appointments",
    requireAuth,
    requireRole("parent", "admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const topicClean = sanitizePlainText(body.topic, { maxLength: 200 });
        const timeClean = sanitizePlainText(body.preferredTime, { maxLength: 20 });
        if (!isValidIsoDate(body.preferredDate) || !timeClean || !topicClean || !req.schoolUser) {
          res.status(400).json({ error: "G\xF6r\xFC\u015F t\u0259yinat\u0131 m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        let resolvedStudentName = sanitizePlainText(body.studentName, { maxLength: 100 }) || "\xDCmumi m\xFCraci\u0259t";
        if (body.studentId) {
          if (!isValidId(body.studentId)) {
            res.status(400).json({ error: "\u015Eagird identifikatoru d\xFCzg\xFCn deyil." });
            return;
          }
          if (req.schoolUser.role === "parent" && !req.schoolUser.childIds?.includes(body.studentId)) {
            res.status(403).json({ error: "Yaln\u0131z \xF6z \xF6vlad\u0131n\u0131z \xFC\xE7\xFCn g\xF6r\xFC\u015F t\u0259yin ed\u0259 bil\u0259rsiniz." });
            return;
          }
          const st = await getSchoolUserById(body.studentId);
          if (st) resolvedStudentName = st.fullName;
        }
        const appt = {
          id: `appt_${Date.now()}`,
          parentId: req.schoolUser.id,
          parentName: req.schoolUser.fullName,
          studentId: body.studentId,
          studentName: resolvedStudentName,
          preferredDate: body.preferredDate,
          preferredTime: timeClean,
          topic: topicClean,
          notes: sanitizePlainText(body.notes, { maxLength: 1e3, multiline: true }),
          status: "G\xF6zl\u0259m\u0259d\u0259",
          createdAt: getNowDateTimeStr()
        };
        await dbInsertDirectorAppointment(appt);
        res.json({ ok: true, appointment: appt });
      } catch (err) {
        const message = err instanceof Error ? err.message : "G\xF6r\xFC\u015F sor\u011Fusu g\xF6nd\u0259rilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/director-appointments/update",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const validStatuses = ["G\xF6zl\u0259m\u0259d\u0259", "T\u0259sdiql\u0259ndi", "Tamamland\u0131", "L\u0259\u011Fv edildi"];
        if (!isValidId(body.id) || !body.status || !validStatuses.includes(body.status)) {
          res.status(400).json({ error: "M\xFCraci\u0259t yenil\u0259nm\u0259 m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        const replyClean = sanitizePlainText(body.directorReply, { maxLength: 800, multiline: true });
        await dbUpdateDirectorAppointment({
          id: body.id,
          status: body.status,
          directorReply: replyClean || void 0
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "Direktor g\xF6r\xFC\u015F\xFC cavab\u0131",
          targetSummary: `G\xF6r\xFC\u015F #${body.id}`,
          details: `Status: ${body.status}${replyClean ? ` \xB7 Qeyd: ${replyClean}` : ""}`
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "G\xF6r\xFC\u015F statusu yenil\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  const VALID_FEEDBACK_CATEGORIES = [
    "T\u0259klif",
    "Texniki x\u0259ta",
    "\u015Eikay\u0259t / \u0130rad"
  ];
  const VALID_FEEDBACK_STATUSES = ["Yeni", "Bax\u0131ld\u0131"];
  app.post("/api/public/feedback", feedbackRateLimiter, async (req, res) => {
    try {
      const body = req.body || {};
      const category = typeof body.category === "string" ? body.category : "";
      if (!VALID_FEEDBACK_CATEGORIES.includes(category)) {
        res.status(400).json({ error: "Kateqoriya d\xFCzg\xFCn se\xE7ilm\u0259yib." });
        return;
      }
      const messageClean = sanitizePlainText(body.message, {
        maxLength: 2e3,
        multiline: true
      });
      if (messageClean.length < 5) {
        res.status(400).json({ error: "Mesaj \u0259n az\u0131 5 simvoldan ibar\u0259t olmal\u0131d\u0131r." });
        return;
      }
      const senderNameClean = sanitizePlainText(body.senderName, { maxLength: 100 }) || "Qonaq";
      const senderClassClean = sanitizePlainText(body.senderClass, { maxLength: 40 });
      const item = {
        id: `fb_${Date.now()}_${crypto4.randomBytes(3).toString("hex")}`,
        senderName: senderNameClean,
        senderRole: "guest",
        senderClass: senderClassClean || void 0,
        category,
        message: messageClean,
        createdAt: getNowDateTimeStr(),
        status: "Yeni"
      };
      await dbInsertFeedback(item);
      res.status(201).json({ ok: true, id: item.id });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Geri bildirim g\xF6nd\u0259rilm\u0259di.";
      res.status(500).json({ error: message });
    }
  });
  app.post("/api/school/feedback", requireAuth, feedbackRateLimiter, async (req, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: "Giri\u015F t\u0259l\u0259b olunur." });
        return;
      }
      const body = req.body || {};
      const category = typeof body.category === "string" ? body.category : "";
      if (!VALID_FEEDBACK_CATEGORIES.includes(category)) {
        res.status(400).json({ error: "Kateqoriya d\xFCzg\xFCn se\xE7ilm\u0259yib." });
        return;
      }
      const messageClean = sanitizePlainText(body.message, {
        maxLength: 2e3,
        multiline: true
      });
      if (messageClean.length < 5) {
        res.status(400).json({ error: "Mesaj \u0259n az\u0131 5 simvoldan ibar\u0259t olmal\u0131d\u0131r." });
        return;
      }
      const senderClass = dbGetClassNameById(req.schoolUser.classId) || dbGetClassNameById(req.schoolUser.homeroomClassId);
      const item = {
        id: `fb_${Date.now()}_${crypto4.randomBytes(3).toString("hex")}`,
        senderName: req.schoolUser.fullName,
        senderRole: req.schoolUser.role,
        senderClass,
        category,
        message: messageClean,
        createdAt: getNowDateTimeStr(),
        status: "Yeni"
      };
      await dbInsertFeedback(item);
      res.status(201).json({
        ok: true,
        id: item.id,
        feedback: req.schoolUser.role === "admin" ? item : void 0
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Geri bildirim g\xF6nd\u0259rilm\u0259di.";
      res.status(500).json({ error: message });
    }
  });
  app.post(
    "/api/school/feedback/:id/status",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const id = req.params.id;
        const body = req.body || {};
        const status = typeof body.status === "string" ? body.status : "";
        if (!isValidId(id) || !VALID_FEEDBACK_STATUSES.includes(status)) {
          res.status(400).json({ error: "Sor\u011Fu parametrl\u0259ri d\xFCzg\xFCn deyil." });
          return;
        }
        const updated = await dbUpdateFeedbackStatus(id, status);
        if (!updated) {
          res.status(404).json({ error: "Geri bildirim tap\u0131lmad\u0131." });
          return;
        }
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "Geri bildirim statusu",
          targetSummary: `${updated.category} \xB7 ${updated.senderName}`,
          details: `Status: ${updated.status}`
        });
        res.json({ ok: true, feedback: updated });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Status yenil\u0259nm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.delete(
    "/api/school/feedback/:id",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const id = req.params.id;
        if (!isValidId(id)) {
          res.status(400).json({ error: "\u0130dentifikator d\xFCzg\xFCn deyil." });
          return;
        }
        const deleted = await dbDeleteFeedback(id);
        if (!deleted) {
          res.status(404).json({ error: "Geri bildirim tap\u0131lmad\u0131." });
          return;
        }
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "Geri bildirim silindi",
          targetSummary: `Bildirim #${id}`,
          details: "Direktor t\u0259r\u0259find\u0259n silindi."
        });
        res.json({ ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Geri bildirim silinm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.post(
    "/api/school/notifications/urgent",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        const body = req.body;
        const titleClean = sanitizePlainText(body.title, { maxLength: 180 });
        const msgClean = sanitizePlainText(body.message, { maxLength: 1500, multiline: true });
        if (!body.scope || !titleClean || !msgClean) {
          res.status(400).json({ error: "T\u0259cili elan m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        const created = await dbSendUrgentBroadcast({
          scope: body.scope,
          classId: isValidId(body.classId) ? body.classId : void 0,
          title: titleClean,
          message: msgClean,
          dateTime: getNowDateTimeStr()
        });
        await dbInsertAuditLog({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: "admin",
          actionType: "T\u0259cili Elan yay\u0131m\u0131",
          targetSummary: body.scope === "all" ? "B\xFCt\xFCn m\u0259kt\u0259b" : body.scope === "teachers" ? "M\xFC\u0259llim hey\u0259ti" : `Sinif: ${body.classId}`,
          details: `${titleClean} \u2014 ${msgClean.slice(0, 120)}`
        });
        res.json({ ok: true, notifications: created });
      } catch (err) {
        const message = err instanceof Error ? err.message : "T\u0259cili elan g\xF6nd\u0259rilm\u0259di.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.get("/api/chat/messages", requireAuth, async (req, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
      const messages = await dbGetChatMessagesForUser(req.schoolUser.id);
      res.json({ messages });
    } catch {
      res.status(500).json({ error: "Mesajlar y\xFCkl\u0259nm\u0259di." });
    }
  });
  app.post("/api/mind-ai/chat", requireAuth, aiRateLimiter, async (req, res) => {
    try {
      if (!req.schoolUser) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }
      const body = req.body || {};
      const lang = body.lang === "ru" || body.lang === "en" ? body.lang : "az";
      const serverLock = dbGetActiveAssessmentLock(req.schoolUser.id);
      if (serverLock.active) {
        const lockMsg = lang === "ru" ? "\u0412\u043E \u0432\u0440\u0435\u043C\u044F \u044D\u043A\u0437\u0430\u043C\u0435\u043D\u0430 KSQ/BSQ \u0430\u0441\u0441\u0438\u0441\u0442\u0435\u043D\u0442 Mind AI \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D." : lang === "en" ? "Mind AI is locked during an active KSQ/BSQ assessment." : "KSQ / BSQ imtahan\u0131 zaman\u0131 Mind AI akademik d\xFCr\xFCstl\xFCk qaydalar\u0131na uy\u011Fun olaraq m\xFCv\u0259qq\u0259ti deaktiv edilib.";
        res.status(403).json({
          error: lockMsg,
          code: "ASSESSMENT_LOCKED",
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: getMindAiRemainingForUser(req.schoolUser.id)
        });
        return;
      }
      const sensitiveTerms = await getSensitiveTermsForUser(req.schoolUser);
      const incomingMessages = Array.isArray(body.messages) ? body.messages : [];
      const cleanedMessages = incomingMessages.filter((m) => m && typeof m.text === "string" && m.text.trim().length > 0).slice(-3).map((m) => ({
        role: m.role === "model" ? "model" : "user",
        text: scrubAiPrivacyData(
          sanitizePlainText(m.text, { maxLength: 3500, multiline: true }),
          sensitiveTerms
        )
      })).filter((m) => m.text.length > 0);
      if (cleanedMessages.length === 0) {
        res.status(400).json({
          error: "Sual m\u0259tni bo\u015F ola bilm\u0259z.",
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: getMindAiRemainingForUser(req.schoolUser.id)
        });
        return;
      }
      const quota = consumeMindAiDailyQuota(req.schoolUser.id);
      if (!quota.allowed) {
        const limitMsg = lang === "ru" ? "\u0412\u044B \u0434\u043E\u0441\u0442\u0438\u0433\u043B\u0438 \u0434\u043D\u0435\u0432\u043D\u043E\u0433\u043E \u043B\u0438\u043C\u0438\u0442\u0430 \u0432 10 \u0437\u0430\u043F\u0440\u043E\u0441\u043E\u0432 \u043A Mind AI. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0441\u043D\u043E\u0432\u0430 \u0437\u0430\u0432\u0442\u0440\u0430." : lang === "en" ? "Daily limit of 10 Mind AI requests reached. Please try again tomorrow." : "\u0130stifad\u0259\xE7i ba\u015F\u0131na g\xFCnd\u0259lik 10 Mind AI sor\u011Fu limitin\u0259 \xE7atm\u0131s\u0131n\u0131z. Sabah yenid\u0259n c\u0259hd edin.";
        res.status(429).json({
          error: limitMsg,
          code: "DAILY_LIMIT_EXCEEDED",
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: 0
        });
        return;
      }
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        const missingKeyMsg = lang === "ru" ? "\u041A\u043B\u044E\u0447 GEMINI_API_KEY \u043D\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D \u0432 Settings > Secrets." : lang === "en" ? "GEMINI_API_KEY is not configured in Settings > Secrets." : "GEMINI_API_KEY konfiqurasiya edilm\u0259yib (Settings > Secrets b\xF6lm\u0259sind\u0259n yoxlay\u0131n).";
        res.status(503).json({
          error: missingKeyMsg,
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: quota.remaining
        });
        return;
      }
      const userRole = req.schoolUser.role;
      const contextSummary = await buildAnonymizedMindAiContext(req.schoolUser);
      const languageRule = lang === "ru" ? "\u041E\u0442\u0432\u0435\u0447\u0430\u0439 \u0441\u0442\u0440\u043E\u0433\u043E \u043D\u0430 \u0433\u0440\u0430\u043C\u043E\u0442\u043D\u043E\u043C, \u0434\u043E\u0431\u0440\u043E\u0436\u0435\u043B\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u043C \u0440\u0443\u0441\u0441\u043A\u043E\u043C \u044F\u0437\u044B\u043A\u0435." : lang === "en" ? "Respond strictly in clear, encouraging academic English." : "Cavablar\u0131n\u0131 yaln\u0131z s\u0259lis, ayd\u0131n v\u0259 r\u0259smi Az\u0259rbaycan dilind\u0259 yaz.";
      const rolePolicyMap = {
        student: `\u0130stifad\u0259\xE7i rolu: \u015EAG\u0130RD (anonim akademik rejim).
S\u0259n \u015Fagird\u0259 m\xF6vzunu d\u0259rk etm\u0259kd\u0259 k\xF6m\u0259k ed\u0259n Sokratik m\xFC\u0259llims\u0259n.
Q\u018FT\u0130 QAYDA:
- He\xE7 vaxt test sual\u0131n\u0131n, ev tap\u015F\u0131r\u0131\u011F\u0131n\u0131n, t\u0259nliyin v\u0259 ya \xE7al\u0131\u015Fman\u0131n haz\u0131r son cavab\u0131n\u0131 (variant h\u0259rfini A/B/C/D v\u0259 ya yekun r\u0259q\u0259m/h\u0259lli) birba\u015Fa DEM\u018F!
- \u015Eagird "cavab\u0131 de", "hans\u0131 variantd\u0131r?", "haz\u0131r h\u0259ll et" des\u0259 bel\u0259, n\u0259zak\u0259tl\u0259 izah et ki, Mind AI haz\u0131r cavab vermir \u2014 \u0259v\u0259zind\u0259 qaydan\u0131/d\xFCsturu izah et, ilk ki\xE7ik add\u0131m\u0131 g\xF6st\u0259r v\u0259 n\xF6vb\u0259ti add\u0131m\u0131 \u015Fagirdin tapmas\u0131 \xFC\xE7\xFCn y\xF6nl\u0259ndirici sual ver.
- \u0130st\u0259s\u0259, f\u0259rqli r\u0259q\u0259ml\u0259rl\u0259 ox\u015Far n\xFCmun\u0259 \xFCz\u0259rind\u0259 izah ver.`,
        teacher: `\u0130stifad\u0259\xE7i rolu: M\xDC\u018FLL\u0130M (anonim pedaqoji rejim).
S\u0259n m\xFC\u0259llimin pedaqoji k\xF6m\u0259k\xE7isis\u0259n: d\u0259rs plan\u0131 strukturu, differensial tap\u015F\u0131r\u0131q ideyalar\u0131, KSQ/BSQ qiym\u0259tl\u0259ndirm\u0259 rubrikalar\u0131 v\u0259 valideynl\u0259r\u0259 n\u0259zak\u0259tli r\u0259smi m\u0259ktub \u015Fablonlar\u0131 haz\u0131rlama\u011Fa k\xF6m\u0259k edirs\u0259n.
QAYDA: \u015Eagirdl\u0259rin \u015F\u0259xsi m\u0259lumatlar\u0131n\u0131 v\u0259 ya aktiv KSQ/BSQ imtahan cavablar\u0131n\u0131 yayma; yaln\u0131z t\u0259dris metodikas\u0131 v\u0259 pedaqoji t\xF6vsiy\u0259l\u0259r ver.`,
        admin: `\u0130stifad\u0259\xE7i rolu: D\u0130REKTOR / \u0130NZ\u0130BAT\xC7I (anonim idar\u0259etm\u0259 rejimi).
S\u0259n 147 THFL r\u0259hb\u0259rliyinin idar\u0259etm\u0259 m\xFC\u015Faviris\u0259n: \xFCmumi t\u0259dris planlamas\u0131, t\u0259dbirl\u0259r c\u0259dv\u0259li v\u0259 r\u0259smi elan/x\u0259b\u0259r m\u0259tnl\u0259rinin haz\u0131rlanmas\u0131nda d\u0259st\u0259k olursan. Q\u0131sa v\u0259 icra oluna bil\u0259n t\u0259klifl\u0259r ver.`,
        parent: `\u0130stifad\u0259\xE7i rolu: VAL\u0130DEYN (anonim b\u0259l\u0259d\xE7i rejim).
S\u0259n valideyn b\u0259l\u0259d\xE7isis\u0259n: KSQ/BSQ qiym\u0259tl\u0259ndirm\u0259 qaydas\u0131n\u0131 (40% KSQ + 60% BSQ) sad\u0259 dild\u0259 izah et, evd\u0259 \xF6yr\u0259nm\u0259 d\u0259st\u0259yi \xFCsullar\u0131 t\u0259klif et, m\xFC\u0259llim\u0259 g\xF6nd\u0259ril\u0259c\u0259k n\u0259zak\u0259tli m\xFCraci\u0259t \u015Fablonlar\u0131 yazma\u011Fa k\xF6m\u0259k et.
QAYDA: Ev tap\u015F\u0131r\u0131\u011F\u0131 v\u0259 ya test suallar\u0131 \xFC\xE7\xFCn birba\u015Fa haz\u0131r cavab verm\u0259.`
      };
      const systemInstruction = `S\u0259n 147 n\xF6mr\u0259li Texniki-Humanitar F\u0259nl\u0259r Liseyinin (147 THFL) r\u0259smi s\xFCni intellekt k\xF6m\u0259k\xE7isi "Mind AI"-san.
${languageRule}
${rolePolicyMap[userRole]}

\xDCmumi prinsipl\u0259r:
- Cavablar\u0131 y\u0131\u011Fcam, strukturla\u015Fd\u0131r\u0131lm\u0131\u015F (q\u0131sa abzaslar v\u0259 n\xF6qt\u0259li siyah\u0131larla) yaz.
- \u015Eagird v\u0259 ya istifad\u0259\xE7i tap\u015F\u0131r\u0131q/imtahan sual\u0131n\u0131n birba\u015Fa cavab\u0131n\u0131 ist\u0259dikd\u0259 \u018FSLA yekun cavab\u0131 verm\u0259 \u2014 h\u0259mi\u015F\u0259 ipucu, d\xFCstur v\u0259 add\u0131m-add\u0131m d\xFC\u015F\xFCnm\u0259 istiqam\u0259ti ver.
- He\xE7 bir f\u0259rdi \u015F\u0259xs ad\u0131, qiym\u0259t v\u0259 ya \u0259laq\u0259 m\u0259lumat\u0131 soru\u015Fma v\u0259 ya payla\u015Fma.

Anonim portal konteksti:
${contextSummary || "\u018Flav\u0259 kontekst t\u0259qdim edilm\u0259yib."}`;
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build"
          }
        }
      });
      const contents = cleanedMessages.map((m) => ({
        role: m.role === "model" ? "model" : "user",
        parts: [{ text: m.text }]
      }));
      let replyText = "";
      try {
        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }
          }
        });
        replyText = (response.text || "").trim();
      } catch (aiErr) {
        const rawErr = aiErr instanceof Error ? aiErr.message : String(aiErr);
        const statusCode = typeof aiErr?.status === "number" ? aiErr.status : void 0;
        const isRateLimited = statusCode === 429 || rawErr.includes("429") || rawErr.toUpperCase().includes("RESOURCE_EXHAUSTED");
        if (isRateLimited) {
          const busyMsg = lang === "ru" ? "\u0421\u0435\u0440\u0432\u0438\u0441 Mind AI \u0441\u0435\u0439\u0447\u0430\u0441 \u043F\u0435\u0440\u0435\u0433\u0440\u0443\u0436\u0435\u043D (429). \u041F\u043E\u0436\u0430\u043B\u0443\u0439\u0441\u0442\u0430, \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u043F\u043E\u043F\u044B\u0442\u043A\u0443 \u0447\u0443\u0442\u044C \u043F\u043E\u0437\u0436\u0435." : lang === "en" ? "Mind AI service is temporarily rate-limited (429). Please try again shortly." : "Mind AI xidm\u0259tind\u0259 m\xFCv\u0259qq\u0259ti sor\u011Fu s\u0131xl\u0131\u011F\u0131 (429) yaran\u0131b. Z\u0259hm\u0259t olmasa bir ne\xE7\u0259 saniy\u0259 sonra yenid\u0259n c\u0259hd edin.";
          res.status(429).json({
            error: busyMsg,
            code: "UPSTREAM_RATE_LIMIT",
            dailyLimit: MIND_AI_DAILY_LIMIT,
            remaining: quota.remaining
          });
          return;
        }
        console.error("Mind AI upstream error:", rawErr);
        res.status(502).json({
          error: lang === "ru" ? "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u043E\u043B\u0443\u0447\u0438\u0442\u044C \u043E\u0442\u0432\u0435\u0442 \u043E\u0442 Mind AI. \u041F\u043E\u0440\u0442\u0430\u043B \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442 \u0432 \u0448\u0442\u0430\u0442\u043D\u043E\u043C \u0440\u0435\u0436\u0438\u043C\u0435." : lang === "en" ? "Unable to reach Mind AI right now. Other portal features remain unaffected." : "Mind AI xidm\u0259tind\u0259n m\xFCv\u0259qq\u0259ti cavab al\u0131na bilm\u0259di. Portal\u0131n dig\u0259r b\xF6lm\u0259l\u0259ri normal i\u015Fl\u0259yir.",
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: quota.remaining
        });
        return;
      }
      if (!replyText) {
        res.status(502).json({
          error: "Mind AI cavab formala\u015Fd\u0131ra bilm\u0259di. Z\u0259hm\u0259t olmasa sual\u0131 bir q\u0259d\u0259r f\u0259rqli yaz\u0131n.",
          dailyLimit: MIND_AI_DAILY_LIMIT,
          remaining: quota.remaining
        });
        return;
      }
      res.json({
        reply: replyText,
        dailyLimit: MIND_AI_DAILY_LIMIT,
        remaining: quota.remaining
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Mind AI x\u0259tas\u0131 ba\u015F verdi.";
      console.error("Mind AI error:", err);
      res.status(500).json({ error: msg });
    }
  });
  const VALID_VIOLATION_TYPES = /* @__PURE__ */ new Set([
    "tab_switch",
    "fullscreen_exit",
    "camera_stopped",
    "mic_stopped",
    "screen_stopped",
    "audio_spike"
  ]);
  const MAX_PROCTOR_FRAME_CHARS = 28e4;
  const proctoringSessions = /* @__PURE__ */ new Map();
  const proctorMonitors = /* @__PURE__ */ new Map();
  const canMonitorClass = (user, classId) => {
    if (user.role === "admin") return true;
    if (user.role !== "teacher") return false;
    return canTeacherAccessClass(user, classId || "");
  };
  const PROCTOR_FRAME_THROTTLE_MS = 2e3;
  const pendingProctorFrameUpdates = /* @__PURE__ */ new Map();
  let proctorFrameFlushTimer = null;
  const emitToProctorMonitors = (payload, classId) => {
    if (proctorMonitors.size === 0) return;
    const encoded = JSON.stringify(payload);
    for (const [monitorWs, monitorUser] of proctorMonitors.entries()) {
      if (monitorWs.readyState !== WebSocket.OPEN) continue;
      if (classId && !canMonitorClass(monitorUser, classId)) continue;
      monitorWs.send(encoded);
    }
  };
  const scheduleProctorFrameFlush = () => {
    if (proctorFrameFlushTimer || proctorMonitors.size === 0) return;
    proctorFrameFlushTimer = setTimeout(() => {
      proctorFrameFlushTimer = null;
      if (pendingProctorFrameUpdates.size === 0) return;
      const batch = Array.from(pendingProctorFrameUpdates.values());
      pendingProctorFrameUpdates.clear();
      if (proctorMonitors.size === 0) return;
      for (const session of batch) {
        emitToProctorMonitors({ type: "proctor:student_update", session }, session.classId);
      }
    }, PROCTOR_FRAME_THROTTLE_MS);
    proctorFrameFlushTimer.unref();
  };
  const getVisibleProctoringSnapshots = (user) => {
    const list = [];
    for (const entry of proctoringSessions.values()) {
      if (canMonitorClass(user, entry.snapshot.classId)) {
        list.push(entry.snapshot);
      }
    }
    return list;
  };
  app.get(
    "/api/school/proctoring/active",
    requireAuth,
    requireRole("admin", "teacher"),
    async (req, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: "Unauthorized" });
          return;
        }
        res.json({ ok: true, sessions: getVisibleProctoringSnapshots(req.schoolUser) });
      } catch {
        res.status(500).json({ error: "Aktiv proktorinq sessiyalar\u0131 y\xFCkl\u0259nm\u0259di." });
      }
    }
  );
  app.get(
    "/api/school/proctoring/recordings",
    requireAuth,
    requireRole("admin", "teacher"),
    async (req, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: "Unauthorized" });
          return;
        }
        const all = await dbListProctoringRecordings();
        const recordings = req.schoolUser.role === "admin" ? all : all.filter((r) => canMonitorClass(req.schoolUser, r.classId));
        res.json({ ok: true, recordings });
      } catch {
        res.status(500).json({ error: "Proktorinq qeydl\u0259ri y\xFCkl\u0259nm\u0259di." });
      }
    }
  );
  app.post(
    "/api/school/proctoring/recordings",
    requireAuth,
    requireRole("student", "teacher", "admin"),
    async (req, res) => {
      try {
        if (!req.schoolUser) {
          res.status(401).json({ error: "Unauthorized" });
          return;
        }
        const body = req.body || {};
        if (!isValidId(body.quizId) || !isValidId(body.fileId)) {
          res.status(400).json({ error: "Proktorinq m\u0259lumatlar\u0131 tam deyil." });
          return;
        }
        const quiz = await dbGetQuizById(body.quizId);
        if (!quiz) {
          res.status(404).json({ error: "\u0130mtahan tap\u0131lmad\u0131." });
          return;
        }
        const uploaded = await dbGetUploadedFileById(body.fileId);
        if (!uploaded) {
          res.status(404).json({ error: "Video qeyd fayl\u0131 tap\u0131lmad\u0131." });
          return;
        }
        if (uploaded.uploadedByUserId !== req.schoolUser.id && req.schoolUser.role !== "admin") {
          res.status(403).json({ error: "Bu qeyd fayl\u0131 siz\u0259 m\u0259xsus deyil." });
          return;
        }
        const full = await loadFullSchoolState();
        const studentClassId = req.schoolUser.classId || quiz.classId;
        const cls = full.classes.find((c) => c.id === studentClassId);
        const cleanViolations = Array.isArray(body.violations) ? body.violations.slice(0, 100).filter((v) => v && VALID_VIOLATION_TYPES.has(v.type)).map((v, idx) => ({
          id: isValidId(v.id) ? v.id : `pv_${Date.now()}_${idx}`,
          type: v.type,
          timestamp: sanitizePlainText(v.timestamp || getNowDateTimeStr(), { maxLength: 40 }),
          detail: v.detail ? sanitizePlainText(v.detail, { maxLength: 160 }) : void 0
        })) : [];
        const recording = {
          id: `prec_${Date.now()}_${crypto4.randomBytes(3).toString("hex")}`,
          quizId: quiz.id,
          quizTitle: quiz.title,
          subject: quiz.subject,
          assessmentType: quiz.assessmentType || "KSQ",
          studentId: req.schoolUser.id,
          studentName: req.schoolUser.fullName,
          classId: studentClassId,
          className: cls?.name || studentClassId,
          fileId: uploaded.id,
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          durationSec: Math.max(0, Math.min(21600, Math.round(Number(body.durationSec) || 0))),
          startedAt: sanitizePlainText(body.startedAt || getNowDateTimeStr(), { maxLength: 40 }),
          endedAt: sanitizePlainText(body.endedAt || getNowDateTimeStr(), { maxLength: 40 }),
          tabSwitchCount: Math.max(0, Math.min(500, Math.round(Number(body.tabSwitchCount) || 0))),
          violations: cleanViolations,
          cameraEnabled: Boolean(body.cameraEnabled),
          micEnabled: Boolean(body.micEnabled),
          screenEnabled: Boolean(body.screenEnabled),
          attemptId: isValidId(body.attemptId) ? body.attemptId : void 0,
          b2Key: uploaded.b2Key || void 0,
          storageProvider: uploaded.storageProvider || "local",
          videoExpired: false
        };
        await dbInsertProctoringRecording(recording);
        emitToProctorMonitors({ type: "proctor:recording_saved", recording }, recording.classId);
        res.json({ ok: true, recording });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Proktorinq qeydi saxlan\u0131lmad\u0131.";
        res.status(500).json({ error: message });
      }
    }
  );
  app.delete(
    "/api/school/proctoring/recordings/:id",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      try {
        if (!isValidId(req.params.id)) {
          res.status(400).json({ error: "Qeyd identifikatoru d\xFCzg\xFCn deyil." });
          return;
        }
        const existing = await dbGetProctoringRecordingById(req.params.id);
        if (!existing) {
          res.status(404).json({ error: "Proktorinq qeydi tap\u0131lmad\u0131." });
          return;
        }
        await dbDeleteProctoringRecording(req.params.id);
        await dbInsertAuditLog({
          id: `aud_${Date.now()}`,
          timestamp: getNowDateTimeStr(),
          actorName: req.schoolUser?.fullName || "Direktor",
          actorRole: req.schoolUser?.role || "admin",
          actionType: "Proktorinq qeydi silindi",
          targetSummary: `${existing.studentName} \xB7 ${existing.quizTitle}`,
          details: `Video qeyd (${existing.fileName}) direktor t\u0259r\u0259find\u0259n silindi.`
        });
        emitToProctorMonitors({ type: "proctor:recording_deleted", recordingId: existing.id });
        res.json({ ok: true });
      } catch {
        res.status(500).json({ error: "Proktorinq qeydi silinm\u0259di." });
      }
    }
  );
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path2.resolve(__dirname, "dist");
    const manifestPath = path2.join(distDir, "manifest.json");
    const swPath = path2.join(distDir, "sw.js");
    app.get("/manifest.json", (_req, res) => {
      if (!fs3.existsSync(manifestPath)) {
        res.status(404).json({ error: "manifest.json not found" });
        return;
      }
      res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.sendFile(manifestPath);
    });
    app.get("/sw.js", (_req, res) => {
      if (!fs3.existsSync(swPath)) {
        res.status(404).type("application/javascript").send("// sw.js not found");
        return;
      }
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Service-Worker-Allowed", "/");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.sendFile(swPath);
    });
    app.use(
      "/assets",
      express.static(path2.join(distDir, "assets"), {
        maxAge: "1y",
        etag: true,
        immutable: true
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: "7d",
        etag: true,
        immutable: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache");
          }
        }
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path2.join(distDir, "index.html"));
    });
  }
  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: "/ws",
    verifyClient: ({ origin, req }) => isOriginAllowed(
      origin,
      req.headers.host,
      allowedOrigins,
      req.headers["x-forwarded-host"]
    )
  });
  const wsUsers = /* @__PURE__ */ new Map();
  const userSockets = /* @__PURE__ */ new Map();
  const registerSocket = (ws, user) => {
    wsUsers.set(ws, user);
    let set = userSockets.get(user.id);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      userSockets.set(user.id, set);
    }
    set.add(ws);
  };
  const unregisterSocket = (ws) => {
    proctorMonitors.delete(ws);
    const u = wsUsers.get(ws);
    wsUsers.delete(ws);
    if (u) {
      const set = userSockets.get(u.id);
      if (set) {
        set.delete(ws);
        if (set.size === 0) userSockets.delete(u.id);
      }
    }
    for (const [key, entry] of proctoringSessions.entries()) {
      if (entry.socket === ws) {
        const classId = entry.snapshot.classId;
        proctoringSessions.delete(key);
        pendingProctorFrameUpdates.delete(key);
        emitToProctorMonitors({ type: "proctor:student_left", sessionKey: key }, classId);
      }
    }
  };
  const emitToUsers = (userIds, payload) => {
    if (userIds.length === 0) return;
    let encoded = null;
    const seen = /* @__PURE__ */ new Set();
    for (const uid of userIds) {
      const sockets = userSockets.get(uid);
      if (!sockets) continue;
      for (const client of sockets) {
        if (!seen.has(client) && client.readyState === WebSocket.OPEN) {
          seen.add(client);
          if (encoded === null) {
            encoded = JSON.stringify(payload);
          }
          client.send(encoded);
        }
      }
    }
  };
  wss.on("connection", (ws) => {
    let authedUser = null;
    const authTimeout = setTimeout(() => {
      if (!authedUser && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "auth:error", error: "Authentication timeout" }));
        ws.close(4001, "Unauthorized");
      }
    }, 5e3);
    ws.on("close", () => {
      clearTimeout(authTimeout);
      unregisterSocket(ws);
    });
    ws.on("message", async (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        if (!authedUser) {
          if (data.type !== "auth" || typeof data.token !== "string") {
            ws.send(JSON.stringify({ type: "auth:error", error: "Authentication required" }));
            ws.close(4001, "Unauthorized");
            return;
          }
          const verifiedUser = await resolveSchoolUserFromToken(data.token);
          if (!verifiedUser) {
            ws.send(JSON.stringify({ type: "auth:error", error: "Invalid token" }));
            ws.close(4001, "Unauthorized");
            return;
          }
          clearTimeout(authTimeout);
          authedUser = verifiedUser;
          registerSocket(ws, authedUser);
          const messages = await dbGetChatMessagesForUser(authedUser.id);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "chat:init", messages }));
          }
          return;
        }
        if (data.type === "chat:send" && data.message) {
          const incoming = data.message;
          const cleanText = sanitizePlainText(incoming.text, {
            maxLength: 2e3,
            multiline: true
          });
          if (!isValidId(incoming.recipientId) || !cleanText) {
            return;
          }
          const recipient = await getSchoolUserById(incoming.recipientId);
          if (!recipient) return;
          const canonicalMsg = {
            id: isValidId(incoming.id) ? incoming.id : `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderId: authedUser.id,
            senderName: authedUser.fullName,
            senderRole: authedUser.role,
            recipientId: recipient.id,
            recipientName: recipient.fullName,
            studentName: incoming.studentName ? sanitizePlainText(incoming.studentName, { maxLength: 100 }) : void 0,
            text: cleanText,
            createdAt: getNowDateTimeStr(),
            readByRecipient: false
          };
          await dbInsertChatMessage(canonicalMsg);
          emitToUsers([authedUser.id, recipient.id], {
            type: "chat:message",
            message: canonicalMsg
          });
        } else if (data.type === "chat:markRead" && isValidId(data.senderId)) {
          await dbMarkChatConversationRead(data.senderId, authedUser.id);
          emitToUsers([data.senderId, authedUser.id], {
            type: "chat:read",
            senderId: data.senderId,
            recipientId: authedUser.id
          });
        } else if (data.type === "proctor:subscribe") {
          if (authedUser.role !== "admin" && authedUser.role !== "teacher") return;
          proctorMonitors.set(ws, authedUser);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: "proctor:snapshot",
                sessions: getVisibleProctoringSnapshots(authedUser)
              })
            );
          }
        } else if (data.type === "proctor:unsubscribe") {
          proctorMonitors.delete(ws);
        } else if (data.type === "proctor:join" && isValidId(data.quizId)) {
          const quiz = await dbGetQuizById(data.quizId);
          if (!quiz) return;
          const full = await loadFullSchoolState();
          const studentClassId = authedUser.classId || quiz.classId;
          const cls = full.classes.find((c) => c.id === studentClassId);
          const sessionKey = `${quiz.id}:${authedUser.id}`;
          const snapshot = {
            sessionKey,
            quizId: quiz.id,
            quizTitle: quiz.title,
            subject: quiz.subject,
            assessmentType: quiz.assessmentType || "KSQ",
            studentId: authedUser.id,
            studentName: authedUser.fullName,
            classId: studentClassId,
            className: cls?.name || studentClassId,
            startedAt: getNowDateTimeStr(),
            lastSeenAt: Date.now(),
            connected: true,
            cameraOn: Boolean(data.cameraOn),
            micOn: Boolean(data.micOn),
            screenOn: Boolean(data.screenOn),
            recordingActive: Boolean(data.recordingActive),
            audioLevel: 0,
            questionIndex: Math.max(0, Math.round(Number(data.questionIndex) || 0)),
            totalQuestions: Math.max(1, quiz.questions.length),
            tabSwitchCount: Math.max(0, Math.round(Number(data.tabSwitchCount) || 0)),
            violations: []
          };
          proctoringSessions.set(sessionKey, { snapshot, socket: ws });
          emitToProctorMonitors({ type: "proctor:student_update", session: snapshot }, studentClassId);
        } else if (data.type === "proctor:frame" && isValidId(data.quizId)) {
          const sessionKey = `${data.quizId}:${authedUser.id}`;
          const entry = proctoringSessions.get(sessionKey);
          if (!entry || entry.socket !== ws) return;
          const s = entry.snapshot;
          s.lastSeenAt = Date.now();
          s.connected = true;
          if (typeof data.cameraOn === "boolean") s.cameraOn = data.cameraOn;
          if (typeof data.micOn === "boolean") s.micOn = data.micOn;
          if (typeof data.screenOn === "boolean") s.screenOn = data.screenOn;
          if (typeof data.recordingActive === "boolean") s.recordingActive = data.recordingActive;
          if (typeof data.audioLevel === "number" && Number.isFinite(data.audioLevel)) {
            s.audioLevel = Math.max(0, Math.min(100, Math.round(data.audioLevel)));
          }
          if (typeof data.questionIndex === "number" && Number.isFinite(data.questionIndex)) {
            s.questionIndex = Math.max(0, Math.round(data.questionIndex));
          }
          if (typeof data.totalQuestions === "number" && Number.isFinite(data.totalQuestions)) {
            s.totalQuestions = Math.max(1, Math.round(data.totalQuestions));
          }
          if (typeof data.tabSwitchCount === "number" && Number.isFinite(data.tabSwitchCount)) {
            s.tabSwitchCount = Math.max(s.tabSwitchCount, Math.round(data.tabSwitchCount));
          }
          if (typeof data.cameraFrame === "string" && data.cameraFrame.startsWith("data:image/jpeg;base64,") && data.cameraFrame.length <= MAX_PROCTOR_FRAME_CHARS) {
            s.cameraFrame = data.cameraFrame;
          }
          if (typeof data.screenFrame === "string" && data.screenFrame.startsWith("data:image/jpeg;base64,") && data.screenFrame.length <= MAX_PROCTOR_FRAME_CHARS) {
            s.screenFrame = data.screenFrame;
          }
          if (proctorMonitors.size > 0) {
            pendingProctorFrameUpdates.set(sessionKey, s);
            scheduleProctorFrameFlush();
          }
        } else if (data.type === "proctor:violation" && isValidId(data.quizId) && data.violation?.type) {
          if (!VALID_VIOLATION_TYPES.has(data.violation.type)) return;
          const sessionKey = `${data.quizId}:${authedUser.id}`;
          const entry = proctoringSessions.get(sessionKey);
          if (!entry || entry.socket !== ws) return;
          const event = {
            id: `pv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            type: data.violation.type,
            timestamp: getNowDateTimeStr(),
            detail: data.violation.detail ? sanitizePlainText(data.violation.detail, { maxLength: 160 }) : void 0
          };
          entry.snapshot.violations.unshift(event);
          if (entry.snapshot.violations.length > 50) {
            entry.snapshot.violations = entry.snapshot.violations.slice(0, 50);
          }
          if (event.type === "tab_switch") {
            entry.snapshot.tabSwitchCount += 1;
          }
          entry.snapshot.lastSeenAt = Date.now();
          emitToProctorMonitors(
            { type: "proctor:violation", sessionKey, event, session: entry.snapshot },
            entry.snapshot.classId
          );
        } else if (data.type === "proctor:leave" && isValidId(data.quizId)) {
          const sessionKey = `${data.quizId}:${authedUser.id}`;
          const entry = proctoringSessions.get(sessionKey);
          if (entry && entry.socket === ws) {
            proctoringSessions.delete(sessionKey);
            pendingProctorFrameUpdates.delete(sessionKey);
            emitToProctorMonitors({ type: "proctor:student_left", sessionKey }, entry.snapshot.classId);
          }
        } else if (data.type === "proctor:warn_student") {
          if (authedUser.role !== "admin" && authedUser.role !== "teacher") return;
          const cleanWarning = sanitizePlainText(data.warningText, { maxLength: 300 });
          if (!cleanWarning) return;
          let targetEntry;
          if (typeof data.sessionKey === "string") {
            targetEntry = proctoringSessions.get(data.sessionKey);
          } else if (isValidId(data.quizId) && isValidId(data.studentId)) {
            targetEntry = proctoringSessions.get(`${data.quizId}:${data.studentId}`);
          }
          if (!targetEntry) return;
          if (!canMonitorClass(authedUser, targetEntry.snapshot.classId)) return;
          if (targetEntry.socket.readyState === WebSocket.OPEN) {
            targetEntry.socket.send(
              JSON.stringify({
                type: "proctor:warning",
                quizId: targetEntry.snapshot.quizId,
                fromName: authedUser.fullName,
                fromRole: authedUser.role,
                text: cleanWarning,
                timestamp: getNowDateTimeStr()
              })
            );
          }
        }
      } catch {
      }
    });
  });
  return { app, server };
}
async function startServer() {
  const { server } = await createConfiguredApp();
  startProctoringCleanupScheduler(async (deletedKeys, deletedAtIso) => {
    const count = await dbMarkProctoringVideosExpired(deletedKeys, deletedAtIso);
    console.info(`[B2 CLEANUP] PocketBase qeydl\u0259rind\u0259 ${count} imtahan videosu m\xFCdd\u0259ti bitmi\u015F kimi i\u015Far\u0259l\u0259ndi.`);
  });
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`147 THFL Server running on http://0.0.0.0:${PORT}`);
    const defaultHints = [];
    if (!process.env["SEED_ADMIN_PASSWORD"]?.trim()) {
      defaultHints.push(`  - Direktor: ${DEFAULT_ADMIN_EMAIL} / ${DEFAULT_ADMIN_PASSWORD}`);
    }
    if (!process.env["SEED_TEACHER_PASSWORD"]?.trim()) {
      defaultHints.push(`  - M\xFC\u0259llim: teacher@147thfl.edu.az / ${DEFAULT_TEACHER_PASSWORD}`);
    }
    if (!process.env["SEED_STUDENT_PASSWORD"]?.trim()) {
      defaultHints.push(`  - \u015Eagird: student@147thfl.edu.az / ${DEFAULT_STUDENT_PASSWORD}`);
    }
    if (!process.env["SEED_PARENT_PASSWORD"]?.trim()) {
      defaultHints.push(`  - Valideyn: parent@147thfl.edu.az / ${DEFAULT_PARENT_PASSWORD}`);
    }
    if (defaultHints.length > 0) {
      console.info(
        `[SEED INFO] M\xFChit d\u0259yi\u015F\u0259ni t\u0259yin olunmam\u0131\u015F defolt test hesablar\u0131 (deploydan \u0259vv\u0259l SEED_*_PASSWORD t\u0259yin edin):
${defaultHints.join("\n")}`
      );
    }
  });
}
var isMainEntry = process.argv[1] && path2.resolve(process.argv[1]) === path2.resolve(__filename);
if (isMainEntry) {
  startServer();
}
export {
  createConfiguredApp,
  getMindAiRemainingForUser
};
