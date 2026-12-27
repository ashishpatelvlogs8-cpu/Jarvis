import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return compact ? null : (
      <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-300">
        <Smartphone className="w-4 h-4" />
        Installed as standalone app
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 rounded border border-cyan-400/45 bg-cyan-500/15 font-mono tracking-wider text-cyan-100 hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 py-1.5 text-[10px]' : 'px-4 py-2 text-xs'
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        {compact ? 'INSTALL' : 'Install on Android / Desktop'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center gap-1.5 rounded border border-cyan-500/35 bg-cyan-500/10 font-mono tracking-wider text-cyan-200 hover:bg-cyan-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 py-1.5 text-[10px]' : 'px-4 py-2 text-xs'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          {compact ? 'INSTALL' : 'Add to Home Screen'}
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="max-w-sm w-full hud-panel rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-cyan-100">
                  Install JARVIS on iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-xs font-mono text-cyan-100 cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  // Fallback instruction button for Settings view when browser hasn't fired prompt yet
  if (compact) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-xs font-mono text-cyan-100 hover:bg-cyan-500/20 transition-colors cursor-pointer"
      >
        <Smartphone className="w-4 h-4" />
        Android Install Guide
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-w-sm w-full hud-panel rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-cyan-100">
                Install on Android Phone
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              1. Open this link in <strong>Chrome</strong> on your Android phone.<br />
              2. Tap the three dots menu (<strong>⋮</strong>) at the top right.<br />
              3. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-xs font-mono text-cyan-100 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
