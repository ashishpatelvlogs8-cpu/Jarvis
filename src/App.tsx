import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bell,
  Brain,
  CalendarDays,
  CheckCircle2,
  Circle,
  Download,
  Mic,
  MicOff,
  Play,
  Radio,
  Send,
  Share2,
  Sliders,
  Smartphone,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { DeviceControlPanel } from './components/DeviceControlPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { JarvisCore } from './components/JarvisCore';
import { MemoryPanel } from './components/MemoryPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlannerPanel } from './components/PlannerPanel';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsPanel, type ProviderStatus } from './components/SettingsPanel';
import { ShareInstallHub, type AppInfo } from './components/ShareInstallHub';
import {
  ACCENT_THEMES,
  DEFAULT_SETTINGS,
  LIMITS,
  PERSONALITY_OPTIONS,
  VOICE_OPTIONS,
  getNowTimeHHMM,
  getTodayDateKey,
  type AssistantState,
  type ChatMessage,
  type DeviceCommandPayload,
  type MemoryCategory,
  type MemoryItem,
  type PlanTask,
  type ServerAction,
  type TaskKind,
  type TaskPriority,
  type UserSettings,
  type VoiceId,
} from './types';
import {
  isSfxEnabled,
  playTone,
  setSfxEnabled,
  speakWithBrowser,
  stopBrowserSpeech,
} from './utils/audio';
import {
  executeDeviceCommand,
  getNativeBackgroundState,
  getNativeTorchState,
  type DeviceActionResult,
} from './utils/deviceControl';

type TabId = 'voice' | 'device' | 'memory' | 'plan' | 'settings';

interface ActivityEntry {
  id: string;
  time: string;
  message: string;
}

const STORAGE_KEYS = {
  settings: 'jarvis_settings_v1',
  memories: 'jarvis_memories_v1',
  tasks: 'jarvis_tasks_v1',
  messages: 'jarvis_messages_v1',
  preferGroq: 'jarvis_prefer_groq_v1',
  preferElevenLabs: 'jarvis_prefer_elevenlabs_v1',
};

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatClock(date: Date): string {
  return [
    String(date.getHours()).padStart(2, '0'),
    String(date.getMinutes()).padStart(2, '0'),
    String(date.getSeconds()).padStart(2, '0'),
  ].join(':');
}

function formatHudDate(date: Date): string {
  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return `${days[date.getDay()]} ${String(date.getDate()).padStart(2, '0')} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function getGreetingText(date: Date, language: UserSettings['language'], displayName: string): string {
  const h = date.getHours();
  const suffix = displayName.trim() ? `, ${displayName.trim()}` : '';
  if (language === 'hi-IN') {
    if (h < 12) return `सुप्रभात${suffix}`;
    if (h < 17) return `नमस्ते${suffix}`;
    return `शुभ संध्या${suffix}`;
  }
  if (h < 12) return `Good Morning${suffix}`;
  if (h < 17) return `Good Afternoon${suffix}`;
  return `Good Evening${suffix}`;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const QUICK_COMMANDS = [
  { label: 'Remember Name', text: 'मेरा नाम याद रखना और मुझे उसी नाम से बुलाना।' },
  { label: 'Plan Today', text: 'आज के लिए एक सिंपल और प्रोडक्टिव डेली प्लान बनाने में मदद करो।' },
  { label: 'Set Reminder', text: 'शाम 6 बजे एक्सरसाइज का रिमाइंडर सेट कर दो।' },
];

function JarvisWorkspace() {
  const [activeTab, setActiveTab] = useState<TabId>('voice');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [nowDate, setNowDate] = useState(() => new Date());

  const [settings, setSettings] = useState<UserSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadLocal<Partial<UserSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [memories, setMemories] = useState<MemoryItem[]>(() =>
    loadLocal<MemoryItem[]>(STORAGE_KEYS.memories, [])
  );
  const [tasks, setTasks] = useState<PlanTask[]>(() =>
    loadLocal<PlanTask[]>(STORAGE_KEYS.tasks, [])
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadLocal<ChatMessage[]>(STORAGE_KEYS.messages, [])
  );
  const [activities, setActivities] = useState<ActivityEntry[]>(() => [
    { id: 'init', time: formatClock(new Date()), message: 'JARVIS core ready' },
  ]);

  const [assistantState, setAssistantState] = useState<AssistantState>('idle');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [textInput, setTextInput] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [dueReminder, setDueReminder] = useState<PlanTask | null>(null);
  const [previewingVoice, setPreviewingVoice] = useState<VoiceId | null>(null);
  const [providers, setProviders] = useState<ProviderStatus>({
    groqConfigured: false,
    groqAuthFailed: false,
    elevenLabsConfigured: false,
    elevenLabsAuthFailed: false,
  });
  const [preferGroq, setPreferGroq] = useState<boolean>(() =>
    loadLocal<boolean>(STORAGE_KEYS.preferGroq, true)
  );
  const [preferElevenLabs, setPreferElevenLabs] = useState<boolean>(() =>
    loadLocal<boolean>(STORAGE_KEYS.preferElevenLabs, false)
  );
  const [sfxEnabled, setSfxEnabledState] = useState<boolean>(() => isSfxEnabled());
  const [showShareHub, setShowShareHub] = useState(false);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [torchOn, setTorchOn] = useState<boolean>(() => getNativeTorchState());
  const [backgroundOn, setBackgroundOn] = useState<boolean>(() => getNativeBackgroundState());
  const [lastDeviceResult, setLastDeviceResult] = useState<DeviceActionResult | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  const audioLevelRef = useRef(0);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micMeterRafRef = useRef<number>(0);
  const micAudioCtxRef = useRef<AudioContext | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAnalyserRafRef = useRef<number>(0);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const activityEndRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLInputElement | null>(null);
  const settingsDebounceRef = useRef<number | null>(null);
  const handsFreeResumeRef = useRef<boolean>(false);
  const isSendingRef = useRef<boolean>(false);

  const settingsRef = useRef(settings);
  const memoriesRef = useRef(memories);
  const tasksRef = useRef(tasks);
  const messagesRef = useRef(messages);
  const userRef = useRef(user);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    memoriesRef.current = memories;
  }, [memories]);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  useEffect(() => {
    userRef.current = user;
  }, [user]);
  useEffect(() => {
    if (typeof window !== 'undefined' && typeof window.JarvisAndroid?.setTtsLanguage === 'function') {
      const ttsLang = settings.language === 'en-US' ? 'en-US' : 'hi-IN';
      window.JarvisAndroid.setTtsLanguage(ttsLang);
    }
  }, [settings.language]);

  const logActivity = useCallback((message: string) => {
    setActivities((prev) => [
      ...prev.slice(-19),
      { id: makeId('act'), time: formatClock(new Date()), message },
    ]);
  }, []);

  const theme = ACCENT_THEMES[settings.accentColor] || ACCENT_THEMES.cyan;
  const activePersona =
    PERSONALITY_OPTIONS.find((p) => p.id === settings.personality) || PERSONALITY_OPTIONS[0];

  // Live clock tick
  useEffect(() => {
    const id = window.setInterval(() => setNowDate(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Fetch optional server-side engine availability (booleans only, zero keys)
  const refreshProviders = useCallback(() => {
    fetch('/api/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Partial<ProviderStatus> | null) => {
        if (!data) return;
        setProviders({
          groqConfigured: Boolean(data.groqConfigured),
          groqAuthFailed: Boolean(data.groqAuthFailed),
          elevenLabsConfigured: Boolean(data.elevenLabsConfigured),
          elevenLabsAuthFailed: Boolean(data.elevenLabsAuthFailed),
        });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    refreshProviders();
    fetch('/api/app-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AppInfo | null) => {
        if (data && typeof data.publicUrl === 'string') setAppInfo(data);
      })
      .catch(() => undefined);
  }, [refreshProviders]);

  useEffect(() => {
    saveLocal(STORAGE_KEYS.preferGroq, preferGroq);
  }, [preferGroq]);

  useEffect(() => {
    saveLocal(STORAGE_KEYS.preferElevenLabs, preferElevenLabs);
  }, [preferElevenLabs]);

  const handleToggleSfx = useCallback((next: boolean) => {
    setSfxEnabled(next);
    setSfxEnabledState(next);
  }, []);

  // Global delegated sci-fi click & subtle hover feedback for HUD controls
  useEffect(() => {
    let lastHoveredEl: Element | null = null;

    const getInteractive = (target: EventTarget | null): HTMLElement | null => {
      if (!(target instanceof Element)) return null;
      return target.closest('button, [role="button"], select') as HTMLElement | null;
    };

    const onClick = (ev: MouseEvent) => {
      const el = getInteractive(ev.target);
      if (!el) return;
      if ((el as HTMLButtonElement).disabled) return;
      const mode = el.dataset.sfx;
      if (mode === 'none' || mode === 'custom') return;
      playTone('click');
    };

    const onPointerOver = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse') return;
      const el = getInteractive(ev.target);
      if (!el || el === lastHoveredEl) return;
      lastHoveredEl = el;
      if ((el as HTMLButtonElement).disabled) return;
      if (el.dataset.sfx === 'none') return;
      playTone('hover');
    };

    const onPointerOut = (ev: PointerEvent) => {
      if (lastHoveredEl && ev.target instanceof Element && !lastHoveredEl.contains(ev.relatedTarget as Node | null)) {
        lastHoveredEl = null;
      }
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('pointerout', onPointerOut, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('pointerout', onPointerOut, true);
    };
  }, []);

  const switchTab = useCallback(
    (next: TabId) => {
      if (next !== activeTab) {
        playTone('nav');
        setActiveTab(next);
      }
    },
    [activeTab]
  );

  // Auto-scroll transcript & activity
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, assistantState]);
  useEffect(() => {
    activityEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activities.length]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        logActivity(`Cloud synced: ${nextUser.displayName || nextUser.email || 'user'}`);
      }
    });
    return unsub;
  }, [logActivity]);

  // Firestore real-time sync when authenticated
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    const settingsPath = `users/${uid}/profile/settings`;
    const unsubSettings = onSnapshot(
      doc(db, 'users', uid, 'profile', 'settings'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<UserSettings>;
          setSettings((prev) => ({
            ...DEFAULT_SETTINGS,
            ...prev,
            displayName: typeof data.displayName === 'string' ? data.displayName : '',
            voiceId: data.voiceId || DEFAULT_SETTINGS.voiceId,
            voiceEngine: data.voiceEngine || DEFAULT_SETTINGS.voiceEngine,
            speechRate: typeof data.speechRate === 'number' ? data.speechRate : 1,
            autoSpeak: typeof data.autoSpeak === 'boolean' ? data.autoSpeak : true,
            handsFreeMode: typeof data.handsFreeMode === 'boolean' ? data.handsFreeMode : false,
            wakeWordEnabled:
              typeof data.wakeWordEnabled === 'boolean' ? data.wakeWordEnabled : false,
            language: data.language || DEFAULT_SETTINGS.language,
            personality: data.personality || DEFAULT_SETTINGS.personality,
            customInstruction:
              typeof data.customInstruction === 'string' ? data.customInstruction : '',
            accentColor: data.accentColor || DEFAULT_SETTINGS.accentColor,
          }));
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, settingsPath)
    );

    const memoriesPath = `users/${uid}/memories`;
    const unsubMemories = onSnapshot(
      query(collection(db, 'users', uid, 'memories'), where('ownerId', '==', uid), limit(60)),
      (snap) => {
        const items: MemoryItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              content: String(data.content || ''),
              category: (data.category || 'other') as MemoryCategory,
              source: (data.source || 'manual') as MemoryItem['source'],
              createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMemories(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, memoriesPath)
    );

    const tasksPath = `users/${uid}/tasks`;
    const unsubTasks = onSnapshot(
      query(collection(db, 'users', uid, 'tasks'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const items: PlanTask[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              title: String(data.title || ''),
              notes: String(data.notes || ''),
              kind: (data.kind === 'reminder' ? 'reminder' : 'plan') as TaskKind,
              priority: (data.priority || 'medium') as TaskPriority,
              dateKey: String(data.dateKey || getTodayDateKey()),
              scheduledTime: String(data.scheduledTime || ''),
              completed: Boolean(data.completed),
              notified: Boolean(data.notified),
              createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setTasks(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, tasksPath)
    );

    const messagesPath = `users/${uid}/messages`;
    const unsubMessages = onSnapshot(
      query(collection(db, 'users', uid, 'messages'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const items: ChatMessage[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              role: (data.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
              text: String(data.text || ''),
              personality: (data.personality || 'butler') as UserSettings['personality'],
              voiceMode: Boolean(data.voiceMode),
              actionSummary: String(data.actionSummary || ''),
              createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
            };
          })
          .sort((a, b) => a.createdAtMs - b.createdAtMs)
          .slice(-40);
        setMessages(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, messagesPath)
    );

    return () => {
      unsubSettings();
      unsubMemories();
      unsubTasks();
      unsubMessages();
    };
  }, [authReady, uid]);

  // Persist local guest mode copies
  useEffect(() => {
    if (!uid) saveLocal(STORAGE_KEYS.settings, settings);
  }, [settings, uid]);
  useEffect(() => {
    if (!uid) saveLocal(STORAGE_KEYS.memories, memories);
  }, [memories, uid]);
  useEffect(() => {
    if (!uid) saveLocal(STORAGE_KEYS.tasks, tasks);
  }, [tasks, uid]);
  useEffect(() => {
    if (!uid) saveLocal(STORAGE_KEYS.messages, messages);
  }, [messages, uid]);

  const stopSpeaking = useCallback(() => {
    stopBrowserSpeech();
    if (ttsAnalyserRafRef.current) {
      cancelAnimationFrame(ttsAnalyserRafRef.current);
      ttsAnalyserRafRef.current = 0;
    }
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.src = '';
      } catch {
        // ignore
      }
      activeAudioRef.current = null;
    }
    audioLevelRef.current = 0;
    setPreviewingVoice(null);
    setAssistantState((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const stopMicMeter = useCallback(() => {
    if (micMeterRafRef.current) {
      cancelAnimationFrame(micMeterRafRef.current);
      micMeterRafRef.current = 0;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micAudioCtxRef.current) {
      void micAudioCtxRef.current.close().catch(() => undefined);
      micAudioCtxRef.current = null;
    }
    audioLevelRef.current = 0;
  }, []);

  const stopListening = useCallback(() => {
    handsFreeResumeRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopMicMeter();
    setLiveTranscript('');
    setAssistantState((prev) => (prev === 'listening' ? 'idle' : prev));
  }, [stopMicMeter]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopListening();
      if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
    };
  }, [stopSpeaking, stopListening]);

  // CRUD operations
  const persistSettings = useCallback(async (next: UserSettings) => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    const path = `users/${activeUser.uid}/profile/settings`;
    try {
      await setDoc(
        doc(db, 'users', activeUser.uid, 'profile', 'settings'),
        {
          ownerId: activeUser.uid,
          displayName: next.displayName.slice(0, LIMITS.DISPLAY_NAME_MAX),
          voiceId: next.voiceId,
          voiceEngine: next.voiceEngine,
          speechRate: Math.min(1.5, Math.max(0.7, Number(next.speechRate) || 1)),
          autoSpeak: Boolean(next.autoSpeak),
          handsFreeMode: Boolean(next.handsFreeMode),
          wakeWordEnabled: Boolean(next.wakeWordEnabled),
          language: next.language,
          personality: next.personality,
          customInstruction: next.customInstruction.slice(0, LIMITS.CUSTOM_INSTRUCTION_MAX),
          accentColor: next.accentColor,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }, []);

  const handleUpdateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      if (patch.personality) logActivity(`Mode set: ${patch.personality}`);
      if (patch.voiceId) logActivity(`Voice set: ${patch.voiceId}`);
      if (patch.language) logActivity(`Language: ${patch.language}`);
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
        const isTextEdit = 'displayName' in patch || 'customInstruction' in patch;
        if (isTextEdit) {
          settingsDebounceRef.current = window.setTimeout(() => {
            void persistSettings(next);
          }, 900);
        } else {
          void persistSettings(next);
        }
        return next;
      });
    },
    [logActivity, persistSettings]
  );

  const handleAddMemory = useCallback(
    async (
      content: string,
      category: MemoryCategory,
      source: MemoryItem['source'] = 'manual'
    ) => {
      const clean = content.trim().slice(0, LIMITS.MEMORY_CONTENT_MAX);
      if (!clean) return;
      playTone('confirm');
      logActivity(`Memory saved (${category})`);
      const activeUser = userRef.current;
      if (!activeUser) {
        setMemories((prev) => [
          { id: makeId('mem'), content: clean, category, source, createdAtMs: Date.now() },
          ...prev,
        ]);
        return;
      }
      const path = `users/${activeUser.uid}/memories`;
      try {
        await addDoc(collection(db, 'users', activeUser.uid, 'memories'), {
          ownerId: activeUser.uid,
          content: clean,
          category,
          source,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [logActivity]
  );

  const handleUpdateMemory = useCallback(
    async (id: string, content: string, category: MemoryCategory) => {
      const clean = content.trim().slice(0, LIMITS.MEMORY_CONTENT_MAX);
      if (!clean) return;
      const activeUser = userRef.current;
      if (!activeUser) {
        setMemories((prev) =>
          prev.map((m) => (m.id === id ? { ...m, content: clean, category } : m))
        );
        return;
      }
      const path = `users/${activeUser.uid}/memories/${id}`;
      try {
        await updateDoc(doc(db, 'users', activeUser.uid, 'memories', id), {
          content: clean,
          category,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    []
  );

  const handleDeleteMemory = useCallback(async (id: string) => {
    playTone('delete');
    const activeUser = userRef.current;
    if (!activeUser) {
      setMemories((prev) => prev.filter((m) => m.id !== id));
      return;
    }
    const path = `users/${activeUser.uid}/memories/${id}`;
    try {
      await deleteDoc(doc(db, 'users', activeUser.uid, 'memories', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, []);

  const handleAddTask = useCallback(
    async (task: {
      title: string;
      notes: string;
      kind: TaskKind;
      priority: TaskPriority;
      dateKey: string;
      scheduledTime: string;
    }) => {
      const title = task.title.trim().slice(0, LIMITS.TASK_TITLE_MAX);
      if (!title) return;
      const notes = task.notes.trim().slice(0, LIMITS.TASK_NOTES_MAX);
      const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(task.dateKey)
        ? task.dateKey
        : getTodayDateKey();
      const scheduledTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(task.scheduledTime)
        ? task.scheduledTime
        : '';

      playTone('confirm');
      logActivity(
        `${task.kind === 'reminder' ? 'Reminder set' : 'Task added'}: ${title.slice(0, 28)}`
      );

      const activeUser = userRef.current;
      if (!activeUser) {
        setTasks((prev) => [
          {
            id: makeId('task'),
            title,
            notes,
            kind: task.kind,
            priority: task.priority,
            dateKey,
            scheduledTime,
            completed: false,
            notified: false,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
        return;
      }

      const path = `users/${activeUser.uid}/tasks`;
      try {
        await addDoc(collection(db, 'users', activeUser.uid, 'tasks'), {
          ownerId: activeUser.uid,
          title,
          notes,
          kind: task.kind,
          priority: task.priority,
          dateKey,
          scheduledTime,
          completed: false,
          notified: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [logActivity]
  );

  const handleToggleTask = useCallback(
    async (id: string, completed: boolean) => {
      if (completed) {
        playTone('done');
        logActivity('Task completed');
      } else {
        playTone('toggleOff');
      }
      const activeUser = userRef.current;
      if (!activeUser) {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === id ? { ...t, completed, notified: completed ? true : t.notified } : t
          )
        );
        return;
      }
      const path = `users/${activeUser.uid}/tasks/${id}`;
      try {
        const payload = completed
          ? { completed, notified: true, updatedAt: serverTimestamp() }
          : { completed, updatedAt: serverTimestamp() };
        await updateDoc(doc(db, 'users', activeUser.uid, 'tasks', id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [logActivity]
  );

  const markReminderNotified = useCallback(async (id: string) => {
    const activeUser = userRef.current;
    if (!activeUser) {
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, notified: true } : t)));
      return;
    }
    const path = `users/${activeUser.uid}/tasks/${id}`;
    try {
      await updateDoc(doc(db, 'users', activeUser.uid, 'tasks', id), {
        notified: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }, []);

  const handleDeleteTask = useCallback(async (id: string) => {
    playTone('delete');
    const activeUser = userRef.current;
    if (!activeUser) {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      return;
    }
    const path = `users/${activeUser.uid}/tasks/${id}`;
    try {
      await deleteDoc(doc(db, 'users', activeUser.uid, 'tasks', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, []);

  const appendMessage = useCallback(
    async (
      role: 'user' | 'assistant',
      text: string,
      voiceMode: boolean,
      actionSummary = ''
    ) => {
      const cleanText = text.trim().slice(0, LIMITS.MESSAGE_TEXT_MAX);
      if (!cleanText) return;
      const personality = settingsRef.current.personality;
      const cleanSummary = actionSummary.slice(0, LIMITS.ACTION_SUMMARY_MAX);
      const activeUser = userRef.current;
      if (!activeUser) {
        setMessages((prev) => [
          ...prev.slice(-39),
          {
            id: makeId('msg'),
            role,
            text: cleanText,
            personality,
            voiceMode,
            actionSummary: cleanSummary,
            createdAtMs: Date.now(),
          },
        ]);
        return;
      }
      const path = `users/${activeUser.uid}/messages`;
      try {
        await addDoc(collection(db, 'users', activeUser.uid, 'messages'), {
          ownerId: activeUser.uid,
          role,
          text: cleanText,
          personality,
          voiceMode,
          actionSummary: cleanSummary,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    []
  );

  const handleClearMessages = useCallback(async () => {
    playTone('delete');
    const activeUser = userRef.current;
    logActivity('Transcript cleared');
    if (!activeUser) {
      setMessages([]);
      return;
    }
    const snapshot = [...messagesRef.current];
    for (const msg of snapshot) {
      try {
        await deleteDoc(doc(db, 'users', activeUser.uid, 'messages', msg.id));
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.DELETE,
          `users/${activeUser.uid}/messages/${msg.id}`
        );
      }
    }
  }, [logActivity]);

  const handleExportChat = useCallback(() => {
    const current = messagesRef.current;
    if (current.length === 0) return;
    const lines = current.map((m) => {
      const ts = new Date(m.createdAtMs).toLocaleString();
      const speaker = m.role === 'user' ? 'You' : 'JARVIS';
      const meta = m.actionSummary ? ` [${m.actionSummary}]` : '';
      return `[${ts}] ${speaker}${meta}:\n${m.text}\n`;
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-chat-${getTodayDateKey()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    playTone('confirm');
    logActivity('Chat exported');
  }, [logActivity]);

  const startListeningRef = useRef<(() => Promise<void>) | null>(null);

  const speakText = useCallback(
    async (text: string, voiceOverride?: VoiceId, onFinished?: () => void) => {
      const clean = text.trim();
      if (!clean) {
        onFinished?.();
        return;
      }
      stopSpeaking();
      const s = settingsRef.current;
      const selectedVoice = voiceOverride || s.voiceId;

      const finish = () => {
        if (ttsAnalyserRafRef.current) {
          cancelAnimationFrame(ttsAnalyserRafRef.current);
          ttsAnalyserRafRef.current = 0;
        }
        audioLevelRef.current = 0;
        setPreviewingVoice(null);
        setAssistantState('idle');
        if (onFinished) {
          onFinished();
        } else if (settingsRef.current.handsFreeMode && handsFreeResumeRef.current) {
          window.setTimeout(() => {
            if (settingsRef.current.handsFreeMode && handsFreeResumeRef.current) {
              void startListeningRef.current?.();
            }
          }, 350);
        }
      };

      setAssistantState('speaking');
      logActivity(`Speaking (${selectedVoice})`);

      if (s.voiceEngine === 'browser' && !voiceOverride) {
        const started = speakWithBrowser(clean, s.language, s.speechRate, undefined, undefined, finish);
        if (!started) finish();
        return;
      }

      try {
        const resp = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: clean.slice(0, 1100),
            voiceId: selectedVoice,
            personality: s.personality,
            language: s.language,
            preferElevenLabs: !voiceOverride && preferElevenLabs && providers.elevenLabsConfigured,
          }),
        });

        if (!resp.ok) {
          setErrorBanner(
            s.language === 'en-US'
              ? 'Voice service is busy — your text reply is ready, switching to browser voice.'
              : 'HD आवाज़ अभी व्यस्त है — आपका टेक्स्ट जवाब सुरक्षित है, ब्राउज़र आवाज़ चला रहे हैं।'
          );
          const started = speakWithBrowser(clean, s.language, s.speechRate, undefined, undefined, finish);
          if (!started) finish();
          return;
        }

        const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) {
          finish();
          return;
        }

        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        audio.playbackRate = Math.min(1.5, Math.max(0.7, s.speechRate || 1));
        activeAudioRef.current = audio;

        audio.onended = finish;
        audio.onerror = finish;

        try {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const ctx = new AudioCtx();
          const source = ctx.createMediaElementSource(audio);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          const bins = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            if (!activeAudioRef.current) {
              void ctx.close().catch(() => undefined);
              return;
            }
            analyser.getByteFrequencyData(bins);
            let sum = 0;
            for (let i = 0; i < bins.length; i++) sum += bins[i];
            audioLevelRef.current = Math.min(1, sum / (bins.length * 145));
            ttsAnalyserRafRef.current = requestAnimationFrame(tick);
          };
          ttsAnalyserRafRef.current = requestAnimationFrame(tick);
        } catch {
          // synthetic pulse fallback
        }

        await audio.play();
      } catch {
        setErrorBanner(
          s.language === 'en-US'
            ? 'Voice playback hit a snag — your text reply is still right here.'
            : 'आवाज़ चलाने में दिक्कत आई — आपका टेक्स्ट जवाब स्क्रीन पर सुरक्षित है।'
        );
        const started = speakWithBrowser(clean, s.language, s.speechRate, undefined, undefined, finish);
        if (!started) finish();
      }
    },
    [logActivity, preferElevenLabs, providers.elevenLabsConfigured, stopSpeaking]
  );

  const handleRunDeviceCommand = useCallback(
    async (payload: DeviceCommandPayload): Promise<DeviceActionResult> => {
      const result = await executeDeviceCommand(payload);
      setLastDeviceResult(result);
      if (typeof result.torchOn === 'boolean') setTorchOn(result.torchOn);
      if (typeof result.backgroundOn === 'boolean') setBackgroundOn(result.backgroundOn);
      playTone(result.ok ? 'confirm' : 'toggleOff');
      logActivity(result.summary);
      if (!result.ok && result.message) {
        setErrorBanner(result.message);
      }
      return result;
    },
    [logActivity]
  );

  const executeServerActions = useCallback(
    async (actions: ServerAction[]): Promise<string> => {
      const notes: string[] = [];
      for (const action of actions) {
        if (action.type === 'saveMemory') {
          const content = String(action.payload.content || '');
          const category = (action.payload.category || 'other') as MemoryCategory;
          if (content) {
            await handleAddMemory(content, category, 'voice_auto');
            notes.push('Memory saved');
          }
        } else if (action.type === 'addTaskOrReminder') {
          const title = String(action.payload.title || '');
          const kind = action.payload.kind === 'reminder' ? 'reminder' : 'plan';
          const scheduledTime = String(action.payload.scheduledTime || '');
          if (title) {
            await handleAddTask({
              title,
              notes: String(action.payload.notes || ''),
              kind,
              priority:
                action.payload.priority === 'high' || action.payload.priority === 'low'
                  ? action.payload.priority
                  : 'medium',
              dateKey: String(action.payload.dateKey || getTodayDateKey()),
              scheduledTime,
            });
            notes.push(
              kind === 'reminder'
                ? `Reminder set${scheduledTime ? ` ${scheduledTime}` : ''}`
                : 'Plan task added'
            );
          }
        } else if (action.type === 'completeTask') {
          const q = String(action.payload.titleQuery || '').toLowerCase();
          if (q) {
            const match = tasksRef.current.find(
              (t) => !t.completed && t.title.toLowerCase().includes(q)
            );
            if (match) {
              await handleToggleTask(match.id, true);
              notes.push(`Completed: ${match.title}`);
            }
          }
        } else if (action.type === 'updateSettings') {
          const patch: Partial<UserSettings> = {};
          if (action.payload.personality) {
            patch.personality = action.payload.personality as UserSettings['personality'];
          }
          if (action.payload.voiceId) {
            patch.voiceId = action.payload.voiceId as VoiceId;
          }
          if (action.payload.language) {
            patch.language = action.payload.language as UserSettings['language'];
          }
          if (action.payload.accentColor) {
            patch.accentColor = action.payload.accentColor as UserSettings['accentColor'];
          }
          if (Object.keys(patch).length > 0) {
            await handleUpdateSettings(patch);
            notes.push('Settings updated');
          }
        } else if (action.type === 'deviceCommand') {
          const res = await handleRunDeviceCommand(
            action.payload as unknown as DeviceCommandPayload
          );
          notes.push(res.summary);
        }
      }
      return notes.join(' · ');
    },
    [
      handleAddMemory,
      handleAddTask,
      handleRunDeviceCommand,
      handleToggleTask,
      handleUpdateSettings,
    ]
  );

  const sendMessage = useCallback(
    async (rawText: string, voiceMode: boolean) => {
      const clean = rawText.trim();
      if (!clean || isSendingRef.current) return;
      isSendingRef.current = true;
      setErrorBanner('');
      setLiveTranscript('');
      stopSpeaking();

      if (!voiceMode) playTone('confirm');
      logActivity(`${voiceMode ? 'Voice' : 'Text'} query received`);
      await appendMessage('user', clean, voiceMode);
      setAssistantState('thinking');

      try {
        const resp = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: clean,
            history: messagesRef.current.slice(-10).map((m) => ({
              role: m.role,
              text: m.text,
            })),
            settings: settingsRef.current,
            memories: memoriesRef.current.slice(0, 30).map((m) => ({
              content: m.content,
              category: m.category,
            })),
            tasks: tasksRef.current.slice(0, 30).map((t) => ({
              title: t.title,
              kind: t.kind,
              priority: t.priority,
              dateKey: t.dateKey,
              scheduledTime: t.scheduledTime,
              completed: t.completed,
            })),
            localDate: getTodayDateKey(),
            localTime: getNowTimeHHMM(),
            aiProvider:
              providers.groqConfigured && !providers.groqAuthFailed && preferGroq
                ? 'groq'
                : 'gemini',
          }),
        });

        const data = (await resp.json()) as {
          reply?: string;
          actions?: ServerAction[];
          provider?: 'groq' | 'gemini';
          error?: string;
        };

        if (!resp.ok || !data.reply) {
          throw new Error(data.error || 'Could not reach JARVIS right now.');
        }

        if (
          providers.groqConfigured &&
          !providers.groqAuthFailed &&
          preferGroq &&
          data.provider === 'gemini'
        ) {
          refreshProviders();
        }

        const actionSummary =
          Array.isArray(data.actions) && data.actions.length > 0
            ? await executeServerActions(data.actions)
            : '';

        await appendMessage('assistant', data.reply, voiceMode, actionSummary);
        logActivity(actionSummary ? `Done: ${actionSummary}` : 'Reply generated');

        if (settingsRef.current.autoSpeak || voiceMode) {
          await speakText(data.reply);
        } else {
          playTone('reply');
          setAssistantState('idle');
        }
      } catch (err) {
        const fallback =
          settingsRef.current.language === 'en-US'
            ? 'Sorry, I could not connect right now. Please try again in a moment.'
            : 'माफ़ कीजिए, अभी कनेक्शन में दिक्कत आ रही है। कृपया थोड़ी देर में फिर से कोशिश करें।';
        const message = err instanceof Error && err.message ? err.message : fallback;
        setErrorBanner(message);
        logActivity(`Notice: ${message.slice(0, 32)}`);
        setAssistantState('idle');
      } finally {
        isSendingRef.current = false;
      }
    },
    [
      appendMessage,
      executeServerActions,
      logActivity,
      preferGroq,
      providers.groqAuthFailed,
      providers.groqConfigured,
      refreshProviders,
      speakText,
      stopSpeaking,
    ]
  );

  const startMicMeter = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return null;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      micAudioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const loop = () => {
        if (!micStreamRef.current) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        audioLevelRef.current = Math.min(1, sum / (data.length * 105));
        micMeterRafRef.current = requestAnimationFrame(loop);
      };
      micMeterRafRef.current = requestAnimationFrame(loop);
      return stream;
    } catch {
      return null;
    }
  }, []);

  const startListening = useCallback(async () => {
    stopSpeaking();
    setErrorBanner('');
    setLiveTranscript('');

    const Ctor = getSpeechRecognitionCtor();
    const stream = await startMicMeter();

    if (Ctor) {
      try {
        const recognition = new Ctor();
        recognition.lang = settingsRef.current.language === 'en-US' ? 'en-US' : 'hi-IN';
        recognition.continuous = false;
        recognition.interimResults = true;
        let finalText = '';

        recognition.onstart = () => {
          setAssistantState('listening');
          playTone('listen');
          logActivity('Listening...');
        };

        recognition.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const chunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalText += chunk + ' ';
            } else {
              interim += chunk;
            }
          }
          setLiveTranscript((finalText + interim).trim());
        };

        recognition.onerror = (event) => {
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setErrorBanner('Microphone access denied. Please allow microphone permission in your browser.');
            handsFreeResumeRef.current = false;
          }
        };

        recognition.onend = () => {
          stopMicMeter();
          recognitionRef.current = null;
          const captured = finalText.trim();
          setLiveTranscript('');

          if (captured) {
            const s = settingsRef.current;
            if (s.handsFreeMode && s.wakeWordEnabled) {
              const lower = captured.toLowerCase();
              const hasWake =
                lower.includes('jarvis') ||
                lower.includes('जार्विस') ||
                lower.includes('hey jarvis');
              if (!hasWake) {
                setAssistantState('idle');
                if (handsFreeResumeRef.current) {
                  window.setTimeout(() => void startListeningRef.current?.(), 300);
                }
                return;
              }
            }
            playTone('stop');
            void sendMessage(captured, true);
          } else {
            setAssistantState('idle');
            if (settingsRef.current.handsFreeMode && handsFreeResumeRef.current) {
              window.setTimeout(() => void startListeningRef.current?.(), 500);
            }
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        return;
      } catch {
        stopMicMeter();
      }
    }

    if (!stream || typeof MediaRecorder === 'undefined') {
      stopMicMeter();
      setErrorBanner('Voice input is unavailable in this browser. Type your message below.');
      return;
    }

    try {
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stopMicMeter();
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 400) {
          setAssistantState('idle');
          return;
        }
        setAssistantState('thinking');
        logActivity('Transcribing audio...');
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = String(reader.result || '');
              resolve(result.split(',')[1] || '');
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          const resp = await fetch('/api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64: base64, mimeType: blob.type }),
          });
          const data = (await resp.json()) as { text?: string; error?: string };
          if (!resp.ok || !data.text) {
            throw new Error(data.error || 'Could not transcribe audio.');
          }
          await sendMessage(data.text, true);
        } catch (err) {
          setErrorBanner(err instanceof Error ? err.message : 'Transcription error.');
          setAssistantState('idle');
        }
      };

      setAssistantState('listening');
      playTone('listen');
      logActivity('Recording voice...');
      recorder.start();
    } catch {
      stopMicMeter();
      setErrorBanner('Unable to start audio recording.');
      setAssistantState('idle');
    }
  }, [logActivity, sendMessage, startMicMeter, stopMicMeter, stopSpeaking]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const handleCoreClick = useCallback(() => {
    if (assistantState === 'speaking') {
      playTone('stop');
      stopSpeaking();
      return;
    }
    if (assistantState === 'listening') {
      playTone('stop');
      stopListening();
      return;
    }
    if (assistantState === 'idle') {
      if (settingsRef.current.handsFreeMode) {
        handsFreeResumeRef.current = true;
      }
      void startListening();
    }
  }, [assistantState, startListening, stopListening, stopSpeaking]);

  // Global Tab shortcut to talk (matches HUD bar prompt)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || e.metaKey || e.ctrlKey || e.altKey || activeTab !== 'voice') {
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTextField =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          (target.tagName === 'INPUT' && target !== composerInputRef.current));
      if (isTextField) return;
      if (target === composerInputRef.current && textInput.trim().length > 0) return;

      e.preventDefault();
      handleCoreClick();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, handleCoreClick, textInput]);

  const toggleHandsFree = async () => {
    const next = !settings.handsFreeMode;
    playTone(next ? 'toggleOn' : 'toggleOff');
    await handleUpdateSettings({ handsFreeMode: next });
    if (next) {
      handsFreeResumeRef.current = true;
      logActivity('Hands-free armed');
      if (assistantState === 'idle') {
        void startListening();
      }
    } else {
      handsFreeResumeRef.current = false;
      logActivity('Hands-free off');
      if (assistantState === 'listening') {
        stopListening();
      }
    }
  };

  const handlePreviewVoice = (voiceId: VoiceId) => {
    setPreviewingVoice(voiceId);
    const sample =
      settings.language === 'en-US'
        ? `Hello, I am JARVIS using the ${voiceId} voice. Ready whenever you are.`
        : `नमस्ते, मैं जार्विस हूँ। यह ${voiceId} आवाज़ का सैंपल है। मैं आपकी मदद के लिए तैयार हूँ।`;
    void speakText(sample, voiceId, () => {
      setPreviewingVoice(null);
    });
  };

  // Reminder alert scheduler
  useEffect(() => {
    const checkReminders = () => {
      const today = getTodayDateKey();
      const nowTime = getNowTimeHHMM();
      const hit = tasksRef.current.find(
        (t) =>
          t.kind === 'reminder' &&
          !t.completed &&
          !t.notified &&
          t.dateKey === today &&
          t.scheduledTime !== '' &&
          t.scheduledTime <= nowTime
      );
      if (hit) {
        setDueReminder(hit);
        playTone('reminder');
        logActivity(`Reminder due: ${hit.title.slice(0, 24)}`);
        void markReminderNotified(hit.id);

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification('JARVIS Reminder', { body: hit.title });
          } catch {
            // ignore
          }
        }

        if (settingsRef.current.autoSpeak && assistantState === 'idle') {
          const spoken =
            settingsRef.current.language === 'en-US'
              ? `Reminder: ${hit.title}`
              : `रिमाइंडर: ${hit.title}`;
          void speakText(spoken);
        }
      }
    };

    checkReminders();
    const id = window.setInterval(checkReminders, 15000);
    return () => window.clearInterval(id);
  }, [assistantState, logActivity, markReminderNotified, speakText]);

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setErrorBanner('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Sign-in could not be completed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      logActivity('Signed out (local mode)');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textInput.trim();
    if (!trimmed) return;
    setTextInput('');
    void sendMessage(trimmed, false);
  };

  // Real progress metrics derived strictly from user data
  const todayKey = getTodayDateKey();
  const todayPlans = tasks.filter((t) => t.kind === 'plan' && t.dateKey === todayKey);
  const todayReminders = tasks.filter((t) => t.kind === 'reminder' && t.dateKey === todayKey);
  const planPct =
    todayPlans.length === 0
      ? 0
      : Math.round((todayPlans.filter((t) => t.completed).length / todayPlans.length) * 100);
  const reminderPct =
    todayReminders.length === 0
      ? 0
      : Math.round(
          (todayReminders.filter((t) => t.completed).length / todayReminders.length) * 100
        );
  const memoryPct = Math.min(100, Math.round((memories.length / 25) * 100));

  const todayAllSorted = [...tasks]
    .filter((t) => t.dateKey === todayKey)
    .sort((a, b) => Number(a.completed) - Number(b.completed))
    .slice(0, 5);

  const stateLabel: Record<AssistantState, string> = {
    idle: 'ONLINE',
    listening: 'LISTENING',
    thinking: 'PROCESSING',
    speaking: 'SPEAKING',
  };

  return (
    <div className="min-h-screen jarvis-grid-bg text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Subtle outer corner L-bracket framing matching HUD reference */}
      <div className="pointer-events-none fixed inset-2 sm:inset-3 z-40">
        <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-amber-400/70" />
        <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-amber-400/70" />
        <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-amber-400/70" />
        <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-amber-400/70" />
      </div>

      {/* Top HUD Bar */}
      <header className="hud-ruler-top px-4 sm:px-8 pt-3 pb-2.5 border-b border-cyan-500/15 bg-[#02060b]/85 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between gap-3">
        {/* Left: Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-5 text-xs font-mono tracking-wider">
          {(
            [
              { id: 'voice', label: 'HUD' },
              { id: 'device', label: 'DEVICE' },
              { id: 'memory', label: 'MEMORY' },
              { id: 'plan', label: 'PLAN' },
              { id: 'settings', label: 'SETTINGS' },
            ] as const
          ).map((nav) => {
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                data-sfx="custom"
                onClick={() => switchTab(nav.id)}
                className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-cyan-200 border-cyan-400'
                    : 'text-slate-400 border-transparent hover:text-cyan-200'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </nav>

        {/* Brand: Compact left on mobile, wide-spaced center on desktop */}
        <button
          type="button"
          data-sfx="custom"
          onClick={() => switchTab('voice')}
          className="flex flex-col items-start lg:items-center leading-none cursor-pointer shrink-0"
        >
          <span
            className="font-display text-base sm:text-lg lg:text-xl font-medium tracking-[0.28em] lg:tracking-[0.42em] lg:pl-[0.42em] text-cyan-100"
            style={{ textShadow: `0 0 14px ${theme.glowRgba}` }}
          >
            J.A.R.V.I.S.
          </span>
          <span className="hidden sm:block text-[9px] font-mono tracking-[0.3em] text-cyan-400/55 mt-1 lg:pl-[0.3em]">
            VOICE INTELLIGENCE
          </span>
        </button>

        {/* Right: Share + Install + Sign In/Out */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-sfx="custom"
            onClick={() => {
              playTone('nav');
              setShowShareHub(true);
            }}
            aria-label="Share or download app"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-cyan-500/35 bg-cyan-500/10 text-[10px] font-mono tracking-wider text-cyan-100 hover:bg-cyan-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">SHARE</span>
          </button>
          <PWAInstallButton compact />
          {user ? (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={authBusy}
              className="px-3 py-1.5 rounded border border-cyan-500/35 bg-cyan-500/10 text-[11px] font-mono tracking-wider text-cyan-200 hover:bg-cyan-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              SIGN OUT
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              disabled={authBusy}
              className="px-3 py-1.5 rounded border border-cyan-400/45 bg-cyan-500/15 text-[11px] font-mono tracking-wider text-cyan-100 hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              SIGN IN
            </button>
          )}
        </div>
      </header>

      {/* Due Reminder Alert */}
      {dueReminder && (
        <div className="px-5 sm:px-8 py-2.5 border-b border-amber-400/40 bg-[#141006]/90 flex items-center justify-between gap-4 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs sm:text-sm font-mono text-amber-100 truncate">
              REMINDER DUE · {dueReminder.title}
              {dueReminder.scheduledTime ? ` (${dueReminder.scheduledTime})` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                void handleToggleTask(dueReminder.id, true);
                setDueReminder(null);
              }}
              className="px-3 py-1 rounded border border-amber-400/40 text-xs font-mono text-amber-200 hover:bg-amber-400/15 cursor-pointer"
            >
              DONE
            </button>
            <button
              type="button"
              onClick={() => setDueReminder(null)}
              aria-label="Dismiss reminder"
              className="p-1 text-amber-300/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorBanner && (
        <div className="px-5 sm:px-8 py-2 bg-rose-950/60 border-b border-rose-500/35 flex items-center justify-between gap-4 text-xs text-rose-200 z-20">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner('')}
            aria-label="Dismiss error"
            className="p-1 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-h-0 flex flex-col">
        {activeTab === 'voice' && (
          <div className="flex-1 min-h-0 flex flex-col max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-24 lg:pb-5 gap-4">
            {/* 3-Column HUD Stage */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* LEFT HUD COLUMN */}
              <div className="lg:col-span-3 flex flex-col gap-4 order-2 lg:order-1">
                {/* OVERVIEW (Clock + Real Amber Progress Bars) */}
                <section className="hud-panel rounded-lg p-4 space-y-4">
                  <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
                    <h2 className="font-mono text-[11px] tracking-[0.22em] text-cyan-200/90">
                      OVERVIEW
                    </h2>
                    <span className="font-mono text-[10px] text-slate-400">
                      {user ? 'SYNCED' : 'LOCAL'}
                    </span>
                  </div>

                  <div className="space-y-2.5 font-mono text-[11px] tabular-nums">
                    {[
                      { label: 'PLN', pct: planPct },
                      { label: 'REM', pct: reminderPct },
                      { label: 'MEM', pct: memoryPct },
                    ].map((bar) => (
                      <div key={bar.label} className="grid grid-cols-[34px_1fr_34px] items-center gap-2.5">
                        <span className="text-slate-400">{bar.label}</span>
                        <div className="h-2.5 rounded-full bg-slate-900/90 overflow-hidden border border-slate-800/80">
                          <div
                            className="h-full rounded-full hud-amber-bar transition-all duration-300"
                            style={{ width: `${Math.max(bar.pct, 0)}%` }}
                          />
                        </div>
                        <span className="text-right text-cyan-100">{bar.pct}%</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-1 space-y-0.5">
                    <div className="font-mono text-2xl sm:text-[26px] tracking-[0.14em] tabular-nums text-cyan-50 leading-none">
                      {formatClock(nowDate)}
                    </div>
                    <div className="font-mono text-[10px] tracking-[0.18em] text-cyan-400/70">
                      {formatHudDate(nowDate)}
                    </div>
                  </div>
                </section>

                {/* DAILY PLAN */}
                <section className="hud-bracket-panel rounded-sm p-4 flex-1 flex flex-col gap-3 min-h-[155px]">
                  <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
                    <h2 className="font-mono text-[11px] tracking-[0.22em] text-cyan-200/90">
                      DAILY PLAN
                    </h2>
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={() => switchTab('plan')}
                      className="font-mono text-[10px] tracking-wider text-cyan-400 hover:text-cyan-200 cursor-pointer"
                    >
                      MANAGE
                    </button>
                  </div>

                  {todayAllSorted.length === 0 ? (
                    <div className="text-xs font-mono text-slate-400 leading-relaxed space-y-1 my-auto">
                      <p className="text-cyan-100/80">NO ITEMS TODAY</p>
                      <p className="text-[11px] text-slate-500">
                        Say &ldquo;शाम 6 बजे रिमाइंडर लगाओ&rdquo; or open Plan to add tasks.
                      </p>
                    </div>
                  ) : (
                    <ul className="space-y-2 overflow-y-auto jarvis-scroll pr-1 max-h-[150px]">
                      {todayAllSorted.map((task) => (
                        <li key={task.id} className="flex items-start gap-2 text-xs">
                          <button
                            type="button"
                            data-sfx="custom"
                            onClick={() => void handleToggleTask(task.id, !task.completed)}
                            aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                            className="mt-0.5 text-cyan-400/80 hover:text-cyan-200 cursor-pointer shrink-0"
                          >
                            {task.completed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
                            ) : (
                              <Circle className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate ${
                                task.completed ? 'line-through text-slate-500' : 'text-cyan-50/90'
                              }`}
                            >
                              {task.title}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {task.kind === 'reminder' ? 'REM' : 'PLAN'}
                              {task.scheduledTime ? ` · ${task.scheduledTime}` : ''}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* PROFILE / VOICE / MEMORY */}
                <section className="hud-bracket-panel rounded-sm p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
                    <h2 className="font-mono text-[11px] tracking-[0.22em] text-cyan-200/90">
                      MEMORY & VOICE
                    </h2>
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={() => switchTab('memory')}
                      className="font-mono text-[10px] tracking-wider text-cyan-400 hover:text-cyan-200 cursor-pointer"
                    >
                      {memories.length} SAVED
                    </button>
                  </div>

                  {/* Quick Male / Female Voice Toggle */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { gender: 'male' as const, label: 'पुरुष · Male', defaultVoice: 'Charon' as VoiceId },
                      { gender: 'female' as const, label: 'महिला · Female', defaultVoice: 'Kore' as VoiceId },
                    ].map((opt) => {
                      const currentGender =
                        VOICE_OPTIONS.find((v) => v.id === settings.voiceId)?.gender || 'male';
                      const active = currentGender === opt.gender;
                      return (
                        <button
                          key={opt.gender}
                          type="button"
                          data-sfx="custom"
                          onClick={() => {
                            playTone('toggleOn');
                            if (preferElevenLabs) setPreferElevenLabs(false);
                            void handleUpdateSettings({ voiceId: opt.defaultVoice });
                          }}
                          className={`py-1.5 px-2 rounded border text-[10px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                              : 'border-cyan-500/20 bg-[#03101a] text-slate-400 hover:text-cyan-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="space-y-1 block">
                      <span className="font-mono text-[10px] text-slate-400">VOICE</span>
                      <select
                        value={settings.voiceId}
                        onChange={(e) =>
                          void handleUpdateSettings({ voiceId: e.target.value as VoiceId })
                        }
                        aria-label="Quick voice selector"
                        className="w-full bg-[#03101a] border border-cyan-500/30 rounded px-2 py-1.5 text-[11px] font-mono text-cyan-100 focus:outline-none focus:border-cyan-400"
                      >
                        {VOICE_OPTIONS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 block">
                      <span className="font-mono text-[10px] text-slate-400">MODE</span>
                      <select
                        value={settings.personality}
                        onChange={(e) =>
                          void handleUpdateSettings({
                            personality: e.target.value as UserSettings['personality'],
                          })
                        }
                        aria-label="Quick personality selector"
                        className="w-full bg-[#03101a] border border-cyan-500/30 rounded px-2 py-1.5 text-[11px] font-mono text-cyan-100 focus:outline-none focus:border-cyan-400"
                      >
                        {PERSONALITY_OPTIONS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                    {memories[0]
                      ? memories[0].content
                      : 'Tell JARVIS something to remember (e.g. "याद रखना मेरा नाम...")'}
                  </p>
                </section>
              </div>

              {/* CENTER HEXAGONAL ARC REACTOR STAGE */}
              <section className="lg:col-span-6 flex flex-col items-center justify-center py-4 lg:py-2 gap-4 order-1 lg:order-2">
                <div className="relative flex items-center justify-center">
                  <div className="hidden sm:block">
                    <JarvisCore
                      state={assistantState}
                      accentColor={settings.accentColor}
                      audioLevelRef={audioLevelRef}
                      onClick={handleCoreClick}
                      size={370}
                    />
                  </div>
                  <div className="sm:hidden">
                    <JarvisCore
                      state={assistantState}
                      accentColor={settings.accentColor}
                      audioLevelRef={audioLevelRef}
                      onClick={handleCoreClick}
                      size={270}
                    />
                  </div>
                </div>

                <div className="text-center space-y-2 min-h-[68px] max-w-md px-4">
                  <p className="font-display text-base sm:text-lg text-cyan-100/95 tracking-wide">
                    {getGreetingText(nowDate, settings.language, settings.displayName)}
                  </p>
                  <p
                    className="font-mono text-xs sm:text-sm tracking-[0.42em] pl-[0.42em]"
                    style={{
                      color:
                        assistantState === 'listening'
                          ? '#FBBF24'
                          : assistantState === 'idle'
                            ? theme.text
                            : '#FFFFFF',
                      textShadow: `0 0 12px ${theme.glowRgba}`,
                    }}
                  >
                    {stateLabel[assistantState]}
                  </p>
                  {liveTranscript ? (
                    <p className="text-sm text-cyan-50 leading-relaxed">{liveTranscript}</p>
                  ) : (
                    <p className="font-mono text-[11px] text-slate-400">
                      {activePersona.label} · {settings.voiceId} ·{' '}
                      {settings.language === 'hi-IN'
                        ? 'हिन्दी'
                        : settings.language === 'hinglish'
                          ? 'Hinglish'
                          : 'English'}
                    </p>
                  )}
                </div>

                {/* Minimal sleek control strip */}
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => {
                      if (assistantState === 'listening') {
                        playTone('stop');
                        stopListening();
                      } else {
                        void startListening();
                      }
                    }}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded border text-xs font-mono tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                      assistantState === 'listening'
                        ? 'bg-amber-400 border-amber-300 text-[#02060b] font-semibold'
                        : 'bg-cyan-500/15 border-cyan-400/45 text-cyan-100 hover:bg-cyan-500/25'
                    }`}
                  >
                    {assistantState === 'listening' ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" />
                        STOP MIC
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" />
                        SPEAK
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => {
                      const next = !settings.autoSpeak;
                      playTone(next ? 'toggleOn' : 'toggleOff');
                      void handleUpdateSettings({ autoSpeak: next });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-cyan-500/25 bg-[#05121d]/80 text-xs font-mono tracking-wider text-slate-200 hover:border-cyan-400/45 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {settings.autoSpeak ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                        VOICE ON
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                        MUTED
                      </>
                    )}
                  </button>

                  <div
                    role="group"
                    aria-label="Voice playback speed"
                    className="inline-flex items-center rounded border border-cyan-500/25 bg-[#05121d]/80 p-0.5 gap-0.5"
                  >
                    {[0.8, 1.0, 1.25, 1.5].map((rate) => {
                      const active = Math.abs(settings.speechRate - rate) < 0.01;
                      const label = rate === 1.25 ? '1.25x' : `${rate.toFixed(1)}x`;
                      return (
                        <button
                          key={rate}
                          type="button"
                          data-sfx="custom"
                          aria-pressed={active}
                          onClick={() => {
                            playTone('click');
                            if (activeAudioRef.current) {
                              activeAudioRef.current.playbackRate = rate;
                            }
                            logActivity(`Speed set: ${label}`);
                            void handleUpdateSettings({ speechRate: rate });
                          }}
                          className={`px-2 py-1.5 rounded text-[11px] font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-cyan-500/25 text-cyan-50 border border-cyan-400/50'
                              : 'border border-transparent text-slate-400 hover:text-cyan-100 hover:bg-cyan-500/10'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {assistantState === 'speaking' && (
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={() => {
                        playTone('stop');
                        stopSpeaking();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-rose-500/40 bg-rose-500/15 text-xs font-mono tracking-wider text-rose-200 hover:bg-rose-500/25 cursor-pointer whitespace-nowrap"
                    >
                      <Square className="w-3 h-3" />
                      INTERRUPT
                    </button>
                  )}
                </div>
              </section>

              {/* RIGHT HUD COLUMN */}
              <div className="lg:col-span-3 flex flex-col gap-4 order-3">
                {/* TRANSCRIPT */}
                <section className="hud-panel rounded-lg flex flex-col flex-1 min-h-[240px] max-h-[340px] lg:max-h-none overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-cyan-500/20 flex items-center justify-between">
                    <h2 className="font-mono text-[11px] tracking-[0.22em] text-cyan-200/90">
                      TRANSCRIPT
                    </h2>
                    {messages.length > 0 && (
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          data-sfx="custom"
                          onClick={handleExportChat}
                          aria-label="Export chat transcript"
                          title="Export Chat"
                          className="text-slate-400 hover:text-cyan-200 transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          data-sfx="custom"
                          onClick={() => void handleClearMessages()}
                          aria-label="Clear transcript"
                          title="Clear Chat"
                          className="text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto jarvis-scroll p-4 space-y-4">
                    {messages.length === 0 ? (
                      <div className="space-y-3 text-xs font-mono leading-relaxed">
                        <p className="text-cyan-100/90">
                          »{' '}
                          {settings.language === 'en-US'
                            ? `Ready${settings.displayName ? `, ${settings.displayName}` : ''}. Press Tab or type below to talk.`
                            : `नमस्ते${settings.displayName ? ` ${settings.displayName}` : ''}, मैं तैयार हूँ। बोलने के लिए Tab दबाएँ या नीचे लिखें।`}
                        </p>
                        <div className="space-y-1.5 pt-2">
                          {QUICK_COMMANDS.map((cmd) => (
                            <button
                              key={cmd.label}
                              type="button"
                              onClick={() => void sendMessage(cmd.text, false)}
                              className="block w-full text-left px-3 py-2 rounded border border-cyan-500/20 bg-cyan-500/5 hover:bg-cyan-500/12 text-[11px] text-cyan-200/90 transition-colors cursor-pointer"
                            >
                              › {cmd.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      messages.map((msg) => (
                        <div key={msg.id} className="space-y-1">
                          <p
                            className={`text-xs leading-relaxed whitespace-pre-wrap break-words ${
                              msg.role === 'user'
                                ? 'text-amber-200/90 font-mono'
                                : 'text-cyan-50'
                            }`}
                          >
                            <span className="text-cyan-400 mr-1.5">
                              {msg.role === 'user' ? '>' : '»'}
                            </span>
                            {msg.text}
                          </p>
                          <div className="flex items-center gap-2 text-[10px] font-mono text-slate-500 pl-3">
                            <span>{msg.voiceMode ? 'voice' : 'text'}</span>
                            {msg.actionSummary && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-300">{msg.actionSummary}</span>
                              </>
                            )}
                            {msg.role === 'assistant' && (
                              <button
                                type="button"
                                onClick={() => void speakText(msg.text)}
                                className="inline-flex items-center gap-1 ml-auto text-cyan-400/80 hover:text-cyan-200 cursor-pointer"
                              >
                                <Play className="w-2.5 h-2.5" />
                                play
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                    {assistantState === 'thinking' && (
                      <p className="font-mono text-xs text-cyan-300/80">» Processing...</p>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                </section>

                {/* ACTIVITY WINDOW (terminal style + HEY JARVIS hands-free toggle) */}
                <section className="hud-panel rounded-lg overflow-hidden flex flex-col min-h-[190px]">
                  <div className="px-3.5 py-2 border-b border-cyan-500/20 bg-[#04111c] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1.5" aria-hidden="true">
                        <span className="w-2 h-2 rounded-full bg-rose-400/85" />
                        <span className="w-2 h-2 rounded-full bg-amber-400/85" />
                        <span className="w-2 h-2 rounded-full bg-emerald-400/85" />
                      </span>
                      <span className="font-mono text-[10px] text-cyan-200/80 tracking-wider ml-1">
                        activity log
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-amber-300/85">
                      {assistantState === 'idle' ? 'ready' : assistantState}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto jarvis-scroll px-3.5 py-2.5 space-y-1.5 font-mono text-[11px] max-h-[130px]">
                    {activities.map((entry) => (
                      <div key={entry.id} className="flex items-start gap-2 text-slate-300">
                        <Zap className="w-3 h-3 text-amber-400 mt-0.5 shrink-0" />
                        <span className="text-slate-500 shrink-0 tabular-nums">{entry.time}</span>
                        <span className="truncate">{entry.message}</span>
                      </div>
                    ))}
                    <div ref={activityEndRef} />
                  </div>

                  <div className="px-3 py-2 border-t border-cyan-500/15 flex items-center justify-between gap-2 bg-[#030d17]">
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={() => {
                        const next = !sfxEnabled;
                        handleToggleSfx(next);
                        if (next) playTone('toggleOn', true);
                      }}
                      title="Toggle HUD sound effects"
                      className={`font-mono text-[10px] tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                        sfxEnabled ? 'text-cyan-300 hover:text-cyan-100' : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      $ sfx {sfxEnabled ? 'on' : 'off'}
                    </button>
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={() => void toggleHandsFree()}
                      className={`px-3 py-1 rounded border font-mono text-[10px] tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap ${
                        settings.handsFreeMode
                          ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                          : 'border-slate-700 bg-slate-900/80 text-slate-400 hover:border-cyan-500/40 hover:text-cyan-200'
                      }`}
                    >
                      HEY JARVIS · {settings.handsFreeMode ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </section>
              </div>
            </div>

            {/* FULL-WIDTH BOTTOM COMMAND BAR */}
            <form
              onSubmit={handleTextSubmit}
              className="hud-panel hud-ruler-bottom rounded-xl px-4 py-3 flex items-center gap-3"
            >
              <span className="font-mono text-cyan-400 text-sm shrink-0">&gt;</span>
              <input
                ref={composerInputRef}
                type="text"
                value={textInput}
                maxLength={LIMITS.MESSAGE_TEXT_MAX}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Type, or press Tab to talk... (Enter to send)"
                className="flex-1 bg-transparent font-mono text-xs sm:text-sm text-cyan-50 placeholder:text-slate-500 focus:outline-none min-w-0"
              />
              <button
                type="button"
                data-sfx="custom"
                onClick={handleCoreClick}
                aria-label={assistantState === 'listening' ? 'Stop microphone' : 'Start microphone'}
                className={`p-2 rounded border transition-colors cursor-pointer shrink-0 ${
                  assistantState === 'listening'
                    ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
                    : 'border-cyan-500/30 text-cyan-300 hover:bg-cyan-500/15'
                }`}
              >
                {assistantState === 'listening' ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
              <button
                type="submit"
                data-sfx="custom"
                disabled={!textInput.trim() || assistantState === 'thinking'}
                aria-label="Send message"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-cyan-400/45 bg-cyan-500/15 text-xs font-mono tracking-wider text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                SEND
              </button>
            </form>
          </div>
        )}

        {activeTab === 'device' && (
          <div className="flex-1 overflow-y-auto jarvis-scroll pb-24 lg:pb-0">
            <DeviceControlPanel
              accentColor={settings.accentColor}
              torchOn={torchOn}
              backgroundOn={backgroundOn}
              lastResult={lastDeviceResult}
              onRunCommand={handleRunDeviceCommand}
              onSendVoicePrompt={(text) => {
                switchTab('voice');
                void sendMessage(text, false);
              }}
            />
          </div>
        )}

        {activeTab === 'memory' && (
          <div className="flex-1 overflow-y-auto jarvis-scroll pb-24 lg:pb-0">
            <MemoryPanel
              memories={memories}
              accentColor={settings.accentColor}
              onAdd={(content, category) => handleAddMemory(content, category, 'manual')}
              onUpdate={handleUpdateMemory}
              onDelete={handleDeleteMemory}
            />
          </div>
        )}

        {activeTab === 'plan' && (
          <div className="flex-1 overflow-y-auto jarvis-scroll pb-24 lg:pb-0">
            <PlannerPanel
              tasks={tasks}
              accentColor={settings.accentColor}
              notificationPermission={notificationPermission}
              onRequestNotifications={() => void handleRequestNotifications()}
              onAdd={handleAddTask}
              onToggle={handleToggleTask}
              onDelete={handleDeleteTask}
            />
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="flex-1 overflow-y-auto jarvis-scroll">
            <SettingsPanel
              settings={settings}
              onUpdate={handleUpdateSettings}
              onPreviewVoice={handlePreviewVoice}
              previewingVoice={previewingVoice}
              providers={providers}
              preferGroq={preferGroq}
              onTogglePreferGroq={setPreferGroq}
              preferElevenLabs={preferElevenLabs}
              onTogglePreferElevenLabs={setPreferElevenLabs}
              sfxEnabled={sfxEnabled}
              onToggleSfx={handleToggleSfx}
              appInfo={appInfo}
            />
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-cyan-500/20 bg-[#020810]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5">
          {(
            [
              { id: 'voice', label: 'HUD', Icon: Radio },
              { id: 'device', label: 'Device', Icon: Smartphone },
              { id: 'memory', label: 'Memory', Icon: Brain },
              { id: 'plan', label: 'Plan', Icon: CalendarDays },
              { id: 'settings', label: 'Settings', Icon: Sliders },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-sfx="custom"
                onClick={() => switchTab(id)}
                className={`min-h-[54px] flex flex-col items-center justify-center gap-1 text-[10px] font-mono tracking-wider transition-colors cursor-pointer ${
                  active ? 'text-cyan-200 bg-cyan-500/10' : 'text-slate-400 hover:text-cyan-200'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {showShareHub && (
        <ShareInstallHub
          mode="modal"
          appInfo={appInfo}
          onClose={() => {
            playTone('toggleOff');
            setShowShareHub(false);
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <JarvisWorkspace />
    </ErrorBoundary>
  );
}
