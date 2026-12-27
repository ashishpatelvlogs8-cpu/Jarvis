import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Mail,
  MessageCircle,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { playTone } from '../utils/audio';

export const PUBLIC_APP_URL_FALLBACK =
  'https://ais-pre-qghxo4mxpjtrsmzilgzzrw-1004977718669.asia-southeast1.run.app';

export interface AppInfo {
  name: string;
  shortName: string;
  version: string;
  packageId?: string;
  appType: string;
  apkAvailable: boolean;
  apkMissingTools?: string[];
  androidKitAvailable?: boolean;
  androidKitFilename?: string;
  androidKitUrl?: string;
  androidKitSizeBytes?: number;
  androidKitSizeLabel?: string;
  bundleSizeBytes: number;
  bundleSizeLabel: string;
  iconUrl: string;
  publicUrl: string;
  installSupportedPlatforms: string[];
}

interface ShareInstallHubProps {
  mode: 'modal' | 'embedded';
  onClose?: () => void;
  appInfo: AppInfo | null;
}

const DEFAULT_APP_INFO: AppInfo = {
  name: 'JARVIS Voice Assistant',
  shortName: 'JARVIS',
  version: '1.2.0',
  packageId: 'com.jarvis.voiceassistant',
  appType: 'Progressive Web App (PWA)',
  apkAvailable: false,
  apkMissingTools: [
    'JDK 17 (java, javac, keytool)',
    'Gradle build tool',
    'Android SDK & Build-Tools 35 (sdkmanager, adb)',
    'Bubblewrap / Capacitor CLI',
  ],
  androidKitAvailable: true,
  androidKitFilename: 'JARVIS-Android-Build-Kit-v1.2.0.zip',
  androidKitUrl: `${PUBLIC_APP_URL_FALLBACK}/api/download-android-project`,
  androidKitSizeBytes: 0,
  androidKitSizeLabel: 'Calculating…',
  bundleSizeBytes: 0,
  bundleSizeLabel: 'Checking…',
  iconUrl: '/pwa-512x512.png',
  publicUrl: PUBLIC_APP_URL_FALLBACK,
  installSupportedPlatforms: ['Android (Chrome)', 'iPhone / iPad (Safari)', 'Desktop (Chrome / Edge)'],
};

export function ShareInstallHub({ mode, onClose, appInfo }: ShareInstallHubProps) {
  const info = appInfo || DEFAULT_APP_INFO;
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [installStatus, setInstallStatus] = useState<'idle' | 'installing' | 'done' | 'guide'>(
    'idle'
  );
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [downloadLabel, setDownloadLabel] = useState<string>('');
  const [downloadComplete, setDownloadComplete] = useState<string>('');
  const [kitCopied, setKitCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string>('');

  const shareUrl = info.publicUrl || PUBLIC_APP_URL_FALLBACK;
  const kitFilename = info.androidKitFilename || `JARVIS-Android-Build-Kit-v${info.version}.zip`;
  const kitUrl = info.androidKitUrl || `${shareUrl}/api/download-android-project`;
  const missingTools = info.apkMissingTools?.length
    ? info.apkMissingTools
    : [
        'JDK 17 (java, javac, keytool)',
        'Gradle build tool',
        'Android SDK & Build-Tools 35 (sdkmanager, adb)',
        'Bubblewrap / Capacitor CLI',
      ];
  const shareText = `Try ${info.name} — glowing AI voice assistant with Hindi & English chat, male/female voices, memory, and reminders!`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#02060b',
        light: '#e6f9ff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [shareUrl]);

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      playTone('confirm');
      setCopied(true);
      setShareNote('Public link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setShareNote('Copy blocked — please select and copy the URL above.');
    }
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopyLink();
      return;
    }
    try {
      playTone('confirm');
      await navigator.share({
        title: info.name,
        text: shareText,
        url: shareUrl,
      });
      setShareNote('Share sheet opened.');
    } catch {
      // user cancelled share dialog
    }
  };

  const handleInstallClick = async () => {
    if (isInstalled) {
      setInstallStatus('done');
      return;
    }
    if (isInstallable) {
      setInstallStatus('installing');
      playTone('listen');
      const accepted = await install();
      if (accepted) {
        playTone('done');
        setInstallStatus('done');
      } else {
        setInstallStatus('guide');
      }
      return;
    }
    playTone('toggleOn');
    setInstallStatus('guide');
  };

  const handleCopyKitUrl = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(kitUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = kitUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      playTone('confirm');
      setKitCopied(true);
      window.setTimeout(() => setKitCopied(false), 2200);
    } catch {
      // ignore blocked clipboard
    }
  };

  const streamFileDownload = async (
    url: string,
    filename: string,
    mimeType: string,
    doneMessage: string
  ) => {
    setDownloadComplete('');
    setDownloadProgress(5);
    setDownloadLabel(`Starting ${filename}…`);
    const resp = await fetch(url);
    if (!resp.ok) throw new Error('Download failed');

    const total = Number(resp.headers.get('Content-Length') || 0);
    const reader = resp.body?.getReader();
    if (!reader) {
      const blob = await resp.blob();
      triggerBlobDownload(blob, filename);
      setDownloadProgress(100);
      setDownloadLabel(doneMessage);
      setDownloadComplete(doneMessage);
      return;
    }

    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.length;
        if (total > 0) {
          const pct = Math.min(99, Math.round((received / total) * 100));
          setDownloadProgress(pct);
          setDownloadLabel(`Downloading ${filename} (${formatClientBytes(received)} / ${formatClientBytes(total)})`);
        } else {
          setDownloadLabel(`Downloading ${filename} (${formatClientBytes(received)})`);
        }
      }
    }

    const blob = new Blob(chunks as BlobPart[], { type: mimeType });
    triggerBlobDownload(blob, filename);
    setDownloadProgress(100);
    setDownloadLabel(doneMessage);
    setDownloadComplete(doneMessage);
  };

  const handleDownloadAndroidKit = async () => {
    try {
      playTone('confirm');
      await streamFileDownload(
        '/api/download-android-project',
        kitFilename,
        'application/zip',
        `Downloaded ${kitFilename} — unzip and build your APK via GitHub Actions, Android Studio, or Gradle.`
      );
      playTone('done');
    } catch {
      setDownloadProgress(null);
      setDownloadLabel('Download failed. Please try the direct link below.');
    }
  };

  const handleDownloadGuide = async () => {
    try {
      playTone('confirm');
      await streamFileDownload(
        '/api/download-guide',
        'JARVIS-Install-Guide.txt',
        'text/plain;charset=utf-8',
        'Downloaded JARVIS-Install-Guide.txt'
      );
      playTone('done');
    } catch {
      setDownloadProgress(null);
      setDownloadLabel('Could not download guide. Please try again.');
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    playTone('confirm');
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = 'JARVIS-Share-QR.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setShareNote('QR code PNG downloaded.');
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;
  const emailUrl = `mailto:?subject=${encodeURIComponent(info.name)}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`;

  const innerContent = (
    <div className="space-y-6">
      {/* Header (modal mode) */}
      {mode === 'modal' && (
        <div className="flex items-start justify-between gap-3 border-b border-cyan-500/20 pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-cyan-50 tracking-wide">
              Share & Install App
            </h2>
            <p className="text-xs text-slate-400">
              Open, share, and install JARVIS directly on Android, iPhone, or Desktop.
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close share dialog"
              className="p-2 rounded-lg border border-slate-800 text-slate-400 hover:text-white hover:border-cyan-500/40 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* App Information Card */}
      <div className="rounded-xl border border-cyan-500/25 bg-[#04101b]/90 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
        <img
          src="/pwa-192x192.png"
          alt="JARVIS App Icon"
          className="w-16 h-16 rounded-2xl border border-cyan-400/40 shrink-0 object-cover"
        />
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="font-display text-lg font-semibold text-cyan-50 truncate">
              {info.name}
            </h3>
            <span className="font-mono text-xs text-cyan-300">v{info.version}</span>
          </div>
          <p className="text-xs font-mono text-slate-400">
            {info.appType} · Size: <span className="text-cyan-100">{info.bundleSizeLabel}</span>
          </p>
          <p className="text-[11px] font-mono text-slate-500 truncate">{shareUrl}</p>
        </div>
      </div>

      {/* Share + QR Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-8 rounded-xl border border-slate-800 bg-[#07111d] p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-cyan-300" />
            <h4 className="font-mono text-xs tracking-[0.18em] text-cyan-200 uppercase">
              Share App Link
            </h4>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Public app sharing URL"
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 bg-[#030b13] border border-cyan-500/25 rounded-lg px-3 py-2.5 font-mono text-xs text-cyan-100 focus:outline-none min-w-0"
            />
            <button
              type="button"
              data-sfx="custom"
              onClick={() => void handleCopyLink()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 text-xs font-mono tracking-wider text-cyan-100 hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'COPIED!' : 'COPY LINK'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-sky-500/35 bg-sky-500/10 text-xs font-medium text-sky-200 hover:bg-sky-500/20 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              Telegram
            </a>
            <a
              href={emailUrl}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-800/60 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              Email
            </a>
            <button
              type="button"
              data-sfx="custom"
              onClick={() => void handleNativeShare()}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-xs font-medium text-cyan-100 hover:bg-cyan-500/20 transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {canNativeShare ? 'More Apps' : 'Copy URL'}
            </button>
          </div>

          {shareNote && <p className="text-xs font-mono text-cyan-300/90">{shareNote}</p>}
        </div>

        {/* Offline Scannable QR Code */}
        <div className="md:col-span-4 rounded-xl border border-slate-800 bg-[#07111d] p-4 flex flex-col items-center justify-center gap-3 text-center">
          <div className="p-2 rounded-lg bg-[#e6f9ff] border border-cyan-400/50">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Scan QR to open JARVIS on mobile" className="w-28 h-28" />
            ) : (
              <div className="w-28 h-28 flex items-center justify-center text-xs text-slate-700">
                QR…
              </div>
            )}
          </div>
          <p className="text-[11px] font-mono text-slate-400">Scan on Android / iPhone</p>
          <button
            type="button"
            data-sfx="custom"
            onClick={handleDownloadQr}
            disabled={!qrDataUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-cyan-500/35 bg-cyan-500/10 text-[11px] font-mono text-cyan-100 hover:bg-cyan-500/20 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download QR
          </button>
        </div>
      </div>

      {/* Install & Download App Section */}
      <div className="rounded-xl border border-cyan-500/25 bg-[#07111d] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-cyan-300" />
            <h4 className="font-mono text-xs tracking-[0.18em] text-cyan-200 uppercase">
              Install & Download App
            </h4>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            {isInstalled
              ? 'Installed as App'
              : isInstallable
                ? 'One-Tap Install Ready'
                : 'PWA Ready for Mobile'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-sfx="custom"
            onClick={() => void handleInstallClick()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-cyan-300/60 bg-cyan-500/20 text-xs font-mono font-semibold tracking-wider text-cyan-50 hover:bg-cyan-500/30 transition-colors cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
            {isInstalled || installStatus === 'done'
              ? 'APP INSTALLED'
              : installStatus === 'installing'
                ? 'INSTALLING…'
                : 'INSTALL APP (ANDROID PWA)'}
          </button>

          <button
            type="button"
            data-sfx="custom"
            onClick={() => void handleDownloadAndroidKit()}
            disabled={downloadProgress !== null && downloadProgress < 100}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-emerald-400/50 bg-emerald-500/15 text-xs font-mono font-semibold tracking-wider text-emerald-100 hover:bg-emerald-500/25 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <FolderArchive className="w-4 h-4" />
            DOWNLOAD ANDROID BUILD KIT (.ZIP)
          </button>

          <button
            type="button"
            data-sfx="custom"
            onClick={() => void handleDownloadGuide()}
            disabled={downloadProgress !== null && downloadProgress < 100}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-amber-400/45 bg-amber-500/10 text-xs font-mono tracking-wider text-amber-100 hover:bg-amber-500/20 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            GUIDE (.TXT)
          </button>
        </div>

        {/* Real file info & direct Android Chrome link */}
        <div className="rounded-lg border border-emerald-500/25 bg-[#041218] p-3.5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-emerald-200 break-all">{kitFilename}</span>
            <span className="font-mono text-slate-300 shrink-0">
              {info.androidKitSizeLabel || 'Calculating…'} · {info.packageId || 'com.jarvis.voiceassistant'}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <a
              href="/api/download-android-project"
              download={kitFilename}
              className="text-[11px] font-mono text-cyan-300 hover:text-cyan-200 underline underline-offset-2 break-all"
            >
              Direct download: {kitUrl}
            </a>
            <button
              type="button"
              data-sfx="custom"
              onClick={() => void handleCopyKitUrl()}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded border border-cyan-500/35 bg-cyan-500/10 text-[10px] font-mono text-cyan-100 hover:bg-cyan-500/20 shrink-0 cursor-pointer self-start sm:self-auto"
            >
              {kitCopied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
              {kitCopied ? 'COPIED' : 'COPY URL'}
            </button>
          </div>
        </div>

        {downloadProgress !== null && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
              <span className="truncate">{downloadLabel}</span>
              <span className="tabular-nums shrink-0">{downloadProgress}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
              <div
                className="h-full rounded-full hud-amber-bar transition-all duration-200"
                style={{ width: `${downloadProgress}%` }}
              />
            </div>
          </div>
        )}

        {downloadComplete && (
          <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-100 flex items-start gap-2">
            <Check className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <span>{downloadComplete}</span>
          </div>
        )}

        {/* Honest APK compiler tools breakdown */}
        <div className="rounded-lg border border-amber-500/25 bg-[#040c15] p-3.5 text-xs text-slate-300 leading-relaxed space-y-2">
          <div className="flex items-center gap-2 text-amber-200 font-medium">
            <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0" />
            Direct Binary .APK Cannot Be Compiled Inside This Web Server
          </div>
          <p className="text-slate-400">
            This runtime is missing the Android build toolchain below, so no fake <span className="font-mono text-slate-200">.apk</span>{' '}
            link is shown:
          </p>
          <ul className="list-disc list-inside text-[11px] font-mono text-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-1">
            {missingTools.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
          <p className="text-slate-400 pt-1">
            The <strong className="text-emerald-200">Android Build Kit (.zip)</strong> above contains the real
            Gradle project (<span className="font-mono text-slate-200">com.jarvis.voiceassistant</span>), Kotlin{' '}
            <span className="font-mono text-slate-200">MainActivity</span>, HTTPS permissions, launcher icons, and a
            ready-to-run <strong className="text-cyan-200">GitHub Actions</strong> workflow to generate your real{' '}
            <span className="font-mono text-slate-200">.apk</span> in the cloud with zero local setup.
          </p>
        </div>

        {/* Installation Guide */}
        <div
          className={`rounded-lg border p-3.5 text-xs leading-relaxed grid grid-cols-1 sm:grid-cols-2 gap-4 ${
            installStatus === 'guide'
              ? 'border-cyan-400/50 bg-cyan-500/10 text-cyan-50'
              : 'border-slate-800 bg-[#040c15] text-slate-300'
          }`}
        >
          <div className="space-y-1">
            <div className="font-mono text-[11px] text-cyan-300 uppercase tracking-wider">
              Android (Chrome)
            </div>
            <ol className="list-decimal list-inside space-y-0.5 text-slate-300">
              <li>Open the Public URL in Chrome on your phone.</li>
              <li>Tap <strong>Install App</strong> above, or menu (<strong>⋮</strong>).</li>
              <li>Select <strong>Install app</strong> / <strong>Add to Home screen</strong>.</li>
            </ol>
          </div>
          <div className="space-y-1">
            <div className="font-mono text-[11px] text-cyan-300 uppercase tracking-wider">
              {isIOS ? 'iPhone / iPad (Safari — Your Device)' : 'iPhone / iPad (Safari)'}
            </div>
            <ol className="list-decimal list-inside space-y-0.5 text-slate-300">
              <li>Open the Public URL in Safari.</li>
              <li>Tap the <strong>Share</strong> button in the toolbar.</li>
              <li>Scroll and tap <strong>Add to Home Screen</strong>.</li>
            </ol>
          </div>
        </div>
      </div>

      {/* Security note */}
      <p className="text-[11px] text-slate-500 flex items-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        Served over HTTPS · All API keys remain strictly on the server and are never included in shared links or downloads.
      </p>
    </div>
  );

  if (mode === 'embedded') {
    return innerContent;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Share and Install JARVIS App"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto jarvis-scroll hud-panel rounded-2xl p-5 sm:p-6 shadow-2xl">
        {innerContent}
      </div>
    </div>
  );
}

function formatClientBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
