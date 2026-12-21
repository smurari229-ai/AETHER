import { useRef, useState } from 'react';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import type { AetherExportSnapshot, LearnedLesson, PermissionMatrix } from '../types/aether';

interface MemoryViewProps {
  lessons: LearnedLesson[];
  permissions: PermissionMatrix;
  hardwareProfile: string;
  onAddLesson: (category: string, rule: string, correctionFrom?: string) => void;
  onToggleLesson: (id: string) => void;
  onDeleteLesson: (id: string) => void;
  onExportBrain: () => void;
  onImportBrain: (snapshot: AetherExportSnapshot) => void;
}

const CATEGORIES = ['Saved Memory', 'Correction', 'Preference', 'Language', 'Coding', 'Smart Home', 'Transparency'];

export function MemoryView({
  lessons,
  permissions,
  hardwareProfile,
  onAddLesson,
  onToggleLesson,
  onDeleteLesson,
  onExportBrain,
  onImportBrain,
}: MemoryViewProps) {
  const [category, setCategory] = useState('Correction');
  const [rule, setRule] = useState('');
  const [correctionFrom, setCorrectionFrom] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rule.trim()) return;
    onAddLesson(category, rule.trim(), correctionFrom.trim() || undefined);
    setRule('');
    setCorrectionFrom('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AetherExportSnapshot;
        if (!parsed || parsed.schema !== 'aether-open-brain-v1' || !Array.isArray(parsed.devices)) {
          setImportError('Invalid snapshot format. Expected an aether-open-brain-v1 JSON export.');
          return;
        }
        onImportBrain(parsed);
      } catch {
        setImportError('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeLessons = lessons.filter((l) => l.active);

  return (
    <div className="space-y-4">
      <div className="hud-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-100">Self-Learning Memory & Open Brain</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {activeLessons.length} active rules injected into every command · Portable JSON brain for open-source deployment
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleFileChange} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-slate-700 text-slate-200 hover:border-cyan-500/50 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Brain JSON
          </button>
          <button
            type="button"
            onClick={onExportBrain}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export Brain JSON
          </button>
        </div>
      </div>

      {importError && (
        <div className="border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">{importError}</div>
      )}

      {/* Teach new lesson / mistake correction */}
      <form onSubmit={handleSubmit} className="hud-panel p-4 space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-100">Teach AETHER a Rule or Correction</h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={rule}
            onChange={(e) => setRule(e.target.value)}
            placeholder="What should AETHER always do? (e.g., Always explain Python code line-by-line in Hinglish)"
            className="md:col-span-5 px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500"
            required
          />
          <input
            type="text"
            value={correctionFrom}
            onChange={(e) => setCorrectionFrom(e.target.value)}
            placeholder="Previous mistake context (optional)"
            className="md:col-span-3 px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="md:col-span-2 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Save Rule
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Learned Lessons List */}
        <section className="lg:col-span-7 hud-panel p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-100">Learned Lessons & Corrections Ledger</h2>
          {lessons.length === 0 ? (
            <p className="text-xs text-slate-500">No rules saved yet. Flag any AI message in the HUD or add one above.</p>
          ) : (
            <div className="space-y-2.5">
              {lessons.map((l) => (
                <div key={l.id} className="border border-slate-800 bg-slate-950/60 p-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="font-mono text-[10px] text-cyan-400">
                      {l.category} · {l.active ? 'Active in prompt' : 'Paused'}
                    </div>
                    <div className="text-xs text-slate-100 leading-relaxed">{l.rule}</div>
                    {l.correctionFrom && (
                      <div className="text-[11px] text-slate-400">Learned from: “{l.correctionFrom}”</div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleLesson(l.id)}
                      className={`px-2 py-1 text-[10px] font-mono border ${
                        l.active
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-slate-700 text-slate-400'
                      }`}
                    >
                      {l.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLesson(l.id)}
                      className="text-slate-500 hover:text-rose-400 transition-colors"
                      aria-label="Delete rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Full Transparency Prompt Audit */}
        <section className="lg:col-span-5 hud-panel p-4 space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-100">Transparency Audit Snapshot</h2>
          <p className="text-xs text-slate-400">
            Exact active rules and autonomy flags passed to the reasoning core—nothing hidden.
          </p>
          <pre className="p-3 bg-[#03060c] border border-slate-800 overflow-x-auto hud-scroll font-mono text-[11px] leading-relaxed text-slate-300 max-h-[360px]">
            <code>
              {JSON.stringify(
                {
                  hardwareProfile,
                  permissions,
                  activeLessons: activeLessons.map((l) => ({
                    category: l.category,
                    rule: l.rule,
                  })),
                },
                null,
                2
              )}
            </code>
          </pre>
        </section>
      </div>
    </div>
  );
}
