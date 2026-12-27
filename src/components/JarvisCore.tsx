import { useEffect, useRef } from 'react';
import { ACCENT_THEMES, type AccentColor, type AssistantState } from '../types';

interface JarvisCoreProps {
  state: AssistantState;
  accentColor: AccentColor;
  audioLevelRef: React.MutableRefObject<number>;
  onClick: () => void;
  size?: number;
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sides: number,
  rotation: number
) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = rotation + (i * Math.PI * 2) / sides;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function JarvisCore({
  state,
  accentColor,
  audioLevelRef,
  onClick,
  size = 380,
}: JarvisCoreProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<AssistantState>(state);
  const accentRef = useRef<AccentColor>(accentColor);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    accentRef.current = accentColor;
  }, [accentColor]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phase = 0;
    let smoothLevel = 0;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(size * dpr);
      const targetH = Math.round(size * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const s = size / 380;
      const currentState = stateRef.current;
      const theme = ACCENT_THEMES[accentRef.current] || ACCENT_THEMES.cyan;
      const amber = accentRef.current === 'amber' ? '#22D3EE' : '#F59E0B';

      const rawTarget = Math.min(1, Math.max(0, audioLevelRef.current));
      const syntheticPulse =
        currentState === 'speaking'
          ? 0.34 + Math.abs(Math.sin(phase * 6.4)) * 0.36 + Math.abs(Math.cos(phase * 11.1)) * 0.16
          : currentState === 'thinking'
            ? 0.24 + Math.sin(phase * 4.2) * 0.08
            : currentState === 'listening'
              ? 0.2 + Math.sin(phase * 3.6) * 0.09
              : 0.07 + Math.sin(phase * 1.35) * 0.04;

      const target = Math.max(rawTarget, syntheticPulse * 0.7);
      smoothLevel += (target - smoothLevel) * Math.min(1, dt * 11);

      const speedMult =
        prefersReduced
          ? 0.1
          : currentState === 'thinking'
            ? 2.2
            : currentState === 'speaking'
              ? 1.45
              : currentState === 'listening'
                ? 1.2
                : 0.55;
      phase += dt * speedMult;

      // Ambient deep plasma halo
      const haloR = (176 + smoothLevel * 22) * s;
      const halo = ctx.createRadialGradient(cx, cy, 18 * s, cx, cy, haloR);
      halo.addColorStop(0, `${theme.primary}44`);
      halo.addColorStop(0.32, `${theme.primary}1D`);
      halo.addColorStop(0.68, `${theme.secondary}0C`);
      halo.addColorStop(1, 'rgba(2, 6, 11, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle outermost faint circular hairline guide
      ctx.beginPath();
      ctx.arc(cx, cy, 166 * s, 0, Math.PI * 2);
      ctx.strokeStyle = `${theme.primary}1F`;
      ctx.lineWidth = 1 * s;
      ctx.stroke();

      // Iconic warm amber calibration sweep arc (right/lower-right edge matching reference)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phase * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 152 * s, -Math.PI * 0.34, Math.PI * 0.24);
      ctx.strokeStyle = amber;
      ctx.lineWidth = (currentState === 'thinking' ? 4.2 : 3.2) * s;
      ctx.shadowColor = amber;
      ctx.shadowBlur = 12 * s;
      ctx.stroke();

      // Secondary amber short tick highlight on left arc
      ctx.beginPath();
      ctx.arc(0, 0, 152 * s, Math.PI * 0.92, Math.PI * 1.18);
      ctx.strokeStyle = `${amber}99`;
      ctx.lineWidth = 2.2 * s;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();

      // Outer radial crisp dot-tick ring (audio reactive)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-phase * 0.08);
      const outerTicks = 72;
      for (let i = 0; i < outerTicks; i++) {
        const angle = (i / outerTicks) * Math.PI * 2;
        const wave = Math.abs(Math.sin(angle * 6 + phase * 2.8));
        const rInner = 140 * s;
        const len =
          (currentState === 'speaking' || currentState === 'listening'
            ? 4.5 + smoothLevel * 14 * wave
            : 4.5 + (i % 6 === 0 ? 3 : 0)) * s;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * rInner, Math.sin(angle) * rInner);
        ctx.lineTo(Math.cos(angle) * (rInner + len), Math.sin(angle) * (rInner + len));
        ctx.strokeStyle = i % 3 === 0 ? `${theme.text}E6` : `${theme.primary}75`;
        ctx.lineWidth = (i % 6 === 0 ? 2.4 : 1.7) * s;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();

      // Iconic thick turbine segmented arc ring (cyan blocks)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(phase * 0.34);
      const blockCount = 18;
      const step = (Math.PI * 2) / blockCount;
      for (let i = 0; i < blockCount; i++) {
        // Leave occasional gaps matching authentic JARVIS turbine ring
        if (i === 4 || i === 13) continue;
        const start = i * step + 0.06;
        const end = start + step * (i % 3 === 0 ? 0.68 : 0.44);
        ctx.beginPath();
        ctx.arc(0, 0, 122 * s, start, end);
        ctx.strokeStyle =
          i % 4 === 0
            ? `${theme.text}EE`
            : `${theme.primary}${currentState === 'thinking' ? 'DD' : 'B8'}`;
        ctx.lineWidth = (i % 3 === 0 ? 11.5 : 8.5) * s;
        ctx.stroke();
      }
      ctx.restore();

      // Counter-rotating fine inner dial ticks
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-phase * 0.25);
      const midTicks = 48;
      for (let i = 0; i < midTicks; i++) {
        const angle = (i / midTicks) * Math.PI * 2;
        const len = (i % 4 === 0 ? 10 : 5.5) * s;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 98 * s, Math.sin(angle) * 98 * s);
        ctx.lineTo(Math.cos(angle) * (98 * s + len), Math.sin(angle) * (98 * s + len));
        ctx.strokeStyle = i % 4 === 0 ? `${theme.text}AA` : `${theme.primary}55`;
        ctx.lineWidth = 1.4 * s;
        ctx.stroke();
      }
      ctx.restore();

      // Concentric glowing teal depth rings
      const depthRadii = [88, 72, 56];
      depthRadii.forEach((r, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r * s * (1 + smoothLevel * (idx === 2 ? 0.08 : 0.03)), 0, Math.PI * 2);
        ctx.fillStyle = `${theme.primary}${idx === 0 ? '14' : idx === 1 ? '22' : '30'}`;
        ctx.fill();
        ctx.strokeStyle = `${theme.primary}${idx === 0 ? '55' : '78'}`;
        ctx.lineWidth = 1.3 * s;
        ctx.stroke();
      });

      // Signature overlapping dual rotating hexagonal wireframes
      ctx.save();
      ctx.translate(cx, cy);
      const hexR = (80 + smoothLevel * 12) * s;

      ctx.save();
      ctx.rotate(phase * 0.24);
      drawPolygon(ctx, hexR, 6, 0);
      ctx.strokeStyle = `${theme.text}E6`;
      ctx.lineWidth = 1.9 * s;
      ctx.shadowColor = theme.primary;
      ctx.shadowBlur = 12 * s;
      ctx.stroke();

      // Subtle inner connecting diagonals
      for (let i = 0; i < 3; i++) {
        const a1 = (i * Math.PI * 2) / 6;
        const a2 = a1 + Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a1) * hexR, Math.sin(a1) * hexR);
        ctx.lineTo(Math.cos(a2) * hexR, Math.sin(a2) * hexR);
        ctx.strokeStyle = `${theme.primary}38`;
        ctx.lineWidth = 1 * s;
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.rotate(-phase * 0.18 + Math.PI / 6);
      drawPolygon(ctx, hexR * 0.88, 6, 0);
      ctx.strokeStyle = `${theme.primary}C8`;
      ctx.lineWidth = 1.5 * s;
      ctx.stroke();
      ctx.restore();
      ctx.shadowBlur = 0;
      ctx.restore();

      // Core plasma orb
      const coreScale = 1 + smoothLevel * 0.18;
      const coreR = 30 * s * coreScale;
      const coreGlow = ctx.createRadialGradient(cx, cy, 1, cx, cy, coreR * 1.9);
      coreGlow.addColorStop(0, '#FFFFFF');
      coreGlow.addColorStop(0.32, '#E0F7FF');
      coreGlow.addColorStop(0.62, theme.primary);
      coreGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 1.9, 0, Math.PI * 2);
      ctx.fillStyle = coreGlow;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 0.78, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      // Live expanding ripple on listening / speaking
      if (currentState === 'listening' || currentState === 'speaking') {
        const rp = (phase * 0.85) % 1;
        const rr = (58 + rp * 110) * s;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.strokeStyle = currentState === 'listening' ? amber : theme.primary;
        ctx.globalAlpha = (1 - rp) * (0.35 + smoothLevel * 0.35);
        ctx.lineWidth = 1.8 * s;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [size, audioLevelRef]);

  const labelMap: Record<AssistantState, string> = {
    idle: 'Click core or press Tab to speak',
    listening: 'Listening — click core or press Tab to stop',
    thinking: 'Processing response',
    speaking: 'Speaking — click core to interrupt',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      data-sfx="custom"
      aria-label={labelMap[state]}
      className="relative group rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 transition-transform duration-200 hover:scale-[1.015] active:scale-[0.985] cursor-pointer"
      style={{ width: size, height: size }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="block rounded-full"
      />
    </button>
  );
}
