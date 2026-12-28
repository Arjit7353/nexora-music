import { useCallback, useEffect, useRef, useState } from 'react';
import type { EqualizerPresetId, RepeatMode, Track } from '../types/music';
import {
  canUseBackgroundAudio,
  canUseEqualizer,
  clampGain,
  clampPlaybackSpeed,
  clampVolume,
  cycleRepeatMode,
  EQ_BANDS,
  EQ_PRESETS,
  getNextTrackIndex,
  getPreviousTrackIndex,
} from '../utils/audioLogic';
import { getOrSynthesizeMoodAudio } from '../utils/synthAudio';
import { saveResumeState } from '../utils/indexedDb';

export type DspVibeMode = 'normal' | 'slowed-reverb' | 'nightcore' | 'bass-warmth' | 'spatial';
export type AmbientSoundMode = 'off' | 'rain' | 'vinyl';

export interface AudioEngineOptions {
  initialEqEnabled: boolean;
  initialEqPreset: EqualizerPresetId;
  initialEqBands: number[];
  initialPlaybackSpeed: number;
  offlineUrlMap?: Record<string, string>;
  onTrackPlayed?: (track: Track) => void;
  onTrackComplete?: (track: Track) => void;
  onEarlySkip?: (track: Track) => void;
  onQueueExhausted?: (lastTrack: Track) => Promise<Track[]> | Track[];
  onEqChange?: (enabled: boolean, preset: EqualizerPresetId, bands: number[]) => void;
  onSpeedChange?: (speed: number) => void;
}

const MAX_CONSECUTIVE_ERRORS = 3;

export function useAudioEngine(options: AudioEngineOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sleepIntervalRef = useRef<number | null>(null);
  const lastResumeSaveRef = useRef<number>(0);
  const consecutiveErrorsRef = useRef<number>(0);
  const autoSkipTimerRef = useRef<number | null>(null);
  const loadRequestIdRef = useRef<number>(0);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const completedIdsThisSessionRef = useRef<Set<string>>(new Set());

  const [queue, setQueue] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [playbackSpeed, setPlaybackSpeedState] = useState(
    clampPlaybackSpeed(options.initialPlaybackSpeed)
  );
  const [eqEnabled, setEqEnabledState] = useState(options.initialEqEnabled);
  const [eqPreset, setEqPresetState] = useState<EqualizerPresetId>(options.initialEqPreset);
  const [eqBands, setEqBandsState] = useState<number[]>(options.initialEqBands);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [sleepOnTrackEnd, setSleepOnTrackEndState] = useState(false);
  const sleepOnTrackEndRef = useRef(false);
  const [dspMode, setDspModeState] = useState<DspVibeMode>('normal');
  const [ambientMode, setAmbientModeState] = useState<AmbientSoundMode>('off');
  const ambientCtxRef = useRef<AudioContext | null>(null);
  const [autoPlayEnabled, setAutoPlayEnabledState] = useState(true);
  const autoPlayRef = useRef(true);
  const onQueueExhaustedRef = useRef(options.onQueueExhausted);
  onQueueExhaustedRef.current = options.onQueueExhausted;
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [activeEqStatus, setActiveEqStatus] = useState<'active' | 'bypassed-source' | 'off'>('off');

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  const queueRef = useRef(queue);
  const indexRef = useRef(currentIndex);
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeatMode);
  const currentTrackRef = useRef(currentTrack);
  const onTrackPlayedRef = useRef(options.onTrackPlayed);
  const onTrackCompleteRef = useRef(options.onTrackComplete);
  const onEarlySkipRef = useRef(options.onEarlySkip);
  const offlineUrlMapRef = useRef<Record<string, string>>(options.offlineUrlMap ?? {});
  const scheduleAutoSkipRef = useRef<(reason: string) => void>(() => undefined);

  queueRef.current = queue;
  indexRef.current = currentIndex;
  shuffleRef.current = shuffle;
  repeatRef.current = repeatMode;
  currentTrackRef.current = currentTrack;
  onTrackPlayedRef.current = options.onTrackPlayed;
  onTrackCompleteRef.current = options.onTrackComplete;
  onEarlySkipRef.current = options.onEarlySkip;
  offlineUrlMapRef.current = options.offlineUrlMap ?? {};

  // Initialize single persistent HTMLAudioElement
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = volume;
    audioRef.current = audio;

    const handleTime = () => {
      const t = audio.currentTime || 0;
      setCurrentTime(t);
      const now = Date.now();
      const tr = currentTrackRef.current;
      if (tr && tr.mediaKind === 'audio' && !tr.metadata?.isLive && now - lastResumeSaveRef.current > 5000) {
        lastResumeSaveRef.current = now;
        void saveResumeState({ trackId: tr.id, position: t });
      }
      if (
        tr &&
        !tr.metadata?.isLive &&
        audio.duration > 20 &&
        t / audio.duration >= 0.6 &&
        !completedIdsThisSessionRef.current.has(tr.id)
      ) {
        completedIdsThisSessionRef.current.add(tr.id);
        onTrackCompleteRef.current?.(tr);
      }
    };
    const handleMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const handlePlay = () => {
      consecutiveErrorsRef.current = 0;
      setIsPlaying(true);
      setIsBuffering(false);
      setPlaybackError(null);
    };
    const handlePause = () => setIsPlaying(false);
    const handleWaiting = () => setIsBuffering(true);
    const handleCanPlay = () => setIsBuffering(false);
    const handleError = () => {
      if (!audio.getAttribute('src')) return;
      setIsBuffering(false);
      setIsPlaying(false);
      const isLive = currentTrackRef.current?.sourceProvider === 'radio' || currentTrackRef.current?.metadata?.isLive;
      scheduleAutoSkipRef.current(
        isLive
          ? 'Live FM stream unreachable — trying next station…'
          : 'Stream unavailable — skipping to next track…'
      );
    };
    const handleEnded = () => {
      const endedTrack = currentTrackRef.current;
      if (endedTrack && !endedTrack.metadata?.isLive && !completedIdsThisSessionRef.current.has(endedTrack.id)) {
        completedIdsThisSessionRef.current.add(endedTrack.id);
        onTrackCompleteRef.current?.(endedTrack);
      }
      if (sleepOnTrackEndRef.current) {
        sleepOnTrackEndRef.current = false;
        setSleepOnTrackEndState(false);
        setIsPlaying(false);
        return;
      }
      const nextIdx = getNextTrackIndex({
        queueLength: queueRef.current.length,
        currentIndex: indexRef.current,
        repeatMode: repeatRef.current,
        shuffle: shuffleRef.current,
        manualSkip: false,
      });
      if (nextIdx >= 0) {
        void loadAndPlayIndex(nextIdx, true);
      } else if (autoPlayRef.current && endedTrack && onQueueExhaustedRef.current) {
        void Promise.resolve(onQueueExhaustedRef.current(endedTrack)).then((more) => {
          if (Array.isArray(more) && more.length > 0) {
            const startIdx = queueRef.current.length;
            const nextQueue = [...queueRef.current, ...more];
            queueRef.current = nextQueue;
            setQueue(nextQueue);
            void loadAndPlayIndex(startIdx, true);
          } else {
            setIsPlaying(false);
          }
        });
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', handleTime);
    audio.addEventListener('loadedmetadata', handleMeta);
    audio.addEventListener('durationchange', handleMeta);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('error', handleError);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', handleTime);
      audio.removeEventListener('loadedmetadata', handleMeta);
      audio.removeEventListener('durationchange', handleMeta);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('ended', handleEnded);
      if (autoSkipTimerRef.current) {
        window.clearTimeout(autoSkipTimerRef.current);
        autoSkipTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => undefined);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ensureWebAudioChain = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const source = ctx.createMediaElementSource(audio);
      const filters = EQ_BANDS.map((band) => {
        const f = ctx.createBiquadFilter();
        f.type = band.type;
        f.frequency.value = band.frequency;
        f.Q.value = 1.1;
        f.gain.value = 0;
        return f;
      });
      source.connect(filters[0]);
      for (let i = 0; i < filters.length - 1; i++) {
        filters[i].connect(filters[i + 1]);
      }
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      filters[filters.length - 1].connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      filtersRef.current = filters;
      analyserRef.current = analyser;
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => undefined);
    }
  }, []);

  const applyEqGains = useCallback(
    (enabled: boolean, bands: number[], track: Track | null) => {
      if (!track || !canUseEqualizer(track)) {
        filtersRef.current.forEach((f) => {
          f.gain.value = 0;
        });
        setActiveEqStatus(track ? 'bypassed-source' : 'off');
        return;
      }
      if (!enabled) {
        filtersRef.current.forEach((f) => {
          f.gain.value = 0;
        });
        setActiveEqStatus('off');
        return;
      }
      filtersRef.current.forEach((f, idx) => {
        f.gain.value = clampGain(bands[idx] ?? 0);
      });
      setActiveEqStatus('active');
    },
    []
  );

  const resolvePlayableUrl = useCallback((track: Track): string | null => {
    if (track.mediaKind === 'video' || track.sourceProvider === 'youtube') {
      return null; // Never extract or route YouTube through HTMLAudioElement
    }
    // Instant offline-first playback: prefer local IndexedDB blob URL if downloaded
    const offlineKey = `${track.sourceProvider}_${track.sourceId}`;
    const localBlobUrl = offlineUrlMapRef.current[track.id] || offlineUrlMapRef.current[offlineKey];
    if (localBlobUrl) return localBlobUrl;
    if (track.playbackUrl) return track.playbackUrl;
    if (track.sourceProvider === 'audius' && track.sourceId && /^[a-zA-Z0-9]+$/.test(track.sourceId)) {
      return `https://api.audius.co/v1/tracks/${encodeURIComponent(track.sourceId)}/stream?app_name=NEXORA_MUSIC`;
    }
    if (track.metadata?.isDemoSynth && track.metadata.synthMood) {
      return getOrSynthesizeMoodAudio(track.metadata.synthMood).url;
    }
    return null;
  }, []);

  // Fast-play warm preloader: pre-buffers the next non-live track silently in the background
  useEffect(() => {
    if (currentIndex < 0 || queue.length <= 1) return;
    const nextIdx = getNextTrackIndex({
      queueLength: queue.length,
      currentIndex,
      repeatMode,
      shuffle,
      manualSkip: false,
    });
    if (nextIdx < 0 || nextIdx === currentIndex) return;
    const nextTrackItem = queue[nextIdx];
    if (
      !nextTrackItem ||
      nextTrackItem.mediaKind !== 'audio' ||
      nextTrackItem.sourceProvider === 'radio' ||
      nextTrackItem.metadata?.isLive
    ) {
      return;
    }
    const nextUrl = resolvePlayableUrl(nextTrackItem);
    if (!nextUrl || nextUrl.startsWith('blob:')) return; // Offline blobs are already 0ms local!
    const timer = window.setTimeout(() => {
      if (!preloadAudioRef.current) {
        preloadAudioRef.current = new Audio();
        preloadAudioRef.current.preload = 'auto';
        preloadAudioRef.current.muted = true;
      }
      if (preloadAudioRef.current.src !== nextUrl) {
        preloadAudioRef.current.src = nextUrl;
        preloadAudioRef.current.load();
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [currentIndex, queue, repeatMode, resolvePlayableUrl, shuffle]);

  const loadAndPlayIndex = useCallback(
    async (index: number, autoPlay: boolean, seekTo = 0) => {
      const list = queueRef.current;
      const track = list[index];
      const audio = audioRef.current;
      if (!track || !audio) return;

      setPlaybackError(null);
      setCurrentIndex(index);

      if (track.mediaKind === 'video' || track.sourceProvider === 'youtube') {
        audio.pause();
        setIsPlaying(false);
        setActiveEqStatus('bypassed-source');
        return;
      }

      const url = resolvePlayableUrl(track);
      if (!url) {
        audio.pause();
        setIsPlaying(false);
        setPlaybackError('This track has no authorized playable audio stream on this device.');
        return;
      }

      // Connect Web Audio pipeline only for local/blob/demo tracks that support EQ safely
      if (canUseEqualizer(track) && (url.startsWith('blob:') || url.startsWith('/'))) {
        ensureWebAudioChain();
      }
      applyEqGains(eqEnabled, eqBands, track);

      const isLive = Boolean(track.metadata?.isLive || track.sourceProvider === 'radio');
      audio.preload = isLive ? 'none' : 'metadata';
      audio.src = url;
      audio.playbackRate = isLive ? 1 : playbackSpeed;
      audio.volume = isMuted ? 0 : volume;
      setDuration(isLive ? 0 : track.duration || 0);
      setCurrentTime(isLive ? 0 : seekTo);

      if (seekTo > 0) {
        audio.addEventListener(
          'loadedmetadata',
          () => {
            audio.currentTime = Math.min(seekTo, audio.duration || seekTo);
          },
          { once: true }
        );
      }

      const reqId = ++loadRequestIdRef.current;
      if (autoSkipTimerRef.current) {
        window.clearTimeout(autoSkipTimerRef.current);
        autoSkipTimerRef.current = null;
      }

      if (autoPlay) {
        try {
          setIsBuffering(true);
          await audio.play();
          if (reqId !== loadRequestIdRef.current) return;
          consecutiveErrorsRef.current = 0;
          onTrackPlayedRef.current?.(track);
        } catch (err) {
          if (reqId !== loadRequestIdRef.current) return;
          if (err instanceof Error && err.name === 'AbortError') return;
          setIsBuffering(false);
          setIsPlaying(false);
          if (err instanceof Error && err.name === 'NotAllowedError') {
            setPlaybackError('Playback requires a direct tap/click in this browser.');
          } else {
            const isLive = Boolean(track.metadata?.isLive || track.sourceProvider === 'radio');
            scheduleAutoSkipRef.current(
              isLive
                ? 'Live FM stream unreachable — trying next station…'
                : 'Stream unavailable — skipping to next track…'
            );
          }
        }
      }
    },
    [applyEqGains, ensureWebAudioChain, eqBands, eqEnabled, isMuted, playbackSpeed, resolvePlayableUrl, volume]
  );

  useEffect(() => {
    scheduleAutoSkipRef.current = (reason: string) => {
      if (autoSkipTimerRef.current) {
        window.clearTimeout(autoSkipTimerRef.current);
        autoSkipTimerRef.current = null;
      }
      const list = queueRef.current;
      if (list.length <= 1 || consecutiveErrorsRef.current >= MAX_CONSECUTIVE_ERRORS) {
        setPlaybackError('Playback failed on multiple streams. Check your connection or pick another track.');
        return;
      }
      const nextIdx = getNextTrackIndex({
        queueLength: list.length,
        currentIndex: indexRef.current,
        repeatMode: repeatRef.current === 'one' ? 'all' : repeatRef.current,
        shuffle: shuffleRef.current,
        manualSkip: true,
      });
      if (nextIdx >= 0 && nextIdx !== indexRef.current) {
        consecutiveErrorsRef.current += 1;
        setPlaybackError(reason);
        autoSkipTimerRef.current = window.setTimeout(() => {
          autoSkipTimerRef.current = null;
          void loadAndPlayIndex(nextIdx, true);
        }, 650);
      } else {
        setPlaybackError(reason);
      }
    };
  }, [loadAndPlayIndex]);

  const playTrack = useCallback(
    (track: Track, newQueue?: Track[], startTime = 0) => {
      consecutiveErrorsRef.current = 0;
      if (autoSkipTimerRef.current) {
        window.clearTimeout(autoSkipTimerRef.current);
        autoSkipTimerRef.current = null;
      }
      if (track.mediaKind === 'video' || track.sourceProvider === 'youtube') {
        audioRef.current?.pause();
        setIsPlaying(false);
        setActiveEqStatus('bypassed-source');
        return;
      }
      const nextList = newQueue && newQueue.length > 0 ? newQueue.filter((t) => t.mediaKind === 'audio') : queueRef.current;
      let idx = nextList.findIndex((t) => t.id === track.id);
      if (idx === -1) {
        const updated = [track, ...nextList];
        queueRef.current = updated;
        setQueue(updated);
        idx = 0;
      } else {
        queueRef.current = nextList;
        setQueue(nextList);
      }
      void loadAndPlayIndex(idx, true, startTime);
    },
    [loadAndPlayIndex]
  );

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    const track = currentTrackRef.current;
    if (!audio || !track) return;
    if (track.mediaKind === 'video' || track.sourceProvider === 'youtube') return;

    if (audio.paused) {
      if (canUseEqualizer(track)) ensureWebAudioChain();
      try {
        await audio.play();
        onTrackPlayedRef.current?.(track);
      } catch {
        setPlaybackError('Could not resume playback.');
      }
    } else {
      audio.pause();
    }
  }, [ensureWebAudioChain]);

  const pauseAudio = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    const tr = currentTrackRef.current;
    if (!audio || !Number.isFinite(seconds) || tr?.metadata?.isLive || tr?.sourceProvider === 'radio') return;
    const clamped = Math.max(0, Math.min(seconds, audio.duration || duration || seconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, [duration]);

  const nextTrack = useCallback(() => {
    const audio = audioRef.current;
    const tr = currentTrackRef.current;
    const isLive = Boolean(tr?.metadata?.isLive || tr?.sourceProvider === 'radio');
    if (tr && !isLive && audio && audio.currentTime > 0 && audio.currentTime < 10) {
      onEarlySkipRef.current?.(tr);
    }
    consecutiveErrorsRef.current = 0;
    const nextIdx = getNextTrackIndex({
      queueLength: queueRef.current.length,
      currentIndex: indexRef.current,
      repeatMode: repeatRef.current,
      shuffle: shuffleRef.current,
      manualSkip: true,
    });
    if (nextIdx >= 0) {
      void loadAndPlayIndex(nextIdx, true);
    }
  }, [loadAndPlayIndex]);

  const previousTrack = useCallback(() => {
    const audio = audioRef.current;
    const action = getPreviousTrackIndex({
      queueLength: queueRef.current.length,
      currentIndex: indexRef.current,
      currentTime: audio?.currentTime || 0,
      repeatMode: repeatRef.current,
    });
    if (action === 'restart') {
      seek(0);
    } else if (typeof action === 'number' && action >= 0) {
      void loadAndPlayIndex(action, true);
    }
  }, [loadAndPlayIndex, seek]);

  const setVolume = useCallback((val: number) => {
    const v = clampVolume(val);
    setVolumeState(v);
    setIsMuted(v === 0);
    if (audioRef.current) audioRef.current.volume = v;
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) audioRef.current.volume = next ? 0 : volume;
      return next;
    });
  }, [volume]);

  const toggleShuffle = useCallback(() => setShuffle((prev) => !prev), []);
  const toggleRepeat = useCallback(() => setRepeatMode((prev) => cycleRepeatMode(prev)), []);

  const setPlaybackSpeed = useCallback(
    (speed: number) => {
      const clamped = clampPlaybackSpeed(speed);
      setPlaybackSpeedState(clamped);
      if (audioRef.current) audioRef.current.playbackRate = clamped;
      options.onSpeedChange?.(clamped);
    },
    [options]
  );

  const setEqEnabled = useCallback(
    (enabled: boolean) => {
      setEqEnabledState(enabled);
      if (enabled && currentTrackRef.current && canUseEqualizer(currentTrackRef.current)) {
        ensureWebAudioChain();
      }
      applyEqGains(enabled, eqBands, currentTrackRef.current);
      options.onEqChange?.(enabled, eqPreset, eqBands);
    },
    [applyEqGains, ensureWebAudioChain, eqBands, eqPreset, options]
  );

  const setEqPreset = useCallback(
    (preset: EqualizerPresetId) => {
      setEqPresetState(preset);
      const nextBands =
        preset === 'custom' ? eqBands : [...EQ_PRESETS[preset].gains];
      setEqBandsState(nextBands);
      if (eqEnabled && currentTrackRef.current && canUseEqualizer(currentTrackRef.current)) {
        ensureWebAudioChain();
      }
      applyEqGains(eqEnabled, nextBands, currentTrackRef.current);
      options.onEqChange?.(eqEnabled, preset, nextBands);
    },
    [applyEqGains, ensureWebAudioChain, eqBands, eqEnabled, options]
  );

  const setEqBandGain = useCallback(
    (index: number, gain: number) => {
      const clamped = clampGain(gain);
      const next = [...eqBands];
      next[index] = clamped;
      setEqBandsState(next);
      setEqPresetState('custom');
      if (eqEnabled && currentTrackRef.current && canUseEqualizer(currentTrackRef.current)) {
        ensureWebAudioChain();
      }
      applyEqGains(eqEnabled, next, currentTrackRef.current);
      options.onEqChange?.(eqEnabled, 'custom', next);
    },
    [applyEqGains, ensureWebAudioChain, eqBands, eqEnabled, options]
  );

  const setSleepTimer = useCallback((minutes: number | null) => {
    setSleepOnTrackEndState(false);
    sleepOnTrackEndRef.current = false;
    if (!minutes || minutes <= 0) {
      setSleepEndsAt(null);
      setSleepSecondsLeft(null);
      return;
    }
    const target = Date.now() + minutes * 60_000;
    setSleepEndsAt(target);
    setSleepSecondsLeft(minutes * 60);
  }, []);

  const setSleepOnTrackEnd = useCallback((enabled: boolean) => {
    sleepOnTrackEndRef.current = enabled;
    setSleepOnTrackEndState(enabled);
    if (enabled) {
      setSleepEndsAt(null);
      setSleepSecondsLeft(null);
    }
  }, []);

  const setDspMode = useCallback(
    (mode: DspVibeMode) => {
      setDspModeState(mode);
      const isLive = Boolean(
        currentTrackRef.current?.metadata?.isLive ||
          currentTrackRef.current?.sourceProvider === 'radio'
      );
      if (mode === 'slowed-reverb') {
        const speed = isLive ? 1 : 0.84;
        setPlaybackSpeedState(speed);
        if (audioRef.current) audioRef.current.playbackRate = speed;
        const warmBands = [5, 4, 2, 1, 0, -1, -2, -2, -3, -3];
        setEqEnabledState(true);
        setEqPresetState('custom');
        setEqBandsState(warmBands);
        if (currentTrackRef.current && canUseEqualizer(currentTrackRef.current)) ensureWebAudioChain();
        applyEqGains(true, warmBands, currentTrackRef.current);
      } else if (mode === 'nightcore') {
        const speed = isLive ? 1 : 1.18;
        setPlaybackSpeedState(speed);
        if (audioRef.current) audioRef.current.playbackRate = speed;
        const brightBands = [2, 1, 0, 0, 1, 2, 3, 4, 4, 3];
        setEqEnabledState(true);
        setEqPresetState('custom');
        setEqBandsState(brightBands);
        if (currentTrackRef.current && canUseEqualizer(currentTrackRef.current)) ensureWebAudioChain();
        applyEqGains(true, brightBands, currentTrackRef.current);
      } else if (mode === 'bass-warmth') {
        setPlaybackSpeedState(1);
        if (audioRef.current) audioRef.current.playbackRate = 1;
        const bassBands = [6, 5, 4, 2, 0, 0, 1, 1, 0, 0];
        setEqEnabledState(true);
        setEqPresetState('bass-boost');
        setEqBandsState(bassBands);
        if (currentTrackRef.current && canUseEqualizer(currentTrackRef.current)) ensureWebAudioChain();
        applyEqGains(true, bassBands, currentTrackRef.current);
      } else if (mode === 'spatial') {
        setPlaybackSpeedState(1);
        if (audioRef.current) audioRef.current.playbackRate = 1;
        const spatialBands = [3, 2, 0, -1, 1, 2, 3, 4, 4, 3];
        setEqEnabledState(true);
        setEqPresetState('custom');
        setEqBandsState(spatialBands);
        if (currentTrackRef.current && canUseEqualizer(currentTrackRef.current)) ensureWebAudioChain();
        applyEqGains(true, spatialBands, currentTrackRef.current);
      } else {
        setPlaybackSpeedState(1);
        if (audioRef.current) audioRef.current.playbackRate = 1;
        const flat = [...EQ_PRESETS.flat.gains];
        setEqPresetState('flat');
        setEqBandsState(flat);
        applyEqGains(eqEnabled, flat, currentTrackRef.current);
      }
    },
    [applyEqGains, ensureWebAudioChain, eqEnabled]
  );

  const getFrequencyData = useCallback((target: Uint8Array<ArrayBuffer>): boolean => {
    const analyser = analyserRef.current;
    if (!analyser || audioRef.current?.paused) return false;
    analyser.getByteFrequencyData(target);
    return true;
  }, []);

  const setAutoPlayEnabled = useCallback((enabled: boolean) => {
    autoPlayRef.current = enabled;
    setAutoPlayEnabledState(enabled);
  }, []);

  const setAmbientMode = useCallback((mode: AmbientSoundMode) => {
    setAmbientModeState(mode);
    if (ambientCtxRef.current) {
      void ambientCtxRef.current.close().catch(() => undefined);
      ambientCtxRef.current = null;
    }
    if (mode === 'off') return;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    const ctx = new Ctx();
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (mode === 'rain') {
      // Pink-ish warm rain noise
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 0.25;
      }
    } else {
      // Subtle warm vinyl crackle
      for (let i = 0; i < bufferSize; i++) {
        const pop = Math.random() > 0.9985 ? (Math.random() * 2 - 1) * 0.7 : 0;
        const hiss = (Math.random() * 2 - 1) * 0.02;
        data[i] = pop + hiss;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = mode === 'rain' ? 'lowpass' : 'bandpass';
    filter.frequency.value = mode === 'rain' ? 950 : 1800;

    const gain = ctx.createGain();
    gain.gain.value = mode === 'rain' ? 0.14 : 0.12;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    ambientCtxRef.current = ctx;
  }, []);

  useEffect(() => {
    if (sleepIntervalRef.current) {
      window.clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }
    if (!sleepEndsAt) return;
    sleepIntervalRef.current = window.setInterval(() => {
      const left = Math.max(0, Math.round((sleepEndsAt - Date.now()) / 1000));
      setSleepSecondsLeft(left);
      if (left <= 0) {
        audioRef.current?.pause();
        setSleepEndsAt(null);
        setSleepSecondsLeft(null);
      }
    }, 1000);
    return () => {
      if (sleepIntervalRef.current) window.clearInterval(sleepIntervalRef.current);
    };
  }, [sleepEndsAt]);

  const addToQueue = useCallback((track: Track) => {
    if (track.mediaKind === 'video' || track.sourceProvider === 'youtube') return;
    setQueue((prev) => {
      const next = [...prev, track];
      queueRef.current = next;
      return next;
    });
  }, []);

  const playNext = useCallback((track: Track) => {
    if (track.mediaKind === 'video' || track.sourceProvider === 'youtube') return;
    setQueue((prev) => {
      const insertAt = Math.min(prev.length, Math.max(0, indexRef.current + 1));
      const next = [...prev.slice(0, insertAt), track, ...prev.slice(insertAt)];
      queueRef.current = next;
      return next;
    });
  }, []);

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      queueRef.current = next;
      setCurrentIndex((curr) => {
        if (curr === fromIndex) return toIndex;
        if (fromIndex < curr && toIndex >= curr) return curr - 1;
        if (fromIndex > curr && toIndex <= curr) return curr + 1;
        return curr;
      });
      return next;
    });
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const next = prev.filter((_, i) => i !== index);
      queueRef.current = next;
      setCurrentIndex((curr) => {
        if (next.length === 0) {
          audioRef.current?.pause();
          return -1;
        }
        if (index < curr) return curr - 1;
        if (index === curr) return Math.min(curr, next.length - 1);
        return curr;
      });
      return next;
    });
  }, []);

  const clearQueue = useCallback(() => {
    audioRef.current?.pause();
    queueRef.current = [];
    setQueue([]);
    setCurrentIndex(-1);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  // Browser Media Session API integration (only for background-eligible audio)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    if (!canUseBackgroundAudio(currentTrack)) {
      navigator.mediaSession.metadata = null;
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.artworkUrl
          ? [{ src: currentTrack.artworkUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => void togglePlay());
      navigator.mediaSession.setActionHandler('pause', () => pauseAudio());
      navigator.mediaSession.setActionHandler('previoustrack', () => previousTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack());
      const isLive = Boolean(currentTrack.metadata?.isLive || currentTrack.sourceProvider === 'radio');
      navigator.mediaSession.setActionHandler(
        'seekto',
        isLive
          ? null
          : (details) => {
              if (typeof details.seekTime === 'number') seek(details.seekTime);
            }
      );
    } catch {
      // Ignore unsupported MediaSession actions gracefully
    }
  }, [currentTrack, isPlaying, nextTrack, pauseAudio, previousTrack, seek, togglePlay]);

  return {
    queue,
    currentIndex,
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeatMode,
    playbackSpeed,
    eqEnabled,
    eqPreset,
    eqBands,
    activeEqStatus,
    sleepSecondsLeft,
    sleepOnTrackEnd,
    dspMode,
    ambientMode,
    autoPlayEnabled,
    playbackError,
    playTrack,
    togglePlay,
    pauseAudio,
    seek,
    nextTrack,
    previousTrack,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat,
    setPlaybackSpeed,
    setEqEnabled,
    setEqPreset,
    setEqBandGain,
    setSleepTimer,
    setSleepOnTrackEnd,
    setDspMode,
    setAmbientMode,
    setAutoPlayEnabled,
    getFrequencyData,
    addToQueue,
    playNext,
    moveQueueItem,
    removeFromQueue,
    clearQueue,
  };
}
