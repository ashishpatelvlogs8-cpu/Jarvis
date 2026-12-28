import type { DeviceCommandPayload, SettingTargetId, SupportedAppId } from '../types';

export interface JarvisNativeBridge {
  isNativeApp?: () => boolean;
  openApp?: (appId: string) => boolean;
  openAppByQuery?: (query: string) => boolean;
  playMusic?: (query: string, preferredApp: string) => boolean;
  controlMedia?: (mediaAction: string) => boolean;
  adjustVolume?: (direction: string, levelPercent: number) => boolean;
  getVolumePercent?: () => number;
  performNavigation?: (action: string) => boolean;
  clickScreenText?: (label: string) => boolean;
  openSystemSetting?: (target: string) => boolean;
  dialPhone?: (phoneNumber: string) => boolean;
  sendSms?: (phoneNumber: string, message: string) => boolean;
  openWhatsApp?: (phoneNumber: string, message: string) => boolean;
  setTorch?: (enabled: boolean) => boolean;
  isTorchOn?: () => boolean;
  setBackgroundService?: (enabled: boolean) => boolean;
  isBackgroundServiceRunning?: () => boolean;
  isNotificationAccessGranted?: () => boolean;
  setNotificationReaderEnabled?: (enabled: boolean) => boolean;
  isNotificationReaderEnabled?: () => boolean;
  setHideOtpEnabled?: (enabled: boolean) => boolean;
  isHideOtpEnabled?: () => boolean;
  setReaderAppAllowed?: (packageName: string, allowed: boolean) => boolean;
  getAllowedReaderAppsJson?: () => string;
  setCallAnnouncerEnabled?: (enabled: boolean) => boolean;
  isCallAnnouncerEnabled?: () => boolean;
  requestSinglePermission?: (key: string) => boolean;
  openBatteryOptimizationSettings?: () => boolean;
  setTtsLanguage?: (lang: string) => void;
  speakLocalAnnouncement?: (text: string) => void;
  getPermissionStatusJson?: () => string;
}

declare global {
  interface Window {
    JarvisAndroid?: JarvisNativeBridge;
  }
}

export interface AppCatalogEntry {
  id: SupportedAppId;
  label: string;
  labelHi: string;
  url: string;
  androidPackage: string;
}

export const APP_CATALOG: AppCatalogEntry[] = [
  {
    id: 'youtube',
    label: 'YouTube',
    labelHi: 'यूट्यूब',
    url: 'https://www.youtube.com',
    androidPackage: 'com.google.android.youtube',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    labelHi: 'इंस्टाग्राम',
    url: 'https://www.instagram.com',
    androidPackage: 'com.instagram.android',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    labelHi: 'फेसबुक',
    url: 'https://www.facebook.com',
    androidPackage: 'com.facebook.katana',
  },
  {
    id: 'messenger',
    label: 'Messenger',
    labelHi: 'मैसेंजर',
    url: 'https://www.messenger.com',
    androidPackage: 'com.facebook.orca',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    labelHi: 'व्हाट्सऐप',
    url: 'https://wa.me/',
    androidPackage: 'com.whatsapp',
  },
  {
    id: 'spotify',
    label: 'Spotify',
    labelHi: 'स्पॉटिफ़ाई',
    url: 'https://open.spotify.com',
    androidPackage: 'com.spotify.music',
  },
  {
    id: 'youtube_music',
    label: 'YT Music',
    labelHi: 'म्यूज़िक',
    url: 'https://music.youtube.com',
    androidPackage: 'com.google.android.apps.youtube.music',
  },
  {
    id: 'telegram',
    label: 'Telegram',
    labelHi: 'टेलीग्राम',
    url: 'https://web.telegram.org',
    androidPackage: 'org.telegram.messenger',
  },
  {
    id: 'maps',
    label: 'Maps',
    labelHi: 'मैप्स',
    url: 'https://maps.google.com',
    androidPackage: 'com.google.android.apps.maps',
  },
  {
    id: 'gmail',
    label: 'Gmail',
    labelHi: 'जीमेल',
    url: 'https://mail.google.com',
    androidPackage: 'com.google.android.gm',
  },
  {
    id: 'chrome',
    label: 'Chrome',
    labelHi: 'क्रोम',
    url: 'https://www.google.com',
    androidPackage: 'com.android.chrome',
  },
];

const APP_MAP = new Map<SupportedAppId, AppCatalogEntry>(APP_CATALOG.map((a) => [a.id, a]));

export interface ReaderAppOption {
  packageName: string;
  label: string;
  labelHi: string;
}

export const READER_APP_OPTIONS: ReaderAppOption[] = [
  { packageName: 'com.whatsapp', label: 'WhatsApp', labelHi: 'व्हाट्सऐप' },
  { packageName: 'com.google.android.apps.messaging', label: 'Messages (SMS)', labelHi: 'गूगल SMS' },
  { packageName: 'com.samsung.android.messaging', label: 'Samsung SMS', labelHi: 'सैमसंग SMS' },
  { packageName: 'com.android.mms', label: 'System SMS', labelHi: 'डिफ़ॉल्ट SMS' },
  { packageName: 'com.instagram.android', label: 'Instagram', labelHi: 'इंस्टाग्राम' },
  { packageName: 'com.facebook.katana', label: 'Facebook', labelHi: 'फेसबुक' },
  { packageName: 'com.facebook.orca', label: 'Messenger', labelHi: 'मैसेंजर' },
  { packageName: 'org.telegram.messenger', label: 'Telegram', labelHi: 'टेलीग्राम' },
  { packageName: 'com.google.android.gm', label: 'Gmail', labelHi: 'जीमेल' },
];

export type OemBrandKey =
  | 'vivo'
  | 'samsung'
  | 'redmi'
  | 'realme'
  | 'oppo'
  | 'motorola'
  | 'oneplus'
  | 'other';

export interface OemGuide {
  key: OemBrandKey;
  brand: string;
  skin: string;
  stepsHi: string[];
  stepsEn: string[];
}

export const OEM_GUIDES: OemGuide[] = [
  {
    key: 'vivo',
    brand: 'Vivo / iQOO',
    skin: 'Funtouch OS / OriginOS',
    stepsHi: [
      'Settings > Apps > JARVIS > Battery > Background power consumption में "High background power usage" चालू करें।',
      'iManager > App Manager > Autostart manager में JARVIS को ON करें।',
      'Recent apps में JARVIS कार्ड को नीचे खींचकर Lock करें ताकि सिस्टम ऐप बंद न करे।',
    ],
    stepsEn: [
      'Settings > Apps > JARVIS > Battery > enable High background power usage.',
      'iManager > App Manager > Autostart manager > allow JARVIS.',
      'Lock JARVIS inside the Recent Apps screen so it stays alive.',
    ],
  },
  {
    key: 'samsung',
    brand: 'Samsung',
    skin: 'One UI',
    stepsHi: [
      'Settings > Apps > JARVIS > Battery > "Unrestricted" चुनें।',
      'Settings > Device care > Battery > Background usage limits > "Never sleeping apps" में JARVIS जोड़ें।',
      'Notification Access और Accessibility में JARVIS को अलग से ON करें।',
    ],
    stepsEn: [
      'Settings > Apps > JARVIS > Battery > select Unrestricted.',
      'Device care > Battery > Background usage limits > add JARVIS to Never sleeping apps.',
      'Enable JARVIS separately under Notification Access and Accessibility.',
    ],
  },
  {
    key: 'redmi',
    brand: 'Redmi / Xiaomi / POCO',
    skin: 'HyperOS / MIUI',
    stepsHi: [
      'Settings > Apps > Manage apps > JARVIS > Autostart ON करें।',
      'Battery saver में "No restrictions" चुनें।',
      'Android 13/14+ में Restricted settings दिखे तो App Info > ऊपर 3-dot/menu > "Allow restricted settings" दबाएँ।',
    ],
    stepsEn: [
      'Settings > Apps > Manage apps > JARVIS > enable Autostart.',
      'Set Battery saver to No restrictions.',
      'If Notification/Accessibility is greyed out, tap App Info > menu > Allow restricted settings.',
    ],
  },
  {
    key: 'realme',
    brand: 'Realme',
    skin: 'Realme UI',
    stepsHi: [
      'Settings > Apps > App management > JARVIS > Battery usage > "Allow foreground & background activity" चालू करें।',
      '"Allow auto launch" ON करें।',
      'Recent apps में JARVIS पर 3-dot दबाकर Lock करें।',
    ],
    stepsEn: [
      'Settings > Apps > JARVIS > Battery usage > Allow background activity.',
      'Enable Allow auto launch.',
      'Lock JARVIS from Recent Apps menu.',
    ],
  },
  {
    key: 'oppo',
    brand: 'Oppo',
    skin: 'ColorOS',
    stepsHi: [
      'Settings > Battery > App battery management > JARVIS > Allow background activity ON करें।',
      'Auto-launch अनुमति चालू करें।',
      'Android 13+ पर Notification Access से पहले App Info में "Allow restricted settings" इनेबल करें।',
    ],
    stepsEn: [
      'Settings > Battery > App battery management > JARVIS > Allow background activity.',
      'Enable Auto-launch for JARVIS.',
      'Allow restricted settings in App Info if Accessibility/Notifications are blocked.',
    ],
  },
  {
    key: 'motorola',
    brand: 'Motorola',
    skin: 'Hello UI / My UX',
    stepsHi: [
      'Settings > Apps > JARVIS > App battery usage > "Unrestricted" चुनें।',
      'Adaptive Battery के कारण सेवा रुके तो Battery optimization बंद करें।',
      'Accessibility और Notification Access को अलग-अलग स्क्रीन से ON करें।',
    ],
    stepsEn: [
      'Settings > Apps > JARVIS > App battery usage > select Unrestricted.',
      'Disable battery optimization if background voice stops.',
      'Grant Accessibility and Notification Access from their system screens.',
    ],
  },
  {
    key: 'oneplus',
    brand: 'OnePlus',
    skin: 'OxygenOS',
    stepsHi: [
      'Settings > Apps > App management > JARVIS > Battery usage > "Allow background activity" व "Allow auto launch" ON करें।',
      'Battery > Advanced settings > Sleep standby optimization बंद रख सकते हैं।',
      'Recent Apps में JARVIS कार्ड को Lock करें।',
    ],
    stepsEn: [
      'Settings > Apps > JARVIS > Battery usage > enable background activity and auto launch.',
      'Consider disabling Sleep standby optimization if calls/messages delay.',
      'Lock JARVIS in Recent Apps.',
    ],
  },
  {
    key: 'other',
    brand: 'Other Android',
    skin: 'Stock / Android 10–15',
    stepsHi: [
      'Settings > Apps > JARVIS > Battery > Unrestricted चुनें।',
      'Settings > Special app access > Notification access में JARVIS चालू करें।',
      'Settings > Accessibility में JARVIS को तभी चालू करें जब आपको Home/Back/Recents बोलकर चलाना हो।',
    ],
    stepsEn: [
      'Settings > Apps > JARVIS > Battery > select Unrestricted.',
      'Enable JARVIS inside Special app access > Notification access.',
      'Enable Accessibility only if you want voice Home/Back/Recents control.',
    ],
  },
];

export interface DeviceCapabilities {
  isNative: boolean;
  mic: boolean;
  notifications: boolean;
  notificationAccess: boolean;
  accessibility: boolean;
  contacts: boolean;
  phoneState: boolean;
  batteryUnrestricted: boolean;
  manufacturer: string;
  brand: string;
  model: string;
  sdkInt: number;
  oemKey: OemBrandKey;
  notifReaderEnabled: boolean;
  hideOtp: boolean;
  callAnnouncerEnabled: boolean;
  backgroundEnabled: boolean;
  backgroundRunning: boolean;
  torchOn: boolean;
  volumePercent: number;
  allowedReaderApps: string[];
}

export function getDefaultCapabilities(): DeviceCapabilities {
  return {
    isNative: false,
    mic: false,
    notifications: false,
    notificationAccess: false,
    accessibility: false,
    contacts: false,
    phoneState: false,
    batteryUnrestricted: false,
    manufacturer: 'Browser / PWA',
    brand: 'Web',
    model: 'Standard Device',
    sdkInt: 0,
    oemKey: 'other',
    notifReaderEnabled: false,
    hideOtp: true,
    callAnnouncerEnabled: false,
    backgroundEnabled: false,
    backgroundRunning: false,
    torchOn: false,
    volumePercent: 60,
    allowedReaderApps: READER_APP_OPTIONS.map((a) => a.packageName),
  };
}

export function getDeviceCapabilities(): DeviceCapabilities {
  const fallback = getDefaultCapabilities();
  if (!isNativeAndroidApp() || typeof window.JarvisAndroid?.getPermissionStatusJson !== 'function') {
    return {
      ...fallback,
      torchOn: getNativeTorchState(),
      backgroundRunning: getNativeBackgroundState(),
    };
  }
  try {
    const raw = window.JarvisAndroid.getPermissionStatusJson();
    const parsed = JSON.parse(raw) as Partial<DeviceCapabilities>;
    const validOem = OEM_GUIDES.some((g) => g.key === parsed.oemKey)
      ? (parsed.oemKey as OemBrandKey)
      : 'other';
    return {
      ...fallback,
      ...parsed,
      isNative: true,
      oemKey: validOem,
      allowedReaderApps: Array.isArray(parsed.allowedReaderApps)
        ? parsed.allowedReaderApps.filter((x): x is string => typeof x === 'string')
        : fallback.allowedReaderApps,
      volumePercent:
        typeof parsed.volumePercent === 'number' && Number.isFinite(parsed.volumePercent)
          ? Math.max(0, Math.min(100, Math.round(parsed.volumePercent)))
          : 60,
    };
  } catch {
    return fallback;
  }
}

export interface DeviceActionResult {
  ok: boolean;
  summary: string;
  message: string;
  actionUrl?: string;
  torchOn?: boolean;
  backgroundOn?: boolean;
  volumePercent?: number;
}

// Track optional browser camera torch stream & wake lock cleanly
let webTorchStream: MediaStream | null = null;
let webWakeLock: { release: () => Promise<void>; released?: boolean } | null = null;

export function isNativeAndroidApp(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.JarvisAndroid?.isNativeApp?.());
  } catch {
    return false;
  }
}

export function getNativeTorchState(): boolean {
  try {
    if (isNativeAndroidApp() && typeof window.JarvisAndroid?.isTorchOn === 'function') {
      return Boolean(window.JarvisAndroid.isTorchOn());
    }
  } catch {
    // ignore
  }
  return Boolean(webTorchStream);
}

export function getNativeBackgroundState(): boolean {
  try {
    if (
      isNativeAndroidApp() &&
      typeof window.JarvisAndroid?.isBackgroundServiceRunning === 'function'
    ) {
      return Boolean(window.JarvisAndroid.isBackgroundServiceRunning());
    }
  } catch {
    // ignore
  }
  return Boolean(webWakeLock && !webWakeLock.released);
}

export function sanitizePhoneDigits(raw: string | undefined, allowPlus = true): string {
  if (!raw) return '';
  const cleaned = allowPlus ? raw.replace(/[^\d+]/g, '') : raw.replace(/\D/g, '');
  return cleaned.slice(0, 18);
}

function openSafeExternalLink(url: string): boolean {
  try {
    const a = document.createElement('a');
    a.href = url;
    if (url.startsWith('https://')) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}

async function setWebTorch(enabled: boolean): Promise<{ ok: boolean; message: string; torchOn: boolean }> {
  if (!enabled) {
    if (webTorchStream) {
      for (const track of webTorchStream.getTracks()) {
        try {
          await track.applyConstraints({
            advanced: [{ torch: false } as MediaTrackConstraintSet],
          });
        } catch {
          // ignore
        }
        track.stop();
      }
      webTorchStream = null;
    }
    return { ok: true, message: 'टॉर्च बंद कर दी गई।', torchOn: false };
  }

  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      message: 'इस ब्राउज़र में टॉर्च नियंत्रण उपलब्ध नहीं है — Android APK में Camera Torch सीधे काम करेगा।',
      torchOn: false,
    };
  }

  try {
    if (!webTorchStream) {
      webTorchStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
    }
    const track = webTorchStream.getVideoTracks()[0];
    if (!track) throw new Error('No camera track');
    const caps = typeof track.getCapabilities === 'function'
      ? (track.getCapabilities() as { torch?: boolean })
      : {};
    if (!caps.torch) {
      for (const t of webTorchStream.getTracks()) t.stop();
      webTorchStream = null;
      return {
        ok: false,
        message: 'इस डिवाइस/ब्राउज़र में फ्लैशलाइट हार्डवेयर उपलब्ध नहीं है। Android फोन या APK में टॉर्च इस्तेमाल करें।',
        torchOn: false,
      };
    }
    await track.applyConstraints({
      advanced: [{ torch: true } as MediaTrackConstraintSet],
    });
    return { ok: true, message: 'टॉर्च चालू कर दी गई।', torchOn: true };
  } catch {
    if (webTorchStream) {
      for (const t of webTorchStream.getTracks()) t.stop();
      webTorchStream = null;
    }
    return {
      ok: false,
      message: 'टॉर्च चालू करने के लिए Camera अनुमति चाहिए या Android APK में उपयोग करें।',
      torchOn: false,
    };
  }
}

async function setWebBackgroundMode(
  enabled: boolean
): Promise<{ ok: boolean; message: string; backgroundOn: boolean }> {
  if (!enabled) {
    if (webWakeLock) {
      try {
        await webWakeLock.release();
      } catch {
        // ignore
      }
      webWakeLock = null;
    }
    return {
      ok: true,
      message: 'बैकग्राउंड वॉइस असिस्टेंट सेवा बंद की गई।',
      backgroundOn: false,
    };
  }

  try {
    const nav = navigator as Navigator & {
      wakeLock?: {
        request: (type: 'screen') => Promise<{ release: () => Promise<void>; released?: boolean }>;
      };
    };
    if (nav.wakeLock?.request) {
      webWakeLock = await nav.wakeLock.request('screen');
      return {
        ok: true,
        message: 'असिस्टेंट स्क्रीन-ऑन वॉइस मोड चालू है (पूर्ण बैकग्राउंड सेवा Android APK में चलती है)।',
        backgroundOn: true,
      };
    }
    return {
      ok: true,
      message: 'Hands-Free मोड चालू है। ऐप लॉक-स्क्रीन बैकग्राउंड में चलाने के लिए Android APK उपयोग करें।',
      backgroundOn: true,
    };
  } catch {
    return {
      ok: false,
      message: 'बैकग्राउंड मोड के लिए स्क्रीन पर टैप करें या Android APK में अनुमति दें।',
      backgroundOn: false,
    };
  }
}

const SETTING_LABELS: Record<SettingTargetId, string> = {
  wifi: 'Wi-Fi सेटिंग्स',
  bluetooth: 'Bluetooth सेटिंग्स',
  sound: 'Sound / Volume सेटिंग्स',
  display: 'Display सेटिंग्स',
  battery: 'Battery Optimization सेटिंग्स',
  notification_access: 'Notification Access',
  accessibility: 'Accessibility सेटिंग्स',
  apps: 'JARVIS App Info',
  main: 'मोबाइल सेटिंग्स',
};

export async function executeDeviceCommand(
  payload: DeviceCommandPayload
): Promise<DeviceActionResult> {
  const native = isNativeAndroidApp() ? window.JarvisAndroid : undefined;

  switch (payload.action) {
    case 'open_app': {
      const app = payload.app ? APP_MAP.get(payload.app) : undefined;
      if (app) {
        if (native?.openApp) {
          const opened = native.openApp(app.id);
          if (opened) {
            return {
              ok: true,
              summary: `Opened ${app.label}`,
              message: `${app.label} खोला जा रहा है।`,
              actionUrl: app.url,
            };
          }
        }
        openSafeExternalLink(app.url);
        return {
          ok: true,
          summary: `Opening ${app.label}`,
          message: `${app.label} खोलने के लिए लिंक तैयार है।`,
          actionUrl: app.url,
        };
      }

      const query = (payload.query || '').trim();
      if (query && native?.openAppByQuery) {
        const opened = native.openAppByQuery(query);
        return {
          ok: opened,
          summary: opened ? `Opened ${query}` : `App not found: ${query}`,
          message: opened
            ? `${query} ऐप खोला गया।`
            : `फोन में "${query}" ऐप नहीं मिला। कृपया नाम दोहराएँ या जाँचें कि ऐप इंस्टॉल है।`,
        };
      }

      return {
        ok: false,
        summary: query ? 'App launch — APK only' : 'Unsupported app',
        message: query
          ? `"${query}" जैसे किसी भी इंस्टॉल्ड ऐप को खोलने के लिए Android APK उपयोग करें। वेब पर सूची से ऐप चुनें।`
          : 'कृपया YouTube, Instagram, Facebook, Messenger, WhatsApp, Spotify, Maps, Gmail या Telegram चुनें।',
      };
    }

    case 'play_music': {
      const query = (payload.query || '').trim();
      const preferred = payload.app === 'spotify' ? 'spotify' : 'youtube_music';
      const url =
        preferred === 'spotify'
          ? `https://open.spotify.com/search/${encodeURIComponent(query || 'hindi hits')}`
          : `https://music.youtube.com/search?q=${encodeURIComponent(query || 'hindi songs')}`;

      if (native?.playMusic) {
        const ok = native.playMusic(query, preferred);
        if (ok) {
          return {
            ok: true,
            summary: query ? `Playing: ${query}` : 'Music opened',
            message: query ? `${query} चलाया जा रहा है।` : 'म्यूज़िक ऐप खोला गया।',
            actionUrl: url,
          };
        }
      }

      openSafeExternalLink(url);
      return {
        ok: true,
        summary: query ? `Music: ${query}` : 'Music opened',
        message: query
          ? `${query} के लिए म्यूज़िक खोला जा रहा है (बैकग्राउंड में चलाने के लिए प्ले बटन दबाएँ)।`
          : 'म्यूज़िक ऐप खोला जा रहा है।',
        actionUrl: url,
      };
    }

    case 'control_media': {
      const mediaAction = payload.mediaAction || 'play';
      if (native?.controlMedia) {
        const ok = native.controlMedia(mediaAction);
        return {
          ok,
          summary: `Media: ${mediaAction}`,
          message: ok
            ? `म्यूज़िक कमांड (${mediaAction}) भेजी गई।`
            : 'म्यूज़िक कंट्रोल के लिए पहले कोई गाना चलाएँ।',
        };
      }
      return {
        ok: false,
        summary: `Media (${mediaAction}) — APK only`,
        message:
          'बैकग्राउंड म्यूज़िक play/pause/next नियंत्रण Android APK में उपलब्ध है। वेब पर ऊपर दिए गए म्यूज़िक लिंक का उपयोग करें।',
      };
    }

    case 'go_home':
    case 'go_back':
    case 'open_recents':
    case 'open_notifications': {
      const navMap = {
        go_home: { nativeKey: 'home', label: 'Home Screen' },
        go_back: { nativeKey: 'back', label: 'Back' },
        open_recents: { nativeKey: 'recents', label: 'Recent Apps' },
        open_notifications: { nativeKey: 'notifications', label: 'Notifications Panel' },
      } as const;
      const item = navMap[payload.action];

      if (native?.performNavigation) {
        const ok = native.performNavigation(item.nativeKey);
        return {
          ok,
          summary: ok ? `Nav: ${item.label}` : 'Accessibility required',
          message: ok
            ? `${item.label} खोला गया।`
            : `${item.label} कंट्रोल करने के लिए कृपया Accessibility सेटिंग में JARVIS को चालू करें।`,
        };
      }
      return {
        ok: false,
        summary: `${item.label} — APK only`,
        message: `${item.label} वॉइस कंट्रोल Android APK + Accessibility अनुमति में काम करता है।`,
      };
    }

    case 'click_screen': {
      const label = (payload.screenLabel || payload.query || '').trim();
      if (!label) {
        return {
          ok: false,
          summary: 'Missing button label',
          message: 'जिस बटन को दबाना है उसका नाम बोलें।',
        };
      }
      if (native?.clickScreenText) {
        const ok = native.clickScreenText(label);
        return {
          ok,
          summary: ok ? `Tapped: ${label}` : `Not found: ${label}`,
          message: ok
            ? `"${label}" बटन दबाया गया।`
            : `"${label}" स्क्रीन पर नहीं मिला या Accessibility अनुमति चालू नहीं है (पासवर्ड फ़ील्ड सुरक्षा के लिए ब्लॉक हैं)।`,
        };
      }
      return {
        ok: false,
        summary: 'Screen tap — APK only',
        message: 'स्क्रीन बटन वॉइस क्लिक Android APK + Accessibility अनुमति में काम करता है।',
      };
    }

    case 'set_volume': {
      const dir = payload.volumeDirection || 'up';
      const pct = typeof payload.volumePercent === 'number' ? Math.round(payload.volumePercent) : 50;
      if (native?.adjustVolume) {
        const ok = native.adjustVolume(dir, pct);
        const currentPct =
          typeof native.getVolumePercent === 'function' ? native.getVolumePercent() : pct;
        return {
          ok,
          summary: ok ? `Volume: ${dir === 'set' ? `${currentPct}%` : dir.toUpperCase()}` : 'Volume failed',
          message: ok
            ? `मीडिया वॉल्यूम अपडेट हुआ (${currentPct}%)।`
            : 'वॉल्यूम बदला नहीं जा सका।',
          volumePercent: currentPct,
        };
      }
      return {
        ok: false,
        summary: 'System Volume — APK only',
        message: 'पूरे फोन का मीडिया वॉल्यूम कंट्रोल Android APK में काम करता है।',
      };
    }

    case 'open_settings': {
      const target: SettingTargetId = payload.settingTarget || 'main';
      const label = SETTING_LABELS[target] || 'सेटिंग्स';
      if (native?.openSystemSetting) {
        const ok = native.openSystemSetting(target);
        return {
          ok,
          summary: ok ? `Opened ${label}` : `Failed: ${label}`,
          message: ok ? `${label} खोली गईं।` : `${label} इस डिवाइस पर सीधे नहीं खुल सकीं।`,
        };
      }
      return {
        ok: false,
        summary: `${label} — APK only`,
        message: `${label} सीधे खोलने की सुविधा Android APK में उपलब्ध है।`,
      };
    }

    case 'toggle_notification_reader': {
      const enabled = typeof payload.enabled === 'boolean' ? payload.enabled : true;
      if (native?.setNotificationReaderEnabled) {
        const granted = Boolean(native.isNotificationAccessGranted?.());
        native.setNotificationReaderEnabled(enabled);
        if (enabled && !granted) {
          return {
            ok: false,
            summary: 'Notification Access needed',
            message:
              'मैसेज रीडर चालू किया गया, लेकिन आने वाले मैसेज सुनने के लिए Notification Access स्क्रीन में JARVIS को अनुमति दें।',
          };
        }
        return {
          ok: true,
          summary: enabled ? 'Message Reader ON' : 'Message Reader OFF',
          message: enabled
            ? 'आने वाले मैसेज पढ़कर सुनाने की सुविधा चालू है (OTP सुरक्षित/मास्क रहेंगे)।'
            : 'आने वाले मैसेज पढ़कर सुनाने की सुविधा बंद कर दी गई।',
        };
      }
      return {
        ok: false,
        summary: 'Message Reader — APK only',
        message:
          'WhatsApp/SMS/Instagram नोटिफिकेशन पढ़कर सुनाने की सुविधा केवल Android APK (ऑन-डिवाइस प्राइवेट TTS) में चलती है।',
      };
    }

    case 'toggle_call_announcer': {
      const enabled = typeof payload.enabled === 'boolean' ? payload.enabled : true;
      if (native?.setCallAnnouncerEnabled) {
        native.setCallAnnouncerEnabled(enabled);
        return {
          ok: true,
          summary: enabled ? 'Call Announcer ON' : 'Call Announcer OFF',
          message: enabled
            ? 'इनकमिंग कॉल अनाउंसर चालू है। कॉलर का नाम बोलने के लिए Phone और Contacts अनुमति दें।'
            : 'इनकमिंग कॉल अनाउंसर बंद कर दिया गया।',
        };
      }
      return {
        ok: false,
        summary: 'Call Announcer — APK only',
        message: 'इनकमिंग कॉल का नाम सुनाने की सुविधा केवल Android APK में उपलब्ध है।',
      };
    }

    case 'make_call': {
      const phone = sanitizePhoneDigits(payload.phone, true);
      if (!phone) {
        return {
          ok: false,
          summary: 'Call needs number',
          message: payload.contactName
            ? `${payload.contactName} को कॉल करने के लिए कृपया मोबाइल नंबर बोलें या Device कंट्रोल में दर्ज करें।`
            : 'कॉल करने के लिए कृपया मोबाइल नंबर बोलें या दर्ज करें।',
        };
      }
      const telUrl = `tel:${phone}`;
      if (native?.dialPhone) {
        const ok = native.dialPhone(phone);
        if (ok) {
          return {
            ok: true,
            summary: `Dialing ${phone}`,
            message: `${phone} के लिए डायलर खोला गया।`,
            actionUrl: telUrl,
          };
        }
      }
      openSafeExternalLink(telUrl);
      return {
        ok: true,
        summary: `Dial ${phone}`,
        message: `${phone} के लिए फोन डायलर खोला जा रहा है।`,
        actionUrl: telUrl,
      };
    }

    case 'send_sms': {
      const phone = sanitizePhoneDigits(payload.phone, true);
      const text = (payload.message || '').trim();
      const smsUrl = `sms:${phone}${text ? `?body=${encodeURIComponent(text)}` : ''}`;

      if (native?.sendSms) {
        const ok = native.sendSms(phone, text);
        if (ok) {
          return {
            ok: true,
            summary: phone ? `SMS to ${phone}` : 'SMS composer opened',
            message: 'SMS ऐप तैयार मैसेज के साथ खोला गया।',
            actionUrl: smsUrl,
          };
        }
      }

      openSafeExternalLink(smsUrl);
      return {
        ok: true,
        summary: phone ? `SMS to ${phone}` : 'SMS ready',
        message: 'SMS भेजने के लिए मैसेज ऐप खोला जा रहा है।',
        actionUrl: smsUrl,
      };
    }

    case 'whatsapp_message': {
      const digits = sanitizePhoneDigits(payload.phone, false);
      const text = (payload.message || '').trim();
      const waUrl = digits
        ? `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
        : text
          ? `https://wa.me/?text=${encodeURIComponent(text)}`
          : 'https://wa.me/';

      if (native?.openWhatsApp) {
        const ok = native.openWhatsApp(digits, text);
        if (ok) {
          return {
            ok: true,
            summary: digits ? `WhatsApp to ${digits}` : 'WhatsApp opened',
            message: text ? 'WhatsApp मैसेज के साथ खोला गया।' : 'WhatsApp खोला गया।',
            actionUrl: waUrl,
          };
        }
      }

      openSafeExternalLink(waUrl);
      return {
        ok: true,
        summary: digits ? `WhatsApp: ${digits}` : 'WhatsApp ready',
        message: text
          ? 'WhatsApp मैसेज भेजने के लिए लिंक तैयार है।'
          : 'WhatsApp खोलने के लिए लिंक तैयार है।',
        actionUrl: waUrl,
      };
    }

    case 'torch': {
      const enabled = typeof payload.enabled === 'boolean' ? payload.enabled : !getNativeTorchState();
      if (native?.setTorch) {
        const ok = native.setTorch(enabled);
        return {
          ok,
          summary: ok ? (enabled ? 'Torch ON' : 'Torch OFF') : 'Torch unavailable',
          message: ok
            ? enabled
              ? 'टॉर्च चालू कर दी गई।'
              : 'टॉर्च बंद कर दी गई।'
            : 'टॉर्च चालू नहीं हो सकी। कृपया Camera अनुमति और फ्लैशलाइट जाँचें।',
          torchOn: ok ? enabled : getNativeTorchState(),
        };
      }
      const webRes = await setWebTorch(enabled);
      return {
        ok: webRes.ok,
        summary: webRes.ok ? (webRes.torchOn ? 'Torch ON' : 'Torch OFF') : 'Torch unavailable',
        message: webRes.message,
        torchOn: webRes.torchOn,
      };
    }

    case 'background_service': {
      const enabled =
        typeof payload.enabled === 'boolean' ? payload.enabled : !getNativeBackgroundState();
      if (native?.setBackgroundService) {
        const ok = native.setBackgroundService(enabled);
        return {
          ok,
          summary: ok
            ? enabled
              ? 'Background service ON'
              : 'Background service OFF'
            : 'Background service error',
          message: ok
            ? enabled
              ? 'बैकग्राउंड वॉइस असिस्टेंट सेवा चालू है (नोटिफिकेशन देखें)।'
              : 'बैकग्राउंड वॉइस असिस्टेंट सेवा बंद कर दी गई।'
            : 'बैकग्राउंड सेवा शुरू करने के लिए Microphone और Notification अनुमति दें।',
          backgroundOn: ok ? enabled : getNativeBackgroundState(),
        };
      }
      const bgRes = await setWebBackgroundMode(enabled);
      return {
        ok: bgRes.ok,
        summary: bgRes.ok
          ? bgRes.backgroundOn
            ? 'Active voice mode ON'
            : 'Active voice mode OFF'
          : 'Background mode unavailable',
        message: bgRes.message,
        backgroundOn: bgRes.backgroundOn,
      };
    }
  }
}
