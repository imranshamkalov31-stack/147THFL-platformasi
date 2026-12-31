import React, { useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  FileCheck,
  FileText,
  FileUp,
  PenLine,
  Plus,
  Radio,
  ShieldCheck,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  AssessmentQuizType,
  OnlineQuiz,
  QuizQuestion,
  QuizQuestionType,
} from '../../types/school';
import { ProctoringLiveMonitor } from '../proctoring/ProctoringLiveMonitor';
import { sanitizePlainText } from '../../utils/sanitize';
import { localizeSubject, tr } from '../../i18n/localize';
import { useSchool } from '../../context/SchoolContext';
import { createEmptyQuestion } from './quizHelpers';

interface TeacherQuizBuilderPanelProps {
  onInspectAttempt: (quiz: OnlineQuiz, attemptId: string | null) => void;
}

export const TeacherQuizBuilderPanel: React.FC<TeacherQuizBuilderPanelProps> = ({
  onInspectAttempt,
}) => {
  const {
    state,
    currentUser,
    createOnlineQuiz,
    parseQuizDocx,
    downloadProtectedFile,
    showToast,
    lang,
    t,
  } = useSchool();

  const [teacherTab, setTeacherTab] = useState<'create' | 'manage' | 'live'>('create');
  const [title, setTitle] = useState('');
  const [classId, setClassId] = useState(state.classes[0]?.id || '10A_Az');
  const [subject, setSubject] = useState(currentUser?.subject || 'Riyaziyyat');
  const [duration, setDuration] = useState(15);
  const [assessmentType, setAssessmentType] = useState<AssessmentQuizType>('KSQ');
  const [kioskRequired, setKioskRequired] = useState(true);
  const [proctoringMode, setProctoringMode] = useState<'light' | 'video'>('light');
  const [syncToJournal, setSyncToJournal] = useState(true);
  const [accessPin, setAccessPin] = useState('');
  const [questionsDraft, setQuestionsDraft] = useState<QuizQuestion[]>([
    createEmptyQuestion('mcq'),
  ]);
  const [docxUploading, setDocxUploading] = useState(false);
  const [docxWarnings, setDocxWarnings] = useState<string[]>([]);
  const [attachedDocx, setAttachedDocx] = useState<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  } | null>(null);
  const docxInputRef = useRef<HTMLInputElement | null>(null);

  const addQuestionDraft = (type: QuizQuestionType = 'mcq') => {
    setQuestionsDraft((prev) => [...prev, createEmptyQuestion(type, `_${prev.length}`)]);
  };

  const switchQuestionType = (qIdx: number, nextType: QuizQuestionType) => {
    setQuestionsDraft((prev) =>
      prev.map((item, idx) => {
        if (idx !== qIdx) return item;
        if ((item.type || 'mcq') === nextType) return item;
        if (nextType === 'open') {
          return {
            ...item,
            type: 'open',
            options: [],
            correctIndex: -1,
            expectedAnswer: item.expectedAnswer || '',
          };
        }
        return {
          ...item,
          type: 'mcq',
          options: item.options.length >= 2 ? item.options : ['', '', '', ''],
          correctIndex: item.correctIndex >= 0 ? item.correctIndex : 0,
        };
      })
    );
  };

  const handleDocxFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setDocxUploading(true);
    setDocxWarnings([]);
    const res = await parseQuizDocx(file);
    setDocxUploading(false);

    if (!res.ok) return;

    if (res.uploadedFile) {
      setAttachedDocx(res.uploadedFile);
    }
    const isPdf = file.name.toLowerCase().endsWith('.pdf');
    if (!title.trim()) {
      const baseName = file.name.replace(/\.(docx|pdf)$/i, '').replace(/[_-]+/g, ' ').trim();
      if (baseName) setTitle(baseName.slice(0, 120));
    }

    if (res.questions && res.questions.length > 0) {
      setQuestionsDraft(
        res.questions.map((q, idx) => ({
          ...q,
          id: q.id || `qd_doc_${Date.now()}_${idx}`,
          type: q.type === 'open' ? 'open' : 'mcq',
          options: q.type === 'open' ? [] : q.options,
          points: q.points ?? 1,
        }))
      );
      showToast(
        isPdf
          ? tr(
              lang,
              `${res.questions.length} sual PDF faylından avtomatik çıxarıldı`,
              `Из файла PDF автоматически извлечено вопросов: ${res.questions.length}`,
              `${res.questions.length} questions automatically extracted from PDF`
            )
          : tr(
              lang,
              `${res.questions.length} sual Word (.docx) faylından avtomatik çıxarıldı`,
              `Из файла Word (.docx) автоматически извлечено вопросов: ${res.questions.length}`,
              `${res.questions.length} questions automatically extracted from Word (.docx)`
            ),
        'success'
      );
    } else {
      const fallbackText = res.rawTextPreview
        ? res.rawTextPreview.slice(0, 800)
        : tr(
            lang,
            `${file.name} faylındakı tapşırıqları yerinə yetirin və cavabınızı yazın.`,
            `Выполните задания из файла ${file.name} и запишите ответ.`,
            `Complete the tasks in ${file.name} and write your answer.`
          );
      setQuestionsDraft([
        {
          id: `qd_docx_open_${Date.now()}`,
          type: 'open',
          text: fallbackText,
          options: [],
          correctIndex: -1,
          expectedAnswer: '',
          points: 10,
          explanation: '',
        },
      ]);
      showToast(
        tr(
          lang,
          'Fayl əlavə olundu. Mətn açıq sual kimi yerləşdirildi.',
          'Файл прикреплён. Текст добавлен как открытый вопрос.',
          'File attached. Text added as an open question.'
        ),
        'info'
      );
    }
    if (res.warnings && res.warnings.length > 0) {
      setDocxWarnings(res.warnings);
    }
  };

  const handlePublishQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizePlainText(title, { maxLength: 180 });
    const cleanSubject = sanitizePlainText(subject, { maxLength: 80 });
    const validQuestions = questionsDraft
      .map((q) => {
        const qType: QuizQuestionType = q.type === 'open' ? 'open' : 'mcq';
        const pts = Math.min(20, Math.max(1, Number(q.points) || 1));
        const cleanText = sanitizePlainText(q.text, { maxLength: 1000, multiline: true });
        const cleanExp = q.explanation
          ? sanitizePlainText(q.explanation, { maxLength: 600, multiline: true })
          : undefined;
        if (qType === 'open') {
          return {
            ...q,
            type: 'open' as const,
            text: cleanText,
            options: [],
            correctIndex: -1,
            expectedAnswer: q.expectedAnswer
              ? sanitizePlainText(q.expectedAnswer, { maxLength: 1000, multiline: true })
              : undefined,
            points: pts,
            explanation: cleanExp,
          };
        }
        return {
          ...q,
          type: 'mcq' as const,
          text: cleanText,
          options: q.options.map((o) => sanitizePlainText(o, { maxLength: 300 })),
          points: pts,
          explanation: cleanExp,
        };
      })
      .filter(
        (q) =>
          Boolean(q.text) &&
          (q.type === 'open' || (q.options.length >= 2 && q.options.every((o) => o !== '')))
      );

    if (!cleanTitle || !cleanSubject || validQuestions.length === 0) {
      showToast(
        tr(
          lang,
          'Test adı, fənn və ən azı bir sual daxil edin.',
          'Укажите название теста, предмет и хотя бы один вопрос.',
          'Enter a quiz title, subject, and at least one question.'
        ),
        'warning'
      );
      return;
    }

    const cleanPin = sanitizePlainText(accessPin, { maxLength: 8 });
    createOnlineQuiz({
      title: cleanTitle,
      subject: cleanSubject,
      classId,
      durationMinutes: duration,
      assessmentType,
      kioskRequired: Boolean(kioskRequired),
      proctoringMode: kioskRequired ? proctoringMode : 'light',
      proctoringRequired: Boolean(kioskRequired && proctoringMode === 'video'),
      accessPin: kioskRequired && cleanPin ? cleanPin : undefined,
      hasAccessPin: Boolean(kioskRequired && cleanPin),
      syncToJournal: Boolean(kioskRequired && assessmentType !== 'Practice' && syncToJournal),
      attachmentFileId: attachedDocx?.id,
      attachmentFileName: attachedDocx?.fileName,
      attachmentMimeType: attachedDocx?.mimeType,
      attachmentSizeBytes: attachedDocx?.sizeBytes,
      createdByTeacherId: currentUser?.id || '',
      createdByName: currentUser?.fullName || tr(lang, 'Müəllim', 'Учитель', 'Teacher'),
      questions: validQuestions,
    });

    setTitle('');
    setAccessPin('');
    setAttachedDocx(null);
    setDocxWarnings([]);
    setQuestionsDraft([createEmptyQuestion('mcq')]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">{t('quizTeacherTitle')}</h1>
          <p className="text-sm text-[#7A8296] dark:text-slate-400">{t('quizTeacherSub')}</p>
        </div>
        <div className="grid grid-cols-1 sm:inline-flex sm:flex-wrap w-full sm:w-auto rounded-2xl border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] p-1 gap-1">
          <button
            type="button"
            onClick={() => setTeacherTab('create')}
            className={`w-full sm:w-auto justify-center px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-semibold transition-colors ${
              teacherTab === 'create'
                ? 'bg-[#5B6CF9] text-white'
                : 'text-[#7A8296] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tr(lang, 'Yeni test hazırla', 'Создать новый тест', 'Create new quiz')}
          </button>
          <button
            type="button"
            onClick={() => setTeacherTab('manage')}
            className={`w-full sm:w-auto justify-center px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-semibold transition-colors ${
              teacherTab === 'manage'
                ? 'bg-[#5B6CF9] text-white'
                : 'text-[#7A8296] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tr(lang, 'Mövcud testlər', 'Тесты и результаты', 'Quizzes & results')} ({state.quizzes.length})
          </button>
          <button
            type="button"
            onClick={() => setTeacherTab('live')}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-semibold transition-colors ${
              teacherTab === 'live'
                ? 'bg-rose-600 text-white'
                : 'text-[#7A8296] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{tr(lang, 'Canlı proktorinq', 'Онлайн-прокторинг', 'Live proctoring')}</span>
          </button>
        </div>
      </div>

      {teacherTab === 'live' ? (
        <ProctoringLiveMonitor />
      ) : (
        <div
          className={
            teacherTab === 'create'
              ? 'space-y-5'
              : 'grid grid-cols-1 @3xl:grid-cols-2 gap-5 items-start'
          }
        >
          {/* Quiz & KSQ/BSQ Builder Form */}
          <form
            onSubmit={handlePublishQuiz}
            className={`${
              teacherTab === 'create' ? 'block' : 'hidden'
            } rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 sm:p-6 space-y-5`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold">{t('quizCreateTitle')}</h2>
              <div>
                <input
                  ref={docxInputRef}
                  type="file"
                  accept=".docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
                  onChange={handleDocxFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={docxUploading}
                  onClick={() => docxInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 hover:border-[#2563EB] text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  <FileUp className="w-4 h-4 text-[#2563EB]" />
                  <span>
                    {docxUploading
                      ? tr(lang, 'Fayl oxunur...', 'Чтение файла...', 'Reading file...')
                      : tr(
                          lang,
                          'Word / PDF yüklə (Test / KSQ / BSQ)',
                          'Загрузить Word / PDF',
                          'Import Word / PDF'
                        )}
                  </span>
                </button>
              </div>
            </div>

            {attachedDocx && (
              <div className="rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <span className="font-semibold truncate text-[#1F2430] dark:text-white">
                    {attachedDocx.fileName}
                  </span>
                  <span className="text-[#7A8296] tabular-nums shrink-0">
                    (
                    {attachedDocx.sizeBytes >= 1024 * 1024
                      ? `${(attachedDocx.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
                      : `${Math.max(1, Math.round(attachedDocx.sizeBytes / 1024))} KB`}
                    )
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAttachedDocx(null);
                    setDocxWarnings([]);
                  }}
                  className="text-[#7A8296] hover:text-rose-600 p-1"
                  aria-label="Remove attached Word file"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {docxWarnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                {docxWarnings.join(' ')}
              </div>
            )}

            {/* Assessment Type Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#1F2430] dark:text-white">
                {t('kioskAssessmentTypeLabel')}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      type: 'Practice' as const,
                      label: tr(
                        lang,
                        'Özünüqiymətləndirmə (Məşq testi)',
                        'Самооценивание (Тренировочный тест)',
                        'Self-assessment (Practice test)'
                      ),
                      Icon: BookOpen,
                      activeClass:
                        'bg-[#5B6CF9] dark:bg-[#2563EB] border-[#5B6CF9] dark:border-[#2563EB] text-white shadow-sm',
                      iconActiveClass: 'bg-white/15 text-white',
                      iconIdleClass: 'bg-slate-100 dark:bg-slate-800 text-[#7A8296] dark:text-slate-300',
                    },
                    {
                      type: 'KSQ' as const,
                      label: tr(
                        lang,
                        'KSQ (Kiçik Summativ Qiymətləndirmə)',
                        'KSQ (Малое суммативное оценивание)',
                        'KSQ (Minor Summative Assessment)'
                      ),
                      Icon: FileCheck,
                      activeClass:
                        'bg-[#5B6CF9] dark:bg-[#2563EB] border-[#5B6CF9] dark:border-[#2563EB] text-white shadow-sm',
                      iconActiveClass: 'bg-white/15 text-white',
                      iconIdleClass: 'bg-blue-50 dark:bg-blue-950/50 text-[#5B6CF9] dark:text-blue-300',
                    },
                    {
                      type: 'BSQ' as const,
                      label: tr(
                        lang,
                        'BSQ (Böyük Summativ Qiymətləndirmə)',
                        'BSQ (Большое суммативное оценивание)',
                        'BSQ (Major Summative Assessment)'
                      ),
                      Icon: Award,
                      activeClass:
                        'bg-[#5B6CF9] dark:bg-[#2563EB] border-[#5B6CF9] dark:border-[#2563EB] text-white shadow-sm',
                      iconActiveClass: 'bg-white/15 text-white',
                      iconIdleClass: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300',
                    },
                  ]
                ).map(({ type, label, Icon, activeClass, iconActiveClass, iconIdleClass }) => {
                  const isActive = assessmentType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setAssessmentType(type);
                        if (type === 'BSQ') {
                          setKioskRequired(true);
                          setProctoringMode('video');
                          setSyncToJournal(true);
                        } else if (type === 'KSQ') {
                          setKioskRequired(true);
                          setProctoringMode('light');
                          setSyncToJournal(true);
                        } else {
                          setProctoringMode('light');
                        }
                      }}
                      className={`group flex flex-col items-start gap-2.5 p-3.5 rounded-lg border text-left transition-all ${
                        isActive
                          ? activeClass
                          : 'border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B]/80 text-slate-700 dark:text-slate-200 hover:border-[#2563EB]/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            isActive ? iconActiveClass : iconIdleClass
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'border-white/80 bg-white text-[#5B6CF9]'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {isActive && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </span>
                      </div>
                      <span className="text-xs font-bold leading-snug">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Test / imtahan adı', 'Название теста / экзамена', 'Quiz / exam title')}
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={tr(
                    lang,
                    'Məs: KSQ №5 — Loqarifmik funksiyalar',
                    'Напр.: KSQ №5 — Логарифмические функции',
                    'e.g., KSQ #5 — Logarithmic functions'
                  )}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {tr(lang, 'Sinif', 'Класс', 'Class')}
                </label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm font-semibold"
                >
                  {state.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('transcriptSubject')}</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('quizMinuteWord')}</label>
                <input
                  type="number"
                  min={2}
                  max={180}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            {/* Secure Exam Controls */}
            <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950/70 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={kioskRequired}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setKioskRequired(next);
                      if (!next) setProctoringMode('light');
                    }}
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 dark:border-slate-600 text-[#5B6CF9] focus:ring-[#2563EB] accent-[#5B6CF9]"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#1F2430] dark:text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#5B6CF9] dark:text-blue-400" />
                      {t('kioskRequireToggle')}
                    </span>
                    <p className="text-xs text-[#7A8296] dark:text-slate-300 mt-0.5">
                      {tr(
                        lang,
                        'Tam ekran və pəncərədən çıxış nəzarəti aktivdir.',
                        'Включён полноэкранный режим и контроль выхода из окна.',
                        'Fullscreen lock and window-exit tracking are active.'
                      )}
                    </p>
                  </div>
                </label>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                    kioskRequired
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-[#7A8296] dark:text-slate-300 border border-[#E8ECF5] dark:border-slate-700'
                  }`}
                >
                  {kioskRequired
                    ? tr(lang, 'Aktivdir', 'Активен', 'Active')
                    : tr(lang, 'Bağlıdır', 'Отключён', 'Disabled')}
                </span>
              </div>

              {kioskRequired && (
                <div className="pt-4 border-t border-[#E8ECF5] dark:border-[#28324A] space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {t('kioskPinLabel')}
                      </label>
                      <input
                        type="text"
                        maxLength={8}
                        value={accessPin}
                        onChange={(e) => setAccessPin(e.target.value)}
                        placeholder="••••"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs tracking-widest focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    {assessmentType !== 'Practice' && (
                      <div className="sm:pt-5">
                        <label className="flex items-start gap-2.5 text-xs font-medium cursor-pointer text-emerald-700 dark:text-emerald-300 leading-snug">
                          <input
                            type="checkbox"
                            checked={syncToJournal}
                            onChange={(e) => setSyncToJournal(e.target.checked)}
                            className="mt-0.5 accent-emerald-600"
                          />
                          <span>{t('kioskSyncJournalLabel')}</span>
                        </label>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#E8ECF5]/70 dark:border-[#28324A]/70 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#1F2430] dark:text-white">
                      <span>
                        {tr(
                          lang,
                          'İmtahan nəzarət rejimi',
                          'Режим контроля экзамена',
                          'Exam supervision mode'
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label
                        className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-all ${
                          proctoringMode === 'light'
                            ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-1 ring-emerald-500/20'
                            : 'border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="proctoringMode"
                          value="light"
                          checked={proctoringMode === 'light'}
                          onChange={() => setProctoringMode('light')}
                          className="sr-only"
                        />
                        <span
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            proctoringMode === 'light'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4" />
                        </span>
                        <div className="text-xs min-w-0">
                          <div className="font-bold text-[#1F2430] dark:text-white">
                            {tr(lang, 'Standart nəzarət', 'Стандартный контроль', 'Standard monitoring')}
                          </div>
                          <div className="text-xs leading-relaxed text-[#7A8296] dark:text-slate-300 mt-1">
                            {tr(
                              lang,
                              'Vaxt limiti və səhifədən çıxışa avtomatik nəzarət aktivdir. Kamera və səs qeydi aparılmır.',
                              'Активны ограничение времени и автоматический контроль выхода из окна. Запись камеры и звука не ведётся.',
                              'Time limit and automatic window-exit monitoring are active. No camera or audio recording is taken.'
                            )}
                          </div>
                        </div>
                      </label>
                      <label
                        className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-all ${
                          proctoringMode === 'video'
                            ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30 ring-1 ring-[#2563EB]/20'
                            : 'border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="proctoringMode"
                          value="video"
                          checked={proctoringMode === 'video'}
                          onChange={() => setProctoringMode('video')}
                          className="sr-only"
                        />
                        <span
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                            proctoringMode === 'video'
                              ? 'bg-[#5B6CF9] dark:bg-[#2563EB] text-white'
                              : 'bg-blue-50 dark:bg-blue-950/50 text-[#5B6CF9] dark:text-blue-400'
                          }`}
                        >
                          <Video className="w-4 h-4" />
                        </span>
                        <div className="text-xs min-w-0">
                          <div className="font-bold text-[#1F2430] dark:text-white">
                            {tr(
                              lang,
                              'Kamera və ekran nəzarəti',
                              'Контроль камеры и экрана',
                              'Camera & screen monitoring'
                            )}
                          </div>
                          <div className="text-xs leading-relaxed text-[#7A8296] dark:text-slate-300 mt-1">
                            {tr(
                              lang,
                              'Kamera, mikrofon və ekran paylaşımı aktiv olur; qeydlər arxivdə 30 gün saxlanılır.',
                              'Камера, микрофон и демонстрация экрана активны; записи хранятся в архиве 30 дней.',
                              'Camera, microphone, and screen sharing are active; recordings are stored for 30 days.'
                            )}
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#7A8296] dark:text-slate-300">
                  {tr(lang, 'Suallar', 'Вопросы', 'Questions')} ({questionsDraft.length})
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => addQuestionDraft('mcq')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{tr(lang, 'Qapalı sual', 'Закрытый вопрос', 'Add MCQ')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addQuestionDraft('open')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    <PenLine className="w-3.5 h-3.5" />
                    <span>{tr(lang, 'Açıq sual', 'Открытый вопрос', 'Add open question')}</span>
                  </button>
                </div>
              </div>

              {questionsDraft.map((qd, qIdx) => {
                const qType: QuizQuestionType = qd.type === 'open' ? 'open' : 'mcq';
                return (
                  <div
                    key={qd.id}
                    className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#2563EB]">#{qIdx + 1}</span>
                        <div className="inline-flex items-center p-0.5 rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B]">
                          <button
                            type="button"
                            onClick={() => switchQuestionType(qIdx, 'mcq')}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                              qType === 'mcq'
                                ? 'bg-[#5B6CF9] dark:bg-[#2563EB] text-white'
                                : 'text-[#7A8296] dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {tr(lang, 'Qapalı (A/B/C/D)', 'Тест', 'MCQ')}
                          </button>
                          <button
                            type="button"
                            onClick={() => switchQuestionType(qIdx, 'open')}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                              qType === 'open'
                                ? 'bg-emerald-600 text-white'
                                : 'text-[#7A8296] dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {tr(lang, 'Açıq sual', 'Открытый', 'Open')}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A8296] dark:text-slate-300">
                          <span>{tr(lang, 'Bal:', 'Балл:', 'Pts:')}</span>
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={qd.points ?? 1}
                            onChange={(e) => {
                              const pts = Math.min(20, Math.max(1, Number(e.target.value) || 1));
                              setQuestionsDraft((p) =>
                                p.map((item, i) => (i === qIdx ? { ...item, points: pts } : item))
                              );
                            }}
                            className="w-14 px-2 py-1 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs text-center"
                          />
                        </label>
                        {questionsDraft.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setQuestionsDraft((p) => p.filter((_, i) => i !== qIdx))
                            }
                            className="text-rose-500 hover:text-rose-600 p-1"
                            aria-label="Remove question"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {qType === 'open' ? (
                      <>
                        <textarea
                          rows={2}
                          required
                          value={qd.text}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestionsDraft((p) =>
                              p.map((item, i) => (i === qIdx ? { ...item, text: val } : item))
                            );
                          }}
                          placeholder={tr(
                            lang,
                            'Açıq sualın mətni (məs: Fotosintez prosesinin əsas mərhələlərini izah edin)...',
                            'Текст открытого вопроса...',
                            'Open-ended question prompt...'
                          )}
                          className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-sm"
                        />
                        <textarea
                          rows={2}
                          value={qd.expectedAnswer || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestionsDraft((p) =>
                              p.map((item, i) =>
                                i === qIdx ? { ...item, expectedAnswer: val } : item
                              )
                            );
                          }}
                          placeholder={tr(
                            lang,
                            'Nümunə cavab / qiymətləndirmə meyarı (istəyə bağlı)...',
                            'Эталонный ответ / критерий оценки (необяз.)...',
                            'Model answer / grading rubric (optional)...'
                          )}
                          className="w-full px-3 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                        />
                      </>
                    ) : (
                      <>
                        <input
                          type="text"
                          required
                          value={qd.text}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuestionsDraft((p) =>
                              p.map((item, i) => (i === qIdx ? { ...item, text: val } : item))
                            );
                          }}
                          placeholder={tr(lang, 'Sualın mətni...', 'Текст вопроса...', 'Question prompt...')}
                          className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-sm"
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {qd.options.map((opt, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct_${qd.id}`}
                                checked={qd.correctIndex === oIdx}
                                onChange={() =>
                                  setQuestionsDraft((p) =>
                                    p.map((item, i) =>
                                      i === qIdx ? { ...item, correctIndex: oIdx } : item
                                    )
                                  )
                                }
                              />
                              <input
                                type="text"
                                required
                                value={opt}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setQuestionsDraft((p) =>
                                    p.map((item, i) => {
                                      if (i !== qIdx) return item;
                                      const opts = [...item.options];
                                      opts[oIdx] = val;
                                      return { ...item, options: opts };
                                    })
                                  );
                                }}
                                placeholder={`${['A', 'B', 'C', 'D', 'E', 'F'][oIdx] || oIdx + 1}`}
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                              />
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    <input
                      type="text"
                      value={qd.explanation || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuestionsDraft((p) =>
                          p.map((item, i) =>
                            i === qIdx ? { ...item, explanation: val } : item
                          )
                        );
                      }}
                      placeholder={t('quizExplanationPrefix')}
                      className="w-full px-3 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs"
                    />
                  </div>
                );
              })}
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-sm font-semibold"
            >
              {t('quizPublishBtn')}
            </button>
          </form>

          {/* Published Tests & Results */}
          <div className={`${teacherTab === 'manage' ? 'contents' : 'hidden'}`}>
            <div className="rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3">
              <h2 className="font-display font-bold text-base">
                {t('quizExistingTitle')} ({state.quizzes.length})
              </h2>
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1 custom-scrollbar">
                {state.quizzes.map((qz) => {
                  const cls = state.classes.find((c) => c.id === qz.classId)?.name;
                  const attempts = state.quizAttempts.filter((a) => a.quizId === qz.id);
                  const pendingCount = attempts.filter((a) => a.pendingManualReview).length;
                  const kind = qz.assessmentType || 'Practice';
                  const openCount = qz.questions.filter((q) => q.type === 'open').length;
                  return (
                    <div
                      key={qz.id}
                      className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span className="text-[#2563EB]">
                          {cls} · {localizeSubject(qz.subject, lang)} · {qz.questions.length}{' '}
                          {t('quizQuestionWord')}
                          {openCount > 0 ? ` (${openCount} ${tr(lang, 'açıq', 'откр.', 'open')})` : ''}
                        </span>
                        <span className="text-xs text-[#7A8296] dark:text-slate-300">
                          {kind}
                          {qz.accessPin ? ` · PIN: ${qz.accessPin}` : ''}
                        </span>
                      </div>
                      <div className="font-semibold text-sm">{qz.title}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="text-xs text-[#7A8296] dark:text-slate-300 tabular-nums">
                          {attempts.length} {tr(lang, 'cavab', 'ответов', 'attempts')} ·{' '}
                          {qz.durationMinutes} {t('quizMinuteWord')}
                          {pendingCount > 0 && (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              {' '}
                              · {pendingCount} {tr(lang, 'gözləyir', 'ожидает', 'pending')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {qz.attachmentFileId && qz.attachmentFileName && (
                            <button
                              type="button"
                              onClick={() =>
                                void downloadProtectedFile(
                                  qz.attachmentFileId!,
                                  qz.attachmentFileName!
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Download className="w-3 h-3" />
                              <span>DOCX</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onInspectAttempt(qz, attempts[0]?.id || null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold hover:opacity-95"
                          >
                            <Eye className="w-3 h-3" />
                            <span>
                              {tr(lang, 'Şagirdlərə bax', 'Проверить работы', 'View attempts')} (
                              {attempts.length})
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3">
              <h2 className="font-display font-bold text-base">
                {t('quizRecentResults')} ({state.quizAttempts.length})
              </h2>
              {state.quizAttempts.length === 0 ? (
                <p className="text-xs text-[#7A8296]">—</p>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
                  {state.quizAttempts.map((att) => {
                    const qz = state.quizzes.find((q) => q.id === att.quizId);
                    return (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2 text-xs py-2.5 border-b last:border-b-0 border-slate-100 dark:border-[#28324A]"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold truncate">
                            {att.studentName}{' '}
                            {att.assessmentType && att.assessmentType !== 'Practice' && (
                              <span className="text-[#2563EB]">({att.assessmentType})</span>
                            )}
                          </div>
                          <div className="text-[#7A8296] dark:text-slate-300 truncate">
                            {qz?.title}
                          </div>
                          <div className="text-xs text-[#7A8296] dark:text-slate-400 tabular-nums">
                            {att.completedAt}
                            {att.kioskUsed
                              ? ` · ${t('kioskFocusLossLabel')}: ${att.tabSwitchCount ?? 0}`
                              : ''}
                            {att.pendingManualReview
                              ? ` · ${tr(lang, 'Yoxlama gözləyir', 'Ждёт проверки', 'Needs grading')}`
                              : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`tabular-nums font-bold ${
                              att.pendingManualReview
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {att.percentage}% ({att.grade5})
                          </span>
                          {qz && (
                            <button
                              type="button"
                              onClick={() => onInspectAttempt(qz, att.id)}
                              className="px-2.5 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 hover:border-[#2563EB] text-xs font-semibold"
                            >
                              {att.pendingManualReview
                                ? tr(lang, 'Yoxla', 'Оценить', 'Grade')
                                : tr(lang, 'Bax', 'Открыть', 'View')}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
