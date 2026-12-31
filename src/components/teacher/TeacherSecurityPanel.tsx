import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, GraduationCap, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SchoolClass } from '../../types/school';
import { tr } from '../../i18n/localize';

interface TeacherSecurityPanelProps {
  teachingClasses: SchoolClass[];
}

export const TeacherSecurityPanel: React.FC<TeacherSecurityPanelProps> = ({ teachingClasses }) => {
  const { state, currentUser, changeOwnPassword, resetUserPassword, lang } = useSchool();

  const [ownCurPwd, setOwnCurPwd] = useState('');
  const [ownNewPwd, setOwnNewPwd] = useState('');
  const [ownConfirmPwd, setOwnConfirmPwd] = useState('');
  const [ownShowPwd, setOwnShowPwd] = useState(false);
  const [ownPwdSaving, setOwnPwdSaving] = useState(false);
  const [ownPwdError, setOwnPwdError] = useState('');
  const [ownPwdSuccess, setOwnPwdSuccess] = useState('');

  const [studentTargetClassId, setStudentTargetClassId] = useState<string>(
    () => teachingClasses[0]?.id || state.classes[0]?.id || ''
  );
  const [studentTargetId, setStudentTargetId] = useState<string>('');
  const [studentNewPwd, setStudentNewPwd] = useState('');
  const [studentConfirmPwd, setStudentConfirmPwd] = useState('');
  const [studentShowPwd, setStudentShowPwd] = useState(false);
  const [studentPwdSaving, setStudentPwdSaving] = useState(false);
  const [studentPwdError, setStudentPwdError] = useState('');
  const [studentPwdSuccess, setStudentPwdSuccess] = useState('');

  const targetClassStudents = useMemo(
    () =>
      state.users.filter(
        (u) => u.role === 'student' && !u.archived && u.classId === studentTargetClassId
      ),
    [state.users, studentTargetClassId]
  );

  const selectedTargetStudent = useMemo(
    () => targetClassStudents.find((s) => s.id === studentTargetId) || targetClassStudents[0] || null,
    [targetClassStudents, studentTargetId]
  );

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPwdError('');
    setOwnPwdSuccess('');
    if (!ownCurPwd) {
      setOwnPwdError(tr(lang, 'Cari şifrənizi daxil edin.', 'Введите текущий пароль.', 'Please enter your current password.'));
      return;
    }
    if (ownNewPwd.trim().length < 8) {
      setOwnPwdError(tr(lang, 'Yeni şifrə ən azı 8 simvoldan ibarət olmalıdır.', 'Новый пароль должен содержать минимум 8 символов.', 'New password must be at least 8 characters.'));
      return;
    }
    if (ownNewPwd.trim() !== ownConfirmPwd.trim()) {
      setOwnPwdError(tr(lang, 'Yeni şifrələr bir-biri ilə uyğun gəlmir.', 'Новые пароли не совпадают.', 'New passwords do not match.'));
      return;
    }
    setOwnPwdSaving(true);
    const res = await changeOwnPassword(ownCurPwd, ownNewPwd.trim());
    setOwnPwdSaving(false);
    if (!res.ok) {
      setOwnPwdError(res.error || tr(lang, 'Şifrə dəyişdirilmədi.', 'Не удалось изменить пароль.', 'Password could not be changed.'));
      return;
    }
    setOwnCurPwd('');
    setOwnNewPwd('');
    setOwnConfirmPwd('');
    setOwnPwdSuccess(tr(lang, 'Şifrəniz yeniləndi.', 'Ваш пароль обновлён.', 'Your password has been updated.'));
  };

  const handleChangeStudentPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentPwdError('');
    setStudentPwdSuccess('');
    const target = selectedTargetStudent;
    if (!target) {
      setStudentPwdError(tr(lang, 'Şagird seçilməyib.', 'Ученик не выбран.', 'No student selected.'));
      return;
    }
    if (studentNewPwd.trim().length < 8) {
      setStudentPwdError(tr(lang, 'Şagirdin yeni şifrəsi ən azı 8 simvoldan ibarət olmalıdır.', 'Новый пароль ученика должен содержать минимум 8 символов.', "Student's new password must be at least 8 characters."));
      return;
    }
    if (studentNewPwd.trim() !== studentConfirmPwd.trim()) {
      setStudentPwdError(tr(lang, 'Yeni şifrələr bir-biri ilə uyğun gəlmir.', 'Новые пароли не совпадают.', 'New passwords do not match.'));
      return;
    }
    setStudentPwdSaving(true);
    const res = await resetUserPassword(target.id, studentNewPwd.trim());
    setStudentPwdSaving(false);
    if (!res.ok) {
      setStudentPwdError(res.error || tr(lang, 'Şagird şifrəsi yenilənmədi.', 'Не удалось обновить пароль ученика.', 'Student password could not be updated.'));
      return;
    }
    setStudentNewPwd('');
    setStudentConfirmPwd('');
    setStudentPwdSuccess(
      tr(lang, `${target.fullName} üçün şifrə yeniləndi.`, `Пароль ученика ${target.fullName} обновлён.`, `Password updated for ${target.fullName}.`)
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1F2430] dark:text-white flex items-center gap-2">
          <KeyRound className="w-6 h-6 text-[#2563EB]" />
          <span>{tr(lang, 'Şifrə və hesab təhlükəsizliyi', 'Пароль и безопасность аккаунта', 'Password & account security')}</span>
        </h1>
        <p className="text-sm text-[#7A8296] dark:text-slate-300">
          {tr(lang, 'Öz şifrənizi və ya şagirdlərin giriş şifrələrini yeniləyin.', 'Управляйте своим паролем и паролями учеников.', 'Manage your password and student login passwords.')}
        </p>
      </div>

      <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-5 items-start">
        <form
          onSubmit={handleChangeOwnPassword}
          className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-[#1F2430] dark:text-white">
                {tr(lang, 'Müəllimin öz şifrəsini dəyişməsi', 'Смена личного пароля учителя', 'Change teacher password')}
              </h2>
              <p className="text-xs text-[#7A8296] dark:text-slate-400 truncate">
                {currentUser?.fullName} · {currentUser?.email}
              </p>
            </div>
          </div>

          {ownPwdError && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
              {ownPwdError}
            </div>
          )}
          {ownPwdSuccess && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{ownPwdSuccess}</span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Cari şifrə', 'Текущий пароль', 'Current password')}
              </label>
              <div className="relative">
                <input
                  type={ownShowPwd ? 'text' : 'password'}
                  required
                  value={ownCurPwd}
                  onChange={(e) => setOwnCurPwd(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setOwnShowPwd((p) => !p)}
                  aria-label={tr(lang, 'Şifrəni göstər', 'Показать пароль', 'Show password')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#7A8296]"
                >
                  {ownShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Yeni şifrə (ən azı 8 simvol)', 'Новый пароль (минимум 8 символов)', 'New password (at least 8 characters)')}
              </label>
              <input
                type={ownShowPwd ? 'text' : 'password'}
                required
                minLength={8}
                value={ownNewPwd}
                onChange={(e) => setOwnNewPwd(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Yeni şifrənin təkrarı', 'Подтвердите новый пароль', 'Confirm new password')}
              </label>
              <input
                type={ownShowPwd ? 'text' : 'password'}
                required
                minLength={8}
                value={ownConfirmPwd}
                onChange={(e) => setOwnConfirmPwd(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={ownPwdSaving}
            className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] hover:bg-[#4656E8] dark:hover:bg-[#5B6CF9] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
          >
            <KeyRound className="w-4 h-4" />
            <span>
              {ownPwdSaving
                ? tr(lang, 'Yenilənir...', 'Обновление...', 'Updating...')
                : tr(lang, 'Şəxsi şifrəmi yenilə', 'Обновить личный пароль', 'Update my password')}
            </span>
          </button>
        </form>

        <form
          onSubmit={handleChangeStudentPassword}
          className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-base text-[#1F2430] dark:text-white">
                {tr(lang, 'Şagird şifrəsini yenilə', 'Сброс пароля ученика', 'Reset student password')}
              </h2>
              <p className="text-xs text-[#7A8296] dark:text-slate-300">
                {tr(lang, 'Şifrəsini unudan şagird üçün yeni şifrə təyin edin.', 'Установите новый пароль, если ученик его забыл.', 'Set a new password if a student forgets theirs.')}
              </p>
            </div>
          </div>

          {studentPwdError && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
              {studentPwdError}
            </div>
          )}
          {studentPwdSuccess && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{studentPwdSuccess}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Sinif', 'Класс', 'Class')}</label>
              <select
                value={studentTargetClassId}
                onChange={(e) => {
                  setStudentTargetClassId(e.target.value);
                  setStudentTargetId('');
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
              >
                {teachingClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}{' '}
                    {cls.id === currentUser?.homeroomClassId
                      ? tr(lang, '(Rəhbər olduğum)', '(Мой класс)', '(My homeroom)')
                      : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Şagird', 'Ученик', 'Student')}</label>
              <select
                value={selectedTargetStudent?.id || ''}
                onChange={(e) => setStudentTargetId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
              >
                {targetClassStudents.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedTargetStudent && (
            <div className="px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm text-[#1F2430] dark:text-white">
                  {selectedTargetStudent.fullName}
                </div>
                <div className="text-xs text-[#7A8296]">{selectedTargetStudent.email}</div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-[#2563EB] dark:text-blue-400 text-xs font-semibold">
                {tr(lang, 'Seçilmiş şagird', 'Выбранный ученик', 'Selected student')}
              </span>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Yeni şagird şifrəsi (ən azı 8 simvol)', 'Новый пароль ученика (мин. 8 символов)', 'New student password (min. 8 characters)')}
              </label>
              <div className="relative">
                <input
                  type={studentShowPwd ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={studentNewPwd}
                  onChange={(e) => setStudentNewPwd(e.target.value)}
                  placeholder={tr(lang, 'Məs: Mekteb147!', 'Напр.: Mekteb147!', 'e.g. Mekteb147!')}
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setStudentShowPwd((p) => !p)}
                  aria-label={tr(lang, 'Şifrəni göstər', 'Показать пароль', 'Show password')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#7A8296]"
                >
                  {studentShowPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Yeni şifrənin təkrarı', 'Подтвердите новый пароль', 'Confirm new password')}
              </label>
              <input
                type={studentShowPwd ? 'text' : 'password'}
                required
                minLength={8}
                value={studentConfirmPwd}
                onChange={(e) => setStudentConfirmPwd(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-[#E8ECF5]/80 dark:border-[#28324A] p-3 text-xs text-[#7A8296] dark:text-slate-400 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <span>
              {tr(
                lang,
                'Şagirdlərin öz şifrələrini müstəqil dəyişmə hüququ məhdudlaşdırılıb. Müəllim və ya valideyn tərəfindən təyin edilmiş yeni şifrə dərhal qüvvəyə minir.',
                'Самостоятельная смена пароля учениками ограничена. Новый пароль, назначенный учителем или родителем, вступает в силу немедленно.',
                'Students cannot change their own passwords independently. A password set by a teacher or parent takes effect immediately.'
              )}
            </span>
          </div>

          <button
            type="submit"
            disabled={studentPwdSaving}
            className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] hover:bg-[#4656E8] dark:hover:bg-[#5B6CF9] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
          >
            <KeyRound className="w-4 h-4" />
            <span>
              {studentPwdSaving
                ? tr(lang, 'Yenilənir...', 'Обновление...', 'Updating...')
                : tr(lang, 'Şagird şifrəsini təyin et', 'Установить пароль ученика', 'Set student password')}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
