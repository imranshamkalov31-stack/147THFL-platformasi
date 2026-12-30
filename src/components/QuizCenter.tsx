import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck,
  FileCheck2,
  FileText,
  FileUp,
  KeyRound,
  Lock,
  Mic,
  Monitor,
  MonitorCheck,
  PenLine,
  Play,
  Plus,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  AssessmentQuizType,
  OnlineQuiz,
  ProctoringViolationEvent,
  ProctoringViolationType,
  QuizAttempt,
  QuizQuestion,
  QuizQuestionType,
} from '../types/school';
import { ProctoringLiveMonitor } from './proctoring/ProctoringLiveMonitor';
import {
  ProctoringMediaBundle,
  ProctoringSetupModal,
} from './proctoring/ProctoringSetupModal';
import { formatCountdown, getGradeColorClasses } from '../utils/grading';
import { SchoolEmblem } from './MotionPrimitives';
import { sanitizePlainText } from '../utils/sanitize';
import { localizeSubject, tr } from '../i18n/localize';

interface QuizCenterProps {
  mode: 'student' | 'teacher';
}

function createEmptyQuestion(type: QuizQuestionType = 'mcq', suffix = ''): QuizQuestion {
  return {
    id: `qd_${Date.now()}${suffix}`,
    type,
    text: '',
    options: type === 'open' ? [] : ['', '', '', ''],
    correctIndex: type === 'open' ? -1 : 0,
    expectedAnswer: type === 'open' ? '' : undefined,
    points: 1,
    explanation: '',
  };
}

export const QuizCenter: React.FC<QuizCenterProps> = ({ mode }) => {
  const {
    state,
    currentUser,
    createOnlineQuiz,
    parseQuizDocx,
    verifyQuizPin,
    startQuizSession,
    fetchQuizReview,
    submitQuizAttempt,
    gradeQuizAttempt,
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

  // Student quiz / kiosk runner state
  const [activeQuiz, setActiveQuiz] = useState<OnlineQuiz | null>(null);
  const [isKioskActive, setIsKioskActive] = useState(false);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [kioskWarningVisible, setKioskWarningVisible] = useState(false);

  // Student proctoring state
  const [proctorGateQuiz, setProctorGateQuiz] = useState<OnlineQuiz | null>(null);
  const [isProctoringActive, setIsProctoringActive] = useState(false);
  const [proctorCamOn, setProctorCamOn] = useState(false);
  const [proctorMicOn, setProctorMicOn] = useState(false);
  const [proctorScreenOn, setProctorScreenOn] = useState(false);
  const [proctorUploading, setProctorUploading] = useState(false);
  const [teacherWarning, setTeacherWarning] = useState<{
    fromName: string;
    text: string;
    timestamp: string;
  } | null>(null);

  const camPreviewRef = useRef<HTMLVideoElement | null>(null);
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

  // Teacher live monitor tab
  const [teacherTab, setTeacherTab] = useState<'create' | 'manage' | 'live'>('create');

  // PIN gate modal state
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

  // Teacher inspection & manual grading state
  const [teacherInspecting, setTeacherInspecting] = useState<{
    quiz: OnlineQuiz;
    attemptId: string | null;
  } | null>(null);
  const [openScoresDraft, setOpenScoresDraft] = useState<Record<string, string>>({});
  const [openFeedbackDraft, setOpenFeedbackDraft] = useState<Record<string, string>>({});
  const [savingGrade, setSavingGrade] = useState(false);

  // Refs to ensure timer expiry always reads latest answers, openAnswers, and tabSwitchCount
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const openAnswersRef = useRef(openAnswers);
  openAnswersRef.current = openAnswers;
  const tabSwitchRef = useRef(tabSwitchCount);
  tabSwitchRef.current = tabSwitchCount;
  const isKioskRef = useRef(isKioskActive);
  isKioskRef.current = isKioskActive;

  // Teacher quiz builder state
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

  const studentClassQuizzes = useMemo(() => {
    if (mode === 'student' && currentUser?.classId) {
      return state.quizzes.filter((q) => q.classId === currentUser.classId);
    }
    return state.quizzes;
  }, [state.quizzes, mode, currentUser]);

  // Keep draft inputs synced when teacher switches between inspected student attempts
  const activeInspectedAttempt = useMemo(() => {
    if (!teacherInspecting || !teacherInspecting.attemptId) return null;
    return (
      state.quizAttempts.find((a) => a.id === teacherInspecting.attemptId) || null
    );
  }, [teacherInspecting, state.quizAttempts]);

  useEffect(() => {
    if (!teacherInspecting || !activeInspectedAttempt) {
      setOpenScoresDraft({});
      setOpenFeedbackDraft({});
      return;
    }
    const scoresInit: Record<string, string> = {};
    const fbInit: Record<string, string> = {};
    teacherInspecting.quiz.questions.forEach((q) => {
      if (q.type === 'open') {
        const s = activeInspectedAttempt.openScores?.[q.id];
        scoresInit[q.id] = s !== undefined ? String(s) : '0';
        fbInit[q.id] = activeInspectedAttempt.openFeedback?.[q.id] || '';
      }
    });
    setOpenScoresDraft(scoresInit);
    setOpenFeedbackDraft(fbInit);
  }, [teacherInspecting, activeInspectedAttempt]);

  const exitFullscreenSafely = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {
      // ignore fullscreen restrictions inside embedded iframes
    }
  }, []);

  const enterFullscreenSafely = useCallback(() => {
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // ignore fullscreen restrictions inside embedded iframes
    }
  }, []);

  const formatNowStamp = useCallback(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}`;
  }, []);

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
    [formatNowStamp, sendWsMessage]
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

      camMicStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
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
    [currentUser?.fullName, formatNowStamp, lang, saveProctoringRecording, sendWsMessage, showToast, uploadSchoolFile]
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
  }, [activeQuiz, exitFullscreenSafely, stopProctorMediaAndUpload, submitQuizAttempt]);

  // Timer tick while taking a test or KSQ/BSQ exam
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

  // Lock Mind AI during any active KSQ/BSQ or Kiosk assessment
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

  // Kiosk anti-cheat tab-switch & focus tracking (+ proctoring violation relay)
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

  // Active proctoring: live WS frames, audio level meter, composite MediaRecorder, teacher warnings
  useEffect(() => {
    if (!activeQuiz || !isProctoringActive) return;
    const camStream = camMicStreamRef.current;
    const screenStream = screenStreamRef.current;
    if (!camStream || !screenStream) return;

    if (camPreviewRef.current) {
      camPreviewRef.current.srcObject = camStream;
    }

    // Track end listeners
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
    camStream.getVideoTracks().forEach((t) => t.addEventListener('ended', onCamEnded));
    camStream.getAudioTracks().forEach((t) => t.addEventListener('ended', onMicEnded));
    screenStream.getVideoTracks().forEach((t) => t.addEventListener('ended', onScreenEnded));

    // Hidden video elements for canvas drawing
    const camEl = document.createElement('video');
    camEl.muted = true;
    camEl.playsInline = true;
    camEl.srcObject = camStream;
    camEl.play().catch(() => {});

    const screenEl = document.createElement('video');
    screenEl.muted = true;
    screenEl.playsInline = true;
    screenEl.srcObject = screenStream;
    screenEl.play().catch(() => {});

    // Web Audio API microphone volume analyser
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

    // Composite recording canvas (Screen Share + Camera PiP at 720p)
    const recCanvas = document.createElement('canvas');
    recCanvas.width = 1280;
    recCanvas.height = 720;
    const recCtx = recCanvas.getContext('2d');

    const drawComposite = () => {
      if (!recCtx) return;
      recCtx.fillStyle = '#1F2430';
      recCtx.fillRect(0, 0, recCanvas.width, recCanvas.height);
      if (screenEl.readyState >= 2) {
        recCtx.drawImage(screenEl, 0, 0, recCanvas.width, recCanvas.height);
      }
      if (camEl.readyState >= 2) {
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
    recordIntervalRef.current = setInterval(drawComposite, 125); // 8 fps keeps screen text crisp with low bitrate

    // Start MediaRecorder (prioritize efficient WebM VP8/Opus ~280 kbps so 45-min exam stays ~40-70 MB)
    try {
      const canvasStream = recCanvas.captureStream(8);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
      camStream.getAudioTracks().forEach((t) => tracks.push(t));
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
        ? {
            mimeType: preferredMime,
            videoBitsPerSecond: 280_000,
            audioBitsPerSecond: 32_000,
          }
        : {
            videoBitsPerSecond: 280_000,
            audioBitsPerSecond: 32_000,
          };
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(combined, recorderOptions);
      } catch {
        recorder = new MediaRecorder(combined);
      }
      recorderMimeRef.current = recorder.mimeType || preferredMime || 'video/webm';
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.start(5000);
      recorderRef.current = recorder;
    } catch {
      // Recording unavailable in browser
    }

    // Thumbnail canvases for live WebSocket relay (dynamically scaled on weak networks)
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
        cameraOn: camStream.getVideoTracks().some((t) => t.readyState === 'live'),
        micOn: camStream.getAudioTracks().some((t) => t.readyState === 'live'),
        screenOn: screenStream.getVideoTracks().some((t) => t.readyState === 'live'),
        recordingActive: Boolean(recorderRef.current && recorderRef.current.state === 'recording'),
        questionIndex: questionIdxRef.current,
        totalQuestions: activeQuiz.questions.length,
        tabSwitchCount: tabSwitchRef.current,
      });
    };

    sendJoin();

    let spikeStreak = 0;
    let lastSpikeReportMs = 0;
    let qualityTier: 0 | 1 | 2 = 0; // 0 = standard, 1 = reduced, 2 = low-bandwidth
    let healthyStreak = 0;

    const QUALITY_PRESETS = [
      { camW: 320, camH: 180, camQ: 0.48, scrW: 480, scrH: 270, scrQ: 0.44 },
      { camW: 240, camH: 135, camQ: 0.34, scrW: 360, scrH: 202, scrQ: 0.32 },
      { camW: 192, camH: 108, camQ: 0.24, scrW: 288, scrH: 162, scrQ: 0.22 },
    ] as const;

    const resolveNetworkTierCap = (): 0 | 1 | 2 => {
      const conn = (
        navigator as Navigator & {
          connection?: {
            effectiveType?: string;
            saveData?: boolean;
            downlink?: number;
            rtt?: number;
          };
        }
      ).connection;
      if (!conn) return 0;
      if (
        conn.saveData ||
        conn.effectiveType === 'slow-2g' ||
        conn.effectiveType === '2g' ||
        (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.7) ||
        (typeof conn.rtt === 'number' && conn.rtt > 600)
      ) {
        return 2;
      }
      if (
        conn.effectiveType === '3g' ||
        (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 1.8) ||
        (typeof conn.rtt === 'number' && conn.rtt > 300)
      ) {
        return 1;
      }
      return 0;
    };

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

      const camLive = camStream.getVideoTracks().some((t) => t.readyState === 'live');
      const micLive = camStream.getAudioTracks().some((t) => t.readyState === 'live');
      const scrLive = screenStream.getVideoTracks().some((t) => t.readyState === 'live');

      const minTierFromNet = resolveNetworkTierCap();
      if (qualityTier < minTierFromNet) {
        qualityTier = minTierFromNet;
      }
      const preset = QUALITY_PRESETS[qualityTier];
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
        if (qualityTier < 2) {
          qualityTier = (qualityTier + 1) as 1 | 2;
        }
        // Send lightweight telemetry-only update when socket was backpressured on images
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
      if (recordIntervalRef.current) {
        clearInterval(recordIntervalRef.current);
        recordIntervalRef.current = null;
      }
      unsubscribe();
      camStream.getVideoTracks().forEach((t) => t.removeEventListener('ended', onCamEnded));
      camStream.getAudioTracks().forEach((t) => t.removeEventListener('ended', onMicEnded));
      screenStream.getVideoTracks().forEach((t) => t.removeEventListener('ended', onScreenEnded));
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
    };
  }, [activeQuiz, isProctoringActive, reportProctorViolation, sendWsMessage, subscribeProctoringWs]);

  const isQuizProctored = (quiz: OnlineQuiz) => {
    if (quiz.kioskRequired === false) return false;
    if (quiz.proctoringMode === 'video') return true;
    if (quiz.proctoringMode === 'light') return false;
    return quiz.proctoringRequired === true;
  };

  const launchExamSession = (quiz: OnlineQuiz, media?: ProctoringMediaBundle) => {
    const useKiosk =
      quiz.kioskRequired !== false &&
      (Boolean(quiz.kioskRequired) ||
        quiz.assessmentType === 'KSQ' ||
        quiz.assessmentType === 'BSQ');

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

  // Teacher builder handlers
  const addQuestionDraft = (type: QuizQuestionType = 'mcq') => {
    setQuestionsDraft((prev) => [
      ...prev,
      createEmptyQuestion(type, `_${prev.length}`),
    ]);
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

  const handleSaveManualGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherInspecting || !activeInspectedAttempt) return;

    const scoresPayload: Record<string, number> = {};
    const feedbackPayload: Record<string, string> = {};
    teacherInspecting.quiz.questions.forEach((q) => {
      if (q.type === 'open') {
        const rawNum = Number(openScoresDraft[q.id] ?? 0);
        const maxPts = q.points ?? 1;
        scoresPayload[q.id] = Number.isFinite(rawNum)
          ? Math.min(maxPts, Math.max(0, rawNum))
          : 0;
        const fb = (openFeedbackDraft[q.id] || '').trim();
        if (fb) feedbackPayload[q.id] = fb;
      }
    });

    setSavingGrade(true);
    await gradeQuizAttempt({
      attemptId: activeInspectedAttempt.id,
      openScores: scoresPayload,
      openFeedback: feedbackPayload,
    });
    setSavingGrade(false);
  };

  // 1. ACTIVE EXAM RUNNER (LOCKED KIOSK OVERLAY OR STANDARD TEST VIEW)
  if (activeQuiz) {
    const q = activeQuiz.questions[questionIdx];
    const total = activeQuiz.questions.length;
    const answeredCount = activeQuiz.questions.filter((item) =>
      item.type === 'open'
        ? Boolean(openAnswers[item.id]?.trim())
        : answers[item.id] !== undefined
    ).length;
    const examType = activeQuiz.assessmentType || 'Practice';

    const examBody = (
      <div className={isKioskActive ? 'max-w-4xl w-full mx-auto space-y-6' : 'space-y-6'}>
        {isKioskActive && (
          <div className="rounded-lg bg-[#1F2430] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-4 border border-slate-700">
            <div className="flex items-center gap-3 min-w-0">
              <SchoolEmblem size="sm" />
              <div className="min-w-0">
                <div className="text-xs text-blue-300 font-semibold flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    147 THFL · {t('kioskModeBadge')} ({examType})
                  </span>
                </div>
                <div className="font-display font-bold text-sm sm:text-base truncate">
                  {currentUser?.fullName} · {localizeSubject(activeQuiz.subject, lang)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-600 bg-slate-800/90 text-slate-300 text-xs font-semibold">
                <Lock className="w-3.5 h-3.5 text-amber-400" />
                <span>{t('mindAiLockedShort')}</span>
              </div>
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono tabular-nums text-xs font-semibold ${
                  tabSwitchCount > 0
                    ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                    : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                }`}
              >
                <MonitorCheck className="w-3.5 h-3.5" />
                <span>
                  {t('kioskFocusLossLabel')}: {tabSwitchCount}
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-mono tabular-nums text-sm font-bold">
                <Clock className="w-4 h-4" />
                <span>{formatCountdown(secondsLeft)}</span>
              </div>
              <button
                type="button"
                onClick={completeActiveExam}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap"
              >
                {t('quizFinishCountPrefix')} ({answeredCount}/{total})
              </button>
            </div>
          </div>
        )}

        {isProctoringActive && (
          <div className="rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono font-bold text-rose-400">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                REC
              </span>
              <span className={`inline-flex items-center gap-1 ${proctorCamOn ? 'text-emerald-400' : 'text-rose-400'}`}>
                <Camera className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Kamera', 'Камера', 'Cam')}</span>
              </span>
              <span className={`inline-flex items-center gap-1 ${proctorMicOn ? 'text-emerald-400' : 'text-rose-400'}`}>
                <Mic className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Səs', 'Звук', 'Mic')}</span>
              </span>
              <span className={`inline-flex items-center gap-1 ${proctorScreenOn ? 'text-emerald-400' : 'text-rose-400'}`}>
                <Monitor className="w-3.5 h-3.5" />
                <span>{tr(lang, 'Ekran', 'Экран', 'Screen')}</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-200 hidden sm:inline">
                {tr(
                  lang,
                  'Müəllim canlı izləyir',
                  'Онлайн-контроль учителя',
                  'Live proctoring active'
                )}
              </span>
              <div className="w-16 h-10 rounded-md overflow-hidden border border-slate-600 bg-black">
                <video
                  ref={camPreviewRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              </div>
            </div>
          </div>
        )}

        {teacherWarning && (
          <div className="rounded-lg border border-amber-400 bg-amber-50 dark:bg-amber-950/70 px-4 py-3 flex items-center justify-between gap-3 text-xs font-semibold text-amber-900 dark:text-amber-100 shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                <strong>{teacherWarning.fromName}:</strong> {teacherWarning.text}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTeacherWarning(null)}
              className="p-1 rounded-md hover:bg-amber-200/60"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isKioskActive && kioskWarningVisible && (
          <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 flex items-center justify-between gap-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{t('kioskWarningBanner')}</span>
            </div>
            <button
              type="button"
              onClick={() => setKioskWarningVisible(false)}
              className="p-1 rounded-md hover:bg-rose-200/50"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!isKioskActive && (
          <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                {localizeSubject(activeQuiz.subject, lang)} · {questionIdx + 1} / {total}
              </div>
              <h2 className="font-display text-lg font-bold">{activeQuiz.title}</h2>
            </div>

            <div className="flex items-center gap-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 font-mono tabular-nums text-sm font-bold">
                <Clock className="w-4 h-4" />
                <span>{formatCountdown(secondsLeft)}</span>
              </div>
              <button
                type="button"
                onClick={completeActiveExam}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                {t('quizFinishCountPrefix')} ({answeredCount}/{total})
              </button>
            </div>
          </div>
        )}

        {activeQuiz.attachmentFileId && activeQuiz.attachmentFileName && (
          <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 min-w-0">
              <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
              <span className="truncate font-medium">
                {tr(lang, 'Əlavə edilmiş Word sənədi:', 'Прикреплённый Word-документ:', 'Attached Word document:')}{' '}
                <strong className="text-[#1F2430] dark:text-white">
                  {activeQuiz.attachmentFileName}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                void downloadProtectedFile(
                  activeQuiz.attachmentFileId!,
                  activeQuiz.attachmentFileName!
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{tr(lang, 'Endir (.docx)', 'Скачать (.docx)', 'Download (.docx)')}</span>
            </button>
          </div>
        )}

        {/* Question Navigator */}
        <div className="flex flex-wrap gap-2">
          {activeQuiz.questions.map((item, idx) => {
            const isCurrent = idx === questionIdx;
            const isAnswered =
              item.type === 'open'
                ? Boolean(openAnswers[item.id]?.trim())
                : answers[item.id] !== undefined;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setQuestionIdx(idx)}
                className={`w-9 h-9 rounded-lg border font-mono tabular-nums text-xs font-bold transition-colors ${
                  isCurrent
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : isAnswered
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-[#7A8296] dark:text-slate-300'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Question Card */}
        {q && (
          <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 sm:p-8 space-y-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-[#7A8296] dark:text-slate-400">
              <span>
                {activeQuiz.title} · {questionIdx + 1} / {total}
              </span>
              <span>
                {q.type === 'open'
                  ? tr(lang, 'Açıq sual', 'Открытый вопрос', 'Open-ended')
                  : tr(lang, 'Test sualı', 'Тестовый вопрос', 'Multiple choice')}{' '}
                · {q.points ?? 1} {tr(lang, 'bal', 'балл', 'pt')}
              </span>
            </div>

            <h3 className="font-display text-lg sm:text-xl font-bold leading-snug text-[#1F2430] dark:text-white whitespace-pre-line">
              {questionIdx + 1}. {q.text}
            </h3>

            {q.type === 'open' ? (
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#7A8296] dark:text-slate-300">
                  <PenLine className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>
                    {tr(
                      lang,
                      'Cavabınızı aşağıdakı sahəyə ətraflı yazın:',
                      'Подробно напишите ваш ответ ниже:',
                      'Write your detailed answer below:'
                    )}
                  </span>
                </label>
                <textarea
                  rows={5}
                  maxLength={2500}
                  value={openAnswers[q.id] || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setOpenAnswers((prev) => ({ ...prev, [q.id]: val }));
                  }}
                  placeholder={tr(
                    lang,
                    'Həll yolunu və ya izahınızı buraya yazın...',
                    'Введите решение или пояснение...',
                    'Enter your solution or explanation...'
                  )}
                  className="w-full px-4 py-3 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-sm text-[#1F2430] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
                <div className="text-xs font-mono tabular-nums text-[#7A8296] dark:text-slate-400 text-right">
                  {(openAnswers[q.id] || '').length} / 2500
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {q.options.map((opt, idx) => {
                  const chosen = answers[q.id] === idx;
                  const letter = ['A', 'B', 'C', 'D', 'E', 'F'][idx] || String(idx + 1);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                      className={`w-full text-left px-4 py-3.5 rounded-lg border transition-all flex items-center gap-3 ${
                        chosen
                          ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40 text-[#1F2430] dark:text-white ring-1 ring-[#2563EB]'
                          : 'border-[#E8ECF5] dark:border-[#28324A] hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                          chosen
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-[#7A8296] dark:text-slate-300'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-sm font-medium">{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#28324A]">
              <button
                type="button"
                disabled={questionIdx === 0}
                onClick={() => setQuestionIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 disabled:opacity-40 text-xs font-semibold"
              >
                {t('prevQuestion')}
              </button>
              {questionIdx < total - 1 ? (
                <button
                  type="button"
                  onClick={() => setQuestionIdx((i) => Math.min(total - 1, i + 1))}
                  className="px-4 py-2 rounded-lg bg-[#5B6CF9] dark:bg-[#2563EB] text-white text-xs font-semibold"
                >
                  {t('nextQuestion')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={completeActiveExam}
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  {t('quizCompleteBtn')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );

    if (isKioskActive) {
      return (
        <div className="fixed inset-0 z-50 bg-[#F7F8FC] dark:bg-[#151C2C] overflow-y-auto p-4 sm:p-8 flex flex-col justify-center">
          {examBody}
        </div>
      );
    }

    return examBody;
  }

  // 2. STUDENT RESULT & ANSWER REVIEW SCREEN
  if (reviewAttempt) {
    const { quiz, attempt } = reviewAttempt;
    return (
      <div className="space-y-6">
        {proctorUploading && (
          <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-4 py-3 text-xs font-semibold text-[#5B6CF9] dark:text-blue-200 flex items-center gap-2">
            <Video className="w-4 h-4 animate-pulse" />
            <span>
              {tr(
                lang,
                'Video qeyd arxivə yüklənir, səhifəni bağlamayın.',
                'Видеозапись загружается в архив, не закрывайте страницу.',
                'Uploading recording to archive, keep this page open.'
              )}
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={() => setReviewAttempt(null)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('backToQuizCenter')}</span>
        </button>

        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                {localizeSubject(quiz.subject, lang)} · {attempt.assessmentType || quiz.assessmentType || 'Practice'} ·{' '}
                {t('quizCompletedLabel')}: {attempt.completedAt}
              </div>
              <h2 className="font-display text-2xl font-bold mt-1">{quiz.title}</h2>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-xs text-[#7A8296]">
                  {attempt.pendingManualReview
                    ? tr(lang, 'İlkin nəticə (açıq suallar gözləyir)', 'Предв. результат', 'Preliminary score')
                    : t('quizFinalResult')}
                </div>
                <div className="font-mono tabular-nums text-2xl font-bold">
                  {attempt.score} / {attempt.maxScore} ({attempt.percentage}%)
                </div>
              </div>
              <span
                className={`w-12 h-12 rounded-lg border font-mono tabular-nums text-xl font-bold flex items-center justify-center ${getGradeColorClasses(
                  attempt.grade5
                )}`}
              >
                {attempt.grade5}
              </span>
            </div>
          </div>

          {(attempt.syncedToJournal || attempt.kioskUsed || attempt.pendingManualReview || attempt.reviewedByTeacher) && (
            <div className="pt-3 border-t border-slate-100 dark:border-[#28324A] flex flex-wrap gap-3 text-xs">
              {attempt.pendingManualReview && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 font-semibold">
                  <Clock className="w-4 h-4" />
                  <span>
                    {tr(
                      lang,
                      'Açıq suallar müəllim yoxlamasını gözləyir',
                      'Открытые вопросы ожидают проверки учителя',
                      'Open questions awaiting teacher review'
                    )}
                  </span>
                </div>
              )}
              {attempt.reviewedByTeacher && !attempt.pendingManualReview && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {tr(lang, 'Yoxladı:', 'Проверил:', 'Reviewed by:')} {attempt.reviewedByTeacher} ({attempt.reviewedAt})
                  </span>
                </div>
              )}
              {attempt.syncedToJournal && !attempt.pendingManualReview && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{t('kioskSyncedConfirm')}</span>
                </div>
              )}
              {attempt.kioskUsed && (
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold ${
                    (attempt.tabSwitchCount ?? 0) === 0
                      ? 'bg-blue-500/10 border-blue-500/25 text-[#5B6CF9] dark:text-blue-300'
                      : 'bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <MonitorCheck className="w-4 h-4" />
                  <span>
                    {(attempt.tabSwitchCount ?? 0) === 0
                      ? t('kioskIntegrityClean')
                      : `${t('kioskFocusLossLabel')}: ${attempt.tabSwitchCount}`}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Detailed Question Review */}
        <div className="space-y-4">
          {quiz.questions.map((q, idx) => {
            if (q.type === 'open') {
              const studentAnswer = attempt.openAnswers?.[q.id] || '';
              const awarded = attempt.openScores?.[q.id];
              const feedback = attempt.openFeedback?.[q.id];
              const maxPts = q.points ?? 1;
              return (
                <div
                  key={q.id}
                  className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold text-sm sm:text-base whitespace-pre-line">
                      {idx + 1}. {q.text}
                    </h3>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#7A8296] dark:text-slate-300 shrink-0">
                      {attempt.pendingManualReview && awarded === undefined
                        ? tr(lang, 'Yoxlanılır', 'Проверяется', 'Pending')
                        : `${awarded ?? 0} / ${maxPts} ${tr(lang, 'bal', 'балл', 'pt')}`}
                    </span>
                  </div>

                  <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-3.5 text-xs space-y-1">
                    <div className="font-semibold text-[#7A8296]">
                      {tr(lang, 'Sizin cavabınız:', 'Ваш ответ:', 'Your answer:')}
                    </div>
                    <div className="text-[#1F2430] dark:text-slate-100 whitespace-pre-line">
                      {studentAnswer || '—'}
                    </div>
                  </div>

                  {q.expectedAnswer && (
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-xs space-y-1">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {tr(lang, 'Nümunə cavab / meyar:', 'Эталонный ответ:', 'Model answer:')}
                      </div>
                      <div className="text-slate-700 dark:text-slate-200 whitespace-pre-line">
                        {q.expectedAnswer}
                      </div>
                    </div>
                  )}

                  {feedback && (
                    <div className="rounded-lg border border-blue-500/30 bg-blue-500/5 p-3.5 text-xs space-y-1">
                      <div className="font-semibold text-[#5B6CF9] dark:text-blue-300">
                        {tr(lang, 'Müəllim rəyi:', 'Комментарий учителя:', 'Teacher feedback:')}
                      </div>
                      <div className="text-slate-700 dark:text-slate-200 whitespace-pre-line">
                        {feedback}
                      </div>
                    </div>
                  )}

                  {q.explanation && (
                    <div className="text-xs text-[#7A8296] dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-lg px-3 py-2">
                      {t('quizExplanationPrefix')} {q.explanation}
                    </div>
                  )}
                </div>
              );
            }

            const chosen = attempt.answers[q.id];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-sm sm:text-base">
                    {idx + 1}. {q.text}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-semibold shrink-0 ${
                      isCorrect
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    {isCorrect ? t('quizCorrectBadge') : t('quizWrongBadge')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {q.options.map((opt, oIdx) => {
                    const isRightOpt = oIdx === q.correctIndex;
                    const isUserOpt = oIdx === chosen;
                    let cls =
                      'border-[#E8ECF5] dark:border-[#28324A] text-[#7A8296] dark:text-slate-300';
                    if (isRightOpt) {
                      cls =
                        'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-semibold';
                    } else if (isUserOpt && !isRightOpt) {
                      cls =
                        'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 font-semibold';
                    }
                    return (
                      <div key={oIdx} className={`px-3 py-2 rounded-lg border ${cls}`}>
                        {['A', 'B', 'C', 'D', 'E', 'F'][oIdx] || oIdx + 1}. {opt}
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="text-xs text-[#7A8296] dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-lg px-3 py-2">
                    {t('quizExplanationPrefix')} {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 3. TEACHER STUDENT ATTEMPT INSPECTOR & MANUAL GRADER SCREEN
  if (mode === 'teacher' && teacherInspecting) {
    const inspectedQuiz = teacherInspecting.quiz;
    const quizAttempts = state.quizAttempts.filter((a) => a.quizId === inspectedQuiz.id);
    const clsName = state.classes.find((c) => c.id === inspectedQuiz.classId)?.name || '';
    const hasOpenQuestions = inspectedQuiz.questions.some((q) => q.type === 'open');

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setTeacherInspecting(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('backToQuizCenter')}</span>
          </button>

          {inspectedQuiz.attachmentFileId && inspectedQuiz.attachmentFileName && (
            <button
              type="button"
              onClick={() =>
                void downloadProtectedFile(
                  inspectedQuiz.attachmentFileId!,
                  inspectedQuiz.attachmentFileName!
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>{inspectedQuiz.attachmentFileName}</span>
            </button>
          )}
        </div>

        <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#2563EB] dark:text-blue-400">
                {clsName} · {localizeSubject(inspectedQuiz.subject, lang)} ·{' '}
                {inspectedQuiz.assessmentType || 'Practice'} · {inspectedQuiz.questions.length}{' '}
                {t('quizQuestionWord')}
              </div>
              <h2 className="font-display text-2xl font-bold mt-1">{inspectedQuiz.title}</h2>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#7A8296]">
              {tr(lang, 'Təhvil verən şagirdlər:', 'Сдали тест:', 'Submissions:')}{' '}
              <strong className="text-[#1F2430] dark:text-white">{quizAttempts.length}</strong>
            </div>
          </div>

          {quizAttempts.length === 0 ? (
            <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-8 text-center text-sm text-[#7A8296]">
              {tr(
                lang,
                'Bu test üzrə hələ heç bir şagird cavab göndərməyib.',
                'Ни один ученик еще не сдал этот тест.',
                'No student has submitted this quiz yet.'
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7A8296] dark:text-slate-300">
                <Users className="w-4 h-4 text-[#2563EB]" />
                <span>
                  {tr(lang, 'Şagirdi seçin:', 'Выберите ученика:', 'Select student attempt:')}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {quizAttempts.map((att) => {
                  const isSelected = activeInspectedAttempt?.id === att.id;
                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() =>
                        setTeacherInspecting({ quiz: inspectedQuiz, attemptId: att.id })
                      }
                      className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors flex items-center gap-2 ${
                        isSelected
                          ? 'bg-[#5B6CF9] dark:bg-[#2563EB] border-transparent text-white'
                          : 'border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{att.studentName}</span>
                      <span className="font-mono tabular-nums opacity-90">
                        {att.percentage}% ({att.grade5})
                      </span>
                      {att.pendingManualReview && (
                        <span className="text-xs underline">
                          {tr(lang, 'Yoxla', 'Проверить', 'Grade')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {activeInspectedAttempt && (
          <form onSubmit={handleSaveManualGrade} className="space-y-4">
            <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold">
                  {activeInspectedAttempt.studentName}
                </h3>
                <div className="text-xs text-[#7A8296] mt-0.5 flex flex-wrap items-center gap-2">
                  <span>
                    {tr(lang, 'Tamamlandı:', 'Завершено:', 'Completed:')}{' '}
                    {activeInspectedAttempt.completedAt}
                  </span>
                  {activeInspectedAttempt.kioskUsed && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {t('kioskFocusLossLabel')}: {activeInspectedAttempt.tabSwitchCount ?? 0}
                      </span>
                    </>
                  )}
                  {activeInspectedAttempt.reviewedByTeacher && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        {tr(lang, 'Yoxladı:', 'Проверил:', 'Graded by:')}{' '}
                        {activeInspectedAttempt.reviewedByTeacher}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-xs text-[#7A8296]">
                    {activeInspectedAttempt.pendingManualReview
                      ? tr(lang, 'Yoxlama gözləyir', 'Ожидает проверки', 'Awaiting review')
                      : tr(lang, 'Yekun bal', 'Итоговый балл', 'Total score')}
                  </div>
                  <div className="font-mono tabular-nums text-xl font-bold">
                    {activeInspectedAttempt.score} / {activeInspectedAttempt.maxScore} (
                    {activeInspectedAttempt.percentage}%)
                  </div>
                </div>
                <span
                  className={`w-11 h-11 rounded-lg border font-mono tabular-nums text-lg font-bold flex items-center justify-center ${getGradeColorClasses(
                    activeInspectedAttempt.grade5
                  )}`}
                >
                  {activeInspectedAttempt.grade5}
                </span>
              </div>
            </div>

            {inspectedQuiz.questions.map((q, idx) => {
              const maxPts = q.points ?? 1;
              if (q.type === 'open') {
                const studentText = activeInspectedAttempt.openAnswers?.[q.id] || '';
                return (
                  <div
                    key={q.id}
                    className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h4 className="font-semibold text-sm sm:text-base whitespace-pre-line">
                        {idx + 1}. {q.text}
                      </h4>
                      <span className="text-xs font-mono tabular-nums text-[#7A8296] shrink-0">
                        {tr(lang, 'Açıq sual', 'Открытый', 'Open')} · max {maxPts} {tr(lang, 'bal', 'б.', 'pt')}
                      </span>
                    </div>

                    <div className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-[#F7F8FC] dark:bg-slate-950 p-3.5 text-xs space-y-1">
                      <div className="font-semibold text-[#7A8296]">
                        {tr(lang, 'Şagirdin cavabı:', 'Ответ ученика:', 'Student answer:')}
                      </div>
                      <div className="text-sm text-[#1F2430] dark:text-white whitespace-pre-line">
                        {studentText || tr(lang, 'Cavab yazılmayıb.', 'Ответ не дан.', 'No answer submitted.')}
                      </div>
                    </div>

                    {q.expectedAnswer && (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs space-y-1">
                        <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                          {tr(lang, 'Nümunə cavab:', 'Эталон:', 'Model answer:')}
                        </div>
                        <div className="whitespace-pre-line">{q.expectedAnswer}</div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
                      <div className="sm:col-span-3">
                        <label className="block text-xs font-semibold mb-1">
                          {tr(lang, `Verilən bal (0–${maxPts})`, `Балл (0–${maxPts})`, `Score (0–${maxPts})`)}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={maxPts}
                          step={0.5}
                          value={openScoresDraft[q.id] ?? '0'}
                          onChange={(e) =>
                            setOpenScoresDraft((p) => ({ ...p, [q.id]: e.target.value }))
                          }
                          className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
                        />
                      </div>
                      <div className="sm:col-span-9">
                        <label className="block text-xs font-semibold mb-1">
                          {tr(lang, 'Müəllim rəyi (istəyə bağlı)', 'Комментарий (необяз.)', 'Teacher feedback (optional)')}
                        </label>
                        <input
                          type="text"
                          value={openFeedbackDraft[q.id] || ''}
                          onChange={(e) =>
                            setOpenFeedbackDraft((p) => ({ ...p, [q.id]: e.target.value }))
                          }
                          placeholder={tr(
                            lang,
                            'Şagirdə izah və ya qeyd yazın...',
                            'Пояснение для ученика...',
                            'Add feedback for the student...'
                          )}
                          className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                );
              }

              const chosen = activeInspectedAttempt.answers[q.id];
              const isCorrect = chosen === q.correctIndex;
              return (
                <div
                  key={q.id}
                  className="rounded-lg border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="font-semibold text-sm sm:text-base">
                      {idx + 1}. {q.text}
                    </h4>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-mono tabular-nums font-semibold shrink-0 ${
                        isCorrect
                          ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {isCorrect ? `${maxPts}/${maxPts}` : `0/${maxPts}`}{' '}
                      {tr(lang, 'bal', 'б.', 'pt')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {q.options.map((opt, oIdx) => {
                      const isRightOpt = oIdx === q.correctIndex;
                      const isUserOpt = oIdx === chosen;
                      let cls =
                        'border-[#E8ECF5] dark:border-[#28324A] text-[#7A8296] dark:text-slate-300';
                      if (isRightOpt) {
                        cls =
                          'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-semibold';
                      } else if (isUserOpt && !isRightOpt) {
                        cls =
                          'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 font-semibold';
                      }
                      return (
                        <div key={oIdx} className={`px-3 py-2 rounded-lg border ${cls}`}>
                          {['A', 'B', 'C', 'D', 'E', 'F'][oIdx] || oIdx + 1}. {opt}
                          {isUserOpt &&
                            ` · (${tr(lang, 'Şagirdin seçimi', 'Выбор ученика', 'Student choice')})`}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {hasOpenQuestions && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingGrade}
                  className="px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {savingGrade
                    ? tr(lang, 'Yadda saxlanılır...', 'Сохранение...', 'Saving...')
                    : tr(
                        lang,
                        'Yoxlamanı təsdiqlə və balı yenilə',
                        'Подтвердить проверку и обновить балл',
                        'Confirm grading & update score'
                      )}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    );
  }

  // 4. TEACHER QUIZ & KSQ/BSQ KIOSK CREATOR + LIVE MONITOR VIEW
  if (mode === 'teacher') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">
              {t('quizTeacherTitle')}
            </h1>
            <p className="text-sm text-[#7A8296] dark:text-slate-400">
              {t('quizTeacherSub')}
            </p>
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
        <div className={teacherTab === 'create' ? 'space-y-5' : 'grid grid-cols-1 @3xl:grid-cols-2 gap-5 items-start'}>
          {/* Quiz & KSQ/BSQ Builder Form (only in 'create' choice) */}
          <form
            onSubmit={handlePublishQuiz}
            className={`${teacherTab === 'create' ? 'block' : 'hidden'} rounded-2xl border border-[#E8ECF5] dark:border-[#28324A] bg-white dark:bg-[#1E273B] p-5 sm:p-6 space-y-5`}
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
                  <span className="text-[#7A8296] font-mono tabular-nums shrink-0">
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
                <label className="block text-xs font-semibold mb-1">
                  {t('quizMinuteWord')}
                </label>
                <input
                  type="number"
                  min={2}
                  max={180}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-sm"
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
                      if (!next) {
                        setProctoringMode('light');
                      }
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

              {/* Sub-controls open ONLY when secure exam mode is active */}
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
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] font-mono text-xs tracking-widest focus:outline-none focus:border-[#2563EB]"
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

                  {/* Exam Supervision Mode Selector */}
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
                            {tr(
                              lang,
                              'Standart nəzarət',
                              'Стандартный контроль',
                              'Standard monitoring'
                            )}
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
                            className="w-14 px-2 py-1 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-white dark:bg-[#1E273B] font-mono text-xs text-center"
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

          {/* Published Tests & Results (only in 'manage' choice) */}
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
                        <span className="font-mono text-xs text-[#7A8296] dark:text-slate-300">
                          {kind}
                          {qz.accessPin ? ` · PIN: ${qz.accessPin}` : ''}
                        </span>
                      </div>
                      <div className="font-semibold text-sm">{qz.title}</div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="text-xs text-[#7A8296] dark:text-slate-300 font-mono tabular-nums">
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
                            onClick={() =>
                              setTeacherInspecting({
                                quiz: qz,
                                attemptId: attempts[0]?.id || null,
                              })
                            }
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
                              <span className="text-[#2563EB] font-mono">
                                ({att.assessmentType})
                              </span>
                            )}
                          </div>
                          <div className="text-[#7A8296] dark:text-slate-300 truncate">{qz?.title}</div>
                          <div className="text-xs text-[#7A8296] dark:text-slate-400 font-mono tabular-nums">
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
                            className={`font-mono tabular-nums font-bold ${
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
                              onClick={() =>
                                setTeacherInspecting({ quiz: qz, attemptId: att.id })
                              }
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
  }

  // 4. STUDENT TEST & KSQ/BSQ KIOSK LIST VIEW
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">
          {t('quizStudentTitle')}
        </h1>
        <p className="text-sm text-[#7A8296] dark:text-slate-400">
          {t('quizStudentSub')}
        </p>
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
            const isKiosk =
              qz.kioskRequired !== false &&
              (Boolean(qz.kioskRequired) ||
                qz.assessmentType === 'KSQ' ||
                qz.assessmentType === 'BSQ');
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
                    <span className="font-mono tabular-nums">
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
                        <span className="font-mono text-[#7A8296] dark:text-slate-400">
                          PIN (••••)
                        </span>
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
                      <div className="inline-flex items-center gap-2 text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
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
                        {isKiosk ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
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

      {/* CLASSROOM PIN GATE MODAL */}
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
              className="w-full px-4 py-2.5 rounded-lg border border-[#E8ECF5] dark:border-slate-700 bg-[#F7F8FC] dark:bg-slate-950 font-mono text-center text-base tracking-widest focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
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

      {/* PROCTORING CAMERA + MIC + SCREEN SETUP MODAL */}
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
