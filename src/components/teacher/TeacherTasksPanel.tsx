import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Paperclip,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { HomeworkSubmissionStatus } from '../../types/school';
import { localizeStatus, localizeSubject, tr } from '../../i18n/localize';

interface TeacherTasksPanelProps {
  selectedClassId: string;
  selectedSubject: string;
}

export const TeacherTasksPanel: React.FC<TeacherTasksPanelProps> = ({
  selectedClassId,
  selectedSubject,
}) => {
  const {
    state,
    currentUser,
    addHomework,
    addExam,
    deleteExam,
    uploadSchoolFile,
    downloadProtectedFile,
    reviewHomeworkSubmission,
    showToast,
    lang,
  } = useSchool();

  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDue, setHwDue] = useState('2026-12-16');
  const [hwRequiresFile, setHwRequiresFile] = useState(true);
  const [hwAttachmentFile, setHwAttachmentFile] = useState<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);
  const [hwAttachmentUploading, setHwAttachmentUploading] = useState(false);
  const [expandedHomeworkId, setExpandedHomeworkId] = useState<string | null>(null);
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { grade: string; feedback: string; saving?: boolean }>
  >({});

  const [exType, setExType] = useState<'KSQ' | 'BSQ'>('KSQ');
  const [exTitle, setExTitle] = useState('');
  const [exDate, setExDate] = useState('2026-12-18');
  const [exTime, setExTime] = useState('09:50');
  const [exRoom, setExRoom] = useState('204');
  const [exTopics, setExTopics] = useState('');
  const [taskSearch, setTaskSearch] = useState('');

  const classHomeworks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return state.homeworks.filter(
      (h) =>
        h.classId === selectedClassId &&
        (!q ||
          h.title.toLowerCase().includes(q) ||
          h.subject.toLowerCase().includes(q) ||
          localizeSubject(h.subject, lang).toLowerCase().includes(q))
    );
  }, [state.homeworks, selectedClassId, taskSearch, lang]);

  const classExams = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return state.exams
      .filter(
        (ex) =>
          ex.classId === selectedClassId &&
          (!q ||
            ex.title.toLowerCase().includes(q) ||
            ex.subject.toLowerCase().includes(q) ||
            localizeSubject(ex.subject, lang).toLowerCase().includes(q))
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state.exams, selectedClassId, taskSearch, lang]);

  const handleHomeworkAttachmentSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setHwAttachmentUploading(true);
    const res = await uploadSchoolFile(file, 'homework_attachment');
    setHwAttachmentUploading(false);
    if (res.ok && res.file) {
      setHwAttachmentFile({
        id: res.file.id,
        fileName: res.file.fileName,
        mimeType: res.file.mimeType,
        sizeBytes: res.file.sizeBytes,
      });
      showToast(
        tr(lang, 'Tapşırıq faylı əlavə edildi', 'Файл задания прикреплён', 'Assignment file attached'),
        'success'
      );
    }
  };

  const handleCreateHomework = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    addHomework({
      classId: selectedClassId,
      subject: selectedSubject,
      title: hwTitle.trim(),
      description:
        hwDesc.trim() ||
        tr(lang, 'Dərslikdəki mövzunu təkrar edin.', 'Повторите тему по учебнику.', 'Review the topic in the textbook.'),
      dueDate: hwDue,
      teacherName: currentUser?.fullName || tr(lang, 'Müəllim', 'Учитель', 'Teacher'),
      requiresFileSubmission: hwRequiresFile,
      ...(hwAttachmentFile
        ? {
            attachmentFileId: hwAttachmentFile.id,
            attachmentFileName: hwAttachmentFile.fileName,
            attachmentMimeType: hwAttachmentFile.mimeType,
            attachmentSizeBytes: hwAttachmentFile.sizeBytes,
          }
        : {}),
    });
    setHwTitle('');
    setHwDesc('');
    setHwAttachmentFile(null);
  };

  const handleReviewSubmission = async (
    submissionId: string,
    status: HomeworkSubmissionStatus,
    existingGrade: number | null,
    existingFeedback?: string
  ) => {
    const draft = reviewDrafts[submissionId];
    const gradeRaw =
      draft?.grade !== undefined ? draft.grade : existingGrade !== null ? String(existingGrade) : '';
    const feedbackVal = draft?.feedback !== undefined ? draft.feedback : existingFeedback || '';
    const parsedGrade =
      gradeRaw.trim() === '' ? null : Math.min(100, Math.max(0, Math.round(Number(gradeRaw))));

    if (gradeRaw.trim() !== '' && Number.isNaN(Number(gradeRaw))) {
      showToast(
        tr(lang, 'Qiymət düzgün ədəd olmalıdır (0–100).', 'Оценка должна быть числом (0–100).', 'Grade must be a valid number (0–100).'),
        'error'
      );
      return;
    }

    setReviewDrafts((prev) => ({
      ...prev,
      [submissionId]: { grade: gradeRaw, feedback: feedbackVal, saving: true },
    }));
    await reviewHomeworkSubmission({
      submissionId,
      status,
      grade: parsedGrade,
      teacherFeedback: feedbackVal.trim() || undefined,
    });
    setReviewDrafts((prev) => ({
      ...prev,
      [submissionId]: { grade: gradeRaw, feedback: feedbackVal, saving: false },
    }));
  };

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!exTitle.trim()) return;
    addExam({
      classId: selectedClassId,
      subject: selectedSubject,
      type: exType,
      title: exTitle.trim(),
      date: exDate,
      time: exTime,
      room: exRoom.trim() || '204',
      topics:
        exTopics.trim() ||
        tr(lang, 'Cari bölmə üzrə ümumiləşdirici tapşırıqlar', 'Обобщающие задания по текущему разделу', 'Review tasks for the current unit'),
    });
    setExTitle('');
    setExTopics('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-5">
        <form
          onSubmit={handleCreateHomework}
          className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold">
            {tr(lang, 'Yeni ev tapşırığı təyin et', 'Назначить домашнее задание', 'Assign new homework')}
          </h2>
          <div>
            <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
              {tr(lang, 'Tapşırığın adı', 'Название задания', 'Assignment title')}
            </label>
            <input
              type="text"
              required
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              placeholder={tr(lang, 'Məs: kvadrat tənliklər üzrə məşq', 'Напр.: упражнения по квадратным уравнениям', 'e.g. quadratic equations practice')}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
              {tr(lang, 'Son təhvil tarixi', 'Срок сдачи', 'Due date')}
            </label>
            <input
              type="date"
              required
              value={hwDue}
              onChange={(e) => setHwDue(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
              {tr(lang, 'Ətraflı izah', 'Подробное описание', 'Detailed instructions')}
            </label>
            <textarea
              rows={3}
              value={hwDesc}
              onChange={(e) => setHwDesc(e.target.value)}
              placeholder={tr(lang, 'Dərslik səhifəsi və tapşırıq nömrələri...', 'Страница учебника и номера задач...', 'Textbook page and exercise numbers...')}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hwRequiresFile}
                onChange={(e) => setHwRequiresFile(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span className="text-xs text-slate-700 dark:text-slate-200">
                <span className="font-semibold block">
                  {tr(lang, 'Şagirdlərdən fayl yükləməli təhvil tələb et', 'Требовать загрузку файла от учеников', 'Require students to upload a file submission')}
                </span>
                <span className="text-xs text-[#7A8296] dark:text-slate-300">
                  {tr(lang, 'PDF, DOCX, PPTX, ZIP və ya şəkil (maks. 200 MB) yüklənə bilər.', 'Можно загрузить PDF, DOCX, PPTX, ZIP или фото (макс. 200 МБ).', 'PDF, DOCX, PPTX, ZIP, or images (max 200 MB) can be uploaded.')}
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 text-xs font-semibold text-[#5B6CF9] dark:text-blue-300 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors">
                <Paperclip className="w-3.5 h-3.5" />
                <span>
                  {hwAttachmentUploading
                    ? tr(lang, 'Fayl yüklənir...', 'Загрузка...', 'Uploading...')
                    : tr(lang, 'Tapşırıq faylı əlavə et (istəyə bağlı, maks. 200 MB)', 'Прикрепить файл к заданию (макс. 200 МБ)', 'Attach reference file (optional, max 200 MB)')}
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.zip,.png,.jpg,.jpeg,.webp"
                  onChange={handleHomeworkAttachmentSelect}
                  disabled={hwAttachmentUploading}
                  className="hidden"
                />
              </label>
              {hwAttachmentFile && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200">
                  <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span className="truncate max-w-[180px]">{hwAttachmentFile.fileName}</span>
                  <button
                    type="button"
                    onClick={() => setHwAttachmentFile(null)}
                    className="text-slate-400 hover:text-rose-500"
                    aria-label={tr(lang, 'Faylı sil', 'Удалить файл', 'Remove file')}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
            </div>
          </div>
          <button
            type="submit"
            disabled={hwAttachmentUploading}
            className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white font-semibold text-sm disabled:opacity-60"
          >
            {tr(lang, 'Tapşırığı əlavə et', 'Добавить задание', 'Add assignment')}
          </button>
        </form>

        <form
          onSubmit={handleCreateExam}
          className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold">
            {tr(lang, 'Yeni KSQ / BSQ imtahanı təyin et', 'Назначить экзамен МСО / БСО', 'Schedule KSQ / BSQ exam')}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                {tr(lang, 'İmtahan növü', 'Тип экзамена', 'Exam type')}
              </label>
              <select
                value={exType}
                onChange={(e) => setExType(e.target.value as 'KSQ' | 'BSQ')}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
              >
                <option value="KSQ">{tr(lang, 'KSQ (Kiçik summativ)', 'МСО (Малое суммативное)', 'KSQ (Minor summative)')}</option>
                <option value="BSQ">{tr(lang, 'BSQ (Böyük summativ)', 'БСО (Большое суммативное)', 'BSQ (Major summative)')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                {tr(lang, 'Otaq nömrəsi', 'Номер кабинета', 'Room number')}
              </label>
              <input
                type="text"
                value={exRoom}
                onChange={(e) => setExRoom(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
              {tr(lang, 'İmtahan başlığı', 'Название экзамена', 'Exam title')}
            </label>
            <input
              type="text"
              required
              value={exTitle}
              onChange={(e) => setExTitle(e.target.value)}
              placeholder={tr(lang, 'Məs: KSQ №5 — Həndəsi silsilə', 'Напр.: МСО №5 — Геометрическая прогрессия', 'e.g. KSQ #5 — geometric progression')}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                {tr(lang, 'Tarix', 'Дата', 'Date')}
              </label>
              <input
                type="date"
                required
                value={exDate}
                onChange={(e) => setExDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
                {tr(lang, 'Saat', 'Время', 'Time')}
              </label>
              <input
                type="time"
                required
                value={exTime}
                onChange={(e) => setExTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#7A8296] dark:text-slate-300 mb-1">
              {tr(lang, 'Əhatə olunan mövzular', 'Охватываемые темы', 'Covered topics')}
            </label>
            <input
              type="text"
              value={exTopics}
              onChange={(e) => setExTopics(e.target.value)}
              placeholder={tr(lang, 'Mövzu adları...', 'Темы экзамена...', 'Topic names...')}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm"
          >
            {tr(lang, 'İmtahanı təyin et', 'Назначить экзамен', 'Schedule exam')}
          </button>
        </form>
      </div>

      <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg">
              {tr(lang, 'Ev tapşırıqları və KSQ/BSQ cədvəli', 'Домашние задания и экзамены МСО/БСО', 'Homework & KSQ/BSQ exams')}
            </h2>
            <p className="text-xs text-[#7A8296] dark:text-slate-300">
              {tr(lang, 'Seçilmiş sinfin aktiv tapşırıq və imtahanları.', 'Активные задания и экзамены выбранного класса.', 'Active assignments and exams for the selected class.')}
            </p>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={taskSearch}
              onChange={(e) => setTaskSearch(e.target.value)}
              placeholder={tr(lang, 'Tapşırıq və ya imtahan...', 'Задание или экзамен...', 'Task or exam...')}
              className="pl-8 pr-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs w-56"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-5">
          <div className="@4xl:col-span-7 space-y-2.5">
            <div className="text-xs font-semibold text-[#7A8296] tracking-wider">
              {tr(lang, 'Ev tapşırıqları və təhvil yoxlanışı', 'Домашние задания и проверка работ', 'Homework & submission review')} ({classHomeworks.length})
            </div>
            {classHomeworks.length === 0 ? (
              <p className="text-xs text-[#7A8296] py-4">
                {tr(lang, 'Bu sinif üçün tapşırıq tapılmadı.', 'Для этого класса заданий не найдено.', 'No assignments found for this class.')}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-[#28324A] rounded-lg">
                {classHomeworks.map((hw) => {
                  const subs = state.homeworkSubmissions.filter((s) => s.homeworkId === hw.id);
                  const pendingReviewCount = subs.filter((s) => s.status === 'Təhvil verilib').length;
                  const isExpanded = expandedHomeworkId === hw.id;
                  return (
                    <div key={hw.id} className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A8296]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                            {localizeSubject(hw.subject, lang)}
                          </span>
                          {hw.requiresFileSubmission && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/10 text-[#5B6CF9] dark:text-blue-300 font-semibold text-xs">
                              <Upload className="w-3 h-3" />
                              <span>{tr(lang, 'Fayl təhvili', 'С файлом', 'File upload')}</span>
                            </span>
                          )}
                        </div>
                        <span className="tabular-nums">
                          {tr(lang, 'Son tarix:', 'Срок:', 'Due:')} {hw.dueDate}
                        </span>
                      </div>
                      <div className="font-semibold text-sm text-[#1F2430] dark:text-white">
                        {hw.title}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#7A8296]">
                          <span>
                            {tr(lang, 'Tamamlayıb:', 'Выполнили:', 'Completed by:')}{' '}
                            <span className="font-semibold">{hw.completedByStudentIds.length}</span>{' '}
                            {tr(lang, 'şagird', 'уч.', 'students')}
                          </span>
                          {hw.attachmentFileId && (
                            <button
                              type="button"
                              onClick={() =>
                                downloadProtectedFile(
                                  hw.attachmentFileId!,
                                  hw.attachmentFileName || 'tapsiriq'
                                )
                              }
                              className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 hover:underline font-medium"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span className="truncate max-w-[160px]">{hw.attachmentFileName}</span>
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedHomeworkId(isExpanded ? null : hw.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            pendingReviewCount > 0
                              ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25'
                              : 'border border-[#E8ECF5] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {tr(lang, 'Təhvilləri yoxla', 'Проверить работы', 'Review submissions')} ({subs.length})
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-[#28324A] space-y-3">
                          {subs.length === 0 ? (
                            <div className="text-xs text-[#7A8296] py-2">
                              {tr(lang, 'Hələ heç bir şagird bu tapşırıq üzrə fayl təhvil verməyib.', 'Пока никто из учеников не загрузил файл по этому заданию.', 'No student has uploaded a file submission for this assignment yet.')}
                            </div>
                          ) : (
                            subs.map((sub) => {
                              const draft = reviewDrafts[sub.id];
                              const gradeVal =
                                draft?.grade !== undefined
                                  ? draft.grade
                                  : sub.grade !== null && sub.grade !== undefined
                                  ? String(sub.grade)
                                  : '';
                              const feedbackVal =
                                draft?.feedback !== undefined
                                  ? draft.feedback
                                  : sub.teacherFeedback || '';

                              return (
                                <div
                                  key={sub.id}
                                  className="rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 p-3.5 space-y-2.5"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <div className="font-semibold text-xs text-[#1F2430] dark:text-white">
                                        {sub.studentName}
                                      </div>
                                      <div className="text-xs text-[#7A8296] dark:text-slate-400">
                                        {sub.submittedAt}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {sub.grade !== null && sub.grade !== undefined && (
                                        <span className="px-2 py-0.5 rounded-md bg-blue-500/12 text-[#5B6CF9] dark:text-blue-300 font-bold text-xs">
                                          {sub.grade}/100
                                        </span>
                                      )}
                                      <span
                                        className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                                          sub.status === 'Yoxlanılıb'
                                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                            : sub.status === 'Yenidən işlənməli'
                                            ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                            : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                                        }`}
                                      >
                                        <span>{localizeStatus(sub.status, lang)}</span>
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => downloadProtectedFile(sub.fileId, sub.fileName)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#1E273B] border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold text-[#5B6CF9] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-slate-800"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span className="truncate max-w-[200px]">{sub.fileName}</span>
                                      <span className="text-xs text-[#7A8296] dark:text-slate-400">
                                        (
                                        {sub.sizeBytes >= 1024 * 1024
                                          ? `${(sub.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                                          : `${Math.max(1, Math.round(sub.sizeBytes / 1024))} KB`}
                                        )
                                      </span>
                                    </button>
                                  </div>

                                  {sub.studentNote && (
                                    <div className="text-xs text-[#7A8296] dark:text-slate-300 bg-white dark:bg-[#1E273B] rounded-lg px-3 py-2 border border-slate-100 dark:border-[#28324A]">
                                      <span className="font-semibold text-slate-400">
                                        {tr(lang, 'Şagird qeydi:', 'Заметка ученика:', 'Student note:')}{' '}
                                      </span>
                                      {sub.studentNote}
                                    </div>
                                  )}

                                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                                    <div className="sm:col-span-3">
                                      <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={gradeVal}
                                        onChange={(e) =>
                                          setReviewDrafts((prev) => ({
                                            ...prev,
                                            [sub.id]: {
                                              grade: e.target.value,
                                              feedback: feedbackVal,
                                            },
                                          }))
                                        }
                                        placeholder={tr(lang, 'Bal (0-100)', 'Балл (0-100)', 'Score (0-100)')}
                                        className="w-full px-2.5 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                                      />
                                    </div>
                                    <div className="sm:col-span-9">
                                      <input
                                        type="text"
                                        value={feedbackVal}
                                        onChange={(e) =>
                                          setReviewDrafts((prev) => ({
                                            ...prev,
                                            [sub.id]: {
                                              grade: gradeVal,
                                              feedback: e.target.value,
                                            },
                                          }))
                                        }
                                        placeholder={tr(lang, 'Müəllim rəyi / qeydi...', 'Комментарий учителя...', 'Teacher feedback...')}
                                        className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                                      />
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={draft?.saving}
                                      onClick={() =>
                                        handleReviewSubmission(
                                          sub.id,
                                          'Yoxlanılıb',
                                          sub.grade ?? null,
                                          sub.teacherFeedback
                                        )
                                      }
                                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
                                    >
                                      {tr(lang, 'Yoxlanıldı — təsdiqlə', 'Проверено — принять', 'Approve & grade')}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={draft?.saving}
                                      onClick={() =>
                                        handleReviewSubmission(
                                          sub.id,
                                          'Yenidən işlənməli',
                                          sub.grade ?? null,
                                          sub.teacherFeedback
                                        )
                                      }
                                      className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold disabled:opacity-60"
                                    >
                                      {tr(lang, 'Yenidən işlənməli', 'На доработку', 'Needs revision')}
                                    </button>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="@4xl:col-span-5 space-y-2.5">
            <div className="text-xs font-semibold text-[#7A8296] tracking-wider">
              {tr(lang, 'KSQ / BSQ cədvəli', 'Расписание МСО / БСО', 'KSQ / BSQ schedule')} ({classExams.length})
            </div>
            {classExams.length === 0 ? (
              <p className="text-xs text-[#7A8296] py-4">
                {tr(lang, 'Bu sinif üçün planlanmış imtahan yoxdur.', 'Для этого класса экзамены не запланированы.', 'No exams scheduled for this class.')}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-[#28324A] rounded-lg">
                {classExams.map((ex) => (
                  <div key={ex.id} className="p-3.5 flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {ex.type} · {localizeSubject(ex.subject, lang)}
                      </div>
                      <div className="font-semibold text-sm">{ex.title}</div>
                      <div className="text-xs text-[#7A8296] tabular-nums">
                        {ex.date} · {ex.time} · {tr(lang, 'Otaq', 'Каб.', 'Room')} {ex.room}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteExam(ex.id)}
                      title={tr(lang, 'İmtahanı sil', 'Удалить экзамен', 'Delete exam')}
                      className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
