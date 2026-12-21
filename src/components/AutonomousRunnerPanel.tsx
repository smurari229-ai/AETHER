import { useState } from 'react';
import { Check, Code2, Copy, Download, Globe, Play } from 'lucide-react';
import type { AgentArtifact, AgentRunResult } from '../types/aether';

interface AutonomousRunnerPanelProps {
  hardwareProfile: string;
  offlineMode: boolean;
  onOpenArtifactInCodeLab: (artifact: AgentArtifact) => void;
  onLogRun: (goal: string, ok: boolean, detail?: string) => void;
}

const SAMPLE_GOALS = [
  'Build a Python MQTT script that reads Raspberry Pi CPU temp and sends it to AETHER',
  'Create an ESP32 Wi-Fi relay controller JSON schema and Arduino sketch',
  'Write a Node.js webhook listener that triggers Night Lock on HTTP POST',
];

export function AutonomousRunnerPanel({
  hardwareProfile,
  offlineMode,
  onOpenArtifactInCodeLab,
  onLogRun,
}: AutonomousRunnerPanelProps) {
  const [goal, setGoal] = useState('');
  const [enableSearch, setEnableSearch] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [runs, setRuns] = useState<AgentRunResult[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleRun = async (customGoal?: string) => {
    const text = (customGoal ?? goal).trim();
    if (!text || isRunning) return;
    setError(null);

    if (offlineMode) {
      setError('Autonomous Task Runner requires Cloud AGI mode (Gemini Helium). Switch out of Offline Edge Mode to run.');
      return;
    }

    setIsRunning(true);
    try {
      const resp = await fetch('/api/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: text, enableSearch, hardwareProfile }),
      });
      let data: Record<string, unknown> = {};
      try {
        data = (await resp.json()) as Record<string, unknown>;
      } catch {
        throw new Error('Server se invalid response mila.');
      }
      if (!resp.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : `Task failed (${resp.status})`);
      }

      const result: AgentRunResult = {
        goal: String(data.goal || text),
        summary: String(data.summary || ''),
        steps: Array.isArray(data.steps) ? (data.steps as AgentRunResult['steps']) : [],
        artifacts: Array.isArray(data.artifacts) ? (data.artifacts as AgentRunResult['artifacts']) : [],
        sources: Array.isArray(data.sources) ? (data.sources as AgentRunResult['sources']) : [],
        latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : 0,
        createdAt: String(data.createdAt || new Date().toISOString()),
      };
      setRuns((prev) => [result, ...prev.slice(0, 9)]);
      if (!customGoal) setGoal('');
      onLogRun(text, true, `${result.steps.length} steps · ${result.artifacts.length} artifacts`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to execute task.';
      setError(`Kuch galat ho gaya, dobara try karein. (${msg})`);
      onLogRun(text, false, msg);
    } finally {
      setIsRunning(false);
    }
  };

  const downloadArtifact = (art: AgentArtifact) => {
    const blob = new Blob([art.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = art.title;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyArtifact = (art: AgentArtifact, key: string) => {
    navigator.clipboard?.writeText(art.content).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="hud-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-100">Autonomous Task Runner</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            AI planning, code drafts, and isolated Python verification powered by <span className="font-mono text-cyan-300">gemini-helium</span>. It does not execute shell commands, deploy code, or control physical devices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEnableSearch((v) => !v)}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono border transition-colors ${
            enableSearch
              ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
              : 'border-slate-700 text-slate-400 hover:text-slate-200'
          }`}
        >
          <Globe className="w-3 h-3" />
          Link Research {enableSearch ? 'On' : 'Off'}
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleRun();
        }}
        className="hud-panel p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Describe any task to plan, analyze, and draft..."
            className="flex-1 px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
          />
          <button
            type="submit"
            disabled={!goal.trim() || isRunning}
            className="flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {isRunning ? 'Planning...' : 'Generate Plan'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_GOALS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => void handleRun(g)}
              disabled={isRunning}
              className="px-2.5 py-1 text-[11px] border border-slate-800 bg-slate-950/70 text-slate-400 hover:text-cyan-200 hover:border-cyan-500/40 disabled:opacity-45 transition-colors text-left"
            >
              {g}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {runs.map((run, rIdx) => (
        <article key={`${run.createdAt}-${rIdx}`} className="hud-panel p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-100">{run.goal}</h3>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{run.summary}</p>
            </div>
            <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">{run.latencyMs}ms</span>
          </div>

          <div className="border-t border-slate-800/80 pt-3 space-y-1.5">
            <div className="font-mono text-[10px] uppercase text-cyan-400">Planned Steps</div>
            {run.steps.map((s, i) => (
              <div key={i} className="text-xs flex gap-2">
                <span className="font-mono text-emerald-400 shrink-0">{i + 1}.</span>
                <div>
                  <span className="font-medium text-slate-100">{s.label}</span>
                  {s.detail && <span className="text-slate-400"> — {s.detail}</span>}
                </div>
              </div>
            ))}
          </div>

          {run.artifacts.length > 0 && (
            <div className="border-t border-slate-800/80 pt-3 space-y-2.5">
              <div className="font-mono text-[10px] uppercase text-cyan-400">Generated Artifacts</div>
              {run.artifacts.map((art, aIdx) => {
                const cKey = `${rIdx}-${aIdx}`;
                return (
                  <div key={cKey} className="border border-slate-800 bg-[#03060c] overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-800 bg-slate-900/60">
                      <span className="font-mono text-[11px] text-cyan-200">
                        {art.title} · {art.language}
                      </span>
                      <div className="flex items-center gap-2.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => onOpenArtifactInCodeLab(art)}
                          className="flex items-center gap-1 text-slate-300 hover:text-cyan-200"
                        >
                          <Code2 className="w-3 h-3" />
                          Code Lab
                        </button>
                        <button
                          type="button"
                          onClick={() => copyArtifact(art, cKey)}
                          className="flex items-center gap-1 text-slate-300 hover:text-cyan-200"
                        >
                          {copiedKey === cKey ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          {copiedKey === cKey ? 'Copied' : 'Copy'}
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadArtifact(art)}
                          className="flex items-center gap-1 text-slate-300 hover:text-cyan-200"
                        >
                          <Download className="w-3 h-3" />
                          Download
                        </button>
                      </div>
                    </div>
                    <pre className="p-3 overflow-x-auto hud-scroll font-mono text-[11px] leading-relaxed text-slate-200 max-h-60">
                      <code>{art.content}</code>
                    </pre>
                  </div>
                );
              })}
            </div>
          )}

          {run.sources.length > 0 && (
            <div className="border-t border-slate-800/80 pt-2 flex flex-wrap gap-x-3 gap-y-1">
              {run.sources.map((src, sIdx) => (
                <a
                  key={sIdx}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[10px] text-cyan-300 hover:underline truncate max-w-[240px]"
                >
                  {src.title || src.url}
                </a>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
