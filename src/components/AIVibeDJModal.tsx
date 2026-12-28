import { useState } from 'react';
import { Loader2, Play, Sparkles, Wand2, X } from 'lucide-react';
import type { LanguageFilterId, Track } from '../types/music';
import { LANGUAGE_OPTIONS } from '../utils/languageCatalog';
import { Artwork } from './Artwork';

interface AIVibeDJModalProps {
  open: boolean;
  onClose: () => void;
  onPlayMix: (tracks: Track[], title: string) => void;
}

const PRESET_PROMPTS = [
  'Late night monsoon drive Hindi lofi',
  'High energy Punjabi gym workout bass',
  '90s nostalgic Bollywood romantic classics',
  'Deep focus ambient synthwave coding',
  'Friday night club party remix',
  'Soulful acoustic morning coffee',
];

export function AIVibeDJModal({ open, onClose, onPlayMix }: AIVibeDJModalProps) {
  const [prompt, setPrompt] = useState('');
  const [language, setLanguage] = useState<LanguageFilterId>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generated, setGenerated] = useState<{
    moodLabel: string;
    tracks: Track[];
  } | null>(null);

  if (!open) return null;

  const generateMix = async (rawPrompt: string) => {
    const clean = rawPrompt.trim();
    if (clean.length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/vibe-mix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: clean, language, limit: 18 }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not generate mix.');
      }
      const data = (await res.json()) as {
        moodLabel: string;
        tracks: Track[];
      };
      setGenerated({
        moodLabel: data.moodLabel || 'Custom AI Vibe',
        tracks: Array.isArray(data.tracks) ? data.tracks : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Vibe DJ.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Vibe DJ"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#322C4D] bg-gradient-to-b from-[#171526] to-[#111119] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#22D3EE] text-white shadow-lg shadow-[#8B5CF6]/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">NEXORA AI Vibe DJ</h2>
              <p className="text-xs text-[#9A9AB0]">
                Describe any mood, scene, weather, or workout — get an instant playable mix.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Vibe DJ"
            className="rounded-lg p-1.5 text-[#9A9AB0] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void generateMix(prompt);
          }}
          className="mt-5 space-y-3"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Late night monsoon drive Hindi lofi..."
              className="flex-1 rounded-xl border border-[#2E2E45] bg-[#0F0F17] px-4 py-3 text-sm text-white placeholder:text-[#6E6E85] focus:border-[#8B5CF6] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || prompt.trim().length < 2}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] px-5 py-3 text-sm font-medium text-white shadow-lg shadow-[#8B5CF6]/25 transition-opacity hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              <span>{loading ? 'Mixing…' : 'Generate Mix'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {LANGUAGE_OPTIONS.map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => setLanguage(lang.id)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  language === lang.id
                    ? 'bg-[#22D3EE] text-[#0E0E13]'
                    : 'border border-[#262638] bg-[#161622] text-[#B0B0C4] hover:text-white'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </form>

        {/* Quick Inspiration Prompts */}
        <div className="mt-4">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#7E7E96]">
            One-Tap Vibe Prompts
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESET_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPrompt(p);
                  void generateMix(p);
                }}
                className="rounded-full border border-[#2A2A40] bg-[#171724] px-3 py-1.5 text-xs text-[#D4D4E4] transition-colors hover:border-[#8B5CF6] hover:text-white"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        {generated && (
          <div className="mt-5 rounded-xl border border-[#28283D] bg-[#13131E] p-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#222234] pb-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#22D3EE]">
                  {generated.moodLabel}
                </div>
                <div className="text-sm font-medium text-white">
                  {generated.tracks.length} tracks curated for your vibe
                </div>
              </div>
              {generated.tracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onPlayMix(generated.tracks, prompt || generated.moodLabel);
                    onClose();
                  }}
                  className="flex items-center gap-2 rounded-full bg-[#22D3EE] px-4 py-2 text-xs font-semibold text-[#0E0E13] transition-transform hover:scale-[1.02]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Play Mix</span>
                </button>
              )}
            </div>

            {generated.tracks.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#8C8CA3]">
                No matching tracks found for that prompt. Try broader keywords!
              </p>
            ) : (
              <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {generated.tracks.slice(0, 8).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onPlayMix(
                        [t, ...generated.tracks.filter((x) => x.id !== t.id)],
                        prompt || generated.moodLabel
                      );
                      onClose();
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-[#1C1C2B]"
                  >
                    <Artwork src={t.artworkUrl} alt={t.title} className="h-9 w-9 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-white">{t.title}</div>
                      <div className="truncate text-[11px] text-[#9A9AB0]">{t.artist}</div>
                    </div>
                    <Play className="h-3.5 w-3.5 text-[#8B5CF6]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
