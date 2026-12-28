import { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#2F2F42] bg-[#1C1C26] font-medium text-[#F4F4F7] transition-colors hover:border-[#8B5CF6]/60 hover:bg-[#242434] whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs' : 'w-full px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="h-4 w-4 text-[#22D3EE]" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-lg border border-[#2F2F42] bg-[#1C1C26] font-medium text-[#F4F4F7] transition-colors hover:bg-[#242434] whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-1.5 text-xs' : 'w-full px-4 py-2.5 text-sm'
          }`}
        >
          <Download className="h-4 w-4 text-[#22D3EE]" />
          Install on iOS
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-[#2A2A3B] bg-[#15151C] p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Install NEXORA</h3>
                <button
                  type="button"
                  aria-label="Close installation guide"
                  onClick={() => setShowGuide(false)}
                  className="rounded-lg p-1.5 text-[#9A9AB0] hover:bg-[#222230] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#9A9AB0]">
                1. Tap the <strong className="text-[#F4F4F7]">Share</strong> icon in Safari.
                <br />
                2. Choose <strong className="text-[#F4F4F7]">Add to Home Screen</strong>.
                <br />
                3. Launch NEXORA in standalone full-screen mode.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#8B5CF6] py-2.5 text-sm font-medium text-white hover:bg-[#7C3AED]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-950/60 px-4 py-1.5 text-xs font-medium text-amber-200"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Offline mode — local IndexedDB library and cached shell remain available.</span>
    </div>
  );
}
