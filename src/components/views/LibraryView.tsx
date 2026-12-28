import { useEffect, useState } from 'react';
import { HardDrive, Play, Search, Shuffle, Upload, WifiOff } from 'lucide-react';
import type { PlaybackHistoryItem, Track } from '../../types/music';
import { formatFileSize, sortTracks } from '../../utils/audioLogic';
import { SUPPORTED_AUDIO_ACCEPT } from '../../utils/audioMetadata';
import { getOfflineStorageEstimate } from '../../utils/offlineDownloads';
import { TrackRow } from '../TrackRow';

interface LibraryViewProps {
  mode: 'library' | 'downloads';
  localTracks: Track[];
  allTracks: Track[];
  favoriteIds: Set<string>;
  history: PlaybackHistoryItem[];
  currentTrackId?: string;
  isPlaying: boolean;
  importNotice?: string | null;
  onImportFiles: (files: FileList | null) => void;
  onPlayTrack: (track: Track, queue?: Track[]) => void;
  onToggleFavorite: (track: Track) => void;
  onExportTrack?: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onOpenPlaylistModal: (track: Track) => void;
  onDeleteLocalTrack: (trackId: string) => void;
  onClearHistory: () => void;
}

type LibraryTab = 'local' | 'favorites' | 'history';

export function LibraryView({
  mode,
  localTracks,
  allTracks,
  favoriteIds,
  history,
  currentTrackId,
  isPlaying,
  importNotice,
  onImportFiles,
  onPlayTrack,
  onToggleFavorite,
  onExportTrack,
  onAddToQueue,
  onOpenPlaylistModal,
  onDeleteLocalTrack,
  onClearHistory,
}: LibraryViewProps) {
  const [tab, setTab] = useState<LibraryTab>('local');
  const [filterQuery, setFilterQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'artist' | 'album' | 'duration'>('recent');
  const [quota, setQuota] = useState<{ usedBytes: number; quotaBytes: number } | null>(null);

  useEffect(() => {
    void getOfflineStorageEstimate().then(setQuota);
  }, [localTracks.length]);

  const savedOfflineTracks = localTracks.filter((t) => !t.metadata?.isDemoSynth);

  const sourceList =
    tab === 'local'
      ? mode === 'downloads'
        ? savedOfflineTracks
        : localTracks
      : tab === 'favorites'
      ? allTracks.filter((t) => favoriteIds.has(t.id))
      : [];

  const q = filterQuery.trim().toLowerCase();
  const filteredTracks = sortTracks(
    q
      ? sourceList.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q) ||
            t.album.toLowerCase().includes(q)
        )
      : sourceList,
    sortBy
  );

  const totalBytes = savedOfflineTracks.reduce(
    (sum, t) => sum + (t.metadata?.fileSize ?? 0),
    0
  );
  const quotaPct =
    quota && quota.quotaBytes > 0
      ? Math.min(100, Math.max(1, (quota.usedBytes / quota.quotaBytes) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F4F4F7] sm:text-3xl">
            {mode === 'downloads' ? 'Offline Downloads & Vault' : 'Your Library'}
          </h1>
          <p className="mt-1 text-sm text-[#9A9AB0]">
            {mode === 'downloads'
              ? 'Songs downloaded from Audius/Internet Archive or imported from your device — instant 0ms playback even without internet.'
              : 'Manage downloaded offline songs, personal audio files, favorites, and listening history.'}
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#8B5CF6] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#7C3AED] whitespace-nowrap shrink-0">
          <Upload className="h-4 w-4" />
          <span>Import Audio</span>
          <input
            type="file"
            multiple
            accept={SUPPORTED_AUDIO_ACCEPT}
            onChange={(e) => {
              onImportFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>
      </div>

      {importNotice && (
        <div role="status" className="rounded-xl border border-[#22D3EE]/35 bg-[#122026] px-4 py-3 text-sm text-[#CCF2F8]">
          {importNotice}
        </div>
      )}

      {/* Offline Storage Hub Card */}
      <div className="rounded-2xl border border-[#252538] bg-gradient-to-r from-[#141724] via-[#14141D] to-[#111C24] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#22D3EE]/12 text-[#22D3EE]">
              {mode === 'downloads' ? <WifiOff className="h-5 w-5" /> : <HardDrive className="h-5 w-5" />}
            </div>
            <div>
              <div className="text-sm font-semibold text-[#F4F4F7] tabular-nums">
                {savedOfflineTracks.length} offline {savedOfflineTracks.length === 1 ? 'track' : 'tracks'} · {formatFileSize(totalBytes)}
              </div>
              <div className="text-xs text-[#9A9AB0]">
                {quota && quota.quotaBytes > 0
                  ? `Browser vault: ${formatFileSize(quota.usedBytes)} used of ${formatFileSize(quota.quotaBytes)}`
                  : 'Stored locally in browser IndexedDB · works offline'}
              </div>
            </div>
          </div>

          {savedOfflineTracks.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onPlayTrack(savedOfflineTracks[0], savedOfflineTracks)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#22D3EE] px-4 py-2 text-xs font-semibold text-[#0A1318] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5 fill-[#0A1318]" />
                Play Offline
              </button>
              <button
                type="button"
                onClick={() => {
                  const shuffled = [...savedOfflineTracks].sort(() => Math.random() - 0.5);
                  onPlayTrack(shuffled[0], shuffled);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#E4E4EC] hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle
              </button>
            </div>
          )}
        </div>

        {quota && quota.quotaBytes > 0 && (
          <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#222234]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE]"
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        )}
      </div>

      {mode === 'library' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1" role="tablist">
            {(
              [
                { id: 'local', label: `All Offline (${localTracks.length})` },
                { id: 'favorites', label: `Favorites (${favoriteIds.size})` },
                { id: 'history', label: `History (${history.length})` },
              ] as Array<{ id: LibraryTab; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'bg-[#201D31] text-white'
                    : 'text-[#9A9AB0] hover:bg-[#191924] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab !== 'history' ? (
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6E85]" />
                <input
                  type="search"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="Filter library..."
                  aria-label="Filter library"
                  className="w-44 rounded-lg border border-[#2A2A3B] bg-[#15151C] py-1.5 pl-8 pr-3 text-xs text-[#F4F4F7] placeholder:text-[#6E6E85] sm:w-56"
                />
              </div>
              <select
                aria-label="Sort tracks"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="rounded-lg border border-[#2A2A3B] bg-[#15151C] px-2.5 py-1.5 text-xs text-[#F4F4F7]"
              >
                <option value="recent">Recent</option>
                <option value="title">Title</option>
                <option value="artist">Artist</option>
                <option value="album">Album</option>
                <option value="duration">Duration</option>
              </select>
            </div>
          ) : (
            history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="text-xs text-[#9A9AB0] hover:text-white"
              >
                Clear history
              </button>
            )
          )}
        </div>
      )}

      {tab === 'history' && mode === 'library' ? (
        history.length === 0 ? (
          <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-10 text-center text-sm text-[#9A9AB0]">
            Tracks you play will appear here for quick replay and optional cloud sync.
          </div>
        ) : (
          <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
            {history.map((item, idx) => {
              const matched = allTracks.find((t) => t.id === item.trackId);
              if (!matched) {
                return (
                  <div key={`${item.id}-${idx}`} className="flex items-center justify-between px-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[#C7C7D6]">{item.title}</div>
                      <div className="truncate text-xs text-[#7E7E96]">
                        {item.artist} · {item.sourceProvider}
                      </div>
                    </div>
                    <span className="text-xs text-[#6E6E85]">Stream only</span>
                  </div>
                );
              }
              return (
                <TrackRow
                  key={`${item.id}-${idx}`}
                  track={matched}
                  index={idx}
                  isCurrent={currentTrackId === matched.id}
                  isPlaying={isPlaying}
                  isFavorite={favoriteIds.has(matched.id)}
                  onPlay={() => onPlayTrack(matched, allTracks)}
                  onToggleFavorite={() => onToggleFavorite(matched)}
                  onAddToQueue={() => onAddToQueue(matched)}
                  onAddToPlaylist={() => onOpenPlaylistModal(matched)}
                />
              );
            })}
          </div>
        )
      ) : filteredTracks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2C2C3F] bg-[#14141C] p-10 text-center">
          <p className="text-base font-medium text-[#F4F4F7]">
            {mode === 'downloads'
              ? 'No offline downloads yet'
              : tab === 'favorites'
              ? 'No favorite tracks saved yet'
              : 'No matching tracks'}
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[#9A9AB0]">
            {mode === 'downloads'
              ? 'Tap the download icon on any Audius song, Internet Archive item, or curated playlist — or import your own MP3, FLAC, WAV, or M4A files above.'
              : 'Use the Import Audio button above to add personal audio files.'}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#232333] bg-[#14141C] p-2">
          {filteredTracks.map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              index={idx}
              isCurrent={currentTrackId === track.id}
              isPlaying={isPlaying}
              isFavorite={favoriteIds.has(track.id)}
              onPlay={() => onPlayTrack(track, filteredTracks)}
              onToggleFavorite={() => onToggleFavorite(track)}
              onExport={
                onExportTrack && track.sourceProvider === 'local' && !track.metadata?.isDemoSynth
                  ? () => onExportTrack(track)
                  : undefined
              }
              onAddToQueue={() => onAddToQueue(track)}
              onAddToPlaylist={() => onOpenPlaylistModal(track)}
              onDelete={
                track.sourceProvider === 'local' && !track.metadata?.isDemoSynth
                  ? () => onDeleteLocalTrack(track.id)
                  : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
