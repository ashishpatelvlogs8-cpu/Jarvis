export type VoiceId = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';
export type VoiceEngine = 'gemini' | 'browser';
export type LanguageCode = 'hi-IN' | 'en-US' | 'hinglish';
export type PersonalityId = 'butler' | 'buddy' | 'mentor' | 'tech' | 'concise';
export type AccentColor = 'cyan' | 'amber' | 'emerald' | 'cobalt';
export type MemoryCategory = 'personal' | 'preference' | 'goal' | 'routine' | 'work' | 'other';
export type MemorySource = 'manual' | 'voice_auto';
export type TaskKind = 'plan' | 'reminder';
export type TaskPriority = 'low' | 'medium' | 'high';

export type AssistantState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface UserSettings {
  ownerId?: string;
  displayName: string;
  voiceId: VoiceId;
  voiceEngine: VoiceEngine;
  speechRate: number;
  autoSpeak: boolean;
  handsFreeMode: boolean;
  wakeWordEnabled: boolean;
  language: LanguageCode;
  personality: PersonalityId;
  customInstruction: string;
  accentColor: AccentColor;
}

export interface MemoryItem {
  id: string;
  ownerId?: string;
  content: string;
  category: MemoryCategory;
  source: MemorySource;
  createdAtMs: number;
}

export interface PlanTask {
  id: string;
  ownerId?: string;
  title: string;
  notes: string;
  kind: TaskKind;
  priority: TaskPriority;
  dateKey: string;
  scheduledTime: string;
  completed: boolean;
  notified: boolean;
  createdAtMs: number;
}

export interface ChatMessage {
  id: string;
  ownerId?: string;
  role: 'user' | 'assistant';
  text: string;
  personality: PersonalityId;
  voiceMode: boolean;
  actionSummary: string;
  createdAtMs: number;
}

export type DeviceCommandAction =
  | 'open_app'
  | 'play_music'
  | 'control_media'
  | 'make_call'
  | 'send_sms'
  | 'whatsapp_message'
  | 'torch'
  | 'background_service'
  | 'go_home'
  | 'go_back'
  | 'open_recents'
  | 'open_notifications'
  | 'click_screen'
  | 'set_volume'
  | 'open_settings'
  | 'toggle_notification_reader'
  | 'toggle_call_announcer';

export type SupportedAppId =
  | 'youtube'
  | 'instagram'
  | 'facebook'
  | 'messenger'
  | 'whatsapp'
  | 'spotify'
  | 'maps'
  | 'gmail'
  | 'telegram'
  | 'chrome'
  | 'youtube_music';

export type SettingTargetId =
  | 'wifi'
  | 'bluetooth'
  | 'main'
  | 'battery'
  | 'notification_access'
  | 'accessibility'
  | 'apps'
  | 'sound'
  | 'display';

export interface DeviceCommandPayload {
  action: DeviceCommandAction;
  app?: SupportedAppId;
  query?: string;
  mediaAction?: 'play' | 'pause' | 'next' | 'previous' | 'stop';
  phone?: string;
  contactName?: string;
  message?: string;
  enabled?: boolean;
  volumeDirection?: 'up' | 'down' | 'mute' | 'max' | 'set';
  volumePercent?: number;
  settingTarget?: SettingTargetId;
  screenLabel?: string;
}

export interface ServerAction {
  type:
    | 'saveMemory'
    | 'addTaskOrReminder'
    | 'completeTask'
    | 'updateSettings'
    | 'deviceCommand';
  payload: Record<string, unknown>;
}

// Validation limits matching firebase-blueprint.json verbatim
export const LIMITS = {
  DISPLAY_NAME_MAX: 80,
  CUSTOM_INSTRUCTION_MAX: 600,
  MEMORY_CONTENT_MAX: 500,
  TASK_TITLE_MAX: 200,
  TASK_NOTES_MAX: 400,
  MESSAGE_TEXT_MAX: 4000,
  ACTION_SUMMARY_MAX: 300,
} as const;

export const DEFAULT_SETTINGS: UserSettings = {
  displayName: '',
  voiceId: 'Charon',
  voiceEngine: 'gemini',
  speechRate: 1,
  autoSpeak: true,
  handsFreeMode: false,
  wakeWordEnabled: false,
  language: 'hi-IN',
  personality: 'butler',
  customInstruction: '',
  accentColor: 'cyan',
};

export interface VoiceOption {
  id: VoiceId;
  label: string;
  gender: 'male' | 'female';
  genderLabel: string;
  tone: string;
  description: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: 'Charon', label: 'Charon', gender: 'male', genderLabel: 'पुरुष (Male)', tone: 'Deep & Calm', description: 'Classic composed JARVIS male voice' },
  { id: 'Fenrir', label: 'Fenrir', gender: 'male', genderLabel: 'पुरुष (Male)', tone: 'Bold & Crisp', description: 'Commanding tactical male tone' },
  { id: 'Puck', label: 'Puck', gender: 'male', genderLabel: 'पुरुष (Male)', tone: 'Bright & Friendly', description: 'Upbeat conversational male voice' },
  { id: 'Kore', label: 'Kore', gender: 'female', genderLabel: 'महिला (Female)', tone: 'Clear & Warm', description: 'Balanced natural female voice' },
  { id: 'Zephyr', label: 'Zephyr', gender: 'female', genderLabel: 'महिला (Female)', tone: 'Smooth & Airy', description: 'Soft soothing female voice' },
];

export interface PersonalityOption {
  id: PersonalityId;
  label: string;
  labelHi: string;
  summary: string;
}

export const PERSONALITY_OPTIONS: PersonalityOption[] = [
  { id: 'butler', label: 'JARVIS Butler', labelHi: 'जार्विस (शांत · मजाकिया · मददगार)', summary: 'Calm, witty, and helpful companion' },
  { id: 'buddy', label: 'Friendly Dost', labelHi: 'दोस्ताना साथी', summary: 'Warm, upbeat, conversational helper' },
  { id: 'mentor', label: 'Focus Coach', labelHi: 'कोच और मेंटर', summary: 'Structured motivation and daily discipline' },
  { id: 'tech', label: 'Tech Expert', labelHi: 'टेक विशेषज्ञ', summary: 'Analytical, precise engineering answers' },
  { id: 'concise', label: 'Executive Brief', labelHi: 'संक्षिप्त मोड', summary: 'Direct 1-2 sentence instant replies' },
];

export interface AccentOption {
  id: AccentColor;
  label: string;
  primary: string;
  secondary: string;
  glowRgba: string;
  softBg: string;
  border: string;
  text: string;
}

export const ACCENT_THEMES: Record<AccentColor, AccentOption> = {
  cyan: {
    id: 'cyan',
    label: 'Arc Cyan',
    primary: '#22D3EE',
    secondary: '#06B6D4',
    glowRgba: 'rgba(34, 211, 238, 0.45)',
    softBg: 'rgba(34, 211, 238, 0.12)',
    border: 'rgba(34, 211, 238, 0.35)',
    text: '#67E8F9',
  },
  amber: {
    id: 'amber',
    label: 'Mark Amber',
    primary: '#F59E0B',
    secondary: '#D97706',
    glowRgba: 'rgba(245, 158, 11, 0.45)',
    softBg: 'rgba(245, 158, 11, 0.12)',
    border: 'rgba(245, 158, 11, 0.35)',
    text: '#FCD34D',
  },
  emerald: {
    id: 'emerald',
    label: 'Bio Emerald',
    primary: '#10B981',
    secondary: '#059669',
    glowRgba: 'rgba(16, 185, 129, 0.45)',
    softBg: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(16, 185, 129, 0.35)',
    text: '#6EE7B7',
  },
  cobalt: {
    id: 'cobalt',
    label: 'Core Cobalt',
    primary: '#3B82F6',
    secondary: '#2563EB',
    glowRgba: 'rgba(59, 130, 246, 0.45)',
    softBg: 'rgba(59, 130, 246, 0.12)',
    border: 'rgba(59, 130, 246, 0.35)',
    text: '#93C5FD',
  },
};

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
