import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Mic,
  Monitor,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import { OnlineQuiz } from '../../types/school';
import { tr } from '../../i18n/localize';

export interface ProctoringMediaBundle {
  camMicStream: MediaStream;
  screenStream: MediaStream;
}

interface ProctoringSetupModalProps {
  quiz: OnlineQuiz;
  lang: 'az' | 'ru' | 'en';
  onCancel: () => void;
  onReady: (bundle: ProctoringMediaBundle) => void;
}

export const ProctoringSetupModal: React.FC<ProctoringSetupModalProps> = ({
  quiz,
  lang,
  onCancel,
  onReady,
}) => {
  const [camMicStream, setCamMicStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [requestingCam, setRequestingCam] = useState(false);
  const [requestingScreen, setRequestingScreen] = useState(false);

  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const handedOffRef = useRef(false);
  const camMicRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<MediaStream | null>(null);

  camMicRef.current = camMicStream;
  screenRef.current = screenStream;

  // Bind live preview video elements
  useEffect(() => {
    if (camVideoRef.current) {
      camVideoRef.current.srcObject = camMicStream;
    }
  }, [camMicStream]);

  useEffect(() => {
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = screenStream;
    }
  }, [screenStream]);

  // Real-time microphone level meter using Web Audio API
  useEffect(() => {
    if (!camMicStream) {
      setMicLevel(0);
      return;
    }
    const audioTracks = camMicStream.getAudioTracks();
    if (audioTracks.length === 0) return;

    let audioCtx: AudioContext | null = null;
    let rafId = 0;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtor();
      const source = audioCtx.createMediaStreamSource(camMicStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        const avg = sum / Math.max(1, data.length);
        setMicLevel(Math.min(100, Math.round((avg / 128) * 100)));
        rafId = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Audio meter optional if Web Audio blocked
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
    };
  }, [camMicStream]);

  // Clean up streams only if modal is cancelled (not when handed off to active exam)
  useEffect(() => {
    return () => {
      if (!handedOffRef.current) {
        camMicRef.current?.getTracks().forEach((t) => t.stop());
        screenRef.current?.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const requestCameraAndMic = async () => {
    setErrorMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        tr(
          lang,
          'Brauzeriniz kamera və mikrofon icazəsini dəstəkləmir.',
          'Ваш браузер не поддерживает доступ к камере и микрофону.',
          'Your browser does not support camera and microphone capture.'
        )
      );
      return;
    }
    setRequestingCam(true);
    try {
      camMicRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      stream.getVideoTracks().forEach((t) => {
        t.onended = () => setCamMicStream(null);
      });
      setCamMicStream(stream);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          tr(
            lang,
            'Kamera və mikrofon icazəsi rədd edildi. Zəhmət olmasa brauzer ayarlarından icazə verib yenidən cəhd edin.',
            'Доступ к камере и микрофону отклонён. Разрешите доступ в браузере и повторите.',
            'Camera and microphone permission was denied. Please allow access in your browser and try again.'
          )
        );
      } else if (name === 'NotFoundError') {
        setErrorMsg(
          tr(
            lang,
            'Cihazda kamera və ya mikrofon tapılmadı.',
            'Камера или микрофон не найдены на устройстве.',
            'No camera or microphone was detected on this device.'
          )
        );
      } else {
        setErrorMsg(
          tr(
            lang,
            'Kamera və mikrofon qoşulmadı. Yenidən cəhd edin.',
            'Не удалось подключить камеру и микрофон. Попробуйте снова.',
            'Could not connect camera and microphone. Please try again.'
          )
        );
      }
    } finally {
      setRequestingCam(false);
    }
  };

  const requestScreenShare = async () => {
    setErrorMsg('');
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setErrorMsg(
        tr(
          lang,
          'Brauzeriniz ekran paylaşımını dəstəkləmir. Zəhmət olmasa Chrome və ya Edge istifadə edin.',
          'Ваш браузер не поддерживает демонстрацию экрана. Используйте Chrome или Edge.',
          'Your browser does not support screen sharing. Please use Chrome or Edge.'
        )
      );
      return;
    }
    setRequestingScreen(true);
    try {
      screenRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 10, max: 15 } },
        audio: false,
      });
      stream.getVideoTracks().forEach((t) => {
        t.onended = () => setScreenStream(null);
      });
      setScreenStream(stream);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMsg(
          tr(
            lang,
            'Ekran paylaşımı ləğv edildi və ya icazə verilmədi. İmtahana başlamaq üçün ekran paylaşımı məcburidir.',
            'Демонстрация экрана отменена. Для начала экзамена необходимо поделиться экраном.',
            'Screen sharing was cancelled or denied. Screen sharing is required to start the exam.'
          )
        );
      } else {
        setErrorMsg(
          tr(
            lang,
            'Ekran paylaşımı aktivləşdirilmədi. Yenidən cəhd edin.',
            'Не удалось включить демонстрацию экрана. Попробуйте снова.',
            'Could not start screen sharing. Please try again.'
          )
        );
      }
    } finally {
      setRequestingScreen(false);
    }
  };

  const camReady = Boolean(camMicStream && camMicStream.getVideoTracks().some((t) => t.readyState === 'live'));
  const micReady = Boolean(camMicStream && camMicStream.getAudioTracks().some((t) => t.readyState === 'live'));
  const screenReady = Boolean(screenStream && screenStream.getVideoTracks().some((t) => t.readyState === 'live'));
  const allReady = camReady && micReady && screenReady;

  const handleStart = () => {
    if (!allReady || !camMicStream || !screenStream) return;
    handedOffRef.current = true;
    onReady({ camMicStream, screenStream });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-3xl w-full max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] dark:text-blue-400">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {tr(lang, 'Proktorinq icazələri', 'Разрешения прокторинга', 'Proctoring permissions')} ·{' '}
                {quiz.assessmentType || 'KSQ'}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
              {quiz.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {tr(
                lang,
                'İmtahana başlamaq üçün kamera, mikrofon və ekran paylaşımını aktivləşdirin. İmtahan müddətində görüntünüz müəllimə canlı göstəriləcək və direktor arxivi üçün qeyd ediləcək.',
                'Для начала экзамена включите камеру, микрофон и демонстрацию экрана. Запись будет доступна учителю в реальном времени и сохранится в архиве директора.',
                'Enable camera, microphone, and screen sharing to start. Your session will stream live to the teacher and be recorded for the director archive.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Camera + Microphone Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="inline-flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#2563EB]" />
                {tr(lang, 'Kamera və mikrofon', 'Камера и микрофон', 'Camera & microphone')}
              </span>
              {camReady && micReady && (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {tr(lang, 'Hazırdır', 'Готово', 'Ready')}
                </span>
              )}
            </div>

            <div className="aspect-video rounded-lg overflow-hidden bg-slate-900 flex items-center justify-center">
              {camReady ? (
                <video
                  ref={camVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <Video className="w-7 h-7 text-slate-600" />
              )}
            </div>

            <div className="flex items-center gap-2">
              <Mic className={`w-3.5 h-3.5 shrink-0 ${micReady ? 'text-emerald-500' : 'text-slate-400'}`} />
              <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-150"
                  style={{ width: `${micLevel}%` }}
                />
              </div>
              <span className="text-[10px] font-mono tabular-nums text-slate-500 w-7 text-right">
                {micLevel}%
              </span>
            </div>

            <button
              type="button"
              disabled={requestingCam}
              onClick={() => void requestCameraAndMic()}
              className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                camReady && micReady
                  ? 'border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white hover:opacity-95'
              }`}
            >
              {requestingCam
                ? tr(lang, 'İcazə gözlənilir...', 'Запрос доступа...', 'Requesting...')
                : camReady && micReady
                ? tr(lang, 'Yenidən yoxla', 'Проверить снова', 'Re-check')
                : tr(lang, 'Kamera və mikrofona icazə ver', 'Разрешить камеру и микрофон', 'Allow camera & mic')}
            </button>
          </div>

          {/* Screen Share Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="inline-flex items-center gap-1.5">
                <Monitor className="w-4 h-4 text-[#2563EB]" />
                {tr(lang, 'Ekran paylaşımı', 'Демонстрация экрана', 'Screen share')}
              </span>
              {screenReady && (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {tr(lang, 'Hazırdır', 'Готово', 'Ready')}
                </span>
              )}
            </div>

            <div className="aspect-video rounded-lg overflow-hidden bg-slate-900 flex items-center justify-center">
              {screenReady ? (
                <video
                  ref={screenVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <Monitor className="w-7 h-7 text-slate-600" />
              )}
            </div>

            <p className="text-[11px] text-slate-500">
              {tr(
                lang,
                'İmtahan zamanı "Bütün ekran" (Entire Screen) seçməyiniz tövsiyə olunur.',
                'Рекомендуется выбрать «Весь экран» (Entire Screen).',
                'Select "Entire Screen" when prompted for best proctoring accuracy.'
              )}
            </p>

            <button
              type="button"
              disabled={requestingScreen}
              onClick={() => void requestScreenShare()}
              className={`w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                screenReady
                  ? 'border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-[#1E3A8A] dark:bg-[#2563EB] text-white hover:opacity-95'
              }`}
            >
              {requestingScreen
                ? tr(lang, 'İcazə gözlənilir...', 'Запрос доступа...', 'Requesting...')
                : screenReady
                ? tr(lang, 'Ekranı dəyişdir', 'Изменить экран', 'Change screen')
                : tr(lang, 'Ekranı paylaş', 'Поделиться экраном', 'Share screen')}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
          >
            {tr(lang, 'Ləğv et', 'Отмена', 'Cancel')}
          </button>
          <button
            type="button"
            disabled={!allReady}
            onClick={handleStart}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {tr(
              lang,
              'Təsdiqlə və imtahana başla',
              'Подтвердить и начать экзамен',
              'Confirm & start exam'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
