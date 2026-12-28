import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Disc3,
  Home,
  Library,
  ListMusic,
  Mic,
  MicOff,
  Play,
  Radio,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import type { AppRoute, LanguageFilterId, Track } from '../types/music';
import { getSingersForLanguage } from '../utils/languageCatalog';
import { fuzzyMatchScore } from '../utils/searchUtils';
import { GENRE_SHELVES } from '../utils/starterCatalog';
import { Artwork } from './Artwork';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  localTracks: Track[];
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onSearchQuery: (query: string, lang?: LanguageFilterId) => void;
  onNavigate: (route: AppRoute) => void;
  onOpenAIVibeDJ: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function CommandPalette({
  open,
  onClose,
  localTracks,
  onPlayTrack,
  onSearchQuery,
  onNavigate,
  onOpenAIVibeDJ,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [listening, setListening] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      recognitionRef.current?.stop();
      setListening(false);
    }
  }, [open]);

  const singers = useMemo(() => getSingersForLanguage('all', 24), []);

  const quickActions = useMemo(
    () => [
      { id: 'ai-dj', label: 'Open AI Vibe DJ', sub: 'Generate custom mix from any mood prompt', icon: Sparkles, action: () => { onClose(); onOpenAIVibeDJ(); } },
      { id: 'home', label: 'Go to Home', sub: 'Personalized feed & Quick Picks', icon: Home, action: () => { onNavigate('home'); onClose(); } },
      { id: 'radio', label: 'Go to Live FM Radio', sub: 'Global & Indian live stations', icon: Radio, action: () => { onNavigate('radio'); onClose(); } },
      { id: 'explore', label: 'Go to Explore', sub: 'Moods, genres & video discovery', icon: Compass, action: () => { onNavigate('explore'); onClose(); } },
      { id: 'library', label: 'Go to Library & Offline Vault', sub: 'Imported & downloaded tracks', icon: Library, action: () => { onNavigate('library'); onClose(); } },
      { id: 'playlists', label: 'Go to Playlists', sub: 'Your saved & custom playlists', icon: ListMusic, action: () => { onNavigate('playlists'); onClose(); } },
      { id: 'settings', label: 'Open Audio & EQ Settings', sub: '10-band EQ, sync & storage', icon: Settings, action: () => { onNavigate('settings'); onClose(); } },
    ],
    [onClose, onNavigate, onOpenAIVibeDJ]
  );

  const matchedTracks = useMemo(() => {
    const q = query.trim();
    if (!q) return localTracks.slice(0, 4);
    return localTracks
      .map((t) => ({
        track: t,
        score: Math.max(fuzzyMatchScore(q, t.title), fuzzyMatchScore(q, t.artist) * 0.92),
      }))
      .filter((x) => x.score > 0.25)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.track);
  }, [localTracks, query]);

  const matchedSingers = useMemo(() => {
    const q = query.trim();
    if (!q) return singers.slice(0, 6);
    return singers
      .map((s) => ({ singer: s, score: fuzzyMatchScore(q, s.name) }))
      .filter((x) => x.score > 0.25)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.singer);
  }, [query, singers]);

  const matchedActions = useMemo(() => {
    const q = query.trim();
    if (!q) return quickActions.slice(0, 4);
    return quickActions.filter((a) => fuzzyMatchScore(q, `${a.label} ${a.sub}`) > 0.25);
  }, [query, quickActions]);

  const toggleVoiceSearch = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setQuery(transcript);
        onSearchQuery(transcript);
        onClose();
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  if (!open) return null;

  const hasSpeechSupport =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .webkitSpeechRecognition
    );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global command search"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-16 backdrop-blur-sm sm:pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#2E2E44] bg-[#13131C] shadow-2xl shadow-black/70"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) {
              onSearchQuery(query.trim());
              onClose();
            }
          }}
          className="flex items-center gap-3 border-b border-[#242436] px-4 py-3.5"
        >
          <Search className="h-5 w-5 shrink-0 text-[#8B5CF6]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, singers, genres, or jump anywhere..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-[#6E6E85] focus:outline-none"
          />
          {hasSpeechSupport && (
            <button
              type="button"
              onClick={toggleVoiceSearch}
              aria-label={listening ? 'Stop voice search' : 'Voice search'}
              title={listening ? 'Listening…' : 'Voice search'}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                listening
                  ? 'animate-pulse bg-red-500/20 text-red-400'
                  : 'text-[#9A9AB0] hover:bg-white/10 hover:text-white'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear query"
              className="rounded-lg p-1 text-[#7E7E96] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <kbd className="hidden rounded-md border border-[#2C2C40] bg-[#0E0E14] px-2 py-0.5 font-mono text-[10px] text-[#7E7E96] sm:inline-block">
            ESC
          </kbd>
        </form>

        {/* Results Body */}
        <div className="max-h-[62vh] space-y-5 overflow-y-auto p-4">
          {query.trim() && (
            <button
              type="button"
              onClick={() => {
                onSearchQuery(query.trim());
                onClose();
              }}
              className="flex w-full items-center justify-between rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-4 py-3 text-left text-sm text-white transition-colors hover:bg-[#8B5CF6]/25"
            >
              <span className="flex items-center gap-2.5">
                <Search className="h-4 w-4 text-[#22D3EE]" />
                <span>
                  Search full catalog for <strong className="text-[#22D3EE]">"{query.trim()}"</strong>
                </span>
              </span>
              <span className="text-xs text-[#C7C7D6]">Enter ↵</span>
            </button>
          )}

          {matchedTracks.length > 0 && (
            <div>
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#7E7E96]">
                Instant Tracks
              </div>
              <div className="space-y-1">
                {matchedTracks.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      onPlayTrack(track, localTracks);
                      onClose();
                    }}
                    className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#1D1D2B]"
                  >
                    <Artwork src={track.artworkUrl} alt={track.title} className="h-9 w-9 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-[#F4F4F7]">{track.title}</div>
                      <div className="truncate text-xs text-[#9A9AB0]">{track.artist}</div>
                    </div>
                    <Play className="h-4 w-4 text-[#22D3EE] opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedSingers.length > 0 && (
            <div>
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#7E7E96]">
                Singers & Artists
              </div>
              <div className="flex flex-wrap gap-2">
                {matchedSingers.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => {
                      onSearchQuery(s.name, s.language);
                      onClose();
                    }}
                    className="flex items-center gap-2 rounded-full border border-[#2A2A3D] bg-[#191925] px-3 py-1.5 text-xs font-medium text-[#E4E4F0] transition-colors hover:border-[#22D3EE]/50 hover:text-white"
                  >
                    <Disc3 className="h-3.5 w-3.5 text-[#22D3EE]" />
                    <span>{s.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!query.trim() && (
            <div>
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#7E7E96]">
                Trending Vibes
              </div>
              <div className="flex flex-wrap gap-2">
                {GENRE_SHELVES.slice(0, 6).map((g) => (
                  <button
                    key={g.label}
                    type="button"
                    onClick={() => {
                      onSearchQuery(g.label);
                      onClose();
                    }}
                    className="rounded-lg border border-[#262638] bg-[#181824] px-3 py-1.5 text-xs text-[#C7C7D6] hover:border-[#8B5CF6]/50 hover:text-white"
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedActions.length > 0 && (
            <div>
              <div className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-[#7E7E96]">
                Quick Actions
              </div>
              <div className="space-y-1">
                {matchedActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={act.action}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#1D1D2B]"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1F1C30] text-[#22D3EE]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[#F4F4F7]">{act.label}</div>
                        <div className="text-xs text-[#8C8CA3]">{act.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
