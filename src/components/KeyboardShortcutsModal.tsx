import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], label: 'Open Global Command Search' },
  { keys: ['Space'], label: 'Play / Pause current track' },
  { keys: ['←', '→'], label: 'Seek backward / forward 5 seconds' },
  { keys: ['↑', '↓'], label: 'Volume up / down' },
  { keys: ['M'], label: 'Mute / Unmute audio' },
  { keys: ['N', 'P'], label: 'Next / Previous track' },
  { keys: ['L'], label: 'Like / Unlike current track' },
  { keys: ['F'], label: 'Toggle Full-Screen Player' },
  { keys: ['?'], label: 'Show keyboard shortcuts' },
];

export function KeyboardShortcutsModal({ open, onClose }: KeyboardShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#2C2C40] bg-[#14141E] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#232333] pb-3">
          <div className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-[#22D3EE]" />
            <h2 className="text-base font-semibold text-white">Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="rounded-lg p-1.5 text-[#9A9AB0] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {SHORTCUTS.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-4 rounded-xl bg-[#1A1A26] px-3.5 py-2.5 text-xs"
            >
              <span className="text-[#D4D4E4]">{item.label}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded-md border border-[#34344C] bg-[#0E0E14] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#22D3EE]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
