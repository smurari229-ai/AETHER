import { useState } from 'react';
import { Check, Code2, Copy } from 'lucide-react';

interface MarkdownMessageProps {
  text: string;
  onOpenInCodeLab?: (code: string, language: string) => void;
}

interface Segment {
  type: 'text' | 'code';
  content: string;
  language?: string;
}

function parseSegments(text: string): Segment[] {
  const regex = /```(\w+)?\n([\s\S]*?)```/g;
  const segments: Segment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: text.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'code',
      language: match[1] || 'text',
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', content: text.slice(lastIndex) });
  }

  return segments;
}

function renderInline(line: string, keyPrefix: string) {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={`${keyPrefix}-${i}`} className="font-semibold text-slate-100">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={`${keyPrefix}-${i}`}
          className="font-mono text-[12px] px-1.5 py-0.5 bg-slate-800/90 text-cyan-200 border border-slate-700/70"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <span key={`${keyPrefix}-${i}`}>{tok}</span>;
  });
}

function CodeBlock({
  code,
  language,
  onOpenInCodeLab,
}: {
  code: string;
  language: string;
  onOpenInCodeLab?: (code: string, language: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="my-2 border border-cyan-500/25 bg-[#03060c] overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-800/90 bg-slate-900/60">
        <span className="font-mono text-[11px] uppercase text-cyan-300">{language}</span>
        <div className="flex items-center gap-2">
          {onOpenInCodeLab && (
            <button
              type="button"
              onClick={() => onOpenInCodeLab(code, language)}
              className="flex items-center gap-1 text-[11px] text-slate-300 hover:text-cyan-200 transition-colors whitespace-nowrap"
            >
              <Code2 className="w-3 h-3" />
              Open in Lab
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1 text-[11px] text-slate-300 hover:text-cyan-200 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <pre className="p-3 overflow-x-auto hud-scroll font-mono text-[12px] leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownMessage({ text, onOpenInCodeLab }: MarkdownMessageProps) {
  const segments = parseSegments(text);

  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed text-slate-200 break-words">
      {segments.map((seg, idx) => {
        if (seg.type === 'code') {
          return (
            <CodeBlock
              key={idx}
              code={seg.content}
              language={seg.language || 'text'}
              onOpenInCodeLab={onOpenInCodeLab}
            />
          );
        }

        const lines = seg.content.split('\n');
        return (
          <div key={idx} className="space-y-1">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;
              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return (
                  <div key={lIdx} className="flex gap-2 pl-1">
                    <span className="text-cyan-400 shrink-0 font-mono">-</span>
                    <span>{renderInline(trimmed.slice(2), `${idx}-${lIdx}`)}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInline(line, `${idx}-${lIdx}`)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}
