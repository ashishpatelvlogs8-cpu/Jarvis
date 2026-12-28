import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  Bell,
  BellRing,
  Bluetooth,
  CheckCircle2,
  ExternalLink,
  Flashlight,
  FlashlightOff,
  Headphones,
  Home,
  Layers,
  Lock,
  MessageCircle,
  MessageSquare,
  Mic,
  Pause,
  Phone,
  PhoneCall,
  Play,
  Radio,
  RefreshCw,
  Settings,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Smartphone,
  Square,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import {
  ACCENT_THEMES,
  type AccentColor,
  type DeviceCommandPayload,
  type SettingTargetId,
} from '../types';
import {
  APP_CATALOG,
  OEM_GUIDES,
  READER_APP_OPTIONS,
  getDeviceCapabilities,
  isNativeAndroidApp,
  type DeviceActionResult,
  type DeviceCapabilities,
  type OemBrandKey,
} from '../utils/deviceControl';

interface DeviceControlPanelProps {
  accentColor: AccentColor;
  torchOn: boolean;
  backgroundOn: boolean;
  lastResult: DeviceActionResult | null;
  onRunCommand: (payload: DeviceCommandPayload) => Promise<DeviceActionResult>;
  onSendVoicePrompt: (text: string) => void;
}

const SAMPLE_VOICE_COMMANDS = [
  { label: 'YouTube खोलो', text: 'YouTube खोलो' },
  { label: 'WhatsApp खोलो', text: 'WhatsApp खोलो' },
  { label: 'होम स्क्रीन पर जाओ', text: 'होम स्क्रीन पर जाओ' },
  { label: 'पीछे जाओ (Back)', text: 'बैक बटन दबाओ' },
  { label: 'आवाज़ 70% करो', text: 'वॉल्यूम 70 प्रतिशत कर दो' },
  { label: 'Wi-Fi सेटिंग्स खोलो', text: 'Wi-Fi सेटिंग्स खोलो' },
  { label: 'मैसेज रीडर चालू करो', text: 'आने वाले मैसेज पढ़कर सुनाना चालू करो' },
  { label: 'कॉल अनाउंसर चालू करो', text: 'इनकमिंग कॉल अनाउंसर चालू करो' },
  { label: 'Arijit Singh गाना चलाओ', text: 'Arijit Singh का गाना चलाओ' },
  { label: 'टॉर्च चालू करो', text: 'टॉर्च चालू करो' },
];

const QUICK_SETTINGS: Array<{ target: SettingTargetId; label: string; Icon: typeof Wifi }> = [
  { target: 'wifi', label: 'Wi-Fi', Icon: Wifi },
  { target: 'bluetooth', label: 'Bluetooth', Icon: Bluetooth },
  { target: 'sound', label: 'Sound', Icon: Volume2 },
  { target: 'display', label: 'Display', Icon: Sun },
  { target: 'battery', label: 'Battery Opt', Icon: BatteryCharging },
  { target: 'apps', label: 'App Info', Icon: Smartphone },
  { target: 'main', label: 'All Settings', Icon: Settings },
];

export function DeviceControlPanel({
  accentColor,
  torchOn,
  backgroundOn,
  lastResult,
  onRunCommand,
  onSendVoicePrompt,
}: DeviceControlPanelProps) {
  const theme = ACCENT_THEMES[accentColor];
  const isNative = isNativeAndroidApp();

  const [caps, setCaps] = useState<DeviceCapabilities>(() => getDeviceCapabilities());
  const [selectedOem, setSelectedOem] = useState<OemBrandKey>(() => getDeviceCapabilities().oemKey);
  const [customAppName, setCustomAppName] = useState('');
  const [musicQuery, setMusicQuery] = useState('');
  const [callNumber, setCallNumber] = useState('');
  const [msgPhone, setMsgPhone] = useState('');
  const [msgText, setMsgText] = useState('');

  const refreshCaps = useCallback(() => {
    const next = getDeviceCapabilities();
    setCaps(next);
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshCaps();
      }
    };
    window.addEventListener('focus', refreshCaps);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', refreshCaps);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshCaps]);

  const handleToggleReader = async () => {
    const next = !caps.notifReaderEnabled;
    await onRunCommand({ action: 'toggle_notification_reader', enabled: next });
    refreshCaps();
  };

  const handleToggleHideOtp = () => {
    if (!isNative || !window.JarvisAndroid?.setHideOtpEnabled) return;
    window.JarvisAndroid.setHideOtpEnabled(!caps.hideOtp);
    refreshCaps();
  };

  const handleToggleReaderApp = (packageName: string) => {
    if (!isNative || !window.JarvisAndroid?.setReaderAppAllowed) return;
    const currentlyAllowed = caps.allowedReaderApps.includes(packageName);
    window.JarvisAndroid.setReaderAppAllowed(packageName, !currentlyAllowed);
    refreshCaps();
  };

  const handleToggleCallAnnouncer = async () => {
    const next = !caps.callAnnouncerEnabled;
    await onRunCommand({ action: 'toggle_call_announcer', enabled: next });
    refreshCaps();
  };

  const handleVolumeAction = async (
    direction: 'up' | 'down' | 'mute' | 'max' | 'set',
    percent?: number
  ) => {
    const res = await onRunCommand({
      action: 'set_volume',
      volumeDirection: direction,
      volumePercent: percent,
    });
    if (typeof res.volumePercent === 'number') {
      setCaps((prev) => ({ ...prev, volumePercent: res.volumePercent ?? prev.volumePercent }));
    }
  };

  const handleRequestPermission = (key: 'mic' | 'notifications' | 'contacts' | 'phone') => {
    if (!isNative || !window.JarvisAndroid?.requestSinglePermission) return;
    window.JarvisAndroid.requestSinglePermission(key);
    window.setTimeout(refreshCaps, 800);
  };

  const activeOemGuide = OEM_GUIDES.find((g) => g.key === selectedOem) ?? OEM_GUIDES[0];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 pb-28 lg:pb-12 space-y-8">
      {/* Header */}
      <div className="border-b border-slate-800/80 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-100">
            Mobile &amp; Device Controls
          </h2>
          <p className="text-sm text-slate-400">
            पूरे एंड्रॉयड फोन का वॉइस कंट्रोल — ऐप, नेविगेशन, वॉल्यूम, सेटिंग्स, मैसेज रीडर, कॉल अनाउंसर और ब्रांड गाइड।
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={refreshCaps}
            title="Refresh device status"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-700 bg-[#0a101b] text-[11px] font-mono text-slate-300 hover:border-cyan-500/45 hover:text-cyan-100 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            SYNC
          </button>
          <span
            className="font-mono text-[11px] px-3 py-1.5 rounded border whitespace-nowrap shrink-0"
            style={{
              borderColor: theme.border,
              backgroundColor: theme.softBg,
              color: theme.text,
            }}
          >
            {isNative ? `ANDROID ${caps.sdkInt || 'APK'} · ${caps.manufacturer.toUpperCase()}` : 'WEB / PWA MODE'}
          </span>
        </div>
      </div>

      {/* Live Action Status Feedback */}
      {lastResult && (
        <div
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            lastResult.ok
              ? 'border-cyan-500/35 bg-cyan-500/10 text-cyan-50'
              : 'border-amber-500/35 bg-amber-500/10 text-amber-100'
          }`}
        >
          <div className="space-y-0.5">
            <div className="font-mono uppercase tracking-wider text-[11px] opacity-80">
              {lastResult.summary}
            </div>
            <p className="text-sm">{lastResult.message}</p>
          </div>
          {lastResult.actionUrl && (
            <a
              href={lastResult.actionUrl}
              target={lastResult.actionUrl.startsWith('https://') ? '_blank' : undefined}
              rel={lastResult.actionUrl.startsWith('https://') ? 'noopener noreferrer' : undefined}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-400/45 bg-cyan-500/15 font-mono text-xs text-cyan-100 hover:bg-cyan-500/25 shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              OPEN LINK
            </a>
          )}
        </div>
      )}

      {/* Torch & Background Voice Service */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => void onRunCommand({ action: 'torch', enabled: !torchOn })}
          style={torchOn ? { borderColor: theme.border, backgroundColor: theme.softBg } : undefined}
          className={`text-left rounded-xl border p-5 transition-colors cursor-pointer space-y-2 ${
            torchOn ? '' : 'bg-[#0a101b] border-slate-800/90 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-base font-semibold text-slate-100">
              {torchOn ? (
                <Flashlight className="w-5 h-5 text-amber-300" />
              ) : (
                <FlashlightOff className="w-5 h-5 text-slate-400" />
              )}
              Torch Control · टॉर्च
            </span>
            <span className={`font-mono text-xs ${torchOn ? 'text-amber-300' : 'text-slate-400'}`}>
              {torchOn ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {isNative
              ? 'Uses native Android Camera2 flashlight hardware directly.'
              : 'Uses browser flashlight API on supported Android Chrome phones (or native torch inside APK).'}
          </p>
        </button>

        <button
          type="button"
          onClick={() =>
            void onRunCommand({ action: 'background_service', enabled: !backgroundOn })
          }
          style={
            backgroundOn ? { borderColor: theme.border, backgroundColor: theme.softBg } : undefined
          }
          className={`text-left rounded-xl border p-5 transition-colors cursor-pointer space-y-2 ${
            backgroundOn ? '' : 'bg-[#0a101b] border-slate-800/90 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-base font-semibold text-slate-100">
              <Radio className={`w-5 h-5 ${backgroundOn ? 'text-cyan-300' : 'text-slate-400'}`} />
              Background Service · बैकग्राउंड
            </span>
            <span className={`font-mono text-xs ${backgroundOn ? 'text-cyan-300' : 'text-slate-400'}`}>
              {backgroundOn ? 'ACTIVE' : 'OFF'}
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {isNative
              ? 'Persistent notification with Stop button. Auto-restarts on boot only when allowed by Android.'
              : 'Keeps screen awake for hands-free voice chat while open. Full background service runs inside Android APK.'}
          </p>
        </button>
      </section>

      {/* Incoming Message Reader & Call Announcer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border border-slate-800/90 bg-[#0a101b] p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-medium text-slate-100 flex items-center gap-2">
                <BellRing className="w-5 h-5 text-cyan-300" />
                Incoming Message Reader
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                WhatsApp, SMS, Instagram, Facebook, Telegram और Gmail के नए संदेश ऑन-डिवाइस आवाज में पढ़ता है (क्लाउड अपलोड नहीं)।
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleToggleReader()}
              style={
                caps.notifReaderEnabled
                  ? { borderColor: theme.border, backgroundColor: theme.softBg, color: theme.text }
                  : undefined
              }
              className={`px-3 py-1.5 rounded-lg border font-mono text-xs shrink-0 cursor-pointer ${
                caps.notifReaderEnabled
                  ? ''
                  : 'border-slate-700 bg-[#040c15] text-slate-300 hover:border-cyan-400/45'
              }`}
            >
              {caps.notifReaderEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleHideOtp}
              disabled={!isNative}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer disabled:opacity-50 ${
                caps.hideOtp
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              OTP / Sensitive Mask: {caps.hideOtp ? 'ON' : 'OFF'}
            </button>

            <button
              type="button"
              onClick={() =>
                void onRunCommand({ action: 'open_settings', settingTarget: 'notification_access' })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-xs font-mono text-cyan-100 hover:bg-cyan-500/20 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              {caps.notificationAccess ? 'ACCESS GRANTED' : 'GRANT NOTIFICATION ACCESS'}
            </button>
          </div>

          <div className="space-y-2 pt-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Allowed Apps (per-app filter)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {READER_APP_OPTIONS.map((app) => {
                const enabled = caps.allowedReaderApps.includes(app.packageName);
                return (
                  <button
                    key={app.packageName}
                    type="button"
                    onClick={() => handleToggleReaderApp(app.packageName)}
                    disabled={!isNative}
                    className={`px-2.5 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer disabled:opacity-60 ${
                      enabled
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-100'
                        : 'border-slate-800 bg-[#040c15] text-slate-500'
                    }`}
                  >
                    <div className="font-medium truncate">{app.label}</div>
                    <div className="text-[10px] font-mono opacity-75">
                      {enabled ? 'READ' : 'MUTED'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800/90 bg-[#0a101b] p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-display text-lg font-medium text-slate-100 flex items-center gap-2">
                  <PhoneCall className="w-5 h-5 text-cyan-300" />
                  Incoming Call Announcer
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  कॉल आने पर कॉलर का नाम (Contacts अनुमति मिलने पर) या अज्ञात नंबर बोलकर बताता है और कॉल समाप्त होने की सूचना देता है।
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleToggleCallAnnouncer()}
                style={
                  caps.callAnnouncerEnabled
                    ? { borderColor: theme.border, backgroundColor: theme.softBg, color: theme.text }
                    : undefined
                }
                className={`px-3 py-1.5 rounded-lg border font-mono text-xs shrink-0 cursor-pointer ${
                  caps.callAnnouncerEnabled
                    ? ''
                    : 'border-slate-700 bg-[#040c15] text-slate-300 hover:border-cyan-400/45'
                }`}
              >
                {caps.callAnnouncerEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleRequestPermission('phone')}
                disabled={!isNative}
                className="px-3 py-2 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-xs font-mono text-cyan-100 hover:bg-cyan-500/20 cursor-pointer disabled:opacity-50"
              >
                {caps.phoneState ? 'PHONE STATE: OK' : 'ALLOW PHONE STATE'}
              </button>
              <button
                type="button"
                onClick={() => handleRequestPermission('contacts')}
                disabled={!isNative}
                className="px-3 py-2 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-xs font-mono text-cyan-100 hover:bg-cyan-500/20 cursor-pointer disabled:opacity-50"
              >
                {caps.contacts ? 'CONTACTS: OK' : 'ALLOW CONTACTS'}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3.5 text-xs text-emerald-100/90 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <span>
              गोपनीयता सुरक्षा: आने वाले संदेशों का टेक्स्ट और कॉलर का नाम केवल आपके फोन पर Android TTS से बोला जाता है — यह किसी सर्वर पर नहीं भेजा जाता।
            </span>
          </div>
        </section>
      </div>

      {/* System Navigation, Volume & Settings */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0a101b] p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-display text-lg font-medium text-slate-100 flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-cyan-300" />
            Navigation, Volume &amp; Settings
          </h3>
          <button
            type="button"
            onClick={() =>
              void onRunCommand({ action: 'open_settings', settingTarget: 'accessibility' })
            }
            className="text-[11px] font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-4 cursor-pointer self-start sm:self-auto"
          >
            {caps.accessibility ? 'Accessibility: Active' : 'Enable Accessibility for Home / Back / Recents'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { action: 'go_home' as const, label: 'Home', Icon: Home },
            { action: 'go_back' as const, label: 'Back', Icon: ArrowLeft },
            { action: 'open_recents' as const, label: 'Recents', Icon: Layers },
            { action: 'open_notifications' as const, label: 'Notifications', Icon: Bell },
          ].map(({ action, label, Icon }) => (
            <button
              key={action}
              type="button"
              onClick={() => void onRunCommand({ action })}
              className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-slate-700 bg-[#040c15] hover:border-cyan-400/45 hover:text-cyan-100 text-xs font-mono text-slate-200 cursor-pointer"
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Media Volume */}
        <div className="space-y-2.5 border-t border-slate-800/80 pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-slate-300 flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-cyan-300" />
              MEDIA VOLUME
            </span>
            <span className="font-mono text-cyan-300">{caps.volumePercent}%</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleVolumeAction('mute')}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#040c15] text-xs font-mono text-slate-200 hover:border-cyan-400/45 inline-flex items-center gap-1 cursor-pointer"
            >
              <VolumeX className="w-3.5 h-3.5" /> Mute
            </button>
            <button
              type="button"
              onClick={() => void handleVolumeAction('down')}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#040c15] text-xs font-mono text-slate-200 hover:border-cyan-400/45 cursor-pointer"
            >
              -
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={caps.volumePercent}
              onChange={(e) => {
                const next = Number(e.target.value);
                setCaps((prev) => ({ ...prev, volumePercent: next }));
              }}
              onMouseUp={(e) =>
                void handleVolumeAction('set', Number((e.target as HTMLInputElement).value))
              }
              onTouchEnd={(e) =>
                void handleVolumeAction('set', Number((e.target as HTMLInputElement).value))
              }
              className="flex-1 min-w-[140px] accent-cyan-400"
            />
            <button
              type="button"
              onClick={() => void handleVolumeAction('up')}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-[#040c15] text-xs font-mono text-slate-200 hover:border-cyan-400/45 cursor-pointer"
            >
              +
            </button>
          </div>
        </div>

        {/* Settings Shortcuts */}
        <div className="flex flex-wrap gap-2 border-t border-slate-800/80 pt-4">
          {QUICK_SETTINGS.map(({ target, label, Icon }) => (
            <button
              key={target}
              type="button"
              onClick={() => void onRunCommand({ action: 'open_settings', settingTarget: target })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-[#040c15] hover:border-cyan-400/45 hover:text-cyan-100 text-xs font-mono text-slate-200 cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Application Control */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-display text-lg font-medium text-slate-100">
            Application Control · कोई भी ऐप खोलें
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={customAppName}
              onChange={(e) => setCustomAppName(e.target.value)}
              maxLength={80}
              placeholder="Any installed app name..."
              className="bg-[#040c15] border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
            <button
              type="button"
              onClick={() => {
                if (customAppName.trim()) {
                  void onRunCommand({ action: 'open_app', query: customAppName.trim() });
                }
              }}
              className="px-3 py-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 text-xs font-mono text-cyan-100 hover:bg-cyan-500/25 cursor-pointer"
            >
              OPEN
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {APP_CATALOG.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => void onRunCommand({ action: 'open_app', app: app.id })}
              className="rounded-xl border border-slate-800/90 bg-[#0a101b] hover:border-cyan-500/45 hover:bg-cyan-500/10 p-3.5 text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="text-sm font-medium text-slate-100">{app.label}</div>
              <div className="text-[11px] font-mono text-cyan-300/75">{app.labelHi}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Music Control */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0a101b] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Headphones className="w-5 h-5 text-cyan-300" />
          <h3 className="font-display text-lg font-medium text-slate-100">
            Music Control · म्यूज़िक कंट्रोल
          </h3>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={musicQuery}
            onChange={(e) => setMusicQuery(e.target.value)}
            maxLength={160}
            placeholder="गाने या गायक का नाम लिखें (e.g. Kesariya, Arijit Singh)"
            className="flex-1 bg-[#040c15] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
          />
          <button
            type="button"
            onClick={() =>
              void onRunCommand({
                action: 'play_music',
                query: musicQuery.trim() || 'hindi songs',
                app: 'youtube_music',
              })
            }
            className="px-4 py-2.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 text-xs font-mono text-cyan-100 hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
          >
            YT MUSIC
          </button>
          <button
            type="button"
            onClick={() =>
              void onRunCommand({
                action: 'play_music',
                query: musicQuery.trim() || 'hindi hits',
                app: 'spotify',
              })
            }
            className="px-4 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-xs font-mono text-emerald-100 hover:bg-emerald-500/25 cursor-pointer whitespace-nowrap"
          >
            SPOTIFY
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { action: 'previous' as const, label: 'Prev', Icon: SkipBack },
            { action: 'pause' as const, label: 'Pause', Icon: Pause },
            { action: 'play' as const, label: 'Play', Icon: Play },
            { action: 'next' as const, label: 'Next', Icon: SkipForward },
            { action: 'stop' as const, label: 'Stop', Icon: Square },
          ].map(({ action, label, Icon }) => (
            <button
              key={action}
              type="button"
              onClick={() => void onRunCommand({ action: 'control_media', mediaAction: action })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#040c15] text-xs font-mono text-slate-200 hover:border-cyan-400/45 hover:text-cyan-100 cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Call, SMS & WhatsApp */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-xl border border-slate-800/90 bg-[#0a101b] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Phone className="w-5 h-5 text-cyan-300" />
            <h3 className="font-display text-lg font-medium text-slate-100">
              Call Control · फोन कॉल
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            सुरक्षा के लिए कॉल हमेशा डायलर खोलकर कन्फ़र्म होती है।
          </p>
          <div className="flex gap-2">
            <input
              type="tel"
              value={callNumber}
              onChange={(e) => setCallNumber(e.target.value)}
              maxLength={20}
              placeholder="+91 98765 43210"
              className="flex-1 bg-[#040c15] border border-slate-800 rounded-lg px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
            <button
              type="button"
              onClick={() =>
                void onRunCommand({ action: 'make_call', phone: callNumber.trim() })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 text-xs font-mono text-cyan-100 hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5" />
              DIAL
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800/90 bg-[#0a101b] p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-cyan-300" />
            <h3 className="font-display text-lg font-medium text-slate-100">
              SMS &amp; WhatsApp · मैसेज सेवा
            </h3>
          </div>
          <input
            type="tel"
            value={msgPhone}
            onChange={(e) => setMsgPhone(e.target.value)}
            maxLength={20}
            placeholder="मोबाइल नंबर (optional, e.g. 919876543210)"
            className="w-full bg-[#040c15] border border-slate-800 rounded-lg px-3.5 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
          />
          <textarea
            rows={2}
            value={msgText}
            onChange={(e) => setMsgText(e.target.value)}
            maxLength={500}
            placeholder="अपना मैसेज लिखें..."
            className="w-full bg-[#040c15] border border-slate-800 rounded-lg px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60 resize-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                void onRunCommand({
                  action: 'send_sms',
                  phone: msgPhone.trim(),
                  message: msgText.trim(),
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-cyan-400/45 bg-cyan-500/15 text-xs font-mono text-cyan-100 hover:bg-cyan-500/25 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              SEND SMS
            </button>
            <button
              type="button"
              onClick={() =>
                void onRunCommand({
                  action: 'whatsapp_message',
                  phone: msgPhone.trim(),
                  message: msgText.trim(),
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-xs font-mono text-emerald-100 hover:bg-emerald-500/25 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WHATSAPP
            </button>
          </div>
        </section>
      </div>

      {/* Permissions & Services Center */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0a101b] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-medium text-slate-100 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-300" />
            Permissions Center · अलग-अलग अनुमतियाँ
          </h3>
          <span className="text-[11px] font-mono text-slate-400">Opt-in only</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              label: 'Microphone',
              granted: caps.mic,
              onClick: () => handleRequestPermission('mic'),
            },
            {
              label: 'Notifications',
              granted: caps.notifications,
              onClick: () => handleRequestPermission('notifications'),
            },
            {
              label: 'Notification Access',
              granted: caps.notificationAccess,
              onClick: () =>
                void onRunCommand({ action: 'open_settings', settingTarget: 'notification_access' }),
            },
            {
              label: 'Accessibility',
              granted: caps.accessibility,
              onClick: () =>
                void onRunCommand({ action: 'open_settings', settingTarget: 'accessibility' }),
            },
            {
              label: 'Contacts (Caller ID)',
              granted: caps.contacts,
              onClick: () => handleRequestPermission('contacts'),
            },
            {
              label: 'Phone State',
              granted: caps.phoneState,
              onClick: () => handleRequestPermission('phone'),
            },
            {
              label: 'Battery Unrestricted',
              granted: caps.batteryUnrestricted,
              onClick: () =>
                void onRunCommand({ action: 'open_settings', settingTarget: 'battery' }),
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              disabled={!isNative && !item.label.includes('Access') && item.label !== 'Accessibility' && !item.label.includes('Battery')}
              className={`rounded-lg border p-3 text-left transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-between gap-2 ${
                item.granted
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
                  : 'border-slate-800 bg-[#040c15] text-slate-200 hover:border-cyan-500/45'
              }`}
            >
              <span className="text-xs font-medium">{item.label}</span>
              {item.granted ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              ) : (
                <span className="text-[10px] font-mono text-amber-300 shrink-0">SETUP</span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Multi-Brand OEM Compatibility Guide */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0a101b] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-display text-lg font-medium text-slate-100">
            Phone Brand Compatibility · Vivo, Samsung, Redmi, Realme, Oppo, Moto, OnePlus
          </h3>
          {isNative && (
            <span className="text-[11px] font-mono text-cyan-300">
              Detected: {caps.manufacturer} {caps.model}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {OEM_GUIDES.map((guide) => {
            const active = guide.key === selectedOem;
            return (
              <button
                key={guide.key}
                type="button"
                onClick={() => setSelectedOem(guide.key)}
                style={
                  active
                    ? { borderColor: theme.border, backgroundColor: theme.softBg, color: theme.text }
                    : undefined
                }
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer ${
                  active
                    ? ''
                    : 'border-slate-800 bg-[#040c15] text-slate-300 hover:border-slate-600'
                }`}
              >
                {guide.brand}
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#040c15] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-100">{activeOemGuide.brand}</span>
            <span className="text-[11px] font-mono text-cyan-300/80">{activeOemGuide.skin}</span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside leading-relaxed">
            {activeOemGuide.stepsHi.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Try with Voice */}
      <section className="space-y-3 border-t border-slate-800/80 pt-6">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
          <Mic className="w-4 h-4 text-cyan-300" />
          Try These Voice Commands · बोलकर आज़माएँ
        </div>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_VOICE_COMMANDS.map((cmd) => (
            <button
              key={cmd.label}
              type="button"
              onClick={() => onSendVoicePrompt(cmd.text)}
              className="px-3 py-1.5 rounded-lg border border-cyan-500/25 bg-cyan-500/5 hover:bg-cyan-500/15 text-xs font-mono text-cyan-100 transition-colors cursor-pointer"
            >
              “{cmd.label}”
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
