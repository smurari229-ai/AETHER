import { useEffect, useRef } from 'react';
import type { BiometricScenario, BiometricState, EnvironmentState, HudAccent } from '../types/aether';

interface TelemetryPanelProps {
  biometrics: BiometricState;
  environment: EnvironmentState;
  accent: HudAccent;
  onScenarioChange: (scenario: BiometricScenario) => void;
}

const SCENARIOS: Array<{ id: BiometricScenario; label: string }> = [
  { id: 'resting', label: 'Rest' },
  { id: 'focused', label: 'Focus' },
  { id: 'active', label: 'Active' },
  { id: 'stress', label: 'Stress' },
];

export function TelemetryPanel({
  biometrics,
  environment,
  accent,
  onScenarioChange,
}: TelemetryPanelProps) {
  const ecgRef = useRef<HTMLCanvasElement | null>(null);
  const hrRef = useRef(biometrics.heartRate);
  const accentRef = useRef(accent);
  const scenarioRef = useRef(biometrics.scenario);

  hrRef.current = biometrics.heartRate;
  accentRef.current = accent;
  scenarioRef.current = biometrics.scenario;

  useEffect(() => {
    const canvas = ecgRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const samples: number[] = Array.from({ length: 140 }, () => 0);
    let seededReduced = false;
    let phase = 0;
    let rafId = 0;

    // Realistic P-Q-R-S-T cardiac cycle shape
    const sampleECG = (p: number) => {
      const x = p % 1;
      if (x > 0.1 && x < 0.18) return Math.sin(((x - 0.1) / 0.08) * Math.PI) * 0.16; // P wave
      if (x >= 0.25 && x < 0.28) return -((x - 0.25) / 0.03) * 0.22; // Q dip
      if (x >= 0.28 && x < 0.32) return -0.22 + ((x - 0.28) / 0.04) * 1.18; // R spike up
      if (x >= 0.32 && x < 0.36) return 0.96 - ((x - 0.32) / 0.04) * 1.3; // S drop
      if (x >= 0.36 && x < 0.4) return -0.34 + ((x - 0.36) / 0.04) * 0.34;
      if (x > 0.5 && x < 0.66) return Math.sin(((x - 0.5) / 0.16) * Math.PI) * 0.28; // T wave
      return (Math.random() - 0.5) * 0.02;
    };

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 260;
      const h = canvas.clientHeight || 84;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const beatsPerSec = hrRef.current / 60;
      if (!prefersReduced) {
        phase += beatsPerSec * 0.016;
        samples.push(sampleECG(phase));
        if (samples.length > 140) samples.shift();
      } else if (!seededReduced) {
        for (let i = 0; i < samples.length; i++) samples[i] = sampleECG(i / 45);
        seededReduced = true;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Subtle oscilloscope coordinate grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 21) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const strokeColor =
        scenarioRef.current === 'stress'
          ? '#f59e0b'
          : accentRef.current === 'emerald'
            ? '#10b981'
            : accentRef.current === 'amber'
              ? '#f59e0b'
              : '#22d3ee';

      const midY = h * 0.62;
      const amp = h * 0.48;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const x = (i / (samples.length - 1)) * w;
        const y = midY - samples[i] * amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Leading tip phosphor point
      const lastY = midY - samples[samples.length - 1] * amp;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(w - 2, lastY, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const hrStatus =
    biometrics.heartRate > 100
      ? { text: 'Elevated', color: 'text-amber-400' }
      : { text: 'Nominal', color: 'text-emerald-400' };

  const co2Status =
    environment.co2 > 800
      ? { text: 'High CO2', color: 'text-amber-400' }
      : { text: 'Clean Air', color: 'text-emerald-400' };

  const stressStatus =
    biometrics.stress >= 65
      ? { text: 'Elevated', color: 'text-rose-400' }
      : biometrics.stress >= 40
        ? { text: 'Moderate', color: 'text-amber-400' }
        : { text: 'Optimal', color: 'text-emerald-400' };

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Biometric Monitoring */}
      <section className="hud-panel p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold tracking-wide text-slate-100">
            Biometric Monitor
          </h2>
          <span className={`font-mono text-xs ${hrStatus.color}`}>● {hrStatus.text}</span>
        </div>

        <div className="text-[11px] font-mono text-slate-500 -mt-1.5">
          Simulated edge sensor feed · ECG / PPG
        </div>

        <div className="border border-slate-800/90 bg-slate-950/60 p-1.5">
          <canvas ref={ecgRef} className="w-full h-[78px] block" />
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-1">
          <MetricCell label="Heart Rate" value={`${biometrics.heartRate}`} unit="bpm" />
          <MetricCell label="Blood SpO2" value={`${biometrics.spo2}`} unit="%" />
          <MetricCell label="Neural Focus" value={`${biometrics.focus}`} unit="%" />
          <MetricCell
            label="Stress Index"
            value={`${biometrics.stress}`}
            unit="/100"
            note={stressStatus.text}
            noteClass={stressStatus.color}
          />
          <MetricCell label="Core Temp" value={biometrics.bodyTemp.toFixed(1)} unit="°C" />
          <MetricCell label="HRV" value={`${biometrics.hrv}`} unit="ms" />
        </div>

        <div className="pt-2 border-t border-slate-800/80">
          <div className="text-[11px] text-slate-400 mb-1.5">Sensor Scenario</div>
          <div className="grid grid-cols-4 gap-1 bg-slate-950/70 p-1 border border-slate-800/80">
            {SCENARIOS.map((sc) => {
              const active = biometrics.scenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onScenarioChange(sc.id)}
                  className={`py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {sc.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Environmental Monitoring */}
      <section className="hud-panel p-4 flex flex-col gap-3 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold tracking-wide text-slate-100">
            Environment Array
          </h2>
          <span className={`font-mono text-xs ${co2Status.color}`}>● {co2Status.text}</span>
        </div>

        <div className="text-[11px] font-mono text-slate-500 -mt-1.5">
          Simulated environment model · no physical sensors connected
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <MetricCell label="Room Temp" value={environment.roomTemp.toFixed(1)} unit="°C" />
          <MetricCell label="Humidity" value={`${environment.humidity}`} unit="%" />
          <MetricCell label="CO2 Level" value={`${environment.co2}`} unit="ppm" />
          <MetricCell label="Ambient Noise" value={`${environment.noiseDb}`} unit="dB" />
          <MetricCell label="Pressure" value={`${environment.pressureHpa}`} unit="hPa" />
          <MetricCell label="Grid Load" value={environment.powerDrawKw.toFixed(2)} unit="kW" />
        </div>

        <div className="mt-auto pt-2 border-t border-slate-800/80 space-y-2">
          <BarGauge
            label="Air Quality Saturation"
            value={Math.max(10, Math.min(100, Math.round(100 - (environment.co2 - 380) / 8)))}
            colorClass={environment.co2 > 800 ? 'bg-amber-400' : 'bg-cyan-400'}
          />
          <BarGauge
            label="Power Utilization"
            value={Math.min(100, Math.round((environment.powerDrawKw / 2.2) * 100))}
            colorClass={environment.powerDrawKw > 1.5 ? 'bg-amber-400' : 'bg-emerald-400'}
          />
        </div>
      </section>
    </div>
  );
}

function MetricCell({
  label,
  value,
  unit,
  note,
  noteClass,
}: {
  label: string;
  value: string;
  unit: string;
  note?: string;
  noteClass?: string;
}) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-slate-400 truncate">{label}</div>
      <div className="flex items-baseline gap-1 mt-0.5">
        <span className="font-mono tabular-nums text-lg font-semibold text-slate-100 leading-none">
          {value}
        </span>
        <span className="font-mono text-[10px] uppercase text-slate-500">{unit}</span>
      </div>
      {note && <div className={`font-mono text-[10px] mt-0.5 ${noteClass || 'text-slate-400'}`}>{note}</div>}
    </div>
  );
}

function BarGauge({ label, value, colorClass }: { label: string; value: number; colorClass: string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-slate-400">{label}</span>
        <span className="font-mono tabular-nums text-slate-300">{value}%</span>
      </div>
      <div className="h-1.5 bg-slate-800/90 overflow-hidden">
        <div
          className={`h-full transition-transform duration-300 origin-left ${colorClass}`}
          style={{ transform: `scaleX(${Math.max(0.02, value / 100)})` }}
        />
      </div>
    </div>
  );
}
