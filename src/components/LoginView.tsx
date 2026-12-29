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
import { cn } from '../lib/utils';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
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
    <div className="flex min-h-screen w-full flex-col bg-background">
      <header className="w-full bg-card">
        <div className="flag-rule" aria-hidden="true" />
        <div className="border-b border-border">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <Button type="button" variant="outline" size="sm" onClick={onBackHome}>
              <ArrowLeft />
              <span>{t('backHome')}</span>
            </Button>

            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center divide-x divide-border text-xs font-semibold"
            >
              {langs.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={cn(
                    'px-2.5 uppercase tracking-wide transition-colors',
                    lang === code ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid w-full max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Sign-in form */}
          <section className="flex flex-col gap-6 rounded-lg border border-border bg-card p-7 sm:p-9 lg:col-span-5">
            <div className="flex items-center gap-3.5 border-b border-border pb-6">
              <SchoolEmblem size="md" />
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold text-foreground">
                  {t('loginTitle')}
                </h1>
                <p className="mt-0.5 text-[0.9375rem] text-muted-foreground">{t('loginSubtitle')}</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login-email">{t('emailLabel')}</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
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
                    className="h-11 pl-9"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="login-password">{t('passwordLabel')}</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 pl-9 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive"
                >
                  {error}
                </div>
              )}

              <Button type="submit" size="lg" disabled={submitting} className="w-full">
                {t('signInBtn')}
              </Button>
            </form>

            {isDemoLoginEnabled && (
              <div className="space-y-2 border-t border-border pt-5">
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <UserCheck className="h-4 w-4 text-primary" />
                  <span>{t('demoLoginTitle')}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {demoButtons.map((btn) => (
                    <button
                      key={btn.role}
                      type="button"
                      disabled={submitting}
                      onClick={() => void quickLogin(btn.role)}
                      className="rounded-md border border-border bg-card px-3 py-2 text-left text-foreground transition-colors hover:bg-accent disabled:opacity-60"
                    >
                      <div className="text-sm font-semibold">{btn.label}</div>
                      <div className="truncate text-xs text-muted-foreground">{btn.hint}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5 rounded-md border border-border bg-muted/60 p-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <BookOpen className="h-4 w-4 shrink-0 text-primary" />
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

            <div className="mt-auto flex items-start gap-2.5 border-t border-border pt-5 text-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <span className="font-semibold text-foreground">{t('securityNoticeTitle')}</span>{' '}
                {t('securityNoticeBody')}
              </div>
            </div>
          </section>

          {/* Institutional overview */}
          <aside className="flex flex-col overflow-hidden rounded-lg border border-border bg-card lg:col-span-7">
            <div className="relative h-44 shrink-0 overflow-hidden bg-hero sm:h-52">
              <img
                src={LIBRARY_IMAGE}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full select-none object-cover opacity-40"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-hero via-hero/60 to-hero/20" />
              <div className="absolute inset-x-0 bottom-0 space-y-1.5 p-6 sm:p-8">
                <div className="text-xs font-semibold uppercase tracking-widest text-hero-foreground/70">
                  {t('ministryName')}
                </div>
                <h2 className="font-display text-xl font-semibold leading-snug text-hero-foreground sm:text-2xl">
                  {tr(
                    lang,
                    '147 nömrəli Texniki-Humanitar Fənlər Liseyi',
                    'Технико-гуманитарный лицей № 147',
                    'Technical-Humanitarian Lyceum No. 147'
                  )}
                </h2>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-6 p-6 sm:p-8">
              <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
                {tr(
                  lang,
                  'Liseyin daxili tədris və idarəetmə sistemi yalnız qeydiyyatdan keçmiş istifadəçilər üçün nəzərdə tutulub.',
                  'Внутренняя образовательная и управленческая система лицея предназначена только для зарегистрированных пользователей.',
                  'The internal academic and administrative portal is restricted to registered lyceum users.'
                )}
              </p>

              <div className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2">
                {portalRoles.map((role) => {
                  const Icon = role.icon;
                  return (
                    <div key={role.title} className="flex items-start gap-3 bg-card p-4">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[0.9375rem] font-semibold text-foreground">
                          {role.title}
                        </div>
                        <div className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                          {role.desc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4 text-[0.8125rem] text-muted-foreground">
                <span>© 147 THFL</span>
                <span>{t('addressText')}</span>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};
