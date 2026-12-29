import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Disc3,
  Download,
  Globe2,
  Moon,
  Move3d,
  Play,
  Radio,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Video,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import artHorizon from '../assets/images/art_midnight_horizon_1798431612690.jpg';
import artNordic from '../assets/images/art_nordic_drift_1798431612490.jpg';
import heroStudio from '../assets/images/hero_listening_studio_1798431612286.jpg';
import { Hero3DScene, type SceneMode } from './Hero3DScene';
import { AURA_PRESETS, LandingPhoneShowcase, type AuraPreset } from './LandingPhoneShowcase';
import { TiltCard } from './TiltCard';
import { BTN } from '../utils/buttonStyles';

interface LandingPageProps {
  theme: 'dark' | 'light';
  isSignedIn: boolean;
  userName?: string | null;
  onToggleTheme: () => void;
  onLaunchApp: () => void;
  onExploreMusic: () => void;
  onOpenRadio: () => void;
  onSignIn: () => void;
}

const FEATURES = [
  {
    icon: Zap,
    title: '320kbps Instant Audio',
    desc: 'Stream crisp Hindi, Punjabi, English, Bhojpuri, Haryanvi & South Indian tracks with instant warm preloading.',
  },
  {
    icon: Video,
    title: 'Song ↔ Video Switcher',
    desc: 'Switch seamlessly between 320kbps audio mode and official embedded YouTube music videos with 1 tap.',
  },
  {
    icon: Sparkles,
    title: 'AI Vibe DJ',
    desc: 'Describe any mood, weather, or workout prompt and generate a custom playable playlist immediately.',
  },
  {
    icon: Sliders,
    title: '10-Band EQ & DSP Studio',
    desc: 'Fine-tune audio frequencies, toggle Slowed + Reverb, Nightcore, Spatial 3D, and Rain/Vinyl ambience.',
  },
  {
    icon: Download,
    title: 'Offline Vault & Local Files',
    desc: 'Save eligible tracks to browser IndexedDB for zero-internet playback, or import MP3, FLAC, WAV & M4A.',
  },
  {
    icon: Globe2,
    title: 'Live FM & Playlist Importer',
    desc: 'Tune into global Live FM radio stations or import public Spotify & YouTube playlists right into NEXORA.',
  },
];

const LANGUAGES = [
  { name: 'Hindi & Bollywood', tone: 'from-[#8B5CF6]/30 to-[#EC4899]/20', desc: 'Trending hits & classics' },
  { name: 'Punjabi Beats', tone: 'from-[#F59E0B]/30 to-[#EF4444]/20', desc: 'Urban pop & bhangra' },
  { name: 'English Global', tone: 'from-[#38BDF8]/30 to-[#6366F1]/20', desc: 'Pop, hip-hop & R&B' },
  { name: 'South Indian', tone: 'from-[#10B981]/30 to-[#06B6D4]/20', desc: 'Tamil, Telugu & Malayalam' },
  { name: 'Bhojpuri & Haryanvi', tone: 'from-[#A855F7]/30 to-[#F97316]/20', desc: 'High-energy regional hits' },
  { name: 'Lo-Fi & Chill', tone: 'from-[#6366F1]/30 to-[#38BDF8]/20', desc: 'Focus, rain & night drives' },
];

const STUDIO_CURVES: Record<string, { label: string; metric: string; bars: number[] }> = {
  Bollywood: { label: 'Warm Vocals & Strings', metric: '94% Clarity', bars: [52, 60, 74, 86, 82, 68, 58, 64] },
  'Hip-Hop': { label: 'Deep Sub-Bass Punch', metric: '+6 dB Sub', bars: [92, 84, 66, 48, 52, 60, 70, 78] },
  'Lo-Fi': { label: 'Soft Vinyl Low-Pass', metric: '74 BPM Chill', bars: [68, 62, 56, 52, 46, 38, 30, 26] },
  'Spatial 3D': { label: 'Wide Stereo Stage', metric: '360° Field', bars: [74, 58, 48, 66, 80, 90, 82, 72] },
};

export function LandingPage({
  theme,
  isSignedIn,
  userName,
  onToggleTheme,
  onLaunchApp,
  onExploreMusic,
  onOpenRadio,
  onSignIn,
}: LandingPageProps) {
  const [scrolled, setScrolled] = useState(false);
  const [aura, setAura] = useState<AuraPreset>(AURA_PRESETS[0]);
  const [sceneMode, setSceneMode] = useState<SceneMode>('reactor');
  const [audioReactiveOn, setAudioReactiveOn] = useState(false);
  const [audioEnergy, setAudioEnergy] = useState(0);
  const [curveKey, setCurveKey] = useState<string>('Bollywood');
  const [previewMode, setPreviewMode] = useState<'audio' | 'video'>('audio');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioRafRef = useRef<number | null>(null);
  const beatTimerRef = useRef<number | null>(null);

  const { scrollY } = useScroll();
  const heroTextY = useTransform(scrollY, [0, 600], [0, 56]);
  const heroPhoneY = useTransform(scrollY, [0, 600], [0, -34]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const stopReactiveBeat = () => {
    if (beatTimerRef.current) {
      window.clearInterval(beatTimerRef.current);
      beatTimerRef.current = null;
    }
    if (audioRafRef.current) {
      window.cancelAnimationFrame(audioRafRef.current);
      audioRafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setAudioEnergy(0);
    setAudioReactiveOn(false);
  };

  useEffect(() => {
    return () => stopReactiveBeat();
  }, []);

  const toggleReactiveBeat = () => {
    if (audioReactiveOn) {
      stopReactiveBeat();
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      const master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(analyser);
      analyser.connect(ctx.destination);

      const triggerKickAndPad = (step: number) => {
        const now = ctx.currentTime;
        // Soft punchy sub-kick
        const kick = ctx.createOscillator();
        const kGain = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(125, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.16);
        kGain.gain.setValueAtTime(0.65, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        kick.connect(kGain);
        kGain.connect(master);
        kick.start(now);
        kick.stop(now + 0.26);

        // Shimmering synth chord every 4 beats
        if (step % 4 === 0) {
          const chords = [
            [220, 261.63, 329.63],
            [174.61, 220, 261.63],
            [196, 246.94, 293.66],
            [164.81, 246.94, 329.63],
          ];
          const chord = chords[(step / 4) % chords.length];
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 820;
          lp.connect(master);
          chord.forEach((hz) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(hz, now);
            g.gain.setValueAtTime(0.001, now);
            g.gain.exponentialRampToValueAtTime(0.11, now + 0.2);
            g.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
            osc.connect(g);
            g.connect(lp);
            osc.start(now);
            osc.stop(now + 1.9);
          });
        }
      };

      let beat = 0;
      triggerKickAndPad(beat++);
      beatTimerRef.current = window.setInterval(() => {
        triggerKickAndPad(beat++);
      }, 480);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const pump = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < 12; i++) sum += data[i] || 0;
        const norm = Math.min(1, sum / (12 * 200));
        setAudioEnergy(norm);
        audioRafRef.current = window.requestAnimationFrame(pump);
      };
      audioRafRef.current = window.requestAnimationFrame(pump);
      setAudioReactiveOn(true);
    } catch {
      setAudioReactiveOn(false);
    }
  };

  const gradientBg = `linear-gradient(135deg, ${aura.from}, ${aura.to})`;
  const activeCurve = STUDIO_CURVES[curveKey];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#050509] text-[#F8FAFC]">
      {/* Fixed Full-Viewport Real-Time WebGL 3D Audio Reactor */}
      <div className="fixed inset-0 z-0 opacity-95">
        <Hero3DScene
          aura={aura}
          theme={theme}
          mode={sceneMode}
          audioEnergy={audioEnergy}
        />
      </div>
      {/* Subtle scrim so typography remains effortlessly legible over the 3D WebGL world */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[1] ${
          theme === 'dark'
            ? 'bg-[radial-gradient(circle_at_70%_45%,transparent_12%,rgba(5,5,9,0.58)_68%,rgba(5,5,9,0.88)_100%)]'
            : 'bg-[radial-gradient(circle_at_70%_45%,rgba(244,246,251,0.18)_10%,rgba(244,246,251,0.68)_70%,rgba(244,246,251,0.88)_100%)]'
        }`}
      />

      {/* Scroll-Aware Liquid Glass Navbar */}
      <header
        className={`pt-safe fixed left-0 right-0 top-0 z-40 transition-all duration-300 ${
          scrolled ? 'liquid-glass border-b border-white/10 pb-3' : 'bg-transparent pb-4'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 sm:px-8">
          <a href="#hero" className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl shadow-lg"
              style={{ backgroundImage: gradientBg }}
            >
              <div className="flex h-4 items-end gap-[2.5px]">
                <span className="h-2.5 w-[2.5px] rounded-full bg-white animate-nexora-eq-1" />
                <span className="h-4 w-[2.5px] rounded-full bg-white animate-nexora-eq-2" />
                <span className="h-3 w-[2.5px] rounded-full bg-cyan-100 animate-nexora-eq-3" />
              </div>
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-[#F8FAFC]">
              NEXORA <span className="text-[#22D3EE]">MUSIC</span>
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#94A3B8] md:flex">
            <a href="#hero" className="transition-colors hover:text-[#F8FAFC]">Home</a>
            <a href="#demo" className="transition-colors hover:text-[#F8FAFC]">Studio</a>
            <a href="#discover" className="transition-colors hover:text-[#F8FAFC]">Languages</a>
            <a href="#features" className="transition-colors hover:text-[#F8FAFC]">Features</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={BTN.icon}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-200" /> : <Moon className="h-4 w-4 text-[#C4B5FD]" />}
            </button>
            <button
              type="button"
              onClick={isSignedIn ? onLaunchApp : onSignIn}
              className={`hidden sm:inline-flex ${BTN.secondary}`}
            >
              {isSignedIn ? userName?.split(' ')[0] || 'Account' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={onLaunchApp}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] px-4 py-2 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-[1.03] whitespace-nowrap shrink-0"
              style={{ backgroundImage: gradientBg }}
            >
              <span>Launch App</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* A. Cinematic Split Hero + Live Interactive 3D Phone Stage */}
      <section
        id="hero"
        className="pointer-events-none relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-5 pb-14 pt-28 sm:px-8"
      >
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Left Copy Column (scroll-linked parallax) */}
          <motion.div
            style={{ y: heroTextY }}
            className="pointer-events-auto text-center lg:col-span-6 lg:text-left"
          >
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#161621]/90 px-4 py-1.5 text-xs font-medium text-[#F8FAFC] backdrop-blur-md"
            >
              <Move3d className="h-3.5 w-3.5 text-[#22D3EE]" />
              <span>Real-Time WebGL 3D · Drag Background to Orbit 360°</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-[#F8FAFC] sm:text-6xl"
            >
              BEYOND MUSIC.
              <span
                className="mt-1 block bg-clip-text text-transparent"
                style={{ backgroundImage: gradientBg }}
              >
                BEYOND SOUND.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.14 }}
              className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#94A3B8] sm:text-lg lg:mx-0"
            >
              Drag anywhere to spin the 3D WebGL audio reactor, turn on live 3D beat sync so all 48 equalizer bars dance to real sound, and explore the floating 3D phone studio.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.22 }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
            >
              <button
                type="button"
                onClick={onLaunchApp}
                className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] px-6 py-3 text-sm font-semibold text-white shadow-xl transition-transform hover:scale-[1.02] whitespace-nowrap shrink-0"
                style={{ backgroundImage: gradientBg }}
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Play Experience</span>
              </button>
              <button
                type="button"
                onClick={toggleReactiveBeat}
                className={`inline-flex items-center gap-2 rounded-lg border px-5 py-3 text-sm font-medium backdrop-blur-md transition-colors whitespace-nowrap shrink-0 ${
                  audioReactiveOn
                    ? 'border-[#22D3EE] bg-[#22D3EE]/20 text-[#22D3EE]'
                    : 'border-[#272739] bg-[#161621]/90 text-[#F4F4F7] hover:border-[#22D3EE]/50 hover:text-[#22D3EE]'
                }`}
              >
                {audioReactiveOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>{audioReactiveOn ? '3D Beat Active' : 'Play 3D Beat'}</span>
              </button>
            </motion.div>

            {/* Capability Metrics */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
              {['320kbps AAC', '10-Band EQ', 'AI Vibe DJ', 'Offline Vault', 'Live FM'].map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-white/10 bg-[#111428]/80 px-3 py-1.5 text-xs font-medium text-[#94A3B8] backdrop-blur-sm"
                >
                  {tag}
                </span>
              ))}
            </div>

            {/* Live Aura Waveform Ribbon */}
            <div className="mt-8 flex h-10 items-end justify-center gap-1.5 lg:justify-start" aria-hidden="true">
              {Array.from({ length: 24 }).map((_, i) => (
                <motion.span
                  key={i}
                  className="w-1.5 rounded-full"
                  style={{ backgroundImage: gradientBg }}
                  animate={{ height: [10, 14 + ((i * 7) % 26) + audioEnergy * 18, 10] }}
                  transition={{
                    duration: audioReactiveOn ? 0.45 : 1.3 + (i % 5) * 0.2,
                    repeat: Infinity,
                    delay: i * 0.05,
                    ease: 'easeInOut',
                  }}
                />
              ))}
            </div>
          </motion.div>

          {/* Right True 3D Phone Stage */}
          <motion.div
            style={{ y: heroPhoneY }}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.12 }}
            className="lg:col-span-6"
          >
            <LandingPhoneShowcase
              aura={aura}
              userName={userName}
              onLaunchApp={onLaunchApp}
              onOpenRadio={onOpenRadio}
            />
          </motion.div>
        </div>

        {/* Interactive 3D Mode + Studio Aura Control Dock */}
        <div className="pointer-events-auto mt-12 flex flex-wrap items-center justify-center gap-3">
          {/* 3D WebGL Sculpture Switcher */}
          <div
            role="radiogroup"
            aria-label="3D scene mode"
            className="liquid-glass inline-flex items-center gap-1.5 rounded-2xl px-2.5 py-2"
          >
            {(
              [
                { id: 'reactor', label: '3D Reactor' },
                { id: 'vinyl', label: '3D Vinyl' },
                { id: 'tunnel', label: '3D Tunnel' },
              ] as Array<{ id: SceneMode; label: string }>
            ).map((item) => {
              const active = sceneMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSceneMode(item.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                    active ? 'bg-[#7C3AED] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                  style={active ? { backgroundImage: gradientBg } : undefined}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Live Aura Palette Bar */}
          <div
            role="radiogroup"
            aria-label="Studio accent palette"
            className="liquid-glass inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl px-4 py-2"
          >
            <span className="mr-1 text-xs font-medium text-[#94A3B8]">Aura</span>
            {AURA_PRESETS.map((preset) => {
              const active = preset.id === aura.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setAura(preset)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? 'border-white/25 bg-[#161621] text-[#F8FAFC]'
                      : 'border-transparent text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full ring-2 ring-white/20"
                    style={{ backgroundImage: `linear-gradient(135deg, ${preset.from}, ${preset.to})` }}
                  />
                  <span className="hidden sm:inline">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* B. Interactive Bento Studio Showcase (EQ Chart + Radial Ring + Audio↔Video Switch) */}
      <section id="demo" className="relative z-10 mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#22D3EE]">
              Interactive Studio
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#F8FAFC] sm:text-4xl">
              Built like a native flagship app.
            </h2>
          </div>
          <button type="button" onClick={onLaunchApp} className={BTN.secondary}>
            Open Full Studio →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Card 1: Animated EQ Frequency Chart */}
          <div className="liquid-glass rounded-3xl p-7 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-[#22D3EE]">Live Acoustic Curve</div>
                <h3 className="mt-1 font-display text-xl font-bold text-[#F8FAFC]">
                  {activeCurve.label}
                </h3>
              </div>
              <span className="rounded-full border border-[#272739] bg-[#161621] px-3 py-1 text-xs font-semibold text-[#F8FAFC]">
                {activeCurve.metric}
              </span>
            </div>

            <div className="mt-6 flex h-44 items-end gap-3 rounded-2xl border border-[#272739] bg-[#090B18] px-5 pb-4 pt-6">
              {activeCurve.bars.map((val, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <motion.div
                    animate={{ height: `${val}%` }}
                    transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                    className="w-full rounded-t-xl"
                    style={{ backgroundImage: gradientBg }}
                  />
                  <span className="font-mono text-xs text-[#94A3B8]">
                    {['32', '64', '125', '250', '1k', '4k', '8k', '16k'][i]}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {Object.keys(STUDIO_CURVES).map((key) => {
                const active = key === curveKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCurveKey(key)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#7C3AED] text-white'
                        : 'border border-[#272739] bg-[#161621] text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                    style={active ? { backgroundImage: gradientBg } : undefined}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 2: Circular Fidelity Ring */}
          <div className="liquid-glass flex flex-col items-center justify-between rounded-3xl p-7 text-center lg:col-span-5">
            <div>
              <div className="text-xs font-medium text-[#C4B5FD]">Fidelity Engine</div>
              <h3 className="mt-1 font-display text-xl font-bold text-[#F8FAFC]">
                Instant Preload &amp; Lossless Feel
              </h3>
            </div>

            <div className="relative my-5 flex h-44 w-44 items-center justify-center">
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
                  initial={{ strokeDashoffset: 314 }}
                  whileInView={{ strokeDashoffset: 18 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.1, ease: 'easeOut' }}
                />
              </svg>
              <div>
                <div className="font-display text-3xl font-bold text-[#F8FAFC]">320</div>
                <div className="text-xs text-[#94A3B8]">kbps AAC</div>
              </div>
            </div>

            <p className="max-w-xs text-xs leading-relaxed text-[#94A3B8]">
              Next track warms up in the background for near-zero skip latency and full offline playback via IndexedDB.
            </p>
          </div>

          {/* Card 3: Interactive Song ↔ Video Switcher */}
          <div className="liquid-glass rounded-3xl p-7 lg:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-[#22D3EE]">Seamless Mode Switch</div>
                <h3 className="mt-1 font-display text-2xl font-bold text-[#F8FAFC]">
                  One tap between 320kbps Audio &amp; Official Video
                </h3>
              </div>
              <div className="grid grid-cols-2 rounded-xl border border-[#272739] bg-[#161621] p-1">
                {(['audio', 'video'] as const).map((mode) => {
                  const active = previewMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPreviewMode(mode)}
                      className={`relative rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                        active ? 'text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="bento-mode-pill"
                          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                          className="absolute inset-0 rounded-lg bg-[#7C3AED]"
                          style={{ backgroundImage: gradientBg }}
                        />
                      )}
                      <span className="relative z-10">{mode === 'audio' ? '320k Audio' : 'Official Video'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence mode="wait">
              {previewMode === 'audio' ? (
                <motion.div
                  key="preview-audio"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="mt-6 grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#272739] bg-[#090B18] p-5 sm:grid-cols-3"
                >
                  <div className="flex items-center gap-4 sm:col-span-2">
                    <img src={artNordic} alt="Audio mode preview" className="h-20 w-20 rounded-2xl object-cover" />
                    <div>
                      <div className="text-base font-semibold text-[#F8FAFC]">Background Studio Audio</div>
                      <div className="mt-0.5 text-xs text-[#94A3B8]">
                        10-Band EQ · Synced Karaoke Lyrics · Slowed + Reverb · Rain/Vinyl Ambience
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-start sm:justify-end">
                    <button
                      type="button"
                      onClick={onLaunchApp}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2.5 text-xs font-semibold text-white"
                      style={{ backgroundImage: gradientBg }}
                    >
                      <Waves className="h-4 w-4" />
                      <span>Open Player</span>
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="preview-video"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="mt-6 grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#272739] bg-[#090B18] p-5 sm:grid-cols-3"
                >
                  <div className="flex items-center gap-4 sm:col-span-2">
                    <img src={heroStudio} alt="Video mode preview" className="h-20 w-32 rounded-2xl object-cover" />
                    <div>
                      <div className="text-base font-semibold text-[#F8FAFC]">Official YouTube Music Videos</div>
                      <div className="mt-0.5 text-xs text-[#94A3B8]">
                        Auto-pauses background audio when watching, keeps a live Up Next video queue.
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-start sm:justify-end">
                    <button
                      type="button"
                      onClick={onLaunchApp}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] px-4 py-2.5 text-xs font-semibold text-white"
                      style={{ backgroundImage: gradientBg }}
                    >
                      <Video className="h-4 w-4" />
                      <span>Watch Mode</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* C. Discover Your Sound */}
      <section id="discover" className="relative z-10 mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#22D3EE]">
              Discover Your Sound
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#F8FAFC] sm:text-4xl">
              Every language. Every mood.
            </h2>
          </div>
          <button type="button" onClick={onExploreMusic} className={BTN.secondary}>
            Open Search &amp; Discovery →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LANGUAGES.map((lang, i) => (
            <motion.button
              key={lang.name}
              type="button"
              onClick={onExploreMusic}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: i * 0.05 }}
              className={`rounded-2xl border border-white/10 bg-gradient-to-br ${lang.tone} p-6 text-left backdrop-blur-md transition-all hover:-translate-y-1 hover:border-[#22D3EE]/50`}
            >
              <div className="text-lg font-semibold text-[#F8FAFC]">{lang.name}</div>
              <div className="mt-1 text-xs text-[#94A3B8]">{lang.desc}</div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* D. Why NEXORA */}
      <section id="features" className="relative z-10 mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="mb-12 text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-[#22D3EE]">Why NEXORA</span>
          <h2 className="mt-2 font-display text-3xl font-bold text-[#F8FAFC] sm:text-4xl">
            Built for listeners who care about sound &amp; craft.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <TiltCard key={f.title} maxTilt={8} className="rounded-2xl">
                <div className="h-full rounded-2xl border border-white/10 bg-[#090B18]/85 p-6 backdrop-blur-md transition-all hover:border-[#22D3EE]/45 hover:bg-[#111428]">
                  <div
                    style={{ backgroundImage: gradientBg, transform: 'translateZ(26px)' }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-lg"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-[#F8FAFC]">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">{f.desc}</p>
                </div>
              </TiltCard>
            );
          })}
        </div>
      </section>

      {/* E. Final CTA */}
      <section className="relative z-10 mx-auto max-w-5xl px-5 py-20 text-center sm:px-8">
        <div className="liquid-glass relative overflow-hidden rounded-3xl p-10 sm:p-16">
          <img
            src={artHorizon}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.08]"
          />
          <div className="relative z-10">
            <Disc3 className="mx-auto h-10 w-10 text-[#22D3EE]" />
            <h2 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-5xl">
              ENTER YOUR MUSIC UNIVERSE
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[#94A3B8] sm:text-base">
              No clutter, no compromises. Launch NEXORA MUSIC for high-resolution streaming, live FM radio, AI Vibe DJ, and offline vault playback.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={onLaunchApp}
                className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] px-7 py-3.5 text-sm font-semibold text-white shadow-xl transition-transform hover:scale-[1.03]"
                style={{ backgroundImage: gradientBg }}
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Launch NEXORA MUSIC</span>
              </button>
              <button type="button" onClick={onOpenRadio} className={BTN.secondary}>
                <Radio className="h-4 w-4 text-[#22D3EE]" />
                <span>Open Live FM</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* F. Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#050509]/90 px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
              style={{ backgroundImage: gradientBg }}
            >
              <Disc3 className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display text-sm font-bold text-[#F8FAFC]">NEXORA MUSIC</div>
              <div className="text-xs text-[#94A3B8]">Beyond Music. Beyond Sound.</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-[#94A3B8]">
            <a href="#hero" className="hover:text-[#F8FAFC]">Home</a>
            <a href="#demo" className="hover:text-[#F8FAFC]">Studio</a>
            <a href="#discover" className="hover:text-[#F8FAFC]">Languages</a>
            <button type="button" onClick={onLaunchApp} className="hover:text-[#F8FAFC]">Launch App</button>
            <button type="button" onClick={onOpenRadio} className="hover:text-[#F8FAFC]">Live FM</button>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#22D3EE]" />
            <span>Personal Edition · React + Web Audio</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
