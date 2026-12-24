import type { UserRole } from '../types/school.ts';

export const DEFAULT_ADMIN_EMAIL = 'direktor@147thfl.edu.az';
export const DEFAULT_ADMIN_PASSWORD = 'director147thfl!';
export const DEFAULT_TEACHER_PASSWORD = 'Teacher123!';
export const DEFAULT_STUDENT_PASSWORD = 'Student123!';
export const DEFAULT_PARENT_PASSWORD = 'Parent123!';

/**
 * Resolves initial seed user emails on the server from environment variables.
 */
export function resolveServerSeedEmail(role: UserRole): string {
  if (role === 'admin') {
    return process.env['SEED_ADMIN_EMAIL']?.trim().toLowerCase() || DEFAULT_ADMIN_EMAIL;
  }
  const defaultMap: Record<UserRole, string> = {
    admin: DEFAULT_ADMIN_EMAIL,
    teacher: 'teacher@147thfl.edu.az',
    student: 'student@147thfl.edu.az',
    parent: 'parent@147thfl.edu.az',
  };
  return defaultMap[role];
}

/**
 * Resolves initial seed user passwords exclusively on the server from environment
 * variables, falling back to documented standard initial passwords when unset.
 */
export function resolveServerSeedPassword(role: UserRole): string {
  if (role === 'admin') {
    const configured = process.env['SEED_ADMIN_PASSWORD']?.trim();
    if (
      configured &&
      configured !== 'info147admin!passwd' &&
      configured !== 'Demo1234!' &&
      configured.length >= 8
    ) {
      return configured;
    }
    return DEFAULT_ADMIN_PASSWORD;
  }
  const envMap: Record<UserRole, string | undefined> = {
    admin: DEFAULT_ADMIN_PASSWORD,
    teacher: process.env['SEED_TEACHER_PASSWORD']?.trim(),
    student: process.env['SEED_STUDENT_PASSWORD']?.trim(),
    parent: process.env['SEED_PARENT_PASSWORD']?.trim(),
  };
  const fallbackMap: Record<UserRole, string> = {
    admin: DEFAULT_ADMIN_PASSWORD,
    teacher: DEFAULT_TEACHER_PASSWORD,
    student: DEFAULT_STUDENT_PASSWORD,
    parent: DEFAULT_PARENT_PASSWORD,
  };
  const configured = envMap[role]?.trim();
  if (configured && configured.length >= 8) {
    return configured;
  }
  return fallbackMap[role];
}

export function resolveServerQuizPin(quizId: string): string | null {
  const envKey = `SEED_QUIZ_PIN_${quizId.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
  const configured = process.env[envKey]?.trim();
  if (configured) return configured;
  return null;
}
