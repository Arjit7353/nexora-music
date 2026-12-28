import { useState } from 'react';
import { ArrowLeft, Play, Plus, Trash2 } from 'lucide-react';
import type { Playlist, Track } from '../../types/music';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';

interface PlaylistsViewProps {
  playlists: Playlist[];
  selectedPlaylist: Playlist | null;
  selectedTracks: Track[];
  favoriteIds: Set<string>;
  currentTrackId?: string;
  isPlaying: boolean;
  onCreatePlaylist: (name: string, description: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onSelectPlaylist: (playlist: Playlist | null) => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onToggleFavorite: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
}

export function PlaylistsView({
  playlists,
  selectedPlaylist,
  selectedTracks,
  favoriteIds,
  currentTrackId,
  isPlaying,
  onCreatePlaylist,
  onDeletePlaylist,
  onSelectPlaylist,
  onPlayTrack,
  onToggleFavorite,
  onAddToQueue,
  onRemoveTrackFromPlaylist,
}: PlaylistsViewProps) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const submitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed, desc.trim());
    setName('');
    setDesc('');
    setShowCreate(false);
  };

  if (selectedPlaylist) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectPlaylist(null)}
          className="inline-flex items-center gap-1.5 text-sm text-[#9A9AB0] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to playlists
        </button>

        <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
          <Artwork
            src={selectedPlaylist.artworkUrl || selectedTracks[0]?.artworkUrl}
            alt={selectedPlaylist.name}
            className="h-40 w-40 shrink-0"
            rounded="rounded-2xl"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[#22D3EE]">
              {selectedPlaylist.isSystem ? 'Featured playlist' : 'Personal playlist'}
              {selectedPlaylist.synced ? ' · Synced' : ''}
            </p>
            <h1 className="mt-1 text-3xl font-semibold text-[#F4F4F7]">
              {selectedPlaylist.name}
            </h1>
            {selectedPlaylist.description && (
              <p className="mt-2 max-w-xl text-sm text-[#9A9AB0]">
                {selectedPlaylist.description}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {selectedTracks.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPlayTrack(selectedTracks[0], selectedTracks)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#7C3AED]"
                >
                  <Play className="h-4 w-4 fill-white" />
                  Play all
                </button>
              )}
              {!selectedPlaylist.isSystem && (
                <button
                  type="button"
                  onClick={() => {
                    onDeletePlaylist(selectedPlaylist.id);
                    onSelectPlaylist(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-950/20 px-4 py-2.5 text-sm font-medium text-red-200 hover:bg-red-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete playlist
                </button>
              )}
            </div>
          </div>
        </div>

        {selectedTracks.length === 0 ? (
          <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-10 text-center text-sm text-[#9A9AB0]">
            This playlist is empty. Click the + icon on any track to add it here.
          </div>
        ) : (
          <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
            {selectedTracks.map((track, idx) => (
              <TrackRow
                key={`${track.id}-${idx}`}
                track={track}
                index={idx}
                isCurrent={currentTrackId === track.id}
                isPlaying={isPlaying}
                isFavorite={favoriteIds.has(track.id)}
                onPlay={() => onPlayTrack(track, selectedTracks)}
                onToggleFavorite={() => onToggleFavorite(track)}
                onAddToQueue={() => onAddToQueue(track)}
                onDelete={
                  !selectedPlaylist.isSystem
                    ? () => onRemoveTrackFromPlaylist(selectedPlaylist.id, track.id)
                    : undefined
                }
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F4F4F7] sm:text-3xl">Playlists</h1>
          <p className="mt-1 text-sm text-[#9A9AB0]">
            Stored offline in IndexedDB and synced to Cloud Firestore when signed in.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          New Playlist
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={submitCreate}
          className="space-y-3 rounded-2xl border border-[#2A2A3B] bg-[#15151C] p-5"
        >
          <div>
            <label htmlFor="pl-name" className="block text-xs font-medium text-[#C7C7D6]">
              Playlist name
            </label>
            <input
              id="pl-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Late Evening Focus"
              className="mt-1.5 w-full rounded-lg border border-[#2C2C3F] bg-[#0F0F16] px-3 py-2 text-sm text-[#F4F4F7] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="pl-desc" className="block text-xs font-medium text-[#C7C7D6]">
              Description (optional)
            </label>
            <input
              id="pl-desc"
              type="text"
              maxLength={400}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Mood, genre, or notes"
              className="mt-1.5 w-full rounded-lg border border-[#2C2C3F] bg-[#0F0F16] px-3 py-2 text-sm text-[#F4F4F7] focus:border-[#8B5CF6] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-[#2C2C3F] px-4 py-2 text-xs font-medium text-[#C7C7D6] hover:bg-[#222230]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white hover:bg-[#7C3AED]"
            >
              Create
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {playlists.map((pl) => (
          <button
            key={pl.id}
            type="button"
            onClick={() => onSelectPlaylist(pl)}
            className="group flex flex-col rounded-2xl border border-[#232333] bg-[#15151C] p-4 text-left transition-colors hover:bg-[#1C1C27]"
          >
            <Artwork
              src={pl.artworkUrl}
              alt={pl.name}
              className="aspect-square w-full"
              rounded="rounded-xl"
            />
            <div className="mt-3 truncate text-base font-semibold text-[#F4F4F7]">
              {pl.name}
            </div>
            <div className="mt-1 line-clamp-1 text-xs text-[#9A9AB0]">
              {pl.description || 'Custom playlist'}
            </div>
            <div className="mt-2 text-xs text-[#7E7E96] tabular-nums">
              {pl.trackCount} tracks · {pl.isSystem ? 'Featured' : pl.synced ? 'Cloud synced' : 'Local'}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
