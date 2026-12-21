import { useState } from 'react';
import { Check, Copy, Cpu, Download, RefreshCw, Shield } from 'lucide-react';
import { AutonomousRunnerPanel } from './AutonomousRunnerPanel';
import { TokenVaultPanel } from './TokenVaultPanel';
import { DOCKER_COMPOSE_BLUEPRINT, HARDWARE_PROFILES } from '../lib/defaults';
import type { AgentArtifact, AppToken, HudAccent, PermissionMatrix, SystemModule, TokenScope } from '../types/aether';

interface SystemViewProps {
  permissions: PermissionMatrix;
  onTogglePermission: (key: keyof PermissionMatrix) => void;
  offlineMode: boolean;
  onToggleOfflineMode: () => void;
  hudAccent: HudAccent;
  onChangeAccent: (accent: HudAccent) => void;
  hardwareProfile: string;
  onSelectHardware: (id: string) => void;
  modules: SystemModule[];
  onToggleModule: (id: string) => void;
  onApplyUpdates: () => void;
  onAddModule: (name: string, category: string, description: string) => void;
  onExportBrain: () => void;
  apiConfigured: boolean | null;
  tokens: AppToken[];
  onCreateToken: (name: string, scopes: TokenScope[], expiryDays: number) => void;
  onToggleToken: (id: string) => void;
  onDeleteToken: (id: string) => void;
  onRecordTokenUsage: (id: string) => void;
  onOpenArtifactInCodeLab: (artifact: AgentArtifact) => void;
  onLogAgentRun: (goal: string, ok: boolean, detail?: string) => void;
}

const PERMISSION_META: Array<{ key: keyof PermissionMatrix; label: string; desc: string }> = [
  { key: 'smartHome', label: 'Smart Home Control', desc: 'Allow local demo controls to change simulated device state only.' },
  { key: 'autonomousMacros', label: 'Autonomous Macros', desc: 'Allow local simulated scenes; no physical devices are connected.' },
  { key: 'voiceInterface', label: 'Voice Interface', desc: 'Allow live microphone input and spoken audio output.' },
  { key: 'webSearch', label: 'Web Search Grounding', desc: 'Allow Cloud AGI to query live web citations.' },
  { key: 'codeEngine', label: 'Code Lab Engine', desc: 'Enable code generation, snippet vault, and sandbox preview.' },
  { key: 'selfLearning', label: 'Self-Learning Memory', desc: 'Allow recording new rules and mistake corrections.' },
  { key: 'biometrics', label: 'Biometric Telemetry', desc: 'Share generated demo values; no live sensors are connected.' },
  { key: 'systemAutonomy', label: 'System Config Autonomy', desc: 'Allow AI commands to change browser-side preferences only.' },
];

export function SystemView({
  permissions,
  onTogglePermission,
  offlineMode,
  onToggleOfflineMode,
  hudAccent,
  onChangeAccent,
  hardwareProfile,
  onSelectHardware,
  modules,
  onToggleModule,
  onApplyUpdates,
  onAddModule,
  onExportBrain,
  apiConfigured,
  tokens,
  onCreateToken,
  onToggleToken,
  onDeleteToken,
  onRecordTokenUsage,
  onOpenArtifactInCodeLab,
  onLogAgentRun,
}: SystemViewProps) {
  const [activeTab, setActiveTab] = useState<'autonomy' | 'tokens' | 'runner'>('autonomy');
  const [updating, setUpdating] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [modName, setModName] = useState('');
  const [modCategory, setModCategory] = useState('Plugin');
  const [modDesc, setModDesc] = useState('');

  const outdatedCount = modules.filter((m) => m.version !== m.latestVersion).length;
  const activeTokenCount = tokens.filter((t) => t.active).length;
  const activeProfile = HARDWARE_PROFILES.find((h) => h.id === hardwareProfile) || HARDWARE_PROFILES[0];

  const handleUpdate = () => {
    setUpdating(true);
    window.setTimeout(() => {
      onApplyUpdates();
      setUpdating(false);
    }, 650);
  };

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedCmd(key);
    window.setTimeout(() => setCopiedCmd(null), 1500);
  };

  const handleCreateModule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modName.trim()) return;
    onAddModule(modName.trim(), modCategory.trim() || 'Plugin', modDesc.trim() || 'Custom user extension module.');
    setModName('');
    setModDesc('');
  };

  return (
    <div className="space-y-4">
      {/* Mode & Theme Control Header */}
      <div className="hud-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-100">System Autonomy & Hardware Control</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Runtime: {offlineMode ? 'Offline Edge Engine (Zero Network)' : 'Cloud AGI (Gemini Helium)'} · Server API:{' '}
            {apiConfigured === null ? 'Checking' : apiConfigured ? 'Configured' : 'Not configured'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border border-slate-700 bg-slate-950 p-0.5">
            <button
              type="button"
              onClick={() => offlineMode && onToggleOfflineMode()}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                !offlineMode ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Cloud AGI
            </button>
            <button
              type="button"
              onClick={() => !offlineMode && onToggleOfflineMode()}
              className={`px-3 py-1 text-xs font-medium transition-colors ${
                offlineMode ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Offline Edge
            </button>
          </div>

          <div className="flex items-center gap-1 border border-slate-700 bg-slate-950 p-0.5">
            {(['cyan', 'emerald', 'amber'] as HudAccent[]).map((acc) => (
              <button
                key={acc}
                type="button"
                onClick={() => onChangeAccent(acc)}
                className={`px-2.5 py-1 text-xs capitalize transition-colors ${
                  hudAccent === acc
                    ? acc === 'cyan'
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : acc === 'emerald'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'bg-amber-500/20 text-amber-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {acc}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-800/90">
        {([
          { id: 'autonomy', label: 'Autonomy & Hardware' },
          { id: 'tokens', label: `Token Vault (${activeTokenCount})` },
          { id: 'runner', label: 'Task Runner' },
        ] as const).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                isActive
                  ? 'border-cyan-400 text-cyan-200 bg-cyan-500/10'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'tokens' && (
        <TokenVaultPanel
          tokens={tokens}
          onCreateToken={onCreateToken}
          onToggleToken={onToggleToken}
          onDeleteToken={onDeleteToken}
          onRecordUsage={onRecordTokenUsage}
        />
      )}

      {activeTab === 'runner' && (
        <AutonomousRunnerPanel
          hardwareProfile={hardwareProfile}
          offlineMode={offlineMode}
          onOpenArtifactInCodeLab={onOpenArtifactInCodeLab}
          onLogRun={onLogAgentRun}
        />
      )}

      {activeTab === 'autonomy' && (
        <>
      <div className="border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-[11px] font-mono text-amber-200">CONFIGURED CAPABILITIES (Gemini API key required): AI chat, task planning, and isolated Python sandbox. Physical-device control, external token authentication, persistent cloud memory, and OS-level automation are not connected.</div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Autonomy Permission Matrix */}
        <section className="hud-panel p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-slate-100">Autonomy Permission Matrix</h2>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              {Object.values(permissions).filter(Boolean).length}/{PERMISSION_META.length} enabled
            </span>
          </div>

          <div className="divide-y divide-slate-800/70">
            {PERMISSION_META.map((item) => {
              const enabled = permissions[item.key];
              return (
                <div key={item.key} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-100">{item.label}</div>
                    <div className="text-[11px] text-slate-400">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTogglePermission(item.key)}
                    className={`px-3 py-1 text-[11px] font-mono border transition-colors whitespace-nowrap shrink-0 ${
                      enabled
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    {enabled ? 'Allowed' : 'Locked'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Custom Hardware Target Profiles */}
        <section className="hud-panel p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-slate-100">Custom Hardware Profiles</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {HARDWARE_PROFILES.map((profile) => {
              const active = profile.id === hardwareProfile;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onSelectHardware(profile.id)}
                  className={`p-3 text-left border transition-colors ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/10'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-100">{profile.name}</div>
                  <div className="font-mono text-[10px] text-slate-400 mt-0.5">{profile.powerBudget} · {profile.memory}</div>
                </button>
              );
            })}
          </div>

          <div className="mt-auto border border-slate-800 bg-slate-950/80 p-3 space-y-2 text-xs">
            <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div>
                <span className="text-slate-500 block">CPU</span>
                <span className="text-slate-200">{activeProfile.cpu}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Accelerator</span>
                <span className="text-slate-200">{activeProfile.accelerator}</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block">Offline Stack</span>
                <span className="text-cyan-300">{activeProfile.offlineModel}</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400">{activeProfile.notes}</p>
            <div className="flex items-center justify-between gap-2 bg-[#03060c] border border-slate-800 px-2.5 py-1.5 font-mono text-[11px]">
              <span className="text-slate-200 truncate">{activeProfile.deployCommand}</span>
              <button
                type="button"
                onClick={() => copyText(activeProfile.deployCommand, 'hw')}
                className="flex items-center gap-1 text-slate-400 hover:text-cyan-200 shrink-0"
              >
                {copiedCmd === 'hw' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedCmd === 'hw' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Self-Update Module Registry */}
      <section className="hud-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100">Self-Update & Module Registry</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {outdatedCount > 0
                ? `${outdatedCount} local module updates staged for one-click sync.`
                : 'All core modules are up to date.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleUpdate}
              disabled={updating || outdatedCount === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-cyan-400/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${updating ? 'animate-spin' : ''}`} />
              {updating ? 'Updating Modules...' : outdatedCount > 0 ? `Apply ${outdatedCount} Updates` : 'Up to Date'}
            </button>
            <button
              type="button"
              onClick={onExportBrain}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-slate-700 text-slate-200 hover:border-cyan-500/50 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Config JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {modules.map((mod) => {
            const hasUpdate = mod.version !== mod.latestVersion;
            return (
              <div key={mod.id} className="border border-slate-800 bg-slate-950/60 p-3 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{mod.name}</div>
                    <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                      {mod.category} · {mod.version}
                      {hasUpdate ? ` -> ${mod.latestVersion}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleModule(mod.id)}
                    className={`px-2 py-0.5 text-[10px] font-mono border ${
                      mod.enabled
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
                        : 'border-slate-700 text-slate-500'
                    }`}
                  >
                    {mod.enabled ? 'On' : 'Off'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{mod.description}</p>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleCreateModule} className="pt-3 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-4 gap-2">
          <input
            type="text"
            value={modName}
            onChange={(e) => setModName(e.target.value)}
            placeholder="Add custom plugin module name"
            className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-700 text-slate-100"
          />
          <input
            type="text"
            value={modCategory}
            onChange={(e) => setModCategory(e.target.value)}
            placeholder="Category (e.g., IoT)"
            className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-700 text-slate-100"
          />
          <input
            type="text"
            value={modDesc}
            onChange={(e) => setModDesc(e.target.value)}
            placeholder="Short module capability note"
            className="px-3 py-1.5 text-xs bg-slate-950 border border-slate-700 text-slate-100"
          />
          <button
            type="submit"
            className="px-3 py-1.5 text-xs font-medium bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25 transition-colors"
          >
            Register Module
          </button>
        </form>
      </section>

      {/* Open-Source Self-Host Blueprint */}
      <section className="hud-panel p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-100">Open-Source Self-Host Blueprint (docker-compose.yml)</h2>
          <button
            type="button"
            onClick={() => copyText(DOCKER_COMPOSE_BLUEPRINT, 'docker')}
            className="flex items-center gap-1 text-xs text-slate-300 hover:text-cyan-200"
          >
            {copiedCmd === 'docker' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCmd === 'docker' ? 'Copied' : 'Copy YAML'}
          </button>
        </div>
        <pre className="p-3 bg-[#03060c] border border-slate-800 overflow-x-auto hud-scroll font-mono text-[11px] leading-relaxed text-slate-300">
          <code>{DOCKER_COMPOSE_BLUEPRINT}</code>
        </pre>
      </section>
        </>
      )}
    </div>
  );
}
