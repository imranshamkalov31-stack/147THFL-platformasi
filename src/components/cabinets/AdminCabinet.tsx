import React, { Suspense, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Award,
  BarChart3,
  BellRing,
  BookOpenCheck,
  Building2,
  CalendarClock,
  CalendarCog,
  CalendarDays,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Image as ImageIcon,
  KeyRound,
  Library,
  MessageSquare,
  MessageSquarePlus,
  Newspaper,
  Pin,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { lazyWithRetry, PanelLoaderFallback } from '../../utils/lazyWithRetry';
import {
  DayOfWeek,
  NewsCategory,
  NewsItem,
  SchoolUser,
  SectionType,
  UserRole,
} from '../../types/school';
import { DAYS_OF_WEEK, downloadCSV } from '../../utils/grading';
import { DashboardShell, SidebarItem } from '../DashboardShell';
import {
  isValidEmail,
  sanitizePlainText,
  sanitizeSafeImageUrl,
} from '../../utils/sanitize';
import { useCabinetTab } from '../../utils/routes';

const MessagingCenter = lazyWithRetry(() => import('../MessagingCenter').then((m) => ({ default: m.MessagingCenter })));
const OlympiadStemLeague = lazyWithRetry(() => import('../OlympiadStemLeague').then((m) => ({ default: m.OlympiadStemLeague })));
const RiskRadarPanel = lazyWithRetry(() => import('../RiskRadarPanel').then((m) => ({ default: m.RiskRadarPanel })));
const AdminAcademicCalendar = lazyWithRetry(() => import('../admin/AdminAcademicCalendar').then((m) => ({ default: m.AdminAcademicCalendar })));
const AdminAnalyticsDashboard = lazyWithRetry(() => import('../admin/AdminAnalyticsDashboard').then((m) => ({ default: m.AdminAnalyticsDashboard })));
const AdminAppealsAndBroadcast = lazyWithRetry(() => import('../admin/AdminAppealsAndBroadcast').then((m) => ({ default: m.AdminAppealsAndBroadcast })));
const AdminApprovalsCenter = lazyWithRetry(() => import('../admin/AdminApprovalsCenter').then((m) => ({ default: m.AdminApprovalsCenter })));
const AdminDisciplineHonors = lazyWithRetry(() => import('../admin/AdminDisciplineHonors').then((m) => ({ default: m.AdminDisciplineHonors })));
const AdminFeedbackPanel = lazyWithRetry(() => import('../admin/AdminFeedbackPanel').then((m) => ({ default: m.AdminFeedbackPanel })));
const AdminReportsAndAudit = lazyWithRetry(() => import('../admin/AdminReportsAndAudit').then((m) => ({ default: m.AdminReportsAndAudit })));
const AdminResourcesPanel = lazyWithRetry(() => import('../admin/AdminResourcesPanel').then((m) => ({ default: m.AdminResourcesPanel })));
const AdminTeachersWorkload = lazyWithRetry(() => import('../admin/AdminTeachersWorkload').then((m) => ({ default: m.AdminTeachersWorkload })));
const AdminTransfersArchive = lazyWithRetry(() => import('../admin/AdminTransfersArchive').then((m) => ({ default: m.AdminTransfersArchive })));
const LibraryManagementPanel = lazyWithRetry(() => import('../library/LibraryManagementPanel').then((m) => ({ default: m.LibraryManagementPanel })));
const ProctoringLiveMonitor = lazyWithRetry(() => import('../proctoring/ProctoringLiveMonitor').then((m) => ({ default: m.ProctoringLiveMonitor })));
const ProctoringRecordingsPanel = lazyWithRetry(() => import('../proctoring/ProctoringRecordingsPanel').then((m) => ({ default: m.ProctoringRecordingsPanel })));
import {
  localizeDay,
  localizeNews,
  localizeNewsCategory,
  localizeSubject,
  tr,
} from '../../i18n/localize';

interface AdminCabinetProps {
  onBackHome: () => void;
}

export const AdminCabinet: React.FC<AdminCabinetProps> = ({ onBackHome }) => {
  const {
    state,
    currentUser,
    createUser,
    updateUser,
    bulkImportStudents,
    resetUserPassword,
    changeOwnPassword,
    createClass,
    createClassWithDetails,
    deleteUser,
    updateTimetableSlot,
    updateBellSchedule,
    addNewsItem,
    updateNewsItem,
    deleteNewsItem,
    uploadSchoolFile,
    showToast,
    lang,
    t,
  } = useSchool();

  const [activeTab, setActiveTab] = useCabinetTab('admin');
  const [proctoringView, setProctoringView] = useState<'recordings' | 'live'>('recordings');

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

  // Class & Timetable & Bell Management
  const [clsName, setClsName] = useState('');
  const [clsGrade, setClsGrade] = useState(10);
  const [clsSection, setClsSection] = useState<SectionType>('Az');
  const [clsRoom, setClsRoom] = useState('210');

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

  const handleDeleteUser = (userId: string, userName: string) => {
    setPendingDeleteUser({ id: userId, name: userName });
  };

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
              (st) =>
                st.role === 'student' && (st.parentId === u.id || u.childIds?.includes(st.id))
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
        tr(
          lang,
          'Düzgün ad, soyad və e-poçt ünvanı daxil edin.',
          'Введите корректные ФИО и e-mail.',
          'Please enter a valid full name and email.'
        )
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
          const email = parts[1] || `${fullName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'student'}@147thfl.edu.az`;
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

  const [ttClassId, setTtClassId] = useState(state.classes[0]?.id || '');
  const [ttDay, setTtDay] = useState<DayOfWeek>('Bazar ertəsi');
  const [ttPeriod, setTtPeriod] = useState(1);
  const [ttSubject, setTtSubject] = useState('Riyaziyyat');
  const [ttTeacher, setTtTeacher] = useState('Quliyeva Sevinc');
  const [ttRoom, setTtRoom] = useState('204');

  const [bellDraft, setBellDraft] = useState(() => state.bellSchedule);

  // CMS News State
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [newsTitle, setNewsTitle] = useState('');
  const [newsTitleRu, setNewsTitleRu] = useState('');
  const [newsTitleEn, setNewsTitleEn] = useState('');
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('Xəbərlər');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsSummaryRu, setNewsSummaryRu] = useState('');
  const [newsSummaryEn, setNewsSummaryEn] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsContentRu, setNewsContentRu] = useState('');
  const [newsContentEn, setNewsContentEn] = useState('');
  const [newsImageUrl, setNewsImageUrl] = useState('');
  const [newsImageUploading, setNewsImageUploading] = useState(false);
  const [newsPinned, setNewsPinned] = useState(false);
  const [newsLangTab, setNewsLangTab] = useState<'az' | 'ru' | 'en'>('az');

  // Director Own Password Change State
  const [ownCurPwd, setOwnCurPwd] = useState('');
  const [ownNewPwd, setOwnNewPwd] = useState('');
  const [ownConfirmPwd, setOwnConfirmPwd] = useState('');
  const [ownPwdShow, setOwnPwdShow] = useState(false);
  const [ownPwdError, setOwnPwdError] = useState('');
  const [ownPwdSaving, setOwnPwdSaving] = useState(false);

  const pendingApprovalsCount = useMemo(
    () => state.approvalRequests.filter((r) => r.status === 'Gözləmədə').length,
    [state.approvalRequests]
  );
  const pendingBookingsCount = useMemo(
    () => state.roomBookings.filter((b) => b.status === 'Gözləmədə').length,
    [state.roomBookings]
  );
  const pendingAppointmentsCount = useMemo(
    () => state.directorAppointments.filter((a) => a.status === 'Gözləmədə').length,
    [state.directorAppointments]
  );
  const unreadFeedbackCount = useMemo(
    () => (state.feedbacks || []).filter((f) => f.status === 'Yeni').length,
    [state.feedbacks]
  );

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

  const navItems: SidebarItem[] = [
    {
      id: 'dashboard',
      label: tr(lang, 'Statistika və analitika', 'Статистика и аналитика', 'Statistics & analytics'),
      icon: BarChart3,
      group: tr(lang, 'Analitika və nəzarət', 'Аналитика и контроль', 'Analytics & oversight'),
    },
    {
      id: 'approvals',
      label: tr(lang, 'Təsdiq mərkəzi', 'Центр подтверждений', 'Approval center'),
      icon: ShieldCheck,
      group: tr(lang, 'Analitika və nəzarət', 'Аналитика и контроль', 'Analytics & oversight'),
      badge: pendingApprovalsCount,
    },
    { id: 'risk', label: t('tabRiskRadar'), icon: AlertTriangle, group: tr(lang, 'Analitika və nəzarət', 'Аналитика и контроль', 'Analytics & oversight') },
    {
      id: 'proctoring',
      label: tr(lang, 'Proktorinq qeydləri', 'Записи прокторинга', 'Proctoring & recordings'),
      icon: Video,
      group: tr(lang, 'Analitika və nəzarət', 'Аналитика и контроль', 'Analytics & oversight'),
      badge: (state.proctoringRecordings || []).filter(
        (r) => r.tabSwitchCount > 0 || r.violations.length > 0
      ).length,
    },
    {
      id: 'calendar',
      label: tr(lang, 'KSQ / BSQ təqvimi', 'Календарь МСО / БСО', 'KSQ / BSQ calendar'),
      icon: CalendarDays,
      group: tr(lang, 'Akademik planlama', 'Академическое планирование', 'Academic planning'),
    },
    { id: 'schedule', label: t('tabAdminSchedule'), icon: CalendarCog, group: tr(lang, 'Akademik planlama', 'Академическое планирование', 'Academic planning') },
    {
      id: 'resources',
      label: tr(lang, 'Kabinet və resurslar', 'Кабинеты и ресурсы', 'Rooms & resources'),
      icon: Building2,
      group: tr(lang, 'Akademik planlama', 'Академическое планирование', 'Academic planning'),
      badge: pendingBookingsCount,
    },
    {
      id: 'library',
      label: tr(lang, 'Elektron kitabxana', 'Электронная библиотека', 'Digital library'),
      icon: Library,
      group: tr(lang, 'Akademik planlama', 'Академическое планирование', 'Academic planning'),
    },
    {
      id: 'teachers',
      label: tr(lang, 'Müəllim dərs yükü', 'Нагрузка учителей', 'Teacher workload'),
      icon: BookOpenCheck,
      group: tr(lang, 'Heyət və şagirdlər', 'Персонал и учащиеся', 'Staff & students'),
    },
    {
      id: 'transfers',
      label: tr(lang, 'Köçürmə və arxiv', 'Переводы и архив', 'Transfers & archive'),
      icon: ArrowRightLeft,
      group: tr(lang, 'Heyət və şagirdlər', 'Персонал и учащиеся', 'Staff & students'),
    },
    { id: 'users', label: t('tabAdminUsers'), icon: Users, group: tr(lang, 'Heyət və şagirdlər', 'Персонал и учащиеся', 'Staff & students') },
    {
      id: 'discipline',
      label: tr(lang, 'Tərif və şərəf lövhəsi', 'Доска почёта и грамоты', 'Honors & awards'),
      icon: Award,
      group: tr(lang, 'Heyət və şagirdlər', 'Персонал и учащиеся', 'Staff & students'),
    },
    { id: 'league', label: t('tabOlympiadStem'), icon: Trophy, group: tr(lang, 'Heyət və şagirdlər', 'Персонал и учащиеся', 'Staff & students') },
    {
      id: 'appeals',
      label: tr(lang, 'Müraciət və elanlar', 'Обращения и объявления', 'Appeals & broadcasts'),
      icon: CalendarClock,
      group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting'),
      badge: pendingAppointmentsCount,
    },
    {
      id: 'feedbacks',
      label: t('tabAdminFeedbacks'),
      icon: MessageSquarePlus,
      group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting'),
      badge: unreadFeedbackCount,
    },
    { id: 'cms', label: t('tabAdminCms'), icon: Newspaper, group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting') },
    { id: 'chat', label: t('tabAdminChat'), icon: MessageSquare, group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting') },
    {
      id: 'reports',
      label: tr(lang, 'Hesabatlar və loqlar', 'Отчёты и логи', 'Reports & audit logs'),
      icon: FileSpreadsheet,
      group: tr(lang, 'Müraciətlər və hesabat', 'Обращения и отчёты', 'Appeals & reporting'),
    },
  ];

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    const cleanName = sanitizePlainText(newName, { maxLength: 120 });
    const cleanEmail = sanitizePlainText(newEmail, { maxLength: 160 }).toLowerCase();
    if (!cleanName || !isValidEmail(cleanEmail)) {
      setUserError(
        tr(
          lang,
          'Düzgün ad, soyad və e-poçt ünvanı daxil edin.',
          'Введите корректные ФИО и адрес электронной почты.',
          'Please enter a valid full name and email address.'
        )
      );
      return;
    }
    if (newPassword.trim().length < 8) {
      setUserError(
        tr(
          lang,
          'Şifrə ən azı 8 simvoldan ibarət olmalıdır.',
          'Пароль должен содержать не менее 8 символов.',
          'Password must be at least 8 characters long.'
        )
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

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim()) return;
    createClass(clsName, clsGrade, clsSection, clsRoom);
    setClsName('');
  };

  const handleUpdateSlot = (e: React.FormEvent) => {
    e.preventDefault();
    const targetClassId = ttClassId || state.classes[0]?.id || '';
    if (!targetClassId) {
      showToast(tr(lang, 'Əvvəlcə sinif yaradın.', 'Сначала создайте класс.', 'Please create a class first.'), 'warning');
      return;
    }
    updateTimetableSlot({
      classId: targetClassId,
      day: ttDay,
      period: ttPeriod,
      subject: ttSubject,
      teacherName: ttTeacher,
      room: ttRoom,
    });
  };

  const handleSaveBellSchedule = () => {
    updateBellSchedule(bellDraft);
  };

  const handleNewsImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNewsImageUploading(true);
    const res = await uploadSchoolFile(file, 'news_image');
    setNewsImageUploading(false);
    if (res.ok && res.file) {
      setNewsImageUrl(res.file.url);
      showToast(tr(lang, 'Şəkil yükləndi', 'Изображение загружено', 'Image uploaded'), 'success');
    }
  };

  const handleSaveNews = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(newsTitle, { maxLength: 200 });
    const cleanSummary = sanitizePlainText(newsSummary, { maxLength: 500 });
    const cleanContent = sanitizePlainText(newsContent, { maxLength: 5000, multiline: true });
    if (!cleanTitle || !cleanSummary) {
      showToast(
        tr(lang, 'Azərbaycan dilində başlıq və xülasə tələb olunur.', 'Укажите заголовок и краткое описание на азербайджанском.', 'Azerbaijani title and summary are required.'),
        'warning'
      );
      return;
    }

    const trimmedImg = newsImageUrl.trim();
    const safeImg = trimmedImg ? sanitizeSafeImageUrl(trimmedImg) : undefined;
    if (trimmedImg && !safeImg) {
      showToast(
        tr(
          lang,
          'Şəkil yalnız təhlükəsiz HTTPS ünvanı və ya yüklənmiş fayl ola bilər.',
          'Допускается только безопасный HTTPS-адрес или загруженный файл.',
          'Image must be a safe HTTPS URL or an uploaded image file.'
        ),
        'error'
      );
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    if (editingNewsId) {
      const existing = state.news.find((n) => n.id === editingNewsId);
      if (existing) {
        updateNewsItem({
          ...existing,
          title: cleanTitle,
          titleRu: newsTitleRu.trim() || undefined,
          titleEn: newsTitleEn.trim() || undefined,
          category: newsCategory,
          summary: cleanSummary,
          summaryRu: newsSummaryRu.trim() || undefined,
          summaryEn: newsSummaryEn.trim() || undefined,
          content: cleanContent || cleanSummary,
          contentRu: newsContentRu.trim() || undefined,
          contentEn: newsContentEn.trim() || undefined,
          author: 'Lisey Rəhbərliyi',
          imageUrl: safeImg,
          pinned: newsPinned,
          featured: newsPinned,
        });
        if (newsPinned) {
          state.news.forEach((n) => {
            if (n.id !== editingNewsId && (n.pinned || n.featured)) {
              updateNewsItem({ ...n, pinned: false, featured: false });
            }
          });
        }
      }
      setEditingNewsId(null);
    } else {
      addNewsItem({
        title: cleanTitle,
        titleRu: newsTitleRu.trim() || undefined,
        titleEn: newsTitleEn.trim() || undefined,
        category: newsCategory,
        date: today,
        summary: cleanSummary,
        summaryRu: newsSummaryRu.trim() || undefined,
        summaryEn: newsSummaryEn.trim() || undefined,
        content: cleanContent || cleanSummary,
        contentRu: newsContentRu.trim() || undefined,
        contentEn: newsContentEn.trim() || undefined,
        author: 'Lisey Rəhbərliyi',
        imageUrl: safeImg,
        pinned: newsPinned,
        featured: newsPinned,
      });
      if (newsPinned) {
        state.news.forEach((n) => {
          if (n.pinned || n.featured) {
            updateNewsItem({ ...n, pinned: false, featured: false });
          }
        });
      }
    }
    setNewsTitle('');
    setNewsTitleRu('');
    setNewsTitleEn('');
    setNewsSummary('');
    setNewsSummaryRu('');
    setNewsSummaryEn('');
    setNewsContent('');
    setNewsContentRu('');
    setNewsContentEn('');
    setNewsImageUrl('');
    setNewsPinned(false);
  };

  const togglePinNews = (item: NewsItem) => {
    const nextPinned = !item.pinned && !item.featured;
    state.news.forEach((n) => {
      if (n.id === item.id) {
        updateNewsItem({ ...n, pinned: nextPinned, featured: nextPinned });
      } else if (nextPinned && (n.pinned || n.featured)) {
        updateNewsItem({ ...n, pinned: false, featured: false });
      }
    });
    showToast(
      nextPinned
        ? tr(
            lang,
            'Xəbər ana səhifədə böyük sabitləndi.',
            'Новость закреплена крупно на главной странице.',
            'News pinned large on home page.'
          )
        : tr(
            lang,
            'Sabitlənmə ləğv edildi.',
            'Закрепление снято.',
            'Pin removed.'
          ),
      'info'
    );
  };

  const startEditNews = (item: NewsItem) => {
    setEditingNewsId(item.id);
    setNewsTitle(item.title);
    setNewsTitleRu(item.titleRu || '');
    setNewsTitleEn(item.titleEn || '');
    setNewsCategory(item.category);
    setNewsSummary(item.summary);
    setNewsSummaryRu(item.summaryRu || '');
    setNewsSummaryEn(item.summaryEn || '');
    setNewsContent(item.content);
    setNewsContentRu(item.contentRu || '');
    setNewsContentEn(item.contentEn || '');
    setNewsImageUrl(item.imageUrl || '');
    setNewsPinned(Boolean(item.pinned || item.featured));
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

  return (
    <DashboardShell
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onBackHome={onBackHome}
      onOpenMessagesTab={() => setActiveTab('chat')}
    >

      {/* NEW DIRECTOR SECTIONS (Code-split) */}
      <Suspense fallback={<PanelLoaderFallback />}>
        {activeTab === 'dashboard' && <AdminAnalyticsDashboard />}
        {activeTab === 'approvals' && <AdminApprovalsCenter />}
        {activeTab === 'calendar' && <AdminAcademicCalendar />}
        {activeTab === 'teachers' && <AdminTeachersWorkload />}
        {activeTab === 'resources' && <AdminResourcesPanel />}
        {activeTab === 'transfers' && <AdminTransfersArchive />}
        {activeTab === 'discipline' && <AdminDisciplineHonors />}
        {activeTab === 'appeals' && <AdminAppealsAndBroadcast />}
        {activeTab === 'feedbacks' && <AdminFeedbackPanel />}
        {activeTab === 'reports' && <AdminReportsAndAudit />}
      </Suspense>

      {/* 1. USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Director Own Password Card */}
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
                  <p className="text-xs text-[#7A8296] dark:text-slate-400 font-mono">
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
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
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
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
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
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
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

          {/* Advanced Class Creation & Assignment Panel for Director */}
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
                  {tr(
                    lang,
                    'Sinif yaradın, şagirdləri əlavə edin və müəllimləri təyin edin.',
                    'Создайте класс, добавьте учеников и назначьте учителей.',
                    'Create a class, enroll students, and assign teachers.'
                  )}
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateAdvancedClass} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                    {Object.entries(
                      state.users
                        .filter((u) => u.role === 'teacher' && !u.archived)
                        .reduce((acc, teacher) => {
                          const subj = teacher.subject?.trim() || 'Ümumi';
                          if (!acc[subj]) acc[subj] = [];
                          acc[subj].push(teacher);
                          return acc;
                        }, {} as Record<string, typeof state.users>)
                    ).map(([subjectName, teachers]) => (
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
                    {Object.entries(
                      state.users
                        .filter((u) => u.role === 'teacher' && !u.archived)
                        .reduce((acc, teacher) => {
                          const subj = teacher.subject?.trim() || 'Ümumi';
                          if (!acc[subj]) acc[subj] = [];
                          acc[subj].push(teacher);
                          return acc;
                        }, {} as Record<string, typeof state.users>)
                    ).map(([subjectName, teachers]) => (
                      <div key={subjectName} className="space-y-1">
                        <div className="text-xs font-bold text-[#2563EB] dark:text-blue-400 uppercase tracking-wider px-1">
                          {localizeSubject(subjectName, lang)}
                        </div>
                        {teachers.map((teacher) => {
                          const checked = advSubjectTeacherIds.includes(teacher.id);
                          return (
                            <label key={teacher.id} className="flex items-center gap-2 text-xs cursor-pointer select-none pl-2 py-0.5 hover:bg-slate-50 dark:hover:bg-slate-900 rounded">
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
                              <span className="text-[#7A8296] dark:text-slate-400 text-xs">({teacher.email})</span>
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
                        const currentCls = state.classes.find((c) => c.id === st.classId)?.name || tr(lang, 'Sinifsiz', 'Без класса', 'Unassigned');
                        return (
                          <label key={st.id} className="flex items-center justify-between text-xs cursor-pointer select-none p-1 hover:bg-slate-50 dark:hover:bg-slate-900 rounded">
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
                            <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#7A8296] dark:text-slate-300 font-mono">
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
                    <span className="font-mono text-[#2563EB]">
                      {tr(lang, 'Ad Soyad, e-poçt', 'ФИО, e-mail', 'Full Name, email')}
                    </span>)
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
                    className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Create Single Account */}
            <form
              onSubmit={handleCreateUser}
              className="lg:col-span-6 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
            >
              <div className="flex items-center gap-2 font-display font-bold text-lg">
                <UserPlus className="w-5 h-5 text-[#2563EB]" />
                <span>{tr(lang, 'Yeni istifadəçi hesabı yarat', 'Создать новый аккаунт', 'Create new user account')}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Ad və soyad', 'Имя и фамилия', 'Full name')}
                  </label>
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
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'E-poçt ünvanı', 'Электронная почта', 'Email address')}
                  </label>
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
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Rol', 'Роль', 'Role')}
                  </label>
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
                    className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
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
                              {p.fullName} ({p.email}) {count > 0 ? `· ${count} ${tr(lang, 'övladı var', 'детей', 'children')}` : ''}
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
                    {tr(
                      lang,
                      'Övladlarını seçin (şagirdlər)',
                      'Выберите детей (учеников)',
                      'Link children (students)'
                    )}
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
                                {stCls && (
                                  <span className="text-[11px] font-mono text-[#7A8296]">{stCls}</span>
                                )}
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
                            (t) => t.role === 'teacher' && t.homeroomClassId === c.id && !t.archived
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

              {userError && (
                <div className="text-xs text-rose-600 font-medium">{userError}</div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-sm font-semibold"
              >
                {tr(lang, 'Hesabı yarat', 'Создать аккаунт', 'Create account')}
              </button>
            </form>

            {/* Bulk CSV Student Import */}
            <div className="lg:col-span-6 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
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
                {tr(
                  lang,
                  'CSV faylı seçin və ya sətirləri yapışdırın (ad soyad, e-poçt, sinif, şifrə).',
                  'Выберите CSV-файл или вставьте строки ниже (ФИО, e-mail, класс, пароль).',
                  'Select a CSV file or paste rows below (full name, email, class, password).'
                )}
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
                className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-xs"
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

          {/* All Users Table */}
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
                  const clsName = u.classId
                    ? state.classes.find((c) => c.id === u.classId)?.name
                    : '';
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
                      <td className="py-3 px-4 font-mono text-xs text-[#7A8296] dark:text-slate-300">
                        {u.email}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {u.role === 'admin' ? (
                          tr(lang, 'Admin', 'Админ', 'Admin')
                        ) : u.role === 'teacher' ? (
                          <div>
                            <div>{tr(lang, 'Müəllim', 'Учитель', 'Teacher')} ({localizeSubject(u.subject || 'Ümumi', lang)})</div>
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
                                  p.role === 'parent' &&
                                  (p.id === u.parentId || p.childIds?.includes(u.id))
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
                                    st.role === 'student' &&
                                    (st.parentId === u.id || u.childIds?.includes(st.id))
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
                            onChange={(e) =>
                              setResetPwdMap((p) => ({ ...p, [u.id]: e.target.value }))
                            }
                            placeholder={tr(lang, 'Min. 8 simvol', 'Мин. 8 симв.', 'Min. 8 chars')}
                            className="w-28 px-2.5 py-1 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const pwd = resetPwdMap[u.id]?.trim() || '';
                              if (pwd.length < 8) {
                                showToast(tr(lang, 'Yeni şifrə ən azı 8 simvol olmalıdır', 'Новый пароль должен быть не менее 8 символов', 'New password must be at least 8 characters'), 'error');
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
                            onClick={() => handleDeleteUser(u.id, u.fullName)}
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
        </div>
      )}

      {/* 2. CLASS, TIMETABLE & BELL SCHEDULE */}
      {activeTab === 'schedule' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Create Class */}
            <form
              onSubmit={handleCreateClass}
              className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
            >
              <h2 className="font-display font-bold text-lg">
                {tr(lang, 'Yeni sinif yarat', 'Создать новый класс', 'Create new class')}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Sinif adı', 'Название класса', 'Class name')}
                  </label>
                  <input
                    type="text"
                    required
                    value={clsName}
                    onChange={(e) => setClsName(e.target.value)}
                    placeholder={tr(lang, 'Məs: 9C Az', 'Напр.: 9C Az', 'e.g. 9C Az')}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Bölmə', 'Сектор', 'Section')}
                  </label>
                  <select
                    value={clsSection}
                    onChange={(e) => setClsSection(e.target.value as SectionType)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  >
                    <option value="Az">{tr(lang, 'Azərbaycan bölməsi', 'Азербайджанский сектор', 'Azerbaijani section')}</option>
                    <option value="Rus">{tr(lang, 'Rus bölməsi', 'Русский сектор', 'Russian section')}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Paralel (5–11)', 'Параллель (5–11)', 'Grade (5–11)')}
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={11}
                    value={clsGrade}
                    onChange={(e) => setClsGrade(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Əsas otaq', 'Основной кабинет', 'Homeroom')}
                  </label>
                  <input
                    type="text"
                    value={clsRoom}
                    onChange={(e) => setClsRoom(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-sm font-semibold"
              >
                {tr(lang, 'Sinfi əlavə et', 'Добавить класс', 'Add class')}
              </button>
            </form>

            {/* Edit Timetable Slot */}
            <form
              onSubmit={handleUpdateSlot}
              className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
            >
              <h2 className="font-display font-bold text-lg">
                {tr(lang, 'Dərs cədvəlini redaktə et', 'Редактировать расписание уроков', 'Edit timetable slot')}
              </h2>
              <div className="grid grid-cols-3 gap-2.5">
                <select
                  value={ttClassId || state.classes[0]?.id || ''}
                  onChange={(e) => setTtClassId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-semibold"
                >
                  {state.classes.length === 0 ? (
                    <option value="">{tr(lang, 'Sinif yoxdur', 'Нет классов', 'No classes')}</option>
                  ) : (
                    state.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))
                  )}
                </select>
                <select
                  value={ttDay}
                  onChange={(e) => setTtDay(e.target.value as DayOfWeek)}
                  className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-semibold"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {localizeDay(d, lang)}
                    </option>
                  ))}
                </select>
                <select
                  value={ttPeriod}
                  onChange={(e) => setTtPeriod(Number(e.target.value))}
                  className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs font-semibold"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                    <option key={p} value={p}>
                      {p}{tr(lang, '-ci dərs', '-й урок', 'th period')}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  value={ttSubject}
                  onChange={(e) => setTtSubject(e.target.value)}
                  placeholder={tr(lang, 'Fənn', 'Предмет', 'Subject')}
                  className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
                <input
                  type="text"
                  required
                  value={ttTeacher}
                  onChange={(e) => setTtTeacher(e.target.value)}
                  placeholder={tr(lang, 'Müəllim', 'Учитель', 'Teacher')}
                  className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
                <input
                  type="text"
                  required
                  value={ttRoom}
                  onChange={(e) => setTtRoom(e.target.value)}
                  placeholder={tr(lang, 'Otaq', 'Кабинет', 'Room')}
                  className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold"
              >
                {tr(lang, 'Dərs saatını yenilə', 'Обновить урок', 'Update lesson slot')}
              </button>
            </form>
          </div>

          {/* Live Bell Schedule Editor */}
          <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-[#2563EB]" />
                <div>
                  <h2 className="font-display font-bold text-lg">
                    {tr(lang, 'Zəng cədvəli', 'Расписание звонков', 'Bell schedule')}
                  </h2>
                  <p className="text-xs text-[#7A8296] dark:text-slate-300">
                    {tr(
                      lang,
                      'Dəyişikliklər ana səhifədəki sayğacda dərhal görünür.',
                      'Изменения сразу применяются на главной странице.',
                      'Changes apply immediately to the home page counter.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSaveBellSchedule}
                className="px-5 py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {tr(lang, 'Zəng saatlarını yadda saxla', 'Сохранить расписание звонков', 'Save bell schedule')}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {bellDraft.map((slot, idx) => (
                <div
                  key={slot.period}
                  className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-3.5 space-y-2"
                >
                  <div className="text-xs font-bold text-[#2563EB]">
                    {slot.period}{tr(lang, '-ci dərs', '-й урок', 'th period')}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="time"
                      value={slot.start}
                      onChange={(e) => {
                        const copy = [...bellDraft];
                        copy[idx] = { ...slot, start: e.target.value };
                        setBellDraft(copy);
                      }}
                      className="px-2 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] font-mono text-xs"
                    />
                    <input
                      type="time"
                      value={slot.end}
                      onChange={(e) => {
                        const copy = [...bellDraft];
                        copy[idx] = { ...slot, end: e.target.value };
                        setBellDraft(copy);
                      }}
                      className="px-2 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] font-mono text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. CMS (NEWS / ANNOUNCEMENTS / ACHIEVEMENTS) */}
      {activeTab === 'cms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveNews}
            className="lg:col-span-5 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4 h-fit"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-lg">
                {editingNewsId
                  ? tr(lang, 'Yazını redaktə et', 'Редактировать публикацию', 'Edit article')
                  : tr(lang, 'Yeni xəbər / elan dərc et', 'Опубликовать новость / объявление', 'Publish news / announcement')}
              </h2>
              <div className="inline-flex items-center p-0.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                {(['az', 'ru', 'en'] as const).map((code) => {
                  const hasData =
                    code === 'az'
                      ? Boolean(newsTitle.trim())
                      : code === 'ru'
                      ? Boolean(newsTitleRu.trim())
                      : Boolean(newsTitleEn.trim());
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setNewsLangTab(code)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase transition-colors flex items-center gap-1 ${
                        newsLangTab === code
                          ? 'bg-[#5B6CF9] dark:bg-[#2563EB] text-white'
                          : 'text-[#7A8296] dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span>{code}</span>
                      {hasData && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            newsLangTab === code ? 'bg-emerald-300' : 'bg-emerald-500'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {tr(lang, 'Kateqoriya', 'Категория', 'Category')}
              </label>
              <select
                value={newsCategory}
                onChange={(e) => setNewsCategory(e.target.value as NewsCategory)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="Xəbərlər">{localizeNewsCategory('Xəbərlər', lang)}</option>
                <option value="Elanlar">{localizeNewsCategory('Elanlar', lang)}</option>
                <option value="Nailiyyətlər">{localizeNewsCategory('Nailiyyətlər', lang)}</option>
              </select>
            </div>

            {newsLangTab === 'az' && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Başlıq (AZ)', 'Заголовок (AZ)', 'Title (AZ)')}
                  </label>
                  <input
                    type="text"
                    required
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    placeholder={tr(lang, 'Yazının başlığı...', 'Заголовок статьи...', 'Article title...')}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Qısa xülasə (AZ)', 'Краткое описание (AZ)', 'Short summary (AZ)')}
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={newsSummary}
                    onChange={(e) => setNewsSummary(e.target.value)}
                    placeholder={tr(lang, 'Ana səhifə kartında görünəcək qısa mətn...', 'Краткий текст для карточки на главной...', 'Short summary shown on home card...')}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Tam mətn (AZ)', 'Полный текст (AZ)', 'Full content (AZ)')}
                  </label>
                  <textarea
                    rows={4}
                    value={newsContent}
                    onChange={(e) => setNewsContent(e.target.value)}
                    placeholder={tr(lang, 'Modal pəncərədə açılacaq tam məqalə...', 'Полный текст статьи в окне...', 'Full article text in detail view...')}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </>
            )}

            {newsLangTab === 'ru' && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Başlıq (RU — rus dili)', 'Заголовок (RU)', 'Title (RU)')}
                  </label>
                  <input
                    type="text"
                    value={newsTitleRu}
                    onChange={(e) => setNewsTitleRu(e.target.value)}
                    placeholder="Заголовок новости на русском языке..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Qısa xülasə (RU)', 'Краткое описание (RU)', 'Short summary (RU)')}
                  </label>
                  <textarea
                    rows={2}
                    value={newsSummaryRu}
                    onChange={(e) => setNewsSummaryRu(e.target.value)}
                    placeholder="Краткое описание на русском..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Tam mətn (RU)', 'Полный текст (RU)', 'Full content (RU)')}
                  </label>
                  <textarea
                    rows={4}
                    value={newsContentRu}
                    onChange={(e) => setNewsContentRu(e.target.value)}
                    placeholder="Полный текст новости на русском..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </>
            )}

            {newsLangTab === 'en' && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Başlıq (EN — ingilis dili)', 'Заголовок (EN)', 'Title (EN)')}
                  </label>
                  <input
                    type="text"
                    value={newsTitleEn}
                    onChange={(e) => setNewsTitleEn(e.target.value)}
                    placeholder="News headline in English..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Qısa xülasə (EN)', 'Краткое описание (EN)', 'Short summary (EN)')}
                  </label>
                  <textarea
                    rows={2}
                    value={newsSummaryEn}
                    onChange={(e) => setNewsSummaryEn(e.target.value)}
                    placeholder="Short summary in English..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Tam mətn (EN)', 'Полный текст (EN)', 'Full content (EN)')}
                  </label>
                  <textarea
                    rows={4}
                    value={newsContentEn}
                    onChange={(e) => setNewsContentEn(e.target.value)}
                    placeholder="Full article body in English..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-semibold">
                {tr(lang, 'Xəbər / elan şəkli (istəyə bağlı)', 'Изображение (необязательно)', 'News image (optional)')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/20 text-xs font-semibold text-[#5B6CF9] dark:text-blue-300 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors shrink-0">
                  <Upload className="w-4 h-4" />
                  <span>
                    {newsImageUploading
                      ? tr(lang, 'Yüklənir...', 'Загрузка...', 'Uploading...')
                      : tr(lang, 'Şəkil yüklə', 'Загрузить фото', 'Upload image')}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleNewsImageSelect}
                    disabled={newsImageUploading}
                    className="hidden"
                  />
                </label>
                <input
                  type="text"
                  value={newsImageUrl}
                  onChange={(e) => setNewsImageUrl(e.target.value)}
                  placeholder={tr(lang, 'və ya https://... şəkil linki daxil edin', 'или вставьте https://... ссылку', 'or paste https://... image URL')}
                  className="flex-1 px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs"
                />
              </div>
              {sanitizeSafeImageUrl(newsImageUrl) ? (
                <div className="relative rounded-lg overflow-hidden border border-[#E8ECF5] dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
                  <img
                    src={sanitizeSafeImageUrl(newsImageUrl)}
                    alt={tr(lang, 'Seçilmiş şəkil', 'Выбранное изображение', 'Selected image')}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-36 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setNewsImageUrl('')}
                    className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-xs font-semibold hover:bg-rose-600 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{tr(lang, 'Şəkli sil', 'Удалить фото', 'Remove image')}</span>
                  </button>
                </div>
              ) : newsImageUrl.trim() ? (
                <div className="text-xs text-rose-600 dark:text-rose-400">
                  {tr(
                    lang,
                    'Yalnız təhlükəsiz HTTPS ünvanı və ya yüklənmiş PNG/JPG/WEBP/GIF şəkli dəstəklənir.',
                    'Поддерживается только безопасный HTTPS URL или загруженный PNG/JPG/WEBP/GIF.',
                    'Only safe HTTPS URLs or uploaded PNG/JPG/WEBP/GIF images are supported.'
                  )}
                </div>
              ) : (
                <div className="text-xs text-[#7A8296] dark:text-slate-400 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{tr(lang, 'PNG, JPG, WEBP və ya GIF (maks. 200 MB)', 'PNG, JPG, WEBP или GIF (макс. 200 МБ)', 'PNG, JPG, WEBP, or GIF (max 200 MB)')}</span>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer p-3 rounded-lg bg-[#F7F8FC] dark:bg-slate-900 border border-[#E8ECF5] dark:border-[#28324A] hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors">
              <input
                type="checkbox"
                checked={newsPinned}
                onChange={(e) => setNewsPinned(e.target.checked)}
                className="w-4 h-4 rounded text-[#5B6CF9] focus:ring-[#5B6CF9] border-gray-300"
              />
              <span className="text-xs font-bold text-[#1F2430] dark:text-slate-200 inline-flex items-center gap-1.5">
                <Pin className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {tr(
                  lang,
                  'Ana səhifədə böyük sabitlənsin (Sabitlənmiş xəbər)',
                  'Закрепить крупно на главной (Закреплённая новость)',
                  'Pin large on home page (Featured news)'
                )}
              </span>
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={newsImageUploading}
                className="flex-1 py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-sm font-semibold disabled:opacity-60"
              >
                {editingNewsId
                  ? tr(lang, 'Dəyişiklikləri saxla', 'Сохранить изменения', 'Save changes')
                  : tr(lang, 'Dərc et', 'Опубликовать', 'Publish')}
              </button>
              {editingNewsId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingNewsId(null);
                    setNewsTitle('');
                    setNewsTitleRu('');
                    setNewsTitleEn('');
                    setNewsSummary('');
                    setNewsSummaryRu('');
                    setNewsSummaryEn('');
                    setNewsContent('');
                    setNewsContentRu('');
                    setNewsContentEn('');
                    setNewsImageUrl('');
                    setNewsPinned(false);
                    setNewsLangTab('az');
                  }}
                  className="px-4 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-sm"
                >
                  {t('cancelBtn')}
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
            <h2 className="font-display font-bold text-lg">
              {tr(lang, 'Dərc edilmiş yazılar', 'Опубликованные материалы', 'Published articles')} ({state.news.length})
            </h2>
            <div className="space-y-3">
              {state.news.map((item) => {
                const safeThumb = sanitizeSafeImageUrl(item.imageUrl);
                const loc = localizeNews(item, lang);
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {safeThumb && (
                        <img
                          src={safeThumb}
                          alt={loc.title}
                          loading="lazy"
                          decoding="async"
                          className="w-12 h-12 rounded-lg object-cover border border-[#E8ECF5] dark:border-slate-700 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#7A8296] dark:text-slate-300">
                          <span className="font-semibold text-[#2563EB]">{loc.category}</span> ·{' '}
                          <span className="font-mono">{item.date}</span>
                          <span className="inline-flex items-center gap-1 ml-1 text-xs font-bold">
                            <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">AZ</span>
                            {item.titleRu && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">RU</span>
                            )}
                            {item.titleEn && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">EN</span>
                            )}
                          </span>
                          {(item.pinned || item.featured) && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[10px] font-bold inline-flex items-center gap-1">
                              <Pin className="w-2.5 h-2.5 fill-current" />
                              {tr(lang, 'Sabitlənib', 'Закреплено', 'Pinned')}
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-sm truncate mt-0.5">{loc.title}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => togglePinNews(item)}
                        title={
                          item.pinned || item.featured
                            ? tr(lang, 'Sabitlənməni ləğv et', 'Открепить', 'Unpin')
                            : tr(lang, 'Ana səhifədə böyük sabitlə', 'Закрепить на главной', 'Pin on home page')
                        }
                        className={`p-2 rounded-lg border transition-colors ${
                          item.pinned || item.featured
                            ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300 shadow-xs'
                            : 'border-[#E8ECF5] dark:border-slate-700 text-[#7A8296] hover:text-[#5B6CF9] hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        aria-label="Pin news"
                      >
                        <Pin className={`w-4 h-4 ${item.pinned || item.featured ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditNews(item)}
                        className="p-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-[#7A8296] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label={tr(lang, 'Redaktə et', 'Редактировать', 'Edit')}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNewsItem(item.id)}
                        className="p-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        aria-label={tr(lang, 'Sil', 'Удалить', 'Delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3B. DIGITAL LIBRARY MANAGEMENT */}
      {activeTab === 'library' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <LibraryManagementPanel mode="admin" />
        </Suspense>
      )}

      {/* 4. RISK RADAR */}
      {activeTab === 'risk' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <RiskRadarPanel scope="all" onOpenChat={() => setActiveTab('chat')} />
        </Suspense>
      )}

      {/* 4B. PROCTORING LIVE MONITOR & RECORDINGS ARCHIVE */}
      {activeTab === 'proctoring' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#1F2430] dark:text-white">
                {tr(
                  lang,
                  'İmtahan nəzarəti',
                  'Контроль экзаменов',
                  'Exam Monitoring'
                )}
              </h1>
              <p className="text-sm text-[#7A8296] dark:text-slate-300">
                {tr(
                  lang,
                  'Canlı izləmə və tamamlanmış imtahanların video qeydləri.',
                  'Онлайн-мониторинг и архив видеозаписей экзаменов.',
                  'Live monitoring and recorded exam sessions.'
                )}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] p-1">
              <button
                type="button"
                onClick={() => setProctoringView('recordings')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  proctoringView === 'recordings'
                    ? 'bg-[#5B6CF9] dark:bg-[#2563EB] text-white'
                    : 'text-[#7A8296] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tr(lang, 'Qeydlər arxivi', 'Архив записей', 'Recordings archive')}
              </button>
              <button
                type="button"
                onClick={() => setProctoringView('live')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  proctoringView === 'live'
                    ? 'bg-[#5B6CF9] dark:bg-[#2563EB] text-white'
                    : 'text-[#7A8296] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tr(lang, 'Canlı izləmə', 'Онлайн-мониторинг', 'Live monitor')}
              </button>
            </div>
          </div>

          <Suspense fallback={<PanelLoaderFallback />}>
            {proctoringView === 'recordings' ? (
              <ProctoringRecordingsPanel />
            ) : (
              <ProctoringLiveMonitor />
            )}
          </Suspense>
        </div>
      )}

      {/* 5. OLYMPIAD & STEM LEAGUE */}
      {activeTab === 'league' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <OlympiadStemLeague mode="admin" />
        </Suspense>
      )}

      {/* 6. REAL-TIME MESSAGING */}
      {activeTab === 'chat' && (
        <Suspense fallback={<PanelLoaderFallback />}>
          <MessagingCenter />
        </Suspense>
      )}

      {/* Edit User & Relations Modal */}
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
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Ad və soyad', 'Имя и фамилия', 'Full name')}
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'E-poçt ünvanı', 'E-mail', 'Email')}
                </label>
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
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Rol', 'Роль', 'Role')}
                </label>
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
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Telefon', 'Телефон', 'Phone')}
                </label>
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
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Sinif', 'Класс', 'Class')}
                  </label>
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
                  <label className="block text-xs font-semibold mb-1">
                    {tr(lang, 'Valideyn hesabı', 'Аккаунт родителя', 'Parent account')}
                  </label>
                  <select
                    value={editParentId}
                    onChange={(e) => setEditParentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                  >
                    <option value="">
                      {tr(lang, 'Valideyn təyin edilməyib (əlaqəni sil)', 'Без родителя (снять привязку)', 'No parent assigned (unlink)')}
                    </option>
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
                            {cls && <span className="text-[11px] font-mono text-[#7A8296]">{cls}</span>}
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
                    <label className="block text-xs font-semibold mb-1">
                      {tr(lang, 'Fənn', 'Предмет', 'Subject')}
                    </label>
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
                          (t) =>
                            t.role === 'teacher' &&
                            t.id !== editingUser.id &&
                            t.homeroomClassId === c.id &&
                            !t.archived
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
              <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {editError}
              </div>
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

      {/* In-app Delete Confirmation Modal */}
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
    </DashboardShell>
  );
};
