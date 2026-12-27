import { AZ_TRANSLATIONS, TranslationKey } from './az';

export type AppLanguage = 'az' | 'ru' | 'en';
export type TranslationDict = Record<TranslationKey, string>;

export { AZ_TRANSLATIONS };
export type { TranslationKey };

const dictCache: Partial<Record<AppLanguage, TranslationDict>> = {
  az: AZ_TRANSLATIONS,
};

export function getCachedTranslationDict(lang: AppLanguage): TranslationDict | undefined {
  return dictCache[lang];
}

export async function loadTranslationDict(lang: AppLanguage): Promise<TranslationDict> {
  const cached = dictCache[lang];
  if (cached) return cached;

  if (lang === 'ru') {
    const mod = await import('./ru');
    dictCache.ru = mod.RU_TRANSLATIONS;
    return mod.RU_TRANSLATIONS;
  }

  if (lang === 'en') {
    const mod = await import('./en');
    dictCache.en = mod.EN_TRANSLATIONS;
    return mod.EN_TRANSLATIONS;
  }

  return AZ_TRANSLATIONS;
}
