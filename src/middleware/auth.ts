import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getSchoolUserById, syncFirebaseAuthUser } from '../db/schoolStore.ts';
import type { SchoolUser, UserRole } from '../types/school.ts';

// Ephemeral in-memory fallback if SESSION_SECRET is unset (never hardcoded)
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const configuredSessionSecret = (process.env['SESSION_SECRET'] || '').trim();
if (!configuredSessionSecret || configuredSessionSecret.length < 32) {
  console.warn(
    '[SECURITY WARNING] SESSION_SECRET təyin olunmayıb və ya 32 simvoldan qısadır. Müvəqqəti yaddaş açarı istifadə olunur — server restartında mövcud sessiyalar sıfırlanacaq. Pilotdan əvvəl SESSION_SECRET təyin edin.'
  );
}
const getSessionSecret = () => (configuredSessionSecret.length >= 32 ? configuredSessionSecret : EPHEMERAL_SECRET);

export interface VerifiedSessionUser {
  uid: string;
  email: string;
  emailVerified?: boolean;
  schoolUserId?: string;
  role: UserRole;
  provider: 'firebase' | 'portal';
}

export interface AuthRequest extends Request {
  verifiedUser?: VerifiedSessionUser;
  schoolUser?: SchoolUser;
}

export function signPortalSessionToken(payload: {
  schoolUserId: string;
  email: string;
  role: UserRole;
}): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24; // 24h
  const data = Buffer.from(
    JSON.stringify({ ...payload, exp }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  return `thfl.${data}.${sig}`;
}

export function verifyPortalSessionToken(token: string): VerifiedSessionUser | null {
  if (!token.startsWith('thfl.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, data, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as {
      schoolUserId: string;
      email: string;
      role: UserRole;
      exp: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return {
      uid: `portal:${parsed.schoolUserId}`,
      email: parsed.email,
      schoolUserId: parsed.schoolUserId,
      role: parsed.role,
      provider: 'portal',
    };
  } catch {
    return null;
  }
}

export async function verifyBearerToken(
  token: string
): Promise<{ verified: VerifiedSessionUser; displayName?: string } | null> {
  const trimmed = token.trim();
  if (!trimmed) return null;

  // 1. Check server-signed portal session token
  if (trimmed.startsWith('thfl.')) {
    const verified = verifyPortalSessionToken(trimmed);
    return verified ? { verified } : null;
  }

  // 2. Verify Firebase Auth ID token
  try {
    const decoded = await adminAuth.verifyIdToken(trimmed);
    return {
      verified: {
        uid: decoded.uid,
        email: decoded.email || '',
        emailVerified: Boolean(decoded.email_verified),
        role: 'student',
        provider: 'firebase',
      },
      displayName: typeof decoded.name === 'string' ? decoded.name : undefined,
    };
  } catch {
    return null;
  }
}

export async function resolveBearerUser(
  req: Request
): Promise<{ verified: VerifiedSessionUser; displayName?: string } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return verifyBearerToken(authHeader.slice('Bearer '.length));
}

export async function resolveSchoolUserFromVerified(
  verified: VerifiedSessionUser,
  displayName?: string
): Promise<SchoolUser | null> {
  if (verified.provider === 'portal' && verified.schoolUserId) {
    return getSchoolUserById(verified.schoolUserId);
  }
  if (verified.provider === 'firebase' && verified.email) {
    return syncFirebaseAuthUser(verified.uid, verified.email, displayName);
  }
  return null;
}

export async function resolveSchoolUserFromToken(token: string): Promise<SchoolUser | null> {
  const resolved = await verifyBearerToken(token);
  if (!resolved) return null;
  return resolveSchoolUserFromVerified(resolved.verified, resolved.displayName);
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const resolved = await resolveBearerUser(req);
  if (!resolved) {
    res.status(401).json({ error: 'Unauthorized: Valid sign-in required.' });
    return;
  }

  try {
    const { verified, displayName } = resolved;
    const schoolUser = await resolveSchoolUserFromVerified(verified, displayName);

    if (!schoolUser) {
      res.status(401).json({ error: 'Unauthorized: Account no longer active.' });
      return;
    }

    req.verifiedUser = {
      ...verified,
      schoolUserId: schoolUser.id,
      role: schoolUser.role,
    };
    req.schoolUser = schoolUser;
    next();
  } catch (err) {
    console.error('Auth resolution error:', err);
    res.status(500).json({ error: 'Authentication verification failed.' });
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.schoolUser || !allowedRoles.includes(req.schoolUser.role)) {
      res.status(403).json({ error: 'Forbidden: Insufficient permissions.' });
      return;
    }
    next();
  };
};
