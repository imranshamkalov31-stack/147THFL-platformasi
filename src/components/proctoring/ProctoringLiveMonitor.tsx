import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Maximize2,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  Radio,
  Send,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  ActiveProctoringStudentSnapshot,
  ProctoringViolationEvent,
  ProctoringViolationType,
} from '../../types/school';
import { localizeSubject, tr } from '../../i18n/localize';

function violationLabel(type: ProctoringViolationType, lang: 'az' | 'ru' | 'en'): string {
  switch (type) {
    case 'tab_switch':
      return tr(lang, 'Pəncərə/vərəq dəyişdi', 'Смена вкладки', 'Tab switch');
    case 'fullscreen_exit':
      return tr(lang, 'Tam ekrandan çıxdı', 'Выход из полного экрана', 'Fullscreen exit');
    case 'camera_stopped':
      return tr(lang, 'Kamera dayandırıldı', 'Камера отключена', 'Camera stopped');
    case 'mic_stopped':
      return tr(lang, 'Mikrofon dayandırıldı', 'Микрофон отключён', 'Microphone stopped');
    case 'screen_stopped':
      return tr(lang, 'Ekran paylaşımı dayandı', 'Демонстрация экрана остановлена', 'Screen share stopped');
    case 'audio_spike':
      return tr(lang, 'Yüksək səs aşkarlandı', 'Высокий уровень шума', 'High noise detected');
    default:
      return type;
  }
}

interface ProctoringLiveMonitorProps {
  classFilterDefault?: string;
}

export const ProctoringLiveMonitor: React.FC<ProctoringLiveMonitorProps> = ({
  classFilterDefault = 'ALL',
}) => {
  const {
    state,
    getBearerToken,
    sendWsMessage,
    subscribeProctoringWs,
    showToast,
    lang,
  } = useSchool();

  const [sessionsMap, setSessionsMap] = useState<Record<string, ActiveProctoringStudentSnapshot>>({});
  const [recentAlerts, setRecentAlerts] = useState<
    Array<{ id: string; studentName: string; quizTitle: string; event: ProctoringViolationEvent }>
  >([]);
  const [classFilter, setClassFilter] = useState<string>(classFilterDefault);
  const [quizFilter, setQuizFilter] = useState<string>('ALL');
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'both' | 'camera' | 'screen'>('both');
  const [warningDraft, setWarningDraft] = useState('');
  const [sendingWarn, setSendingWarn] = useState(false);

  // Subscribe to real-time proctoring WebSocket stream + fetch initial snapshot
  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const token = await getBearerToken();
        if (!token) return;
        const res = await fetch('/api/school/proctoring/active', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          sessions?: ActiveProctoringStudentSnapshot[];
        };
        if (active && Array.isArray(data.sessions)) {
          const next: Record<string, ActiveProctoringStudentSnapshot> = {};
          data.sessions.forEach((s) => {
            next[s.sessionKey] = s;
          });
          setSessionsMap(next);
        }
      } catch {
        // ignore initial fetch error
      }
    };

    void loadInitial();
    sendWsMessage({ type: 'proctor:subscribe' });

    const unsubscribe = subscribeProctoringWs((payload) => {
      const type = payload.type;
      if (type === 'ws:ready') {
        sendWsMessage({ type: 'proctor:subscribe' });
        return;
      }
      if (type === 'proctor:snapshot' && Array.isArray(payload.sessions)) {
        const next: Record<string, ActiveProctoringStudentSnapshot> = {};
        (payload.sessions as ActiveProctoringStudentSnapshot[]).forEach((s) => {
          next[s.sessionKey] = s;
        });
        setSessionsMap(next);
        return;
      }
      if (type === 'proctor:student_update' && payload.session) {
        const s = payload.session as ActiveProctoringStudentSnapshot;
        setSessionsMap((prev) => ({
          ...prev,
          [s.sessionKey]: s,
        }));
        return;
      }
      if (type === 'proctor:violation' && payload.session && payload.event) {
        const s = payload.session as ActiveProctoringStudentSnapshot;
        const ev = payload.event as ProctoringViolationEvent;
        setSessionsMap((prev) => ({
          ...prev,
          [s.sessionKey]: s,
        }));
        setRecentAlerts((prev) =>
          [{ id: ev.id, studentName: s.studentName, quizTitle: s.quizTitle, event: ev }, ...prev].slice(
            0,
            12
          )
        );
        return;
      }
      if (type === 'proctor:student_left' && typeof payload.sessionKey === 'string') {
        const key = payload.sessionKey;
        setSessionsMap((prev) => {
          if (!prev[key]) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
        setFocusedKey((curr) => (curr === key ? null : curr));
      }
    });

    return () => {
      active = false;
      unsubscribe();
      sendWsMessage({ type: 'proctor:unsubscribe' });
    };
  }, [getBearerToken, sendWsMessage, subscribeProctoringWs]);

  const allSessions = useMemo(() => {
    return Object.values(sessionsMap).sort((a, b) => {
      const violDiff = b.violations.length - a.violations.length;
      if (violDiff !== 0) return violDiff;
      return a.studentName.localeCompare(b.studentName);
    });
  }, [sessionsMap]);

  const activeQuizOptions = useMemo(() => {
    const map = new Map<string, string>();
    allSessions.forEach((s) => map.set(s.quizId, `${s.quizTitle} (${s.assessmentType})`));
    return Array.from(map.entries());
  }, [allSessions]);

  const filteredSessions = useMemo(() => {
    return allSessions.filter((s) => {
      if (classFilter !== 'ALL' && s.classId !== classFilter) return false;
      if (quizFilter !== 'ALL' && s.quizId !== quizFilter) return false;
      return true;
    });
  }, [allSessions, classFilter, quizFilter]);

  const focusedSession = focusedKey ? sessionsMap[focusedKey] || null : null;

  const flaggedCount = allSessions.filter(
    (s) => s.tabSwitchCount > 0 || s.violations.length > 0 || !s.cameraOn || !s.screenOn
  ).length;

  const handleSendWarning = (sessionKey: string) => {
    const clean = warningDraft.trim();
    if (!clean) return;
    setSendingWarn(true);
    const ok = sendWsMessage({
      type: 'proctor:warn_student',
      sessionKey,
      warningText: clean,
    });
    setSendingWarn(false);
    if (ok) {
      setWarningDraft('');
      showToast(
        tr(lang, 'Xəbərdarlıq şagirdin ekranına göndərildi', 'Предупреждение отправлено ученику', 'Warning sent to student'),
        'success'
      );
    } else {
      showToast(
        tr(lang, 'Canlı bağlantı hazır deyil', 'Соединение не готово', 'Live connection unavailable'),
        'error'
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-rose-500 animate-pulse" />
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
              {tr(
                lang,
                'Canlı KSQ / BSQ Proktorinq İzləməsi',
                'Живой мониторинг МСО / БСО',
                'Live KSQ / BSQ Proctoring Monitor'
              )}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr(
              lang,
              'İmtahan verən bütün şagirdlərin kamera, səs və ekran paylaşımı eyni anda burada görünür.',
              'Камеры, звук и экраны всех сдающих экзамен отображаются здесь в реальном времени.',
              'Camera, audio, and screen feeds of all active students stream here simultaneously.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono tabular-nums font-bold">
            <Users className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>
              {allSessions.length} {tr(lang, 'aktiv', 'актив.', 'active')}
            </span>
          </div>
          {flaggedCount > 0 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-mono tabular-nums font-bold">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {flaggedCount} {tr(lang, 'diqqət', 'риск', 'flagged')}
              </span>
            </div>
          )}

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold"
          >
            <option value="ALL">
              {tr(lang, 'Bütün siniflər', 'Все классы', 'All classes')}
            </option>
            {state.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {activeQuizOptions.length > 0 && (
            <select
              value={quizFilter}
              onChange={(e) => setQuizFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-950 text-xs font-semibold max-w-[220px]"
            >
              <option value="ALL">
                {tr(lang, 'Bütün imtahanlar', 'Все экзамены', 'All exams')}
              </option>
              {activeQuizOptions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          )}

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs font-semibold">
            {(['both', 'screen', 'camera'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-2.5 py-1.5 transition-colors ${
                  viewMode === m
                    ? 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {m === 'both'
                  ? tr(lang, 'İkisi də', 'Оба', 'Both')
                  : m === 'screen'
                  ? tr(lang, 'Ekran', 'Экран', 'Screen')
                  : tr(lang, 'Kamera', 'Камера', 'Camera')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Alerts Strip */}
      {recentAlerts.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              {tr(lang, 'Son proktorinq xəbərdarlıqları', 'Последние нарушения', 'Recent proctoring alerts')}
            </span>
            <button
              type="button"
              onClick={() => setRecentAlerts([])}
              className="text-[11px] font-semibold underline hover:opacity-80"
            >
              {tr(lang, 'Təmizlə', 'Очистить', 'Clear')}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentAlerts.slice(0, 6).map((a) => (
              <div
                key={a.id}
                className="text-[11px] px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/70 text-slate-700 dark:text-slate-200"
              >
                <span className="font-bold">{a.studentName}:</span>{' '}
                {violationLabel(a.event.type, lang)}{' '}
                <span className="font-mono text-slate-400">({a.event.timestamp.slice(11)})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Student Grid */}
      {filteredSessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center space-y-2">
          <Monitor className="w-9 h-9 text-slate-400 mx-auto" />
          <div className="font-display font-bold text-base text-[#0F172A] dark:text-white">
            {tr(
              lang,
              'Hazırda proktorinq altında aktiv imtahan yoxdur',
              'Сейчас нет активных экзаменов с прокторингом',
              'No active proctored exams right now'
            )}
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {tr(
              lang,
              'Şagirdlər KSQ və ya BSQ imtahanına başlayıb kamera, mikrofon və ekran paylaşımını təsdiqlədikdə onların canlı görüntüləri avtomatik olaraq burada görünəcək.',
              'Когда ученики начнут МСО/БСО и включат камеру, микрофон и экран, их трансляции появятся здесь автоматически.',
              'Once students start a KSQ/BSQ exam and grant camera, mic, and screen permissions, their live feeds will appear here automatically.'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSessions.map((s) => {
            const hasAlert = s.tabSwitchCount > 0 || s.violations.length > 0 || !s.cameraOn || !s.screenOn;
            const mainFeed =
              viewMode === 'camera'
                ? s.cameraFrame
                : viewMode === 'screen'
                ? s.screenFrame
                : s.screenFrame || s.cameraFrame;
            const pipFeed = viewMode === 'both' && s.screenFrame && s.cameraFrame ? s.cameraFrame : null;
            return (
              <div
                key={s.sessionKey}
                className={`rounded-2xl border overflow-hidden bg-white dark:bg-slate-900 transition-shadow ${
                  hasAlert
                    ? 'border-rose-300 dark:border-rose-800 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Live Frame Viewport */}
                <div className="relative aspect-video bg-slate-950 overflow-hidden group">
                  {mainFeed ? (
                    <img
                      src={mainFeed}
                      alt={s.studentName}
                      className="w-full h-full object-contain bg-slate-950"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs gap-1.5">
                      <CameraOff className="w-6 h-6" />
                      <span>{tr(lang, 'Görüntü gözlənilir...', 'Ожидание видео...', 'Waiting for feed...')}</span>
                    </div>
                  )}

                  {pipFeed && (
                    <div className="absolute bottom-2 right-2 w-24 h-16 rounded-lg overflow-hidden border-2 border-white/80 shadow-lg bg-slate-900">
                      <img
                        src={pipFeed}
                        alt={`${s.studentName} camera`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  {/* Top overlay status */}
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-950/75 text-white text-[10px] font-mono font-bold">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          s.recordingActive ? 'bg-rose-500 animate-pulse' : 'bg-emerald-400'
                        }`}
                      />
                      {s.recordingActive ? 'REC' : 'LIVE'}
                    </span>

                    <button
                      type="button"
                      onClick={() => setFocusedKey(s.sessionKey)}
                      className="p-1.5 rounded-md bg-slate-950/75 text-white hover:bg-slate-900 transition-colors"
                      title={tr(lang, 'Böyüt', 'Увеличить', 'Expand')}
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Metadata Footer */}
                <div className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate text-[#0F172A] dark:text-white">
                        {s.studentName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {s.className} · {localizeSubject(s.subject, lang)} · {s.assessmentType}
                      </div>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums font-bold text-[#2563EB] shrink-0">
                      {Math.min(s.totalQuestions, s.questionIndex + 1)}/{s.totalQuestions}
                    </div>
                  </div>

                  {/* Audio Level Bar */}
                  <div className="flex items-center gap-2">
                    {s.micOn ? (
                      <Mic className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <MicOff className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    )}
                    <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          s.audioLevel > 65
                            ? 'bg-rose-500'
                            : s.audioLevel > 35
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${s.micOn ? s.audioLevel : 0}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono tabular-nums text-slate-500 w-7 text-right">
                      {s.micOn ? s.audioLevel : 0}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                    <div className="flex items-center gap-2">
                      {s.cameraOn ? (
                        <Camera className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <CameraOff className="w-3.5 h-3.5 text-rose-600" />
                      )}
                      {s.screenOn ? (
                        <Monitor className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <MonitorOff className="w-3.5 h-3.5 text-rose-600" />
                      )}
                      <span
                        className={`font-mono tabular-nums font-bold ${
                          s.tabSwitchCount > 0 || s.violations.length > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {tr(lang, 'Pozuntu:', 'Наруш.:', 'Flags:')} {s.violations.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFocusedKey(s.sessionKey)}
                      className="font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                    >
                      {tr(lang, 'İzlə / Xəbərdar et', 'Детали / Предупредить', 'Inspect / Warn')}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Focused Student Dual-View Modal */}
      {focusedSession && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFocusedKey(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-[#0F172A] dark:text-white">
                  {focusedSession.studentName} · {focusedSession.className}
                </h3>
                <p className="text-xs text-slate-500">
                  {focusedSession.quizTitle} ({focusedSession.assessmentType}) ·{' '}
                  {tr(lang, 'Sual:', 'Вопрос:', 'Question:')}{' '}
                  {Math.min(focusedSession.totalQuestions, focusedSession.questionIndex + 1)}/
                  {focusedSession.totalQuestions}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFocusedKey(null)}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Monitor className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>{tr(lang, 'Ekran paylaşımı', 'Демонстрация экрана', 'Screen share')}</span>
                </div>
                <div className="aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800">
                  {focusedSession.screenFrame ? (
                    <img
                      src={focusedSession.screenFrame}
                      alt="Screen"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                      {tr(lang, 'Ekran görüntüsü yoxdur', 'Нет экрана', 'No screen feed')}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>{tr(lang, 'Kamera görüntüsü', 'Камера', 'Camera feed')}</span>
                </div>
                <div className="aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800">
                  {focusedSession.cameraFrame ? (
                    <img
                      src={focusedSession.cameraFrame}
                      alt="Camera"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                      {tr(lang, 'Kamera görüntüsü yoxdur', 'Нет камеры', 'No camera feed')}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Warning Composer */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-3.5 space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {tr(
                  lang,
                  'Şagirdə canlı xəbərdarlıq göndər',
                  'Отправить предупреждение ученику',
                  'Send live warning to student'
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={280}
                  value={warningDraft}
                  onChange={(e) => setWarningDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSendWarning(focusedSession.sessionKey);
                    }
                  }}
                  placeholder={tr(
                    lang,
                    'Məs: Zəhmət olmasa kameraya baxın və başqa pəncərə açmayın.',
                    'Напр.: Смотрите в камеру и не переключайте вкладки.',
                    'e.g., Please keep your face visible and stay on the exam tab.'
                  )}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  disabled={sendingWarn || !warningDraft.trim()}
                  onClick={() => handleSendWarning(focusedSession.sessionKey)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A8A] dark:bg-[#2563EB] text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{tr(lang, 'Göndər', 'Отправить', 'Send')}</span>
                </button>
              </div>
            </div>

            {/* Violation Timeline */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {tr(lang, 'Qeydə alınmış hallar', 'Зафиксированные события', 'Recorded events')} (
                {focusedSession.violations.length})
              </div>
              {focusedSession.violations.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {tr(lang, 'Hələ pozuntu qeydə alınmayıb.', 'Нарушений пока нет.', 'No violations recorded yet.')}
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {focusedSession.violations.map((v) => (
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
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
