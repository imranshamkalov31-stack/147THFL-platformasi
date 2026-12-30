import { BellSlot, DayOfWeek, GradeRecord } from '../types/school';

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Bazar ertəsi',
  'Çərşənbə axşamı',
  'Çərşənbə',
  'Cümə axşamı',
  'Cümə',
  'Şənbə',
];

export function calculateKsqAverage(ksq: number[]): number | null {
  if (!ksq || ksq.length === 0) return null;
  const sum = ksq.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / ksq.length) * 10) / 10;
}

/**
 * Official Azerbaijan Ministry of Science and Education formula:
 * Yarımillik = KSQ ədədi ortası * 0.4 + BSQ * 0.6
 */
export function calculateSemesterScore(ksq: number[], bsq: number | null): number | null {
  const ksqAvg = calculateKsqAverage(ksq);
  if (ksqAvg === null && bsq === null) return null;
  if (ksqAvg !== null && bsq === null) {
    return Math.round(ksqAvg * 10) / 10;
  }
  if (ksqAvg === null && bsq !== null) {
    return bsq;
  }
  const score = (ksqAvg as number) * 0.4 + (bsq as number) * 0.6;
  return Math.round(score * 10) / 10;
}

export function scoreToFivePointGrade(score: number): 2 | 3 | 4 | 5 {
  if (score <= 30) return 2;
  if (score <= 60) return 3;
  if (score <= 80) return 4;
  return 5;
}

export function calculateRequiredBsq(ksq: number[], targetScore: number): number | null {
  const ksqAvg = calculateKsqAverage(ksq);
  if (ksqAvg === null) return null;
  const needed = (targetScore - ksqAvg * 0.4) / 0.6;
  return Math.ceil(needed);
}

export function calculateStudentGPA(records: GradeRecord[]): number {
  const scores: number[] = [];
  records.forEach((r) => {
    const sem = calculateSemesterScore(r.ksq, r.bsq);
    if (sem !== null) {
      scores.push(scoreToFivePointGrade(sem));
    } else if (r.dailyGrades.length > 0) {
      const numericValues = r.dailyGrades
        .map((g) => g.value)
        .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v))
        .map((v) => (v > 5 ? scoreToFivePointGrade(v) : v));
      if (numericValues.length > 0) {
        const avgDaily =
          numericValues.reduce((acc, v) => acc + v, 0) / numericValues.length;
        scores.push(avgDaily);
      }
    }
  });
  if (scores.length === 0) return 0;
  const gpa = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.round(gpa * 100) / 100;
}

export function getGradeColorClasses(grade: number | null | undefined): string {
  if (grade === null || grade === undefined || Number.isNaN(grade)) {
    return 'bg-[#ECEEFF] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200 border-[#DCE1FF] dark:border-indigo-700/40';
  }
  const normalized = grade > 5 ? scoreToFivePointGrade(grade) : grade;
  if (normalized >= 5) {
    return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
  }
  if (normalized >= 4) {
    return 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/25';
  }
  if (normalized >= 3) {
    return 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25';
  }
  return 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25';
}

export function parseTimeToSeconds(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 3600 + (m || 0) * 60;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface BakuBellStatus {
  bakuTimeFormatted: string;
  bakuDateFormatted: string;
  dayNameAz: string;
  isSchoolDay: boolean;
  state: 'lesson' | 'break' | 'before_school' | 'after_school' | 'weekend';
  headline: string;
  subline: string;
  currentPeriod: number | null;
  periodTimeRange: string | null;
  remainingFormatted: string;
  progressPercent: number;
}

const WEEKDAYS_BY_LANG = {
  az: ['Bazar', 'Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə'],
  ru: ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

const MONTHS_BY_LANG = {
  az: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

export function getBakuBellStatus(
  bellSchedule: BellSlot[],
  overrideTime?: Date,
  lang: 'az' | 'ru' | 'en' = 'az'
): BakuBellStatus {
  const now = overrideTime || new Date();
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Baku',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const getPart = (type: string) => parts.find((p) => p.type === type)?.value || '0';

  const hour = Number(getPart('hour')) % 24;
  const minute = Number(getPart('minute'));
  const second = Number(getPart('second'));
  const day = Number(getPart('day'));
  const monthIdx = Number(getPart('month')) - 1;
  const year = Number(getPart('year'));
  const weekdayShort = getPart('weekday');

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekdayIdx = weekdayMap[weekdayShort] ?? 1;
  const dayNameAz = WEEKDAYS_BY_LANG.az[weekdayIdx];
  const dayNameLoc = WEEKDAYS_BY_LANG[lang][weekdayIdx];
  const isSchoolDay = weekdayIdx >= 1 && weekdayIdx <= 6;

  const bakuTimeFormatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
  const bakuDateFormatted = `${day} ${MONTHS_BY_LANG[lang][monthIdx] || ''} ${year}, ${dayNameLoc}`;
  const currentSec = hour * 3600 + minute * 60 + second;

  const sorted = [...bellSchedule].sort((a, b) => a.period - b.period);
  const firstStart = sorted[0]?.start || '08:00';

  if (!isSchoolDay) {
    return {
      bakuTimeFormatted,
      bakuDateFormatted,
      dayNameAz,
      isSchoolDay: false,
      state: 'weekend',
      headline:
        lang === 'ru'
          ? `Уроки окончены — следующий урок в понедельник в ${firstStart}`
          : lang === 'en'
          ? `Classes ended — Next lesson starts Monday at ${firstStart}`
          : `Dərslər bitib — Növbəti dərs Bazar ertəsi ${firstStart}-da başlayacaq`,
      subline:
        lang === 'ru'
          ? 'Выходной день'
          : lang === 'en'
          ? 'Weekend break'
          : 'Həftəsonu istirahət günü',
      currentPeriod: null,
      periodTimeRange: null,
      remainingFormatted: '--:--',
      progressPercent: 0,
    };
  }

  for (let i = 0; i < sorted.length; i++) {
    const slot = sorted[i];
    const startSec = parseTimeToSeconds(slot.start);
    const endSec = parseTimeToSeconds(slot.end);

    if (currentSec >= startSec && currentSec < endSec) {
      const total = endSec - startSec;
      const elapsed = currentSec - startSec;
      const remaining = endSec - currentSec;
      return {
        bakuTimeFormatted,
        bakuDateFormatted,
        dayNameAz,
        isSchoolDay: true,
        state: 'lesson',
        headline:
          lang === 'ru'
            ? `Сейчас идёт ${slot.period}-й урок`
            : lang === 'en'
            ? `Period ${slot.period} is currently in session`
            : `Hazırda ${slot.period}-ci dərs gedir`,
        subline:
          lang === 'ru'
            ? 'До звонка (перемены) осталось'
            : lang === 'en'
            ? 'Time until bell (break)'
            : 'Zəngə (tənəffüsə) qalan vaxt',
        currentPeriod: slot.period,
        periodTimeRange: `${slot.start} – ${slot.end}`,
        remainingFormatted: formatCountdown(remaining),
        progressPercent: Math.min(100, Math.round((elapsed / total) * 100)),
      };
    }

    const nextSlot = sorted[i + 1];
    if (nextSlot) {
      const nextStartSec = parseTimeToSeconds(nextSlot.start);
      if (currentSec >= endSec && currentSec < nextStartSec) {
        const total = nextStartSec - endSec;
        const elapsed = currentSec - endSec;
        const remaining = nextStartSec - currentSec;
        return {
          bakuTimeFormatted,
          bakuDateFormatted,
          dayNameAz,
          isSchoolDay: true,
          state: 'break',
          headline:
            lang === 'ru'
              ? `Перемена между ${slot.period}-м и ${nextSlot.period}-м уроками`
              : lang === 'en'
              ? `Break between period ${slot.period} and ${nextSlot.period}`
              : `${slot.period}-ci və ${nextSlot.period}-ci dərs arası tənəffüs`,
          subline:
            lang === 'ru'
              ? `До начала ${nextSlot.period}-го урока`
              : lang === 'en'
              ? `Until period ${nextSlot.period} begins`
              : `${nextSlot.period}-ci dərsin başlanmasına qalan vaxt`,
          currentPeriod: null,
          periodTimeRange: `${slot.end} – ${nextSlot.start}`,
          remainingFormatted: formatCountdown(remaining),
          progressPercent: Math.min(100, Math.round((elapsed / total) * 100)),
        };
      }
    }
  }

  const firstStartSec = parseTimeToSeconds(firstStart);
  if (currentSec < firstStartSec) {
    const remaining = firstStartSec - currentSec;
    return {
      bakuTimeFormatted,
      bakuDateFormatted,
      dayNameAz,
      isSchoolDay: true,
      state: 'before_school',
      headline:
        lang === 'ru'
          ? `Уроки скоро начнутся в ${firstStart}`
          : lang === 'en'
          ? `Classes will begin soon at ${firstStart}`
          : `Dərslər tezliklə ${firstStart}-da başlayacaq`,
      subline:
        lang === 'ru'
          ? 'До начала 1-го урока'
          : lang === 'en'
          ? 'Until 1st period starts'
          : '1-ci dərsin başlanmasına qalan vaxt',
      currentPeriod: null,
      periodTimeRange: `${firstStart} – ${sorted[0]?.end || '08:45'}`,
      remainingFormatted: formatCountdown(remaining),
      progressPercent: 0,
    };
  }

  return {
    bakuTimeFormatted,
    bakuDateFormatted,
    dayNameAz,
    isSchoolDay: true,
    state: 'after_school',
    headline:
      lang === 'ru'
        ? `Уроки окончены — следующий урок в ${firstStart}`
        : lang === 'en'
        ? `Classes ended — Next lesson starts at ${firstStart}`
        : `Dərslər bitib — Növbəti dərs ${firstStart}-da başlayacaq`,
    subline:
      lang === 'ru'
        ? 'Учебный день завершён'
        : lang === 'en'
        ? 'School day completed'
        : 'Dərs günü başa çatıb',
    currentPeriod: null,
    periodTimeRange: null,
    remainingFormatted: '--:--',
    progressPercent: 100,
  };
}

export function getDaysRemaining(targetDateStr: string): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = targetDateStr.split('-').map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1);
  const diffMs = target.getTime() - today.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

import { sanitizeCsvCell } from './sanitize';

export function downloadCSV(filename: string, rows: string[][]): void {
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const csvContent =
    '\uFEFF' + rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', safeFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
