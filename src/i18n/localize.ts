import { AppLanguage } from './translations';

export function tr(lang: AppLanguage, az: string, ru: string, en: string): string {
  if (lang === 'ru') return ru;
  if (lang === 'en') return en;
  return az;
}

const SUBJECT_MAP: Record<string, { ru: string; en: string }> = {
  Riyaziyyat: { ru: 'Математика', en: 'Mathematics' },
  İnformatika: { ru: 'Информатика', en: 'Computer science' },
  Fizika: { ru: 'Физика', en: 'Physics' },
  Kimya: { ru: 'Химия', en: 'Chemistry' },
  Biologiya: { ru: 'Биология', en: 'Biology' },
  Tarix: { ru: 'История', en: 'History' },
  Coğrafiya: { ru: 'География', en: 'Geography' },
  'Azərbaycan dili': { ru: 'Азербайджанский язык', en: 'Azerbaijani language' },
  Ədəbiyyat: { ru: 'Литература', en: 'Literature' },
  'İngilis dili': { ru: 'Английский язык', en: 'English language' },
  'Rus dili': { ru: 'Русский язык', en: 'Russian language' },
  'Ümumi tarix': { ru: 'Всеобщая история', en: 'World history' },
  'Azərbaycan tarixi': { ru: 'История Азербайджана', en: 'History of Azerbaijan' },
  'Fiziki tərbiyə': { ru: 'Физкультура', en: 'Physical education' },
  Musiqi: { ru: 'Музыка', en: 'Music' },
  Texnologiya: { ru: 'Технология', en: 'Technology' },
  'Təsviri incəsənət': { ru: 'Изобразительное искусство', en: 'Visual arts' },
  Həyat: { ru: 'Познание мира', en: 'Life skills' },
  'Həyat bilgisi': { ru: 'Познание мира', en: 'Life skills' },
  Ümumi: { ru: 'Общий', en: 'General' },
};

export function localizeSubject(subject: string | undefined, lang: AppLanguage): string {
  if (!subject) return '';
  if (lang === 'az') return subject;
  const direct = SUBJECT_MAP[subject];
  if (direct) return direct[lang];
  // Check partial composite like "İnformatika / Kimya"
  if (subject.includes('/')) {
    return subject
      .split('/')
      .map((part) => localizeSubject(part.trim(), lang))
      .join(' / ');
  }
  return subject;
}

const DAY_MAP: Record<string, { ru: string; en: string }> = {
  'Bazar ertəsi': { ru: 'Понедельник', en: 'Monday' },
  'Çərşənbə axşamı': { ru: 'Вторник', en: 'Tuesday' },
  Çərşənbə: { ru: 'Среда', en: 'Wednesday' },
  'Cümə axşamı': { ru: 'Четверг', en: 'Thursday' },
  Cümə: { ru: 'Пятница', en: 'Friday' },
  Şənbə: { ru: 'Суббота', en: 'Saturday' },
};

export function localizeDay(day: string, lang: AppLanguage): string {
  if (lang === 'az') return day;
  return DAY_MAP[day]?.[lang] || day;
}

const MEDAL_MAP: Record<string, { ru: string; en: string }> = {
  Qızıl: { ru: 'Золото', en: 'Gold' },
  Gümüş: { ru: 'Серебро', en: 'Silver' },
  Bürünc: { ru: 'Бронза', en: 'Bronze' },
  Fərqlənmə: { ru: 'Почётная грамота', en: 'Distinction' },
};

export function localizeMedal(medal: string, lang: AppLanguage): string {
  if (lang === 'az') return medal;
  return MEDAL_MAP[medal]?.[lang] || medal;
}

const STEM_CATEGORY_MAP: Record<string, { ru: string; en: string }> = {
  Robototexnika: { ru: 'Робототехника', en: 'Robotics' },
  Proqramlaşdırma: { ru: 'Программирование', en: 'Software and coding' },
  'Fizika/Mühəndislik': { ru: 'Физика / инженерия', en: 'Physics / engineering' },
  'Yaşıl Enerji': { ru: 'Зелёная энергетика', en: 'Green energy' },
};

export function localizeStemCategory(cat: string, lang: AppLanguage): string {
  if (lang === 'az') return cat;
  return STEM_CATEGORY_MAP[cat]?.[lang] || cat;
}

const STEM_STATUS_MAP: Record<string, { ru: string; en: string }> = {
  Mükafatlı: { ru: 'Призёр', en: 'Awarded' },
  'Təqdimata hazır': { ru: 'Готов к защите', en: 'Ready to present' },
  Hazırlanır: { ru: 'В разработке', en: 'In progress' },
};

export function localizeStemStatus(status: string, lang: AppLanguage): string {
  if (lang === 'az') return status;
  return STEM_STATUS_MAP[status]?.[lang] || status;
}

const HONOR_CATEGORY_MAP: Record<string, { ru: string; en: string }> = {
  Olimpiada: { ru: 'Олимпиада', en: 'Olympiad' },
  'Ayın Əlaçısı': { ru: 'Отличник месяца', en: 'Honor student' },
  STEM: { ru: 'STEM', en: 'STEM' },
};

export function localizeHonorCategory(cat: string, lang: AppLanguage): string {
  if (lang === 'az') return cat;
  return HONOR_CATEGORY_MAP[cat]?.[lang] || cat;
}

const STATUS_MAP: Record<string, { ru: string; en: string }> = {
  Gözləmədə: { ru: 'В ожидании', en: 'Pending' },
  Təsdiqləndi: { ru: 'Одобрено', en: 'Approved' },
  Cavablandı: { ru: 'Отвечено', en: 'Replied' },
  Tamamlandı: { ru: 'Завершено', en: 'Completed' },
  'Ləğv edildi': { ru: 'Отменено', en: 'Cancelled' },
  'Rədd edildi': { ru: 'Отклонено', en: 'Rejected' },
  Aktiv: { ru: 'Активен', en: 'Active' },
  Arxivləşdirildi: { ru: 'В архиве', en: 'Archived' },
  Köçürüldü: { ru: 'Переведён', en: 'Transferred' },
  Məzun: { ru: 'Выпускник', en: 'Graduated' },
};

export function localizeStatus(status: string, lang: AppLanguage): string {
  if (lang === 'az') return status;
  return STATUS_MAP[status]?.[lang] || status;
}

const NEWS_CAT_MAP: Record<string, { ru: string; en: string }> = {
  Xəbərlər: { ru: 'Новости', en: 'News' },
  Elanlar: { ru: 'Объявления', en: 'Announcements' },
  Nailiyyətlər: { ru: 'Достижения', en: 'Achievements' },
};

export function localizeNewsCategory(cat: string, lang: AppLanguage): string {
  if (lang === 'az') return cat;
  return NEWS_CAT_MAP[cat]?.[lang] || cat;
}

const MSG_TYPE_MAP: Record<string, { ru: string; en: string }> = {
  'İcazə ərizəsi': { ru: 'Заявление об отсутствии', en: 'Excuse letter' },
  Müraciət: { ru: 'Обращение', en: 'General inquiry' },
};

export function localizeMessageType(type: string, lang: AppLanguage): string {
  if (lang === 'az') return type;
  return MSG_TYPE_MAP[type]?.[lang] || type;
}

