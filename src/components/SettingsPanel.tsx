import { ShieldCheck, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { playTone } from '../utils/audio';
import { ShareInstallHub, type AppInfo } from './ShareInstallHub';
import {
  ACCENT_THEMES,
  LIMITS,
  PERSONALITY_OPTIONS,
  VOICE_OPTIONS,
  type AccentColor,
  type LanguageCode,
  type PersonalityId,
  type UserSettings,
  type VoiceId,
  type VoiceOption,
} from '../types';

export interface ProviderStatus {
  groqConfigured: boolean;
  groqAuthFailed?: boolean;
  elevenLabsConfigured: boolean;
  elevenLabsAuthFailed?: boolean;
}

interface SettingsPanelProps {
  settings: UserSettings;
  onUpdate: (patch: Partial<UserSettings>) => Promise<void>;
  onPreviewVoice: (voiceId: VoiceId) => void;
  previewingVoice: VoiceId | null;
  providers: ProviderStatus;
  preferGroq: boolean;
  onTogglePreferGroq: (next: boolean) => void;
  preferElevenLabs: boolean;
  onTogglePreferElevenLabs: (next: boolean) => void;
  sfxEnabled: boolean;
  onToggleSfx: (next: boolean) => void;
  appInfo: AppInfo | null;
}

export function SettingsPanel({
  settings,
  onUpdate,
  onPreviewVoice,
  previewingVoice,
  providers,
  preferGroq,
  onTogglePreferGroq,
  preferElevenLabs,
  onTogglePreferElevenLabs,
  sfxEnabled,
  onToggleSfx,
  appInfo,
}: SettingsPanelProps) {
  const theme = ACCENT_THEMES[settings.accentColor];
  const maleVoices = VOICE_OPTIONS.filter((v) => v.gender === 'male');
  const femaleVoices = VOICE_OPTIONS.filter((v) => v.gender === 'female');

  const renderVoiceCard = (voice: VoiceOption) => {
    const active = settings.voiceId === voice.id;
    return (
      <div
        key={voice.id}
        onClick={() => {
          if (preferElevenLabs) onTogglePreferElevenLabs(false);
          void onUpdate({ voiceId: voice.id });
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (preferElevenLabs) onTogglePreferElevenLabs(false);
            void onUpdate({ voiceId: voice.id });
          }
        }}
        style={active ? { borderColor: theme.border, backgroundColor: theme.softBg } : undefined}
        className={`rounded-xl border p-4 transition-colors cursor-pointer space-y-2.5 ${
          active ? '' : 'bg-[#0a101b] border-slate-800/90 hover:border-slate-700'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-slate-100">{voice.label}</div>
            <div className="text-[11px] font-mono text-cyan-300/80">{voice.genderLabel}</div>
            <div className="text-xs text-slate-400 mt-0.5">{voice.tone}</div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPreviewVoice(voice.id);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 text-xs text-slate-200 hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            {previewingVoice === voice.id ? 'Playing' : 'Test'}
          </button>
        </div>
        <p className="text-xs text-slate-400">{voice.description}</p>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-28 lg:pb-12 space-y-10">
      <div className="border-b border-slate-800/80 pb-5 space-y-1">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-100">
          Voice & Personality
        </h2>
        <p className="text-sm text-slate-400">
          Customize male or female AI voice, language, personality, and mobile install settings.
        </p>
      </div>

      {/* AI Voice Selection (Grouped Male & Female) */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-display text-lg font-medium text-slate-100">
            AI Voice (पुरुष / महिला)
          </h3>
          <div className="flex items-center gap-1 p-1 bg-[#0a101b] border border-slate-800 rounded-lg w-fit">
            {[
              { id: 'gemini', label: 'HD AI Voice' },
              { id: 'browser', label: 'Browser Fast' },
            ].map((engine) => (
              <button
                key={engine.id}
                type="button"
                onClick={() => void onUpdate({ voiceEngine: engine.id as 'gemini' | 'browser' })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.voiceEngine === engine.id
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {engine.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-mono tracking-wider text-cyan-300/80 uppercase">
            Male Voices · पुरुष आवाज़
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {maleVoices.map(renderVoiceCard)}
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs font-mono tracking-wider text-cyan-300/80 uppercase">
            Female Voices · महिला आवाज़
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {femaleVoices.map(renderVoiceCard)}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Speech Speed</span>
              <span className="font-mono tabular-nums text-cyan-200">
                {Math.abs(settings.speechRate - 1.25) < 0.01
                  ? '1.25x'
                  : `${settings.speechRate.toFixed(1)}x`}
              </span>
            </div>
            <input
              type="range"
              min="0.7"
              max="1.5"
              step="0.05"
              aria-label="Speech speed slider"
              value={settings.speechRate}
              onChange={(e) => void onUpdate({ speechRate: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
            <div className="flex items-center gap-1.5 pt-0.5" role="group" aria-label="Speech speed presets">
              {[0.8, 1.0, 1.25, 1.5].map((rate) => {
                const active = Math.abs(settings.speechRate - rate) < 0.01;
                const label = rate === 1.25 ? '1.25x' : `${rate.toFixed(1)}x`;
                return (
                  <button
                    key={rate}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void onUpdate({ speechRate: rate })}
                    className={`flex-1 py-1 rounded border text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'border-cyan-400/55 bg-cyan-500/20 text-cyan-50'
                        : 'border-slate-800 bg-[#0a101b] text-slate-400 hover:text-cyan-100 hover:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-slate-300">Language Mode</div>
            <div className="flex items-center gap-1 p-1 bg-[#0a101b] border border-slate-800 rounded-lg">
              {[
                { id: 'hi-IN', label: 'हिन्दी' },
                { id: 'hinglish', label: 'Hinglish' },
                { id: 'en-US', label: 'English' },
              ].map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => void onUpdate({ language: lang.id as LanguageCode })}
                  className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    settings.language === lang.id
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* AI Personality */}
      <section className="space-y-4 border-t border-slate-800/80 pt-8">
        <h3 className="font-display text-lg font-medium text-slate-100">AI Personality</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PERSONALITY_OPTIONS.map((p) => {
            const active = settings.personality === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => void onUpdate({ personality: p.id as PersonalityId })}
                style={active ? { borderColor: theme.border, backgroundColor: theme.softBg } : undefined}
                className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-1.5 ${
                  active ? '' : 'bg-[#0a101b] border-slate-800/90 hover:border-slate-700'
                }`}
              >
                <div className="text-sm font-semibold text-slate-100">{p.label}</div>
                <div className="text-xs text-slate-400">{p.labelHi}</div>
                <p className="text-xs text-slate-400 pt-1">{p.summary}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <label className="space-y-2 block">
            <span className="text-xs text-slate-300">What should JARVIS call you?</span>
            <input
              type="text"
              value={settings.displayName}
              maxLength={LIMITS.DISPLAY_NAME_MAX}
              onChange={(e) => void onUpdate({ displayName: e.target.value })}
              placeholder="e.g. Ashish, Boss, Sir"
              className="w-full bg-[#0a101b] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
          </label>
          <label className="space-y-2 block">
            <span className="text-xs text-slate-300">Custom Behavior Instructions</span>
            <input
              type="text"
              value={settings.customInstruction}
              maxLength={LIMITS.CUSTOM_INSTRUCTION_MAX}
              onChange={(e) => void onUpdate({ customInstruction: e.target.value })}
              placeholder="e.g. Explain concepts with short real-life examples"
              className="w-full bg-[#0a101b] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
          </label>
        </div>
      </section>

      {/* Hands-Free & Glow Accent */}
      <section className="space-y-6 border-t border-slate-800/80 pt-8">
        <h3 className="font-display text-lg font-medium text-slate-100">Interaction & Core Glow</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              key: 'autoSpeak' as const,
              title: 'Speak Replies Aloud',
              desc: 'Automatically play voice audio after each reply.',
              value: settings.autoSpeak,
            },
            {
              key: 'handsFreeMode' as const,
              title: 'Hands-Free Loop',
              desc: 'Re-open microphone automatically after JARVIS finishes speaking.',
              value: settings.handsFreeMode,
            },
            {
              key: 'wakeWordEnabled' as const,
              title: 'Wake Word Filter',
              desc: 'In hands-free mode, only respond when you say “Jarvis” / “जार्विस”.',
              value: settings.wakeWordEnabled,
            },
          ].map((toggle) => (
            <button
              key={toggle.key}
              type="button"
              data-sfx="custom"
              onClick={() => {
                playTone(toggle.value ? 'toggleOff' : 'toggleOn');
                void onUpdate({ [toggle.key]: !toggle.value });
              }}
              style={
                toggle.value
                  ? { borderColor: theme.border, backgroundColor: theme.softBg }
                  : undefined
              }
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer space-y-1.5 ${
                toggle.value ? '' : 'bg-[#0a101b] border-slate-800/90 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-100">{toggle.title}</span>
                <span className="text-xs font-mono text-slate-300">
                  {toggle.value ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{toggle.desc}</p>
            </button>
          ))}

          <div
            style={
              sfxEnabled
                ? { borderColor: theme.border, backgroundColor: theme.softBg }
                : undefined
            }
            className={`rounded-xl border p-4 transition-colors space-y-2.5 ${
              sfxEnabled ? '' : 'bg-[#0a101b] border-slate-800/90'
            }`}
          >
            <button
              type="button"
              data-sfx="custom"
              onClick={() => {
                const next = !sfxEnabled;
                onToggleSfx(next);
                if (next) playTone('toggleOn', true);
              }}
              className="w-full text-left space-y-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-100">
                  {sfxEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                  )}
                  HUD Sound FX
                </span>
                <span className="text-xs font-mono text-slate-300">
                  {sfxEnabled ? 'ON' : 'OFF'}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Sci-fi chimes, panel sweeps, and button click audio.
              </p>
            </button>
            <button
              type="button"
              data-sfx="custom"
              onClick={() => playTone('confirm', true)}
              className="px-2.5 py-1 rounded border border-cyan-500/35 bg-cyan-500/10 text-[11px] font-mono text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
            >
              Test Chime
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs text-slate-300">Core Glow Theme</div>
          <div className="flex flex-wrap items-center gap-3">
            {(Object.keys(ACCENT_THEMES) as AccentColor[]).map((key) => {
              const option = ACCENT_THEMES[key];
              const active = settings.accentColor === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => void onUpdate({ accentColor: key })}
                  className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-slate-300 bg-slate-800/80 text-white'
                      : 'border-slate-800 bg-[#0a101b] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{
                      backgroundColor: option.primary,
                      boxShadow: `0 0 10px ${option.glowRgba}`,
                    }}
                  />
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Share, Download & Install App Hub */}
      <section className="space-y-4 border-t border-slate-800/80 pt-8">
        <div className="flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-cyan-300" />
          <h3 className="font-display text-lg font-medium text-slate-100">
            Share, Download & Install App
          </h3>
        </div>
        <ShareInstallHub mode="embedded" appInfo={appInfo} />
      </section>

      {/* Optional Server Engines (Read-only status — secrets stay strictly server-side) */}
      <section className="space-y-4 border-t border-slate-800/80 pt-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-cyan-300" />
          <h3 className="font-display text-lg font-medium text-slate-100">
            Secure Server Engines
          </h3>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
          All API keys stay protected on the server environment and never reach your browser. Add
          optional <span className="font-mono text-slate-200">GROQ_API_KEY</span>,{' '}
          <span className="font-mono text-slate-200">ELEVENLABS_API_KEY</span>, and{' '}
          <span className="font-mono text-slate-200">ELEVENLABS_VOICE_ID</span> in{' '}
          <strong className="text-slate-200">Settings &gt; Secrets</strong> if you want to enable
          them.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-800 bg-[#0a101b] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-100">Groq AI Brain</span>
              <span
                className={`text-[11px] font-mono ${
                  providers.groqAuthFailed ? 'text-amber-300' : 'text-slate-300'
                }`}
              >
                {providers.groqAuthFailed
                  ? 'Key needs update'
                  : providers.groqConfigured
                    ? 'Configured'
                    : 'Using built-in'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {providers.groqAuthFailed
                ? 'GROQ_API_KEY was rejected (must be a valid key starting with gsk_). Built-in AI brain is handling replies smoothly.'
                : providers.groqConfigured
                  ? 'Optional Llama 3.3 server engine is available with automatic fallback.'
                  : 'Built-in AI brain is active right now with no extra setup needed.'}
            </p>
            {providers.groqConfigured && !providers.groqAuthFailed && (
              <button
                type="button"
                onClick={() => onTogglePreferGroq(!preferGroq)}
                className={`px-3 py-1.5 rounded-md border text-xs font-mono transition-colors cursor-pointer ${
                  preferGroq
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100'
                    : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {preferGroq ? 'Groq Active (tap for built-in)' : 'Use Groq Brain'}
              </button>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0a101b] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-100">ElevenLabs Voice</span>
              <span
                className={`text-[11px] font-mono ${
                  providers.elevenLabsAuthFailed ? 'text-amber-300' : 'text-slate-300'
                }`}
              >
                {providers.elevenLabsAuthFailed
                  ? 'Key needs update'
                  : providers.elevenLabsConfigured
                    ? 'Configured'
                    : 'Using built-in'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {providers.elevenLabsAuthFailed
                ? 'ElevenLabs key or Voice ID was rejected. Built-in Male & Female HD AI voices are active.'
                : providers.elevenLabsConfigured
                  ? 'Optional custom server voice ID is ready with automatic fallback.'
                  : 'Built-in Male & Female HD AI voices are active right now.'}
            </p>
            {providers.elevenLabsConfigured && !providers.elevenLabsAuthFailed && (
              <button
                type="button"
                onClick={() => onTogglePreferElevenLabs(!preferElevenLabs)}
                className={`px-3 py-1.5 rounded-md border text-xs font-mono transition-colors cursor-pointer ${
                  preferElevenLabs
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100'
                    : 'border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {preferElevenLabs ? 'ElevenLabs Active (tap for HD)' : 'Use ElevenLabs Voice'}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
