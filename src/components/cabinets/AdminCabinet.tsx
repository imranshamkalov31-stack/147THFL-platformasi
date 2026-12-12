import React, { useMemo, useState } from 'react';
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
  MessageSquare,
  Newspaper,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { MessagingCenter } from '../MessagingCenter';
import { OlympiadStemLeague } from '../OlympiadStemLeague';
import { RiskRadarPanel } from '../RiskRadarPanel';
import { AdminAcademicCalendar } from '../admin/AdminAcademicCalendar';
import { AdminAnalyticsDashboard } from '../admin/AdminAnalyticsDashboard';
import { AdminAppealsAndBroadcast } from '../admin/AdminAppealsAndBroadcast';
import { AdminApprovalsCenter } from '../admin/AdminApprovalsCenter';
import { AdminDisciplineHonors } from '../admin/AdminDisciplineHonors';
import { AdminReportsAndAudit } from '../admin/AdminReportsAndAudit';
import { AdminResourcesPanel } from '../admin/AdminResourcesPanel';
import { AdminTeachersWorkload } from '../admin/AdminTeachersWorkload';
import { AdminTransfersArchive } from '../admin/AdminTransfersArchive';
import {
  DayOfWeek,
  NewsCategory,
  NewsItem,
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

interface AdminCabinetProps {
  onBackHome: () => void;
}

export const AdminCabinet: React.FC<AdminCabinetProps> = ({ onBackHome }) => {
  const {
    state,
    currentUser,
    createUser,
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
    resetToDemo,
    showToast,
    t,
  } = useSchool();

  const [activeTab, setActiveTab] = useCabinetTab('admin');

  // Create User State
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('student');
  const [newClassId, setNewClassId] = useState(state.classes[0]?.id || '');
  const [selectedParentId, setSelectedParentId] = useState('');
  const [newSubject, setNewSubject] = useState('Riyaziyyat');
  const [isHomeroom, setIsHomeroom] = useState(false);
  const [userError, setUserError] = useState('');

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

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!window.confirm(`"${userName}" istifadəçisini sistemdən silmək istədiyinizə əminsiniz?`)) return;
    await deleteUser(userId);
  };

  const handleCreateAdvancedClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advClsName.trim()) {
      showToast('Sinif adını daxil edin.', 'warning');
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
        showToast(result.error || 'Sinif yaradılmadı.', 'error');
      }
    } catch {
      showToast('Sinif yaradılarkən xəta baş verdi.', 'error');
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
  const [newsCategory, setNewsCategory] = useState<NewsCategory>('Xəbərlər');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsImageUrl, setNewsImageUrl] = useState('');
  const [newsImageUploading, setNewsImageUploading] = useState(false);

  // Reset confirmation modal
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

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
    { id: 'dashboard', label: 'Statistika və analitika', icon: BarChart3, group: 'Analitika və nəzarət' },
    {
      id: 'approvals',
      label: 'Təsdiq mərkəzi',
      icon: ShieldCheck,
      group: 'Analitika və nəzarət',
      badge: pendingApprovalsCount,
    },
    { id: 'risk', label: t('tabRiskRadar'), icon: AlertTriangle, group: 'Analitika və nəzarət' },
    { id: 'calendar', label: 'KSQ / BSQ təqvimi', icon: CalendarDays, group: 'Akademik planlama' },
    { id: 'schedule', label: t('tabAdminSchedule'), icon: CalendarCog, group: 'Akademik planlama' },
    {
      id: 'resources',
      label: 'Kabinet və resurslar',
      icon: Building2,
      group: 'Akademik planlama',
      badge: pendingBookingsCount,
    },
    { id: 'teachers', label: 'Müəllim dərs yükü', icon: BookOpenCheck, group: 'Heyət və şagirdlər' },
    { id: 'transfers', label: 'Köçürmə və arxiv', icon: ArrowRightLeft, group: 'Heyət və şagirdlər' },
    { id: 'users', label: t('tabAdminUsers'), icon: Users, group: 'Heyət və şagirdlər' },
    { id: 'discipline', label: 'Tərif və şərəf lövhəsi', icon: Award, group: 'Heyət və şagirdlər' },
    { id: 'league', label: t('tabOlympiadStem'), icon: Trophy, group: 'Heyət və şagirdlər' },
    {
      id: 'appeals',
      label: 'Müraciət və elanlar',
      icon: CalendarClock,
      group: 'Müraciətlər və hesabat',
      badge: pendingAppointmentsCount,
    },
    { id: 'cms', label: t('tabAdminCms'), icon: Newspaper, group: 'Müraciətlər və hesabat' },
    { id: 'chat', label: t('tabAdminChat'), icon: MessageSquare, group: 'Müraciətlər və hesabat' },
    { id: 'reports', label: 'Hesabatlar və loqlar', icon: FileSpreadsheet, group: 'Müraciətlər və hesabat' },
  ];

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError('');
    const cleanName = sanitizePlainText(newName, { maxLength: 120 });
    const cleanEmail = sanitizePlainText(newEmail, { maxLength: 160 }).toLowerCase();
    if (!cleanName || !isValidEmail(cleanEmail)) {
      setUserError('Düzgün ad, soyad və e-poçt ünvanı daxil edin.');
      return;
    }
    if (newPassword.trim().length < 8) {
      setUserError('Şifrə ən azı 8 simvoldan ibarət olmalıdır.');
      return;
    }
    const res = await createUser({
      fullName: cleanName,
      email: cleanEmail,
      password: newPassword.trim(),
      role: newRole,
      classId: newRole === 'student' ? newClassId : undefined,
      parentId: newRole === 'student' && selectedParentId ? selectedParentId : undefined,
      subject: newRole === 'teacher' ? sanitizePlainText(newSubject, { maxLength: 80 }) : undefined,
      isHomeroomTeacher: newRole === 'teacher' ? isHomeroom : undefined,
      homeroomClassId: newRole === 'teacher' && isHomeroom ? newClassId : undefined,
      childIds: newRole === 'parent' ? [] : undefined,
    });
    if (!res.ok && res.error) {
      setUserError(res.error);
      return;
    }
    setNewName('');
    setNewEmail('');
    setNewPassword('');
    setSelectedParentId('');
  };

  const handleDownloadSampleCSV = () => {
    downloadCSV('147THFL_Sagird_Sablonu.csv', [
      ['Ad Soyad', 'E-poct', 'Sinif', 'Sifre'],
      ['Quliyev Rauf', 'rauf.q@147thfl.edu.az', '10A Az', '<Muveqqeti_Guclu_Sifre>'],
      ['Babayev Orxan', 'orxan.b@147thfl.edu.az', '10B Az', '<Muveqqeti_Guclu_Sifre>'],
    ]);
    showToast('Nümunə CSV şablonu yükləndi', 'info');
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
    updateTimetableSlot({
      classId: ttClassId,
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
      showToast('Şəkil uğurla yükləndi', 'success');
    }
  };

  const handleSaveNews = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(newsTitle, { maxLength: 200 });
    const cleanSummary = sanitizePlainText(newsSummary, { maxLength: 500 });
    const cleanContent = sanitizePlainText(newsContent, { maxLength: 5000, multiline: true });
    if (!cleanTitle || !cleanSummary) return;

    const trimmedImg = newsImageUrl.trim();
    const safeImg = trimmedImg ? sanitizeSafeImageUrl(trimmedImg) : undefined;
    if (trimmedImg && !safeImg) {
      showToast('Şəkil yalnız təhlükəsiz HTTPS ünvanı və ya yüklənmiş fayl ola bilər.', 'error');
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    if (editingNewsId) {
      const existing = state.news.find((n) => n.id === editingNewsId);
      if (existing) {
        updateNewsItem({
          ...existing,
          title: cleanTitle,
          category: newsCategory,
          summary: cleanSummary,
          content: cleanContent || cleanSummary,
          imageUrl: safeImg,
        });
      }
      setEditingNewsId(null);
    } else {
      addNewsItem({
        title: cleanTitle,
        category: newsCategory,
        date: today,
        summary: cleanSummary,
        content: cleanContent || cleanSummary,
        author: 'Admin / lisey rəhbərliyi',
        imageUrl: safeImg,
      });
    }
    setNewsTitle('');
    setNewsSummary('');
    setNewsContent('');
    setNewsImageUrl('');
  };

  const startEditNews = (item: NewsItem) => {
    setEditingNewsId(item.id);
    setNewsTitle(item.title);
    setNewsCategory(item.category);
    setNewsSummary(item.summary);
    setNewsContent(item.content);
    setNewsImageUrl(item.imageUrl || '');
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setOwnPwdError('');
    if (!ownCurPwd) {
      setOwnPwdError('Cari şifrənizi daxil edin.');
      return;
    }
    if (ownNewPwd.trim().length < 8) {
      setOwnPwdError('Yeni şifrə ən azı 8 simvoldan ibarət olmalıdır.');
      return;
    }
    if (ownNewPwd.trim() !== ownConfirmPwd.trim()) {
      setOwnPwdError('Yeni şifrə və təkrarı uyğun gəlmir.');
      return;
    }
    setOwnPwdSaving(true);
    const res = await changeOwnPassword(ownCurPwd, ownNewPwd.trim());
    setOwnPwdSaving(false);
    if (!res.ok) {
      setOwnPwdError(res.error || 'Şifrə dəyişdirilmədi.');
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
      {/* Top Director Control Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Direktor idarəetmə mərkəzi</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Məktəbin akademik analitikası, təsdiq axınları, dərs yükü, resurs bronları və audit nəzarəti
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Məlumatları sıfırla / demo vəziyyətinə qaytar</span>
        </button>
      </div>

      {/* NEW DIRECTOR SECTIONS */}
      {activeTab === 'dashboard' && <AdminAnalyticsDashboard />}
      {activeTab === 'approvals' && <AdminApprovalsCenter />}
      {activeTab === 'calendar' && <AdminAcademicCalendar />}
      {activeTab === 'teachers' && <AdminTeachersWorkload />}
      {activeTab === 'resources' && <AdminResourcesPanel />}
      {activeTab === 'transfers' && <AdminTransfersArchive />}
      {activeTab === 'discipline' && <AdminDisciplineHonors />}
      {activeTab === 'appeals' && <AdminAppealsAndBroadcast />}
      {activeTab === 'reports' && <AdminReportsAndAudit />}

      {/* 1. USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          {/* Director Own Password Card */}
          <form
            onSubmit={handleChangeOwnPassword}
            className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base">
                    Direktor hesabı təhlükəsizliyi · {currentUser?.fullName || 'Kəmalə Şahmirova'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {currentUser?.email || 'direktor@147thfl.edu.az'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOwnPwdShow((p) => !p)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#2563EB]"
              >
                {ownPwdShow ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{ownPwdShow ? 'Şifrələri gizlət' : 'Şifrələri göstər'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold">Cari şifrə</label>
                  <button
                    type="button"
                    onClick={() => setOwnCurPwd('director147thfl!')}
                    className="text-[10px] text-[#2563EB] dark:text-blue-400 hover:underline"
                  >
                    Defaultu doldur
                  </button>
                </div>
                <input
                  type={ownPwdShow ? 'text' : 'password'}
                  required
                  value={ownCurPwd}
                  onChange={(e) => setOwnCurPwd(e.target.value)}
                  placeholder="director147thfl!"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Yeni şifrə (min. 8 simvol)</label>
                <input
                  type={ownPwdShow ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={ownNewPwd}
                  onChange={(e) => setOwnNewPwd(e.target.value)}
                  placeholder="Yeni şifrə"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Yeni şifrənin təkrarı</label>
                <input
                  type={ownPwdShow ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={ownConfirmPwd}
                  onChange={(e) => setOwnConfirmPwd(e.target.value)}
                  placeholder="Təkrar daxil edin"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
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
                className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] disabled:opacity-60 text-white text-xs font-semibold"
              >
                {ownPwdSaving ? 'Yenilənir...' : 'Direktor şifrəsini yenilə'}
              </button>
            </div>
          </form>

          {/* Advanced Class Creation & Assignment Panel for Director */}
          <div className="rounded-2xl border border-[#2563EB]/30 bg-gradient-to-br from-white to-blue-50/40 dark:from-slate-900 dark:to-blue-950/20 p-6 space-y-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/60 text-[#2563EB] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg">Sinif yarat və idarə et (Direktor paneli)</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Yeni sinif yaradın, şagird siyahısını daxil edin, sinif rəhbəri və fənn müəllimlərini təyin edin.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateAdvancedClass} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Sinif adı (məs: 10C Az)</label>
                  <input
                    type="text"
                    required
                    value={advClsName}
                    onChange={(e) => setAdvClsName(e.target.value)}
                    placeholder="10C Az"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Səviyyə (1-11)</label>
                  <input
                    type="number"
                    min={1}
                    max={11}
                    required
                    value={advClsGrade}
                    onChange={(e) => setAdvClsGrade(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Bölmə</label>
                  <select
                    value={advClsSection}
                    onChange={(e) => setAdvClsSection(e.target.value as SectionType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
                  >
                    <option value="Az">Azərbaycan bölməsi</option>
                    <option value="Rus">Rus bölməsi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Otaq nömrəsi</label>
                  <input
                    type="text"
                    value={advClsRoom}
                    onChange={(e) => setAdvClsRoom(e.target.value)}
                    placeholder="210"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Sinif rəhbəri (fənn qrupları üzrə müəllim)</label>
                  <select
                    value={advHomeroomTeacherId}
                    onChange={(e) => setAdvHomeroomTeacherId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-semibold"
                  >
                    <option value="">Sinif rəhbəri seçilməyib</option>
                    {Object.entries(
                      state.users
                        .filter((u) => u.role === 'teacher' && !u.archived)
                        .reduce((acc, t) => {
                          const subj = t.subject?.trim() || 'Ümumi / Digər Fənnlər';
                          if (!acc[subj]) acc[subj] = [];
                          acc[subj].push(t);
                          return acc;
                        }, {} as Record<string, typeof state.users>)
                    ).map(([subjectName, teachers]) => (
                      <optgroup key={subjectName} label={`📚 ${subjectName}`}>
                        {teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.fullName} ({t.email})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Fənn müəllimləri (fənnə görə)</label>
                  <div className="max-h-40 overflow-y-auto p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 space-y-2">
                    {Object.entries(
                      state.users
                        .filter((u) => u.role === 'teacher' && !u.archived)
                        .reduce((acc, t) => {
                          const subj = t.subject?.trim() || 'Ümumi / Digər Fənnlər';
                          if (!acc[subj]) acc[subj] = [];
                          acc[subj].push(t);
                          return acc;
                        }, {} as Record<string, typeof state.users>)
                    ).map(([subjectName, teachers]) => (
                      <div key={subjectName} className="space-y-1">
                        <div className="text-[11px] font-bold text-[#2563EB] dark:text-blue-400 uppercase tracking-wider px-1">
                          {subjectName}
                        </div>
                        {teachers.map((t) => {
                          const checked = advSubjectTeacherIds.includes(t.id);
                          return (
                            <label key={t.id} className="flex items-center gap-2 text-xs cursor-pointer select-none pl-2 py-0.5 hover:bg-slate-50 dark:hover:bg-slate-900 rounded">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setAdvSubjectTeacherIds([...advSubjectTeacherIds, t.id]);
                                  } else {
                                    setAdvSubjectTeacherIds(advSubjectTeacherIds.filter((id) => id !== t.id));
                                  }
                                }}
                                className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                              />
                              <span className="font-medium">{t.fullName}</span>
                              <span className="text-slate-400 text-[10px]">({t.email})</span>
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
                    Mövcud şagirdlərdən seçin (seçimli şagirdlər)
                  </label>
                  <div className="max-h-36 overflow-y-auto p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 space-y-1">
                    {state.users
                      .filter((u) => u.role === 'student' && !u.archived)
                      .map((st) => {
                        const checked = advSelectedStudentIds.includes(st.id);
                        const currentCls = state.classes.find((c) => c.id === st.classId)?.name || 'Sinifsiz';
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
                            <span className="text-[10px] px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                              {currentCls}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Və ya yeni şagirdləri toplu yüklə (<span className="font-mono text-[#2563EB]">Ad Soyad, e-poçt</span>)
                  </label>
                  <textarea
                    rows={4}
                    value={advStudentCsv}
                    onChange={(e) => setAdvStudentCsv(e.target.value)}
                    placeholder="Məs:&#10;Əliyev Murad, murad@147thfl.edu.az&#10;Məmmədova Aylin, aylin@147thfl.edu.az"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={advLoading}
                  className="px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{advLoading ? 'Sinif yaradılır...' : 'Sinif yarat, şagirdləri yüklə və müəllimləri təyin et'}</span>
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Create Single Account */}
            <form
              onSubmit={handleCreateUser}
              className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <div className="flex items-center gap-2 font-display font-bold text-lg">
                <UserPlus className="w-5 h-5 text-[#2563EB]" />
                <span>Yeni istifadəçi hesabı yarat</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Ad və soyad</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Məs: Vəliyev Emil"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">E-poçt ünvanı</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="emil@147thfl.edu.az"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Rol</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
                  >
                    <option value="student">Şagird</option>
                    <option value="teacher">Müəllim</option>
                    <option value="parent">Valideyn</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">İlkin şifrə (min. 8 simvol)</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 simvol"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                  />
                </div>
              </div>

              {newRole === 'student' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Sinif</label>
                    <select
                      value={newClassId}
                      onChange={(e) => setNewClassId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
                    >
                      {state.classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Valideyn hesabı (kimin övladıdır)
                    </label>
                    <select
                      value={selectedParentId}
                      onChange={(e) => setSelectedParentId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
                    >
                      <option value="">Valideyn təyin edilməyib (sərbəst)</option>
                      {state.users
                        .filter((u) => u.role === 'parent' && !u.archived)
                        .map((p) => {
                          const count = p.childIds?.length || 0;
                          return (
                            <option key={p.id} value={p.id}>
                              {p.fullName} ({p.email}) {count > 0 ? `· ${count} övladı var` : ''}
                            </option>
                          );
                        })}
                    </select>
                  </div>
                </div>
              )}

              {newRole === 'teacher' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Rəhbərlik etdiyi sinif</label>
                    <select
                      value={newClassId}
                      onChange={(e) => setNewClassId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
                    >
                      {state.classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Fənn</label>
                    <input
                      type="text"
                      value={newSubject}
                      onChange={(e) => setNewSubject(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                    />
                  </div>
                </div>
              )}

              {newRole === 'teacher' && (
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isHomeroom}
                    onChange={(e) => setIsHomeroom(e.target.checked)}
                    className="rounded"
                  />
                  <span>Sinif rəhbəri səlahiyyəti ver</span>
                </label>
              )}

              {userError && (
                <div className="text-xs text-rose-600 font-medium">{userError}</div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold"
              >
                Hesabı yarat
              </button>
            </form>

            {/* Bulk CSV Student Import */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display font-bold text-lg">
                  <Upload className="w-5 h-5 text-emerald-600" />
                  <span>Toplu şagird əlavə et (CSV)</span>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadSampleCSV}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Nümunə CSV yüklə</span>
                </button>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                CSV faylı seçin və ya sətirləri aşağıdakı qutuya yapışdırın (format: ad soyad, e-poçt, sinif, şifrə).
              </p>

              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileUpload}
                className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-200"
              />

              <textarea
                rows={4}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder={'Quliyev Rauf, rauf.q@147thfl.edu.az, 10A Az, GucluSifre123\nBabayev Orxan, orxan.b@147thfl.edu.az, 10B Az, GucluSifre456'}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-xs"
              />

              <button
                type="button"
                onClick={() => processCsvString(csvText)}
                disabled={!csvText.trim()}
                className="w-full py-2.5 rounded-xl bg-emerald-600 disabled:opacity-50 text-white text-sm font-semibold"
              >
                CSV siyahısını idxal et
              </button>
            </div>
          </div>

          {/* All Users Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <span className="font-display font-bold">
                Sistemdəki istifadəçilər ({filteredUsers.length} / {state.users.length})
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Ad və ya e-poçt..."
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs w-44"
                  />
                </div>
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value as 'ALL' | UserRole)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
                >
                  <option value="ALL">Bütün rollar</option>
                  <option value="student">Şagirdlər</option>
                  <option value="teacher">Müəllimlər</option>
                  <option value="parent">Valideynlər</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>
            <table className="w-full text-left text-sm min-w-[720px]">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-3 px-5">Ad soyad</th>
                  <th className="py-3 px-4">E-poçt</th>
                  <th className="py-3 px-4">Rol / sinif</th>
                  <th className="py-3 px-4">Şifrə sıfırlama</th>
                  <th className="py-3 px-4">Sil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => {
                  const clsName = u.classId
                    ? state.classes.find((c) => c.id === u.classId)?.name
                    : '';
                  return (
                    <tr key={u.id} className={u.archived ? 'opacity-65' : ''}>
                      <td className="py-3 px-5 font-semibold">
                        {u.fullName}
                        {u.archived && (
                          <span className="ml-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                            · Arxiv
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {u.email}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {u.role === 'admin' ? (
                          'Admin'
                        ) : u.role === 'teacher' ? (
                          `Müəllim (${u.subject || 'Ümumi'})`
                        ) : u.role === 'student' ? (
                          <div>
                            <div>Şagird · {clsName}</div>
                            {(() => {
                              const parent = state.users.find(
                                (p) =>
                                  p.role === 'parent' &&
                                  (p.id === u.parentId || p.childIds?.includes(u.id))
                              );
                              return parent ? (
                                <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                                  Valideyn: {parent.fullName}
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-400">
                                  Valideyn təyin edilməyib
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          <div>
                            <div>Valideyn</div>
                            {(() => {
                              const kids = state.users
                                .filter((st) => st.parentId === u.id || u.childIds?.includes(st.id))
                                .map((st) => st.fullName);
                              return kids.length > 0 ? (
                                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                                  Övladları: {kids.join(', ')}
                                </div>
                              ) : null;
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
                            placeholder="Min. 8 simvol"
                            className="w-28 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const pwd = resetPwdMap[u.id]?.trim() || '';
                              if (pwd.length < 8) {
                                showToast('Yeni şifrə ən azı 8 simvol olmalıdır', 'error');
                                return;
                              }
                              resetUserPassword(u.id, pwd);
                              setResetPwdMap((p) => ({ ...p, [u.id]: '' }));
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Yenilə
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u.id, u.fullName)}
                          title="İstifadəçini sil"
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <h2 className="font-display font-bold text-lg">Yeni sinif yarat</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Sinif adı</label>
                  <input
                    type="text"
                    required
                    value={clsName}
                    onChange={(e) => setClsName(e.target.value)}
                    placeholder="Məs: 9C Az"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Bölmə</label>
                  <select
                    value={clsSection}
                    onChange={(e) => setClsSection(e.target.value as SectionType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                  >
                    <option value="Az">Azərbaycan bölməsi</option>
                    <option value="Rus">Rus bölməsi</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Paralel (5–11)</label>
                  <input
                    type="number"
                    min={5}
                    max={11}
                    value={clsGrade}
                    onChange={(e) => setClsGrade(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Əsas otaq</label>
                  <input
                    type="text"
                    value={clsRoom}
                    onChange={(e) => setClsRoom(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold"
              >
                Sinfi əlavə et
              </button>
            </form>

            {/* Edit Timetable Slot */}
            <form
              onSubmit={handleUpdateSlot}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
            >
              <h2 className="font-display font-bold text-lg">Dərs cədvəlini redaktə et</h2>
              <div className="grid grid-cols-3 gap-2.5">
                <select
                  value={ttClassId}
                  onChange={(e) => setTtClassId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
                >
                  {state.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={ttDay}
                  onChange={(e) => setTtDay(e.target.value as DayOfWeek)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
                >
                  {DAYS_OF_WEEK.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={ttPeriod}
                  onChange={(e) => setTtPeriod(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                    <option key={p} value={p}>
                      {p}-ci dərs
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
                  placeholder="Fənn"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                />
                <input
                  type="text"
                  required
                  value={ttTeacher}
                  onChange={(e) => setTtTeacher(e.target.value)}
                  placeholder="Müəllim"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
                />
                <input
                  type="text"
                  required
                  value={ttRoom}
                  onChange={(e) => setTtRoom(e.target.value)}
                  placeholder="Otaq"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 font-mono text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
              >
                Dərs saatını yenilə
              </button>
            </form>
          </div>

          {/* Live Bell Schedule Editor */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-[#2563EB]" />
                <div>
                  <h2 className="font-display font-bold text-lg">
                    Zəng saatlarının idarə edilməsi
                  </h2>
                  <p className="text-xs text-slate-500">
                    Burada edilən dəyişikliklər ana səhifədəki canlı zəng sayğacına dərhal tətbiq olunur
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSaveBellSchedule}
                className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Zəng saatlarını yadda saxla
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {bellDraft.map((slot, idx) => (
                <div
                  key={slot.period}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-3.5 space-y-2"
                >
                  <div className="text-xs font-bold text-[#2563EB]">
                    {slot.period}-ci dərs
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
                      className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                    />
                    <input
                      type="time"
                      value={slot.end}
                      onChange={(e) => {
                        const copy = [...bellDraft];
                        copy[idx] = { ...slot, end: e.target.value };
                        setBellDraft(copy);
                      }}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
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
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 h-fit"
          >
            <h2 className="font-display font-bold text-lg">
              {editingNewsId ? 'Yazını redaktə et' : 'Yeni xəbər / elan dərc et'}
            </h2>
            <div>
              <label className="block text-xs font-semibold mb-1">Kateqoriya</label>
              <select
                value={newsCategory}
                onChange={(e) => setNewsCategory(e.target.value as NewsCategory)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="Xəbərlər">Xəbərlər</option>
                <option value="Elanlar">Elanlar</option>
                <option value="Nailiyyətlər">Nailiyyətlər</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Başlıq</label>
              <input
                type="text"
                required
                value={newsTitle}
                onChange={(e) => setNewsTitle(e.target.value)}
                placeholder="Yazının başlığı..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Qısa xülasə</label>
              <textarea
                rows={2}
                required
                value={newsSummary}
                onChange={(e) => setNewsSummary(e.target.value)}
                placeholder="Ana səhifə kartında görünəcək qısa mətn..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tam mətn</label>
              <textarea
                rows={4}
                value={newsContent}
                onChange={(e) => setNewsContent(e.target.value)}
                placeholder="Modal pəncərədə açılacaq tam məqalə..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-semibold">Xəbər / elan şəkli (istəyə bağlı)</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <label className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/20 text-xs font-semibold text-[#1E3A8A] dark:text-blue-300 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors shrink-0">
                  <Upload className="w-4 h-4" />
                  <span>{newsImageUploading ? 'Yüklənir...' : 'Şəkil yüklə'}</span>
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
                  placeholder="və ya https://... şəkil linki daxil edin"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs"
                />
              </div>
              {sanitizeSafeImageUrl(newsImageUrl) ? (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950">
                  <img
                    src={sanitizeSafeImageUrl(newsImageUrl)}
                    alt="Seçilmiş şəkil"
                    className="w-full h-36 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setNewsImageUrl('')}
                    className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/80 text-white text-[11px] font-semibold hover:bg-rose-600 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Şəkli sil</span>
                  </button>
                </div>
              ) : newsImageUrl.trim() ? (
                <div className="text-[11px] text-rose-600 dark:text-rose-400">
                  Yalnız təhlükəsiz HTTPS ünvanı və ya yüklənmiş PNG/JPG/WEBP/GIF şəkli dəstəklənir.
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>PNG, JPG, WEBP və ya GIF (maks. 2.5 MB)</span>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={newsImageUploading}
                className="flex-1 py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-sm font-semibold disabled:opacity-60"
              >
                {editingNewsId ? 'Dəyişiklikləri saxla' : 'Dərc et'}
              </button>
              {editingNewsId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingNewsId(null);
                    setNewsTitle('');
                    setNewsSummary('');
                    setNewsContent('');
                    setNewsImageUrl('');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
                >
                  Ləğv et
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="font-display font-bold text-lg">
              Dərc edilmiş yazılar ({state.news.length})
            </h2>
            <div className="space-y-3">
              {state.news.map((item) => {
                const safeThumb = sanitizeSafeImageUrl(item.imageUrl);
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {safeThumb && (
                        <img
                          src={safeThumb}
                          alt={item.title}
                          className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500">
                          <span className="font-semibold text-[#2563EB]">{item.category}</span> ·{' '}
                          <span className="font-mono">{item.date}</span>
                        </div>
                        <div className="font-semibold text-sm truncate mt-0.5">{item.title}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditNews(item)}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label="Redaktə et"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNewsItem(item.id)}
                        className="p-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        aria-label="Sil"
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

      {/* Confirmation Modal for Demo Reset */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4"
          onClick={() => setConfirmResetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold">
              Məlumatları sıfırlamaq istəyirsiniz?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Bu əməliyyat əlavə edilmiş bütün qiymətləri, qayıbları, yeni hesabları və xəbərləri ilkin demo vəziyyətinə qaytaracaq.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold"
              >
                Ləğv et
              </button>
              <button
                type="button"
                onClick={() => {
                  void resetToDemo();
                  setConfirmResetOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold"
              >
                Bəli, sıfırla
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. RISK RADAR */}
      {activeTab === 'risk' && (
        <RiskRadarPanel scope="all" onOpenChat={() => setActiveTab('chat')} />
      )}

      {/* 5. OLYMPIAD & STEM LEAGUE */}
      {activeTab === 'league' && <OlympiadStemLeague mode="admin" />}

      {/* 6. REAL-TIME MESSAGING */}
      {activeTab === 'chat' && <MessagingCenter />}
    </DashboardShell>
  );
};
