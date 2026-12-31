import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AuditLogEntry,
  ChatMessage,
  ProctoringRecording,
  SchoolState,
  SchoolUser,
  ToastMessage,
  UserRole,
} from '../types/school';
import { INITIAL_PUBLIC_SCHOOL_STATE } from '../data/publicSeed';
import {
  AppLanguage,
  AZ_TRANSLATIONS,
  getCachedTranslationDict,
  loadTranslationDict,
  TranslationDict,
  TranslationKey,
} from '../i18n/translations';
import {
  AUTH_TOKEN_KEY,
  getNowDateTimeStr,
  LANG_KEY,
  readStoredAuthToken,
  SchoolActionDeps,
  SchoolContextValue,
  THEME_KEY,
} from './school/types';
import { useAcademicActions } from './school/useAcademicActions';
import { useAdminActions } from './school/useAdminActions';
import { useCommunityActions } from './school/useCommunityActions';
import { useQuizAndFileActions } from './school/useQuizAndFileActions';

export type { SchoolContextValue } from './school/types';

const SchoolContext = createContext<SchoolContextValue | null>(null);

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<SchoolState>(INITIAL_PUBLIC_SCHOOL_STATE);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const initialStoredToken = readStoredAuthToken();
  const authTokenRef = useRef<string | null>(initialStoredToken);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => Boolean(initialStoredToken));

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('thfl147_snow');
      if (saved === 'off') return false;
      if (saved === 'on') return true;
    } catch {
      // ignore
    }
    return true;
  });

  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'az' || saved === 'ru' || saved === 'en') return saved;
    } catch {
      // ignore
    }
    return 'az';
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isAssessmentLockActive, setIsAssessmentLockActive] = useState(false);
  const [activeAssessmentName, setActiveAssessmentName] = useState<string | null>(null);

  const setAssessmentLock = useCallback((locked: boolean, examTitle?: string | null) => {
    setIsAssessmentLockActive(locked);
    setActiveAssessmentName(locked ? examTitle || null : null);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  const [langDicts, setLangDicts] = useState<Partial<Record<AppLanguage, TranslationDict>>>(() => {
    const cached = getCachedTranslationDict(lang);
    return cached && lang !== 'az'
      ? { az: AZ_TRANSLATIONS, [lang]: cached }
      : { az: AZ_TRANSLATIONS };
  });

  useEffect(() => {
    if (lang === 'az' || langDicts[lang]) return;
    let active = true;
    void loadTranslationDict(lang).then((dict) => {
      if (!active) return;
      setLangDicts((prev) => (prev[lang] === dict ? prev : { ...prev, [lang]: dict }));
    });
    return () => {
      active = false;
    };
  }, [lang, langDicts]);

  const setLang = useCallback((nextLang: AppLanguage) => {
    setLangState(nextLang);
    if (nextLang !== 'az' && !getCachedTranslationDict(nextLang)) {
      void loadTranslationDict(nextLang).then((dict) => {
        setLangDicts((prev) => (prev[nextLang] === dict ? prev : { ...prev, [nextLang]: dict }));
      });
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return langDicts[lang]?.[key] || AZ_TRANSLATIONS[key] || key;
    },
    [lang, langDicts]
  );

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    return state.users.find((u) => u.id === currentUserId) || null;
  }, [state.users, currentUserId]);
  const currentUserRef = useRef<SchoolUser | null>(currentUser);
  currentUserRef.current = currentUser;
  const stateRef = useRef<SchoolState>(state);
  stateRef.current = state;

  const wsRef = useRef<WebSocket | null>(null);
  const proctorListenersRef = useRef<Set<(event: Record<string, unknown>) => void>>(new Set());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, type: ToastMessage['type'] = 'success') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, type }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const getBearerToken = useCallback(async (): Promise<string | null> => {
    return authTokenRef.current || null;
  }, []);

  const apiRequest = useCallback(
    async <T = Record<string, unknown>>(
      url: string,
      options: { method?: string; body?: unknown; silentError?: boolean } = {}
    ): Promise<T | null> => {
      try {
        const token = await getBearerToken();
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch(url, {
          method: options.method || 'POST',
          headers,
          body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        });
        const data = (await res.json().catch(() => ({}))) as T & { error?: string };
        if (!res.ok) {
          if (!options.silentError) {
            showToast(data.error || 'Server əməliyyatı tamamlanmadı.', 'error');
          }
          return null;
        }
        return data;
      } catch {
        if (!options.silentError) {
          showToast('Şəbəkə xətası baş verdi.', 'error');
        }
        return null;
      }
    },
    [getBearerToken, showToast]
  );

  const appendLocalAudit = useCallback(
    (actionType: string, targetSummary: string, details: string): AuditLogEntry => {
      const actor = currentUserRef.current;
      return {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: getNowDateTimeStr(),
        actorName: actor?.fullName || 'Direktor',
        actorRole: actor?.role || 'admin',
        actionType,
        targetSummary,
        details,
      };
    },
    []
  );

  // Hydrate public homepage data and restore persistent authenticated session on mount
  useEffect(() => {
    let cancelled = false;
    let sessionRestored = false;

    (async () => {
      try {
        const res = await fetch('/api/public/bootstrap');
        const snapshot = res.ok ? ((await res.json()) as Partial<SchoolState>) : null;
        if (!cancelled && !sessionRestored && snapshot) {
          setState((prev) => ({
            ...prev,
            classes: snapshot.classes || prev.classes,
            rooms: (snapshot.rooms || prev.rooms)
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name)),
            bellSchedule: snapshot.bellSchedule || prev.bellSchedule,
            timetables: snapshot.timetables || prev.timetables,
            news: (snapshot.news || prev.news)
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date)),
            honors: snapshot.honors || prev.honors,
            olympiads: snapshot.olympiads || prev.olympiads,
            stemProjects: snapshot.stemProjects || prev.stemProjects,
          }));
        }
      } catch {
        // Fallback smoothly to initial seed if server warming up
      }
    })();

    const storedToken = authTokenRef.current;
    if (storedToken) {
      (async () => {
        const maxAttempts = 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          if (cancelled) return;
          try {
            const res = await fetch('/api/school/state', {
              method: 'GET',
              headers: {
                Authorization: `Bearer ${storedToken}`,
              },
            });
            if (cancelled) return;

            if (res.status === 401 || res.status === 403) {
              authTokenRef.current = null;
              try {
                localStorage.removeItem(AUTH_TOKEN_KEY);
              } catch {
                // ignore
              }
              setCurrentUserId(null);
              setIsAuthChecking(false);
              return;
            }

            if (res.ok) {
              const data = (await res.json().catch(() => ({}))) as {
                user?: SchoolUser;
                state?: SchoolState;
              };
              if (!cancelled && data.user && data.state) {
                sessionRestored = true;
                setState(data.state);
                setCurrentUserId(data.user.id);
                setIsAuthChecking(false);
                return;
              }
            }

            if (attempt < maxAttempts) {
              await new Promise((r) => setTimeout(r, attempt * 1200));
            }
          } catch {
            if (attempt < maxAttempts) {
              await new Promise((r) => setTimeout(r, attempt * 1200));
            }
          }
        }
        if (!cancelled) {
          setIsAuthChecking(false);
        }
      })();
    } else {
      setIsAuthChecking(false);
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Real-time WebSocket connection for instant internal messaging & live proctoring
  useEffect(() => {
    if (!currentUserId) {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
      return;
    }

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
        wsRef.current = ws;

        ws.onopen = () => {
          void getBearerToken().then((token) => {
            if (ws.readyState === WebSocket.OPEN && token) {
              ws.send(JSON.stringify({ type: 'auth', token }));
            } else if (ws.readyState === WebSocket.OPEN) {
              ws.close();
            }
          });
        };

        ws.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data) as {
              type?: string;
              messages?: ChatMessage[];
              message?: ChatMessage;
              senderId?: string;
              recipientId?: string;
            };

            if (payload.type === 'auth:error') {
              disposed = true;
              ws.close();
              return;
            }

            if (payload.type === 'chat:init' && Array.isArray(payload.messages)) {
              setState((prev) => {
                const map = new Map<string, ChatMessage>();
                prev.chatMessages.forEach((m) => map.set(m.id, m));
                payload.messages?.forEach((m) => {
                  map.set(m.id, m);
                });
                return {
                  ...prev,
                  chatMessages: Array.from(map.values()).sort((a, b) =>
                    a.createdAt.localeCompare(b.createdAt)
                  ),
                };
              });
              proctorListenersRef.current.forEach((listener) => {
                try {
                  listener({ type: 'ws:ready' });
                } catch {
                  // ignore listener error
                }
              });
            } else if (payload.type === 'chat:message' && payload.message) {
              const incoming = payload.message;
              let isNew = false;
              setState((prev) => {
                if (prev.chatMessages.some((m) => m.id === incoming.id)) {
                  return prev;
                }
                isNew = true;
                return {
                  ...prev,
                  chatMessages: [...prev.chatMessages, incoming],
                };
              });
              const active = currentUserRef.current;
              if (
                isNew &&
                active &&
                incoming.recipientId === active.id &&
                incoming.senderId !== active.id
              ) {
                showToast(
                  `Yeni mesaj (${incoming.senderName}): ${incoming.text.slice(0, 48)}${
                    incoming.text.length > 48 ? '...' : ''
                  }`,
                  'info'
                );
              }
            } else if (
              payload.type === 'chat:read' &&
              payload.senderId &&
              payload.recipientId
            ) {
              setState((prev) => ({
                ...prev,
                chatMessages: prev.chatMessages.map((m) =>
                  m.senderId === payload.senderId && m.recipientId === payload.recipientId
                    ? { ...m, readByRecipient: true }
                    : m
                ),
              }));
            } else if (payload.type && payload.type.startsWith('proctor:')) {
              const rawPayload = payload as unknown as Record<string, unknown>;
              if (payload.type === 'proctor:recording_saved' && rawPayload.recording) {
                const rec = rawPayload.recording as ProctoringRecording;
                setState((prev) => ({
                  ...prev,
                  proctoringRecordings: [
                    rec,
                    ...(prev.proctoringRecordings || []).filter((r) => r.id !== rec.id),
                  ],
                }));
              } else if (
                payload.type === 'proctor:recording_deleted' &&
                typeof rawPayload.recordingId === 'string'
              ) {
                const delId = rawPayload.recordingId;
                setState((prev) => ({
                  ...prev,
                  proctoringRecordings: (prev.proctoringRecordings || []).filter(
                    (r) => r.id !== delId
                  ),
                }));
              }
              proctorListenersRef.current.forEach((listener) => {
                try {
                  listener(rawPayload);
                } catch {
                  // ignore listener error
                }
              });
            }
          } catch {
            // ignore malformed frame
          }
        };

        ws.onclose = () => {
          if (!disposed) {
            reconnectTimer = setTimeout(connect, 2500);
          }
        };
      } catch {
        // ignore connection errors
      }
    };

    connect();
    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
  }, [currentUserId, getBearerToken, showToast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleSnow = useCallback(() => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('thfl147_snow', next ? 'on' : 'off');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: SchoolUser;
          state?: SchoolState;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user || !data.state) {
          return {
            ok: false,
            error: data.error || `Giriş uğursuz oldu (HTTP ${res.status}).`,
          };
        }
        authTokenRef.current = data.token;
        try {
          localStorage.setItem(AUTH_TOKEN_KEY, data.token);
        } catch {
          // ignore
        }
        setState(data.state);
        setCurrentUserId(data.user.id);
        setIsAuthChecking(false);
        showToast(`Xoş gəldiniz, ${data.user.fullName}`, 'success');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Serverə qoşularkən xəta baş verdi.' };
      }
    },
    [showToast]
  );

  const quickLogin = useCallback(
    async (role: UserRole): Promise<boolean> => {
      if (import.meta.env.VITE_ENABLE_DEMO_LOGIN !== 'true') {
        showToast('Demo giriş bu mühitdə deaktiv edilib.', 'error');
        return false;
      }
      try {
        const res = await fetch('/api/auth/demo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          user?: SchoolUser;
          state?: SchoolState;
          error?: string;
        };
        if (!res.ok || !data.token || !data.user || !data.state) {
          showToast(data.error || 'Demo giriş uğursuz oldu.', 'error');
          return false;
        }
        authTokenRef.current = data.token;
        try {
          localStorage.setItem(AUTH_TOKEN_KEY, data.token);
        } catch {
          // ignore
        }
        setState(data.state);
        setCurrentUserId(data.user.id);
        setIsAuthChecking(false);
        showToast(`${data.user.fullName} hesabına daxil olundu`, 'success');
        return true;
      } catch {
        showToast('Serverə qoşularkən xəta baş verdi.', 'error');
        return false;
      }
    },
    [showToast]
  );

  const logout = useCallback(() => {
    authTokenRef.current = null;
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch {
      // ignore
    }
    setCurrentUserId(null);
    setIsAuthChecking(false);

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    try {
      sessionStorage.removeItem('thfl147_view');
      sessionStorage.removeItem('thfl147_public_page');
    } catch {
      // ignore
    }

    setState((prev) => ({
      ...prev,
      users: [],
      grades: [],
      attendance: [],
      homeworks: [],
      homeworkSubmissions: [],
      exams: [],
      library: [],
      messages: [],
      chatMessages: [],
      notifications: [],
      quizzes: [],
      quizAttempts: [],
      approvalRequests: [],
      substitutions: [],
      roomBookings: [],
      disciplineRecords: [],
      directorAppointments: [],
      auditLogs: [],
      feedbacks: [],
    }));

    showToast('Çıxış edildi', 'info');
  }, [showToast]);

  const sendWsMessage = useCallback((payload: Record<string, unknown>): boolean => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      if (payload.type === 'proctor:frame' && ws.bufferedAmount > 256 * 1024) {
        return false;
      }
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const subscribeProctoringWs = useCallback(
    (listener: (event: Record<string, unknown>) => void): (() => void) => {
      proctorListenersRef.current.add(listener);
      return () => {
        proctorListenersRef.current.delete(listener);
      };
    },
    []
  );

  const deps: SchoolActionDeps = {
    state,
    setState,
    stateRef,
    currentUser,
    currentUserRef,
    apiRequest,
    getBearerToken,
    showToast,
    wsRef,
    authTokenRef,
    t,
  };

  const quizAndFile = useQuizAndFileActions(deps);
  const academic = useAcademicActions(deps, appendLocalAudit, quizAndFile.uploadSchoolFile);
  const community = useCommunityActions(deps, appendLocalAudit);
  const admin = useAdminActions(deps, appendLocalAudit);

  const contextValue = useMemo<SchoolContextValue>(
    () => ({
      state,
      currentUser,
      isAuthChecking,
      theme,
      snowEnabled,
      lang,
      setLang,
      t,
      toasts,
      toggleTheme,
      toggleSnow,
      showToast,
      dismissToast,
      login,
      quickLogin,
      logout,
      getBearerToken,
      isAssessmentLockActive,
      activeAssessmentName,
      setAssessmentLock,
      sendWsMessage,
      subscribeProctoringWs,
      ...academic,
      ...community,
      ...admin,
      ...quizAndFile,
    }),
    [
      state,
      currentUser,
      isAuthChecking,
      theme,
      snowEnabled,
      lang,
      setLang,
      t,
      toasts,
      toggleTheme,
      toggleSnow,
      showToast,
      dismissToast,
      login,
      quickLogin,
      logout,
      getBearerToken,
      isAssessmentLockActive,
      activeAssessmentName,
      setAssessmentLock,
      sendWsMessage,
      subscribeProctoringWs,
      academic,
      community,
      admin,
      quizAndFile,
    ]
  );

  return (
    <SchoolContext.Provider value={contextValue}>
      {children}
    </SchoolContext.Provider>
  );
};

export function useSchool(): SchoolContextValue {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error('useSchool must be used within SchoolProvider');
  return ctx;
}
