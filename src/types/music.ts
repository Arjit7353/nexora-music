export type SourceProviderId =
  | 'local'
  | 'radio'
  | 'jiosaavn'
  | 'audius'
  | 'archive'
  | 'jamendo'
  | 'youtube'
  | 'licensed'
  | 'future';

export type MediaKind = 'audio' | 'video';

export type SearchFilter = 'all' | 'songs' | 'artists' | 'albums' | 'videos' | 'playlists';

export type RepeatMode = 'off' | 'all' | 'one';

export type EqualizerPresetId =
  | 'flat'
  | 'bass-boost'
  | 'pop'
  | 'rock'
  | 'classical'
  | 'jazz'
  | 'vocal'
  | 'custom';

export interface TrackMetadata {
  genre?: string;
  year?: number;
  bpm?: number;
  key?: string;
  fileSize?: number;
  mimeType?: string;
  format?: string;
  lyrics?: string;
  lyricsLicensed?: boolean;
  attribution?: string;
  channelTitle?: string;
  description?: string;
  isDemoSynth?: boolean;
  synthMood?: 'horizon' | 'obsidian' | 'velvet' | 'nordic' | 'solar';
  isLive?: boolean;
  country?: string;
  countryCode?: string;
  language?: string;
  bitrate?: number;
  codec?: string;
  votes?: number;
  stationUrl?: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  duration: number; // seconds
  sourceProvider: SourceProviderId;
  sourceId: string;
  playbackUrl?: string; // only when authorized or local blob URL
  mediaKind: MediaKind;
  licenseType: string;
  isDownloadable: boolean;
  supportsBackgroundPlayback: boolean;
  supportsEqualizer: boolean;
  metadata?: TrackMetadata;
  addedAt?: string;
  playCount?: number;
}

export interface Artist {
  id: string;
  name: string;
  artworkUrl: string;
  genre: string;
  bio: string;
  sourceProvider: SourceProviderId;
  trackCount?: number;
}

export interface Album {
  id: string;
  title: string;
  artist: string;
  artworkUrl: string;
  year: number;
  genre: string;
  sourceProvider: SourceProviderId;
  trackIds: string[];
  licenseType: string;
}

export interface Playlist {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  artworkUrl?: string;
  trackCount: number;
  createdAt: string;
  updatedAt: string;
  isSystem?: boolean;
  synced?: boolean;
}

export interface PlaylistTrack {
  id: string;
  playlistId: string;
  trackId: string;
  position: number;
  addedAt: string;
  trackSnapshot: Pick<
    Track,
    | 'id'
    | 'title'
    | 'artist'
    | 'album'
    | 'artworkUrl'
    | 'duration'
    | 'sourceProvider'
    | 'sourceId'
    | 'mediaKind'
    | 'licenseType'
    | 'isDownloadable'
    | 'supportsBackgroundPlayback'
    | 'supportsEqualizer'
  >;
}

export interface PlaybackHistoryItem {
  id: string;
  trackId: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  duration: number;
  sourceProvider: SourceProviderId;
  sourceId: string;
  mediaKind: MediaKind;
  playedAt: string;
}

export interface FavoriteItem {
  id: string;
  trackId: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  duration: number;
  sourceProvider: SourceProviderId;
  sourceId: string;
  mediaKind: MediaKind;
  addedAt: string;
}

export interface ProviderInfo {
  id: SourceProviderId;
  name: string;
  description: string;
  configured: boolean;
  status: 'active' | 'unconfigured' | 'error';
  attribution: string;
  licenseSummary: string;
  supportsAudio: boolean;
  supportsVideo: boolean;
  supportsBackgroundPlayback: boolean;
  supportsEqualizer: boolean;
  supportsOfflineDownload: boolean;
  configHint?: string;
  errorMessage?: string;
}

export interface DeviceInfo {
  id: string;
  name: string;
  platform: 'web' | 'pwa' | 'android' | 'windows';
  lastActiveAt: string;
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  email?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserSettings {
  audioQuality: 'auto' | 'high' | 'standard';
  playbackSpeed: number;
  equalizerEnabled: boolean;
  equalizerPreset: EqualizerPresetId;
  equalizerBands: number[]; // 5-band gain in dB [-12, +12]
  crossfadeSeconds: number;
  privacyAnalyticsOptOut: boolean;
  resumeOnStartup: boolean;
  sleepTimerMinutes: number | null;
}

export interface EqualizerBandSpec {
  frequency: number;
  label: string;
  type: 'lowshelf' | 'peaking' | 'highshelf';
}

export interface ProviderSearchResponse {
  query: string;
  filter: SearchFilter;
  tracks: Track[];
  videos: Track[];
  artists: Artist[];
  albums: Album[];
  providers: ProviderInfo[];
  warnings: {
    providerId: SourceProviderId;
    message: string;
  }[];
}

export type AppRoute =
  | 'home'
  | 'explore'
  | 'radio'
  | 'search'
  | 'library'
  | 'playlists'
  | 'playlist-detail'
  | 'curated-playlist'
  | 'album-detail'
  | 'artist-detail'
  | 'downloads'
  | 'video-player'
  | 'settings'
  | 'profile';

export type MoodFilterId =
  | 'for-you'
  | 'hindi'
  | 'chill'
  | 'energize'
  | 'romantic'
  | 'focus'
  | 'workout'
  | 'party'
  | 'retro';

export type LanguageFilterId =
  | 'all'
  | 'english'
  | 'hindi'
  | 'punjabi'
  | 'bhojpuri'
  | 'haryanvi'
  | 'south';

export interface CuratedPlaylist {
  id: string;
  sourceId: string;
  title: string;
  description: string;
  creator: string;
  artworkUrl: string;
  trackCount?: number;
  playCount?: number;
  sourceProvider: SourceProviderId;
  moodTag?: string;
}

export interface HomeDiscoverFeed {
  mood: MoodFilterId;
  language?: LanguageFilterId;
  seed?: string;
  trendingPlaylists: CuratedPlaylist[];
  moodPlaylists: CuratedPlaylist[];
  quickPicks: Track[];
  indiaPicks: Track[];
  englishPicks?: Track[];
  punjabiPicks?: Track[];
  bhojpuriPicks?: Track[];
  haryanviPicks?: Track[];
  southPicks?: Track[];
  seedTracks: Track[];
  liveRadioIndia: Track[];
  liveRadioGlobal: Track[];
  generatedAt: string;
}
