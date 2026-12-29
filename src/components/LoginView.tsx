import React, { useMemo, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, Moon, Sun } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { UserRole } from '../types/school';
import { sanitizePlainText } from '../utils/sanitize';
import { tr } from '../i18n/localize';

interface LoginViewProps {
  onBackHome: () => void;
}

/**
 * Clean flat vector-style editorial illustration matching Reference 2:
 * royal blue (#0057E7), ice blue (#DBEAFE / #93C5FD), and dark navy lines.
 */
const PortalIllustration: React.FC = () => (
  <svg
    viewBox="0 0 420 340"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="w-full max-w-[340px] h-auto select-none"
    aria-hidden="true"
  >
    {/* Subtle dotted password preview card */}
    <rect
      x="68"
      y="38"
      width="136"
      height="38"
      rx="6"
      stroke="#60A5FA"
      strokeWidth="1.75"
      strokeDasharray="5 4"
      fill="#F8FAFC"
      className="dark:fill-slate-800/60"
    />
    {[94, 112, 130, 148, 166, 184].map((cx) => (
      <circle key={cx} cx={cx} cy="57" r="4.5" fill="#93C5FD" />
    ))}

    {/* Decorative orbit arc */}
    <path
      d="M52 108C44 82 54 62 72 56"
      stroke="#60A5FA"
      strokeWidth="1.5"
      strokeDasharray="4 4"
    />
    <path
      d="M322 104C346 114 360 142 356 174"
      stroke="#60A5FA"
      strokeWidth="1.5"
      strokeDasharray="4 4"
    />

    {/* Soft botanical leaf behind person */}
    <path
      d="M42 288C24 260 22 214 48 194C74 174 88 214 78 248C70 274 58 286 42 288Z"
      fill="#BFDBFE"
      className="dark:fill-blue-900/40"
    />

    {/* Main portal board / card */}
    <rect
      x="130"
      y="128"
      width="186"
      height="160"
      rx="8"
      fill="#DBEAFE"
      className="dark:fill-slate-800"
    />
    <rect x="150" y="152" width="146" height="20" rx="10" fill="#FFFFFF" className="dark:fill-slate-700" />
    <rect x="150" y="184" width="146" height="20" rx="10" fill="#FFFFFF" className="dark:fill-slate-700" />
    <rect x="150" y="216" width="146" height="20" rx="10" fill="#FFFFFF" className="dark:fill-slate-700" />
    <rect x="184" y="250" width="84" height="22" rx="11" fill="#0057E7" />

    {/* Gear icons */}
    <g transform="translate(184, 96)">
      <circle cx="0" cy="0" r="14" fill="#0057E7" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <rect
          key={deg}
          x="-3"
          y="-19"
          width="6"
          height="7"
          rx="1.5"
          fill="#0057E7"
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx="0" cy="0" r="6" fill="#FFFFFF" className="dark:fill-slate-900" />
    </g>
    <g transform="translate(226, 114)">
      <circle cx="0" cy="0" r="22" stroke="#93C5FD" strokeWidth="2.5" fill="#EFF6FF" className="dark:fill-slate-800" />
      <circle cx="0" cy="0" r="9" stroke="#60A5FA" strokeWidth="2" fill="#FFFFFF" className="dark:fill-slate-900" />
    </g>

    {/* Key bubble badge */}
    <circle cx="294" cy="96" r="24" stroke="#3B82F6" strokeWidth="1.75" fill="#FFFFFF" className="dark:fill-slate-800" />
    <circle cx="290" cy="98" r="6" stroke="#0057E7" strokeWidth="2.5" fill="none" />
    <path d="M294.5 93.5L304 84M300 88L304 92M297 91L301 95" stroke="#0057E7" strokeWidth="2.5" strokeLinecap="round" />

    {/* Minimalist stylized person */}
    {/* Legs */}
    <path
      d="M78 214L72 288H92L96 226L104 288H124L118 214Z"
      fill="#FFFFFF"
      stroke="#0057E7"
      strokeWidth="2"
      className="dark:fill-slate-900"
    />
    {/* Shoes */}
    <path d="M70 288H92L90 283H74Z" fill="#0057E7" />
    <path d="M104 288H128L124 283H104Z" fill="#0057E7" />
    {/* Torso + arms */}
    <path
      d="M70 132C70 120 82 114 98 114C116 114 134 122 146 136L134 148L122 138L120 214H74L72 178L60 198L48 188C50 162 56 142 70 132Z"
      fill="#0057E7"
    />
    {/* Head */}
    <circle cx="96" cy="95" r="14" fill="#FFFFFF" stroke="#0057E7" strokeWidth="2" className="dark:fill-slate-900" />
    <path d="M84 91C86 80 100 77 109 84C104 88 94 87 84 91Z" fill="#0057E7" />

    {/* Security lock planter on right */}
    <circle cx="322" cy="198" r="26" stroke="#0057E7" strokeWidth="1.75" fill="#FFFFFF" className="dark:fill-slate-800" />
    <circle cx="322" cy="198" r="18" fill="#DBEAFE" className="dark:fill-blue-900/50" />
    <rect x="313" y="196" width="18" height="14" rx="2.5" fill="#0057E7" />
    <path d="M317 196V191C317 188.2 319.2 186 322 186C324.8 186 327 188.2 327 191V196" stroke="#0057E7" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="322" cy="203" r="2" fill="#FFFFFF" />
    {/* Stem & leaves */}
    <path d="M322 224V248" stroke="#0057E7" strokeWidth="2" />
    <path d="M322 246C310 242 302 232 304 224C314 224 320 232 322 246Z" fill="#0057E7" />
    <path d="M322 246C334 242 342 232 340 224C330 224 324 232 322 246Z" fill="#3B82F6" />
    {/* Pot */}
    <path d="M300 248H344L338 288H306L300 248Z" fill="#60A5FA" />
    <rect x="296" y="244" width="52" height="9" rx="2" fill="#0057E7" />

    {/* Ground baseline */}
    <line x1="28" y1="288" x2="386" y2="288" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const LoginView: React.FC<LoginViewProps> = ({ onBackHome }) => {
  const { login, quickLogin, lang, setLang, theme, toggleTheme, t } = useSchool();
  const isDemoLoginEnabled = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const strengthLevel = useMemo(() => {
    if (!password) return 0;
    if (password.length >= 10) return 3;
    if (password.length >= 6) return 2;
    return 1;
  }, [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = sanitizePlainText(email, { maxLength: 160 }).toLowerCase();
    if (!cleanEmail || !password) {
      setError(
        tr(
          lang,
          'E-poçt ünvanı və şifrəni daxil edin.',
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

  const demoButtons: { role: UserRole; label: string }[] = [
    { role: 'admin', label: t('roleAdmin') },
    { role: 'teacher', label: tr(lang, 'Müəllim', 'Учитель', 'Teacher') },
    { role: 'student', label: tr(lang, 'Şagird', 'Ученик', 'Student') },
    { role: 'parent', label: t('roleParent') },
  ];

  const langs: AppLanguage[] = ['az', 'ru', 'en'];

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#EEF5FC] dark:bg-[#0B1220] flex items-center justify-center p-4 sm:p-8">
      {/* Subtle geometric blue ring decorations matching Reference 2 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-64 h-64 rounded-full border-[26px] border-[#0057E7]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full bg-[#DCEBFF] dark:bg-blue-950/60"
      />

      {/* Centered Split Card */}
      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 rounded-md overflow-hidden shadow-2xl shadow-blue-950/15 bg-white dark:bg-[#111827]">
        {/* LEFT PANEL: Crisp White + Flat Blue Security Illustration */}
        <div className="bg-white dark:bg-[#111827] flex flex-col justify-between p-6 sm:p-10">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0057E7] dark:text-blue-400 hover:underline"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('backHome')}</span>
            </button>
          </div>

          <div className="my-6 flex flex-col items-center justify-center">
            <PortalIllustration />
            <div className="mt-4 text-center space-y-1">
              <div className="font-display text-lg font-extrabold text-[#0F172A] dark:text-white tracking-tight">
                147 THFL
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[260px] leading-relaxed">
                {tr(
                  lang,
                  'Rəsmi elektron jurnal, cədvəl və məktəb idarəetmə portalı',
                  'Официальный электронный журнал, расписание и портал школы',
                  'Official digital gradebook, timetable, and school portal'
                )}
              </p>
            </div>
          </div>

          <div className="text-[11px] text-slate-400 text-center">
            © 147 nömrəli THFL
          </div>
        </div>

        {/* RIGHT PANEL: Vibrant Royal Blue + Pill Inputs & Amber CTA */}
        <div className="bg-[#0057E7] dark:bg-[#0F2758] text-white flex flex-col justify-between p-7 sm:p-10 lg:p-12">
          {/* Top-right compact language & theme toggles */}
          <div className="flex items-center justify-end gap-2">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-full bg-white/15 p-0.5"
            >
              {langs.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase transition-colors ${
                    lang === code
                      ? 'bg-white text-[#0057E7]'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
              className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Main Form */}
          <div className="my-8 space-y-6">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white text-center tracking-tight">
              {tr(lang, 'Xoş gəlmisiniz!', 'Добро пожаловать!', 'Welcome!')}
            </h1>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 dark:text-slate-300 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={tr(lang, 'E-poçt ünvanınız', 'Ваш e-mail', 'Your email')}
                  className="login-clean-input w-full pl-11 pr-5 py-3 rounded-full border text-sm transition-all"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 dark:text-slate-300 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tr(lang, 'Şifrəniz', 'Ваш пароль', 'Your password')}
                  className="login-clean-input w-full pl-11 pr-11 py-3 rounded-full border text-sm transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-slate-300 dark:hover:text-white z-10"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Subtle 3-segment readiness bar mirroring Reference 2 */}
              <div className="flex items-center justify-between gap-4 px-2 pt-0.5">
                <span className="text-[11px] font-medium text-blue-100/90 whitespace-nowrap">
                  {tr(lang, 'Şifrə təhlükəsizliyi', 'Надёжность пароля', 'Password strength')}
                </span>
                <div className="flex items-center gap-1.5 flex-1 max-w-[140px]">
                  {[1, 2, 3].map((step) => (
                    <span
                      key={step}
                      className={`h-1 flex-1 rounded-full transition-colors ${
                        strengthLevel >= step
                          ? step === 3
                            ? 'bg-emerald-300'
                            : 'bg-[#FACC15]'
                          : 'bg-white/25'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-white/15 border border-white/30 px-4 py-2.5 text-xs font-medium text-white text-center"
                >
                  {error}
                </div>
              )}

              {/* Pill Buttons Side-by-Side (matching Reference 2) */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-6 rounded-full bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-60 text-[#0F172A] text-sm font-bold transition-colors shadow-sm"
                >
                  {submitting
                    ? tr(lang, 'Yoxlanılır...', 'Проверка...', 'Signing in...')
                    : t('signInBtn')}
                </button>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="py-2.5 px-5 rounded-full border border-white/80 hover:bg-white/10 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  {tr(lang, 'Geri', 'Назад', 'Back')}
                </button>
              </div>
            </form>

            {isDemoLoginEnabled && (
              <div className="pt-4 border-t border-white/20 space-y-2">
                <div className="text-[11px] font-semibold text-blue-100/85 text-center">
                  {t('demoLoginTitle')}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {demoButtons.map((btn) => (
                    <button
                      key={btn.role}
                      type="button"
                      disabled={submitting}
                      onClick={() => void quickLogin(btn.role)}
                      className="px-3 py-1.5 rounded-full border border-white/40 bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="text-[11px] text-blue-100/80 text-center">
            {tr(
              lang,
              'Şifrəni unutmusunuzsa, sinif rəhbərinizə müraciət edin.',
              'Если вы забыли пароль, обратитесь к классному руководителю.',
              'Forgot your password? Contact your homeroom teacher.'
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
