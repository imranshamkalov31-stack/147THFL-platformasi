import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck,
  FileDown,
  FileSpreadsheet,
  FileText,
  Filter,
  Image as ImageIcon,
  Library,
  Link as LinkIcon,
  PlusCircle,
  Presentation,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { LibraryResource, LibraryResourceType } from '../../types/school';
import { localizeLibraryType, localizeSubject, tr } from '../../i18n/localize';

interface LibraryManagementPanelProps {
  mode: 'admin' | 'teacher';
}

const DEFAULT_SUBJECTS = [
  'Riyaziyyat',
  'İnformatika',
  'Fizika',
  'Kimya',
  'Biologiya',
  'Tarix',
  'Coğrafiya',
  'Azərbaycan dili',
  'Ədəbiyyat',
  'İngilis dili',
  'Rus dili',
  'Ümumi tarix',
  'Azərbaycan tarixi',
];

const GRADE_LEVEL_OPTIONS = [
  'Bütün siniflər',
  '5-ci sinif',
  '6-cı sinif',
  '7-ci sinif',
  '8-ci sinif',
  '9-cu sinif',
  '10-cu sinif',
  '11-ci sinif',
  '9–11-ci siniflər',
  '10–11-ci siniflər',
  'Olimpiada qrupu',
];

const RESOURCE_TYPES: LibraryResourceType[] = [
  'PDF Konspekt',
  'DOCX Material',
  'Təqdimat (PPTX)',
  'Test Toplusu',
  'Laboratoriya',
  'Şəkil / Sxem',
  'Video Dərs',
  'Elektron Link',
];

export const LibraryManagementPanel: React.FC<LibraryManagementPanelProps> = ({ mode }) => {
  const {
    state,
    currentUser,
    createLibraryResource,
    deleteLibraryResource,
    uploadSchoolFile,
    downloadProtectedFile,
    lang,
    t,
  } = useSchool();

  // Search & Filters
  const [search, setSearch] = useState('');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('ALL');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('ALL');
  const [selectedGradeFilter, setSelectedGradeFilter] = useState('ALL');

  // Preview modal
  const [previewItem, setPreviewItem] = useState<LibraryResource | null>(null);

  // Form State
  const defaultTeacherSubject =
    mode === 'teacher' && currentUser?.subject ? currentUser.subject : DEFAULT_SUBJECTS[0];

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(defaultTeacherSubject);
  const [gradeLevel, setGradeLevel] = useState('10-cu sinif');
  const [type, setType] = useState<LibraryResourceType>('PDF Konspekt');
  const [pagesOrDuration, setPagesOrDuration] = useState('');
  const [summary, setSummary] = useState('');
  const [contentPreview, setContentPreview] = useState('');
  const [externalUrl, setExternalUrl] = useState('');

  // File upload state
  const [attachedFile, setAttachedFile] = useState<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const effectiveSubject =
    mode === 'teacher' && currentUser?.subject ? currentUser.subject : subject;

  // Handlers
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setFormSuccess('');

    // Pre-fill type if obvious
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.pdf')) {
      setType('PDF Konspekt');
    } else if (lowerName.endsWith('.docx') || lowerName.endsWith('.doc')) {
      setType('DOCX Material');
    } else if (lowerName.endsWith('.pptx') || lowerName.endsWith('.ppt')) {
      setType('Təqdimat (PPTX)');
    } else if (
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.webp')
    ) {
      setType('Şəkil / Sxem');
    }

    if (!title.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      setTitle(baseName);
    }

    setIsUploading(true);
    const res = await uploadSchoolFile(file, 'library_resource');
    setIsUploading(false);
    e.target.value = '';

    if (!res.ok || !res.file) {
      setFormError(res.error || tr(lang, 'Fayl yüklənmədi.', 'Файл не загружен.', 'File upload failed.'));
      return;
    }

    setAttachedFile(res.file);
    const sizeStr =
      res.file.sizeBytes >= 1024 * 1024
        ? `${(res.file.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(res.file.sizeBytes / 1024))} KB`;
    if (!pagesOrDuration.trim()) {
      setPagesOrDuration(sizeStr);
    }
  };

  const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!title.trim()) {
      setFormError(tr(lang, 'Materialın adını daxil edin.', 'Введите название материала.', 'Enter material title.'));
      return;
    }

    if (!effectiveSubject.trim()) {
      setFormError(tr(lang, 'Fənn seçilməlidir.', 'Выберите предмет.', 'Select a subject.'));
      return;
    }

    if (!attachedFile && !externalUrl.trim() && !summary.trim() && !contentPreview.trim()) {
      setFormError(
        tr(
          lang,
          'Zəhmət olmasa fayl yükləyin, xarici keçid daxil edin və ya qısa məzmun yazın.',
          'Пожалуйста, прикрепите файл, укажите ссылку или добавьте текст материала.',
          'Please attach a file, provide an external URL, or enter material content.'
        )
      );
      return;
    }

    setIsSubmitting(true);
    const res = await createLibraryResource({
      title: title.trim(),
      subject: effectiveSubject.trim(),
      gradeLevel: gradeLevel.trim() || 'Bütün siniflər',
      type,
      pagesOrDuration: pagesOrDuration.trim() || undefined,
      summary: summary.trim() || undefined,
      contentPreview: contentPreview.trim() || undefined,
      attachmentFileId: attachedFile?.id,
      externalUrl: externalUrl.trim() || undefined,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setFormError(res.error || tr(lang, 'Material əlavə edilmədi.', 'Не удалось добавить материал.', 'Could not add material.'));
      return;
    }

    setFormSuccess(
      tr(
        lang,
        'Material uğurla rəqəmsal kitabxanaya əlavə edildi.',
        'Материал успешно добавлен в цифровую библиотеку.',
        'Material successfully added to the digital library.'
      )
    );

    // Reset form fields
    setTitle('');
    if (mode === 'admin') setSubject(DEFAULT_SUBJECTS[0]);
    setPagesOrDuration('');
    setSummary('');
    setContentPreview('');
    setExternalUrl('');
    setAttachedFile(null);
  };

  const handleDelete = async (item: LibraryResource) => {
    const confirmMsg = tr(
      lang,
      `"${item.title}" materialını rəqəmsal kitabxanadan silmək istədiyinizə əminsiniz?`,
      `Вы уверены, что хотите удалить материал "${item.title}" из цифровой библиотеки?`,
      `Are you sure you want to delete "${item.title}" from the digital library?`
    );
    if (!window.confirm(confirmMsg)) return;

    await deleteLibraryResource(item.id);
  };

  // Distinct subjects in library for filter
  const allLibrarySubjects = useMemo(() => {
    const set = new Set<string>();
    state.library.forEach((l) => {
      if (l.subject) set.add(l.subject);
    });
    DEFAULT_SUBJECTS.forEach((s) => set.add(s));
    return Array.from(set).sort();
  }, [state.library]);

  // Filtered list
  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.library.filter((item) => {
      if (selectedSubjectFilter !== 'ALL' && item.subject !== selectedSubjectFilter) {
        return false;
      }
      if (selectedTypeFilter !== 'ALL' && item.type !== selectedTypeFilter) {
        return false;
      }
      if (selectedGradeFilter !== 'ALL' && item.gradeLevel !== selectedGradeFilter) {
        return false;
      }
      if (!q) return true;
      const subjLoc = localizeSubject(item.subject, lang).toLowerCase();
      const typeLoc = localizeLibraryType(item.type, lang).toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        subjLoc.includes(q) ||
        typeLoc.includes(q) ||
        (item.author && item.author.toLowerCase().includes(q)) ||
        (item.summary && item.summary.toLowerCase().includes(q)) ||
        (item.gradeLevel && item.gradeLevel.toLowerCase().includes(q))
      );
    });
  }, [state.library, search, selectedSubjectFilter, selectedTypeFilter, selectedGradeFilter, lang]);

  const canDeleteResource = (item: LibraryResource): boolean => {
    if (mode === 'admin') return true;
    if (!currentUser) return false;
    return (
      item.uploadedByUserId === currentUser.id ||
      (!item.uploadedByUserId && item.author === currentUser.fullName)
    );
  };

  const getTypeIcon = (resType: LibraryResourceType) => {
    switch (resType) {
      case 'PDF Konspekt':
        return <FileText className="w-4 h-4 text-rose-500" />;
      case 'DOCX Material':
        return <FileText className="w-4 h-4 text-blue-500" />;
      case 'Təqdimat (PPTX)':
        return <Presentation className="w-4 h-4 text-amber-500" />;
      case 'Test Toplusu':
        return <FileCheck className="w-4 h-4 text-emerald-500" />;
      case 'Laboratoriya':
        return <FileSpreadsheet className="w-4 h-4 text-indigo-500" />;
      case 'Şəkil / Sxem':
        return <ImageIcon className="w-4 h-4 text-cyan-500" />;
      case 'Video Dərs':
        return <Video className="w-4 h-4 text-purple-500" />;
      case 'Elektron Link':
        return <LinkIcon className="w-4 h-4 text-teal-500" />;
      default:
        return <BookOpen className="w-4 h-4 text-slate-500" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-blue-500/10 text-[#2563EB] dark:text-blue-400 text-xs font-semibold mb-1">
            <Library className="w-3.5 h-3.5" />
            <span>
              {mode === 'admin'
                ? tr(lang, 'Direktor İdarəetmə Paneli', 'Панель управления директора', 'Director Management')
                : tr(lang, 'Fənn Müəllimi Paneli', 'Панель учителя-предметника', 'Subject Teacher Panel')}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white">
            {tr(lang, 'Rəqəmsal Kitabxana İdarəetməsi', 'Управление цифровой библиотекой', 'Digital Library Management')}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {mode === 'admin'
              ? tr(
                  lang,
                  'Bütün fənlər və siniflər üzrə elektron vəsaitlərin, konspektlərin və testlərin yüklənməsi və silinməsi',
                  'Загрузка и удаление электронных пособий, конспектов и тестов по всем предметам и классам',
                  'Upload and manage study materials, notes, and tests across all subjects and grades'
                )
              : tr(
                  lang,
                  `Yalnız öz tədris fənniniz (${currentUser?.subject || 'Təyin edilməyib'}) üzrə şagirdlər üçün vəsait yükləyin və idarə edin`,
                  `Загружайте и управляйте учебными материалами только по вашему предмету (${currentUser?.subject || 'Не назначен'})`,
                  `Upload and manage learning resources for your assigned subject (${currentUser?.subject || 'Not assigned'})`
                )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
            {tr(lang, 'Cəmi material', 'Всего материалов', 'Total items')}:{' '}
            <span className="text-[#2563EB]">{state.library.length}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Upload Form Card */}
        <form
          onSubmit={handleCreateResource}
          className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-[#2563EB] flex items-center justify-center shrink-0">
              <PlusCircle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base text-[#0F172A] dark:text-white">
                {tr(lang, 'Yeni Material Yüklə', 'Загрузить новый материал', 'Upload New Material')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tr(lang, 'PDF, Word, Təqdimat, Şəkil və ya elektron keçid', 'PDF, Word, презентация, фото или веб-ссылка', 'PDF, Word, PPTX, Image or Web link')}
              </p>
            </div>
          </div>

          {formError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}
          {formSuccess && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          {/* Subject field (Locked for teacher, selectable for director) */}
          <div>
            <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
              {tr(lang, 'Fənn', 'Предмет', 'Subject')} *
            </label>
            {mode === 'teacher' ? (
              <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 flex items-center justify-between text-sm">
                <span className="font-semibold text-[#0F172A] dark:text-white">
                  {localizeSubject(currentUser?.subject || 'Təyin edilməyib', lang)}
                </span>
                <span className="text-[11px] font-mono text-slate-500 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                  {tr(lang, 'Kilidli (öz fənniniz)', 'Закреплено (ваш предмет)', 'Locked to your subject')}
                </span>
              </div>
            ) : (
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {DEFAULT_SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {localizeSubject(s, lang)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
              {tr(lang, 'Materialın adı və mövzusu', 'Название и тема материала', 'Material Title & Topic')} *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tr(
                lang,
                'Məs: Triqonometrik tənliklər — KSQ hazırlıq konspekti',
                'Напр.: Тригонометрические уравнения — конспект к МСО',
                'e.g. Trigonometric Equations — Review Notes'
              )}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          {/* Grade level & Resource Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                {tr(lang, 'Hədəf sinif', 'Класс', 'Target Grade')}
              </label>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {GRADE_LEVEL_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                {tr(lang, 'Material növü', 'Категория материала', 'Material Type')}
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as LibraryResourceType)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {RESOURCE_TYPES.map((tItem) => (
                  <option key={tItem} value={tItem}>
                    {localizeLibraryType(tItem, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* File Upload Zone */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {tr(lang, 'Fayl yükləmə (maks. 200 MB)', 'Загрузка файла (макс. 200 МБ)', 'File Upload (max 200 MB)')}
            </label>

            {attachedFile ? (
              <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-[#2563EB] flex items-center justify-center shrink-0">
                    <FileDown className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0F172A] dark:text-white truncate">
                      {attachedFile.fileName}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {attachedFile.sizeBytes >= 1024 * 1024
                        ? `${(attachedFile.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                        : `${Math.max(1, Math.round(attachedFile.sizeBytes / 1024))} KB`}{' '}
                      · {attachedFile.mimeType}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  className="p-1 rounded-md text-slate-400 hover:text-rose-600 transition-colors"
                  aria-label={tr(lang, 'Faylı sil', 'Удалить файл', 'Remove file')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#2563EB] dark:hover:border-blue-500 bg-[#F8FAFC] dark:bg-slate-950/60 cursor-pointer transition-colors group">
                <Upload className="w-6 h-6 text-slate-400 group-hover:text-[#2563EB] transition-colors mb-1.5" />
                <span className="text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
                  {isUploading
                    ? tr(lang, 'Fayl yüklənir...', 'Файл загружается...', 'Uploading file...')
                    : tr(lang, 'Fayl seçin (PDF, DOCX, PPTX, şəkil)', 'Выберите файл (PDF, DOCX, PPTX, фото)', 'Select file (PDF, DOCX, PPTX, image)')}
                </span>
                <span className="text-[11px] text-slate-400 mt-0.5">
                  PDF, Word (.docx), PowerPoint (.pptx), PNG, JPG
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.pptx,.ppt,.png,.jpg,.jpeg,.webp,.txt"
                  disabled={isUploading}
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* External URL or Pages/Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                {tr(lang, 'Həcm / Müddət', 'Объём / Продолжительность', 'Pages / Duration')}
              </label>
              <input
                type="text"
                value={pagesOrDuration}
                onChange={(e) => setPagesOrDuration(e.target.value)}
                placeholder={tr(lang, 'Məs: 16 səhifə və ya 2.1 MB', 'Напр.: 16 страниц или 2.1 МБ', 'e.g. 16 pages or 2.1 MB')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
                {tr(lang, 'Xarici onlayn keçid (istəyə bağlı)', 'Внешняя ссылка (опционально)', 'External URL (optional)')}
              </label>
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* Short Summary */}
          <div>
            <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
              {tr(lang, 'Qısa xülasə / İzah', 'Краткое описание / Аннотация', 'Short Summary')}
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder={tr(
                lang,
                'Material haqqında qısa məlumat və ya tapşırıq izahı...',
                'Краткая аннотация к материалу или инструкции...',
                'Brief description or instructions...'
              )}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          {/* Content Notes / Formulas */}
          <div>
            <label className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-300">
              {tr(lang, 'Mətn konspekti / Açar qaydalar (şagirdlər üçün önbaxış)', 'Текст конспекта / Правила (предпросмотр)', 'Text Notes / Key Rules (preview)')}
            </label>
            <textarea
              rows={3}
              value={contentPreview}
              onChange={(e) => setContentPreview(e.target.value)}
              placeholder={tr(
                lang,
                'Şagirdin birbaşa ekranda oxuyacağı düsturlar, qeydlər və ya əsas məqamlar...',
                'Формулы, правила или важные пункты для чтения на экране...',
                'Formulas, key rules or study notes displayed on screen...'
              )}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || isUploading}
            className="w-full py-2.5 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] hover:bg-[#172E6E] dark:hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4" />
            <span>
              {isSubmitting
                ? tr(lang, 'Əlavə edilir...', 'Добавление...', 'Saving...')
                : tr(lang, 'Kitabxanaya Dərc Et', 'Опубликовать в библиотеку', 'Publish to Library')}
            </span>
          </button>
        </form>

        {/* Existing Materials List & Search */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg text-[#0F172A] dark:text-white">
                {tr(lang, 'Kitabxana Materialları', 'Материалы библиотеки', 'Library Materials')} (
                {filteredList.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {mode === 'teacher'
                  ? tr(
                      lang,
                      'Yalnız öz yüklədiyiniz materialları silə bilərsiniz',
                      'Вы можете удалять только загруженные вами материалы',
                      'You can only delete materials uploaded by you'
                    )
                  : tr(
                      lang,
                      'Direktor bütün fənlər üzrə materialları idarə edə və silə bilər',
                      'Директор может управлять и удалять любые материалы',
                      'Director can manage and remove any material'
                    )}
              </p>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr(lang, 'Material axtar...', 'Поиск по названию...', 'Search materials...')}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-1 text-slate-400 shrink-0">
              <Filter className="w-3.5 h-3.5" />
              <span>{tr(lang, 'Filtrlər:', 'Фильтры:', 'Filters:')}</span>
            </div>

            {/* Subject filter */}
            <select
              value={selectedSubjectFilter}
              onChange={(e) => setSelectedSubjectFilter(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
            >
              <option value="ALL">{tr(lang, 'Bütün fənlər', 'Все предметы', 'All subjects')}</option>
              {allLibrarySubjects.map((s) => (
                <option key={s} value={s}>
                  {localizeSubject(s, lang)}
                </option>
              ))}
            </select>

            {/* Type filter */}
            <select
              value={selectedTypeFilter}
              onChange={(e) => setSelectedTypeFilter(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
            >
              <option value="ALL">{tr(lang, 'Bütün növlər', 'Все форматы', 'All types')}</option>
              {RESOURCE_TYPES.map((tItem) => (
                <option key={tItem} value={tItem}>
                  {localizeLibraryType(tItem, lang)}
                </option>
              ))}
            </select>
          </div>

          {/* List items */}
          {filteredList.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-slate-400">
              <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-xs font-semibold">
                {tr(lang, 'Seçilmiş filtrə uyğun material tapılmadı.', 'Материалы по выбранному фильтру не найдены.', 'No materials match the filter.')}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredList.map((item) => {
                const isDeletable = canDeleteResource(item);
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-700 transition-colors space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-500/10 text-[#2563EB] dark:text-blue-400 font-semibold text-xs">
                          {getTypeIcon(item.type)}
                          <span>{localizeLibraryType(item.type, lang)}</span>
                        </span>
                        <span className="font-semibold text-xs text-slate-700 dark:text-slate-300">
                          {localizeSubject(item.subject, lang)}
                        </span>
                        <span className="text-slate-400 text-xs">·</span>
                        <span className="text-xs text-slate-500">{item.gradeLevel}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {item.pagesOrDuration && (
                          <span className="font-mono tabular-nums text-xs text-slate-400 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                            {item.pagesOrDuration}
                          </span>
                        )}
                        {item.attachmentFileId && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                downloadProtectedFile(
                                  item.attachmentFileId!,
                                  item.attachmentFileName || `${item.title}.pdf`,
                                  { inline: true }
                                )
                              }
                              title={tr(lang, 'Yeni pəncərədə aç', 'Открыть в новой вкладке', 'Open in new tab')}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                downloadProtectedFile(
                                  item.attachmentFileId!,
                                  item.attachmentFileName || `${item.title}.pdf`
                                )
                              }
                              title={tr(lang, 'Faylı endir', 'Скачать файл', 'Download file')}
                              className="p-1.5 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70 transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {item.externalUrl && (
                          <a
                            href={item.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={tr(lang, 'Keçidə get', 'Открыть ссылку', 'Open link')}
                            className="p-1.5 rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {isDeletable ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title={tr(lang, 'Materialı sil', 'Удалить материал', 'Delete material')}
                            className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <h3 className="font-display font-bold text-sm text-[#0F172A] dark:text-white">
                      {item.title}
                    </h3>

                    {item.summary && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.summary}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <span>{tr(lang, 'Müəllif:', 'Автор:', 'Author:')}</span>
                        <strong className="text-slate-700 dark:text-slate-300">{item.author}</strong>
                      </div>

                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="font-semibold text-[#2563EB] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                      >
                        <BookOpen className="w-3 h-3" />
                        <span>{tr(lang, 'Məzmunu oxu', 'Предпросмотр', 'Preview')}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Detail Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-xs text-[#2563EB] dark:text-blue-400">
                  {localizeSubject(previewItem.subject, lang)}
                </span>
                <span className="text-slate-400 text-xs">·</span>
                <span className="text-xs text-slate-500">{previewItem.gradeLevel}</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                aria-label={t('closeBtn')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h3 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
                {previewItem.title}
              </h3>
              <div className="text-xs text-slate-500 mt-1">
                {tr(lang, 'Müəllif:', 'Автор:', 'Author:')} {previewItem.author} · {previewItem.type}
              </div>
            </div>

            {previewItem.summary && (
              <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
                {previewItem.summary}
              </div>
            )}

            <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 p-4 text-sm font-mono whitespace-pre-line leading-relaxed text-slate-800 dark:text-slate-200 max-h-60 overflow-y-auto">
              {previewItem.contentPreview || previewItem.summary || tr(lang, 'Ətraflı mətn qeyd edilməyib.', 'Подробный текст не указан.', 'No detailed text provided.')}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {previewItem.attachmentFileId && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      downloadProtectedFile(
                        previewItem.attachmentFileId!,
                        previewItem.attachmentFileName || `${previewItem.title}.pdf`,
                        { inline: true }
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{tr(lang, 'Faylı aç', 'Открыть файл', 'Open file')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadProtectedFile(
                        previewItem.attachmentFileId!,
                        previewItem.attachmentFileName || `${previewItem.title}.pdf`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95 transition-opacity"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{tr(lang, 'Faylı endir', 'Скачать файл', 'Download file')}</span>
                  </button>
                </>
              )}
              {previewItem.externalUrl && (
                <a
                  href={previewItem.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{tr(lang, 'Keçidə get', 'Открыть ссылку', 'Open link')}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {t('closeBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
