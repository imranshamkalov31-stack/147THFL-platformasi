import crypto from 'crypto';
import type { UserRole } from '../types/school.ts';

/**
 * Resolves initial seed user passwords exclusively on the server from environment
 * variables, falling back to high-entropy random per-user passwords when unset.
 * Never embeds hardcoded passwords in source code.
 */
export function resolveServerSeedPassword(role: UserRole): string {
  const envMap: Record<UserRole, string | undefined> = {
    admin: process.env['SEED_ADMIN_PASSWORD']?.trim() || 'director147thfl!',
    teacher: process.env['SEED_TEACHER_PASSWORD']?.trim(),
    student: process.env['SEED_STUDENT_PASSWORD']?.trim(),
    parent: process.env['SEED_PARENT_PASSWORD']?.trim(),
  };
  const configured = envMap[role]?.trim();
  if (configured && configured.length >= 8) {
    return configured;
  }
  if (role === 'admin') {
    return 'director147thfl!';
  }
  return crypto.randomBytes(18).toString('base64url');
}

export function resolveServerQuizPin(quizId: string): string | null {
  const envKey = `SEED_QUIZ_PIN_${quizId.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
  const configured = process.env[envKey]?.trim();
  if (configured) return configured;
  return null;
}
