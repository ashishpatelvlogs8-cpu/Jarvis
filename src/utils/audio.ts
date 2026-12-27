let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    if (!sharedAudioCtx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export type ToneKind =
  | 'listen'
  | 'stop'
  | 'reminder'
  | 'done'
  | 'click'
  | 'hover'
  | 'nav'
  | 'confirm'
  | 'delete'
  | 'toggleOn'
  | 'toggleOff'
  | 'reply';

const SFX_STORAGE_KEY = 'jarvis_ui_sfx_v1';
let sfxEnabledCache: boolean | null = null;
let lastHoverTimeMs = 0;

export function isSfxEnabled(): boolean {
  if (sfxEnabledCache !== null) return sfxEnabledCache;
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(SFX_STORAGE_KEY);
    sfxEnabledCache = raw === null ? true : raw === 'true';
  } catch {
    sfxEnabledCache = true;
  }
  return sfxEnabledCache;
}

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabledCache = enabled;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SFX_STORAGE_KEY, String(enabled));
  } catch {
    // ignore storage quota errors
  }
}

function playFilteredTone(
  ctx: AudioContext,
  opts: {
    type: OscillatorType;
    startFreq: number;
    endFreq?: number;
    start: number;
    duration: number;
    gainPeak: number;
    filterFreq?: number;
    filterQ?: number;
  }
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.startFreq, opts.start);
  if (opts.endFreq !== undefined && opts.endFreq !== opts.startFreq) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, opts.endFreq),
      opts.start + opts.duration
    );
  }

  gain.gain.setValueAtTime(0.0001, opts.start);
  gain.gain.exponentialRampToValueAtTime(opts.gainPeak, opts.start + Math.min(0.012, opts.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.duration);

  if (opts.filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(opts.filterFreq, opts.start);
    filter.Q.setValueAtTime(opts.filterQ ?? 2.2, opts.start);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(opts.start);
  osc.stop(opts.start + opts.duration + 0.025);
}

export function playTone(kind: ToneKind, force = false): void {
  if (!force && !isSfxEnabled()) return;

  if (kind === 'hover') {
    const ms = Date.now();
    if (ms - lastHoverTimeMs < 95) return;
    lastHoverTimeMs = ms;
    // Do not try to create/resume an AudioContext before the user has interacted
    if (!sharedAudioCtx || sharedAudioCtx.state !== 'running') return;
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  switch (kind) {
    case 'hover':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 1480,
        endFreq: 1760,
        start: now,
        duration: 0.032,
        gainPeak: 0.012,
        filterFreq: 1800,
        filterQ: 3,
      });
      break;

    case 'click':
      playFilteredTone(ctx, {
        type: 'triangle',
        startFreq: 1240,
        endFreq: 520,
        start: now,
        duration: 0.048,
        gainPeak: 0.038,
        filterFreq: 1600,
        filterQ: 1.8,
      });
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 2180,
        endFreq: 1820,
        start: now + 0.006,
        duration: 0.026,
        gainPeak: 0.018,
      });
      break;

    case 'nav':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 440,
        endFreq: 880,
        start: now,
        duration: 0.085,
        gainPeak: 0.034,
      });
      playFilteredTone(ctx, {
        type: 'triangle',
        startFreq: 660,
        endFreq: 1320,
        start: now + 0.035,
        duration: 0.095,
        gainPeak: 0.022,
        filterFreq: 1500,
        filterQ: 2.5,
      });
      break;

    case 'toggleOn':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 540,
        endFreq: 780,
        start: now,
        duration: 0.065,
        gainPeak: 0.036,
      });
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 1080,
        endFreq: 1340,
        start: now + 0.048,
        duration: 0.08,
        gainPeak: 0.028,
      });
      break;

    case 'toggleOff':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 820,
        endFreq: 480,
        start: now,
        duration: 0.075,
        gainPeak: 0.032,
      });
      playFilteredTone(ctx, {
        type: 'triangle',
        startFreq: 520,
        endFreq: 310,
        start: now + 0.04,
        duration: 0.07,
        gainPeak: 0.018,
        filterFreq: 700,
        filterQ: 1.5,
      });
      break;

    case 'confirm':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 587.33,
        start: now,
        duration: 0.09,
        gainPeak: 0.038,
      });
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 880,
        start: now + 0.055,
        duration: 0.13,
        gainPeak: 0.032,
      });
      playFilteredTone(ctx, {
        type: 'triangle',
        startFreq: 1760,
        endFreq: 1560,
        start: now + 0.065,
        duration: 0.08,
        gainPeak: 0.012,
        filterFreq: 2100,
        filterQ: 3,
      });
      break;

    case 'delete':
      playFilteredTone(ctx, {
        type: 'sawtooth',
        startFreq: 360,
        endFreq: 150,
        start: now,
        duration: 0.11,
        gainPeak: 0.022,
        filterFreq: 620,
        filterQ: 2,
      });
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 260,
        endFreq: 120,
        start: now + 0.035,
        duration: 0.11,
        gainPeak: 0.028,
      });
      break;

    case 'reply':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 784,
        endFreq: 1046.5,
        start: now,
        duration: 0.11,
        gainPeak: 0.028,
      });
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 1568,
        start: now + 0.055,
        duration: 0.14,
        gainPeak: 0.016,
      });
      break;

    case 'listen':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 420,
        endFreq: 760,
        start: now,
        duration: 0.13,
        gainPeak: 0.05,
      });
      playFilteredTone(ctx, {
        type: 'triangle',
        startFreq: 740,
        endFreq: 1180,
        start: now + 0.06,
        duration: 0.15,
        gainPeak: 0.032,
        filterFreq: 1600,
        filterQ: 2.5,
      });
      break;

    case 'stop':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 680,
        endFreq: 390,
        start: now,
        duration: 0.1,
        gainPeak: 0.04,
      });
      playFilteredTone(ctx, {
        type: 'triangle',
        startFreq: 460,
        endFreq: 240,
        start: now + 0.05,
        duration: 0.11,
        gainPeak: 0.022,
        filterFreq: 900,
        filterQ: 2,
      });
      break;

    case 'done':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 587.33,
        start: now,
        duration: 0.095,
        gainPeak: 0.042,
      });
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 880,
        start: now + 0.07,
        duration: 0.14,
        gainPeak: 0.044,
      });
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 1174.66,
        start: now + 0.13,
        duration: 0.2,
        gainPeak: 0.026,
      });
      break;

    case 'reminder':
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 659.25,
        start: now,
        duration: 0.22,
        gainPeak: 0.065,
      });
      playFilteredTone(ctx, {
        type: 'sine',
        startFreq: 880,
        start: now + 0.16,
        duration: 0.22,
        gainPeak: 0.065,
      });
      playFilteredTone(ctx, {
        type: 'triangle',
        startFreq: 1318.5,
        start: now + 0.32,
        duration: 0.34,
        gainPeak: 0.048,
        filterFreq: 1800,
        filterQ: 2,
      });
      break;
  }
}

export function getBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices();
}

export function speakWithBrowser(
  text: string,
  lang: string,
  rate: number,
  voiceName?: string,
  onStart?: () => void,
  onEnd?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();

    if (voiceName) {
      const exact = voices.find((v) => v.name === voiceName);
      if (exact) utterance.voice = exact;
    }

    if (!utterance.voice && voices.length > 0) {
      const preferLang = lang === 'en-US' ? 'en' : 'hi';
      const matched =
        voices.find((v) => v.lang.toLowerCase().startsWith(preferLang)) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (matched) utterance.voice = matched;
    }

    utterance.lang = lang === 'en-US' ? 'en-US' : 'hi-IN';
    utterance.rate = Math.min(1.5, Math.max(0.7, rate || 1));
    utterance.pitch = 1;
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopBrowserSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}
