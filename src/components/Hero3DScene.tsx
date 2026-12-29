import { useEffect, useRef } from 'react';
import type { AuraPreset } from './LandingPhoneShowcase';

export type SceneMode = 'reactor' | 'vinyl' | 'tunnel';

interface Hero3DSceneProps {
  aura: AuraPreset;
  theme: 'dark' | 'light';
  mode?: SceneMode;
  audioEnergy?: number;
  className?: string;
}

const VERT_SRC = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Real-time GLSL ES 1.00 3D Raymarched Audio Reactor:
// Sculpted liquid-sound orb + gyroscopic glass rings + studio vinyl disc + Fresnel PBR rim lighting + volumetric glow
const FRAG_SRC = `
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform float uYaw;
uniform float uPitch;
uniform float uZoom;
uniform float uEnergy;
uniform float uMode; // 0 = reactor, 1 = vinyl, 2 = tunnel
uniform float uLight; // 0 = dark, 1 = light
uniform vec3 uColorA;
uniform vec3 uColorB;

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// Returns vec2(signedDistance, materialId)
// matId: 1.0 = liquid core, 2.0 = primary torus ring, 3.0 = cyan outer ring, 4.0 = headphone earcups/vinyl
vec2 mapScene(vec3 p) {
  p.xz = rot2(uYaw) * p.xz;
  p.yz = rot2(uPitch) * p.yz;

  float mode = uMode;

  if (mode > 1.5) {
    // Mode 2: Infinite 3D Neon Soundwave Tunnel
    vec3 q = p;
    q.z = mod(q.z + uTime * 2.2, 2.4) - 1.2;
    q.xy = rot2(p.z * 0.28 + uTime * 0.35) * q.xy;
    float pulse = 0.14 * sin(atan(q.y, q.x) * 8.0 + uTime * 2.5) * (0.4 + uEnergy * 1.4);
    float dRing = length(vec2(length(q.xy) - (1.85 + pulse), q.z)) - 0.08;
    float orb = length(p) - (0.58 + uEnergy * 0.22);
    if (orb < dRing) return vec2(orb, 1.0);
    return vec2(dRing, 2.0);
  }

  // Acoustic harmonic displacement on central 3D sphere
  float disp = (0.065 + uEnergy * 0.17)
    * sin(p.x * 4.8 + uTime * 2.3)
    * sin(p.y * 4.8 - uTime * 1.8)
    * cos(p.z * 4.8 + uTime * 2.0);

  if (mode > 0.5) {
    // Mode 1: Sculpted 3D Vinyl Studio Disc + Dual Floating Tone Rings
    vec3 pv = p;
    pv.yz = rot2(0.55) * pv.yz;
    pv.xz = rot2(uTime * 1.15) * pv.xz;
    float disc = sdRoundBox(vec3(length(pv.xz), pv.y, 0.0), vec3(1.48, 0.035, 0.0), 0.025);
    float hole = 0.22 - length(pv.xz);
    disc = max(disc, hole);
    float labelRing = sdTorus(pv, vec2(0.58, 0.055));
    float groove = sin(length(pv.xz) * 48.0) * 0.004;
    disc += groove;
    float centerOrb = length(pv) - (0.36 + uEnergy * 0.12);
    float rOuter = sdTorus(vec3(p.x, p.y, p.z), vec2(2.05, 0.038));

    vec2 res = vec2(disc, 4.0);
    if (labelRing < res.x) res = vec2(labelRing, 2.0);
    if (centerOrb < res.x) res = vec2(centerOrb, 1.0);
    if (rOuter < res.x) res = vec2(rOuter, 3.0);
    return res;
  }

  // Mode 0: Signature 3D Audio Reactor + Sculpted Gyroscopic Halos + Headphone Arch Hint
  float core = length(p) - (0.86 + uEnergy * 0.14 + disp);

  vec3 r1 = p;
  r1.xy = rot2(uTime * 0.42) * r1.xy;
  r1.yz = rot2(0.92 + uTime * 0.28) * r1.yz;
  float torus1 = sdTorus(r1, vec2(1.52 + uEnergy * 0.08, 0.068));

  vec3 r2 = p;
  r2.yz = rot2(-0.82 + uTime * 0.31) * r2.yz;
  r2.xz = rot2(-uTime * 0.48) * r2.xz;
  float torus2 = sdTorus(r2, vec2(1.92, 0.044));

  // Stylized floating studio earcups orbiting left/right along a curved headband
  vec3 ph = p;
  ph.yz = rot2(-0.22 + sin(uTime * 0.7) * 0.08) * ph.yz;
  float band = sdTorus(ph.xzy, vec2(1.62, 0.055));
  band = max(band, -ph.y - 0.18);
  vec3 cupL = ph - vec3(-1.58, -0.06, 0.0);
  vec3 cupR = ph - vec3( 1.58, -0.06, 0.0);
  cupL.xy = rot2(1.5708) * cupL.xy;
  cupR.xy = rot2(1.5708) * cupR.xy;
  float cups = min(sdTorus(cupL, vec2(0.32, 0.12)), sdTorus(cupR, vec2(0.32, 0.12)));

  vec2 res = vec2(core, 1.0);
  if (torus1 < res.x) res = vec2(torus1, 2.0);
  if (torus2 < res.x) res = vec2(torus2, 3.0);
  if (min(band, cups) < res.x) res = vec2(min(band, cups), 4.0);
  return res;
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0025, 0.0);
  return normalize(vec3(
    mapScene(p + e.xyy).x - mapScene(p - e.xyy).x,
    mapScene(p + e.yxy).x - mapScene(p - e.yxy).x,
    mapScene(p + e.yyx).x - mapScene(p - e.yyx).x
  ));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes.xy) / min(uRes.x, uRes.y);
  vec3 ro = vec3(0.0, 0.08, uZoom);
  vec3 rd = normalize(vec3(uv, -1.55));

  float t = 0.0;
  float mat = 0.0;
  float glowA = 0.0;
  float glowB = 0.0;
  bool hit = false;

  for (int i = 0; i < 56; i++) {
    vec3 p = ro + rd * t;
    vec2 h = mapScene(p);
    float d = h.x;

    if (h.y > 0.5 && h.y < 2.5) {
      glowA += 0.016 / (0.14 + abs(d) * 5.0);
    } else if (h.y >= 2.5) {
      glowB += 0.013 / (0.16 + abs(d) * 5.2);
    }

    if (d < 0.003) {
      hit = true;
      mat = h.y;
      break;
    }
    if (t > 12.0) break;
    t += max(d * 0.85, 0.02);
  }

  vec3 bgDark = vec3(0.02, 0.02, 0.04);
  vec3 bgLight = vec3(0.955, 0.965, 0.985);
  vec3 bg = mix(bgDark, bgLight, uLight);
  vec3 col = bg;

  // Soft radial studio ambience
  float vign = clamp(1.0 - length(uv) * 0.85, 0.0, 1.0);
  col += mix(uColorA, uColorB, 0.5 + 0.5 * uv.y) * vign * mix(0.14, 0.06, uLight);

  if (hit) {
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);
    vec3 viewDir = normalize(ro - p);
    vec3 light1 = normalize(vec3(2.5, 3.0, 3.5));
    vec3 light2 = normalize(vec3(-3.0, -1.5, 2.0));

    float diff1 = max(dot(n, light1), 0.0);
    float diff2 = max(dot(n, light2), 0.0);
    float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
    vec3 refl = reflect(-viewDir, n);
    float spec1 = pow(max(dot(refl, light1), 0.0), 36.0);
    float spec2 = pow(max(dot(refl, light2), 0.0), 22.0);

    vec3 base;
    if (mat < 1.5) {
      // Iridescent liquid core
      float grad = 0.5 + 0.5 * sin(n.x * 2.5 + n.y * 2.5 + uTime * 1.4);
      base = mix(uColorA, uColorB, grad) * (0.45 + 0.8 * diff1);
      base += mix(uColorB, vec3(1.0), 0.5) * fresnel * (1.2 + uEnergy * 0.8);
      base += vec3(1.0) * spec1 * 0.95;
    } else if (mat < 2.5) {
      base = uColorA * (0.55 + 0.75 * diff1) + uColorB * fresnel * 0.9 + vec3(1.0) * spec1 * 0.75;
    } else if (mat < 3.5) {
      base = uColorB * (0.5 + 0.7 * diff2 + 0.4 * diff1) + uColorA * fresnel * 0.85 + vec3(1.0) * spec2 * 0.8;
    } else {
      // Glossy brushed obsidian vinyl / headphones frame
      float sheen = 0.5 + 0.5 * sin(length(p.xy) * 24.0 + uTime * 1.2);
      base = mix(vec3(0.06, 0.07, 0.12), mix(uColorA, uColorB, sheen), 0.28 * fresnel);
      base += vec3(0.95) * spec1 * 0.9 + uColorB * diff2 * 0.45 + uColorA * fresnel * 0.7;
    }

    float fog = smoothstep(4.5, 12.0, t);
    col = mix(base, bg, fog * 0.55);
  }

  // Additive volumetric aura glow
  float glowScale = mix(0.65 + uEnergy * 0.45, 0.18 + uEnergy * 0.14, uLight);
  col += (uColorA * glowA + uColorB * glowB) * glowScale;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '');
  const n = parseInt(cleaned, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function Hero3DScene({
  aura,
  theme,
  mode = 'reactor',
  audioEnergy = 0,
  className = '',
}: Hero3DSceneProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);

  // Refs updated cleanly without re-creating the WebGL context
  const targetColors = useRef<{ a: [number, number, number]; b: [number, number, number] }>({
    a: hexToRgb(aura.from),
    b: hexToRgb(aura.to),
  });
  const targetMode = useRef(0);
  const targetLight = useRef(theme === 'light' ? 1 : 0);
  const targetEnergy = useRef(audioEnergy);

  useEffect(() => {
    targetColors.current = { a: hexToRgb(aura.from), b: hexToRgb(aura.to) };
  }, [aura.from, aura.to]);

  useEffect(() => {
    targetMode.current = mode === 'vinyl' ? 1 : mode === 'tunnel' ? 2 : 0;
  }, [mode]);

  useEffect(() => {
    targetLight.current = theme === 'light' ? 1 : 0;
  }, [theme]);

  useEffect(() => {
    targetEnergy.current = audioEnergy;
  }, [audioEnergy]);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const overlay = overlayRef.current;
    if (!glCanvas || !overlay) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const gl = glCanvas.getContext('webgl', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const ctx2d = overlay.getContext('2d');

    let program: WebGLProgram | null = null;
    let uniforms: Record<string, WebGLUniformLocation | null> = {};

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (vs && fs) {
        program = gl.createProgram();
        if (program) {
          gl.attachShader(program, vs);
          gl.attachShader(program, fs);
          gl.linkProgram(program);
          if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
            gl.useProgram(program);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
              gl.STATIC_DRAW
            );
            const aPos = gl.getAttribLocation(program, 'aPos');
            gl.enableVertexAttribArray(aPos);
            gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

            uniforms = {
              uRes: gl.getUniformLocation(program, 'uRes'),
              uTime: gl.getUniformLocation(program, 'uTime'),
              uYaw: gl.getUniformLocation(program, 'uYaw'),
              uPitch: gl.getUniformLocation(program, 'uPitch'),
              uZoom: gl.getUniformLocation(program, 'uZoom'),
              uEnergy: gl.getUniformLocation(program, 'uEnergy'),
              uMode: gl.getUniformLocation(program, 'uMode'),
              uLight: gl.getUniformLocation(program, 'uLight'),
              uColorA: gl.getUniformLocation(program, 'uColorA'),
              uColorB: gl.getUniformLocation(program, 'uColorB'),
            };
          } else {
            gl.deleteProgram(program);
            program = null;
          }
        }
      }
    }

    // 3D orbiting star/note particle field + 48-bar 3D circular equalizer
    const PARTICLE_COUNT = 160;
    const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / PARTICLE_COUNT);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      return {
        phi,
        theta,
        radius: 2.3 + (i % 7) * 0.28,
        speed: 0.14 + (i % 5) * 0.05,
        size: 1.4 + (i % 3) * 0.9,
      };
    });

    const resize = () => {
      const parent = glCanvas.parentElement;
      if (!parent) return;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      const dprGl = Math.min(window.devicePixelRatio || 1, 1.5);
      const dpr2d = Math.min(window.devicePixelRatio || 1, 2);

      glCanvas.width = Math.max(1, Math.floor(w * dprGl));
      glCanvas.height = Math.max(1, Math.floor(h * dprGl));
      if (gl) gl.viewport(0, 0, glCanvas.width, glCanvas.height);

      overlay.width = Math.max(1, Math.floor(w * dpr2d));
      overlay.height = Math.max(1, Math.floor(h * dpr2d));
      if (ctx2d) ctx2d.setTransform(dpr2d, 0, 0, dpr2d, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    let pointerX = 0;
    let pointerY = 0;
    let dragYaw = 0;
    let dragPitch = 0;
    let isDragging = false;
    let lastDragX = 0;
    let lastDragY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      const ny = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      pointerX = nx;
      pointerY = ny;
      if (isDragging) {
        dragYaw += (e.clientX - lastDragX) * 0.009;
        dragPitch = Math.max(-0.9, Math.min(0.9, dragPitch + (e.clientY - lastDragY) * 0.007));
        lastDragX = e.clientX;
        lastDragY = e.clientY;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    let scrollNorm = 0;
    const onScroll = () => {
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      scrollNorm = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };
    onScroll();

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    overlay.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onScroll, { passive: true });

    let yaw = 0;
    let pitch = 0.14;
    let energy = 0;
    let lightVal = targetLight.current;
    const colA: [number, number, number] = [...targetColors.current.a];
    const colB: [number, number, number] = [...targetColors.current.b];

    let rafId = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const t = prefersReduced ? 0 : (now - start) * 0.001;
      const lerp = (cur: number, dst: number, k: number) => cur + (dst - cur) * k;

      const wantedYaw = pointerX * 0.55 + dragYaw + (prefersReduced ? 0 : Math.sin(t * 0.28) * 0.26) + scrollNorm * 1.1;
      const wantedPitch = Math.max(-0.85, Math.min(0.85, pointerY * 0.32 + dragPitch + 0.16));
      yaw = lerp(yaw, wantedYaw, 0.06);
      pitch = lerp(pitch, wantedPitch, 0.06);

      const breathing = prefersReduced ? 0.12 : 0.18 + 0.12 * Math.sin(t * 2.2) + 0.06 * Math.sin(t * 5.3);
      energy = lerp(energy, Math.max(breathing, targetEnergy.current), 0.14);
      lightVal = lerp(lightVal, targetLight.current, 0.08);

      for (let i = 0; i < 3; i++) {
        colA[i] = lerp(colA[i], targetColors.current.a[i], 0.06);
        colB[i] = lerp(colB[i], targetColors.current.b[i], 0.06);
      }

      const zoom = 5.2 - scrollNorm * 0.9 - energy * 0.35;

      // 1. Render GPU Raymarched 3D Scene
      if (gl && program) {
        gl.useProgram(program);
        gl.uniform2f(uniforms.uRes, glCanvas.width, glCanvas.height);
        gl.uniform1f(uniforms.uTime, t);
        gl.uniform1f(uniforms.uYaw, yaw);
        gl.uniform1f(uniforms.uPitch, pitch);
        gl.uniform1f(uniforms.uZoom, zoom);
        gl.uniform1f(uniforms.uEnergy, energy);
        gl.uniform1f(uniforms.uMode, targetMode.current);
        gl.uniform1f(uniforms.uLight, lightVal);
        gl.uniform3f(uniforms.uColorA, colA[0], colA[1], colA[2]);
        gl.uniform3f(uniforms.uColorB, colB[0], colB[1], colB[2]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      // 2. Render Perspective-Projected 3D Equalizer Ring & Orbiting Particle Field
      if (ctx2d) {
        const w = overlay.clientWidth;
        const h = overlay.clientHeight;
        ctx2d.clearRect(0, 0, w, h);

        const cx = w * 0.5;
        const cy = h * 0.5;
        const scale = Math.min(w, h) * 0.42;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);

        const project = (x: number, y: number, z: number) => {
          const rx = x * cosY - z * sinY;
          const rz = x * sinY + z * cosY;
          const ry = y * cosP - rz * sinP;
          const fz = y * sinP + rz * cosP;
          const depth = fz + zoom;
          if (depth <= 0.4) return null;
          const persp = 3.2 / depth;
          return { x: cx + rx * persp * scale, y: cy - ry * persp * scale, s: persp, z: fz };
        };

        const rgbA = `${Math.round(colA[0] * 255)},${Math.round(colA[1] * 255)},${Math.round(colA[2] * 255)}`;
        const rgbB = `${Math.round(colB[0] * 255)},${Math.round(colB[1] * 255)},${Math.round(colB[2] * 255)}`;

        // 48-Bar True 3D Orbiting Equalizer Ring
        const BARS = 48;
        const eqRadius = 2.08;
        for (let i = 0; i < BARS; i++) {
          const ang = (i / BARS) * Math.PI * 2 + t * 0.35;
          const wave = Math.abs(Math.sin(ang * 4.0 + t * 3.1) * 0.5 + Math.cos(ang * 2.0 - t * 2.4) * 0.5);
          const barH = 0.08 + wave * (0.28 + energy * 0.72);
          const bx = Math.cos(ang) * eqRadius;
          const bz = Math.sin(ang) * eqRadius;
          const p0 = project(bx, -barH * 0.38, bz);
          const p1 = project(bx, barH * 0.62, bz);
          if (!p0 || !p1) continue;
          const alpha = Math.max(0.22, Math.min(0.92, (p0.s - 0.35) * 1.1));
          ctx2d.strokeStyle = i % 2 === 0 ? `rgba(${rgbA},${alpha})` : `rgba(${rgbB},${alpha})`;
          ctx2d.lineWidth = Math.max(1.8, p0.s * 3.6);
          ctx2d.lineCap = 'round';
          ctx2d.beginPath();
          ctx2d.moveTo(p0.x, p0.y);
          ctx2d.lineTo(p1.x, p1.y);
          ctx2d.stroke();
        }

        // Orbiting 3D Acoustic Particles
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const pt = particles[i];
          const theta = pt.theta + t * pt.speed;
          const r = pt.radius + Math.sin(t * 1.5 + i) * 0.08 + energy * 0.2;
          const x = r * Math.sin(pt.phi) * Math.cos(theta);
          const y = r * Math.cos(pt.phi) * 0.75;
          const z = r * Math.sin(pt.phi) * Math.sin(theta);
          const proj = project(x, y, z);
          if (!proj) continue;
          const alpha = Math.max(0.14, Math.min(0.85, (proj.s - 0.3) * 0.95));
          ctx2d.fillStyle = i % 3 === 0 ? `rgba(${rgbB},${alpha})` : `rgba(${rgbA},${alpha})`;
          ctx2d.beginPath();
          ctx2d.arc(proj.x, proj.y, pt.size * proj.s, 0, Math.PI * 2);
          ctx2d.fill();
        }
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      overlay.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll);
      if (gl && program) gl.deleteProgram(program);
    };
  }, []);

  return (
    <div className={`relative h-full w-full overflow-hidden ${className}`}>
      <canvas ref={glCanvasRef} className="block h-full w-full" aria-hidden="true" />
      <canvas
        ref={overlayRef}
        className="absolute inset-0 block h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive 3D audio reactor — drag to rotate"
      />
    </div>
  );
}
