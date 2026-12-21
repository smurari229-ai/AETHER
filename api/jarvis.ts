import { GoogleGenAI } from '@google/genai';

const MODEL = process.env.GEMINI_MODEL || 'gemini-helium';
const MAX_PROMPT_CHARS = 20_000;
const MAX_HISTORY_ITEMS = 10;
const MAX_ATTACHMENT_BYTES = 2_500_000;

function jsonError(res: any, status: number, error: string, code: string) {
  return res.status(status).json({ error, code });
}

function getBody(req: any): Record<string, any> {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

function detectLanguage(text: string): 'Hindi' | 'Hinglish' | 'English' {
  if (/[\u0900-\u097F]/.test(text)) return 'Hindi';
  if (/\b(hai|hain|ho|kya|kaise|karo|karna|mujhe|mera|tum|hum|nahi|theek|chahiye|aur|mein|abhi)\b/i.test(text)) return 'Hinglish';
  return 'English';
}

function extractSources(steps: any[]) {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  for (const step of steps) {
    for (const block of step?.content || []) {
      for (const annotation of block?.annotations || []) {
        if (annotation?.type === 'url_citation' && typeof annotation.url === 'string' && !seen.has(annotation.url)) {
          seen.add(annotation.url);
          sources.push({ url: annotation.url, title: annotation.title });
        }
      }
    }
  }
  return sources;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return jsonError(res, 405, 'Method not allowed.', 'METHOD_NOT_ALLOWED');

  const body = getBody(req);
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 3) : [];
  if (!prompt && attachments.length === 0) return jsonError(res, 400, 'Prompt or supported attachment is required.', 'EMPTY_INPUT');
  if (prompt.length > MAX_PROMPT_CHARS) return jsonError(res, 413, 'Prompt is too long.', 'PROMPT_TOO_LARGE');
  if (!process.env.GEMINI_API_KEY) return jsonError(res, 503, 'GEMINI_API_KEY is not configured in Vercel Project Settings → Environment Variables.', 'MISSING_API_KEY');

  const allowedMime = new Set(['image/png', 'image/jpeg', 'application/pdf']);
  const safeAttachments: any[] = [];
  let totalBytes = 0;
  for (const item of attachments) {
    if (!item || !allowedMime.has(item.mimeType) || typeof item.data !== 'string') continue;
    const data = item.data.trim();
    const estimatedBytes = Math.floor(data.length * 0.75);
    totalBytes += estimatedBytes;
    if (!data || estimatedBytes > MAX_ATTACHMENT_BYTES || totalBytes > MAX_ATTACHMENT_BYTES) {
      return jsonError(res, 413, 'Attachments exceed the serverless request limit. Please use a file under 2.5 MB.', 'ATTACHMENT_TOO_LARGE');
    }
    safeAttachments.push({
      type: item.mimeType === 'application/pdf' ? 'document' : 'image',
      mime_type: item.mimeType,
      data,
    });
  }

  const history = (Array.isArray(body.history) ? body.history : [])
    .slice(-MAX_HISTORY_ITEMS)
    .filter((item: any) => item && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string')
    .map((item: any) => ({
      type: item.role === 'user' ? 'user_input' : 'model_output',
      content: [{ type: 'text', text: item.text.slice(0, 8_000) }],
    }));

  const language = detectLanguage(prompt);
  const systemInstruction = [
    'You are AETHER, a capable and transparent AI assistant.',
    'Be helpful, reason carefully, and state uncertainty plainly.',
    'You are currently running as a web application with no connected physical devices, no operating-system access, and no persistent server-side memory.',
    'Never claim that smart-home devices, locks, cameras, files, external accounts, or real-world systems were changed. The current HUD device controls and sensor values are local simulations only.',
    'Do not claim to have executed a plan, run code, deployed software, or accessed the user device unless a real tool result proves it.',
    'Do not request or reveal API keys, passwords, or access tokens in chat.',
    'Respond in ' + language + ' (match Roman Hinglish when appropriate).',
  ].join('\n');

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const currentContent = [
      ...safeAttachments,
      ...(prompt ? [{ type: 'text', text: prompt }] : [{ type: 'text', text: 'Please analyze the attached file and explain its key details.' }]),
    ];
    const input: any = [...history, { type: 'user_input', content: currentContent }];
    const interaction = await ai.interactions.create({
      model: MODEL,
      input,
      system_instruction: systemInstruction,
      store: false,
      stream: false,
      ...(body.enableSearch === true ? { tools: [{ type: 'google_search' }] } : {}),
    } as Parameters<typeof ai.interactions.create>[0]);

    const steps = (interaction as any).steps || [];
    return res.status(200).json({
      reply: interaction.output_text?.trim() || 'I could not produce a text response. Please try again.',
      actions: [],
      sources: extractSources(steps),
      trace: ['Gemini Interactions API response received.', 'No physical-device or external-account action tools are connected.'],
      model: MODEL,
      latencyMs: 0,
    });
  } catch (error: any) {
    const status = typeof error?.status === 'number' && error.status >= 400 && error.status < 600 ? error.status : 502;
    const message = String(error?.message || '');
    const safeMessage = status === 429
      ? 'Gemini API quota or rate limit reached. Check your Google AI Studio quota.'
      : status === 401 || status === 403
        ? 'Gemini API authentication or permission failed. Check the key and API access in Vercel.'
        : 'Gemini request failed. Check Vercel Function Logs for the request details.';
    return jsonError(res, status, safeMessage, 'GEMINI_REQUEST_FAILED');
  }
}
