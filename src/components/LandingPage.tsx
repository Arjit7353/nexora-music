import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Disc3,
  Download,
  Globe2,
  Headphones,
  Heart,
  Layers,
  ListMusic,
  Moon,
  Play,
  Radio,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Video,
  Waves,
  Zap,
} from 'lucide-react';
import artHorizon from '../assets/images/art_midnight_horizon_1798431612690.jpg';
import artNordic from '../assets/images/art_nordic_drift_1798431612490.jpg';
import artObsidian from '../assets/images/art_obsidian_pulse_1798431612162.jpg';
import artSolar from '../assets/images/art_solar_static_1798431612854.jpg';
import artVelvet from '../assets/images/art_velvet_echoes_1798431613878.jpg';
import heroStudio from '../assets/images/hero_listening_studio_1798431612286.jpg';
import { TiltCard } from './TiltCard';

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

const UNIVERSE_CARDS = [
  { img: artHorizon, label: 'Curated Playlists', sub: 'Mood, language & trending mixes' },
  { img: artObsidian, label: 'Albums & Singles', sub: 'Full-resolution artwork & audio' },
  { img: artVelvet, label: 'Artist Discovery', sub: 'Real singer photos & smart radio' },
];

const PARTICLES = [
  { top: '14%', left: '12%', size: 4, delay: 0 },
  { top: '28%', left: '84%', size: 6, delay: 0.8 },
  { top: '66%', left: '8%', size: 5, delay: 1.4 },
  { top: '78%', left: '90%', size: 4, delay: 0.4 },
  { top: '42%', left: '48%', size: 3, delay: 2.0 },
  { top: '18%', left: '62%', size: 5, delay: 1.1 },
];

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

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#050509] text-[#F8FAFC]">
      {/* Ambient Neon Lighting */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#8B5CF6]/20 blur-[120px]" />
        <div className="absolute -right-40 top-20 h-[480px] w-[480px] rounded-full bg-[#38BDF8]/15 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 h-[420px] w-[420px] rounded-full bg-[#A855F7]/12 blur-[120px]" />
        {PARTICLES.map((p, idx) => (
          <motion.span
            key={idx}
            className="absolute rounded-full bg-[#38BDF8]/60"
            style={{ top: p.top, left: p.left, width: p.size, height: p.size }}
            animate={{ y: [0, -18, 0], opacity: [0.25, 0.85, 0.25] }}
            transition={{ duration: 4.5 + idx * 0.4, repeat: Infinity, delay: p.delay, ease: 'easeInOut' }}
          />
        ))}
      </div>

      {/* Scroll-Aware Transparent -> Liquid Glass Navbar */}
      <header
        className={`pt-safe fixed left-0 right-0 top-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'liquid-glass border-b border-white/10 pb-3'
            : 'bg-transparent pb-4'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 sm:px-8">
          <a href="#hero" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] via-[#A855F7] to-[#38BDF8] shadow-lg shadow-[#8B5CF6]/30">
              <div className="flex h-4 items-end gap-[2.5px]">
                <span className="h-2.5 w-[2.5px] rounded-full bg-white animate-nexora-eq-1" />
                <span className="h-4 w-[2.5px] rounded-full bg-white animate-nexora-eq-2" />
                <span className="h-3 w-[2.5px] rounded-full bg-cyan-200 animate-nexora-eq-3" />
              </div>
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              NEXORA <span className="text-[#38BDF8]">MUSIC</span>
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#CBD5E1] md:flex">
            <a href="#hero" className="transition-colors hover:text-white">Home</a>
            <a href="#discover" className="transition-colors hover:text-white">Discover</a>
            <a href="#features" className="transition-colors hover:text-white">Features</a>
            <a href="#visuals" className="transition-colors hover:text-white">About</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-[#8B5CF6]" />}
            </button>
            <button
              type="button"
              onClick={isSignedIn ? onLaunchApp : onSignIn}
              className="hidden rounded-xl border border-white/12 bg-white/5 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/10 sm:inline-flex"
            >
              {isSignedIn ? userName?.split(' ')[0] || 'Account' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={onLaunchApp}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-[#8B5CF6]/25 transition-transform hover:scale-[1.03]"
            >
              <span>Launch App</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* A. Cinematic Hero Section */}
      <section id="hero" className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col items-center justify-center px-5 pb-16 pt-28 sm:px-8 lg:flex-row lg:gap-12">
        <div className="max-w-2xl text-center lg:text-left">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-4 py-1.5 text-xs font-medium text-[#E9D5FF]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Next-Generation Music &amp; Audio Studio</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-6xl lg:text-7xl"
          >
            BEYOND MUSIC.
            <span className="mt-1 block bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#38BDF8] bg-clip-text text-transparent">
              BEYOND SOUND.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16 }}
            className="mt-5 text-base text-[#94A3B8] sm:text-lg"
          >
            Your Music. Your Universe. Your Experience. Stream, watch, visualize, and save your favorite tracks offline with real-time 3D audio visuals.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.24 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
          >
            <button
              type="button"
              onClick={onLaunchApp}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#38BDF8] px-7 py-3.5 text-sm font-semibold text-white shadow-xl shadow-[#8B5CF6]/30 transition-transform hover:scale-[1.03]"
            >
              <Play className="h-4 w-4 fill-white" />
              <span>Play Experience</span>
            </button>
            <button
              type="button"
              onClick={onExploreMusic}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-white/10"
            >
              <Headphones className="h-4 w-4 text-[#38BDF8]" />
              <span>Explore Music</span>
            </button>
          </motion.div>

          {/* Animated Waveform Ribbon */}
          <div className="mt-10 flex items-end justify-center gap-1.5 lg:justify-start" aria-hidden="true">
            {Array.from({ length: 24 }).map((_, i) => (
              <motion.span
                key={i}
                className="w-1.5 rounded-full bg-gradient-to-t from-[#8B5CF6] to-[#38BDF8]"
                animate={{ height: [10, 14 + ((i * 7) % 24), 10] }}
                transition={{
                  duration: 1.4 + (i % 5) * 0.22,
                  repeat: Infinity,
                  delay: i * 0.05,
                  ease: 'easeInOut',
                }}
              />
            ))}
          </div>
        </div>

        {/* Floating 3D Album Artwork + Rotating Vinyl Record */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.75, delay: 0.15 }}
          className="relative mt-14 flex w-full max-w-[380px] items-center justify-center lg:mt-0 lg:max-w-[440px]"
        >
          {/* Rotating Vinyl Disc emerging behind artwork */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            className="absolute -right-4 top-6 h-[240px] w-[240px] rounded-full border-4 border-[#1E1E2E] bg-[radial-gradient(circle,#1e1b4b_18%,#090B18_19%,#12131f_42%,#050509_65%,#111_100%)] shadow-2xl sm:h-[290px] sm:w-[290px]"
            aria-hidden="true"
          >
            <div className="absolute inset-0 m-auto h-16 w-16 rounded-full border-2 border-[#8B5CF6]/50 bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8]" />
            <div className="absolute inset-0 m-auto h-4 w-4 rounded-full bg-[#050509]" />
          </motion.div>

          <TiltCard maxTilt={11} floating gyro className="relative z-10 w-[260px] rounded-3xl sm:w-[320px]">
            <div className="overflow-hidden rounded-3xl border border-white/15 bg-[#090B18] p-2.5 shadow-2xl shadow-[#8B5CF6]/25">
              <img
                src={artSolar}
                alt="NEXORA featured album artwork"
                className="aspect-square w-full rounded-2xl object-cover"
              />
              <div className="mt-3 flex items-center justify-between px-1.5 pb-1">
                <div>
                  <div className="text-sm font-semibold text-white">Midnight Resonance</div>
                  <div className="text-xs text-[#94A3B8]">NEXORA Studio · 320kbps HD</div>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#8B5CF6] text-white shadow-md">
                  <Play className="h-4 w-4 fill-white translate-x-[1px]" />
                </div>
              </div>
            </div>
          </TiltCard>
        </motion.div>
      </section>

      {/* B. Discover Your Sound */}
      <section id="discover" className="relative z-10 mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#38BDF8]">Discover Your Sound</span>
            <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
              Every language. Every mood.
            </h2>
          </div>
          <button
            type="button"
            onClick={onExploreMusic}
            className="text-sm font-medium text-[#38BDF8] hover:underline"
          >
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
              className={`group rounded-2xl border border-white/10 bg-gradient-to-br ${lang.tone} p-6 text-left backdrop-blur-md transition-all hover:-translate-y-1 hover:border-[#8B5CF6]/50`}
            >
              <div className="text-lg font-semibold text-white">{lang.name}</div>
              <div className="mt-1 text-xs text-[#CBD5E1]">{lang.desc}</div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* C. Your Music Universe */}
      <section className="relative z-10 mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="mb-10 text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-[#A855F7]">Your Music Universe</span>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Playlists, albums &amp; artists in 3D depth.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {UNIVERSE_CARDS.map((card, i) => (
            <TiltCard key={card.label} maxTilt={8} className="rounded-3xl">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                onClick={onLaunchApp}
                className="cursor-pointer overflow-hidden rounded-3xl border border-white/10 bg-[#090B18]/80 p-3 backdrop-blur-xl transition-colors hover:border-[#38BDF8]/40"
              >
                <img src={card.img} alt={card.label} loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
                <div className="p-3">
                  <div className="text-base font-semibold text-white">{card.label}</div>
                  <div className="mt-0.5 text-xs text-[#94A3B8]">{card.sub}</div>
                </div>
              </motion.div>
            </TiltCard>
          ))}
        </div>
      </section>

      {/* D. Immersive Player Preview + E. Smart Radio */}
      <section className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 gap-6 px-5 py-20 sm:px-8 lg:grid-cols-2">
        <div className="liquid-glass flex flex-col justify-between rounded-3xl p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#38BDF8]">
              <Disc3 className="h-4 w-4" />
              Immersive Player
            </span>
            <h3 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
              Studio controls meets live synced karaoke lyrics.
            </h3>
            <p className="mt-2 text-sm text-[#94A3B8]">
              Switch between Song and official YouTube Video, adjust 10-band EQ, toggle Slowed + Reverb or Spatial 3D, and mix Rain or Vinyl ambience right inside Now Playing.
            </p>
          </div>
          <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#050509]/80 p-4">
            <div className="flex items-center gap-4">
              <img src={artNordic} alt="Now playing preview" className="h-16 w-16 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-white">Adaptive Audio Engine</div>
                <div className="truncate text-xs text-[#94A3B8]">10-Band EQ · Live Spectrum · Lyrics</div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8] text-white">
                <Waves className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
              {['Studio', 'Slowed + Reverb', 'Nightcore', 'Spatial 3D', 'Rain Ambience'].map((chip) => (
                <span key={chip} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[#CBD5E1]">
                  {chip}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="liquid-glass flex flex-col justify-between rounded-3xl p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#A855F7]">
              <Radio className="h-4 w-4" />
              Smart Radio &amp; Live FM
            </span>
            <h3 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
              Infinite autoplay tuned to your taste.
            </h3>
            <p className="mt-2 text-sm text-[#94A3B8]">
              Start a personalized Song Radio from any track, let Infinite Autoplay queue similar vibes automatically, or tune into live Indian &amp; global FM stations.
            </p>
          </div>
          <div className="mt-6">
            <img
              src={heroStudio}
              alt="NEXORA Smart Radio Studio"
              loading="lazy"
              className="aspect-[16/8] w-full rounded-2xl object-cover border border-white/10"
            />
            <button
              type="button"
              onClick={onOpenRadio}
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 py-2.5 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8] hover:text-[#050509]"
            >
              <Radio className="h-4 w-4" />
              <span>Open Live FM Radio</span>
            </button>
          </div>
        </div>
      </section>

      {/* F. Visual Experience + G. Your Library */}
      <section id="visuals" className="relative z-10 mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="liquid-glass rounded-3xl p-6">
            <Heart className="h-6 w-6 text-[#A855F7]" />
            <h3 className="mt-4 text-lg font-semibold text-white">Favorites &amp; History</h3>
            <p className="mt-1.5 text-sm text-[#94A3B8]">
              Keep your liked songs, listening history, and taste profile synced locally and optionally via Google Sign-In.
            </p>
          </div>
          <div className="liquid-glass rounded-3xl p-6">
            <Download className="h-6 w-6 text-[#38BDF8]" />
            <h3 className="mt-4 text-lg font-semibold text-white">Offline Vault</h3>
            <p className="mt-1.5 text-sm text-[#94A3B8]">
              Download supported tracks straight into your browser IndexedDB vault for zero-internet listening anywhere.
            </p>
          </div>
          <div className="liquid-glass rounded-3xl p-6">
            <ListMusic className="h-6 w-6 text-[#8B5CF6]" />
            <h3 className="mt-4 text-lg font-semibold text-white">Playlists &amp; Importer</h3>
            <p className="mt-1.5 text-sm text-[#94A3B8]">
              Build custom playlists or paste public Spotify &amp; YouTube playlist links to match and play instantly.
            </p>
          </div>
        </div>
      </section>

      {/* H. Why NEXORA */}
      <section id="features" className="relative z-10 mx-auto max-w-7xl px-5 py-20 sm:px-8">
        <div className="mb-12 text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-[#38BDF8]">Why NEXORA</span>
          <h2 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
            Built for listeners who care about sound &amp; craft.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-white/10 bg-[#090B18]/75 p-6 backdrop-blur-md transition-all hover:border-[#8B5CF6]/45 hover:bg-[#111428]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6]/25 to-[#38BDF8]/20 text-[#38BDF8]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* I. Final CTA */}
      <section className="relative z-10 mx-auto max-w-5xl px-5 py-24 text-center sm:px-8">
        <div className="liquid-glass rounded-3xl p-10 sm:p-16">
          <Layers className="mx-auto h-9 w-9 text-[#38BDF8]" />
          <h2 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            ENTER YOUR MUSIC UNIVERSE
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-[#94A3B8] sm:text-base">
            No clutter, no compromises. Launch NEXORA MUSIC and experience high-resolution audio, 3D visuals, and intelligent discovery.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onLaunchApp}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-8 py-4 text-sm font-semibold text-white shadow-xl shadow-[#8B5CF6]/30 transition-transform hover:scale-[1.03]"
            >
              <Play className="h-4 w-4 fill-white" />
              <span>Launch NEXORA MUSIC</span>
            </button>
          </div>
        </div>
      </section>

      {/* J. Premium Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-[#050509]/90 px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8]">
              <Disc3 className="h-4 w-4 text-white" />
            </div>
            <div>
              <div className="font-display text-sm font-bold text-white">NEXORA MUSIC</div>
              <div className="text-[11px] text-[#64748B]">Beyond Music. Beyond Sound.</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-[#94A3B8]">
            <a href="#hero" className="hover:text-white">Home</a>
            <a href="#discover" className="hover:text-white">Discover</a>
            <a href="#features" className="hover:text-white">Features</a>
            <button type="button" onClick={onLaunchApp} className="hover:text-white">Launch App</button>
            <button type="button" onClick={onOpenRadio} className="hover:text-white">Live FM</button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Personal Edition · React + Web Audio</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
