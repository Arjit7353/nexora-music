import { type ReactNode, useEffect, useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  glare?: boolean;
  floating?: boolean;
  gyro?: boolean;
}

/**
 * Hardware-accelerated 3D perspective card with spring-damped mouse & mobile gyroscope parallax,
 * dynamic specular glare, and optional subtle floating idle motion.
 */
export function TiltCard({
  children,
  className = '',
  maxTilt = 8,
  glare = true,
  floating = false,
  gyro = false,
}: TiltCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);

  const rotateX = useSpring(rawY, { stiffness: 240, damping: 24 });
  const rotateY = useSpring(rawX, { stiffness: 240, damping: 24 });

  const glareBg = useMotionTemplate`radial-gradient(280px circle at ${glareX}% ${glareY}%, rgba(139,92,246,0.22), rgba(56,189,248,0.08) 40%, transparent 70%)`;

  useEffect(() => {
    if (!gyro || typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      const clampedGamma = Math.max(-20, Math.min(20, e.gamma));
      const clampedBeta = Math.max(-20, Math.min(20, e.beta - 35));
      rawX.set((clampedGamma / 20) * maxTilt);
      rawY.set(-(clampedBeta / 20) * maxTilt);
      glareX.set(50 + (clampedGamma / 20) * 35);
      glareY.set(50 + (clampedBeta / 20) * 35);
    };

    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [glareX, glareY, gyro, maxTilt, rawX, rawY]);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawX.set((px - 0.5) * maxTilt * 2);
    rawY.set(-(py - 0.5) * maxTilt * 2);
    glareX.set(px * 100);
    glareY.set(py * 100);
  };

  const handleLeave = () => {
    setHovered(false);
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseEnter={() => setHovered(true)}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transformPerspective: 950,
        rotateX,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
      className={`relative will-change-transform ${floating ? 'animate-nexora-float' : ''} ${className}`}
    >
      {children}
      {glare && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          style={{
            background: glareBg,
            opacity: hovered ? 1 : 0,
          }}
        />
      )}
    </motion.div>
  );
}
