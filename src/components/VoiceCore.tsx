import { useEffect, useRef } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import type { HudAccent } from '../types/aether';

export type CoreState = 'idle' | 'listening' | 'processing' | 'speaking' | 'offline';

interface VoiceCoreProps {
  state: CoreState;
  audioLevel: number;
  accent: HudAccent;
  offlineMode: boolean;
  onToggleListen: () => void;
  voiceSupported: boolean;
  autoSpeak: boolean;
  onToggleAutoSpeak: () => void;
}

const ACCENT_RGB: Record<HudAccent, [number, number, number]> = {
  cyan: [34, 211, 238],
  emerald: [16, 185, 129],
  amber: [245, 158, 11],
};

const STATE_LABELS: Record<CoreState, string> = {
  idle: 'Ready — Tap core or press Space to speak',
  listening: 'Listening — Live voice input active',
  processing: 'Processing — Reasoning & executing tools',
  speaking: 'Speaking — Voice synthesis output',
  offline: 'Offline Edge — Local engine ready',
};

export function VoiceCore({
  state,
  audioLevel,
  accent,
  offlineMode,
  onToggleListen,
  voiceSupported,
  autoSpeak,
  onToggleAutoSpeak,
}: VoiceCoreProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const audioRef = useRef(audioLevel);
  const accentRef = useRef(accent);

  stateRef.current = state;
  audioRef.current = audioLevel;
  accentRef.current = accent;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let t = 0;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 320;
      const cssH = canvas.clientHeight || 200;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      const cx = cssW / 2;
      const cy = cssH / 2;
      const baseR = Math.min(cssW, cssH) * 0.34;
      const currentState = stateRef.current;
      const level = audioRef.current;

      const rgb =
        currentState === 'processing'
          ? [245, 158, 11]
          : currentState === 'speaking'
            ? [16, 185, 129]
            : ACCENT_RGB[accentRef.current];
      const rgba = (a: number) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;

      const speed =
        prefersReduced
          ? 0
          : currentState === 'processing'
            ? 2.6
            : currentState === 'listening'
              ? 1.8
              : currentState === 'speaking'
                ? 2.1
                : 0.55;
      t += 0.016 * speed;

      const energy =
        currentState === 'listening'
          ? 0.25 + level * 1.15
          : currentState === 'speaking'
            ? 0.35 + Math.abs(Math.sin(t * 5.2)) * 0.55
            : currentState === 'processing'
              ? 0.3 + Math.sin(t * 4) * 0.15
              : 0.08 + Math.sin(t * 1.6) * 0.04;

      // Subtle atmospheric core glow
      const glow = ctx.createRadialGradient(cx, cy, baseR * 0.05, cx, cy, baseR * 1.55);
      glow.addColorStop(0, rgba(0.28 + energy * 0.18));
      glow.addColorStop(0.5, rgba(0.08));
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.55, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal precision crosshair
      ctx.strokeStyle = rgba(0.14);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - baseR * 2.1, cy);
      ctx.lineTo(cx - baseR * 1.32, cy);
      ctx.moveTo(cx + baseR * 1.32, cy);
      ctx.lineTo(cx + baseR * 2.1, cy);
      ctx.stroke();

      // Outer azimuth tick ring
      const tickCount = 60;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.18);
      for (let i = 0; i < tickCount; i++) {
        const ang = (i / tickCount) * Math.PI * 2;
        const major = i % 5 === 0;
        const r1 = baseR * 1.18;
        const r2 = baseR * (major ? 1.29 : 1.23);
        ctx.strokeStyle = major ? rgba(0.5) : rgba(0.18);
        ctx.lineWidth = major ? 1.3 : 0.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
        ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
        ctx.stroke();
      }
      ctx.restore();

      // Segmented rotating arc ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-t * 0.6);
      ctx.lineWidth = 2;
      ctx.strokeStyle = rgba(0.68);
      for (let i = 0; i < 3; i++) {
        const start = (i * Math.PI * 2) / 3 + 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, baseR * 1.02, start, start + 1.15);
        ctx.stroke();
      }
      ctx.restore();

      // Reactive radial frequency bars
      const barCount = 48;
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < barCount; i++) {
        const ang = (i / barCount) * Math.PI * 2;
        const wave =
          Math.sin(i * 0.55 + t * 4.5) * 0.5 +
          Math.cos(i * 0.9 - t * 3.1) * 0.5;
        const barLen = baseR * (0.06 + Math.max(0, wave) * energy * 0.34);
        const rIn = baseR * 0.78;
        ctx.strokeStyle = rgba(0.32 + Math.min(0.65, energy * 0.65));
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
        ctx.lineTo(Math.cos(ang) * (rIn + barLen), Math.sin(ang) * (rIn + barLen));
        ctx.stroke();
      }
      ctx.restore();

      // Inner counter-rotating ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.95);
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = rgba(0.55);
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 0.64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Central core iris
      const irisR = baseR * (0.42 + energy * 0.08);
      const irisGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, irisR);
      irisGrad.addColorStop(0, `rgba(240, 253, 255, ${0.85 + energy * 0.12})`);
      irisGrad.addColorStop(0.45, rgba(0.65));
      irisGrad.addColorStop(1, rgba(0.12));
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = rgba(0.9);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const isListening = state === 'listening';

  return (
    <div className="hud-panel px-4 py-3 flex flex-col items-center justify-between gap-2 shrink-0">
      <div className="w-full flex items-center justify-between gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-2 font-mono">
          <span className="text-slate-200 font-medium">AETHER Core</span>
          <span aria-hidden="true">·</span>
          <span>{offlineMode ? 'Local Edge' : 'Gemini Helium'}</span>
        </div>
        <button
          type="button"
          onClick={onToggleAutoSpeak}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            autoSpeak
              ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
              : 'border-slate-700/80 text-slate-400 hover:text-slate-200'
          }`}
          title="Toggle spoken voice replies"
        >
          <Volume2 className="w-3.5 h-3.5" />
          {autoSpeak ? 'Voice Out On' : 'Voice Out Off'}
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleListen}
        disabled={!voiceSupported}
        className="relative w-full h-[176px] flex items-center justify-center group focus-visible:outline-cyan-400 disabled:opacity-60 disabled:cursor-not-allowed"
        aria-label={isListening ? 'Stop voice listening' : 'Start voice listening'}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {isListening ? (
            <Mic className="w-5 h-5 text-slate-950 transition-transform group-hover:scale-110" />
          ) : (
            <MicOff className="w-5 h-5 text-slate-950/80 opacity-80 group-hover:opacity-100 transition-opacity" />
          )}
        </div>
      </button>

      <div className="w-full flex items-center justify-between gap-3 text-xs border-t border-slate-800/80 pt-2">
        <span className="font-mono text-slate-300 truncate">{STATE_LABELS[state]}</span>
        <span className="font-mono text-slate-500 whitespace-nowrap shrink-0">
          {voiceSupported ? (isListening ? 'MIC LIVE' : 'MIC READY') : 'NO MIC API'}
        </span>
      </div>
    </div>
  );
}
