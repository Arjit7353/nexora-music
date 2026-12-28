import { useEffect, useRef } from 'react';

export type VisualizerMode = 'bars' | '3d' | 'wave' | 'orb';

interface AudioVisualizerProps {
  isPlaying: boolean;
  mode: VisualizerMode;
  getFrequencyData: (target: Uint8Array<ArrayBuffer>) => boolean;
  className?: string;
}

export function AudioVisualizer({
  isPlaying,
  mode,
  getFrequencyData,
  className = '',
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const buffer = new Uint8Array(new ArrayBuffer(64));
    let rafId = 0;
    let phase = 0;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const hasLiveAudio = getFrequencyData(buffer);
      let energySum = 0;
      for (let i = 0; i < buffer.length; i++) energySum += buffer[i];

      // Graceful non-reactive gentle ambient line/bars when Web Audio is bypassed or paused
      const useFallback = !hasLiveAudio || energySum === 0;
      phase += isPlaying ? 0.045 : 0.01;

      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#8B5CF6');
      grad.addColorStop(0.5, '#A855F7');
      grad.addColorStop(1, '#38BDF8');

      const getVal = (idx: number, count: number): number => {
        if (!useFallback) {
          return buffer[Math.min(buffer.length - 1, Math.floor((idx / count) * 44))] / 255;
        }
        if (!isPlaying) return 0.08 + 0.02 * Math.sin(phase + idx * 0.35);
        // Smooth breathing sine wave fallback (never random jitter)
        const arch = Math.sin((idx / Math.max(1, count - 1)) * Math.PI);
        return Math.min(0.68, Math.max(0.1, arch * (0.36 + 0.18 * Math.sin(phase + idx * 0.28))));
      };

      if (mode === 'bars') {
        const barCount = 32;
        const gap = 4;
        const barWidth = Math.max(3, (width - gap * (barCount - 1)) / barCount);
        ctx.fillStyle = grad;
        for (let i = 0; i < barCount; i++) {
          const v = getVal(i, barCount);
          const barH = Math.max(3, v * (height - 6));
          const x = i * (barWidth + gap);
          const y = height - barH;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barH, Math.min(4, barWidth / 2));
          ctx.fill();
        }
      } else if (mode === '3d') {
        const barCount = 24;
        const horizon = height * 0.68;
        const gap = 5;
        const barWidth = Math.max(4, (width - gap * (barCount - 1)) / barCount);
        for (let i = 0; i < barCount; i++) {
          const v = getVal(i, barCount);
          const barH = Math.max(3, v * (horizon - 4));
          const x = i * (barWidth + gap);
          const topY = horizon - barH;
          const depth = 3;

          // Front face
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, topY, barWidth, barH, 2);
          ctx.fill();

          // Top 3D cap
          ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
          ctx.beginPath();
          ctx.moveTo(x, topY);
          ctx.lineTo(x + depth, topY - depth);
          ctx.lineTo(x + barWidth + depth, topY - depth);
          ctx.lineTo(x + barWidth, topY);
          ctx.closePath();
          ctx.fill();

          // Soft mirror reflection below horizon
          const reflH = Math.min(height - horizon, barH * 0.42);
          const reflGrad = ctx.createLinearGradient(0, horizon, 0, horizon + reflH);
          reflGrad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
          reflGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
          ctx.fillStyle = reflGrad;
          ctx.fillRect(x, horizon + 1, barWidth, reflH);
        }
      } else if (mode === 'wave') {
        const points = 56;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= points; i++) {
          const v = getVal(i, points);
          const x = (i / points) * width;
          const mid = height / 2;
          const amp = (v - 0.1) * (height * 0.8) * Math.sin(i * 0.65 + phase);
          const y = mid + amp * 0.65;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        const cx = width / 2;
        const cy = height / 2;
        const baseR = Math.min(width, height) * 0.22;
        const rings = 3;
        for (let r = 0; r < rings; r++) {
          const v = getVal(r * 6 + 2, 24);
          ctx.strokeStyle = r === 0 ? '#38BDF8' : r === 1 ? '#A855F7' : '#8B5CF6';
          ctx.lineWidth = r === 0 ? 2.4 : 1.8;
          ctx.globalAlpha = 0.85 - r * 0.2;
          ctx.beginPath();
          ctx.arc(cx, cy, baseR + r * 8 + v * 12, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [getFrequencyData, isPlaying, mode]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`h-14 w-full ${className}`}
    />
  );
}
