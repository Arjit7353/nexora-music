import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Disc3,
  Download,
  HardDrive,
  Heart,
  Home,
  Loader2,
  Pause,
  Play,
  Radio,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  User,
  Volume2,
  WifiOff,
} from 'lucide-react';
import artHorizon from '../assets/images/art_midnight_horizon_1798431612690.jpg';
import artNordic from '../assets/images/art_nordic_drift_1798431612490.jpg';
import artObsidian from '../assets/images/art_obsidian_pulse_1798431612162.jpg';
import artSolar from '../assets/images/art_solar_static_1798431612854.jpg';
import artVelvet from '../assets/images/art_velvet_echoes_1798431613878.jpg';

export interface AuraPreset {
  id: string;
  label: string;
  from: string;
  to: string;
  glow: string;
  soft: string;
  swatch: string;
}

export const AURA_PRESETS: AuraPreset[] = [
  {
    id: 'violet-cyan',
    label: 'Studio Violet',
    from: '#7C3AED',
    to: '#0891B2',
    glow: 'rgba(124, 58, 237, 0.34)',
    soft: 'rgba(34, 211, 238, 0.14)',
    swatch: '#8B5CF6',
  },
  {
    id: 'emerald-wave',
    label: 'Emerald Pulse',
    from: '#059669',
    to: '#0284C7',
    glow: 'rgba(5, 150, 105, 0.34)',
    soft: 'rgba(16, 185, 129, 0.14)',
    swatch: '#10B981',
  },
  {
    id: 'sunset-bass',
    label: 'Amber Sunset',
    from: '#D97706',
    to: '#E11D48',
    glow: 'rgba(217, 119, 6, 0.32)',
    soft: 'rgba(244, 63, 94, 0.14)',
    swatch: '#F59E0B',
  },
  {
    id: 'rose-neon',
    label: 'Rose Neon',
    from: '#DB2777',
    to: '#7C3AED',
    glow: 'rgba(219, 39, 119, 0.34)',
    soft: 'rgba(236, 72, 153, 0.14)',
    swatch: '#EC4899',
  },
];

type PhoneTab = 'start' | 'home' | 'vault' | 'studio';
type HomeSubScreen = null | 'eq' | 'quality' | 'dj';
type LangKey = 'Hindi' | 'Punjabi' | 'English' | 'South';

const ONBOARD_SLIDES = [
  {
    id: 'sound',
    badge: '320kbps HD Engine',
    title: 'Hear Every Beat.\nZero Noise.',
    desc: 'Instant warm preloading across Hindi, Punjabi, English, Bhojpuri & South Indian hits.',
    img: artSolar,
    chord: [220, 261.63, 329.63, 392],
  },
  {
    id: 'dj',
    badge: 'AI Vibe DJ & EQ',
    title: 'Your Mood.\nInstantly Mixed.',
    desc: 'Describe a vibe to spin a custom queue, then sculpt sound with a 10-band Web Audio EQ.',
    img: artHorizon,
    chord: [196, 246.94, 293.66, 369.99],
  },
  {
    id: 'offline',
    badge: 'Offline Vault & FM',
    title: 'Play Anywhere.\nEven Offline.',
    desc: 'Cache eligible tracks in IndexedDB, import FLAC/MP3 files, or tune into Live FM radio.',
    img: artVelvet,
    chord: [174.61, 220, 261.63, 329.63],
  },
];

const LANG_PREVIEWS: Record<LangKey, { title: string; artist: string; tag: string; img: string; chord: number[] }> = {
  Hindi: {
    title: 'Midnight Echoes',
    artist: 'Bollywood Acoustic · 320k',
    tag: 'Hindi Romantic',
    img: artSolar,
    chord: [220, 261.63, 329.63],
  },
  Punjabi: {
    title: 'Dhol Pulse',
    artist: 'Urban Beats · Spatial',
    tag: 'Punjabi Pop',
    img: artObsidian,
    chord: [246.94, 293.66, 369.99],
  },
  English: {
    title: 'Neon Horizon',
    artist: 'Synthwave Radio · HD',
    tag: 'Global Pop',
    img: artHorizon,
    chord: [261.63, 329.63, 392],
  },
  South: {
    title: 'Coastal Drift',
    artist: 'Kollywood Mix · Lossless',
    tag: 'Tamil & Telugu',
    img: artNordic,
    chord: [196, 246.94, 329.63],
  },
};

const EQ_PRESETS: Record<string, number[]> = {
  Flat: [48, 52, 50, 49, 51, 50, 48],
  Bass: [88, 78, 60, 46, 44, 52, 58],
  Vocal: [36, 42, 66, 84, 78, 56, 44],
  '3D': [72, 58, 48, 64, 76, 86, 78],
};

const DJ_PROMPTS: Record<string, { reply: string; track: string; meta: string }> = {
  'Late night drive': {
    reply: 'Queued a warm synth & slowed Hindi night mix — 12 seamless tracks.',
    track: 'Velvet Highway (Slowed)',
    meta: '92 BPM · Ambient Reverb',
  },
  'Gym bass': {
    reply: 'Dialed in +6dB sub-bass with high-energy Punjabi & trap drops.',
    track: 'Obsidian Pulse',
    meta: '128 BPM · Bass Boost',
  },
  'Rainy study': {
    reply: 'Added soft rain ambience under mellow lo-fi piano chords.',
    track: 'Nordic Drift (Lo-Fi)',
    meta: '74 BPM · Focus Mode',
  },
};

const INITIAL_VAULT = [
  { id: 'v1', title: 'Midnight Horizon', artist: 'NEXORA Session', meta: 'Offline · 320 kbps', img: artHorizon, liked: true },
  { id: 'v2', title: 'Nordic Drift', artist: 'Ambient Studio', meta: 'Offline · FLAC', img: artNordic, liked: false },
  { id: 'v3', title: 'Obsidian Pulse', artist: 'Synth Collective', meta: 'Offline · 320 kbps', img: artObsidian, liked: true },
  { id: 'v4', title: 'Velvet Echoes', artist: 'Indie Nights', meta: 'Offline · M4A', img: artVelvet, liked: false },
];

interface LandingPhoneShowcaseProps {
  aura: AuraPreset;
  userName?: string | null;
  onLaunchApp: () => void;
  onOpenRadio: () => void;
}

export function LandingPhoneShowcase({
  aura,
  userName,
  onLaunchApp,
  onOpenRadio,
}: LandingPhoneShowcaseProps) {
  const [tab, setTab] = useState<PhoneTab>('start');
  const [subScreen, setSubScreen] = useState<HomeSubScreen>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [slideDir, setSlideDir] = useState(1);
  const [launching, setLaunching] = useState(false);

  const [lang, setLang] = useState<LangKey>('Hindi');
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [eqPreset, setEqPreset] = useState<string>('Bass');
  const [hdBoosted, setHdBoosted] = useState(false);
  const [hdBusy, setHdBusy] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: 'dj' | 'user'; text: string; track?: string; meta?: string }>>([
    { role: 'dj', text: 'Tap a mood below and I will mix your queue live.' },
  ]);

  const [vaultQuery, setVaultQuery] = useState('');
  const [vaultItems, setVaultItems] = useState(INITIAL_VAULT);
  const [toggles, setToggles] = useState({
    spatial: true,
    autoplay: true,
    offlineOnly: false,
    lyrics: true,
  });

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const stopTimerRef = useRef<number | null>(null);

  const dragX = useMotionValue(0);
  const dragOpacity = useTransform(dragX, [0, 120], [1, 0.25]);
  const fillWidth = useTransform(dragX, [0, 140], ['36%', '100%']);

  // True 3D perspective stage state (cursor-tracked + idle orbital 3D hover)
  const stageRef = useRef<HTMLDivElement | null>(null);
  const tiltTargetX = useMotionValue(-6);
  const tiltTargetY = useMotionValue(3);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(35);
  const isHoveringStage = useRef(false);

  const stageRotateY = useSpring(tiltTargetX, { stiffness: 120, damping: 18 });
  const stageRotateX = useSpring(tiltTargetY, { stiffness: 120, damping: 18 });
  const sheenBg = useMotionTemplate`radial-gradient(360px circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.16), rgba(34,211,238,0.06) 35%, transparent 68%)`;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let raf = 0;
    const t0 = performance.now();
    const orbit = (now: number) => {
      if (!isHoveringStage.current) {
        const s = (now - t0) * 0.001;
        tiltTargetX.set(Math.sin(s * 0.65) * 11);
        tiltTargetY.set(Math.cos(s * 0.48) * 5 + 2);
        glareX.set(50 + Math.sin(s * 0.65) * 28);
        glareY.set(38 + Math.cos(s * 0.48) * 16);
      }
      raf = window.requestAnimationFrame(orbit);
    };
    raf = window.requestAnimationFrame(orbit);
    return () => window.cancelAnimationFrame(raf);
  }, [glareX, glareY, tiltTargetX, tiltTargetY]);

  const handleStageMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    isHoveringStage.current = true;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    tiltTargetX.set((px - 0.5) * 26);
    tiltTargetY.set(-(py - 0.5) * 18);
    glareX.set(px * 100);
    glareY.set(py * 100);
  };

  const handleStageLeave = () => {
    isHoveringStage.current = false;
  };

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  };

  const stopSynthPreview = () => {
    if (stopTimerRef.current) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setIsPlayingPreview(false);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      stopSynthPreview();
    };
  }, []);

  const playAmbientPreview = (freqs: number[], label: string) => {
    if (isPlayingPreview) {
      stopSynthPreview();
      showToast('Preview paused');
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        setIsPlayingPreview(true);
        showToast(`Playing ${label}`);
        return;
      }
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const master = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 920;
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.35);
      master.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 3.8);
      filter.connect(master);
      master.connect(ctx.destination);

      freqs.forEach((hz, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(hz, ctx.currentTime);
        osc.connect(filter);
        osc.start(ctx.currentTime + i * 0.04);
        osc.stop(ctx.currentTime + 3.9);
      });

      setIsPlayingPreview(true);
      showToast(`Playing ${label}`);
      stopTimerRef.current = window.setTimeout(() => {
        stopSynthPreview();
      }, 3900);
    } catch {
      setIsPlayingPreview(false);
      showToast('Tap audio to preview');
    }
  };

  const triggerLaunchFromSlide = () => {
    if (launching) return;
    setLaunching(true);
    dragX.set(0);
    window.setTimeout(() => {
      setLaunching(false);
      setTab('home');
      setSubScreen(null);
      showToast('Studio ready — explore live demo');
    }, 650);
  };

  const goSlide = (nextIdx: number) => {
    const wrapped = (nextIdx + ONBOARD_SLIDES.length) % ONBOARD_SLIDES.length;
    setSlideDir(nextIdx >= slideIdx ? 1 : -1);
    setSlideIdx(wrapped);
  };

  const handleBoostHd = () => {
    if (hdBusy) return;
    setHdBusy(true);
    window.setTimeout(() => {
      setHdBusy(false);
      setHdBoosted((v) => {
        const next = !v;
        showToast(next ? 'Hi-Res 320kbps locked' : 'Standard auto mode');
        return next;
      });
    }, 650);
  };

  const handleDjPrompt = (prompt: string) => {
    const preset = DJ_PROMPTS[prompt];
    if (!preset) return;
    setMessages((prev) => [
      ...prev.slice(-3),
      { role: 'user', text: prompt },
      { role: 'dj', text: preset.reply, track: preset.track, meta: preset.meta },
    ]);
    showToast(`Mixed "${prompt}"`);
  };

  const filteredVault = vaultItems.filter(
    (item) =>
      item.title.toLowerCase().includes(vaultQuery.toLowerCase()) ||
      item.artist.toLowerCase().includes(vaultQuery.toLowerCase())
  );

  const activeSlide = ONBOARD_SLIDES[slideIdx];
  const langTrack = LANG_PREVIEWS[lang];
  const gradientBg = `linear-gradient(135deg, ${aura.from}, ${aura.to})`;

  const navItems: Array<{ id: PhoneTab; label: string; icon: typeof Home }> = [
    { id: 'start', label: 'Start', icon: Sparkles },
    { id: 'home', label: 'Home', icon: Home },
    { id: 'vault', label: 'Vault', icon: HardDrive },
    { id: 'studio', label: 'Studio', icon: User },
  ];

  return (
    <div
      ref={stageRef}
      onMouseMove={handleStageMove}
      onMouseLeave={handleStageLeave}
      style={{ perspective: 1350 }}
      className="pointer-events-auto relative mx-auto w-full max-w-[336px] select-none sm:max-w-[352px]"
    >
      <motion.div
        style={{
          rotateX: stageRotateX,
          rotateY: stageRotateY,
          transformStyle: 'preserve-3d',
        }}
        className="relative will-change-transform"
      >
        {/* 3D Extruded Chassis Depth Layers (gives real side thickness when pivoting!) */}
        <div
          aria-hidden="true"
          style={{ transform: 'translateZ(-22px)' }}
          className="pointer-events-none absolute inset-1 rounded-[46px] bg-black/55 blur-xl"
        />
        <div
          aria-hidden="true"
          style={{ transform: 'translateZ(-14px)', background: aura.glow }}
          className="pointer-events-none absolute -inset-4 rounded-[54px] blur-3xl opacity-65 transition-all duration-500"
        />
        <div
          aria-hidden="true"
          style={{ transform: 'translateZ(-10px)' }}
          className="pointer-events-none absolute inset-0 rounded-[44px] border border-white/10 bg-[#101322]"
        />
        <div
          aria-hidden="true"
          style={{ transform: 'translateZ(-5px)' }}
          className="pointer-events-none absolute inset-0 rounded-[44px] border border-white/12 bg-[#16192C]"
        />

        {/* Floating Side Badge — Left (True Z-Depth Parallax) */}
        <motion.div
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transform: 'translateZ(68px)' }}
          className="liquid-glass absolute -left-16 top-24 z-20 hidden items-center gap-2.5 rounded-2xl px-3.5 py-2.5 shadow-2xl lg:flex"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl text-white"
            style={{ backgroundImage: gradientBg }}
          >
            <Volume2 className="h-4 w-4" />
          </span>
          <div>
            <div className="text-xs font-semibold text-[#F8FAFC]">320kbps AAC</div>
            <div className="text-xs text-[#94A3B8]">Lossless feel</div>
          </div>
        </motion.div>

        {/* Floating Side Badge — Right (True Z-Depth Parallax) */}
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
          style={{ transform: 'translateZ(58px)' }}
          className="liquid-glass absolute -right-14 bottom-28 z-20 hidden items-center gap-2.5 rounded-2xl px-3.5 py-2.5 shadow-2xl lg:flex"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#272739] bg-[#161621] text-[#22D3EE]">
            <WifiOff className="h-4 w-4" />
          </span>
          <div>
            <div className="text-xs font-semibold text-[#F8FAFC]">Offline Ready</div>
            <div className="text-xs text-[#94A3B8]">IndexedDB Vault</div>
          </div>
        </motion.div>

        {/* Floating 3D Vinyl Disc emerging from behind the phone edge */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 11, repeat: Infinity, ease: 'linear' }}
          style={{ transform: 'translateZ(-18px)' }}
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 top-16 hidden h-44 w-44 rounded-full border-4 border-[#1C2034] bg-[radial-gradient(circle,#1e1b4b_18%,#090B18_20%,#15182B_44%,#050509_68%,#1A1D2D_100%)] shadow-2xl md:block"
        >
          <div
            className="absolute inset-0 m-auto h-14 w-14 rounded-full"
            style={{ backgroundImage: gradientBg }}
          />
          <div className="absolute inset-0 m-auto h-3.5 w-3.5 rounded-full bg-[#050509]" />
        </motion.div>

        {/* iPhone-inspired Flagship Glass Frame */}
        <div
          style={{ transform: 'translateZ(1px)' }}
          className="phone-stage-dark relative z-10 overflow-hidden rounded-[44px] border-[7px] border-[#1E2235] bg-[#080A14] shadow-2xl shadow-black/75"
        >
          {/* Moving 3D Specular Glass Sheen */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-30 rounded-[37px]"
            style={{ background: sheenBg }}
          />
        {/* Status Bar + Dynamic Island */}
        <div className="flex items-center justify-between px-6 pb-2 pt-3 text-xs font-semibold text-[#F8FAFC]">
          <span>9:41</span>
          <div className="flex h-6 w-24 items-center justify-end rounded-full bg-black px-2 ring-1 ring-white/10">
            <span
              className="h-2 w-2 rounded-full animate-pulse"
              style={{ backgroundColor: aura.swatch }}
            />
          </div>
          <span className="flex items-center gap-1" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-[#22D3EE]" />
            <span className="text-xs text-[#94A3B8]">5G</span>
          </span>
        </div>

        {/* Interactive App Viewport */}
        <div className="relative flex h-[548px] flex-col overflow-hidden bg-[#0A0C18] px-4 pb-20 pt-2">
          <AnimatePresence mode="wait">
            {/* TAB 1: ONBOARD / KINETIC SLIDE-TO-LAUNCH */}
            {tab === 'start' && (
              <motion.div
                key="tab-start"
                initial={{ opacity: 0, x: -18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 18 }}
                transition={{ duration: 0.24 }}
                className="flex flex-1 flex-col justify-between"
              >
                {/* Mini Brand Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-md"
                      style={{ backgroundImage: gradientBg }}
                    >
                      <Disc3 className="h-4 w-4" />
                    </span>
                    <span className="font-display text-sm font-bold tracking-tight text-[#F8FAFC]">
                      NEXORA
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => goSlide(slideIdx + 1)}
                    className="rounded-lg border border-[#272739] bg-[#161621] px-2.5 py-1 text-xs font-medium text-[#94A3B8] transition-colors hover:text-[#F8FAFC]"
                  >
                    Next
                  </button>
                </div>

                {/* 3D Animated Hero Visual Stage */}
                <div className="relative flex flex-1 flex-col items-center justify-center py-2">
                  <AnimatePresence mode="wait" custom={slideDir}>
                    <motion.div
                      key={activeSlide.id}
                      custom={slideDir}
                      initial={{ opacity: 0, x: slideDir * 64, scale: 0.92 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, x: slideDir * -64, scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                      className="flex w-full flex-col items-center text-center"
                    >
                      <div className="relative mb-5 flex h-44 w-44 items-center justify-center">
                        {/* Rotating Vinyl Backing */}
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
                          aria-hidden="true"
                          className="absolute -right-5 top-3 h-36 w-36 rounded-full border-4 border-[#1A1D2D] bg-[radial-gradient(circle,#1e1b4b_18%,#090B18_20%,#141628_44%,#050509_68%,#181826_100%)] shadow-xl"
                        >
                          <div
                            className="absolute inset-0 m-auto h-10 w-10 rounded-full"
                            style={{ backgroundImage: gradientBg }}
                          />
                          <div className="absolute inset-0 m-auto h-2.5 w-2.5 rounded-full bg-[#050509]" />
                        </motion.div>

                        {/* Floating Studio Artwork Card */}
                        <motion.button
                          type="button"
                          onClick={() => playAmbientPreview(activeSlide.chord, activeSlide.badge)}
                          whileTap={{ scale: 0.96 }}
                          aria-label={`Preview audio for ${activeSlide.badge}`}
                          className="group relative z-10 h-40 w-40 overflow-hidden rounded-3xl border border-white/15 bg-[#090B18] p-1.5 shadow-2xl"
                        >
                          <img
                            src={activeSlide.img}
                            alt={activeSlide.badge}
                            className="h-full w-full rounded-[18px] object-cover"
                          />
                          <span
                            className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full text-white shadow-lg transition-transform group-hover:scale-110"
                            style={{ backgroundImage: gradientBg }}
                          >
                            {isPlayingPreview ? (
                              <Pause className="h-4 w-4 fill-white" />
                            ) : (
                              <Play className="h-4 w-4 fill-white translate-x-[1px]" />
                            )}
                          </span>
                        </motion.button>
                      </div>

                      <span
                        className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1 text-xs font-medium text-[#F8FAFC]"
                        style={{ backgroundColor: aura.soft }}
                      >
                        <Sparkles className="h-3 w-3 text-[#22D3EE]" />
                        {activeSlide.badge}
                      </span>

                      <h3 className="whitespace-pre-line font-display text-2xl font-bold leading-tight text-[#F8FAFC]">
                        {activeSlide.title}
                      </h3>
                      <p className="mt-2 max-w-[260px] text-xs leading-relaxed text-[#94A3B8]">
                        {activeSlide.desc}
                      </p>
                    </motion.div>
                  </AnimatePresence>

                  {/* Stretching Pill Indicator (reference video 00:07) */}
                  <div className="mt-5 flex items-center gap-2" role="tablist" aria-label="Feature slides">
                    {ONBOARD_SLIDES.map((slide, idx) => {
                      const active = idx === slideIdx;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-label={`Show slide ${idx + 1}: ${slide.badge}`}
                          onClick={() => goSlide(idx)}
                          className="h-2 rounded-full transition-all duration-300"
                          style={{
                            width: active ? 28 : 8,
                            background: active ? gradientBg : 'rgba(148,163,184,0.35)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Kinetic Draggable "Continue / Slide →" Track (reference video 00:07–00:09) */}
                <div className="relative h-12 w-full overflow-hidden rounded-full border border-[#272739] bg-[#161621] p-1">
                  <motion.div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-1 left-1 rounded-full opacity-25"
                    style={{ width: fillWidth, backgroundImage: gradientBg }}
                  />
                  <motion.span
                    aria-hidden="true"
                    style={{ opacity: dragOpacity }}
                    className="pointer-events-none absolute inset-y-0 right-4 flex items-center gap-1 text-xs font-medium text-[#94A3B8]"
                  >
                    Slide
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.span>
                  <motion.button
                    type="button"
                    drag="x"
                    dragConstraints={{ left: 0, right: 148 }}
                    dragElastic={0.08}
                    onDragEnd={(_, info) => {
                      if (info.offset.x > 85) {
                        triggerLaunchFromSlide();
                      } else {
                        dragX.set(0);
                      }
                    }}
                    onClick={triggerLaunchFromSlide}
                    style={{ x: dragX, backgroundImage: gradientBg }}
                    className="relative z-10 flex h-10 min-w-[116px] cursor-grab items-center justify-center gap-1.5 rounded-full bg-[#7C3AED] px-4 text-xs font-semibold text-white shadow-lg active:cursor-grabbing"
                  >
                    {launching ? (
                      <Loader2 className="h-4 w-4 animate-spin text-white" />
                    ) : (
                      <>
                        <span>Continue</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* TAB 2: HOME + INTERACTIVE SUB-SCREENS */}
            {tab === 'home' && (
              <motion.div
                key={`tab-home-${subScreen ?? 'root'}`}
                initial={{ opacity: 0, x: subScreen ? 24 : -18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: subScreen ? -24 : 18 }}
                transition={{ duration: 0.22 }}
                className="flex flex-1 flex-col gap-3 overflow-y-auto [scrollbar-width:none]"
              >
                {subScreen === null && (
                  <>
                    {/* Mini Listener Header */}
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundImage: gradientBg }}
                        >
                          {(userName || 'N').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-[#F8FAFC]">
                            {userName ? userName.split(' ')[0] : 'Studio Guest'}
                          </div>
                          <div className="flex items-center gap-1 text-xs text-[#94A3B8]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE] animate-pulse" />
                            Live Hi-Res
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Check live radio notifications"
                        onClick={() => showToast('3 new Hindi & Punjabi mixes live')}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#272739] bg-[#161621] text-[#94A3B8] hover:text-[#F8FAFC]"
                      >
                        <Bell className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Segmented Language Pill Toggle (reference video 00:12 / 00:32) */}
                    <div className="grid grid-cols-4 rounded-xl border border-[#272739] bg-[#161621] p-1">
                      {(Object.keys(LANG_PREVIEWS) as LangKey[]).map((key) => {
                        const active = lang === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setLang(key);
                              showToast(`${key} mix loaded`);
                            }}
                            className={`relative rounded-lg py-1.5 text-xs font-medium transition-colors ${
                              active ? 'text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="phone-lang-pill"
                                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                                className="absolute inset-0 rounded-lg bg-[#7C3AED]"
                                style={{ backgroundImage: gradientBg }}
                              />
                            )}
                            <span className="relative z-10">{key}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Featured Now-Playing Preview Card */}
                    <div className="flex items-center gap-3 rounded-2xl border border-[#272739] bg-[#121526] p-3">
                      <img
                        src={langTrack.img}
                        alt={langTrack.title}
                        className="h-14 w-14 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[#F8FAFC]">
                          {langTrack.title}
                        </div>
                        <div className="truncate text-xs text-[#94A3B8]">{langTrack.artist}</div>
                        <div className="mt-1 flex items-end gap-0.5" aria-hidden="true">
                          {[8, 14, 10, 16, 11, 7, 13].map((h, i) => (
                            <motion.span
                              key={i}
                              className="w-1 rounded-full"
                              style={{ backgroundImage: gradientBg }}
                              animate={{ height: isPlayingPreview ? [4, h, 4] : 4 }}
                              transition={{
                                duration: 0.65 + (i % 3) * 0.16,
                                repeat: Infinity,
                                delay: i * 0.06,
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => playAmbientPreview(langTrack.chord, langTrack.title)}
                        aria-label={isPlayingPreview ? 'Pause synth preview' : 'Play synth preview'}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#7C3AED] text-white shadow-md"
                        style={{ backgroundImage: gradientBg }}
                      >
                        {isPlayingPreview ? (
                          <Pause className="h-4 w-4 fill-white" />
                        ) : (
                          <Play className="h-4 w-4 fill-white translate-x-[1px]" />
                        )}
                      </button>
                    </div>

                    {/* Studio Services Grid (reference video 00:38) */}
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#F8FAFC]">Studio Tools</span>
                        <span className="text-xs text-[#94A3B8]">Tap to test</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {[
                          { label: '10-Band EQ', sub: 'Live bars', icon: Sliders, onClick: () => setSubScreen('eq') },
                          { label: 'HD Quality', sub: '320kbps ring', icon: Disc3, onClick: () => setSubScreen('quality') },
                          { label: 'AI Vibe DJ', sub: 'Mood chat', icon: Sparkles, onClick: () => setSubScreen('dj') },
                          { label: 'Offline Vault', sub: `${vaultItems.length} saved`, icon: Download, onClick: () => setTab('vault') },
                        ].map((tile) => {
                          const Icon = tile.icon;
                          return (
                            <motion.button
                              key={tile.label}
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={tile.onClick}
                              className="flex flex-col items-start rounded-2xl border border-[#272739] bg-[#121526] p-3 text-left transition-colors hover:border-[#3A3A54]"
                            >
                              <span
                                className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl text-white"
                                style={{ backgroundImage: gradientBg }}
                              >
                                <Icon className="h-4 w-4" />
                              </span>
                              <span className="text-xs font-semibold text-[#F8FAFC]">{tile.label}</span>
                              <span className="text-xs text-[#94A3B8]">{tile.sub}</span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Live FM Mini Bar */}
                    <button
                      type="button"
                      onClick={onOpenRadio}
                      className="mt-auto flex items-center justify-between rounded-2xl border border-[#272739] bg-[#121526] px-3.5 py-2.5 text-left transition-colors hover:border-[#22D3EE]/50"
                    >
                      <span className="flex items-center gap-2 text-xs font-medium text-[#F8FAFC]">
                        <Radio className="h-4 w-4 text-[#22D3EE]" />
                        <span>Live FM Radio · On Air</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#94A3B8]" />
                    </button>
                  </>
                )}

                {/* SUB-SCREEN: EQ ANIMATED BAR CHART (reference video 00:50–00:51) */}
                {subScreen === 'eq' && (
                  <div className="flex flex-1 flex-col gap-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSubScreen(null)}
                        aria-label="Back to Home"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#272739] bg-[#161621] text-[#F8FAFC]"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <span className="text-sm font-semibold text-[#F8FAFC]">EQ &amp; Sound Curve</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-2xl border border-[#272739] bg-[#121526] p-3">
                        <div className="font-display text-xl font-bold text-[#F8FAFC]">10-Band</div>
                        <div className="text-xs text-[#94A3B8]">Web Audio DSP</div>
                      </div>
                      <div className="rounded-2xl border border-[#272739] bg-[#121526] p-3">
                        <div className="font-display text-xl font-bold text-[#22D3EE]">{eqPreset}</div>
                        <div className="text-xs text-[#94A3B8]">Active preset</div>
                      </div>
                    </div>

                    <div className="flex h-44 items-end justify-between gap-2 rounded-2xl border border-[#272739] bg-[#121526] px-4 pb-4 pt-6">
                      {(EQ_PRESETS[eqPreset] ?? EQ_PRESETS.Flat).map((pct, i) => (
                        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                          <motion.div
                            animate={{ height: `${pct}%` }}
                            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                            className="w-full rounded-t-lg"
                            style={{ backgroundImage: gradientBg }}
                          />
                          <span className="text-xs text-[#94A3B8]">
                            {['60', '170', '350', '1k', '3k', '6k', '14k'][i]}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {Object.keys(EQ_PRESETS).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setEqPreset(preset);
                            showToast(`EQ set to ${preset}`);
                          }}
                          className={`rounded-lg py-2 text-xs font-medium transition-colors ${
                            eqPreset === preset
                              ? 'bg-[#7C3AED] text-white'
                              : 'border border-[#272739] bg-[#161621] text-[#94A3B8]'
                          }`}
                          style={eqPreset === preset ? { backgroundImage: gradientBg } : undefined}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* SUB-SCREEN: RADIAL QUALITY RING (reference video 00:52) */}
                {subScreen === 'quality' && (
                  <div className="flex flex-1 flex-col items-center justify-between gap-4">
                    <div className="flex w-full items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSubScreen(null)}
                        aria-label="Back to Home"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#272739] bg-[#161621] text-[#F8FAFC]"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <span className="text-sm font-semibold text-[#F8FAFC]">Audio Quality</span>
                    </div>

                    <div className="relative flex h-44 w-44 items-center justify-center">
                      <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                        <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="10" />
                        <motion.circle
                          cx="60"
                          cy="60"
                          r="50"
                          fill="none"
                          stroke={aura.swatch}
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeDasharray={314}
                          animate={{ strokeDashoffset: hdBoosted ? 12 : 76 }}
                          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                        />
                      </svg>
                      <div className="absolute text-center">
                        <div className="font-display text-3xl font-bold text-[#F8FAFC]">
                          {hdBoosted ? '320' : '256'}
                        </div>
                        <div className="text-xs text-[#94A3B8]">kbps AAC</div>
                      </div>
                    </div>

                    <div className="w-full rounded-2xl border border-[#272739] bg-[#121526] p-3 text-center">
                      <div className="text-xs font-semibold text-[#F8FAFC]">
                        {hdBoosted ? 'Studio Master Active' : 'Adaptive Streaming'}
                      </div>
                      <div className="mt-0.5 text-xs text-[#94A3B8]">
                        {hdBoosted ? 'Zero compression drop-off' : 'Toggle boost to lock 320kbps'}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleBoostHd}
                      className="flex h-11 w-full items-center justify-center rounded-xl bg-[#7C3AED] text-xs font-semibold text-white"
                      style={{ backgroundImage: gradientBg }}
                    >
                      {hdBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                      ) : hdBoosted ? (
                        'Disable Hi-Res Lock'
                      ) : (
                        'Lock 320kbps Hi-Res'
                      )}
                    </button>
                  </div>
                )}

                {/* SUB-SCREEN: AI VIBE DJ CHAT (reference video 00:43–00:44) */}
                {subScreen === 'dj' && (
                  <div className="flex flex-1 flex-col gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSubScreen(null)}
                        aria-label="Back to Home"
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-[#272739] bg-[#161621] text-[#F8FAFC]"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <span className="text-sm font-semibold text-[#F8FAFC]">AI Vibe DJ</span>
                    </div>

                    <div className="flex flex-1 flex-col gap-2 overflow-y-auto [scrollbar-width:none]">
                      {messages.map((m, idx) => (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs ${
                            m.role === 'user'
                              ? 'ml-auto bg-[#7C3AED] text-white'
                              : 'border border-[#272739] bg-[#121526] text-[#F8FAFC]'
                          }`}
                          style={m.role === 'user' ? { backgroundImage: gradientBg } : undefined}
                        >
                          <div>{m.text}</div>
                          {m.track && (
                            <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/10 bg-[#0A0C18] px-2.5 py-1.5">
                              <Play className="h-3 w-3 shrink-0 fill-[#22D3EE] text-[#22D3EE]" />
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-[#F8FAFC]">{m.track}</div>
                                <div className="truncate text-[#94A3B8]">{m.meta}</div>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {Object.keys(DJ_PROMPTS).map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => handleDjPrompt(prompt)}
                          className="rounded-full border border-[#272739] bg-[#161621] px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] hover:border-[#22D3EE]/50"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* TAB 3: SEARCHABLE OFFLINE VAULT (reference video 00:40 + 01:08) */}
            {tab === 'vault' && (
              <motion.div
                key="tab-vault"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.22 }}
                className="flex flex-1 flex-col gap-3 overflow-y-auto [scrollbar-width:none]"
              >
                <div className="flex items-center justify-between pt-1">
                  <span className="font-display text-base font-bold text-[#F8FAFC]">Offline Vault</span>
                  <span className="rounded-full bg-[#22D3EE]/15 px-2.5 py-0.5 text-xs font-medium text-[#22D3EE]">
                    {vaultItems.length} saved
                  </span>
                </div>

                <label className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={vaultQuery}
                    onChange={(e) => setVaultQuery(e.target.value)}
                    placeholder="Search saved tracks…"
                    className="w-full rounded-xl border border-[#272739] bg-[#161621] py-2 pl-9 pr-3 text-xs text-[#F8FAFC] placeholder-[#94A3B8] focus:border-[#22D3EE]/60 focus:outline-none"
                  />
                </label>

                <div className="space-y-2">
                  <AnimatePresence>
                    {filteredVault.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -80 }}
                        className="flex items-center gap-2.5 rounded-2xl border border-[#272739] bg-[#121526] p-2.5"
                      >
                        <img src={item.img} alt={item.title} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-[#F8FAFC]">{item.title}</div>
                          <div className="flex items-center gap-1 truncate text-xs text-[#94A3B8]">
                            <CheckCircle2 className="h-3 w-3 shrink-0 text-[#22D3EE]" />
                            <span className="truncate">{item.meta}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={item.liked ? `Unlike ${item.title}` : `Like ${item.title}`}
                          onClick={() => {
                            setVaultItems((prev) =>
                              prev.map((v) => (v.id === item.id ? { ...v, liked: !v.liked } : v))
                            );
                            showToast(item.liked ? 'Removed like' : 'Added to favorites');
                          }}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#191924] ${
                            item.liked ? 'text-[#22D3EE]' : 'text-[#94A3B8]'
                          }`}
                        >
                          <Heart className={`h-3.5 w-3.5 ${item.liked ? 'fill-[#22D3EE]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${item.title}`}
                          onClick={() => {
                            setVaultItems((prev) => prev.filter((v) => v.id !== item.id));
                            showToast(`Removed ${item.title}`);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-red-500/15 hover:text-red-200"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </motion.div>
                    ))}
                  </AnimatePresence>

                  {vaultItems.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setVaultItems(INITIAL_VAULT);
                        showToast('Sample vault restored');
                      }}
                      className="w-full rounded-xl border border-[#272739] bg-[#161621] py-3 text-xs font-medium text-[#22D3EE]"
                    >
                      Restore sample tracks
                    </button>
                  )}
                </div>
              </motion.div>
            )}

            {/* TAB 4: STUDIO / PROFILE WITH CURVED HEADER ARC (reference video 01:10–01:29) */}
            {tab === 'studio' && (
              <motion.div
                key="tab-studio"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.22 }}
                className="-mx-4 -mt-2 flex flex-1 flex-col overflow-y-auto [scrollbar-width:none]"
              >
                {/* Curved Organic Arc Header */}
                <div className="relative h-28 w-full overflow-hidden">
                  <div
                    className="absolute -left-10 -right-10 -top-12 h-36 rounded-b-[100%] opacity-90"
                    style={{ backgroundImage: gradientBg }}
                  />
                  <div className="relative z-10 flex h-full flex-col items-center justify-end pb-1">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#0A0C18] bg-[#161621] text-lg font-bold text-[#F8FAFC] shadow-xl">
                      {(userName || 'N').charAt(0).toUpperCase()}
                    </div>
                  </div>
                </div>

                <div className="px-4 pt-2 text-center">
                  <div className="text-sm font-bold text-[#F8FAFC]">{userName || 'NEXORA Listener'}</div>
                  <div className="text-xs text-[#94A3B8]">Personal Studio · Synced locally</div>
                </div>

                <div className="mt-4 space-y-2 px-4">
                  {[
                    { key: 'spatial', label: 'Spatial 3D Audio' },
                    { key: 'autoplay', label: 'Smart Autoplay Radio' },
                    { key: 'offlineOnly', label: 'Offline Cache Only' },
                    { key: 'lyrics', label: 'Synced Karaoke Lyrics' },
                  ].map((item) => {
                    const enabled = toggles[item.key as keyof typeof toggles];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() => {
                          setToggles((prev) => ({ ...prev, [item.key]: !prev[item.key as keyof typeof prev] }));
                          showToast(`${item.label}: ${!enabled ? 'On' : 'Off'}`);
                        }}
                        className="flex w-full items-center justify-between rounded-xl border border-[#272739] bg-[#121526] px-3.5 py-2.5 text-left"
                      >
                        <span className="text-xs font-medium text-[#F8FAFC]">{item.label}</span>
                        <span
                          className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
                            enabled ? 'justify-end bg-[#7C3AED]' : 'justify-start bg-[#272739]'
                          }`}
                          style={enabled ? { backgroundImage: gradientBg } : undefined}
                        >
                          <motion.span layout className="h-4 w-4 rounded-full bg-white shadow" />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-auto px-4 pt-4">
                  <button
                    type="button"
                    onClick={onLaunchApp}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#7C3AED] text-xs font-semibold text-white shadow-lg"
                    style={{ backgroundImage: gradientBg }}
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    <span>Launch Full App</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Floating Dark Pill Toast (reference video 00:18 / 00:34 / 01:13) */}
          <AnimatePresence>
            {toast && (
              <motion.div
                role="status"
                initial={{ opacity: 0, y: 12, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.94 }}
                className="pointer-events-none absolute bottom-[72px] left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-[#050509]/95 px-3.5 py-1.5 text-xs font-medium text-[#F8FAFC] shadow-xl backdrop-blur-md"
              >
                <Check className="h-3.5 w-3.5 text-[#22D3EE]" />
                <span>{toast}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Floating Pill Bottom Navigation with Expanding Active Tab (reference video signature!) */}
          <nav
            aria-label="Interactive preview navigation"
            className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between rounded-full border border-white/12 bg-[#121526]/95 p-1.5 shadow-2xl backdrop-blur-xl"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <motion.button
                  key={item.id}
                  layout
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    if (item.id !== 'home') setSubScreen(null);
                  }}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors ${
                    active ? 'bg-[#7C3AED] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                  style={active ? { backgroundImage: gradientBg } : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {active && (
                    <motion.span
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0, width: 0 }}
                      className="overflow-hidden whitespace-nowrap"
                    >
                      {item.label}
                    </motion.span>
                  )}
                </motion.button>
              );
            })}
          </nav>
        </div>
      </div>
      </motion.div>
    </div>
  );
}
