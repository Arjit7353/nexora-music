import { ArrowLeft, Play } from 'lucide-react';
import type { Album, Artist, Track } from '../../types/music';
import { Artwork } from '../Artwork';
import { TrackRow } from '../TrackRow';

interface AlbumDetailProps {
  album: Album;
  tracks: Track[];
  favoriteIds: Set<string>;
  currentTrackId?: string;
  isPlaying: boolean;
  onBack: () => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onToggleFavorite: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenPlaylistModal: (track: Track) => void;
}

export function AlbumDetailView({
  album,
  tracks,
  favoriteIds,
  currentTrackId,
  isPlaying,
  onBack,
  onPlayTrack,
  onToggleFavorite,
  onAddToQueue,
  onOpenPlaylistModal,
}: AlbumDetailProps) {
  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-[#9A9AB0] hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
        <Artwork src={album.artworkUrl} alt={album.title} className="h-44 w-44" rounded="rounded-2xl" />
        <div>
          <p className="text-xs text-[#22D3EE]">Album · {album.genre}</p>
          <h1 className="mt-1 text-3xl font-semibold text-[#F4F4F7]">{album.title}</h1>
          <p className="mt-1 text-sm text-[#9A9AB0]">
            {album.artist} · {album.year} · {tracks.length} tracks
          </p>
          <p className="mt-1 text-xs text-[#6E6E85]">{album.licenseType}</p>
          {tracks.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayTrack(tracks[0], tracks)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#7C3AED]"
            >
              <Play className="h-4 w-4 fill-white" />
              Play Album
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
        {tracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            index={idx}
            isCurrent={currentTrackId === track.id}
            isPlaying={isPlaying}
            isFavorite={favoriteIds.has(track.id)}
            onPlay={() => onPlayTrack(track, tracks)}
            onToggleFavorite={() => onToggleFavorite(track)}
            onAddToQueue={() => onAddToQueue(track)}
            onAddToPlaylist={() => onOpenPlaylistModal(track)}
          />
        ))}
      </div>
    </div>
  );
}

interface ArtistDetailProps {
  artist: Artist;
  tracks: Track[];
  favoriteIds: Set<string>;
  currentTrackId?: string;
  isPlaying: boolean;
  onBack: () => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onToggleFavorite: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenPlaylistModal: (track: Track) => void;
}

export function ArtistDetailView({
  artist,
  tracks,
  favoriteIds,
  currentTrackId,
  isPlaying,
  onBack,
  onPlayTrack,
  onToggleFavorite,
  onAddToQueue,
  onOpenPlaylistModal,
}: ArtistDetailProps) {
  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-[#9A9AB0] hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <Artwork src={artist.artworkUrl} alt={artist.name} className="h-36 w-36" rounded="rounded-full" />
        <div>
          <p className="text-xs text-[#22D3EE]">Artist · {artist.genre}</p>
          <h1 className="mt-1 text-3xl font-semibold text-[#F4F4F7]">{artist.name}</h1>
          <p className="mt-2 max-w-xl text-sm text-[#9A9AB0]">{artist.bio}</p>
          {tracks.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayTrack(tracks[0], tracks)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#7C3AED]"
            >
              <Play className="h-4 w-4 fill-white" />
              Play Artist
            </button>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
        {tracks.map((track, idx) => (
          <TrackRow
            key={track.id}
            track={track}
            index={idx}
            isCurrent={currentTrackId === track.id}
            isPlaying={isPlaying}
            isFavorite={favoriteIds.has(track.id)}
            onPlay={() => onPlayTrack(track, tracks)}
            onToggleFavorite={() => onToggleFavorite(track)}
            onAddToQueue={() => onAddToQueue(track)}
            onAddToPlaylist={() => onOpenPlaylistModal(track)}
          />
        ))}
      </div>
    </div>
  );
}
