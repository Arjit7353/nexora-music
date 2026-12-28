import { useState } from 'react';
import { Download, Link2, ListPlus, Loader2, Play, Sparkles, X } from 'lucide-react';
import type { Track } from '../types/music';
import { Artwork } from './Artwork';

interface PlaylistImporterModalProps {
  open: boolean;
  onClose: () => void;
  onPlayTracks: (tracks: Track[], name: string) => void;
  onSaveAsPlaylist: (name: string, tracks: Track[]) => void;
  onDownloadAll?: (tracks: Track[]) => void;
}

export function PlaylistImporterModal({
  open,
  onClose,
  onPlayTracks,
  onSaveAsPlaylist,
  onDownloadAll,
}: PlaylistImporterModalProps) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    playlistName: string;
    totalFound: number;
    tracks: Track[];
  } | null>(null);

  if (!open) return null;

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/import/playlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = (await res.json()) as {
        error?: string;
        playlistName?: string;
        totalFound?: number;
        tracks?: Track[];
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not import playlist.');
      }
      setResult({
        playlistName: data.playlistName || 'Imported Playlist',
        totalFound: data.totalFound || 0,
        tracks: Array.isArray(data.tracks) ? data.tracks : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to import playlist.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import Spotify or YouTube Playlist"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[#2C2C42] bg-[#14141E] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#22D3EE] to-[#8B5CF6] text-white">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Spotify &amp; YouTube Playlist Importer</h2>
              <p className="text-xs text-[#9A9AB0]">
                Paste any public Spotify or YouTube playlist link to match &amp; play in 320kbps audio.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close importer"
            className="rounded-lg p-1.5 text-[#9A9AB0] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleImport(e)} className="mt-5 flex gap-2">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://open.spotify.com/playlist/... or https://youtube.com/playlist?list=..."
            className="flex-1 rounded-xl border border-[#2C2C40] bg-[#0F0F17] px-4 py-3 text-sm text-white placeholder:text-[#6E6E85] focus:border-[#22D3EE] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#8B5CF6] px-5 py-3 text-sm font-medium text-white hover:bg-[#7C3AED] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{loading ? 'Matching…' : 'Import'}</span>
          </button>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-950/35 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-5 space-y-3 rounded-xl border border-[#26263A] bg-[#111119] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222234] pb-3">
              <div>
                <div className="text-sm font-semibold text-white">{result.playlistName}</div>
                <div className="text-xs text-[#9A9AB0]">
                  Matched {result.tracks.length} of {result.totalFound} tracks on JioSaavn
                </div>
              </div>
              {result.tracks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onPlayTracks(result.tracks, result.playlistName);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#22D3EE] px-3.5 py-1.5 text-xs font-semibold text-[#0E0E13]"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Play All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveAsPlaylist(result.playlistName, result.tracks);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E44] bg-[#191926] px-3.5 py-1.5 text-xs font-medium text-white hover:border-[#8B5CF6]"
                  >
                    <ListPlus className="h-3.5 w-3.5 text-[#8B5CF6]" />
                    Save Playlist
                  </button>
                  {onDownloadAll && (
                    <button
                      type="button"
                      onClick={() => {
                        onDownloadAll(result.tracks);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#2E2E44] bg-[#191926] px-3.5 py-1.5 text-xs font-medium text-white hover:border-[#22D3EE]"
                    >
                      <Download className="h-3.5 w-3.5 text-[#22D3EE]" />
                      Download All
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
              {result.tracks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-[#191925]">
                  <Artwork src={t.artworkUrl} alt={t.title} className="h-9 w-9 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-white">{t.title}</div>
                    <div className="truncate text-[11px] text-[#9A9AB0]">{t.artist}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
