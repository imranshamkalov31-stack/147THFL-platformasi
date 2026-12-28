import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Clock,
  Download,
  HardDrive,
  Mic,
  Monitor,
  Play,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ProctoringRecording, ProctoringViolationType } from '../../types/school';
import { localizeSubject, tr } from '../../i18n/localize';

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function violationLabel(type: ProctoringViolationType, lang: 'az' | 'ru' | 'en'): string {
  switch (type) {
    case 'tab_switch':
      return tr(lang, 'Pəncərə/vərəq dəyişdi', 'Смена вкладки', 'Tab switch');
    case 'fullscreen_exit':
      return tr(lang, 'Tam ekrandan çıxdı', 'Выход из полного экрана', 'Fullscreen exit');
    case 'camera_stopped':
      return tr(lang, 'Kamera dayandı', 'Камера отключена', 'Camera stopped');
    case 'mic_stopped':
      return tr(lang, 'Mikrofon dayandı', 'Микрофон отключён', 'Mic stopped');
    case 'screen_stopped':
      return tr(lang, 'Ekran paylaşımı dayandı', 'Экран остановлен', 'Screen stopped');
    case 'audio_spike':
      return tr(lang, 'Yüksək səs', 'Высокий шум', 'Audio spike');
    default:
      return type;
  }
}

export const ProctoringRecordingsPanel: React.FC = () => {
  const {
    state,
    currentUser,
    getBearerToken,
    fetchProtectedFileBlobUrl,
    downloadProtectedFile,
    deleteProctoringRecording,
    lang,
  } = useSchool();

  const [fetchedRecordings, setFetchedRecordings] = useState<ProctoringRecording[] | null>(null);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'KSQ' | 'BSQ' | 'Practice'>('ALL');
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  const [activeRec, setActiveRec] = useState<ProctoringRecording | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Fetch recordings from API on mount so Director always sees fresh archive
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const token = await getBearerToken();
        if (!token) return;
        const res = await fetch('/api/school/proctoring/recordings', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          recordings?: ProctoringRecording[];
        };
        if (mounted && Array.isArray(data.recordings)) {
          setFetchedRecordings(data.recordings);
        }
      } catch {
        // fallback to state.proctoringRecordings
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [getBearerToken]);

  // Merge live context updates with fetched archive
  const recordings = useMemo(() => {
    const map = new Map<string, ProctoringRecording>();
    (fetchedRecordings || []).forEach((r) => map.set(r.id, r));
    (state.proctoringRecordings || []).forEach((r) => map.set(r.id, r));
    return Array.from(map.values()).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }, [fetchedRecordings, state.proctoringRecordings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recordings.filter((r) => {
      if (classFilter !== 'ALL' && r.classId !== classFilter) return false;
      if (typeFilter !== 'ALL' && r.assessmentType !== typeFilter) return false;
      if (onlyFlagged && r.tabSwitchCount === 0 && r.violations.length === 0) return false;
      if (
        q &&
        !r.studentName.toLowerCase().includes(q) &&
        !r.quizTitle.toLowerCase().includes(q) &&
        !r.subject.toLowerCase().includes(q) &&
        !r.className.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [recordings, search, classFilter, typeFilter, onlyFlagged]);

  const totalSizeBytes = useMemo(
    () => recordings.reduce((sum, r) => sum + (r.sizeBytes || 0), 0),
    [recordings]
  );
  const flaggedTotal = useMemo(
    () => recordings.filter((r) => r.tabSwitchCount > 0 || r.violations.length > 0).length,
    [recordings]
  );

  const [videoMode, setVideoMode] = useState<'direct' | 'blob' | null>(null);
  const activeBlobUrlRef = React.useRef<string | null>(null);
  const activeRecIdRef = React.useRef<string | null>(null);
  activeRecIdRef.current = activeRec?.id ?? null;

  // Load protected video stream (?inline=1) — direct B2 presigned URL when available, fallback to authenticated Blob stream
  useEffect(() => {
    const revokeTrackedBlob = () => {
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }
    };

    if (!activeRec || activeRec.videoExpired) {
      revokeTrackedBlob();
      setVideoUrl(null);
      setVideoMode(null);
      setVideoLoading(false);
      setVideoError(
        activeRec?.videoExpired
          ? tr(
              lang,
              'Bu video fayl 30 gün tamam olduğu üçün təhlükəsiz arxivdən avtomatik silinib.',
              'Эта видеозапись была автоматически удалена из защищённого архива по истечении 30 дней.',
              'This video recording was automatically removed from the secure archive after 30 days.'
            )
          : ''
      );
      return;
    }

    let cancelled = false;
    revokeTrackedBlob();
    setVideoLoading(true);
    setVideoError('');
    setVideoUrl(null);
    setVideoMode(null);

    const loadBlobFallback = async () => {
      const res = await fetchProtectedFileBlobUrl(activeRec.fileId, { inline: true, forceProxy: true });
      if (cancelled) {
        if (res.url && res.url.startsWith('blob:')) URL.revokeObjectURL(res.url);
        return;
      }
      setVideoLoading(false);
      if (res.ok && res.url) {
        if (res.url.startsWith('blob:')) activeBlobUrlRef.current = res.url;
        setVideoMode('blob');
        setVideoUrl(res.url);
      } else {
        setVideoError(
          res.error ||
            tr(lang, 'Video qeyd açılmadı.', 'Не удалось загрузить видео.', 'Failed to load recording.')
        );
      }
    };

    const loadVideo = async () => {
      try {
        const token = await getBearerToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const streamRes = await fetch(
          `/api/school/files/${encodeURIComponent(activeRec.fileId)}?format=json`,
          { headers }
        );
        if (streamRes.ok) {
          const data = (await streamRes.json()) as {
            ok?: boolean;
            mode?: 'direct' | 'proxy';
            url?: string;
          };
          if (!cancelled && data.ok && data.mode === 'direct' && data.url) {
            setVideoMode('direct');
            setVideoUrl(data.url);
            setVideoLoading(false);
            return;
          }
        }
      } catch {
        // Fall through to authenticated blob stream
      }
      if (!cancelled) {
        await loadBlobFallback();
      }
    };

    void loadVideo();

    return () => {
      cancelled = true;
      revokeTrackedBlob();
    };
  }, [activeRec, fetchProtectedFileBlobUrl, getBearerToken, lang]);

  const handleVideoPlaybackError = () => {
    if (!activeRec || videoMode !== 'direct') return;
    setVideoMode('blob');
    setVideoLoading(true);
    setVideoError('');
    const currentId = activeRec.id;
    void fetchProtectedFileBlobUrl(activeRec.fileId, { inline: true, forceProxy: true }).then((res) => {
      if (activeRecIdRef.current !== currentId) {
        if (res.url && res.url.startsWith('blob:')) URL.revokeObjectURL(res.url);
        return;
      }
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }
      setVideoLoading(false);
      if (res.ok && res.url) {
        if (res.url.startsWith('blob:')) activeBlobUrlRef.current = res.url;
        setVideoUrl(res.url);
      } else {
        setVideoError(
          res.error ||
            tr(lang, 'Video qeyd açılmadı.', 'Не удалось загрузить видео.', 'Failed to load recording.')
        );
      }
    });
  };

  const handleDelete = async (id: string) => {
    const res = await deleteProctoringRecording(id);
    if (res.ok) {
      setFetchedRecordings((prev) => (prev ? prev.filter((r) => r.id !== id) : prev));
      setConfirmDeleteId(null);
      if (activeRec?.id === id) setActiveRec(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5 text-[#1C5C6C]" />
            <span>{tr(lang, 'Ümumi qeydlər', 'Всего записей', 'Total recordings')}</span>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold mt-1">{recordings.length}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
            <span>{tr(lang, 'Pozuntu qeyd olunan', 'С нарушениями', 'With violations')}</span>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold mt-1 text-rose-600 dark:text-rose-400">
            {flaggedTotal}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-emerald-500" />
            <span>{tr(lang, 'İstifadə olunan yaddaş', 'Объём хранилища', 'Storage used')}</span>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold mt-1">
            {formatSize(totalSizeBytes)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>{tr(lang, 'Unikal şagirdlər', 'Уникальных учеников', 'Unique students')}</span>
          </div>
          <div className="font-mono tabular-nums text-2xl font-bold mt-1">
            {new Set(recordings.map((r) => r.studentId)).size}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr(
              lang,
              'Şagird, imtahan və ya fənn axtar...',
              'Поиск ученика, экзамена или предмета...',
              'Search student, exam, or subject...'
            )}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F5F6] dark:bg-slate-950 text-xs"
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F5F6] dark:bg-slate-950 text-xs font-semibold"
        >
          <option value="ALL">{tr(lang, 'Bütün siniflər', 'Все классы', 'All classes')}</option>
          {state.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'KSQ' | 'BSQ' | 'Practice')}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F4F5F6] dark:bg-slate-950 text-xs font-semibold"
        >
          <option value="ALL">{tr(lang, 'Bütün növlər', 'Все типы', 'All types')}</option>
          <option value="KSQ">KSQ</option>
          <option value="BSQ">BSQ</option>
          <option value="Practice">{tr(lang, 'Məşq', 'Практика', 'Practice')}</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer px-2">
          <input
            type="checkbox"
            checked={onlyFlagged}
            onChange={(e) => setOnlyFlagged(e.target.checked)}
          />
          <span>{tr(lang, 'Yalnız pozuntulu', 'Только с нарушениями', 'Flagged only')}</span>
        </label>
      </div>

      {/* Recordings List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center space-y-2">
          <Video className="w-9 h-9 text-slate-400 mx-auto" />
          <div className="font-display font-bold text-base">
            {tr(lang, 'Proktorinq qeydi tapılmadı', 'Записи прокторинга не найдены', 'No proctoring recordings found')}
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {tr(
              lang,
              'Şagirdlər proktorinqli KSQ/BSQ imtahanını tamamladıqda video-səs-ekran qeydləri avtomatik olaraq direktor arxivinə düşəcək.',
              'После завершения МСО/БСО с прокторингом видеозаписи автоматически появляются в архиве директора.',
              'Once students finish a proctored KSQ/BSQ exam, their recordings appear automatically here.'
            )}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F4F5F6] dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4 font-bold">{tr(lang, 'Şagird / Sinif', 'Ученик / Класс', 'Student / Class')}</th>
                <th className="py-3 px-4 font-bold">{tr(lang, 'İmtahan', 'Экзамен', 'Exam')}</th>
                <th className="py-3 px-4 font-bold">{tr(lang, 'Axınlar', 'Потоки', 'Streams')}</th>
                <th className="py-3 px-4 font-bold">{tr(lang, 'Müddət / Ölçü', 'Длит. / Размер', 'Duration / Size')}</th>
                <th className="py-3 px-4 font-bold">{tr(lang, 'Pozuntular', 'Нарушения', 'Violations')}</th>
                <th className="py-3 px-4 font-bold">{tr(lang, 'Tarix', 'Дата', 'Date')}</th>
                <th className="py-3 px-4 font-bold text-right">{tr(lang, 'Əməliyyatlar', 'Действия', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((rec) => {
                const isFlagged = rec.tabSwitchCount > 0 || rec.violations.length > 0;
                return (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#112127] dark:text-white">{rec.studentName}</div>
                      <div className="text-[11px] text-slate-500">{rec.className}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold max-w-[240px] truncate">{rec.quizTitle}</div>
                      <div className="text-[11px] text-[#1C5C6C] font-mono">
                        {rec.assessmentType} · {localizeSubject(rec.subject, lang)}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <Camera className={`w-3.5 h-3.5 ${rec.cameraEnabled ? 'text-emerald-600' : 'text-slate-300'}`} />
                        <Mic className={`w-3.5 h-3.5 ${rec.micEnabled ? 'text-emerald-600' : 'text-slate-300'}`} />
                        <Monitor className={`w-3.5 h-3.5 ${rec.screenEnabled ? 'text-emerald-600' : 'text-slate-300'}`} />
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      <div>{formatDuration(rec.durationSec)}</div>
                      <div className="text-[11px] text-slate-500">{formatSize(rec.sizeBytes)}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <span
                        className={`font-bold ${
                          isFlagged ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {rec.violations.length} ({tr(lang, 'çıxış', 'вкладки', 'tabs')}: {rec.tabSwitchCount})
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
                      {rec.startedAt}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {rec.videoExpired ? (
                          <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-semibold">
                            {tr(lang, '30g silinib', 'Удалено (30д)', 'Expired (30d)')}
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setActiveRec(rec)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#10323C] dark:bg-[#1C5C6C] text-white text-[11px] font-semibold hover:opacity-95"
                            >
                              <Play className="w-3 h-3" />
                              <span>{tr(lang, 'İzlə', 'Смотреть', 'Watch')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void downloadProtectedFile(rec.fileId, rec.fileName)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title={tr(lang, 'Endir', 'Скачать', 'Download')}
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {currentUser?.role === 'admin' && (
                          confirmDeleteId === rec.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDelete(rec.id)}
                                className="px-2 py-1 rounded-md bg-rose-600 text-white text-[10px] font-bold"
                              >
                                {tr(lang, 'Sil', 'Да', 'Yes')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-[10px]"
                              >
                                {tr(lang, 'Yox', 'Нет', 'No')}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rec.id)}
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                              title={tr(lang, 'Sil', 'Удалить', 'Delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Playback Modal */}
      {activeRec && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveRec(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-[#112127] dark:text-white">
                  {activeRec.studentName} · {activeRec.className}
                </h3>
                <p className="text-xs text-slate-500">
                  {activeRec.quizTitle} ({activeRec.assessmentType}) · {activeRec.startedAt} —{' '}
                  {activeRec.endedAt} · {formatDuration(activeRec.durationSec)} ·{' '}
                  {formatSize(activeRec.sizeBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRec(null)}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-center">
              {videoLoading ? (
                <div className="text-xs text-slate-300 font-semibold">
                  {tr(lang, 'Video qeyd yüklənir...', 'Загрузка видео...', 'Loading recording...')}
                </div>
              ) : videoError ? (
                <div className="text-xs text-rose-400 font-semibold px-4 text-center">
                  {videoError}
                </div>
              ) : videoUrl ? (
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  onError={handleVideoPlaybackError}
                  className="w-full h-full object-contain bg-black"
                />
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                {tr(lang, 'Vərəq dəyişmə sayı:', 'Смен вкладок:', 'Tab switches:')}{' '}
                <strong className="font-mono">{activeRec.tabSwitchCount}</strong> ·{' '}
                {tr(lang, 'Qeydə alınan hallar:', 'Событий:', 'Events:')}{' '}
                <strong className="font-mono">{activeRec.violations.length}</strong>
              </div>
              <button
                type="button"
                onClick={() => void downloadProtectedFile(activeRec.fileId, activeRec.fileName)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Yüklə', 'Скачать', 'Download')}</span>
              </button>
            </div>

            {activeRec.violations.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {tr(lang, 'Pozuntu tarixçəsi', 'Хронология нарушений', 'Violation timeline')}
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {activeRec.violations.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs"
                    >
                      <span className="font-semibold text-rose-700 dark:text-rose-300">
                        {violationLabel(v.type, lang)}
                        {v.detail ? ` — ${v.detail}` : ''}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 shrink-0">
                        {v.timestamp}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
