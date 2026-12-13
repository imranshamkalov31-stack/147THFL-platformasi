import { AppLanguage } from './translations';
import { NewsItem } from '../types/school';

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
  'Akademik fərqlənmə': { ru: 'Академическое отличие', en: 'Academic distinction' },
};

export function localizeHonorCategory(cat: string, lang: AppLanguage): string {
  if (lang === 'az') return cat;
  return HONOR_CATEGORY_MAP[cat]?.[lang] || cat;
}

const ROOM_CATEGORY_MAP: Record<string, { ru: string; en: string }> = {
  Laboratoriya: { ru: 'Лаборатория', en: 'Laboratory' },
  Kabinet: { ru: 'Кабинет', en: 'Classroom' },
  'Fənn kabineti': { ru: 'Предметный кабинет', en: 'Subject room' },
  Zallar: { ru: 'Залы', en: 'Halls' },
  'Məktəb resursu': { ru: 'Школьный ресурс', en: 'School resource' },
};

export function localizeRoomCategory(cat: string, lang: AppLanguage): string {
  if (lang === 'az') return cat;
  return ROOM_CATEGORY_MAP[cat]?.[lang] || cat;
}

const DISCIPLINE_TYPE_MAP: Record<string, { ru: string; en: string }> = {
  Tərif: { ru: 'Похвала', en: 'Praise' },
  Olimpiada: { ru: 'Олимпиада', en: 'Olympiad' },
  İntizam: { ru: 'Дисциплина', en: 'Discipline' },
};

export function localizeDisciplineType(type: string, lang: AppLanguage): string {
  if (lang === 'az') return type;
  return DISCIPLINE_TYPE_MAP[type]?.[lang] || type;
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
  'Təhvil verilib': { ru: 'Сдано на проверку', en: 'Submitted' },
  Yoxlanılıb: { ru: 'Проверено', en: 'Reviewed' },
  'Yenidən işlənməli': { ru: 'На доработку', en: 'Needs revision' },
};

export function localizeStatus(status: string, lang: AppLanguage): string {
  if (lang === 'az') return status;
  return STATUS_MAP[status]?.[lang] || status;
}

const LIB_TYPE_MAP: Record<string, { ru: string; en: string }> = {
  'PDF Konspekt': { ru: 'PDF-конспект', en: 'PDF Summary' },
  'DOCX Material': { ru: 'Документ DOCX', en: 'DOCX Document' },
  'Təqdimat (PPTX)': { ru: 'Презентация (PPTX)', en: 'Presentation (PPTX)' },
  'Test Toplusu': { ru: 'Сборник тестов', en: 'Test Bank' },
  Laboratoriya: { ru: 'Лаборатория', en: 'Lab Guide' },
  'Şəkil / Sxem': { ru: 'Изображение / схема', en: 'Image / Diagram' },
  'Video Dərs': { ru: 'Видеоурок', en: 'Video Lesson' },
  'Elektron Link': { ru: 'Веб-ссылка', en: 'Web Link' },
};

export function localizeLibraryType(type: string, lang: AppLanguage): string {
  if (lang === 'az') return type;
  return LIB_TYPE_MAP[type]?.[lang] || type;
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

export function localizeNews(
  item: NewsItem,
  lang: AppLanguage
): {
  title: string;
  summary: string;
  content: string;
  category: string;
  author: string;
} {
  const category = localizeNewsCategory(item.category, lang);
  if (lang === 'ru') {
    return {
      title: item.titleRu?.trim() || item.title,
      summary: item.summaryRu?.trim() || item.summary,
      content: item.contentRu?.trim() || item.content,
      category,
      author:
        item.author === 'Lisey Rəhbərliyi'
          ? 'Руководство лицея'
          : item.author === 'Tədris Hissəsi'
          ? 'Учебная часть'
          : item.author === 'İmtahan Komissiyası'
          ? 'Экзаменационная комиссия'
          : item.author === 'Analitika Mərkəzi'
          ? 'Аналитический центр'
          : item.author === 'Admin / lisey rəhbərliyi'
          ? 'Администрация лицея'
          : item.author,
    };
  }
  if (lang === 'en') {
    return {
      title: item.titleEn?.trim() || item.title,
      summary: item.summaryEn?.trim() || item.summary,
      content: item.contentEn?.trim() || item.content,
      category,
      author:
        item.author === 'Lisey Rəhbərliyi'
          ? 'Lyceum Administration'
          : item.author === 'Tədris Hissəsi'
          ? 'Academic Department'
          : item.author === 'İmtahan Komissiyası'
          ? 'Examination Board'
          : item.author === 'Analitika Mərkəzi'
          ? 'Analytics Center'
          : item.author === 'Admin / lisey rəhbərliyi'
          ? 'Lyceum Administration'
          : item.author,
    };
  }
  return {
    title: item.title,
    summary: item.summary,
    content: item.content,
    category,
    author: item.author,
  };
}

