import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileCheck2,
  KeyRound,
  Lock,
  Play,
  ShieldAlert,
  Video,
  X,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  OnlineQuiz,
  ProctoringViolationEvent,
  ProctoringViolationType,
  QuizAttempt,
} from '../types/school';
import {
  ProctoringMediaBundle,
  ProctoringSetupModal,
} from './proctoring/ProctoringSetupModal';
import { localizeSubject, tr } from '../i18n/localize';
import {
  enterFullscreenSafely,
  exitFullscreenSafely,
  formatNowStamp,
  isQuizKiosk,
  isQuizProctored,
  PROCTOR_QUALITY_PRESETS,
  resolveNetworkTierCap,
} from './quiz/quizHelpers';
import { QuizExamRunner } from './quiz/QuizExamRunner';
import { QuizReviewView } from './quiz/QuizReviewView';
import { TeacherAttemptInspector } from './quiz/TeacherAttemptInspector';
import { TeacherQuizBuilderPanel } from './quiz/TeacherQuizBuilderPanel';

interface QuizCenterProps {
  mode: 'student' | 'teacher';
}

export const QuizCenter: React.FC<QuizCenterProps> = ({ mode }) => {
  const {
    state,
    currentUser,
    verifyQuizPin,
    startQuizSession,
    fetchQuizReview,
    submitQuizAttempt,
    downloadProtectedFile,
    uploadSchoolFile,
    saveProctoringRecording,
    sendWsMessage,
    subscribeProctoringWs,
    setAssessmentLock,
    showToast,
    lang,
    t,
  } = useSchool();

  const [activeQuiz, setActiveQuiz] = useState<OnlineQuiz | null>(null);
  const [isKioskActive, setIsKioskActive] = useState(false);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [kioskWarningVisible, setKioskWarningVisible] = useState(false);

  const [proctorGateQuiz, setProctorGateQuiz] = useState<OnlineQuiz | null>(null);
  const [isProctoringActive, setIsProctoringActive] = useState(false);
  const [proctorCamOn, setProctorCamOn] = useState(false);
  const [proctorMicOn, setProctorMicOn] = useState(false);
  const [proctorScreenOn, setProctorScreenOn] = useState(false);
  const [proctorUploading, setProctorUploading] = useState(false);
  const [proctorReconnecting, setProctorReconnecting] = useState(false);
  const [proctorReconnectError, setProctorReconnectError] = useState('');
  const [mediaEpoch, setMediaEpoch] = useState(0);
  const [teacherWarning, setTeacherWarning] = useState<{
    fromName: string;
    text: string;
    timestamp: string;
  } | null>(null);

  const camPreviewRef = useRef<HTMLVideoElement | null>(null);
  const camElRef = useRef<HTMLVideoElement | null>(null);
  const screenElRef = useRef<HTMLVideoElement | null>(null);
  const camMicStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recorderMimeRef = useRef<string>('video/webm');
  const violationsRef = useRef<ProctoringViolationEvent[]>([]);
  const proctorStartMsRef = useRef<number>(0);
  const proctorStartStrRef = useRef<string>('');
  const isProctoringRef = useRef<boolean>(false);
  isProctoringRef.current = isProctoringActive;
  const activeQuizRef = useRef<OnlineQuiz | null>(null);
  activeQuizRef.current = activeQuiz;
  const recordDrawRafRef = useRef<number>(0);
  const recordIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pinGateQuiz, setPinGateQuiz] = useState<OnlineQuiz | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [questionIdx, setQuestionIdx] = useState(0);
  const questionIdxRef = useRef(0);
  questionIdxRef.current = questionIdx;
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [openAnswers, setOpenAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [reviewAttempt, setReviewAttempt] = useState<{
    quiz: OnlineQuiz;
    attempt: QuizAttempt;
  } | null>(null);

  const [teacherInspecting, setTeacherInspecting] = useState<{
    quiz: OnlineQuiz;
    attemptId: string | null;
  } | null>(null);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const openAnswersRef = useRef(openAnswers);
  openAnswersRef.current = openAnswers;
  const tabSwitchRef = useRef(tabSwitchCount);
  tabSwitchRef.current = tabSwitchCount;
  const isKioskRef = useRef(isKioskActive);
  isKioskRef.current = isKioskActive;

  const studentClassQuizzes = useMemo(() => {
    if (mode === 'student' && currentUser?.classId) {
      return state.quizzes.filter((q) => q.classId === currentUser.classId);
    }
    return state.quizzes;
  }, [state.quizzes, mode, currentUser]);

  const reportProctorViolation = useCallback(
    (type: ProctoringViolationType, detail?: string) => {
      const qz = activeQuizRef.current;
      if (!qz || !isProctoringRef.current) return;
      const ev: ProctoringViolationEvent = {
        id: `pv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        timestamp: formatNowStamp(),
        detail,
      };
      violationsRef.current = [ev, ...violationsRef.current].slice(0, 100);
      sendWsMessage({
        type: 'proctor:violation',
        quizId: qz.id,
        violation: { type, detail },
      });
    },
    [sendWsMessage]
  );

  const stopProctorMediaAndUpload = useCallback(
    async (finishedQuiz: OnlineQuiz, attemptId?: string) => {
      if (!isProctoringRef.current) return;
      const startedAt = proctorStartStrRef.current || formatNowStamp();
      const endedAt = formatNowStamp();
      const durationSec = proctorStartMsRef.current
        ? Math.max(1, Math.round((Date.now() - proctorStartMsRef.current) / 1000))
        : 0;
      const violationsCopy = [...violationsRef.current];
      const tabsCopy = tabSwitchRef.current;
      const camWasOn = Boolean(camMicStreamRef.current?.getVideoTracks().length);
      const micWasOn = Boolean(camMicStreamRef.current?.getAudioTracks().length);
      const screenWasOn = Boolean(screenStreamRef.current?.getVideoTracks().length);

      sendWsMessage({ type: 'proctor:leave', quizId: finishedQuiz.id });
      setIsProctoringActive(false);
      isProctoringRef.current = false;

      if (recordDrawRafRef.current) {
        cancelAnimationFrame(recordDrawRafRef.current);
        recordDrawRafRef.current = 0;
      }
      if (recordIntervalRef.current) {
        clearInterval(recordIntervalRef.current);
        recordIntervalRef.current = null;
      }

      let recordedBlob: Blob | null = null;
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recordedBlob = await new Promise<Blob | null>((resolve) => {
          const timeout = setTimeout(() => {
            const chunks = recordedChunksRef.current;
            resolve(chunks.length > 0 ? new Blob(chunks, { type: recorderMimeRef.current }) : null);
          }, 2500);
          recorder.onstop = () => {
            clearTimeout(timeout);
            const chunks = recordedChunksRef.current;
            resolve(chunks.length > 0 ? new Blob(chunks, { type: recorderMimeRef.current }) : null);
          };
          try {
            recorder.stop();
          } catch {
            clearTimeout(timeout);
            resolve(null);
          }
        });
      } else if (recordedChunksRef.current.length > 0) {
        recordedBlob = new Blob(recordedChunksRef.current, { type: recorderMimeRef.current });
      }
      recorderRef.current = null;
      recordedChunksRef.current = [];
      recCanvasRef.current = null;

      camMicStreamRef.current?.getTracks().forEach((trck) => trck.stop());
      screenStreamRef.current?.getTracks().forEach((trck) => trck.stop());
      camMicStreamRef.current = null;
      screenStreamRef.current = null;
      setProctorCamOn(false);
      setProctorMicOn(false);
      setProctorScreenOn(false);
      setTeacherWarning(null);

      if (recordedBlob && recordedBlob.size > 0) {
        setProctorUploading(true);
        try {
          const safeStudent = (currentUser?.fullName || 'student')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .slice(0, 30);
          const rawMime = (recorderMimeRef.current || recordedBlob.type || 'video/webm')
            .split(';')[0]
            .trim()
            .toLowerCase();
          const isMp4 = rawMime.includes('mp4');
          const fileExt = isMp4 ? 'mp4' : 'webm';
          const fileMime = isMp4 ? 'video/mp4' : 'video/webm';
          const fileName = `proctor_${safeStudent}_${Date.now()}.${fileExt}`;
          const recFile = new File([recordedBlob], fileName, { type: fileMime });
          const uploadRes = await uploadSchoolFile(recFile, 'proctoring_recording');
          if (uploadRes.ok && uploadRes.file) {
            const saved = await saveProctoringRecording({
              quizId: finishedQuiz.id,
              fileId: uploadRes.file.id,
              durationSec,
              startedAt,
              endedAt,
              tabSwitchCount: tabsCopy,
              violations: violationsCopy,
              cameraEnabled: camWasOn,
              micEnabled: micWasOn,
              screenEnabled: screenWasOn,
              attemptId,
            });
            if (saved.ok) {
              showToast(
                tr(
                  lang,
                  'Video qeyd arxivə saxlanıldı.',
                  'Запись сохранена в архив.',
                  'Recording saved to archive.'
                ),
                'success'
              );
            }
          }
        } catch {
          showToast(
            tr(
              lang,
              'Video qeydi yükləmək olmadı.',
              'Не удалось загрузить запись.',
              'Failed to upload recording.'
            ),
            'warning'
          );
        } finally {
          setProctorUploading(false);
        }
      }
    },
    [currentUser?.fullName, lang, saveProctoringRecording, sendWsMessage, showToast, uploadSchoolFile]
  );

  const completeActiveExam = useCallback(async () => {
    if (!activeQuiz) return;
    const finishedQuiz = activeQuiz;
    const wasProctoring = isProctoringRef.current;
    exitFullscreenSafely();
    setActiveQuiz(null);
    setIsKioskActive(false);
    setKioskWarningVisible(false);

    const res = await submitQuizAttempt(finishedQuiz.id, answersRef.current, {
      openAnswers: openAnswersRef.current,
      kioskUsed: isKioskRef.current,
      tabSwitchCount: tabSwitchRef.current,
    });
    if (res?.attempt) {
      setReviewAttempt({
        quiz: res.gradedQuiz || finishedQuiz,
        attempt: res.attempt,
      });
    }
    if (wasProctoring) {
      await stopProctorMediaAndUpload(finishedQuiz, res?.attempt?.id);
    }
  }, [activeQuiz, stopProctorMediaAndUpload, submitQuizAttempt]);

  useEffect(() => {
    if (!activeQuiz) return;
    if (secondsLeft <= 0) {
      void completeActiveExam();
      return;
    }
    const id = setInterval(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => clearInterval(id);
  }, [activeQuiz, secondsLeft, completeActiveExam]);

  useEffect(() => {
    const shouldLock = Boolean(
      activeQuiz &&
        (isKioskActive ||
          activeQuiz.assessmentType === 'KSQ' ||
          activeQuiz.assessmentType === 'BSQ')
    );
    setAssessmentLock(shouldLock, activeQuiz?.title || null);
    return () => {
      setAssessmentLock(false, null);
    };
  }, [activeQuiz, isKioskActive, setAssessmentLock]);

  useEffect(() => {
    if (!activeQuiz || !isKioskActive) return;
    const recordFocusExit = () => {
      setTabSwitchCount((c) => c + 1);
      setKioskWarningVisible(true);
      reportProctorViolation('tab_switch');
    };
    const handleVisibility = () => {
      if (document.hidden) recordFocusExit();
    };
    const handleFsChange = () => {
      if (!document.fullscreenElement && isProctoringRef.current) {
        reportProctorViolation('fullscreen_exit');
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('fullscreenchange', handleFsChange);
    window.addEventListener('blur', recordFocusExit);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('fullscreenchange', handleFsChange);
      window.removeEventListener('blur', recordFocusExit);
    };
  }, [activeQuiz, isKioskActive, reportProctorViolation]);

  useEffect(() => {
    if (!activeQuiz || !isProctoringActive) return;
    const camStream = camMicStreamRef.current;
    const screenStream = screenStreamRef.current;
    if (!camStream || !screenStream) return;

    if (camPreviewRef.current) {
      camPreviewRef.current.srcObject = camStream;
    }

    const onCamEnded = () => {
      setProctorCamOn(false);
      reportProctorViolation('camera_stopped');
    };
    const onMicEnded = () => {
      setProctorMicOn(false);
      reportProctorViolation('mic_stopped');
    };
    const onScreenEnded = () => {
      setProctorScreenOn(false);
      reportProctorViolation('screen_stopped');
    };
    camStream.getVideoTracks().forEach((trck) => trck.addEventListener('ended', onCamEnded));
    camStream.getAudioTracks().forEach((trck) => trck.addEventListener('ended', onMicEnded));
    screenStream.getVideoTracks().forEach((trck) => trck.addEventListener('ended', onScreenEnded));

    // Fast 1s watchdog so revoked/disconnected camera or screen halts the exam immediately
    const watchdogTimer = setInterval(() => {
      const curCam = camMicStreamRef.current;
      const curScr = screenStreamRef.current;
      const camLive = Boolean(curCam?.getVideoTracks().some((trck) => trck.readyState === 'live'));
      const micLive = Boolean(curCam?.getAudioTracks().some((trck) => trck.readyState === 'live'));
      const scrLive = Boolean(curScr?.getVideoTracks().some((trck) => trck.readyState === 'live'));
      setProctorCamOn((prev) => {
        if (prev && !camLive) reportProctorViolation('camera_stopped');
        return camLive;
      });
      setProctorMicOn((prev) => {
        if (prev && !micLive) reportProctorViolation('mic_stopped');
        return micLive;
      });
      setProctorScreenOn((prev) => {
        if (prev && !scrLive) reportProctorViolation('screen_stopped');
        return scrLive;
      });
    }, 1000);

    const camEl = camElRef.current || document.createElement('video');
    camEl.muted = true;
    camEl.playsInline = true;
    camEl.srcObject = camStream;
    camEl.play().catch(() => {});
    camElRef.current = camEl;

    const screenEl = screenElRef.current || document.createElement('video');
    screenEl.muted = true;
    screenEl.playsInline = true;
    screenEl.srcObject = screenStream;
    screenEl.play().catch(() => {});
    screenElRef.current = screenEl;

    let audioCtx: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtor();
      const source = audioCtx.createMediaStreamSource(camStream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      // ignore if blocked
    }

    let recCanvas = recCanvasRef.current;
    if (!recCanvas) {
      recCanvas = document.createElement('canvas');
      recCanvas.width = 1280;
      recCanvas.height = 720;
      recCanvasRef.current = recCanvas;
    }
    const recCtx = recCanvas.getContext('2d');

    const drawComposite = () => {
      if (!recCtx || !recCanvas) return;
      const curScrLive = screenStream.getVideoTracks().some((trck) => trck.readyState === 'live');
      const curCamLive = camStream.getVideoTracks().some((trck) => trck.readyState === 'live');
      recCtx.fillStyle = '#1F2430';
      recCtx.fillRect(0, 0, recCanvas.width, recCanvas.height);
      if (curScrLive && screenEl.readyState >= 2) {
        recCtx.drawImage(screenEl, 0, 0, recCanvas.width, recCanvas.height);
      }
      if (curCamLive && camEl.readyState >= 2) {
        const pipW = 264;
        const pipH = 148;
        const pipX = recCanvas.width - pipW - 18;
        const pipY = recCanvas.height - pipH - 18;
        recCtx.fillStyle = '#020617';
        recCtx.fillRect(pipX - 2, pipY - 2, pipW + 4, pipH + 4);
        recCtx.drawImage(camEl, pipX, pipY, pipW, pipH);
      }
    };
    drawComposite();
    recordIntervalRef.current = setInterval(drawComposite, 125);

    if (!recorderRef.current || recorderRef.current.state === 'inactive') {
      try {
        const canvasStream = recCanvas.captureStream(8);
        const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
        camStream.getAudioTracks().forEach((trck) => tracks.push(trck));
        const combined = new MediaStream(tracks);
        const preferredCandidates = [
          'video/webm;codecs=vp8,opus',
          'video/webm;codecs=vp9,opus',
          'video/webm',
          'video/mp4;codecs=avc1,mp4a.40.2',
          'video/mp4',
        ];
        const preferredMime =
          typeof MediaRecorder.isTypeSupported === 'function'
            ? preferredCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
            : '';
        recorderMimeRef.current = preferredMime || 'video/webm';
        const recorderOptions: MediaRecorderOptions = preferredMime
          ? { mimeType: preferredMime, videoBitsPerSecond: 280_000, audioBitsPerSecond: 32_000 }
          : { videoBitsPerSecond: 280_000, audioBitsPerSecond: 32_000 };
        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(combined, recorderOptions);
        } catch {
          recorder = new MediaRecorder(combined);
        }
        recorderMimeRef.current = recorder.mimeType || preferredMime || 'video/webm';
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };
        recorder.start(5000);
        recorderRef.current = recorder;
      } catch {
        // Recording unavailable in browser
      }
    }

    const camThumb = document.createElement('canvas');
    camThumb.width = 320;
    camThumb.height = 180;
    const camThumbCtx = camThumb.getContext('2d');

    const scrThumb = document.createElement('canvas');
    scrThumb.width = 480;
    scrThumb.height = 270;
    const scrThumbCtx = scrThumb.getContext('2d');

    const sendJoin = () => {
      sendWsMessage({
        type: 'proctor:join',
        quizId: activeQuiz.id,
        cameraOn: camStream.getVideoTracks().some((trck) => trck.readyState === 'live'),
        micOn: camStream.getAudioTracks().some((trck) => trck.readyState === 'live'),
        screenOn: screenStream.getVideoTracks().some((trck) => trck.readyState === 'live'),
        recordingActive: Boolean(recorderRef.current && recorderRef.current.state === 'recording'),
        questionIndex: questionIdxRef.current,
        totalQuestions: activeQuiz.questions.length,
        tabSwitchCount: tabSwitchRef.current,
      });
    };
    sendJoin();

    let spikeStreak = 0;
    let lastSpikeReportMs = 0;
    let qualityTier: 0 | 1 | 2 = 0;
    let healthyStreak = 0;

    const pushFrame = () => {
      let audioLevel = 0;
      if (analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < freqData.length; i += 1) sum += freqData[i];
        audioLevel = Math.min(100, Math.round((sum / Math.max(1, freqData.length) / 128) * 100));
        if (audioLevel >= 80) {
          spikeStreak += 1;
          if (spikeStreak >= 3 && Date.now() - lastSpikeReportMs > 20_000) {
            lastSpikeReportMs = Date.now();
            spikeStreak = 0;
            reportProctorViolation('audio_spike', `${audioLevel}%`);
          }
        } else {
          spikeStreak = 0;
        }
      }

      const camLive = camStream.getVideoTracks().some((trck) => trck.readyState === 'live');
      const micLive = camStream.getAudioTracks().some((trck) => trck.readyState === 'live');
      const scrLive = screenStream.getVideoTracks().some((trck) => trck.readyState === 'live');

      const minTierFromNet = resolveNetworkTierCap();
      if (qualityTier < minTierFromNet) qualityTier = minTierFromNet;
      const preset = PROCTOR_QUALITY_PRESETS[qualityTier];
      if (camThumb.width !== preset.camW) {
        camThumb.width = preset.camW;
        camThumb.height = preset.camH;
      }
      if (scrThumb.width !== preset.scrW) {
        scrThumb.width = preset.scrW;
        scrThumb.height = preset.scrH;
      }

      let cameraFrame: string | undefined;
      if (camLive && camThumbCtx && camEl.readyState >= 2) {
        camThumbCtx.drawImage(camEl, 0, 0, preset.camW, preset.camH);
        cameraFrame = camThumb.toDataURL('image/jpeg', preset.camQ);
      }
      let screenFrame: string | undefined;
      if (scrLive && scrThumbCtx && screenEl.readyState >= 2) {
        scrThumbCtx.drawImage(screenEl, 0, 0, preset.scrW, preset.scrH);
        screenFrame = scrThumb.toDataURL('image/jpeg', preset.scrQ);
      }

      const sent = sendWsMessage({
        type: 'proctor:frame',
        quizId: activeQuiz.id,
        cameraOn: camLive,
        micOn: micLive,
        screenOn: scrLive,
        recordingActive: Boolean(recorderRef.current && recorderRef.current.state === 'recording'),
        audioLevel,
        questionIndex: questionIdxRef.current,
        totalQuestions: activeQuiz.questions.length,
        tabSwitchCount: tabSwitchRef.current,
        cameraFrame,
        screenFrame,
      });

      if (!sent) {
        healthyStreak = 0;
        if (qualityTier < 2) qualityTier = (qualityTier + 1) as 1 | 2;
        sendWsMessage({
          type: 'proctor:frame',
          quizId: activeQuiz.id,
          cameraOn: camLive,
          micOn: micLive,
          screenOn: scrLive,
          recordingActive: Boolean(recorderRef.current && recorderRef.current.state === 'recording'),
          audioLevel,
          questionIndex: questionIdxRef.current,
          totalQuestions: activeQuiz.questions.length,
          tabSwitchCount: tabSwitchRef.current,
        });
      } else if (qualityTier > minTierFromNet) {
        healthyStreak += 1;
        if (healthyStreak >= 4) {
          healthyStreak = 0;
          qualityTier = Math.max(minTierFromNet, qualityTier - 1) as 0 | 1 | 2;
        }
      } else {
        healthyStreak = 0;
      }
    };

    const firstFrameTimer = setTimeout(pushFrame, 400);
    const frameInterval = setInterval(pushFrame, 3500);

    const unsubscribe = subscribeProctoringWs((payload) => {
      if (payload.type === 'ws:ready') {
        sendJoin();
        return;
      }
      if (
        payload.type === 'proctor:warning' &&
        payload.quizId === activeQuiz.id &&
        typeof payload.text === 'string'
      ) {
        setTeacherWarning({
          fromName: typeof payload.fromName === 'string' ? payload.fromName : 'Müəllim',
          text: payload.text,
          timestamp: typeof payload.timestamp === 'string' ? payload.timestamp : '',
        });
      }
    });

    return () => {
      clearTimeout(firstFrameTimer);
      clearInterval(frameInterval);
      clearInterval(watchdogTimer);
      if (recordIntervalRef.current) {
        clearInterval(recordIntervalRef.current);
        recordIntervalRef.current = null;
      }
      unsubscribe();
      camStream.getVideoTracks().forEach((trck) => trck.removeEventListener('ended', onCamEnded));
      camStream.getAudioTracks().forEach((trck) => trck.removeEventListener('ended', onMicEnded));
      screenStream.getVideoTracks().forEach((trck) => trck.removeEventListener('ended', onScreenEnded));
      if (audioCtx) audioCtx.close().catch(() => {});
    };
  }, [activeQuiz, isProctoringActive, mediaEpoch, reportProctorViolation, sendWsMessage, subscribeProctoringWs]);

  const handleReconnectProctorMedia = useCallback(async () => {
    setProctorReconnecting(true);
    setProctorReconnectError('');
    try {
      const curCamLive = Boolean(
        camMicStreamRef.current?.getVideoTracks().some((trck) => trck.readyState === 'live')
      );
      const curScrLive = Boolean(
        screenStreamRef.current?.getVideoTracks().some((trck) => trck.readyState === 'live')
      );

      if (!curCamLive) {
        const newCamMic = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' },
          audio: true,
        });
        camMicStreamRef.current?.getTracks().forEach((trck) => trck.stop());
        camMicStreamRef.current = newCamMic;
        if (camElRef.current) {
          camElRef.current.srcObject = newCamMic;
          camElRef.current.play().catch(() => {});
        }
        if (camPreviewRef.current) {
          camPreviewRef.current.srcObject = newCamMic;
        }
        setProctorCamOn(newCamMic.getVideoTracks().some((trck) => trck.readyState === 'live'));
        setProctorMicOn(newCamMic.getAudioTracks().some((trck) => trck.readyState === 'live'));
      }

      if (!curScrLive) {
        const newScreen = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: false,
        });
        screenStreamRef.current?.getTracks().forEach((trck) => trck.stop());
        screenStreamRef.current = newScreen;
        if (screenElRef.current) {
          screenElRef.current.srcObject = newScreen;
          screenElRef.current.play().catch(() => {});
        }
        setProctorScreenOn(newScreen.getVideoTracks().some((trck) => trck.readyState === 'live'));
      }

      setMediaEpoch((e) => e + 1);
    } catch {
      setProctorReconnectError(
        tr(
          lang,
          'İcazə verilmədi. Zəhmət olmasa kamera və ekran paylaşımını təsdiqləyin.',
          'Доступ не предоставлен. Подтвердите доступ к камере и экрану.',
          'Permission denied. Please allow camera and screen sharing to resume.'
        )
      );
    } finally {
      setProctorReconnecting(false);
    }
  }, [lang]);

  const launchExamSession = (quiz: OnlineQuiz, media?: ProctoringMediaBundle) => {
    const useKiosk = isQuizKiosk(quiz);
    recordedChunksRef.current = [];
    recCanvasRef.current = null;
    setProctorReconnectError('');
    setProctorReconnecting(false);
    if (media) {
      camMicStreamRef.current = media.camMicStream;
      screenStreamRef.current = media.screenStream;
      violationsRef.current = [];
      proctorStartMsRef.current = Date.now();
      proctorStartStrRef.current = formatNowStamp();
      setProctorCamOn(true);
      setProctorMicOn(true);
      setProctorScreenOn(true);
      setIsProctoringActive(true);
      isProctoringRef.current = true;
    } else {
      setIsProctoringActive(false);
      isProctoringRef.current = false;
    }
    setTeacherWarning(null);
    setReviewAttempt(null);
    setActiveQuiz(quiz);
    setIsKioskActive(useKiosk);
    setTabSwitchCount(0);
    setKioskWarningVisible(false);
    setQuestionIdx(0);
    setAnswers({});
    setOpenAnswers({});
    setSecondsLeft(quiz.durationMinutes * 60);

    if (useKiosk) {
      void startQuizSession(quiz.id);
      enterFullscreenSafely();
    }
  };

  const proceedAfterPinOrDirectly = (quiz: OnlineQuiz) => {
    if (isQuizProctored(quiz)) {
      setProctorGateQuiz(quiz);
      return;
    }
    launchExamSession(quiz);
  };

  const requestStartQuiz = (quiz: OnlineQuiz) => {
    if (quiz.hasAccessPin || (quiz.accessPin && quiz.accessPin.trim().length > 0)) {
      setPinGateQuiz(quiz);
      setPinInput('');
      setPinError('');
      return;
    }
    proceedAfterPinOrDirectly(quiz);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinGateQuiz) return;
    const res = await verifyQuizPin(pinGateQuiz.id, pinInput.trim());
    if (res.ok) {
      const target = res.quiz || pinGateQuiz;
      setPinGateQuiz(null);
      setPinInput('');
      setPinError('');
      proceedAfterPinOrDirectly(target);
    } else {
      setPinError(res.error || t('kioskPinError'));
    }
  };

  if (activeQuiz) {
    return (
      <QuizExamRunner
        activeQuiz={activeQuiz}
        questionIdx={questionIdx}
        setQuestionIdx={setQuestionIdx}
        answers={answers}
        setAnswers={setAnswers}
        openAnswers={openAnswers}
        setOpenAnswers={setOpenAnswers}
        secondsLeft={secondsLeft}
        isKioskActive={isKioskActive}
        tabSwitchCount={tabSwitchCount}
        kioskWarningVisible={kioskWarningVisible}
        setKioskWarningVisible={setKioskWarningVisible}
        isProctoringActive={isProctoringActive}
        proctorCamOn={proctorCamOn}
        proctorMicOn={proctorMicOn}
        proctorScreenOn={proctorScreenOn}
        proctorReconnecting={proctorReconnecting}
        proctorReconnectError={proctorReconnectError}
        onReconnectProctor={() => void handleReconnectProctorMedia()}
        camPreviewRef={camPreviewRef}
        teacherWarning={teacherWarning}
        setTeacherWarning={setTeacherWarning}
        onComplete={() => void completeActiveExam()}
      />
    );
  }

  if (reviewAttempt) {
    return (
      <QuizReviewView
        quiz={reviewAttempt.quiz}
        attempt={reviewAttempt.attempt}
        proctorUploading={proctorUploading}
        onBack={() => setReviewAttempt(null)}
      />
    );
  }

  if (mode === 'teacher' && teacherInspecting) {
    return (
      <TeacherAttemptInspector
        quiz={teacherInspecting.quiz}
        attemptId={teacherInspecting.attemptId}
        onSelectAttempt={(id) =>
          setTeacherInspecting((prev) => (prev ? { ...prev, attemptId: id } : null))
        }
        onBack={() => setTeacherInspecting(null)}
      />
    );
  }

  if (mode === 'teacher') {
    return (
      <TeacherQuizBuilderPanel
        onInspectAttempt={(quiz, attemptId) => setTeacherInspecting({ quiz, attemptId })}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">{t('quizStudentTitle')}</h1>
        <p className="text-sm text-[#7A8296] dark:text-slate-400">{t('quizStudentSub')}</p>
      </div>

      {studentClassQuizzes.length === 0 ? (
        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-10 text-center text-sm text-[#7A8296]">
          {t('quizNotCompleted')}
        </div>
      ) : (
        <div className="grid grid-cols-1 @lg:grid-cols-2 gap-4">
          {studentClassQuizzes.map((qz) => {
            const myAttempt = state.quizAttempts.find(
              (a) => a.quizId === qz.id && a.studentId === currentUser?.id
            );
            const isKiosk = isQuizKiosk(qz);
            const openCount = qz.questions.filter((q) => q.type === 'open').length;
            return (
              <div
                key={qz.id}
                className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#7A8296] mb-2">
                    <span className="font-semibold text-[#2563EB] dark:text-blue-400">
                      {qz.assessmentType || 'Practice'} · {localizeSubject(qz.subject, lang)} ·{' '}
                      {qz.questions.length} {t('quizQuestionWord')}
                      {openCount > 0 ? ` (${openCount} ${tr(lang, 'açıq', 'откр.', 'open')})` : ''}
                    </span>
                    <span className="tabular-nums">
                      {qz.durationMinutes} {t('quizMinuteWord')}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#1F2430] dark:text-white">
                    {qz.title}
                  </h3>
                  <div className="text-xs text-[#7A8296] mt-1.5 flex flex-wrap items-center gap-2">
                    <span>
                      {qz.createdByName} · {qz.createdAt}
                    </span>
                    {isKiosk && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                          <Lock className="w-3 h-3" />
                          {t('kioskModeBadge')}
                        </span>
                      </>
                    )}
                    {isQuizProctored(qz) ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold">
                          <Video className="w-3 h-3" />
                          {tr(lang, 'Kamera nəzarəti', 'Видеоконтроль', 'Camera monitored')}
                        </span>
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          {tr(lang, 'Standart nəzarət', 'Обычный режим', 'Standard')}
                        </span>
                      </>
                    )}
                    {(qz.hasAccessPin || qz.accessPin) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#7A8296] dark:text-slate-400">PIN (••••)</span>
                      </>
                    )}
                    {qz.attachmentFileId && qz.attachmentFileName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() =>
                            void downloadProtectedFile(
                              qz.attachmentFileId!,
                              qz.attachmentFileName!
                            )
                          }
                          className="inline-flex items-center gap-1 text-[#2563EB] dark:text-blue-400 hover:underline font-semibold"
                        >
                          <Download className="w-3 h-3" />
                          <span>{qz.attachmentFileName}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-[#28324A] flex flex-wrap items-center justify-between gap-3">
                  {myAttempt ? (
                    <>
                      <div className="inline-flex items-center gap-2 text-xs tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
                        <FileCheck2 className="w-4 h-4" />
                        <span>
                          {t('quizLastResult')}: {myAttempt.percentage}% ({myAttempt.grade5})
                          {myAttempt.pendingManualReview
                            ? ` · ${tr(lang, 'Gözləyir', 'Ожидает', 'Pending')}`
                            : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const gradedQuiz = await fetchQuizReview(qz.id);
                            setReviewAttempt({
                              quiz: gradedQuiz || qz,
                              attempt: myAttempt,
                            });
                          }}
                          className="px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 text-xs font-semibold"
                        >
                          {t('viewAnswers')}
                        </button>
                        <button
                          type="button"
                          onClick={() => requestStartQuiz(qz)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{t('retakeQuiz')}</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="text-xs text-[#7A8296]">{t('quizNotCompleted')}</span>
                      <button
                        type="button"
                        onClick={() => requestStartQuiz(qz)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold"
                      >
                        {isKiosk ? <Lock className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{isKiosk ? t('kioskStartBtn') : t('startQuiz')}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pinGateQuiz && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPinGateQuiz(null)}
        >
          <form
            onSubmit={handlePinSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-w-sm w-full rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <KeyRound className="w-4 h-4 text-[#2563EB]" />
                <span>{t('kioskPinPrompt')}</span>
              </div>
              <button
                type="button"
                onClick={() => setPinGateQuiz(null)}
                className="p-1 text-slate-400 hover:text-[#7A8296]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-[#7A8296] dark:text-slate-400">
              <span className="font-semibold text-[#1F2430] dark:text-white">
                {pinGateQuiz.title}
              </span>
              <p className="mt-1">{t('kioskWarningBanner')}</p>
            </div>

            <input
              type="text"
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder={t('kioskPinPlaceholder')}
              className="w-full px-4 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-center text-base tracking-widest focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />

            {pinError && (
              <div className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-sm font-semibold"
            >
              {t('kioskUnlockBtn')}
            </button>
          </form>
        </div>
      )}

      {proctorGateQuiz && (
        <ProctoringSetupModal
          quiz={proctorGateQuiz}
          lang={lang}
          onCancel={() => setProctorGateQuiz(null)}
          onReady={(bundle) => {
            const target = proctorGateQuiz;
            setProctorGateQuiz(null);
            launchExamSession(target, bundle);
          }}
        />
      )}
    </div>
  );
};
