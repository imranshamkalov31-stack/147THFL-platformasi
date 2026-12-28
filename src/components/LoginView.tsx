import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookOpenCheck,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { AppLanguage } from '../i18n/translations';
import { UserRole } from '../types/school';
import { SchoolEmblem } from './MotionPrimitives';
import { sanitizePlainText } from '../utils/sanitize';
import { tr } from '../i18n/localize';
import { LIBRARY_IMAGE } from '../data/publicSeed';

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

  const portalRoles = [
    {
      icon: ShieldCheck,
      title: t('cabinetAdmin'),
      desc: tr(
        lang,
        'Akademik göstəricilər, kadr və sinif idarəetməsi, imtahan nəzarəti.',
        'Академические показатели, управление кадрами и классами.',
        'Academic oversight, staff and class administration.'
      ),
    },
    {
      icon: BookOpenCheck,
      title: t('cabinetTeacher'),
      desc: tr(
        lang,
        'Elektron jurnal, davamiyyət, ev tapşırıqları və qiymətləndirmə.',
        'Электронный журнал, посещаемость, задания и оценивание.',
        'Digital gradebook, attendance, assignments, and grading.'
      ),
    },
    {
      icon: GraduationCap,
      title: t('cabinetStudent'),
      desc: tr(
        lang,
        'Dərs cədvəli, qiymətlər, tapşırıqlar və onlayn sınaqlar.',
        'Расписание уроков, оценки, задания и онлайн-тесты.',
        'Timetable, grades, assignments, and online assessments.'
      ),
    },
    {
      icon: Users,
      title: t('cabinetParent'),
      desc: tr(
        lang,
        'Gündəlik davamiyyət, qiymət nəticələri və məktəblə əlaqə.',
        'Ежедневная посещаемость, результаты и связь со школой.',
        'Daily attendance, academic results, and direct communication.'
      ),
    },
  ];

  const langs: AppLanguage[] = ['az', 'ru', 'en'];

  return (
    <div className="min-h-screen w-full bg-[#F5F6F8] dark:bg-[#0B111E] flex flex-col">
      {/* Official Slim Top Bar */}
      <div className="w-full bg-[#0B1F3A] text-slate-200 border-b-2 border-[#B48A2D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#E3C26E]" />
            <span>{t('backHome')}</span>
          </button>

          <div
            role="group"
            aria-label="Language"
            className="inline-flex items-center divide-x divide-white/20"
          >
            {langs.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide transition-colors ${
                  lang === code
                    ? 'text-[#E3C26E]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Centered Split Institutional Layout */}
      <div className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-sm">
          {/* LEFT: Official Sign-In Form */}
          <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div className="flex items-center gap-3.5 pb-5 border-b border-slate-200 dark:border-slate-800">
                <SchoolEmblem size="md" />
                <div className="min-w-0">
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F3A] dark:text-white tracking-tight">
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
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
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
                      className="login-clean-input w-full pl-9 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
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
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="login-clean-input w-full pl-9 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label="Toggle password visibility"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-900 z-10"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-md bg-[#0B1F3A] hover:bg-[#142F54] dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 text-white font-semibold text-sm transition-colors"
                >
                  {t('signInBtn')}
                </button>
              </form>

              {isDemoLoginEnabled && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#0B1F3A] dark:text-blue-400" />
                    <span>{t('demoLoginTitle')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {demoButtons.map((btn) => (
                      <button
                        key={btn.role}
                        type="button"
                        disabled={submitting}
                        onClick={() => void quickLogin(btn.role)}
                        className="text-left px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 disabled:opacity-60 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-white transition-colors"
                      >
                        <div className="text-xs font-semibold">{btn.label}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {btn.hint}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Sign-in instructions */}
              <div className="rounded-md bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2 font-semibold text-[#0B1F3A] dark:text-white">
                  <BookOpen className="w-3.5 h-3.5 text-[#B48A2D] shrink-0" />
                  <span>
                    {tr(
                      lang,
                      'Sistemə giriş qaydaları',
                      'Правила входа в систему',
                      'Sign-in guidelines'
                    )}
                  </span>
                </div>
                <p className="leading-relaxed">
                  {tr(
                    lang,
                    'Məktəb rəhbərliyi tərəfindən verilmiş rəsmi @147thfl.edu.az e-poçt ünvanı və şifrə ilə daxil olun. Giriş çətinliyi yarandıqda sinif rəhbərinə və ya liseyin inzibati şöbəsinə müraciət edin.',
                    'Войдите с помощью выданного школой адреса @147thfl.edu.az и пароля. При возникновении трудностей обратитесь к классному руководителю или администрации.',
                    'Sign in using your school-issued @147thfl.edu.az email and password. If you need assistance, contact your homeroom teacher or school administration.'
                  )}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {t('securityNoticeTitle')}
                </span>{' '}
                {t('securityNoticeBody')}
              </div>
            </div>
          </div>

          {/* RIGHT: Official Institutional Overview Panel */}
          <aside className="lg:col-span-6 relative bg-[#0B1F3A] text-white flex flex-col justify-between overflow-hidden">
            <img
              src={LIBRARY_IMAGE}
              alt="147 THFL"
              className="absolute inset-0 w-full h-full object-cover opacity-20 select-none pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0B1F3A]/90 via-[#0B1F3A]/92 to-[#071528]/98 pointer-events-none" />

            <div className="relative z-10 p-8 sm:p-10 space-y-6">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-widest text-[#E3C26E]">
                  {t('ministryName')}
                </div>
                <h2 className="font-display text-2xl font-bold text-white leading-snug">
                  {tr(
                    lang,
                    '147 nömrəli Texniki-Humanitar Fənlər Liseyi',
                    'Технико-гуманитарный лицей № 147',
                    'Technical-Humanitarian Lyceum No. 147'
                  )}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {tr(
                    lang,
                    'Liseyin daxili tədris və idarəetmə sistemi yalnız qeydiyyatdan keçmiş istifadəçilər üçün nəzərdə tutulub.',
                    'Внутренняя образовательная и управленческая система лицея предназначена только для зарегистрированных пользователей.',
                    'The internal academic and administrative portal is restricted to registered lyceum users.'
                  )}
                </p>
              </div>

              <div className="divide-y divide-white/10 border-y border-white/10">
                {portalRoles.map((role) => {
                  const Icon = role.icon;
                  return (
                    <div key={role.title} className="py-3.5 flex items-start gap-3">
                      <div className="w-8 h-8 rounded bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4 text-[#E3C26E]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white">{role.title}</div>
                        <div className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                          {role.desc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="relative z-10 px-8 sm:px-10 py-4 bg-[#071528]/80 border-t border-white/10 flex items-center justify-between gap-3 text-[11px] text-slate-400">
              <span>© 147 THFL</span>
              <span>{t('addressText')}</span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
