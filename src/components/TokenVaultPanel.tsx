import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, Play, Plus, Trash2 } from 'lucide-react';
import type { AppToken, TokenScope } from '../types/aether';

interface TokenVaultPanelProps {
  tokens: AppToken[];
  onCreateToken: (name: string, scopes: TokenScope[], expiryDays: number) => void;
  onToggleToken: (id: string) => void;
  onDeleteToken: (id: string) => void;
  onRecordUsage: (id: string) => void;
}

const ALL_SCOPES: Array<{ id: TokenScope; label: string }> = [
  { id: 'smart-home:control', label: 'Smart Home Control' },
  { id: 'telemetry:read', label: 'Telemetry Read' },
  { id: 'chat:send', label: 'Chat Send' },
  { id: 'webhooks:trigger', label: 'Webhooks Trigger' },
  { id: 'memory:read', label: 'Memory Read' },
  { id: 'code:lab', label: 'Code Lab' },
];

function maskToken(token: string): string {
  if (token.length <= 14) return '••••••••••••';
  return `${token.slice(0, 9)}••••••••${token.slice(-5)}`;
}

export function TokenVaultPanel({
  tokens,
  onCreateToken,
  onToggleToken,
  onDeleteToken,
  onRecordUsage,
}: TokenVaultPanelProps) {
  const [name, setName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<TokenScope[]>(['smart-home:control', 'telemetry:read']);
  const [expiryDays, setExpiryDays] = useState<number>(30);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ tokenId: string; ok: boolean; text: string } | null>(null);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  const toggleScope = (scope: TokenScope) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || selectedScopes.length === 0) return;
    onCreateToken(name.trim(), selectedScopes, expiryDays);
    setName('');
  };

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleTestToken = async (tok: AppToken) => {
    setTestResult(null);
    try {
      const resp = await fetch('/api/external/status', {
        headers: { Authorization: `Bearer ${tok.token}` },
      });
      const data = await resp.json();
      if (!resp.ok) {
        setTestResult({ tokenId: tok.id, ok: false, text: `${resp.status}: ${data?.error || 'Denied'}` });
        return;
      }
      onRecordUsage(tok.id);
      setTestResult({
        tokenId: tok.id,
        ok: true,
        text: `200 OK — Verified "${data.tokenName}" (${data.scopes.join(', ')})`,
      });
    } catch {
      setTestResult({ tokenId: tok.id, ok: false, text: 'Network error testing token endpoint.' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="hud-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-cyan-400" />
            <h2 className="font-display text-sm font-semibold text-slate-100">Local Access Token Vault</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Generate scoped local tokens (<code className="font-mono text-cyan-300">aeth_...</code>) for connecting your own scripts, ESP32 nodes, webhooks, and MQTT bridges to AETHER endpoints.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-400">
          {tokens.filter((t) => t.active).length}/{tokens.length} active
        </span>
      </div>

      {/* Create Token Form */}
      <form onSubmit={handleSubmit} className="hud-panel p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <label className="block text-[11px] text-slate-400 mb-1">Token Label / Purpose</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., ESP32 Living Room Sensor, Python Automation Script"
              className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500"
              required
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] text-slate-400 mb-1">Expiry</label>
            <select
              value={expiryDays}
              onChange={(e) => setExpiryDays(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100"
            >
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
              <option value={0}>Never expire</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={!name.trim() || selectedScopes.length === 0}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Generate Token
            </button>
          </div>
        </div>

        <div>
          <div className="text-[11px] text-slate-400 mb-1.5">Allowed Scopes</div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_SCOPES.map((sc) => {
              const active = selectedScopes.includes(sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => toggleScope(sc.id)}
                  className={`px-2.5 py-1 text-[11px] font-mono border transition-colors ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sc.label}
                </button>
              );
            })}
          </div>
        </div>
      </form>

      {/* Active Tokens List */}
      <div className="space-y-2.5">
        {tokens.length === 0 ? (
          <div className="hud-panel p-6 text-center text-xs text-slate-400">
            No local tokens generated yet. Create one above or ask AETHER in chat: <span className="font-mono text-cyan-300">&quot;ESP32 ke liye token bana do&quot;</span>
          </div>
        ) : (
          tokens.map((tok) => {
            const revealed = Boolean(revealedIds[tok.id]);
            const curlSnippet = `curl -H "Authorization: Bearer ${tok.token}" ${origin}/api/external/status`;
            const isTestedHere = testResult?.tokenId === tok.id;
            return (
              <div key={tok.id} className="hud-panel p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-100">{tok.name}</div>
                    <div className="font-mono text-[10.5px] text-slate-400 mt-0.5">
                      {tok.active ? 'Active' : 'Revoked'} · {tok.scopes.join(', ')} ·{' '}
                      {tok.expiresAt ? `Expires ${tok.expiresAt.slice(0, 10)}` : 'No expiry'} · Uses: {tok.usageCount}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTestResult({ tokenId: tok.id, ok: false, text: 'Server-side token verification is not configured.' })}
                      className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20"
                    >
                      <Play className="w-3 h-3" />
                      Test (unavailable)
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleToken(tok.id)}
                      className={`px-2.5 py-1 text-[11px] font-mono border ${
                        tok.active
                          ? 'border-amber-500/40 text-amber-300 hover:bg-amber-500/10'
                          : 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10'
                      }`}
                    >
                      {tok.active ? 'Revoke' : 'Restore'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteToken(tok.id)}
                      className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                      aria-label={`Delete ${tok.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 bg-[#03060c] border border-slate-800 px-3 py-2 font-mono text-xs">
                  <span className="flex-1 truncate text-cyan-200">
                    {revealed ? tok.token : maskToken(tok.token)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRevealedIds((p) => ({ ...p, [tok.id]: !p[tok.id] }))}
                    className="text-slate-400 hover:text-slate-200"
                    title={revealed ? 'Hide token' : 'Reveal token'}
                  >
                    {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(tok.token, `tok-${tok.id}`)}
                    className="flex items-center gap-1 text-[11px] text-slate-300 hover:text-cyan-200"
                  >
                    {copiedKey === `tok-${tok.id}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedKey === `tok-${tok.id}` ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(curlSnippet, `curl-${tok.id}`)}
                    className="flex items-center gap-1 text-[11px] text-slate-300 hover:text-cyan-200"
                  >
                    {copiedKey === `curl-${tok.id}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    cURL
                  </button>
                </div>

                {isTestedHere && (
                  <div
                    className={`font-mono text-[11px] px-2.5 py-1.5 border ${
                      testResult.ok
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                    }`}
                  >
                    {testResult.text}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
