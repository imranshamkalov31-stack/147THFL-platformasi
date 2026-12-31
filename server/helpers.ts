import crypto from 'crypto';
import express from 'express';
import type { WebSocket } from 'ws';
import type {
  ActiveProctoringStudentSnapshot,
  OlympiadMedal,
  SchoolUser,
} from '../src/types/school.ts';

export const PORT = Number(process.env.PORT) || 7860;
export const isProd = process.env.NODE_ENV === 'production';

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowDateTimeStr(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${getTodayStr()} ${h}:${min}`;
}

export const MEDAL_POINTS: Record<OlympiadMedal, number> = {
  Qızıl: 50,
  Gümüş: 35,
  Bürünc: 20,
  Fərqlənmə: 10,
};

export function parseAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const rawList = [process.env.APP_URL, process.env.ALLOWED_ORIGINS]
    .filter(Boolean)
    .join(',')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const item of rawList) {
    try {
      const parsed = new URL(item);
      if (parsed.protocol === 'https:' || (!isProd && parsed.protocol === 'http:')) {
        allowed.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin values
    }
  }
  return allowed;
}

export function isOriginAllowed(
  origin: string | undefined,
  hostHeader: string | undefined,
  allowedOrigins: Set<string>,
  forwardedHostHeader?: string | string[]
): boolean {
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const hosts = [
      hostHeader,
      typeof forwardedHostHeader === 'string'
        ? forwardedHostHeader.split(',')[0]?.trim()
        : Array.isArray(forwardedHostHeader)
        ? forwardedHostHeader[0]?.trim()
        : undefined,
    ].filter((h): h is string => Boolean(h));

    if (hosts.some((h) => parsed.host === h)) {
      return isProd ? parsed.protocol === 'https:' : true;
    }
    if (allowedOrigins.has(parsed.origin)) {
      return true;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (
      parsed.protocol === 'https:' &&
      (hostname === 'ai.studio' ||
        hostname.endsWith('.ai.studio') ||
        hostname === 'run.app' ||
        hostname.endsWith('.run.app'))
    ) {
      return true;
    }
    if (
      !isProd &&
      (hostname === 'localhost' || hostname === '127.0.0.1')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function safePinEqual(submitted: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(submitted.trim()).digest();
  const b = crypto.createHash('sha256').update(expected.trim()).digest();
  return crypto.timingSafeEqual(a, b);
}

export function canTeacherAccessClass(user: SchoolUser | undefined, classId: string): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'teacher') return false;
  const scoped = new Set<string>(user.teachingClassIds || []);
  if (user.homeroomClassId) scoped.add(user.homeroomClassId);
  if (scoped.size === 0) return true;
  return scoped.has(classId);
}

export function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = hits.get(ip);
    if (!record || now > record.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + windowMs });
      if (hits.size > 2000) {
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
        error: 'Çox sayda sorğu göndərildi. Zəhmət olmasa bir neçə dəqiqədən sonra yenidən cəhd edin.',
      });
      return;
    }
    next();
  };
}

export const MIND_AI_DAILY_LIMIT = 10;
const mindAiDailyUsage = new Map<string, { date: string; count: number }>();

export function getMindAiRemainingForUser(userId: string): number {
  const today = getTodayStr();
  const entry = mindAiDailyUsage.get(userId);
  if (!entry || entry.date !== today) return MIND_AI_DAILY_LIMIT;
  return Math.max(0, MIND_AI_DAILY_LIMIT - entry.count);
}

export function consumeMindAiDailyQuota(userId: string): { allowed: boolean; remaining: number } {
  const today = getTodayStr();
  if (mindAiDailyUsage.size > 5000) {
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

export function scrubAiPrivacyData(text: string, sensitiveTerms: string[] = []): string {
  let cleaned = text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[e-poçt gizlədildi]')
    .replace(/(?:\+?\d[\d\s\-()]{6,}\d)/g, '[əlaqə gizlədildi]')
    .replace(/\b(?:GPA|KSQ|BSQ|Yarımillik)\s*[:=]\s*[^\n.|;]+/gi, '[qiymət gizlədildi]');

  for (const term of sensitiveTerms) {
    const cleanTerm = term.trim();
    if (cleanTerm.length >= 3) {
      const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      cleaned = cleaned.replace(new RegExp(escaped, 'gi'), '[məxfi məlumat]');
    }
  }
  return cleaned;
}

export interface ServerRateLimiters {
  loginRateLimiter: express.RequestHandler;
  demoRateLimiter: express.RequestHandler;
  pinRateLimiter: express.RequestHandler;
  aiRateLimiter: express.RequestHandler;
  feedbackRateLimiter: express.RequestHandler;
}

export interface InternalProctoringSession {
  snapshot: ActiveProctoringStudentSnapshot;
  socket: WebSocket;
}

export interface ProctoringHub {
  proctoringSessions: Map<string, InternalProctoringSession>;
  proctorMonitors: Map<WebSocket, SchoolUser>;
  canMonitorClass: (user: SchoolUser, classId?: string) => boolean;
  emitToProctorMonitors: (payload: unknown, classId?: string) => void;
  scheduleProctorFrameFlush: () => void;
  getVisibleProctoringSnapshots: (user: SchoolUser) => ActiveProctoringStudentSnapshot[];
  pendingProctorFrameUpdates: Map<string, ActiveProctoringStudentSnapshot>;
  VALID_VIOLATION_TYPES: Set<string>;
  MAX_PROCTOR_FRAME_CHARS: number;
}
