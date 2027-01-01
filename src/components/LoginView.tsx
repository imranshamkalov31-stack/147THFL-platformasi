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
    <div className="min-h-screen bg-[#EBF0FA] dark:bg-[#0F172A] flex items-center justify-center p-3 sm:p-8">
      <div className="max-w-4xl w-full rounded-[28px] bg-white dark:bg-[#182032] border border-[#EEF0F6] dark:border-[#28324A] shadow-[0_28px_72px_-28px_rgba(30,41,59,0.2)] grid md:grid-cols-2 overflow-hidden">
        {/* TOP (mobile) / LEFT (desktop) SOFT PASTEL ILLUSTRATION PANEL */}
        <div className="m-2.5 sm:m-3 rounded-[22px] bg-[#ECEEFF] dark:bg-[#222A42] p-4 sm:p-7 md:p-8 flex flex-col justify-between gap-3 sm:gap-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 sm:gap-2 text-xs font-bold text-[#4656E8] dark:text-indigo-200 hover:opacity-80 transition-opacity"
            >
              <ArrowLeft className="size-4" />
              <span>{t('backHome')}</span>
            </button>

            {/* Mobile language & theme controls */}
            <div className="flex md:hidden items-center gap-1.5">
              <div
                role="group"
                aria-label="Language"
                className="inline-flex items-center p-0.5 rounded-xl bg-white/75 dark:bg-[#151C2C] border border-white/60 dark:border-[#28324A]"
              >
                {langs.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase transition-colors ${
                      lang === code
                        ? 'bg-[#5B6CF9] text-white shadow-xs'
                        : 'text-[#636B82] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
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
                className={`h-8 w-8 inline-flex items-center justify-center rounded-xl border transition-colors ${
                  snowEnabled
                    ? 'border-[#C7D4FF] bg-[#ECEEFF] text-[#4656E8] dark:border-sky-700/60 dark:bg-sky-950/50 dark:text-sky-300'
                    : 'border-white/60 bg-white/75 text-[#9AA3B5] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-500'
                }`}
              >
                <Snowflake className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
                className="h-8 w-8 inline-flex items-center justify-center rounded-xl border border-white/60 bg-white/75 text-[#5B6478] hover:text-[#5B6CF9] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300"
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
              <circle cx="160" cy="115" r="88" fill="#FFFFFF" fillOpacity="0.65" />
              <circle cx="242" cy="56" r="18" fill="#FFF0E1" />
              <circle cx="72" cy="168" r="14" fill="#E6F7F0" />
              <rect x="66" y="48" width="22" height="22" rx="7" transform="rotate(-12 66 48)" fill="#E8F3FE" />

              {/* Stacked soft books */}
              <rect x="52" y="138" width="84" height="18" rx="6" fill="#F59E0B" />
              <rect x="58" y="122" width="76" height="16" rx="6" fill="#3B82F6" />
              <rect x="66" y="142" width="56" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.55" />

              {/* Laptop body */}
              <rect x="96" y="66" width="154" height="102" rx="14" fill="#5B6CF9" />
              <rect x="106" y="76" width="134" height="82" rx="8" fill="#FFFFFF" />
              <rect x="78" y="166" width="190" height="12" rx="6" fill="#3F4FD9" />
              <rect x="148" y="166" width="50" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.35" />

              {/* Mini dashboard bars inside screen */}
              <rect x="118" y="88" width="56" height="8" rx="4" fill="#ECEEFF" />
              <rect x="118" y="104" width="34" height="42" rx="8" fill="#FFF0E1" />
              <rect x="158" y="104" width="34" height="42" rx="8" fill="#ECEEFF" />
              <rect x="198" y="104" width="30" height="42" rx="8" fill="#E8F3FE" />

              {/* Progress chart dots */}
              <circle cx="135" cy="125" r="9" fill="#F59E0B" fillOpacity="0.9" />
              <circle cx="175" cy="125" r="9" fill="#5B6CF9" fillOpacity="0.9" />
              <circle cx="213" cy="125" r="8" fill="#3B82F6" fillOpacity="0.9" />

              {/* Floating verified check badge */}
              <rect x="218" y="48" width="44" height="44" rx="14" fill="#10B981" />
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
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1F2430] dark:text-white leading-tight">
              {tr(lang, 'Elektron kabinet', 'Электронный кабинет', 'Electronic Cabinet')}
            </h1>
            <p className="text-xs sm:text-sm text-[#636B82] dark:text-slate-300 leading-relaxed">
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
              className="inline-flex items-center p-1 rounded-2xl bg-[#F7F8FC] dark:bg-[#151C2C] border border-[#E8ECF5] dark:border-[#28324A]"
            >
              {langs.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 rounded-xl text-[11px] font-bold uppercase transition-colors ${
                    lang === code
                      ? 'bg-white text-[#5B6CF9] shadow-xs dark:bg-[#222A42] dark:text-indigo-200'
                      : 'text-[#7A8296] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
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
              className={`h-9 w-9 inline-flex items-center justify-center rounded-2xl border transition-colors ${
                snowEnabled
                  ? 'border-[#C7D4FF] bg-[#ECEEFF] text-[#4656E8] dark:border-sky-700/60 dark:bg-sky-950/50 dark:text-sky-300'
                  : 'border-[#E8ECF5] bg-[#F7F8FC] text-[#9AA3B5] hover:text-[#5B6CF9] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-500'
              }`}
            >
              <Snowflake className="size-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-2xl border border-[#E8ECF5] bg-[#F7F8FC] text-[#5B6478] hover:text-[#5B6CF9] dark:bg-[#1E273B] dark:border-[#28324A] dark:text-slate-300"
            >
              {theme === 'light' ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </button>
          </div>

          {/* Form Body */}
          <div className="space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-extrabold text-[#1F2430] dark:text-white">
                {t('loginTitle')}
              </h2>
              <p className="text-sm text-[#7A8296] dark:text-slate-400">
                {t('loginSubtitle')}
              </p>
            </div>

            {isDemoLoginEnabled && (
              <div className="bg-[#F7F8FC] dark:bg-[#151C2C] p-1 rounded-2xl grid grid-cols-4 gap-1 border border-[#E8ECF5] dark:border-[#28324A]">
                {roleTabs.map((tab) => {
                  const active = selectedRole === tab.role;
                  return (
                    <button
                      key={tab.role}
                      type="button"
                      onClick={() => setSelectedRole(tab.role)}
                      className={`py-2 px-1 rounded-xl text-xs font-bold transition-colors truncate ${
                        active
                          ? 'bg-white text-[#5B6CF9] shadow-xs dark:bg-[#222A42] dark:text-indigo-200'
                          : 'text-[#7A8296] hover:text-[#1F2430] dark:text-slate-400 dark:hover:text-white'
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
                  className="block text-xs font-bold text-[#1F2430] dark:text-slate-200 mb-1.5"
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
                  className="block text-xs font-bold text-[#1F2430] dark:text-slate-200 mb-1.5"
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
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9AA3B5] hover:text-[#5B6CF9] dark:hover:text-indigo-300"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 px-4 inline-flex justify-center items-center text-sm font-bold rounded-2xl bg-[#5B6CF9] hover:bg-[#4656E8] text-white shadow-[0_14px_28px_-14px_rgba(91,108,249,0.75)] disabled:opacity-60 transition-colors"
              >
                {t('signInBtn')}
              </button>

              {isDemoLoginEnabled && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void quickLogin(selectedRole)}
                  className="w-full py-2.5 px-4 inline-flex justify-center items-center text-xs font-bold rounded-2xl bg-[#ECEEFF] hover:bg-[#DFE3FF] text-[#4656E8] dark:bg-[#222A42] dark:text-indigo-200 dark:hover:bg-[#2B3554] disabled:opacity-60 transition-colors"
                >
                  {t('cabinetDemoBtn')} ({roleTabs.find((r) => r.role === selectedRole)?.label})
                </button>
              )}
            </form>
          </div>

          <p className="text-[11px] text-[#7A8296] dark:text-slate-400 text-center leading-relaxed">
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
