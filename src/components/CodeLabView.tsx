import { useState } from 'react';
import { Check, Copy, Download, Play, Save, Trash2 } from 'lucide-react';
import type { CodeSnippet } from '../types/aether';

interface CodeLabViewProps {
  snippets: CodeSnippet[];
  activeCode: string;
  activeLanguage: string;
  activeTitle: string;
  isGenerating: boolean;
  codeEngineEnabled: boolean;
  offlineMode: boolean;
  onChangeCode: (code: string) => void;
  onChangeLanguage: (lang: string) => void;
  onChangeTitle: (title: string) => void;
  onGenerateCode: (prompt: string, language: string) => Promise<void>;
  onSaveSnippet: () => void;
  onLoadSnippet: (snippet: CodeSnippet) => void;
  onDeleteSnippet: (id: string) => void;
}

const LANGUAGES = ['typescript', 'python', 'cpp', 'html', 'javascript', 'rust', 'bash', 'sql'];

const EXT_MAP: Record<string, string> = {
  typescript: 'ts',
  python: 'py',
  cpp: 'ino',
  html: 'html',
  javascript: 'js',
  rust: 'rs',
  bash: 'sh',
  sql: 'sql',
};

export function CodeLabView({
  snippets,
  activeCode,
  activeLanguage,
  activeTitle,
  isGenerating,
  codeEngineEnabled,
  offlineMode,
  onChangeCode,
  onChangeLanguage,
  onChangeTitle,
  onGenerateCode,
  onSaveSnippet,
  onLoadSnippet,
  onDeleteSnippet,
}: CodeLabViewProps) {
  const [prompt, setPrompt] = useState('');
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(activeLanguage === 'html');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !codeEngineEnabled || isGenerating) return;
    await onGenerateCode(prompt.trim(), activeLanguage);
    setPrompt('');
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(activeCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const ext = EXT_MAP[activeLanguage] || 'txt';
    const fileName = `${(activeTitle || 'aether-snippet').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
    const blob = new Blob([activeCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="hud-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-100">Code Lab — A to Z Engineering</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Generate, edit, export, and sandbox-preview code in any language · {offlineMode ? 'Offline Templates' : 'Gemini Helium'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-slate-700 text-slate-200 hover:border-cyan-500/50 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={onSaveSnippet}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            Save Snippet
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-slate-700 text-slate-200 hover:border-cyan-500/50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>
        </div>
      </div>

      {/* Prompt Bar */}
      <form onSubmit={handleSubmit} className="hud-panel p-3 flex flex-col sm:flex-row gap-2">
        <select
          value={activeLanguage}
          onChange={(e) => {
            onChangeLanguage(e.target.value);
            if (e.target.value === 'html') setShowPreview(true);
          }}
          className="px-3 py-2 text-xs font-mono bg-slate-950 border border-slate-700 text-cyan-200 sm:w-36"
        >
          {LANGUAGES.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={!codeEngineEnabled}
          placeholder={
            codeEngineEnabled
              ? 'Describe what to build (e.g., Python MQTT listener for Raspberry Pi 5 sensors)...'
              : 'Code Lab Engine permission is locked in System tab.'
          }
          className="flex-1 px-3 py-2 text-xs bg-slate-950 border border-slate-700 text-slate-100 placeholder:text-slate-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!codeEngineEnabled || isGenerating || !prompt.trim()}
          className="px-4 py-2 text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          {isGenerating ? 'Generating...' : 'Generate Code'}
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Saved Vault */}
        <aside className="lg:col-span-3 hud-panel p-4 flex flex-col gap-2.5 max-h-[540px]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-100">Snippet Vault</h2>
            <span className="font-mono text-[11px] text-slate-400">{snippets.length}</span>
          </div>
          <div className="flex-1 overflow-y-auto hud-scroll space-y-2 pr-1">
            {snippets.map((sn) => (
              <div
                key={sn.id}
                className="border border-slate-800 bg-slate-950/70 p-2.5 hover:border-cyan-500/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onLoadSnippet(sn);
                      if (sn.language === 'html') setShowPreview(true);
                    }}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="text-xs font-medium text-slate-100 truncate">{sn.title}</div>
                    <div className="font-mono text-[10px] text-cyan-400 mt-0.5">{sn.language}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSnippet(sn.id)}
                    className="text-slate-500 hover:text-rose-400 shrink-0"
                    aria-label={`Delete ${sn.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Editor & Safe Preview */}
        <section className="lg:col-span-9 hud-panel flex flex-col overflow-hidden min-h-[460px]">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-slate-950/70">
            <input
              type="text"
              value={activeTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none border-b border-transparent focus:border-cyan-400 min-w-[180px]"
              aria-label="Snippet title"
            />
            <div className="flex items-center gap-2">
              {activeLanguage === 'html' && (
                <button
                  type="button"
                  onClick={() => setShowPreview((v) => !v)}
                  className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border transition-colors ${
                    showPreview
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-700 text-slate-300 hover:border-cyan-500/50'
                  }`}
                >
                  <Play className="w-3 h-3" />
                  {showPreview ? 'Hide Sandbox' : 'Run HTML Sandbox'}
                </button>
              )}
              <span className="font-mono text-[11px] text-slate-500">{activeCode.split('\n').length} lines</span>
            </div>
          </div>

          <div className={`grid flex-1 ${showPreview && activeLanguage === 'html' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'}`}>
            <textarea
              value={activeCode}
              onChange={(e) => onChangeCode(e.target.value)}
              spellCheck={false}
              className="w-full h-full min-h-[420px] p-4 bg-[#03060c] font-mono text-[12px] leading-relaxed text-slate-200 focus:outline-none resize-none hud-scroll"
              aria-label="Code editor"
            />
            {showPreview && activeLanguage === 'html' && (
              <div className="border-t xl:border-t-0 xl:border-l border-slate-800 bg-[#04070d] flex flex-col">
                <div className="px-3 py-1.5 text-[10px] font-mono text-slate-400 border-b border-slate-800 bg-slate-950/60">
                  Sandboxed Preview (isolated iframe)
                </div>
                <iframe
                  title="AETHER Code Lab Sandbox"
                  sandbox="allow-scripts"
                  srcDoc={activeCode}
                  className="w-full flex-1 min-h-[380px] border-0 bg-[#04070d]"
                />
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
