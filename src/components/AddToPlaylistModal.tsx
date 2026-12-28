import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { Playlist, Track } from '../types/music';

interface AddToPlaylistModalProps {
  track: Track | null;
  playlists: Playlist[];
  onClose: () => void;
  onAdd: (playlistId: string, track: Track) => void;
  onCreateAndAdd: (name: string, track: Track) => void;
}

export function AddToPlaylistModal({
  track,
  playlists,
  onClose,
  onAdd,
  onCreateAndAdd,
}: AddToPlaylistModalProps) {
  const [newName, setNewName] = useState('');
  if (!track) return null;

  const userPlaylists = playlists.filter((p) => !p.isSystem);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add track to playlist"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#2C2C3F] bg-[#15151C] p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-[#F4F4F7]">Add to playlist</h3>
            <p className="mt-0.5 truncate text-xs text-[#9A9AB0]">{track.title}</p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-lg p-1 text-[#9A9AB0] hover:bg-[#222230] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-48 space-y-1.5 overflow-y-auto">
          {userPlaylists.length === 0 ? (
            <p className="py-2 text-xs text-[#7E7E96]">No personal playlists yet. Create one below.</p>
          ) : (
            userPlaylists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => {
                  onAdd(pl.id, track);
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[#242434] bg-[#191924] px-3.5 py-2.5 text-left text-sm text-[#F4F4F7] transition-colors hover:border-[#8B5CF6]/50 hover:bg-[#201D31]"
              >
                <span className="truncate">{pl.name}</span>
                <span className="ml-2 shrink-0 font-mono text-xs text-[#7E7E96] tabular-nums">
                  {pl.trackCount}
                </span>
              </button>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = newName.trim();
            if (!trimmed) return;
            onCreateAndAdd(trimmed, track);
            setNewName('');
            onClose();
          }}
          className="mt-4 flex gap-2 border-t border-[#242434] pt-4"
        >
          <input
            type="text"
            value={newName}
            maxLength={100}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name"
            aria-label="New playlist name"
            className="flex-1 rounded-lg border border-[#2C2C3F] bg-[#0F0F16] px-3 py-2 text-xs text-[#F4F4F7] focus:border-[#8B5CF6] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-[#8B5CF6] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>
      </div>
    </div>
  );
}
