import { GoogleGenAI } from '@google/genai';
import { requireUser } from '../_lib/auth.js';\nimport { enforceBodySize, enforceRateLimit } from '../_lib/rate-limit.js';
import { normalizeGeminiError } from '../_lib/gemini-errors.js';

function getBody(req: any): Record<string, any> {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  const user = await requireUser(req, res);
  if (!user) return;

  if (!enforceBodySize(req, res, 64 * 1024)) return;\n  if (!(await enforceRateLimit(req, res, 'agent-run', user.id, { userPerMinute: 4, ipPerMinute: 20, userPerDay: 12 }))) return;\n\n  const body = getBody(req);
  const goal = typeof body.goal === 'string' ? body.goal.trim() : '';
  if (!goal) return res.status(400).json({ error: 'Task goal is required.' });
  if (goal.length > 12_000) return res.status(413).json({ error: 'Task goal is too long.' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'GEMINI_API_KEY is not configured.', code: 'MISSING_API_KEY' });

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { timeout: 30_000 } });
    const startedAt = Date.now();
    const interaction: any = await ai.interactions.create({
      model: process.env.GEMINI_MODEL || 'gemini-helium',
      input: [
        'Create a careful, executable task plan for this goal:',
        goal,
        'Return JSON with summary, steps [{label, detail}], and artifacts [{title, language, content}].',
        'You may use isolated Python code execution for calculations and verification. This sandbox does not access the user device, shell, or external accounts.',
      'Do not claim to execute external actions. Clearly mark any step requiring credentials, paid services, physical devices, or user approval as blocked or requiring setup.',
      ].join('\n\n'),
      store: false,
      stream: false,
      tools: [
        { type: 'code_execution' },
        ...(body.enableSearch === true ? [{ type: 'url_context' }] : []),
        ...(body.enableSearch === true && process.env.GEMINI_ENABLE_SEARCH === 'true' ? [{ type: 'google_search' }] : []),
      ],
    } as Parameters<typeof ai.interactions.create>[0]);
    const raw = (interaction.output_text || '').trim();
    const sources = (interaction.steps || []).flatMap((step: any) => (step?.content || []).flatMap((block: any) => (block?.annotations || []).filter((annotation: any) => annotation?.type === 'url_citation' && typeof annotation.url === 'string').map((annotation: any) => ({ url: annotation.url, title: annotation.title }))));
    const match = raw.match(/\{[\s\S]*\}/);
    let parsed: any = null;
    if (match) {
      try { parsed = JSON.parse(match[0]); } catch { parsed = null; }
    }
    const steps = Array.isArray(parsed?.steps)
      ? parsed.steps.slice(0, 20).map((step: any) => ({
          label: String(step.label || 'Planned step'),
          status: 'note',
          detail: String(step.detail || 'Plan generated; execution not performed by this endpoint.'),
        }))
      : [{ label: 'Planning', status: 'note', detail: raw || 'A plan could not be parsed. Please retry.' }];
    const artifacts = Array.isArray(parsed?.artifacts)
      ? parsed.artifacts.slice(0, 10).filter((item: any) => typeof item?.content === 'string').map((item: any) => ({
          title: String(item.title || 'artifact.txt'),
          language: String(item.language || 'text'),
          content: item.content.slice(0, 50_000),
        }))
      : [];
    return res.status(200).json({
      goal,
      summary: String(parsed?.summary || raw || 'Plan generated.'),
      steps,
      artifacts,
      sources,
      latencyMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
      executionMode: 'planning-only',
    });
  } catch (error) {
    const failure = normalizeGeminiError(error);
    return res.status(failure.status).json({ error: failure.message, code: failure.code });
  }
}
