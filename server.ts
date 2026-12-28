import crypto from 'crypto';
import fs from 'fs';
import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client for general text and tool-calling interactions
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta Gemini client for TTS and audio transcription models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VOICES = new Set(['Charon', 'Fenrir', 'Puck', 'Kore', 'Zephyr']);
const ALLOWED_PERSONALITIES = new Set(['butler', 'buddy', 'mentor', 'tech', 'concise']);
const ALLOWED_LANGUAGES = new Set(['hi-IN', 'en-US', 'hinglish']);
const ALLOWED_ACCENTS = new Set(['cyan', 'amber', 'emerald', 'cobalt']);

const PERSONALITY_PROMPTS: Record<string, string> = {
  butler:
    'You are JARVIS: calm (शांत), subtly witty and lighthearted (मजाकिया), and genuinely helpful (मददगार). Keep your composure, drop an occasional clever light joke when natural, and always give clear, practical answers suitable for spoken audio.',
  buddy:
    'You are JARVIS acting as the user’s warm, supportive, upbeat best friend. Speak naturally, enthusiastically, and casually while staying genuinely helpful and clear. Keep voice replies friendly and easy to listen to.',
  mentor:
    'You are JARVIS acting as a focused, high-standards coach and mentor. Push the user gently toward clarity, discipline, and smart next steps. Be encouraging, structured, and practical.',
  tech:
    'You are JARVIS in specialist engineering mode. Be precise, analytical, and accurate about technical concepts, debugging, systems, and workflows. Avoid fluff.',
  concise:
    'You are JARVIS in ultra-brief executive mode. Answer directly in 1 to 2 tight sentences whenever possible unless the user explicitly asks for detail.',
};

const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
  'hi-IN':
    'Respond primarily in clear, natural Hindi written in Devanagari script (use common English technical terms naturally only when appropriate).',
  'en-US':
    'Respond in crisp, natural English suitable for spoken audio.',
  hinglish:
    'Respond in natural conversational Hinglish (mix of everyday Hindi and English written cleanly in Latin script so it reads and sounds great).',
};

const VOICE_STYLES: Record<string, string> = {
  butler: 'Calm, refined, articulate, confident AI butler tone',
  buddy: 'Warm, friendly, cheerful, conversational tone',
  mentor: 'Clear, inspiring, steady coaching tone',
  tech: 'Precise, composed, analytical specialist tone',
  concise: 'Direct, crisp, efficient executive assistant tone',
};

const jarvisTools = [
  {
    type: 'function' as const,
    name: 'saveMemory',
    description:
      'Save an important personal fact, preference, goal, routine, or work detail about the user so JARVIS remembers it across sessions. ALWAYS call this whenever the user says "Remember this", "remember that", "yaad rakhna", "इसे याद रखना", "इसे याद रखो", or shares a personal detail worth remembering.',
    parameters: {
      type: 'object',
      properties: {
        content: {
          type: 'string',
          description: 'Concise statement of the fact to remember (max 500 characters).',
        },
        category: {
          type: 'string',
          enum: ['personal', 'preference', 'goal', 'routine', 'work', 'other'],
          description: 'Category for organizing the memory.',
        },
      },
      required: ['content', 'category'],
    },
  },
  {
    type: 'function' as const,
    name: 'addTaskOrReminder',
    description:
      'Create a daily plan task or a timed reminder for the user. Use kind="reminder" when the user asks to be reminded at a time, and kind="plan" for a schedule or to-do item.',
    parameters: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          description: 'Short clear title of the task or reminder (max 200 chars).',
        },
        notes: {
          type: 'string',
          description: 'Optional extra details (max 400 chars).',
        },
        kind: {
          type: 'string',
          enum: ['plan', 'reminder'],
          description: 'Whether this is a daily plan task or timed reminder.',
        },
        priority: {
          type: 'string',
          enum: ['low', 'medium', 'high'],
          description: 'Importance level.',
        },
        dateKey: {
          type: 'string',
          description: 'Target date in YYYY-MM-DD format.',
        },
        scheduledTime: {
          type: 'string',
          description: 'Optional 24-hour time in HH:mm format, or empty string if unscheduled.',
        },
      },
      required: ['title', 'kind', 'priority', 'dateKey'],
    },
  },
  {
    type: 'function' as const,
    name: 'completeTask',
    description: 'Mark an existing task or reminder as completed when the user says they finished it.',
    parameters: {
      type: 'object',
      properties: {
        titleQuery: {
          type: 'string',
          description: 'Keywords from the task title to mark complete.',
        },
      },
      required: ['titleQuery'],
    },
  },
  {
    type: 'function' as const,
    name: 'updateSettings',
    description: 'Change JARVIS personality, voice, language, or visual accent color when requested by the user.',
    parameters: {
      type: 'object',
      properties: {
        personality: {
          type: 'string',
          enum: ['butler', 'buddy', 'mentor', 'tech', 'concise'],
        },
        voiceId: {
          type: 'string',
          enum: ['Charon', 'Fenrir', 'Puck', 'Kore', 'Zephyr'],
        },
        language: {
          type: 'string',
          enum: ['hi-IN', 'en-US', 'hinglish'],
        },
        accentColor: {
          type: 'string',
          enum: ['cyan', 'amber', 'emerald', 'cobalt'],
        },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'deviceCommand',
    description:
      'Execute a supported mobile device command when the user asks to open any installed app (by ID or name/query like YouTube, Instagram, Facebook, Messenger, WhatsApp, Spotify, Maps, Gmail, Telegram, Chrome, YouTube Music, or any other installed app), play or control music, make a phone call, send an SMS, send a WhatsApp message, turn the torch/flashlight on or off, start/stop background voice service, navigate (Home, Back, Recents, Notifications), click a visible screen button label, control media volume, open mobile settings (Wi-Fi, Bluetooth, Sound, Display, Battery, Notification Access, Accessibility, Apps, Main Settings), or toggle the incoming message reader / call announcer.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: [
            'open_app',
            'play_music',
            'control_media',
            'make_call',
            'send_sms',
            'whatsapp_message',
            'torch',
            'background_service',
            'go_home',
            'go_back',
            'open_recents',
            'open_notifications',
            'click_screen',
            'set_volume',
            'open_settings',
            'toggle_notification_reader',
            'toggle_call_announcer',
          ],
          description: 'Type of mobile device command to perform.',
        },
        app: {
          type: 'string',
          enum: [
            'youtube',
            'instagram',
            'facebook',
            'messenger',
            'whatsapp',
            'spotify',
            'maps',
            'gmail',
            'telegram',
            'chrome',
            'youtube_music',
          ],
          description: 'Target app ID when action="open_app" (or optional app preference for play_music).',
        },
        query: {
          type: 'string',
          description: 'Installed app name for action="open_app" (when not in the enum) OR song/artist search query for action="play_music" (max 160 chars).',
        },
        mediaAction: {
          type: 'string',
          enum: ['play', 'pause', 'next', 'previous', 'stop'],
          description: 'Playback control when action="control_media".',
        },
        phone: {
          type: 'string',
          description: 'Phone number digits (optional +) for make_call, send_sms, or whatsapp_message.',
        },
        contactName: {
          type: 'string',
          description: 'Optional contact name spoken by the user if no phone number was provided.',
        },
        message: {
          type: 'string',
          description: 'Message body text for send_sms or whatsapp_message (max 500 chars).',
        },
        enabled: {
          type: 'boolean',
          description: 'True to turn ON or false to turn OFF for torch, background_service, toggle_notification_reader, or toggle_call_announcer.',
        },
        volumeDirection: {
          type: 'string',
          enum: ['up', 'down', 'mute', 'max', 'set'],
          description: 'Volume action when action="set_volume".',
        },
        volumePercent: {
          type: 'number',
          description: 'Exact volume level 0-100 when volumeDirection="set".',
        },
        settingTarget: {
          type: 'string',
          enum: [
            'wifi',
            'bluetooth',
            'main',
            'battery',
            'notification_access',
            'accessibility',
            'apps',
            'sound',
            'display',
          ],
          description: 'Target settings screen when action="open_settings".',
        },
        screenLabel: {
          type: 'string',
          description: 'Visible non-password button label to tap when action="click_screen" (max 80 chars).',
        },
      },
      required: ['action'],
    },
  },
];

interface ClientAction {
  type: 'saveMemory' | 'addTaskOrReminder' | 'completeTask' | 'updateSettings' | 'deviceCommand';
  payload: Record<string, unknown>;
}

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface MemoryContextItem {
  content: string;
  category: string;
}

interface TaskContextItem {
  title: string;
  kind: string;
  priority: string;
  dateKey: string;
  scheduledTime: string;
  completed: boolean;
}

function buildSystemInstruction(params: {
  displayName?: string;
  personality: string;
  language: string;
  customInstruction?: string;
  memories: MemoryContextItem[];
  tasks: TaskContextItem[];
  localDate: string;
  localTime: string;
}): string {
  const personaPrompt = PERSONALITY_PROMPTS[params.personality] || PERSONALITY_PROMPTS.butler;
  const langPrompt = LANGUAGE_INSTRUCTIONS[params.language] || LANGUAGE_INSTRUCTIONS['hi-IN'];

  const memoryBlock =
    params.memories.length > 0
      ? params.memories
          .slice(0, 30)
          .map((m) => `- [${m.category}] ${m.content}`)
          .join('\n')
      : 'No saved memories yet.';

  const pendingTasks = params.tasks.filter((t) => !t.completed).slice(0, 20);
  const taskBlock =
    pendingTasks.length > 0
      ? pendingTasks
          .map(
            (t) =>
              `- [${t.kind}/${t.priority}] ${t.title} (${t.dateKey}${t.scheduledTime ? ` at ${t.scheduledTime}` : ''})`
          )
          .join('\n')
      : 'No pending tasks or reminders.';

  return [
    personaPrompt,
    langPrompt,
    'Formatting rules: Reply in plain, natural spoken-friendly prose without heavy Markdown tables or code fences unless explicitly asked for code. Keep replies concise and helpful (2-4 sentences typical for voice queries).',
    params.displayName ? `The user prefers to be called: ${params.displayName}.` : '',
    params.customInstruction ? `User custom preference: ${params.customInstruction}` : '',
    `Current local date: ${params.localDate}. Current local time (24h): ${params.localTime}.`,
    'Remembered facts about the user (use these naturally whenever relevant in your replies):\n' + memoryBlock,
    'Active daily plan & reminders:\n' + taskBlock,
    'CRITICAL MEMORY RULE: If the user says "Remember this", "remember that", "yaad rakhna", or "इसे याद रखना/रखो", you MUST call the saveMemory tool with the exact fact and confirm politely that it has been saved.',
    'When the user asks you to schedule a task, set a reminder, mark a task done, or change voice/personality/language/color, invoke the matching tool AND confirm naturally in your reply.',
    'MOBILE DEVICE COMMAND RULE: Whenever the user asks in Hindi or English to open any app (YouTube, Instagram, Facebook, Messenger, WhatsApp, Spotify, Maps, Gmail, Telegram, Chrome, or any other installed app name passed via query), play or control music, call a number/contact, send an SMS, send a WhatsApp message, toggle the torch/flashlight, go Home / Back / Recents / Notifications, tap a visible button label on screen, raise/lower/mute/set volume, open Android settings (Wi-Fi, Bluetooth, Sound, Display, Battery, Notification Access, Accessibility, Apps, Settings), or enable/disable the message reader, call announcer, or background voice service, call the deviceCommand tool with the exact validated parameters and confirm clearly. For a call or SMS where only a contact name is given without a number, pass contactName and kindly ask for the phone number.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function getApiErrorStatus(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Oops — AI credentials check failed on the server. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Too many requests right now — please wait a few seconds and try again.',
    };
  }
  if (msg.includes('NOT_FOUND') || msg.includes('404')) {
    return {
      status: 404,
      message: 'That AI service is temporarily unavailable. Please try again shortly.',
    };
  }
  return {
    status: 500,
    message: 'Something went wrong while reaching the assistant. Please try again in a moment.',
  };
}

const GROQ_TOOLS = jarvisTools.map((tool) => ({
  type: 'function' as const,
  function: {
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  },
}));

function processToolCall(
  name: string,
  args: Record<string, unknown>,
  localDate: string,
  actions: ClientAction[]
): Record<string, unknown> {
  if (name === 'saveMemory' && typeof args.content === 'string') {
    const cleanContent = args.content.trim().slice(0, 500);
    const allowedCats = ['personal', 'preference', 'goal', 'routine', 'work', 'other'];
    const category = allowedCats.includes(String(args.category))
      ? String(args.category)
      : 'other';
    if (cleanContent) {
      actions.push({
        type: 'saveMemory',
        payload: { content: cleanContent, category },
      });
      return { status: 'saved', content: cleanContent, category };
    }
  } else if (name === 'addTaskOrReminder' && typeof args.title === 'string') {
    const title = args.title.trim().slice(0, 200);
    const notes = typeof args.notes === 'string' ? args.notes.trim().slice(0, 400) : '';
    const kind = args.kind === 'reminder' ? 'reminder' : 'plan';
    const priority = args.priority === 'high' || args.priority === 'low' ? args.priority : 'medium';
    const dateKey =
      typeof args.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.dateKey)
        ? args.dateKey
        : localDate;
    const rawTime = typeof args.scheduledTime === 'string' ? args.scheduledTime.trim() : '';
    const scheduledTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime) ? rawTime : '';

    if (title) {
      actions.push({
        type: 'addTaskOrReminder',
        payload: { title, notes, kind, priority, dateKey, scheduledTime },
      });
      return { status: 'created', title, kind, dateKey, scheduledTime };
    }
  } else if (name === 'completeTask' && typeof args.titleQuery === 'string') {
    const titleQuery = args.titleQuery.trim().slice(0, 120);
    if (titleQuery) {
      actions.push({
        type: 'completeTask',
        payload: { titleQuery },
      });
      return { status: 'marked_complete_requested', titleQuery };
    }
  } else if (name === 'updateSettings') {
    const updates: Record<string, string> = {};
    if (typeof args.personality === 'string' && ALLOWED_PERSONALITIES.has(args.personality)) {
      updates.personality = args.personality;
    }
    if (typeof args.voiceId === 'string' && ALLOWED_VOICES.has(args.voiceId)) {
      updates.voiceId = args.voiceId;
    }
    if (typeof args.language === 'string' && ALLOWED_LANGUAGES.has(args.language)) {
      updates.language = args.language;
    }
    if (typeof args.accentColor === 'string' && ALLOWED_ACCENTS.has(args.accentColor)) {
      updates.accentColor = args.accentColor;
    }
    if (Object.keys(updates).length > 0) {
      actions.push({
        type: 'updateSettings',
        payload: updates,
      });
      return { status: 'updated', updates };
    }
  } else if (name === 'deviceCommand' && typeof args.action === 'string') {
    const allowedActions = new Set([
      'open_app',
      'play_music',
      'control_media',
      'make_call',
      'send_sms',
      'whatsapp_message',
      'torch',
      'background_service',
      'go_home',
      'go_back',
      'open_recents',
      'open_notifications',
      'click_screen',
      'set_volume',
      'open_settings',
      'toggle_notification_reader',
      'toggle_call_announcer',
    ]);
    const allowedApps = new Set([
      'youtube',
      'instagram',
      'facebook',
      'messenger',
      'whatsapp',
      'spotify',
      'maps',
      'gmail',
      'telegram',
      'chrome',
      'youtube_music',
    ]);
    const allowedMedia = new Set(['play', 'pause', 'next', 'previous', 'stop']);
    const allowedVolumeDirs = new Set(['up', 'down', 'mute', 'max', 'set']);
    const allowedSettings = new Set([
      'wifi',
      'bluetooth',
      'main',
      'battery',
      'notification_access',
      'accessibility',
      'apps',
      'sound',
      'display',
    ]);

    const action = args.action.trim();
    if (allowedActions.has(action)) {
      const payload: Record<string, unknown> = { action };
      if (typeof args.app === 'string' && allowedApps.has(args.app.trim())) {
        payload.app = args.app.trim();
      }
      if (typeof args.query === 'string' && args.query.trim()) {
        payload.query = args.query.trim().slice(0, 160);
      }
      if (typeof args.mediaAction === 'string' && allowedMedia.has(args.mediaAction.trim())) {
        payload.mediaAction = args.mediaAction.trim();
      }
      if (typeof args.phone === 'string') {
        const cleanedPhone = args.phone.replace(/[^\d+\-\s()]/g, '').trim().slice(0, 20);
        if (cleanedPhone) payload.phone = cleanedPhone;
      }
      if (typeof args.contactName === 'string' && args.contactName.trim()) {
        payload.contactName = args.contactName.trim().slice(0, 80);
      }
      if (typeof args.message === 'string' && args.message.trim()) {
        payload.message = args.message.trim().slice(0, 500);
      }
      if (typeof args.enabled === 'boolean') {
        payload.enabled = args.enabled;
      }
      if (typeof args.volumeDirection === 'string' && allowedVolumeDirs.has(args.volumeDirection.trim())) {
        payload.volumeDirection = args.volumeDirection.trim();
      }
      if (typeof args.volumePercent === 'number' && Number.isFinite(args.volumePercent)) {
        payload.volumePercent = Math.max(0, Math.min(100, Math.round(args.volumePercent)));
      }
      if (typeof args.settingTarget === 'string' && allowedSettings.has(args.settingTarget.trim())) {
        payload.settingTarget = args.settingTarget.trim();
      }
      if (typeof args.screenLabel === 'string' && args.screenLabel.trim()) {
        payload.screenLabel = args.screenLabel.trim().slice(0, 80);
      }
      actions.push({ type: 'deviceCommand', payload });
      return { status: 'dispatched', ...payload };
    }
  }
  return { status: 'ok' };
}

interface GroqMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
}

function normalizeSecret(raw: string | undefined, stripBearer = false): string {
  if (!raw) return '';
  let val = raw.trim();
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1).trim();
  }
  if (stripBearer && /^bearer\s+/i.test(val)) {
    val = val.replace(/^bearer\s+/i, '').trim();
  }
  return val;
}

function keyFingerprint(val: string): string {
  return crypto.createHash('sha256').update(val).digest('hex');
}

// Track rejected optional API keys in memory (hash only, never the key itself) so we fall back
// silently to Gemini without spamming HTTP 401 logs on every request.
let rejectedGroqKeyHash = '';
let rejectedElevenLabsKeyHash = '';

function getGroqKeyState(): { key: string; configured: boolean; invalid: boolean } {
  const key = normalizeSecret(process.env.GROQ_API_KEY, true);
  if (!key) return { key: '', configured: false, invalid: false };
  const wrongFormat = !key.startsWith('gsk_');
  const rejected = keyFingerprint(key) === rejectedGroqKeyHash;
  return { key, configured: true, invalid: wrongFormat || rejected };
}

function getElevenLabsState(): {
  apiKey: string;
  voiceId: string;
  configured: boolean;
  invalid: boolean;
} {
  const apiKey = normalizeSecret(process.env.ELEVENLABS_API_KEY, true);
  const voiceId = normalizeSecret(process.env.ELEVENLABS_VOICE_ID);
  if (!apiKey || !voiceId) {
    return { apiKey: '', voiceId: '', configured: false, invalid: false };
  }
  const rejected = keyFingerprint(`${apiKey}:${voiceId}`) === rejectedElevenLabsKeyHash;
  return { apiKey, voiceId, configured: true, invalid: rejected };
}

class ProviderAuthError extends Error {
  status: number;
  constructor(provider: string, status: number) {
    super(`${provider} returned HTTP ${status}`);
    this.status = status;
  }
}

async function callGroqChat(params: {
  systemInstruction: string;
  history: ChatHistoryItem[];
  message: string;
  localDate: string;
}): Promise<{ reply: string; actions: ClientAction[] } | null> {
  const { key: apiKey, configured, invalid } = getGroqKeyState();
  if (!configured || invalid) return null;

  const messages: GroqMessage[] = [
    { role: 'system', content: params.systemInstruction },
    ...params.history.map((turn) => ({
      role: turn.role,
      content: turn.text,
    })),
    { role: 'user', content: params.message },
  ];

  const resp1 = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages,
      tools: GROQ_TOOLS,
      tool_choice: 'auto',
      temperature: 0.65,
      max_tokens: 700,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (resp1.status === 401 || resp1.status === 403) {
    rejectedGroqKeyHash = keyFingerprint(apiKey);
    throw new ProviderAuthError('Groq', resp1.status);
  }

  if (!resp1.ok) {
    throw new Error(`Groq returned HTTP ${resp1.status}`);
  }

  const data1 = (await resp1.json()) as {
    choices?: Array<{ message?: GroqMessage }>;
  };
  const msg1 = data1.choices?.[0]?.message;
  if (!msg1) throw new Error('Groq returned empty choice');

  const actions: ClientAction[] = [];
  let finalReply = typeof msg1.content === 'string' ? msg1.content.trim() : '';

  if (Array.isArray(msg1.tool_calls) && msg1.tool_calls.length > 0) {
    const toolMessages: GroqMessage[] = msg1.tool_calls.map((call) => {
      let parsedArgs: Record<string, unknown> = {};
      try {
        const raw = JSON.parse(call.function.arguments || '{}');
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          parsedArgs = raw as Record<string, unknown>;
        }
      } catch {
        parsedArgs = {};
      }
      const outcome = processToolCall(call.function.name, parsedArgs, params.localDate, actions);
      return {
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(outcome),
      };
    });

    const resp2 = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [...messages, msg1, ...toolMessages],
        temperature: 0.65,
        max_tokens: 500,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (resp2.ok) {
      const data2 = (await resp2.json()) as {
        choices?: Array<{ message?: GroqMessage }>;
      };
      const followUp = data2.choices?.[0]?.message?.content;
      if (typeof followUp === 'string' && followUp.trim()) {
        finalReply = followUp.trim();
      }
    }
  }

  return { reply: finalReply, actions };
}

async function callElevenLabsTts(text: string): Promise<{ audioBase64: string; mimeType: string } | null> {
  const { apiKey, voiceId, configured, invalid } = getElevenLabsState();
  if (!configured || invalid) return null;

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: {
        stability: 0.45,
        similarity_boost: 0.78,
      },
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (resp.status === 401 || resp.status === 403) {
    rejectedElevenLabsKeyHash = keyFingerprint(`${apiKey}:${voiceId}`);
    throw new ProviderAuthError('ElevenLabs', resp.status);
  }

  if (!resp.ok) {
    throw new Error(`ElevenLabs returned HTTP ${resp.status}`);
  }

  const buffer = Buffer.from(await resp.arrayBuffer());
  if (buffer.length === 0) {
    throw new Error('ElevenLabs returned empty audio');
  }

  return {
    audioBase64: buffer.toString('base64'),
    mimeType: 'audio/mpeg',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/providers', (_req, res) => {
    const groq = getGroqKeyState();
    const eleven = getElevenLabsState();
    res.json({
      groqConfigured: groq.configured,
      groqAuthFailed: groq.invalid,
      elevenLabsConfigured: eleven.configured,
      elevenLabsAuthFailed: eleven.invalid,
    });
  });

  const DEFAULT_PUBLIC_APP_URL =
    'https://ais-pre-qghxo4mxpjtrsmzilgzzrw-1004977718669.asia-southeast1.run.app';

  function getDirSizeBytes(dirPath: string): number {
    if (!fs.existsSync(dirPath)) return 0;
    let total = 0;
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        total += getDirSizeBytes(full);
      } else if (entry.isFile()) {
        try {
          total += fs.statSync(full).size;
        } catch {
          // ignore unreadable entries
        }
      }
    }
    return total;
  }

  function formatBytes(bytes: number): string {
    if (bytes <= 0) return 'Calculating…';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function readAppVersion(): string {
    try {
      const pkgRaw = fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8');
      const parsed = JSON.parse(pkgRaw) as { version?: string };
      return typeof parsed.version === 'string' && parsed.version.trim()
        ? parsed.version.trim()
        : '1.2.0';
    } catch {
      return '1.2.0';
    }
  }

  function getPublicAppUrl(): string {
    const raw = (process.env.APP_URL || '').trim();
    if (raw.startsWith('https://') || raw.startsWith('http://')) {
      return raw.replace(/\/+$/, '').replace('://ais-dev-', '://ais-pre-');
    }
    return DEFAULT_PUBLIC_APP_URL;
  }

  const ANDROID_KIT_ALLOWLIST = [
    'settings.gradle.kts',
    'build.gradle.kts',
    'gradle.properties',
    'twa-manifest.json',
    'BUILD_APK.md',
    '.github/workflows/build-apk.yml',
    'app/build.gradle.kts',
    'app/proguard-rules.pro',
    'app/src/main/AndroidManifest.xml',
    'app/src/main/java/com/jarvis/voiceassistant/MainActivity.kt',
    'app/src/main/java/com/jarvis/voiceassistant/JarvisForegroundService.kt',
    'app/src/main/java/com/jarvis/voiceassistant/JarvisPreferences.kt',
    'app/src/main/java/com/jarvis/voiceassistant/JarvisSpeechManager.kt',
    'app/src/main/java/com/jarvis/voiceassistant/JarvisNotificationListenerService.kt',
    'app/src/main/java/com/jarvis/voiceassistant/JarvisCallReceiver.kt',
    'app/src/main/java/com/jarvis/voiceassistant/JarvisAccessibilityService.kt',
    'app/src/main/java/com/jarvis/voiceassistant/JarvisBootReceiver.kt',
    'app/src/main/res/values/strings.xml',
    'app/src/main/res/values/colors.xml',
    'app/src/main/res/values/styles.xml',
    'app/src/main/res/xml/network_security_config.xml',
    'app/src/main/res/xml/accessibility_service_config.xml',
    'app/src/main/assets/offline.html',
  ];

  const APK_MISSING_TOOLS = [
    'JDK 17 (java, javac, keytool)',
    'Gradle build tool',
    'Android SDK & Build-Tools 35 (sdkmanager, adb)',
    'Bubblewrap / Capacitor CLI',
  ];

  let cachedKitBuffer: { key: string; buffer: Buffer } | null = null;

  async function buildAndroidKitZip(version: string, publicUrl: string): Promise<Buffer> {
    const cacheKey = `${version}:${publicUrl}`;
    if (cachedKitBuffer && cachedKitBuffer.key === cacheKey) {
      return cachedKitBuffer.buffer;
    }

    const zip = new JSZip();
    const projectRoot = path.resolve(__dirname, 'android-project');
    const publicRoot = path.resolve(__dirname, 'public');
    const rootFolder = zip.folder('JARVIS-Android-Project');
    if (!rootFolder) {
      throw new Error('Could not initialize Android build kit archive.');
    }

    for (const relPath of ANDROID_KIT_ALLOWLIST) {
      const resolved = path.resolve(projectRoot, relPath);
      if (!resolved.startsWith(projectRoot + path.sep) || !fs.existsSync(resolved)) {
        continue;
      }
      let content = fs.readFileSync(resolved, 'utf8');
      if (relPath.endsWith('.kts') || relPath.endsWith('.html') || relPath.endsWith('.json') || relPath.endsWith('.md')) {
        content = content
          .replaceAll(DEFAULT_PUBLIC_APP_URL, publicUrl)
          .replaceAll('versionName = "1.2.0"', `versionName = "${version}"`)
          .replaceAll('"appVersionName": "1.2.0"', `"appVersionName": "${version}"`);
      }
      rootFolder.file(relPath, content);
    }

    // Bundle genuine launcher icons from /public without exposing any server/config files.
    const icon192Path = path.resolve(publicRoot, 'pwa-192x192.png');
    const icon512Path = path.resolve(publicRoot, 'pwa-512x512.png');
    if (icon192Path.startsWith(publicRoot + path.sep) && fs.existsSync(icon192Path)) {
      const icon192 = fs.readFileSync(icon192Path);
      rootFolder.file('app/src/main/res/mipmap-xxhdpi/ic_launcher.png', icon192);
      rootFolder.file('app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png', icon192);
    }
    if (icon512Path.startsWith(publicRoot + path.sep) && fs.existsSync(icon512Path)) {
      const icon512 = fs.readFileSync(icon512Path);
      rootFolder.file('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', icon512);
      rootFolder.file('app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png', icon512);
    }

    const buffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });

    cachedKitBuffer = { key: cacheKey, buffer };
    return buffer;
  }

  app.get('/api/app-info', async (_req, res) => {
    const version = readAppVersion();
    const distBytes = getDirSizeBytes(path.resolve(__dirname, 'dist'));
    const publicUrl = getPublicAppUrl();
    const kitFilename = `JARVIS-Android-Build-Kit-v${version}.zip`;
    let kitBytes = 0;
    try {
      const buf = await buildAndroidKitZip(version, publicUrl);
      kitBytes = buf.length;
    } catch {
      kitBytes = 0;
    }

    res.json({
      name: 'JARVIS Voice Assistant',
      shortName: 'JARVIS',
      version,
      packageId: 'com.jarvis.voiceassistant',
      appType: 'Progressive Web App (PWA)',
      apkAvailable: false,
      apkMissingTools: APK_MISSING_TOOLS,
      androidKitAvailable: kitBytes > 0,
      androidKitFilename: kitFilename,
      androidKitUrl: `${publicUrl}/api/download-android-project`,
      androidKitSizeBytes: kitBytes,
      androidKitSizeLabel: formatBytes(kitBytes),
      bundleSizeBytes: distBytes,
      bundleSizeLabel: formatBytes(distBytes),
      iconUrl: '/pwa-512x512.png',
      publicUrl,
      installSupportedPlatforms: ['Android (Chrome)', 'iPhone / iPad (Safari)', 'Desktop (Chrome / Edge)'],
    });
  });

  app.get('/api/download-android-project', async (_req, res) => {
    try {
      const version = readAppVersion();
      const publicUrl = getPublicAppUrl();
      const filename = `JARVIS-Android-Build-Kit-v${version}.zip`;
      const buffer = await buildAndroidKitZip(version, publicUrl);

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(buffer.length));
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buffer);
    } catch (err) {
      console.error('Android build kit generation error:', err instanceof Error ? err.message : String(err));
      res.status(500).json({ error: 'Could not generate Android build kit archive.' });
    }
  });

  app.get('/api/download-guide', (_req, res) => {
    const version = readAppVersion();
    const publicUrl = getPublicAppUrl();
    const distBytes = getDirSizeBytes(path.resolve(__dirname, 'dist'));
    const sizeLabel = formatBytes(distBytes);

    const content = [
      '========================================',
      'JARVIS Voice Assistant — Mobile Guide',
      '========================================',
      `Version: v${version}`,
      `Package Type: Progressive Web App (PWA)`,
      `App Size: ${sizeLabel}`,
      `Public URL: ${publicUrl}`,
      '',
      '--- Install on Android (Chrome) ---',
      '1. Open the Public URL above in Google Chrome.',
      '2. Tap the "Install App" button inside JARVIS',
      '   (or tap Chrome menu ⋮ -> "Install app" / "Add to Home screen").',
      '3. Confirm installation. JARVIS will appear on your home screen',
      '   and open full-screen like a native app.',
      '',
      '--- Install on iPhone / iPad (Safari) ---',
      '1. Open the Public URL above in Safari.',
      '2. Tap the Share button at the bottom.',
      '3. Scroll down and select "Add to Home Screen".',
      '',
      '--- About Android APK ---',
      'This web hosting runtime does not compile binary .apk files,',
      'so no fake APK download link is provided. Installing via PWA',
      'works directly on Android with automatic updates, offline cache,',
      'and no "Install from unknown sources" warning.',
      '',
      '--- Security Note ---',
      'All API keys remain securely on the server environment and are',
      'never included in the browser or downloaded files.',
      '========================================',
      '',
    ].join('\n');

    const buf = Buffer.from(content, 'utf8');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="JARVIS-Install-Guide.txt"');
    res.setHeader('Content-Length', String(buf.length));
    res.send(buf);
  });

  app.post('/api/chat', async (req, res) => {
    try {
      const body = req.body ?? {};
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : '';
      if (!message) {
        res.status(400).json({ error: 'Message is required.' });
        return;
      }

      const rawSettings = body.settings ?? {};
      const personality = ALLOWED_PERSONALITIES.has(rawSettings.personality)
        ? rawSettings.personality
        : 'butler';
      const language = ALLOWED_LANGUAGES.has(rawSettings.language)
        ? rawSettings.language
        : 'hi-IN';
      const displayName =
        typeof rawSettings.displayName === 'string' ? rawSettings.displayName.slice(0, 80) : '';
      const customInstruction =
        typeof rawSettings.customInstruction === 'string'
          ? rawSettings.customInstruction.slice(0, 600)
          : '';

      const memories: MemoryContextItem[] = Array.isArray(body.memories)
        ? body.memories
            .slice(0, 40)
            .filter((m: unknown): m is MemoryContextItem => {
              return Boolean(m && typeof (m as MemoryContextItem).content === 'string');
            })
            .map((m: MemoryContextItem) => ({
              content: m.content.slice(0, 500),
              category: typeof m.category === 'string' ? m.category.slice(0, 20) : 'other',
            }))
        : [];

      const tasks: TaskContextItem[] = Array.isArray(body.tasks)
        ? body.tasks
            .slice(0, 40)
            .filter((t: unknown): t is TaskContextItem => {
              return Boolean(t && typeof (t as TaskContextItem).title === 'string');
            })
            .map((t: TaskContextItem) => ({
              title: t.title.slice(0, 200),
              kind: t.kind === 'reminder' ? 'reminder' : 'plan',
              priority: typeof t.priority === 'string' ? t.priority : 'medium',
              dateKey: typeof t.dateKey === 'string' ? t.dateKey.slice(0, 10) : '',
              scheduledTime: typeof t.scheduledTime === 'string' ? t.scheduledTime.slice(0, 5) : '',
              completed: Boolean(t.completed),
            }))
        : [];

      const history: ChatHistoryItem[] = Array.isArray(body.history)
        ? body.history
            .slice(-12)
            .filter((h: unknown): h is ChatHistoryItem => {
              const item = h as ChatHistoryItem;
              return Boolean(
                item &&
                  (item.role === 'user' || item.role === 'assistant') &&
                  typeof item.text === 'string' &&
                  item.text.trim().length > 0
              );
            })
            .map((h: ChatHistoryItem) => ({
              role: h.role,
              text: h.text.slice(0, 2000),
            }))
        : [];

      const localDate =
        typeof body.localDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.localDate)
          ? body.localDate
          : new Date().toISOString().slice(0, 10);
      const localTime =
        typeof body.localTime === 'string' && /^\d{2}:\d{2}$/.test(body.localTime)
          ? body.localTime
          : new Date().toTimeString().slice(0, 5);

      const systemInstruction = buildSystemInstruction({
        displayName,
        personality,
        language,
        customInstruction,
        memories,
        tasks,
        localDate,
        localTime,
      });

      const aiProvider =
        body.aiProvider === 'gemini' || body.aiProvider === 'groq' ? body.aiProvider : 'auto';

      // Optional Groq AI brain branch (active only when a valid GROQ_API_KEY is configured on server)
      const groqState = getGroqKeyState();
      if (aiProvider !== 'gemini' && groqState.configured && !groqState.invalid) {
        try {
          const groqResult = await callGroqChat({
            systemInstruction,
            history,
            message,
            localDate,
          });
          if (groqResult) {
            const reply =
              groqResult.reply ||
              (language === 'hi-IN'
                ? 'जी, मैंने आपका अनुरोध पूरा कर दिया है।'
                : 'Done. Your request has been processed.');
            res.json({
              reply,
              actions: groqResult.actions,
              provider: 'groq',
            });
            return;
          }
        } catch (groqErr) {
          if (groqErr instanceof ProviderAuthError) {
            console.info(
              'Groq API key was rejected (HTTP %d). Using built-in Gemini until GROQ_API_KEY is updated in Settings > Secrets.',
              groqErr.status
            );
          } else {
            console.warn(
              'Groq chat failed, falling back to Gemini:',
              groqErr instanceof Error ? groqErr.message : String(groqErr)
            );
          }
        }
      }

      const conversationSteps = history.map((turn) =>
        turn.role === 'user'
          ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: turn.text }] }
          : { type: 'model_output' as const, content: [{ type: 'text' as const, text: turn.text }] }
      );

      const inputPayload = [
        ...conversationSteps,
        { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] },
      ];

      const interaction1 = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputPayload,
        system_instruction: systemInstruction,
        tools: jarvisTools,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const functionCalls = (interaction1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: 'function_call' }> =>
          step.type === 'function_call'
      );

      const actions: ClientAction[] = [];

      let finalReply = interaction1.output_text?.trim() || '';

      if (functionCalls.length > 0) {
        const resultSteps = functionCalls.map((call) => {
          const args = (call.arguments ?? {}) as Record<string, unknown>;
          const outcome = processToolCall(call.name, args, localDate, actions);
          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(outcome),
          };
        });

        const interaction2 = await ai.interactions.create({
          model: 'gemini-helium',
          input: [...inputPayload, ...(interaction1.steps ?? []), ...resultSteps],
          system_instruction: systemInstruction,
          tools: jarvisTools,
          generation_config: { thinking_level: 'low' },
          store: false,
        });

        finalReply = interaction2.output_text?.trim() || finalReply;
      }

      if (!finalReply) {
        finalReply =
          language === 'hi-IN'
            ? 'जी, मैंने आपका अनुरोध पूरा कर दिया है।'
            : 'Done. Your request has been processed.';
      }

      res.json({
        reply: finalReply,
        actions,
        provider: 'gemini',
      });
    } catch (err) {
      const info = getApiErrorStatus(err);
      console.error('Chat API error:', info.message);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const body = req.body ?? {};
      const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1200) : '';
      if (!text) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }

      const voice =
        typeof body.voiceId === 'string' && ALLOWED_VOICES.has(body.voiceId)
          ? body.voiceId
          : 'Charon';
      const personality =
        typeof body.personality === 'string' && ALLOWED_PERSONALITIES.has(body.personality)
          ? body.personality
          : 'butler';
      const language =
        typeof body.language === 'string' && body.language === 'en-US' ? 'en-US' : 'hi-IN';

      // Optional ElevenLabs TTS branch (only when valid ELEVENLABS_API_KEY + ELEVENLABS_VOICE_ID are set on server)
      const elState = getElevenLabsState();
      if (body.preferElevenLabs === true && elState.configured && !elState.invalid) {
        try {
          const elResult = await callElevenLabsTts(text);
          if (elResult) {
            res.json({
              audioBase64: elResult.audioBase64,
              mimeType: elResult.mimeType,
              provider: 'elevenlabs',
            });
            return;
          }
        } catch (elErr) {
          if (elErr instanceof ProviderAuthError) {
            console.info(
              'ElevenLabs credentials were rejected (HTTP %d). Using built-in HD voice until ELEVENLABS_API_KEY / ELEVENLABS_VOICE_ID are updated in Settings > Secrets.',
              elErr.status
            );
          } else {
            console.warn(
              'ElevenLabs TTS failed, falling back to Gemini TTS:',
              elErr instanceof Error ? elErr.message : String(elErr)
            );
          }
        }
      }

      const style = VOICE_STYLES[personality] || VOICE_STYLES.butler;

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language,
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'TTS model returned no audio data.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        provider: 'gemini',
      });
    } catch (err) {
      const info = getApiErrorStatus(err);
      console.error('TTS API error:', info.message);
      res.status(info.status).json({ error: info.message });
    }
  });

  app.post('/api/transcribe', async (req, res) => {
    try {
      const body = req.body ?? {};
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'audio/webm';
      if (!audioBase64) {
        res.status(400).json({ error: 'Audio data is required.' });
        return;
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: 'Transcribe this spoken audio accurately. It may contain Hindi, English, or Hinglish. Output only the exact transcription with no extra commentary.',
          },
        ],
        store: false,
      });

      res.json({
        text: interaction.output_text?.trim() || '',
      });
    } catch (err) {
      const info = getApiErrorStatus(err);
      console.error('Transcribe API error:', info.message);
      res.status(info.status).json({ error: info.message });
    }
  });

  if (!isProd) {
    // Default HMR off in Express middleware mode unless explicitly enabled,
    // preventing @vite/client from opening a failing ws://...:24678 socket behind the proxy.
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled,
        ws: hmrEnabled ? undefined : false,
        watch: hmrEnabled ? {} : null,
      },
      appType: 'spa',
    });

    if (!hmrEnabled) {
      // Vite 8 injects @vite/client with an unconditional transport.connect() call even when
      // hmr/ws are false in middlewareMode. Skip only that call so all exported helpers
      // (updateStyle, removeStyle, createHotContext, etc.) keep working without WS errors.
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result) {
            next();
            return;
          }
          const patched = result.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR disabled: skipped WebSocket connect */'
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;'
            );
          res.type('application/javascript').send(patched);
        } catch {
          next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JARVIS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start JARVIS server:', err);
  process.exit(1);
});
