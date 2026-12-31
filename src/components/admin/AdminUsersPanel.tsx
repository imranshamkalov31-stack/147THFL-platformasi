import React, { useMemo, useState } from 'react';
import {
  Building2,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SchoolUser, SectionType, UserRole } from '../../types/school';
import { downloadCSV } from '../../utils/grading';
import { isValidEmail, sanitizePlainText } from '../../utils/sanitize';
import { localizeSubject, tr } from '../../i18n/localize';

export const AdminUsersPanel: React.FC = () => {
  const {
    state,
    currentUser,
    createUser,
    updateUser,
    bulkImportStudents,
    resetUserPassword,
    changeOwnPassword,
    createClassWithDetails,
    deleteUser,
    showToast,
    lang,
    t,
  } = useSchool();

  // Create User State
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('student');
  const [newClassId, setNewClassId] = useState(state.classes[0]?.id || '');
  const [selectedParentId, setSelectedParentId] = useState('');
  const [selectedChildIds, setSelectedChildIds] = useState<string[]>([]);
  const [newSubject, setNewSubject] = useState('Riyaziyyat');
  const [isHomeroom, setIsHomeroom] = useState(false);
  const [newTeacherHomeroomClassId, setNewTeacherHomeroomClassId] = useState('');
  const [userError, setUserError] = useState('');

  // Edit User / Relations Modal State
  const [editingUser, setEditingUser] = useState<SchoolUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('student');
  const [editPhone, setEditPhone] = useState('');
  const [editClassId, setEditClassId] = useState('');
  const [editParentId, setEditParentId] = useState('');
  const [editChildIds, setEditChildIds] = useState<string[]>([]);
  const [editSubject, setEditSubject] = useState('Riyaziyyat');
  const [editIsHomeroom, setEditIsHomeroom] = useState(false);
  const [editHomeroomClassId, setEditHomeroomClassId] = useState('');
  const [editTeachingClassIds, setEditTeachingClassIds] = useState<string[]>([]);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  // In-app delete confirmation modal
  const [pendingDeleteUser, setPendingDeleteUser] = useState<{ id: string; name: string } | null>(null);

  // User list search & filter
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | UserRole>('ALL');

  // Bulk CSV Paste/Upload
  const [csvText, setCsvText] = useState('');
  const [resetPwdMap, setResetPwdMap] = useState<Record<string, string>>({});

  // Advanced Class Creation / Director Panel State
  const [advClsName, setAdvClsName] = useState('');
  const [advClsGrade, setAdvClsGrade] = useState(10);
  const [advClsSection, setAdvClsSection] = useState<SectionType>('Az');
  const [advClsRoom, setAdvClsRoom] = useState('210');
  const [advHomeroomTeacherId, setAdvHomeroomTeacherId] = useState('');
  const [advSubjectTeacherIds, setAdvSubjectTeacherIds] = useState<string[]>([]);
  const [advStudentCsv, setAdvStudentCsv] = useState('');
  const [advSelectedStudentIds, setAdvSelectedStudentIds] = useState<string[]>([]);
  const [advLoading, setAdvLoading] = useState(false);

  // Director Own Password Change State
  const [ownCurPwd, setOwnCurPwd] = useState('');
  const [ownNewPwd, setOwnNewPwd] = useState('');
  const [ownConfirmPwd, setOwnConfirmPwd] = useState('');
  const [ownPwdShow, setOwnPwdShow] = useState(false);
  const [ownPwdError, setOwnPwdError] = useState('');
  const [ownPwdSaving, setOwnPwdSaving] = useState(false);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return state.users.filter((u) => {
      if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
      if (q && !u.fullName.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [state.users, userRoleFilter, userSearch]);

  const confirmDeleteUser = async () => {
    if (!pendingDeleteUser) return;
    await deleteUser(pendingDeleteUser.id);
    setPendingDeleteUser(null);
  };

  const startEditUser = (u: SchoolUser) => {
    setEditingUser(u);
    setEditName(u.fullName);
    setEditEmail(u.email);
    setEditRole(u.role);
    setEditPhone(u.phone || '');
    setEditClassId(u.classId || '');
    const linkedParent =
      u.role === 'student'
        ? state.users.find(
            (p) => p.role === 'parent' && (p.id === u.parentId || p.childIds?.includes(u.id))
          )
        : undefined;
    setEditParentId(linkedParent?.id || u.parentId || '');
    const linkedKids =
      u.role === 'parent'
        ? state.users
            .filter(
              (st) => st.role === 'student' && (st.parentId === u.id || u.childIds?.includes(st.id))
            )
            .map((st) => st.id)
        : [];
    setEditChildIds(linkedKids);
    setEditSubject(u.subject || 'Riyaziyyat');
    setEditIsHomeroom(Boolean(u.homeroomClassId || u.isHomeroomTeacher));
    setEditHomeroomClassId(u.homeroomClassId || '');
    setEditTeachingClassIds(Array.isArray(u.teachingClassIds) ? u.teachingClassIds : []);
    setEditError('');
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError('');
    const cleanName = sanitizePlainText(editName, { maxLength: 120 });
    const cleanEmail = sanitizePlainText(editEmail, { maxLength: 160 }).toLowerCase();
    if (!cleanName || !isValidEmail(cleanEmail)) {
      setEditError(
        tr(lang, 'Düzgün ad, soyad və e-poçt ünvanı daxil edin.', 'Введите корректные ФИО и e-mail.', 'Please enter a valid full name and email.')
      );
      return;
    }
    setEditSaving(true);
    const res = await updateUser(editingUser.id, {
      fullName: cleanName,
      email: cleanEmail,
      role: editRole,
      phone: sanitizePlainText(editPhone, { maxLength: 32 }),
      classId: editRole === 'student' ? editClassId || null : undefined,
      parentId: editRole === 'student' ? editParentId || null : undefined,
      childIds: editRole === 'parent' ? editChildIds : undefined,
      subject:
        editRole === 'teacher'
          ? sanitizePlainText(editSubject, { maxLength: 80 }) || 'Ümumi'
          : undefined,
      isHomeroomTeacher: editRole === 'teacher' ? editIsHomeroom && Boolean(editHomeroomClassId) : undefined,
      homeroomClassId:
        editRole === 'teacher'
          ? editIsHomeroom && editHomeroomClassId
            ? editHomeroomClassId
            : null
          : undefined,
      teachingClassIds: editRole === 'teacher' ? editTeachingClassIds : undefined,
    });
    setEditSaving(false);
    if (!res.ok) {
      setEditError(res.error || tr(lang, 'İstifadəçi yenilənmədi.', 'Не удалось обновить пользователя.', 'Failed to update user.'));
      return;
    }
    setEditingUser(null);
  };

  const handleCreateAdvancedClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advClsName.trim()) {
      showToast(tr(lang, 'Sinif adını daxil edin.', 'Введите название класса.', 'Please enter a class name.'), 'warning');
      return;
    }
    setAdvLoading(true);
    try {
      const studentRows = advStudentCsv
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const parts = line.split(/[,;\t]/).map((p) => p.trim());
          const fullName = parts[0] || '';
          const email =
            parts[1] ||
            `${fullName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'student'}@147thfl.edu.az`;
          const password = parts[2] || 'student123!';
          return { fullName, email, password };
        })
        .filter((s) => s.fullName);

      const result = await createClassWithDetails({
        name: advClsName.trim(),
        gradeLevel: advClsGrade,
        section: advClsSection,
        room: advClsRoom.trim() || '210',
        homeroomTeacherId: advHomeroomTeacherId || undefined,
        subjectTeacherIds: advSubjectTeacherIds.length > 0 ? advSubjectTeacherIds : undefined,
        students: studentRows.length > 0 ? studentRows : undefined,
        selectedStudentIds: advSelectedStudentIds.length > 0 ? advSelectedStudentIds : undefined,
      });

      if (result.ok) {
        setAdvClsName('');
        setAdvHomeroomTeacherId('');
        setAdvSubjectTeacherIds([]);
        setAdvStudentCsv('');
        setAdvSelectedStudentIds([]);
      } else {
        showToast(result.error || tr(lang, 'Sinif yaradılmadı.', 'Не удалось создать класс.', 'Failed to create class.'), 'error');
      }
    } catch {
      showToast(tr(lang, 'Sinif yaradılarkən xəta baş verdi.', 'Ошибка при создании класса.', 'An error occurred while creating the class.'), 'error');
    } finally {
      setAdvLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    const cleanName = sanitizePlainText(newName, { maxLength: 120 });
    const cleanEmail = sanitizePlainText(newEmail, { maxLength: 160 }).toLowerCase();
    if (!cleanName || !isValidEmail(cleanEmail)) {
      setUserError(
        tr(lang, 'Düzgün ad, soyad və e-poçt ünvanı daxil edin.', 'Введите корректные ФИО и адрес электронной почты.', 'Please enter a valid full name and email address.')
      );
      return;
    }
    if (newPassword.trim().length < 8) {
      setUserError(
        tr(lang, 'Şifrə ən azı 8 simvoldan ibarət olmalıdır.', 'Пароль должен содержать не менее 8 символов.', 'Password must be at least 8 characters long.')
      );
      return;
    }
    const effectiveClassId = newClassId || state.classes[0]?.id || '';
    const effectiveHomeroomId =
      newRole === 'teacher' && isHomeroom && newTeacherHomeroomClassId
        ? newTeacherHomeroomClassId
        : undefined;
    const res = await createUser({
      fullName: cleanName,
      email: cleanEmail,
      password: newPassword.trim(),
      role: newRole,
      classId: newRole === 'student' ? effectiveClassId : undefined,
      parentId: newRole === 'student' && selectedParentId ? selectedParentId : undefined,
      subject: newRole === 'teacher' ? sanitizePlainText(newSubject, { maxLength: 80 }) : undefined,
      isHomeroomTeacher: newRole === 'teacher' ? Boolean(effectiveHomeroomId) : undefined,
      homeroomClassId: effectiveHomeroomId,
      teachingClassIds: effectiveHomeroomId ? [effectiveHomeroomId] : undefined,
      childIds: newRole === 'parent' ? selectedChildIds : undefined,
    });
    if (!res.ok && res.error) {
      setUserError(res.error);
      return;
    }
    setNewName('');
    setNewEmail('');
    setNewPassword('');
    setSelectedParentId('');
    setSelectedChildIds([]);
    setIsHomeroom(false);
    setNewTeacherHomeroomClassId('');
  };

  const handleDownloadSampleCSV = () => {
    downloadCSV('147THFL_Sagird_Sablonu.csv', [
      ['Ad Soyad', 'E-poct', 'Sinif', 'Sifre'],
      ['Quliyev Rauf', 'rauf.q@147thfl.edu.az', '10A Az', '<Muveqqeti_Guclu_Sifre>'],
      ['Babayev Orxan', 'orxan.b@147thfl.edu.az', '10B Az', '<Muveqqeti_Guclu_Sifre>'],
    ]);
    showToast(tr(lang, 'Nümunə CSV şablonu yükləndi', 'Образец CSV-шаблона скачан', 'Sample CSV template downloaded'), 'info');
  };

  const processCsvString = (raw: string) => {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const rows = lines
      .filter((line, idx) => !(idx === 0 && line.toLowerCase().includes('ad soyad')))
      .map((line) => {
        const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
        return {
          fullName: sanitizePlainText(parts[0] || '', { maxLength: 120 }),
          email: sanitizePlainText(parts[1] || '', { maxLength: 160 }).toLowerCase(),
          className: sanitizePlainText(parts[2] || '10A Az', { maxLength: 40 }),
          password: parts[3]?.trim() || undefined,
        };
      });
    bulkImportStudents(rows);
    setCsvText('');
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processCsvString(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPwdError('');
    if (!ownCurPwd) {
      setOwnPwdError(tr(lang, 'Cari şifrənizi daxil edin.', 'Введите текущий пароль.', 'Please enter your current password.'));
      return;
    }
    if (ownNewPwd.trim().length < 8) {
      setOwnPwdError(tr(lang, 'Yeni şifrə ən azı 8 simvoldan ibarət olmalıdır.', 'Новый пароль должен содержать не менее 8 символов.', 'New password must be at least 8 characters long.'));
      return;
    }
    if (ownNewPwd.trim() !== ownConfirmPwd.trim()) {
      setOwnPwdError(tr(lang, 'Yeni şifrə və təkrarı uyğun gəlmir.', 'Новый пароль и подтверждение не совпадают.', 'New password and confirmation do not match.'));
      return;
    }
    setOwnPwdSaving(true);
    const res = await changeOwnPassword(ownCurPwd, ownNewPwd.trim());
    setOwnPwdSaving(false);
    if (!res.ok) {
      setOwnPwdError(res.error || tr(lang, 'Şifrə dəyişdirilmədi.', 'Не удалось изменить пароль.', 'Failed to update password.'));
      return;
    }
    setOwnCurPwd('');
    setOwnNewPwd('');
    setOwnConfirmPwd('');
  };

  const teachersBySubject = useMemo(
    () =>
      Object.entries(
        state.users
          .filter((u) => u.role === 'teacher' && !u.archived)
          .reduce((acc, teacher) => {
            const subj = teacher.subject?.trim() || 'Ümumi';
            if (!acc[subj]) acc[subj] = [];
            acc[subj].push(teacher);
            return acc;
          }, {} as Record<string, typeof state.users>)
      ),
    [state.users]
  );

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleChangeOwnPassword}
        className="rounded-lg border border-blue-200/80 dark:border-blue-900/60 bg-white dark:bg-[#1E273B] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base">
                {tr(lang, 'Direktor hesabı təhlükəsizliyi', 'Безопасность аккаунта директора', 'Director account security')} · {currentUser?.fullName || 'Kəmalə Şahmirova'}
              </h2>
              <p className="text-xs text-[#7A8296] dark:text-slate-400">
                {currentUser?.email || 'direktor@147thfl.edu.az'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOwnPwdShow((p) => !p)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A8296] dark:text-slate-300 hover:text-[#2563EB]"
          >
            {ownPwdShow ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>
              {ownPwdShow
                ? tr(lang, 'Şifrələri gizlət', 'Скрыть пароли', 'Hide passwords')
                : tr(lang, 'Şifrələri göstər', 'Показать пароли', 'Show passwords')}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold">
                {tr(lang, 'Cari şifrə', 'Текущий пароль', 'Current password')}
              </label>
              <button
                type="button"
                onClick={() => setOwnCurPwd('director147thfl!')}
                className="text-xs text-[#2563EB] dark:text-blue-400 hover:underline"
              >
                {tr(lang, 'Standart şifrəni yaz', 'Подставить стандартный', 'Fill default')}
              </button>
            </div>
            <input
              type={ownPwdShow ? 'text' : 'password'}
              required
              value={ownCurPwd}
              onChange={(e) => setOwnCurPwd(e.target.value)}
              placeholder="director147thfl!"
              className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              {tr(lang, 'Yeni şifrə (min. 8 simvol)', 'Новый пароль (мин. 8 симв.)', 'New password (min. 8 chars)')}
            </label>
            <input
              type={ownPwdShow ? 'text' : 'password'}
              required
              minLength={8}
              value={ownNewPwd}
              onChange={(e) => setOwnNewPwd(e.target.value)}
              placeholder={tr(lang, 'Yeni şifrə', 'Новый пароль', 'New password')}
              className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              {tr(lang, 'Yeni şifrənin təkrarı', 'Повтор нового пароля', 'Confirm new password')}
            </label>
            <input
              type={ownPwdShow ? 'text' : 'password'}
              required
              minLength={8}
              value={ownConfirmPwd}
              onChange={(e) => setOwnConfirmPwd(e.target.value)}
              placeholder={tr(lang, 'Təkrar daxil edin', 'Введите повторно', 'Re-enter password')}
              className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
        </div>

        {ownPwdError && (
          <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">{ownPwdError}</div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={ownPwdSaving}
            className="px-5 py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] disabled:opacity-60 text-white text-xs font-semibold"
          >
            {ownPwdSaving
              ? tr(lang, 'Yenilənir...', 'Обновление...', 'Updating...')
              : tr(lang, 'Direktor şifrəsini yenilə', 'Обновить пароль директора', 'Update director password')}
          </button>
        </div>
      </form>

      <div className="rounded-lg border border-blue-200 bg-white dark:border-blue-800 dark:bg-[#1E273B] p-6 space-y-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-[#2563EB] flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-lg">
              {tr(lang, 'Yeni sinif yarat', 'Создать и настроить класс', 'Create & manage class')}
            </h2>
            <p className="text-xs text-[#7A8296] dark:text-slate-300">
              {tr(lang, 'Sinif yaradın, şagirdləri əlavə edin və müəllimləri təyin edin.', 'Создайте класс, добавьте учеников и назначьте учителей.', 'Create a class, enroll students, and assign teachers.')}
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateAdvancedClass} className="space-y-4">
          <div className="grid grid-cols-1 @md:grid-cols-2 @4xl:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Sinif adı (məs: 10C Az)', 'Название класса (напр.: 10C Az)', 'Class name (e.g. 10C Az)')}
              </label>
              <input
                type="text"
                required
                value={advClsName}
                onChange={(e) => setAdvClsName(e.target.value)}
                placeholder="10C Az"
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Səviyyə (1-11)', 'Параллель (1–11)', 'Grade level (1–11)')}
              </label>
              <input
                type="number"
                min={1}
                max={11}
                required
                value={advClsGrade}
                onChange={(e) => setAdvClsGrade(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Bölmə', 'Сектор', 'Section')}
              </label>
              <select
                value={advClsSection}
                onChange={(e) => setAdvClsSection(e.target.value as SectionType)}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="Az">{tr(lang, 'Azərbaycan bölməsi', 'Азербайджанский сектор', 'Azerbaijani section')}</option>
                <option value="Rus">{tr(lang, 'Rus bölməsi', 'Русский сектор', 'Russian section')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Otaq nömrəsi', 'Номер кабинета', 'Room number')}
              </label>
              <input
                type="text"
                value={advClsRoom}
                onChange={(e) => setAdvClsRoom(e.target.value)}
                placeholder="210"
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Sinif rəhbəri (fənn qrupları üzrə müəllim)', 'Классный руководитель (по предметам)', 'Homeroom teacher (by subject)')}
              </label>
              <select
                value={advHomeroomTeacherId}
                onChange={(e) => setAdvHomeroomTeacherId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="">{tr(lang, 'Sinif rəhbəri seçilməyib', 'Классный руководитель не выбран', 'No homeroom teacher selected')}</option>
                {teachersBySubject.map(([subjectName, teachers]) => (
                  <optgroup key={subjectName} label={`📚 ${localizeSubject(subjectName, lang)}`}>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.fullName} ({teacher.email})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Fənn müəllimləri (fənnə görə)', 'Учителя-предметники (по предметам)', 'Subject teachers (by subject)')}
              </label>
              <div className="max-h-40 overflow-y-auto p-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-slate-950 space-y-2">
                {teachersBySubject.map(([subjectName, teachers]) => (
                  <div key={subjectName} className="space-y-1">
                    <div className="text-xs font-bold text-[#2563EB] dark:text-blue-400 uppercase tracking-wider px-1">
                      {localizeSubject(subjectName, lang)}
                    </div>
                    {teachers.map((teacher) => {
                      const checked = advSubjectTeacherIds.includes(teacher.id);
                      return (
                        <label
                          key={teacher.id}
                          className="flex items-center gap-2 text-xs cursor-pointer select-none pl-2 py-0.5 hover:bg-slate-50 dark:hover:bg-slate-900 rounded"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setAdvSubjectTeacherIds([...advSubjectTeacherIds, teacher.id]);
                              } else {
                                setAdvSubjectTeacherIds(advSubjectTeacherIds.filter((id) => id !== teacher.id));
                              }
                            }}
                            className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                          />
                          <span className="font-medium">{teacher.fullName}</span>
                          <span className="text-[#7A8296] dark:text-slate-400 text-xs">
                            ({teacher.email})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Mövcud şagirdlərdən seçin (seçimli şagirdlər)', 'Выберите из существующих учеников', 'Select existing students')}
              </label>
              <div className="max-h-36 overflow-y-auto p-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-slate-950 space-y-1">
                {state.users
                  .filter((u) => u.role === 'student' && !u.archived)
                  .map((st) => {
                    const checked = advSelectedStudentIds.includes(st.id);
                    const currentCls =
                      state.classes.find((c) => c.id === st.classId)?.name ||
                      tr(lang, 'Sinifsiz', 'Без класса', 'Unassigned');
                    return (
                      <label
                        key={st.id}
                        className="flex items-center justify-between text-xs cursor-pointer select-none p-1 hover:bg-slate-50 dark:hover:bg-slate-900 rounded"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setAdvSelectedStudentIds([...advSelectedStudentIds, st.id]);
                              } else {
                                setAdvSelectedStudentIds(advSelectedStudentIds.filter((id) => id !== st.id));
                              }
                            }}
                            className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                          />
                          <span className="font-medium">{st.fullName}</span>
                        </div>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#7A8296] dark:text-slate-300">
                          {currentCls}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Və ya yeni şagirdləri toplu yüklə', 'Или загрузите новых учеников списком', 'Or bulk upload new students')} (
                <span className="text-[#2563EB]">
                  {tr(lang, 'Ad Soyad, e-poçt', 'ФИО, e-mail', 'Full Name, email')}
                </span>
                )
              </label>
              <textarea
                rows={4}
                value={advStudentCsv}
                onChange={(e) => setAdvStudentCsv(e.target.value)}
                placeholder={tr(
                  lang,
                  'Məs:\nƏliyev Murad, murad@147thfl.edu.az\nMəmmədova Aylin, aylin@147thfl.edu.az',
                  'Напр.:\nАлиев Мурад, murad@147thfl.edu.az\nМамедова Айлин, aylin@147thfl.edu.az',
                  'e.g.:\nMurad Aliyev, murad@147thfl.edu.az\nAylin Mammadova, aylin@147thfl.edu.az'
                )}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={advLoading}
              className="px-6 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              <span>
                {advLoading
                  ? tr(lang, 'Sinif yaradılır...', 'Создание класса...', 'Creating class...')
                  : tr(lang, 'Sinfi yarat', 'Создать класс', 'Create class')}
              </span>
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
        <form
          onSubmit={handleCreateUser}
          className="@4xl:col-span-6 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4"
        >
          <div className="flex items-center gap-2 font-display font-bold text-lg">
            <UserPlus className="w-5 h-5 text-[#2563EB]" />
            <span>{tr(lang, 'Yeni istifadəçi hesabı yarat', 'Создать новый аккаунт', 'Create new user account')}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Ad və soyad', 'Имя и фамилия', 'Full name')}</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={tr(lang, 'Məs: Vəliyev Emil', 'Напр.: Велиев Эмиль', 'e.g. Emil Valiyev')}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'E-poçt ünvanı', 'Электронная почта', 'Email address')}</label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="emil@147thfl.edu.az"
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{tr(lang, 'Rol', 'Роль', 'Role')}</label>
              <select
                value={newRole}
                onChange={(e) => {
                  const next = e.target.value as UserRole;
                  setNewRole(next);
                  setSelectedParentId('');
                  setSelectedChildIds([]);
                  setIsHomeroom(false);
                  setNewTeacherHomeroomClassId('');
                  setUserError('');
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="student">{tr(lang, 'Şagird', 'Ученик', 'Student')}</option>
                <option value="teacher">{tr(lang, 'Müəllim', 'Учитель', 'Teacher')}</option>
                <option value="parent">{tr(lang, 'Valideyn', 'Родитель', 'Parent')}</option>
                <option value="admin">{tr(lang, 'Admin', 'Админ', 'Admin')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'İlkin şifrə (min. 8 simvol)', 'Начальный пароль (мин. 8 симв.)', 'Initial password (min. 8 chars)')}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={tr(lang, 'Minimum 8 simvol', 'Минимум 8 символов', 'Minimum 8 characters')}
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
          </div>

          {newRole === 'student' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Sinif', 'Класс', 'Class')}</label>
                <select
                  value={newClassId || state.classes[0]?.id || ''}
                  onChange={(e) => setNewClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                >
                  {state.classes.length === 0 ? (
                    <option value="">{tr(lang, 'Əvvəlcə sinif yaradın', 'Сначала создайте класс', 'Create a class first')}</option>
                  ) : (
                    state.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Valideyn hesabı (kimin övladıdır)', 'Аккаунт родителя (чей ребёнок)', 'Parent account (linked child)')}
                </label>
                <select
                  value={selectedParentId}
                  onChange={(e) => setSelectedParentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                >
                  <option value="">{tr(lang, 'Valideyn təyin edilməyib (sərbəst)', 'Родитель не назначен (без привязки)', 'No parent linked (standalone)')}</option>
                  {state.users
                    .filter((u) => u.role === 'parent' && !u.archived)
                    .map((p) => {
                      const count = state.users.filter(
                        (st) =>
                          st.role === 'student' &&
                          !st.archived &&
                          (st.parentId === p.id || p.childIds?.includes(st.id))
                      ).length;
                      return (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.email}){' '}
                          {count > 0 ? `· ${count} ${tr(lang, 'övladı var', 'детей', 'children')}` : ''}
                        </option>
                      );
                    })}
                </select>
              </div>
            </div>
          )}

          {newRole === 'parent' && (
            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Övladlarını seçin (şagirdlər)', 'Выберите детей (учеников)', 'Link children (students)')}
              </label>
              <div className="max-h-36 overflow-y-auto p-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 space-y-1">
                {state.users.filter((u) => u.role === 'student' && !u.archived).length === 0 ? (
                  <div className="text-xs text-[#7A8296] px-1 py-1">
                    {tr(lang, 'Sistemdə şagird yoxdur.', 'В системе нет учеников.', 'No students found.')}
                  </div>
                ) : (
                  state.users
                    .filter((u) => u.role === 'student' && !u.archived)
                    .map((st) => {
                      const checked = selectedChildIds.includes(st.id);
                      const stCls = state.classes.find((c) => c.id === st.classId)?.name || '';
                      const existingParent = state.users.find(
                        (p) => p.role === 'parent' && (p.id === st.parentId || p.childIds?.includes(st.id))
                      );
                      return (
                        <label
                          key={st.id}
                          className="flex items-center justify-between gap-2 text-xs cursor-pointer px-1.5 py-1 rounded hover:bg-white dark:hover:bg-slate-900"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedChildIds((prev) => [...prev, st.id]);
                                } else {
                                  setSelectedChildIds((prev) => prev.filter((id) => id !== st.id));
                                }
                              }}
                              className="rounded border-slate-300 text-[#5B6CF9]"
                            />
                            <span className="font-medium truncate">{st.fullName}</span>
                            {stCls && <span className="text-[11px] text-[#7A8296]">{stCls}</span>}
                          </span>
                          {existingParent && (
                            <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                              {tr(lang, 'Valideyni var:', 'Есть родитель:', 'Linked:')} {existingParent.fullName}
                            </span>
                          )}
                        </label>
                      );
                    })
                )}
              </div>
            </div>
          )}

          {newRole === 'teacher' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Fənn', 'Предмет', 'Subject')}</label>
                  <input
                    type="text"
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isHomeroom}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setIsHomeroom(next);
                        if (!next) setNewTeacherHomeroomClassId('');
                      }}
                      className="rounded"
                    />
                    <span>{tr(lang, 'Sinif rəhbəri səlahiyyəti ver', 'Назначить классным руководителем', 'Grant homeroom teacher rights')}</span>
                  </label>
                </div>
              </div>
              {isHomeroom && (
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Rəhbərlik edəcəyi sinif', 'Курируемый класс', 'Homeroom class')}
                  </label>
                  <select
                    value={newTeacherHomeroomClassId}
                    onChange={(e) => setNewTeacherHomeroomClassId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                  >
                    <option value="">{tr(lang, 'Sinif seçin...', 'Выберите класс...', 'Select class...')}</option>
                    {state.classes.map((c) => {
                      const existingLeader = state.users.find(
                        (tt) => tt.role === 'teacher' && tt.homeroomClassId === c.id && !tt.archived
                      );
                      return (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {existingLeader
                            ? ` · ${tr(lang, 'Hazırkı rəhbər:', 'Текущий:', 'Current:')} ${existingLeader.fullName}`
                            : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>
          )}

          {userError && <div className="text-xs text-rose-600 font-medium">{userError}</div>}

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-sm font-semibold"
          >
            {tr(lang, 'Hesabı yarat', 'Создать аккаунт', 'Create account')}
          </button>
        </form>

        <div className="@4xl:col-span-6 rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display font-bold text-lg">
              <Upload className="w-5 h-5 text-emerald-600" />
              <span>{tr(lang, 'Toplu şagird əlavə et (CSV)', 'Массовый импорт учеников (CSV)', 'Bulk import students (CSV)')}</span>
            </div>
            <button
              type="button"
              onClick={handleDownloadSampleCSV}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{tr(lang, 'Nümunə CSV yüklə', 'Скачать образец CSV', 'Download sample CSV')}</span>
            </button>
          </div>

          <p className="text-xs text-[#7A8296] dark:text-slate-300">
            {tr(lang, 'CSV faylı seçin və ya sətirləri yapışdırın (ad soyad, e-poçt, sinif, şifrə).', 'Выберите CSV-файл или вставьте строки ниже (ФИО, e-mail, класс, пароль).', 'Select a CSV file or paste rows below (full name, email, class, password).')}
          </p>

          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFileUpload}
            className="block w-full text-xs text-[#7A8296] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-200"
          />

          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'Quliyev Rauf, rauf.q@147thfl.edu.az, 10A Az, GucluSifre123\nBabayev Orxan, orxan.b@147thfl.edu.az, 10B Az, GucluSifre456'}
            className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs"
          />

          <button
            type="button"
            onClick={() => processCsvString(csvText)}
            disabled={!csvText.trim()}
            className="w-full py-2.5 rounded-lg bg-emerald-600 disabled:opacity-50 text-white text-sm font-semibold"
          >
            {tr(lang, 'CSV siyahısını idxal et', 'Импортировать список CSV', 'Import CSV list')}
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-[#28324A] flex flex-wrap items-center justify-between gap-3">
          <span className="font-display font-bold">
            {tr(lang, 'Sistemdəki istifadəçilər', 'Пользователи в системе', 'System users')} ({filteredUsers.length} / {state.users.length})
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={tr(lang, 'Ad və ya e-poçt...', 'Имя или e-mail...', 'Name or email...')}
                className="pl-8 pr-3 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs w-44"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value as 'ALL' | UserRole)}
              className="px-2.5 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-semibold"
            >
              <option value="ALL">{tr(lang, 'Bütün rollar', 'Все роли', 'All roles')}</option>
              <option value="student">{tr(lang, 'Şagirdlər', 'Ученики', 'Students')}</option>
              <option value="teacher">{tr(lang, 'Müəllimlər', 'Учителя', 'Teachers')}</option>
              <option value="parent">{tr(lang, 'Valideynlər', 'Родители', 'Parents')}</option>
              <option value="admin">{tr(lang, 'Admin', 'Админ', 'Admin')}</option>
            </select>
          </div>
        </div>
        <table className="w-full text-left text-sm min-w-[720px]">
          <thead>
            <tr className="border-b border-slate-100 dark:border-[#28324A] text-xs text-[#7A8296] dark:text-slate-300">
              <th className="py-3 px-5">{tr(lang, 'Ad soyad', 'Имя и фамилия', 'Full name')}</th>
              <th className="py-3 px-4">{tr(lang, 'E-poçt', 'E-mail', 'Email')}</th>
              <th className="py-3 px-4">{tr(lang, 'Rol / sinif', 'Роль / класс', 'Role / class')}</th>
              <th className="py-3 px-4">{tr(lang, 'Şifrə sıfırlama', 'Сброс пароля', 'Password reset')}</th>
              <th className="py-3 px-4">{tr(lang, 'Əməliyyat', 'Действия', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredUsers.map((u) => {
              const clsName = u.classId ? state.classes.find((c) => c.id === u.classId)?.name : '';
              const homeroomClsName = u.homeroomClassId
                ? state.classes.find((c) => c.id === u.homeroomClassId)?.name
                : '';
              return (
                <tr key={u.id} className={u.archived ? 'opacity-65' : ''}>
                  <td className="py-3 px-5 font-semibold">
                    {u.fullName}
                    {u.archived && (
                      <span className="ml-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                        · {tr(lang, 'Arxiv', 'Архив', 'Archived')}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#7A8296] dark:text-slate-300">{u.email}</td>
                  <td className="py-3 px-4 text-xs">
                    {u.role === 'admin' ? (
                      tr(lang, 'Admin', 'Админ', 'Admin')
                    ) : u.role === 'teacher' ? (
                      <div>
                        <div>
                          {tr(lang, 'Müəllim', 'Учитель', 'Teacher')} ({localizeSubject(u.subject || 'Ümumi', lang)})
                        </div>
                        {homeroomClsName && (
                          <div className="text-[11px] font-semibold text-[#5B6CF9] dark:text-indigo-300">
                            {tr(lang, 'Sinif rəhbəri:', 'Кл. руководитель:', 'Homeroom:')} {homeroomClsName}
                          </div>
                        )}
                      </div>
                    ) : u.role === 'student' ? (
                      <div>
                        <div>
                          {tr(lang, 'Şagird', 'Ученик', 'Student')} ·{' '}
                          {clsName || (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              {tr(lang, 'Sinifsiz', 'Без класса', 'Unassigned')}
                            </span>
                          )}
                        </div>
                        {(() => {
                          const parent = state.users.find(
                            (p) =>
                              p.role === 'parent' && (p.id === u.parentId || p.childIds?.includes(u.id))
                          );
                          return parent ? (
                            <button
                              type="button"
                              onClick={() => startEditUser(u)}
                              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium text-left"
                            >
                              {tr(lang, 'Valideyn:', 'Родитель:', 'Parent:')} {parent.fullName}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEditUser(u)}
                              className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold text-left"
                            >
                              + {tr(lang, 'Valideyn təyin et', 'Назначить родителя', 'Assign parent')}
                            </button>
                          );
                        })()}
                      </div>
                    ) : (
                      <div>
                        <div>{tr(lang, 'Valideyn', 'Родитель', 'Parent')}</div>
                        {(() => {
                          const kids = state.users
                            .filter(
                              (st) =>
                                st.role === 'student' && (st.parentId === u.id || u.childIds?.includes(st.id))
                            )
                            .map((st) => st.fullName);
                          return kids.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => startEditUser(u)}
                              className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium text-left"
                            >
                              {tr(lang, 'Övladları:', 'Дети:', 'Children:')} {kids.join(', ')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEditUser(u)}
                              className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold text-left"
                            >
                              + {tr(lang, 'Övlad əlaqələndir', 'Привязать ученика', 'Link student')}
                            </button>
                          );
                        })()}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        minLength={8}
                        value={resetPwdMap[u.id] ?? ''}
                        onChange={(e) => setResetPwdMap((p) => ({ ...p, [u.id]: e.target.value }))}
                        placeholder={tr(lang, 'Min. 8 simvol', 'Мин. 8 симв.', 'Min. 8 chars')}
                        className="w-28 px-2.5 py-1 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const pwd = resetPwdMap[u.id]?.trim() || '';
                          if (pwd.length < 8) {
                            showToast(
                              tr(lang, 'Yeni şifrə ən azı 8 simvol olmalıdır', 'Новый пароль должен быть не менее 8 символов', 'New password must be at least 8 characters'),
                              'error'
                            );
                            return;
                          }
                          resetUserPassword(u.id, pwd);
                          setResetPwdMap((p) => ({ ...p, [u.id]: '' }));
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {tr(lang, 'Yenilə', 'Обновить', 'Update')}
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditUser(u)}
                        title={tr(lang, 'Redaktə et / əlaqələndir', 'Редактировать / привязать', 'Edit / assign')}
                        className="p-1.5 rounded-lg text-[#5B6CF9] hover:bg-[#ECEEFF] dark:hover:bg-[#222A42] transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteUser({ id: u.id, name: u.fullName })}
                        title={tr(lang, 'İstifadəçini sil', 'Удалить пользователя', 'Delete user')}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setEditingUser(null)}
        >
          <form
            onSubmit={handleSaveEditUser}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#182032] shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-extrabold text-[#1F2430] dark:text-white truncate">
                  {tr(lang, 'İstifadəçini redaktə et', 'Редактировать пользователя', 'Edit user')}
                </h3>
                <p className="text-xs text-[#7A8296] dark:text-slate-400 truncate">
                  {editingUser.fullName} · {editingUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-2 rounded-xl text-[#7A8296] hover:bg-[#F7F8FC] dark:hover:bg-[#222A42]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Ad və soyad', 'Имя и фамилия', 'Full name')}</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'E-poçt ünvanı', 'E-mail', 'Email')}</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Rol', 'Роль', 'Role')}</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                >
                  <option value="student">{tr(lang, 'Şagird', 'Ученик', 'Student')}</option>
                  <option value="teacher">{tr(lang, 'Müəllim', 'Учитель', 'Teacher')}</option>
                  <option value="parent">{tr(lang, 'Valideyn', 'Родитель', 'Parent')}</option>
                  <option value="admin">{tr(lang, 'Admin', 'Админ', 'Admin')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{tr(lang, 'Telefon', 'Телефон', 'Phone')}</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+994 ..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            {editRole === 'student' && (
              <div className="space-y-3 pt-1 border-t border-[#EEF0F6] dark:border-[#28324A]">
                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Sinif', 'Класс', 'Class')}</label>
                  <select
                    value={editClassId}
                    onChange={(e) => setEditClassId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                  >
                    <option value="">{tr(lang, 'Sinif seçilməyib', 'Класс не выбран', 'No class assigned')}</option>
                    {state.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">{tr(lang, 'Valideyn hesabı', 'Аккаунт родителя', 'Parent account')}</label>
                  <select
                    value={editParentId}
                    onChange={(e) => setEditParentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                  >
                    <option value="">{tr(lang, 'Valideyn təyin edilməyib (əlaqəni sil)', 'Без родителя (снять привязку)', 'No parent assigned (unlink)')}</option>
                    {state.users
                      .filter((p) => p.role === 'parent' && !p.archived)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.email})
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            )}

            {editRole === 'parent' && (
              <div className="space-y-2 pt-1 border-t border-[#EEF0F6] dark:border-[#28324A]">
                <label className="block text-xs font-semibold">
                  {tr(lang, 'Əlaqəli şagirdlər (övladları)', 'Привязанные ученики (дети)', 'Linked students (children)')}
                </label>
                <div className="max-h-48 overflow-y-auto p-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 space-y-1">
                  {state.users
                    .filter((st) => st.role === 'student' && !st.archived && st.id !== editingUser.id)
                    .map((st) => {
                      const checked = editChildIds.includes(st.id);
                      const cls = state.classes.find((c) => c.id === st.classId)?.name || '';
                      const otherParent = state.users.find(
                        (p) =>
                          p.role === 'parent' &&
                          p.id !== editingUser.id &&
                          (p.id === st.parentId || p.childIds?.includes(st.id))
                      );
                      return (
                        <label
                          key={st.id}
                          className="flex items-center justify-between gap-2 text-xs px-2 py-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-900 cursor-pointer"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setEditChildIds((prev) => [...prev, st.id]);
                                } else {
                                  setEditChildIds((prev) => prev.filter((id) => id !== st.id));
                                }
                              }}
                              className="rounded border-slate-300 text-[#5B6CF9]"
                            />
                            <span className="font-medium truncate">{st.fullName}</span>
                            {cls && <span className="text-[11px] text-[#7A8296]">{cls}</span>}
                          </span>
                          {otherParent && (
                            <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                              {tr(lang, 'Başqa valideyn:', 'Другой:', 'Other:')} {otherParent.fullName}
                            </span>
                          )}
                        </label>
                      );
                    })}
                </div>
              </div>
            )}

            {editRole === 'teacher' && (
              <div className="space-y-3 pt-1 border-t border-[#EEF0F6] dark:border-[#28324A]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">{tr(lang, 'Fənn', 'Предмет', 'Subject')}</label>
                    <input
                      type="text"
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                    />
                  </div>
                  <div className="flex items-end pb-1.5">
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editIsHomeroom}
                        onChange={(e) => {
                          setEditIsHomeroom(e.target.checked);
                          if (!e.target.checked) setEditHomeroomClassId('');
                        }}
                        className="rounded"
                      />
                      <span>{tr(lang, 'Sinif rəhbəridir', 'Классный руководитель', 'Homeroom teacher')}</span>
                    </label>
                  </div>
                </div>

                {editIsHomeroom && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {tr(lang, 'Rəhbərlik etdiyi sinif', 'Курируемый класс', 'Homeroom class')}
                    </label>
                    <select
                      value={editHomeroomClassId}
                      onChange={(e) => setEditHomeroomClassId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                    >
                      <option value="">{tr(lang, 'Sinif seçin...', 'Выберите класс...', 'Select class...')}</option>
                      {state.classes.map((c) => {
                        const otherLeader = state.users.find(
                          (tt) =>
                            tt.role === 'teacher' &&
                            tt.id !== editingUser.id &&
                            tt.homeroomClassId === c.id &&
                            !tt.archived
                        );
                        return (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {otherLeader
                              ? ` · ${tr(lang, 'Hazırkı:', 'Текущий:', 'Current:')} ${otherLeader.fullName}`
                              : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Dərs dediyi siniflər', 'Преподаваемые классы', 'Teaching classes')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {state.classes.map((c) => {
                      const active = editTeachingClassIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setEditTeachingClassIds((prev) =>
                              active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                            );
                          }}
                          className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                            active
                              ? 'bg-[#ECEEFF] border-[#5B6CF9] text-[#4656E8] dark:bg-[#5B6CF9]/20 dark:text-indigo-200'
                              : 'border-[#E8ECF5] dark:border-slate-700 text-[#7A8296] hover:bg-[#F7F8FC] dark:hover:bg-slate-900'
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {editError && (
              <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">{editError}</div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold"
              >
                {t('cancelBtn')}
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="px-5 py-2 rounded-xl bg-[#5B6CF9] hover:bg-[#4656E8] disabled:opacity-60 text-white text-xs font-bold"
              >
                {editSaving
                  ? tr(lang, 'Saxlanılır...', 'Сохранение...', 'Saving...')
                  : tr(lang, 'Yadda saxla', 'Сохранить', 'Save changes')}
              </button>
            </div>
          </form>
        </div>
      )}

      {pendingDeleteUser && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPendingDeleteUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-[#EEF0F6] dark:border-[#28324A] bg-white dark:bg-[#182032] p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display font-extrabold text-base text-[#1F2430] dark:text-white">
              {tr(lang, 'İstifadəçini sil', 'Удалить пользователя', 'Delete user')}
            </h3>
            <p className="text-xs text-[#636B82] dark:text-slate-300 leading-relaxed">
              {tr(
                lang,
                `"${pendingDeleteUser.name}" hesabını sistemdən silmək istədiyinizə əminsiniz? Bu əməliyyat geri qaytarılmır.`,
                `Вы уверены, что хотите удалить аккаунт «${pendingDeleteUser.name}»? Это действие необратимо.`,
                `Are you sure you want to delete "${pendingDeleteUser.name}"? This action cannot be undone.`
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteUser(null)}
                className="px-4 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold"
              >
                {t('cancelBtn')}
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteUser()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                {tr(lang, 'Bəli, sil', 'Да, удалить', 'Yes, delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
