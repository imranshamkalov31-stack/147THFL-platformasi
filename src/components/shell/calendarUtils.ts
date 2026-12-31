import { Leaf, Snowflake, Sprout, Sun } from 'lucide-react';
import { AppLanguage } from '../../i18n/translations';
import { tr } from '../../i18n/localize';
import { SeasonKey, SeasonMeta } from './types';

export const MONTH_NAMES: Record<AppLanguage, string[]> = {
  az: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'İyun', 'İyul', 'Avqust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};

export const WEEKDAY_SHORT: Record<AppLanguage, string[]> = {
  az: ['B.e', 'Ç.a', 'Çər', 'C.a', 'Cüm', 'Şən', 'Baz'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};

export const WEEKDAY_FULL: Record<AppLanguage, string[]> = {
  az: ['Bazar', 'Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə'],
  ru: ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

export const JS_DAY_TO_SCHOOL_DAY: Record<number, string | null> = {
  0: null,
  1: 'Bazar ertəsi',
  2: 'Çərşənbə axşamı',
  3: 'Çərşənbə',
  4: 'Cümə axşamı',
  5: 'Cümə',
  6: 'Şənbə',
};

export const SEASON_TABS: { key: SeasonKey; month: number }[] = [
  { key: 'autumn', month: 8 },
  { key: 'winter', month: 0 },
  { key: 'spring', month: 2 },
  { key: 'summer', month: 5 },
];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function getSeasonMeta(monthIndex: number, lang: AppLanguage): SeasonMeta {
  if (monthIndex === 8 || monthIndex === 9 || monthIndex === 10) {
    return {
      key: 'autumn',
      label: tr(lang, 'Payız', 'Осень', 'Autumn'),
      termLabel: tr(lang, 'I yarımil', 'I полугодие', 'Term I'),
      targetMonth: 8,
      Icon: Leaf,
      containerClass:
        'bg-[#FFF9F0] border-[#F4E1C3] dark:bg-amber-950/20 dark:border-amber-800/40',
      badgeClass:
        'bg-amber-100/90 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
      activeBtnClass: 'bg-amber-500 text-white shadow-xs',
      accentDotClass: 'bg-amber-500',
    };
  }
  if (monthIndex === 11 || monthIndex === 0 || monthIndex === 1) {
    const termLabel =
      monthIndex === 11
        ? tr(lang, 'I yarımil sonu', 'Конец I полугодия', 'Late Term I')
        : monthIndex === 0
        ? tr(lang, 'Qış tətili / II yarımil', 'Зимние каникулы', 'Winter break')
        : tr(lang, 'II yarımil', 'II полугодие', 'Term II');
    return {
      key: 'winter',
      label: tr(lang, 'Qış', 'Зима', 'Winter'),
      termLabel,
      targetMonth: 0,
      Icon: Snowflake,
      containerClass:
        'bg-[#F2F7FF] border-[#D9E7FD] dark:bg-sky-950/25 dark:border-sky-800/40',
      badgeClass:
        'bg-sky-100/90 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
      activeBtnClass: 'bg-sky-500 text-white shadow-xs',
      accentDotClass: 'bg-sky-500',
    };
  }
  if (monthIndex === 2 || monthIndex === 3 || monthIndex === 4) {
    return {
      key: 'spring',
      label: tr(lang, 'Yaz', 'Весна', 'Spring'),
      termLabel: tr(lang, 'II yarımil', 'II полугодие', 'Term II'),
      targetMonth: 2,
      Icon: Sprout,
      containerClass:
        'bg-[#F1FBF5] border-[#CDEED9] dark:bg-emerald-950/20 dark:border-emerald-800/40',
      badgeClass:
        'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
      activeBtnClass: 'bg-emerald-500 text-white shadow-xs',
      accentDotClass: 'bg-emerald-500',
    };
  }
  return {
    key: 'summer',
    label: tr(lang, 'Yay', 'Лето', 'Summer'),
    termLabel: tr(lang, 'Yay tətili', 'Летние каникулы', 'Summer break'),
    targetMonth: 5,
    Icon: Sun,
    containerClass:
      'bg-[#FFF5F4] border-[#F8D9D5] dark:bg-rose-950/20 dark:border-rose-800/40',
    badgeClass:
      'bg-rose-100/90 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200',
    activeBtnClass: 'bg-rose-500 text-white shadow-xs',
    accentDotClass: 'bg-rose-500',
  };
}
