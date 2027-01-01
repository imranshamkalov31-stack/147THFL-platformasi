import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Moon, Snowflake, Sun } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { UserRole } from '../types/school';
import { sanitizePlainText } from '../utils/sanitize';
import { tr } from '../i18n/localize';

interface LoginViewProps {
  onBackHome: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onBackHome }) => {
  const { login, quickLogin, lang, setLang, theme, toggleTheme, snowEnabled, toggleSnow, t } = useSchool();
  const isDemoLoginEnabled = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('student');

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

  const roleTabs: { role: UserRole; label: string }[] = [
    { role: 'student', label: tr(lang, 'Şagird', 'Ученик', 'Student') },
    { role: 'teacher', label: tr(lang, 'Müəllim', 'Учитель', 'Teacher') },
    { role: 'parent', label: t('roleParent') },
    { role: 'admin', label: t('roleAdmin') },
  ];

  const langs: AppLanguage[] = ['az', 'ru', 'en'];

  return (
    <div className="min-h-screen bg-[#F1F3F6] dark:bg-[#0E1626] flex items-center justify-center p-3 sm:p-8">
      <div className="max-w-4xl w-full rounded-xl bg-white dark:bg-[#152033] border border-[#DCE2EA] dark:border-[#293A57] grid md:grid-cols-2 overflow-hidden">
        {/* TOP (mobile) / LEFT (desktop) SOFT PASTEL ILLUSTRATION PANEL */}
        <div className="m-2.5 sm:m-3 rounded-lg bg-[#14233B] dark:bg-[#1E2E4A] p-4 sm:p-7 md:p-8 flex flex-col justify-between gap-3 sm:gap-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 sm:gap-2 text-xs font-bold text-white hover:opacity-80 transition-opacity"
            >
              <ArrowLeft className="size-4" />
              <span>{t('backHome')}</span>
            </button>

            {/* Mobile language & theme controls */}
            <div className="flex md:hidden items-center gap-1.5">
              <div
                role="group"
                aria-label="Language"
                className="inline-flex items-center p-0.5 rounded-md bg-white/75 dark:bg-[#111B2D] border border-white/60 dark:border-[#293A57]"
              >
                {langs.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors ${
                      lang === code
                        ? 'bg-[#1F4E8C] text-white shadow-xs'
                        : 'text-[#556177] hover:text-[#14233B] dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={toggleSnow}
                aria-label={snowEnabled ? 'Qar effektini söndür' : 'Qar effektini yandır'}
                title={snowEnabled ? 'Qar effektini söndür' : 'Qar effektini yandır'}
                aria-pressed={snowEnabled}
                className={`h-8 w-8 inline-flex items-center justify-center rounded-md border transition-colors ${
                  snowEnabled
                    ? 'border-[#B5C5DC] bg-[#E8EEF6] text-[#163A6B] dark:border-sky-700/60 dark:bg-sky-950/50 dark:text-sky-300'
                    : 'border-white/60 bg-white/75 text-[#8590A3] dark:bg-[#1B283F] dark:border-[#293A57] dark:text-slate-500'
                }`}
              >
                <Snowflake className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
                className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-white/60 bg-white/75 text-[#556177] hover:text-[#1F4E8C] dark:bg-[#1B283F] dark:border-[#293A57] dark:text-slate-300"
              >
                {theme === 'light' ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
              </button>
            </div>
          </div>

          {/* Clean Flat Soft Academy SVG Illustration */}
          <div className="py-0.5 sm:py-1 flex items-center justify-center">
            <svg
              viewBox="0 0 320 230"
              className="w-full max-w-[210px] sm:max-w-[280px] md:max-w-[360px] h-auto"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Soft background shapes */}
              <circle cx="160" cy="115" r="88" fill="#FFFFFF" fillOpacity="0.08" />
              <circle cx="242" cy="56" r="18" fill="#F6EFDF" />
              <circle cx="72" cy="168" r="14" fill="#E6F1EC" />
              <rect x="66" y="48" width="22" height="22" rx="7" transform="rotate(-12 66 48)" fill="#E7EFF4" />

              {/* Stacked soft books */}
              <rect x="52" y="138" width="84" height="18" rx="6" fill="#A97B22" />
              <rect x="58" y="122" width="76" height="16" rx="6" fill="#3D6E8F" />
              <rect x="66" y="142" width="56" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.55" />

              {/* Laptop body */}
              <rect x="96" y="66" width="154" height="102" rx="14" fill="#1F4E8C" />
              <rect x="106" y="76" width="134" height="82" rx="8" fill="#FFFFFF" />
              <rect x="78" y="166" width="190" height="12" rx="6" fill="#163A6B" />
              <rect x="148" y="166" width="50" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.35" />

              {/* Mini dashboard bars inside screen */}
              <rect x="118" y="88" width="56" height="8" rx="4" fill="#E8EEF6" />
              <rect x="118" y="104" width="34" height="42" rx="8" fill="#F6EFDF" />
              <rect x="158" y="104" width="34" height="42" rx="8" fill="#E8EEF6" />
              <rect x="198" y="104" width="30" height="42" rx="8" fill="#E7EFF4" />

              {/* Progress chart dots */}
              <circle cx="135" cy="125" r="9" fill="#A97B22" fillOpacity="0.9" />
              <circle cx="175" cy="125" r="9" fill="#1F4E8C" fillOpacity="0.9" />
              <circle cx="213" cy="125" r="8" fill="#3D6E8F" fillOpacity="0.9" />

              {/* Floating verified check badge */}
              <rect x="218" y="48" width="44" height="44" rx="14" fill="#2E7D62" />
              <path
                d="M231 70L237 76L249 64"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="space-y-1 text-center md:text-left">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              {tr(lang, 'Elektron kabinet', 'Электронный кабинет', 'Electronic Cabinet')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {tr(
                lang,
                'Müasir elektron jurnal, dərs cədvəli və vahid tədris portalı.',
                'Современный электронный журнал, расписание и единый учебный портал.',
                'Modern digital gradebook, timetable, and unified school portal.'
              )}
            </p>
          </div>
        </div>

        {/* BOTTOM (mobile) / RIGHT (desktop) CLEAN WHITE FORM PANEL */}
        <div className="px-5 pb-6 pt-3 sm:p-8 md:p-10 flex flex-col justify-between gap-5 sm:gap-6">
          {/* Desktop Top Bar */}
          <div className="hidden md:flex items-center justify-end gap-2">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center p-1 rounded-lg bg-[#F4F6F9] dark:bg-[#111B2D] border border-[#DCE2EA] dark:border-[#293A57]"
            >
              {langs.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold uppercase transition-colors ${
                    lang === code
                      ? 'bg-white text-[#1F4E8C] shadow-xs dark:bg-[#1E2E4A] dark:text-blue-200'
                      : 'text-[#5C687D] hover:text-[#14233B] dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleSnow}
              aria-label={snowEnabled ? 'Qar effektini söndür' : 'Qar effektini yandır'}
              title={snowEnabled ? 'Qar effektini söndür' : 'Qar effektini yandır'}
              aria-pressed={snowEnabled}
              className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors ${
                snowEnabled
                  ? 'border-[#B5C5DC] bg-[#E8EEF6] text-[#163A6B] dark:border-sky-700/60 dark:bg-sky-950/50 dark:text-sky-300'
                  : 'border-[#DCE2EA] bg-[#F4F6F9] text-[#8590A3] hover:text-[#1F4E8C] dark:bg-[#1B283F] dark:border-[#293A57] dark:text-slate-500'
              }`}
            >
              <Snowflake className="size-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#DCE2EA] bg-[#F4F6F9] text-[#556177] hover:text-[#1F4E8C] dark:bg-[#1B283F] dark:border-[#293A57] dark:text-slate-300"
            >
              {theme === 'light' ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </button>
          </div>

          {/* Form Body */}
          <div className="space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-[#14233B] dark:text-white">
                {t('loginTitle')}
              </h2>
              <p className="text-sm text-[#5C687D] dark:text-slate-400">
                {t('loginSubtitle')}
              </p>
            </div>

            {isDemoLoginEnabled && (
              <div className="bg-[#F4F6F9] dark:bg-[#111B2D] p-1 rounded-lg grid grid-cols-4 gap-1 border border-[#DCE2EA] dark:border-[#293A57]">
                {roleTabs.map((tab) => {
                  const active = selectedRole === tab.role;
                  return (
                    <button
                      key={tab.role}
                      type="button"
                      onClick={() => setSelectedRole(tab.role)}
                      className={`py-2 px-1 rounded-md text-xs font-bold transition-colors truncate ${
                        active
                          ? 'bg-white text-[#1F4E8C] shadow-xs dark:bg-[#1E2E4A] dark:text-blue-200'
                          : 'text-[#5C687D] hover:text-[#14233B] dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-bold text-[#14233B] dark:text-slate-200 mb-1.5"
                >
                  {t('emailLabel')}
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ad.soyad@147thfl.edu.az"
                  className="login-clean-input py-3 px-4 block w-full text-sm transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-[#14233B] dark:text-slate-200 mb-1.5"
                >
                  {t('passwordLabel')}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="login-clean-input py-3 pl-4 pr-11 block w-full text-sm transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8590A3] hover:text-[#1F4E8C] dark:hover:text-blue-300"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-4 inline-flex justify-center items-center text-sm font-bold rounded-lg bg-[#1F4E8C] hover:bg-[#163A6B] text-white disabled:opacity-60 transition-colors"
              >
                {t('signInBtn')}
              </button>

              {isDemoLoginEnabled && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void quickLogin(selectedRole)}
                  className="w-full py-2.5 px-4 inline-flex justify-center items-center text-xs font-bold rounded-lg bg-[#E8EEF6] hover:bg-[#D8E2F0] text-[#163A6B] dark:bg-[#1E2E4A] dark:text-blue-200 dark:hover:bg-[#26395B] disabled:opacity-60 transition-colors"
                >
                  {t('cabinetDemoBtn')} ({roleTabs.find((r) => r.role === selectedRole)?.label})
                </button>
              )}
            </form>
          </div>

          <p className="text-[11px] text-[#5C687D] dark:text-slate-400 text-center leading-relaxed">
            {tr(
              lang,
              'Şifrəni unutmusunuzsa, sinif rəhbərinizə və ya direktora müraciət edin.',
              'Если вы забыли пароль, обратитесь к классному руководителю или директору.',
              'Forgot your password? Contact your homeroom teacher or principal.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
