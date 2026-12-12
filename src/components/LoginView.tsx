import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Eye, EyeOff, Lock, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { UserRole } from '../types/school';
import { SchoolEmblem } from './MotionPrimitives';
import { sanitizePlainText } from '../utils/sanitize';
import { tr } from '../i18n/localize';

interface LoginViewProps {
  onBackHome: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onBackHome }) => {
  const { login, quickLogin, lang, setLang, t } = useSchool();
  const isDemoLoginEnabled = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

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
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-lg w-full mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] dark:text-blue-400 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('backHome')}</span>
          </button>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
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

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center gap-3.5">
            <SchoolEmblem size="md" />
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                {t('loginTitle')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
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

          {/* Sign-in instructions */}
          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 p-4 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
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
            <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed text-slate-600 dark:text-slate-400">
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
              {isDemoLoginEnabled && (
                <li>
                  {tr(
                    lang,
                    'Sürətli sınaq üçün aşağıdakı 4 rol düyməsindən birini seçərək 1 kliklə demo giriş edə bilərsiniz.',
                    'Для быстрого просмотра нажмите одну из 4 кнопок ролей ниже для демо-входа в 1 клик.',
                    'For a quick preview, use any of the 4 role buttons below for 1-click demo access.'
                  )}
                </li>
              )}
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
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {t('securityNoticeTitle')}
              </span>{' '}
              {t('securityNoticeBody')}
            </div>
          </div>

          {/* 1-Click Demo Login (only when VITE_ENABLE_DEMO_LOGIN === 'true') */}
          {isDemoLoginEnabled && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                  {t('demoLoginTitle')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {demoButtons.map((btn) => (
                  <button
                    key={btn.role}
                    type="button"
                    disabled={submitting}
                    onClick={() => void quickLogin(btn.role)}
                    className="text-left px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#2563EB] dark:hover:border-blue-500 disabled:opacity-60 bg-white dark:bg-slate-950 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-all"
                  >
                    <div className="text-xs font-bold text-[#0F172A] dark:text-white">
                      {btn.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {btn.hint}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};
