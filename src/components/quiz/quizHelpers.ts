import { OnlineQuiz, QuizQuestion, QuizQuestionType } from '../../types/school';

export function createEmptyQuestion(type: QuizQuestionType = 'mcq', suffix = ''): QuizQuestion {
  return {
    id: `qd_${Date.now()}${suffix}`,
    type,
    text: '',
    options: type === 'open' ? [] : ['', '', '', ''],
    correctIndex: type === 'open' ? -1 : 0,
    expectedAnswer: type === 'open' ? '' : undefined,
    points: 1,
    explanation: '',
  };
}

export function isQuizProctored(quiz: OnlineQuiz): boolean {
  if (quiz.kioskRequired === false) return false;
  if (quiz.proctoringMode === 'video') return true;
  if (quiz.proctoringMode === 'light') return false;
  return quiz.proctoringRequired === true;
}

export function isQuizKiosk(quiz: OnlineQuiz): boolean {
  return (
    quiz.kioskRequired !== false &&
    (Boolean(quiz.kioskRequired) ||
      quiz.assessmentType === 'KSQ' ||
      quiz.assessmentType === 'BSQ')
  );
}

export function exitFullscreenSafely(): void {
  try {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  } catch {
    // ignore fullscreen restrictions inside embedded iframes
  }
}

export function enterFullscreenSafely(): void {
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  } catch {
    // ignore fullscreen restrictions inside embedded iframes
  }
}

export function formatNowStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export const PROCTOR_QUALITY_PRESETS = [
  { camW: 320, camH: 180, camQ: 0.48, scrW: 480, scrH: 270, scrQ: 0.44 },
  { camW: 240, camH: 135, camQ: 0.34, scrW: 360, scrH: 202, scrQ: 0.32 },
  { camW: 192, camH: 108, camQ: 0.24, scrW: 288, scrH: 162, scrQ: 0.22 },
] as const;

export function resolveNetworkTierCap(): 0 | 1 | 2 {
  const conn = (
    navigator as Navigator & {
      connection?: {
        effectiveType?: string;
        saveData?: boolean;
        downlink?: number;
        rtt?: number;
      };
    }
  ).connection;
  if (!conn) return 0;
  if (
    conn.saveData ||
    conn.effectiveType === 'slow-2g' ||
    conn.effectiveType === '2g' ||
    (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.7) ||
    (typeof conn.rtt === 'number' && conn.rtt > 600)
  ) {
    return 2;
  }
  if (
    conn.effectiveType === '3g' ||
    (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 1.8) ||
    (typeof conn.rtt === 'number' && conn.rtt > 300)
  ) {
    return 1;
  }
  return 0;
}
