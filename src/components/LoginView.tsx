import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  Mail,
  Pause,
  Play,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { UserRole } from '../types/school';
import { SchoolEmblem } from './MotionPrimitives';
import { sanitizePlainText } from '../utils/sanitize';
import { tr } from '../i18n/localize';
import { LIBRARY_IMAGE, OLYMPIAD_IMAGE, STEM_LAB_IMAGE } from '../data/publicSeed';

const PARENT_LOUNGE_IMAGE = '/src/assets/images/parent_teacher_lounge_1798301601779.jpg';

interface LoginViewProps {
  onBackHome: () => void;
}

interface ShowcaseSlide {
  id: string;
  index: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  icon: React.FC<{ className?: string }>;
  accentClass: string;
  highlights: string[];
  metrics: { label: string; value: string }[];
}

const SLIDE_DURATION_MS = 6000;

export const LoginView: React.FC<LoginViewProps> = ({ onBackHome }) => {
  const { login, quickLogin, lang, setLang, t } = useSchool();
  const isDemoLoginEnabled = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const slides = useMemo<ShowcaseSlide[]>(() => {
    return [
      {
        id: 'admin',
        index: '01',
        eyebrow: tr(lang, 'Direktor və idarəetmə', 'Директор и управление', 'Principal & admin'),
        title: tr(
          lang,
          'Direktor və rəhbərlik kabineti',
          'Кабинет директора и администрации',
          'Principal & administration cabinet'
        ),
        subtitle: tr(
          lang,
          'Bütün məktəbin akademik göstəriciləri, davamiyyəti, müəllim heyəti, dərs cədvəli və canlı imtahan nəzarəti tək idarəetmə mərkəzində.',
          'Академическая аналитика всей школы, посещаемость, педагогический состав, расписание и живой контроль экзаменов в едином центре.',
          'School-wide academic analytics, attendance, faculty management, timetables, and live exam oversight from one unified hub.'
        ),
        image: OLYMPIAD_IMAGE,
        icon: LayoutDashboard,
        accentClass: 'bg-amber-500/20 border-amber-400/35 text-amber-200',
        highlights: [
          tr(
            lang,
            'Siniflər üzrə GPA müqayisəsi və fənn müvəffəqiyyəti',
            'Сравнение GPA по классам и успеваемость по предметам',
            'Class-by-class GPA comparisons and subject performance'
          ),
          tr(
            lang,
            'Müəllim, şagird, valideyn və siniflərin mərkəzi idarə olunması',
            'Централизованное управление пользователями и классами',
            'Centralized management of staff, students, parents, and classes'
          ),
          tr(
            lang,
            'Canlı proktorinq monitoru və geri bildirim qutusu',
            'Живой мониторинг прокторинга и раздел обратной связи',
            'Live proctoring monitor and direct feedback inbox'
          ),
        ],
        metrics: [
          {
            label: tr(lang, 'Giriş səviyyəsi', 'Уровень доступа', 'Access level'),
            value: tr(lang, 'Tam idarə', 'Полный', 'Full control'),
          },
          {
            label: tr(lang, 'Analitika', 'Аналитика', 'Analytics'),
            value: tr(lang, 'Canlı GPA', 'Живой GPA', 'Live GPA'),
          },
          {
            label: tr(lang, 'Nəzarət', 'Контроль', 'Oversight'),
            value: tr(lang, 'Proktorinq', 'Прокторинг', 'Proctoring'),
          },
        ],
      },
      {
        id: 'teacher',
        index: '02',
        eyebrow: tr(lang, 'Müəllim kabineti', 'Кабинет учителя', 'Teacher cabinet'),
        title: tr(
          lang,
          'Müəllim üçün elektron jurnal və tədris',
          'Электронный журнал и обучение для учителей',
          'Digital gradebook & teaching workspace'
        ),
        subtitle: tr(
          lang,
          'Dərs qeydləri, gündəlik davamiyyət, ev tapşırıqları, KSQ/BSQ sual bankı və siniflə birbaşa ünsiyyət üçün sürətli alətlər.',
          'Быстрые инструменты для оценок, ежедневной посещаемости, домашних заданий, банка вопросов МСО/БСО и связи с классом.',
          'Fast tools for grading, daily attendance, homework assignments, KSQ/BSQ exam authoring, and direct classroom communication.'
        ),
        image: LIBRARY_IMAGE,
        icon: Users,
        accentClass: 'bg-emerald-500/20 border-emerald-400/35 text-emerald-200',
        highlights: [
          tr(
            lang,
            'Bir kliklə davamiyyət, KSQ və BSQ qiymətləndirilməsi',
            'Посещаемость и выставление оценок МСО/БСО в один клик',
            'One-click attendance tracking and KSQ/BSQ score entry'
          ),
          tr(
            lang,
            'Tədris materiallarının, PDF və video dərslərin paylaşılması',
            'Публикация учебных материалов, PDF и видеоуроков',
            'Share learning resources, PDFs, and lesson materials'
          ),
          tr(
            lang,
            'İmtahan zamanı canlı izləmə və Mind AI metodik köməkçisi',
            'Живое наблюдение на экзаменах и методист Mind AI',
            'Live exam monitoring and Mind AI teaching assistant'
          ),
        ],
        metrics: [
          {
            label: tr(lang, 'Jurnal', 'Журнал', 'Gradebook'),
            value: tr(lang, 'Rəqəmsal', 'Цифровой', 'Digital'),
          },
          {
            label: tr(lang, 'İmtahan', 'Экзамены', 'Exams'),
            value: 'KSQ / BSQ',
          },
          {
            label: tr(lang, 'Dəstək', 'Поддержка', 'Assistant'),
            value: 'Mind AI',
          },
        ],
      },
      {
        id: 'student',
        index: '03',
        eyebrow: tr(lang, 'Şagird kabineti', 'Кабинет ученика', 'Student cabinet'),
        title: tr(
          lang,
          'Şagird üçün fərdi təhsil və olimpiada portalı',
          'Личный портал обучения и олимпиад для ученика',
          'Personal learning & olympiad portal for students'
        ),
        subtitle: tr(
          lang,
          'Dərs cədvəli, qiymət cədvəli, tapşırıqlar, onlayn imtahanlar, STEM layihələri və Sokratik Mind AI müəllim köməkçisi.',
          'Расписание уроков, табель оценок, задания, онлайн-тесты, STEM-проекты и сократический помощник Mind AI.',
          'Timetables, transcripts, assignments, online exams, STEM projects, and a Socratic Mind AI study tutor.'
        ),
        image: STEM_LAB_IMAGE,
        icon: GraduationCap,
        accentClass: 'bg-sky-500/20 border-sky-400/35 text-sky-200',
        highlights: [
          tr(
            lang,
            'Rəqəmsal transkript, orta bal (GPA) və inkişaf dinamikası',
            'Цифровой транскрипт, средний балл (GPA) и динамика роста',
            'Digital transcript, GPA tracking, and academic progress'
          ),
          tr(
            lang,
            'Olimpiada və STEM liqasında sinif reytinqi və medallar',
            'Рейтинг классов и медали в лиге олимпиад и STEM',
            'Class leaderboard and medals in the Olympiad & STEM League'
          ),
          tr(
            lang,
            'Anlamadığın mövzular üçün addım-addım Mind AI izahları',
            'Пошаговые объяснения тем от Mind AI',
            'Step-by-step concept guidance from Mind AI'
          ),
        ],
        metrics: [
          {
            label: tr(lang, 'Transkript', 'Транскрипт', 'Transcript'),
            value: tr(lang, 'Çap hazır', 'К печати', 'Printable'),
          },
          {
            label: tr(lang, 'Liqa', 'Лига', 'League'),
            value: tr(lang, 'STEM və elm', 'STEM и наука', 'STEM & sci'),
          },
          {
            label: tr(lang, 'Təlimçi', 'Наставник', 'Tutor'),
            value: 'Mind AI',
          },
        ],
      },
      {
        id: 'parent',
        index: '04',
        eyebrow: tr(lang, 'Valideyn kabineti', 'Кабинет родителя', 'Parent cabinet'),
        title: tr(
          lang,
          'Valideynlər üçün şəffaf akademik nəzarət',
          'Прозрачный контроль успеваемости для родителей',
          'Transparent academic tracking for parents'
        ),
        subtitle: tr(
          lang,
          'Övladınızın gündəlik davamiyyəti, KSQ/BSQ nəticələri, müəllim rəyləri və məktəb xəbərləri ilə daim əlaqədə qalın.',
          'Будьте всегда в курсе ежедневной посещаемости, результатов МСО/БСО, отзывов учителей и новостей школы.',
          'Stay informed with your child’s daily attendance, KSQ/BSQ exam results, teacher feedback, and school announcements.'
        ),
        image: PARENT_LOUNGE_IMAGE,
        icon: HeartHandshake,
        accentClass: 'bg-indigo-500/20 border-indigo-400/35 text-indigo-200',
        highlights: [
          tr(
            lang,
            'Davamiyyət, gecikmə və imtahan nəticələri barədə anında məlumat',
            'Мгновенный доступ к посещаемости и результатам экзаменов',
            'Instant visibility into attendance and exam scores'
          ),
          tr(
            lang,
            'Sinif rəhbəri və fənn müəllimləri ilə birbaşa daxili mesajlaşma',
            'Прямая переписка с классным руководителем и учителями',
            'Direct internal messaging with homeroom and subject teachers'
          ),
          tr(
            lang,
            'Həftəlik dərs cədvəli və ev tapşırıqlarının asan izlənməsi',
            'Удобный просмотр расписания и домашних заданий',
            'Easy monitoring of weekly schedules and homework'
          ),
        ],
        metrics: [
          {
            label: tr(lang, 'Bildirişlər', 'Уведомления', 'Alerts'),
            value: tr(lang, 'Anında', 'Мгновенно', 'Instant'),
          },
          {
            label: tr(lang, 'Əlaqə', 'Связь', 'Messaging'),
            value: tr(lang, 'Birbaşa', 'Напрямую', 'Direct'),
          },
          {
            label: tr(lang, 'Şəffaflıq', 'Прозрачность', 'Visibility'),
            value: '100%',
          },
        ],
      },
    ];
  }, [lang]);

  useEffect(() => {
    [OLYMPIAD_IMAGE, LIBRARY_IMAGE, STEM_LAB_IMAGE, PARENT_LOUNGE_IMAGE].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, slides.length]);

  const currentSlide = slides[activeSlide] || slides[0];
  const SlideIcon = currentSlide.icon;

  const goPrev = () => {
    setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const goNext = () => {
    setActiveSlide((prev) => (prev + 1) % slides.length);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = sanitizePlainText(email, { maxLength: 160 }).toLowerCase();
    if (!cleanEmail || !password) {
      setError(
        tr(
          lang,
          'E-poçt və şifrə daxil edin.',
          'Введите адрес электронной почты и пароль.',
          'Please enter your email address and password.'
        )
      );
      return;
    }
    setSubmitting(true);
    const res = await login(cleanEmail, password);
    setSubmitting(false);
    if (!res.ok && res.error) {
      setError(res.error);
    }
  };

  const demoButtons: { role: UserRole; label: string; hint: string }[] = [
    { role: 'admin', label: t('demoAdmin'), hint: t('demoAdminHint') },
    { role: 'teacher', label: t('demoTeacher'), hint: t('demoTeacherHint') },
    { role: 'student', label: t('demoStudent'), hint: t('demoStudentHint') },
    { role: 'parent', label: t('demoParent'), hint: t('demoParentHint') },
  ];

  const langs: AppLanguage[] = ['az', 'ru', 'en'];

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* LEFT SIDE: Anchored Login Form & Credentials */}
      <div className="lg:col-span-5 xl:col-span-4 min-h-screen flex flex-col justify-between bg-white dark:bg-[#0F172A] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 px-6 py-8 sm:px-10 lg:px-9 xl:px-11">
        {/* Top Navigation Row */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1E3A8A] dark:text-blue-400 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('backHome')}</span>
          </button>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900"
          >
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold uppercase transition-colors ${
                  lang === code
                    ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        {/* Main Form Area */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="my-8 space-y-5 max-w-md w-full mx-auto lg:mx-0 lg:max-w-none"
        >
          <div className="flex items-center gap-3.5">
            <SchoolEmblem size="md" />
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                {t('loginTitle')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {t('loginSubtitle')}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t('emailLabel')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={tr(
                    lang,
                    'ad.soyad@147thfl.edu.az',
                    'name.surname@147thfl.edu.az',
                    'name.surname@147thfl.edu.az'
                  )}
                  className="login-clean-input w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/25 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t('passwordLabel')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="login-clean-input w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/25 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 z-10"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#1E3A8A] hover:bg-[#172E6E] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-semibold text-sm transition-colors shadow-xs"
            >
              {t('signInBtn')}
            </button>
          </form>

          {/* 1-Click Demo Login (only when VITE_ENABLE_DEMO_LOGIN === 'true') */}
          {isDemoLoginEnabled && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                  {t('demoLoginTitle')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {demoButtons.map((btn) => (
                  <button
                    key={btn.role}
                    type="button"
                    disabled={submitting}
                    onClick={() => void quickLogin(btn.role)}
                    className="text-left px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#2563EB] dark:hover:border-blue-500 disabled:opacity-60 bg-slate-50/60 dark:bg-slate-950 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-all"
                  >
                    <div className="text-xs font-bold text-[#0F172A] dark:text-white">
                      {btn.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {btn.hint}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sign-in instructions */}
          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 p-3.5 space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-[#1E3A8A] dark:text-blue-300">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>
                {tr(
                  lang,
                  'Sistemə giriş təlimatları',
                  'Инструкция по входу в систему',
                  'Portal sign-in instructions'
                )}
              </span>
            </div>
            <ol className="list-decimal pl-4 space-y-1 leading-relaxed text-slate-600 dark:text-slate-400">
              <li>
                {tr(
                  lang,
                  'Məktəb tərəfindən verilmiş @147thfl.edu.az e-poçt ünvanını və şifrəni daxil edib «Daxil ol» düyməsini sıxın.',
                  'Введите выданный школой адрес @147thfl.edu.az и пароль, затем нажмите «Войти».',
                  'Enter your school-issued @147thfl.edu.az email and password, then click Sign in.'
                )}
              </li>
              <li>
                {tr(
                  lang,
                  'İlk girişdən sonra təhlükəsizlik üçün kabinetin profil bölməsindən şifrənizi yeniləməyiniz tövsiyə olunur.',
                  'После первого входа рекомендуется обновить пароль в профиле вашего кабинета.',
                  'After your first sign-in, we recommend updating your password from your cabinet profile.'
                )}
              </li>
              <li>
                {tr(
                  lang,
                  'Şifrəni unutmusunuzsa və ya giriş aktiv deyilsə, sinif rəhbərinizə və ya direktora müraciət edin.',
                  'Если вы забыли пароль или доступ не активен, обратитесь к классному руководителю или директору.',
                  'If you forgot your password or your account is inactive, contact your homeroom teacher or the principal.'
                )}
              </li>
            </ol>
          </div>

          {/* Closed Public Sign-up Notice */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 p-3 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {t('securityNoticeTitle')}
              </span>{' '}
              {t('securityNoticeBody')}
            </div>
          </div>
        </motion.div>

        {/* Bottom Copyright */}
        <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span className="shrink-0">© 147 THFL</span>
          <a
            href="https://one47thfl-platformasi-1.onrender.com"
            target="_blank"
            rel="noopener noreferrer"
            title="https://one47thfl-platformasi-1.onrender.com"
            className="text-[#1E3A8A] dark:text-blue-400 hover:underline max-w-full truncate"
          >
            https://one47thfl-platformasi-1.onrender.com
          </a>
        </div>
      </div>

      {/* RIGHT SIDE: Full Top-to-Bottom Rotating Showcase (4 Cabinets Only) */}
      <aside
        className="lg:col-span-7 xl:col-span-8 relative min-h-[580px] lg:min-h-screen lg:sticky lg:top-0 lg:h-screen overflow-hidden bg-[#060C1A] text-white flex flex-col justify-between"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Cross-fading full-bleed background photography */}
        <AnimatePresence initial={false}>
          <motion.img
            key={currentSlide.id + '-img'}
            src={currentSlide.image}
            alt={currentSlide.title}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 0.62, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
          />
        </AnimatePresence>

        {/* Layered gradient scrim for crisp readability while letting photos shine */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#060C1A]/90 via-[#0F2147]/65 to-[#060C1A]/55 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060C1A]/85 via-transparent to-[#060C1A]/60 pointer-events-none" />

        {/* Top Bar inside Showcase */}
        <div className="relative z-10 flex items-center justify-between gap-4 px-6 sm:px-10 lg:px-14 pt-8 lg:pt-10">
          <div className="inline-flex items-center gap-2.5 text-xs font-mono tracking-wide text-blue-200/90">
            <span className="w-2 h-2 rounded-full bg-blue-400" />
            <span>
              {tr(
                lang,
                'Elektron məktəb portalı',
                'Электронный школьный портал',
                'Digital school portal'
              )}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              aria-label={tr(lang, 'Əvvəlki slayd', 'Предыдущий слайд', 'Previous slide')}
              className="w-9 h-9 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white/85 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? 'Resume slideshow' : 'Pause slideshow'}
              className="w-9 h-9 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white/85 transition-colors"
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={tr(lang, 'Növbəti slayd', 'Следующий слайд', 'Next slide')}
              className="w-9 h-9 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 flex items-center justify-center text-white/85 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Rotating Editorial Content */}
        <div className="relative z-10 flex-1 flex items-center px-6 sm:px-10 lg:px-14 py-10">
          <div className="max-w-2xl w-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center ${currentSlide.accentClass}`}
                  >
                    <SlideIcon className="w-5 h-5" />
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-mono text-xs font-semibold tracking-wide text-blue-300">
                      {currentSlide.index} / 0{slides.length} · {currentSlide.eyebrow}
                    </div>
                  </div>
                </div>

                <h2 className="font-display text-3xl sm:text-4xl xl:text-5xl font-bold leading-[1.12] tracking-tight text-white">
                  {currentSlide.title}
                </h2>

                <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-xl">
                  {currentSlide.subtitle}
                </p>

                {/* Bullet Highlights */}
                <ul className="space-y-2.5 pt-1">
                  {currentSlide.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm text-slate-100/95"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {/* Key Metrics Row */}
                <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-3 max-w-xl">
                  {currentSlide.metrics.map((metric) => (
                    <div
                      key={metric.label}
                      className="rounded-xl border border-white/15 bg-white/[0.06] backdrop-blur-xs px-3.5 py-3"
                    >
                      <div className="font-display text-lg sm:text-xl font-bold text-white tracking-tight">
                        {metric.value}
                      </div>
                      <div className="text-[11px] font-medium text-blue-200/80 mt-0.5">
                        {metric.label}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Bottom Interactive Slide Selector Bar */}
        <div className="relative z-10 px-6 sm:px-10 lg:px-14 pb-8 lg:pb-10 space-y-4">
          <div className="grid grid-cols-4 gap-2.5 sm:gap-4">
            {slides.map((slide, idx) => {
              const isActive = idx === activeSlide;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  className="group text-left focus:outline-none"
                >
                  <div className="h-1 w-full rounded-full bg-white/20 overflow-hidden mb-2">
                    {isActive ? (
                      <motion.div
                        key={`${slide.id}-${activeSlide}-${isPaused ? 'p' : 'r'}`}
                        initial={{ width: isPaused ? '100%' : '0%' }}
                        animate={{ width: '100%' }}
                        transition={{
                          duration: isPaused ? 0 : SLIDE_DURATION_MS / 1000,
                          ease: 'linear',
                        }}
                        className="h-full bg-blue-400 rounded-full"
                      />
                    ) : (
                      <div className="h-full w-0 bg-white/40 group-hover:w-1/2 transition-all duration-300 rounded-full" />
                    )}
                  </div>
                  <div
                    className={`font-mono text-[11px] font-semibold transition-colors ${
                      isActive ? 'text-white' : 'text-white/50 group-hover:text-white/80'
                    }`}
                  >
                    {slide.index}
                  </div>
                  <div
                    className={`hidden sm:block text-[11px] truncate transition-colors ${
                      isActive ? 'text-blue-200 font-medium' : 'text-white/45 group-hover:text-white/75'
                    }`}
                  >
                    {slide.id === 'admin'
                      ? tr(lang, 'Direktor', 'Директор', 'Admin')
                      : slide.id === 'teacher'
                      ? tr(lang, 'Müəllim', 'Учитель', 'Teacher')
                      : slide.id === 'student'
                      ? tr(lang, 'Şagird', 'Ученик', 'Student')
                      : tr(lang, 'Valideyn', 'Родитель', 'Parent')}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300/75 font-mono">
            <span>
              {tr(
                lang,
                'Bakı, Azərbaycan · Az və Rus bölmələri',
                'Баку, Азербайджан · Аз. и Рус. сектора',
                'Baku, Azerbaijan · Az & Rus sections'
              )}
            </span>
            <span>
              {isPaused
                ? tr(lang, 'Dayandırılıb', 'Пауза', 'Paused')
                : tr(lang, 'Avto-keçid', 'Авто-смена', 'Auto-play')}
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
};
