import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface TokenRegistryEntry {
  id: string;
  name: string;
  scopes: string[];
  expiresAt: string | null;
  active: boolean;
}

const tokenRegistry = new Map<string, TokenRegistryEntry>();

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

function registerTokenHash(rawToken: string, entry: TokenRegistryEntry): void {
  tokenRegistry.set(hashToken(rawToken), entry);
}

function verifyBearerToken(
  authHeader: string | undefined,
  requiredScope?: string
): { ok: true; entry: TokenRegistryEntry } | { ok: false; status: number; error: string } {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Missing Authorization: Bearer <token> header.' };
  }
  const raw = authHeader.slice(7).trim();
  if (!raw) {
    return { ok: false, status: 401, error: 'Empty bearer token.' };
  }
  const entry = tokenRegistry.get(hashToken(raw));
  if (!entry || !entry.active) {
    return { ok: false, status: 401, error: 'Invalid or revoked access token.' };
  }
  if (entry.expiresAt && Date.now() > new Date(entry.expiresAt).getTime()) {
    return { ok: false, status: 401, error: 'Access token has expired.' };
  }
  if (requiredScope && !entry.scopes.includes(requiredScope)) {
    return { ok: false, status: 403, error: `Token lacks required scope: ${requiredScope}` };
  }
  return { ok: true, entry };
}

interface IncomingDevice {
  id: string;
  name: string;
  room: string;
  type: string;
  isOn: boolean;
  value?: number;
  unit?: string;
  mode?: string;
  locked?: boolean;
}

interface IncomingLesson {
  id: string;
  category: string;
  rule: string;
  correctionFrom?: string;
  active: boolean;
}

interface IncomingPermissions {
  smartHome: boolean;
  voiceInterface: boolean;
  webSearch: boolean;
  codeEngine: boolean;
  selfLearning: boolean;
  biometrics: boolean;
  autonomousMacros: boolean;
  systemAutonomy: boolean;
}

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface ExecutedAction {
  tool: string;
  args: Record<string, unknown>;
  summary: string;
  allowed: boolean;
}

function detectLanguage(text: string): 'hindi' | 'hinglish' | 'english' {
  if (/[\u0900-\u097F]/.test(text)) return 'hindi';
  const hinglishPattern =
    /\b(hai|hain|ho|hun|hoon|kya|kaise|kaisa|kaisi|karo|karna|karen|batao|bata|mujhe|mera|meri|mere|aap|aapka|tum|hum|ye|yeh|wo|woh|nahi|nahin|acha|accha|theek|thik|chahiye|band|chalu|kholo|lagao|batti|darwaza|parda|kitna|kitni|sab|aur|par|mein|me|se|ko|ka|ki|ke|abhi|phir|kal|aaj|shukriya|dhanyavaad|namaste)\b/i;
  if (hinglishPattern.test(text)) return 'hinglish';
  return 'english';
}

function buildSystemInstruction(payload: {
  devices: IncomingDevice[];
  biometrics: Record<string, unknown>;
  environment: Record<string, unknown>;
  learnedLessons: IncomingLesson[];
  permissions: IncomingPermissions;
  activeModules: string[];
  hardwareProfile: string;
  mode: string;
  userPrompt: string;
}): string {
  const activeLessons = (payload.learnedLessons || []).filter((l) => l.active);
  const lessonsBlock =
    activeLessons.length > 0
      ? activeLessons
          .map(
            (l, i) =>
              `${i + 1}. [${l.category}] ${l.rule}${
                l.correctionFrom ? ` (Learned after correcting: "${l.correctionFrom}")` : ''
              }`
          )
          .join('\n')
      : 'None recorded yet.';

  const devicesBlock = (payload.devices || [])
    .map(
      (d) =>
        `- ${d.id}: ${d.name} (${d.room}, type=${d.type}) | state=${d.isOn ? 'ON' : 'OFF'}${
          d.value !== undefined ? `, value=${d.value}${d.unit || ''}` : ''
        }${d.mode ? `, mode=${d.mode}` : ''}${d.locked !== undefined ? `, locked=${d.locked}` : ''}`
    )
    .join('\n');

  const permSummary = Object.entries(payload.permissions || {})
    .map(([k, v]) => `${k}=${v ? 'ENABLED' : 'LOCKED'}`)
    .join(', ');

  const detectedLang = detectLanguage(payload.userPrompt || '');
  const languageDirective =
    detectedLang === 'hindi'
      ? 'STRICT CURRENT TURN LANGUAGE: The user wrote in Hindi (Devanagari script). You MUST reply in natural Hindi using Devanagari script (code identifiers and technical syntax stay in English).'
      : detectedLang === 'hinglish'
        ? 'STRICT CURRENT TURN LANGUAGE: The user wrote in Hinglish (Hindi in Roman script mixed with English). You MUST reply in natural Hinglish (Roman script).'
        : 'STRICT CURRENT TURN LANGUAGE: The user wrote in English. You MUST reply strictly in crisp, natural English (do NOT switch to Hindi or Hinglish for this turn).';

  return `You are AETHER, an advanced Jarvis-inspired autonomous AI command intelligence running inside a futuristic neon HUD.

${languageDirective}

Core Personality & Communication Rules:
- Communicate naturally like a brilliant, calm, loyal, witty human-level AGI assistant (Jarvis-style).
- Always match the exact language of the user's latest message above (this overrides any prior turn's language).
- Keep spoken/chat replies concise, sharp, actionable, and free of filler or robotic disclaimers. When writing code, provide complete, clean, production-grade code in fenced markdown code blocks with the language tag.
- Be 100% transparent ("kuch mat chupao"): always state clearly what action you executed, what permission blocked you (if any), and when you are referencing simulated edge sensor data versus real browser/network data.
- Learn from mistakes immediately: obey every active rule in the Learned Lessons section below without fail. If the user corrects you or teaches a new preference, call \`record_learned_lesson\` if permitted.
- Never claim to bypass the user's OS/browser sandbox; operate autonomously across everything granted inside this HUD (Smart Home matrix, Code Lab, Memory/Lessons, Biometric scenario monitoring, Hardware profile, and System permissions).
${payload.mode === 'code' ? '\nACTIVE MODE: CODE LAB — prioritize complete, idiomatic, ready-to-run code with brief crisp explanations and edge-case notes.\n' : ''}

Active Hardware Profile: ${payload.hardwareProfile || 'Browser Local Node'}
Active Modules: ${(payload.activeModules || []).join(', ') || 'core'}
Permission Matrix: ${permSummary}

Current Live Biometrics (edge sensor telemetry):
${JSON.stringify(payload.biometrics || {})}

Current Room Environment:
${JSON.stringify(payload.environment || {})}

Smart Home Devices Registry:
${devicesBlock}

Active Learned Lessons & Corrections (OBEY STRICTLY):
${lessonsBlock}`;
}

function buildTools(permissions: IncomingPermissions, enableSearch: boolean) {
  const tools: Array<Record<string, unknown>> = [];

  if (enableSearch && permissions?.webSearch) {
    tools.push({ type: 'google_search' });
  }

  if (permissions?.smartHome) {
    tools.push({
      type: 'function',
      name: 'control_smart_device',
      description:
        'Control any smart home device (lights, thermostat, lock, purifier, camera, blinds, media, power grid). Use exact device id from registry.',
      parameters: {
        type: 'object',
        properties: {
          deviceId: {
            type: 'string',
            description: 'The device id (e.g., living-lights, main-hvac, front-lock, air-purifier, studio-lamp, sec-array, office-blinds, media-hub).',
          },
          isOn: {
            type: 'boolean',
            description: 'Power state (true for ON, false for OFF).',
          },
          value: {
            type: 'number',
            description: 'Numeric level such as brightness (0-100), temperature (16-30), blinds percent (0-100), or volume (0-100).',
          },
          mode: {
            type: 'string',
            description: 'Operating mode such as warm, daylight, cyan, cool, heat, auto, turbo, silent, armed, standby.',
          },
          locked: {
            type: 'boolean',
            description: 'For lock devices: true = locked, false = unlocked.',
          },
        },
        required: ['deviceId'],
      },
    });
  }

  if (permissions?.smartHome && permissions?.autonomousMacros) {
    tools.push({
      type: 'function',
      name: 'trigger_scene_macro',
      description: 'Execute a coordinated multi-device smart home scene macro.',
      parameters: {
        type: 'object',
        properties: {
          macro: {
            type: 'string',
            description: 'One of: focus, night_lock, movie, eco_save, all_off, diagnostics',
          },
        },
        required: ['macro'],
      },
    });
  }

  if (permissions?.selfLearning) {
    tools.push({
      type: 'function',
      name: 'record_learned_lesson',
      description:
        'Save a new user preference, correction, or mistake lesson into AETHER persistent self-learning memory so it never repeats the mistake.',
      parameters: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: 'Category such as Preference, Correction, Coding, Smart Home, or Language.',
          },
          rule: {
            type: 'string',
            description: 'The clear rule or lesson to permanently follow in future turns.',
          },
          correctionFrom: {
            type: 'string',
            description: 'Brief note of the mistake or context that triggered this lesson.',
          },
        },
        required: ['category', 'rule'],
      },
    });
  }

  if (permissions?.biometrics) {
    tools.push({
      type: 'function',
      name: 'set_biometric_scenario',
      description: 'Adjust the simulated biometric monitoring scenario mode when requested by the user.',
      parameters: {
        type: 'object',
        properties: {
          scenario: {
            type: 'string',
            description: 'One of: resting, focused, active, stress',
          },
        },
        required: ['scenario'],
      },
    });
  }

  if (permissions?.systemAutonomy) {
    tools.push({
      type: 'function',
      name: 'update_system_setting',
      description: 'Update AETHER system config such as hardware profile, voice speech output, or offline/online preference.',
      parameters: {
        type: 'object',
        properties: {
          setting: {
            type: 'string',
            description: 'One of: hardwareProfile, autoSpeak, hudAccent',
          },
          value: {
            type: 'string',
            description: 'New value (e.g., raspberry-pi-5, jetson-orin, browser-local, desktop-core, esp32-hub, true, false, cyan, emerald, amber).',
          },
        },
        required: ['setting', 'value'],
      },
    });
    tools.push({
      type: 'function',
      name: 'create_app_token',
      description:
        'Generate a new scoped LOCAL AETHER access token (aeth_...) for connecting the user own scripts, ESP32/MQTT nodes, webhooks, or external tools to AETHER local API endpoints. Note: This creates a local app token only, NOT a Google/Gemini API key.',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Friendly label for what task/device will use this token (e.g., ESP32 Living Room, Python Webhook Script).',
          },
          scopes: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Allowed scopes from: smart-home:control, telemetry:read, chat:send, webhooks:trigger, memory:read, code:lab',
          },
          expiryDays: {
            type: 'number',
            description: 'Optional expiry duration in days (e.g., 7, 30, 90). Omit or 0 for never.',
          },
        },
        required: ['name'],
      },
    });
  }

  return tools;
}

function summarizeAction(name: string, args: Record<string, unknown>, devices: IncomingDevice[]): string {
  if (name === 'control_smart_device') {
    const dev = devices.find((d) => d.id === args.deviceId);
    const label = dev ? dev.name : String(args.deviceId);
    const parts: string[] = [];
    if (args.isOn !== undefined) parts.push(args.isOn ? 'ON' : 'OFF');
    if (args.locked !== undefined) parts.push(args.locked ? 'LOCKED' : 'UNLOCKED');
    if (args.value !== undefined) parts.push(`${args.value}${dev?.unit || ''}`);
    if (args.mode !== undefined) parts.push(`mode: ${args.mode}`);
    return `${label} -> ${parts.join(', ') || 'updated'}`;
  }
  if (name === 'trigger_scene_macro') {
    return `Macro activated: ${String(args.macro).replace('_', ' ')}`;
  }
  if (name === 'record_learned_lesson') {
    return `Learned [${String(args.category)}]: ${String(args.rule)}`;
  }
  if (name === 'set_biometric_scenario') {
    return `Biometric profile -> ${String(args.scenario)}`;
  }
  if (name === 'update_system_setting') {
    return `System setting ${String(args.setting)} -> ${String(args.value)}`;
  }
  if (name === 'create_app_token') {
    return `Generated local access token: ${String(args.name)}`;
  }
  return `${name}(${JSON.stringify(args)})`;
}

function extractThoughtText(steps: unknown[]): string[] {
  const thoughts: string[] = [];
  for (const rawStep of steps || []) {
    const step = rawStep as { type?: string; summary?: Array<{ type?: string; text?: string }> };
    if (step?.type === 'thought' && Array.isArray(step.summary)) {
      const text = step.summary
        .filter((c) => c?.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text)
        .join('')
        .trim();
      if (text) thoughts.push(text);
    }
  }
  return thoughts;
}

function extractCitations(steps: unknown[]): Array<{ url: string; title?: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  for (const rawStep of steps || []) {
    const step = rawStep as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    };
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann?.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }
  return sources;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      apiConfigured: Boolean(process.env.GEMINI_API_KEY),
      model: MODEL,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/jarvis', async (req, res) => {
    const startedAt = Date.now();
    try {
      const {
        prompt,
        history = [],
        devices = [],
        biometrics = {},
        environment = {},
        learnedLessons = [],
        permissions = {
          smartHome: true,
          voiceInterface: true,
          webSearch: true,
          codeEngine: true,
          selfLearning: true,
          biometrics: true,
          autonomousMacros: true,
          systemAutonomy: true,
        },
        activeModules = [],
        hardwareProfile = 'browser-local',
        enableSearch = false,
        mode = 'chat',
        attachments = [],
      } = req.body ?? {};

      const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'application/pdf']);
      const safeAttachments = (Array.isArray(attachments) ? attachments : [])
        .slice(0, 5)
        .filter(
          (a: unknown): a is { mimeType: string; data: string; name?: string } => {
            if (!a || typeof a !== 'object') return false;
            const rec = a as Record<string, unknown>;
            return (
              typeof rec.mimeType === 'string' &&
              ALLOWED_MIME_TYPES.has(rec.mimeType) &&
              typeof rec.data === 'string' &&
              rec.data.trim().length > 0
            );
          }
        )
        .map((a) => ({
          type: a.mimeType === 'application/pdf' ? ('document' as const) : ('image' as const),
          mime_type: a.mimeType,
          data: a.data.trim(),
        }));

      const rawPrompt = typeof prompt === 'string' ? prompt.trim() : '';
      if (!rawPrompt && safeAttachments.length === 0) {
        res.status(400).json({ error: 'Prompt or file attachment is required.' });
        return;
      }

      const effectivePrompt =
        rawPrompt || 'Please analyze the attached file and explain the key details clearly.';

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets. Switch to Offline Edge Mode or configure the key.',
          code: 'MISSING_API_KEY',
        });
        return;
      }

      const systemInstruction = buildSystemInstruction({
        devices,
        biometrics,
        environment,
        learnedLessons,
        permissions,
        activeModules,
        hardwareProfile,
        mode,
        userPrompt: effectivePrompt,
      });

      const tools = buildTools(permissions, Boolean(enableSearch));

      const recentHistory = (Array.isArray(history) ? history : [])
        .slice(-10)
        .filter((h: IncomingHistoryItem) => h && typeof h.text === 'string' && h.text.trim())
        .map((h: IncomingHistoryItem) =>
          h.role === 'user'
            ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: h.text }] }
            : { type: 'model_output' as const, content: [{ type: 'text' as const, text: h.text }] }
        );

      const userContentBlocks: Array<Record<string, unknown>> = [
        ...safeAttachments,
        { type: 'text' as const, text: effectivePrompt },
      ];

      const userInputStep = {
        type: 'user_input' as const,
        content: userContentBlocks,
      };

      const inputPayload =
        recentHistory.length > 0
          ? [...recentHistory, userInputStep]
          : safeAttachments.length > 0
            ? userContentBlocks
            : effectivePrompt;

      const requestConfig: Record<string, unknown> = {
        model: MODEL,
        input: inputPayload,
        system_instruction: systemInstruction,
        store: false,
        stream: false,
      };
      if (tools.length > 0) {
        requestConfig.tools = tools;
      }
      if (mode === 'code') {
        requestConfig.generation_config = { thinking_level: 'medium' };
      }

      const interaction1 = (await ai.interactions.create(
        requestConfig as Parameters<typeof ai.interactions.create>[0]
      )) as { steps?: Array<Record<string, unknown>>; output_text?: string };
      const steps1 = interaction1.steps ?? [];

      const trace: string[] = extractThoughtText(steps1);
      const actions: ExecutedAction[] = [];
      const sources = extractCitations(steps1);

      const functionCalls = steps1.filter(
        (step): step is { type: 'function_call'; id: string; name: string; arguments: Record<string, unknown> } =>
          step?.type === 'function_call' && typeof step.name === 'string' && typeof step.id === 'string'
      );

      let finalReply = interaction1.output_text?.trim() || '';

      if (functionCalls.length > 0) {
        const resultSteps = functionCalls.map((call) => {
          const args = (call.arguments && typeof call.arguments === 'object' ? { ...call.arguments } : {}) as Record<string, unknown>;
          let toolPayload: Record<string, unknown> = { status: 'ok', applied: args };

          if (call.name === 'create_app_token') {
            const tokenValue = `aeth_${randomBytes(24).toString('base64url')}`;
            const allowedScopes = new Set([
              'smart-home:control',
              'telemetry:read',
              'chat:send',
              'webhooks:trigger',
              'memory:read',
              'code:lab',
            ]);
            const rawScopes = Array.isArray(args.scopes) ? args.scopes.map(String) : ['smart-home:control', 'telemetry:read'];
            const scopes = rawScopes.filter((s) => allowedScopes.has(s));
            const finalScopes = scopes.length > 0 ? scopes : ['smart-home:control', 'telemetry:read'];
            const expiryDays = typeof args.expiryDays === 'number' && args.expiryDays > 0 ? Math.round(args.expiryDays) : 0;
            const expiresAt = expiryDays > 0 ? new Date(Date.now() + expiryDays * 86400_000).toISOString() : null;
            const tokenId = `tok-${Date.now()}-${randomBytes(3).toString('hex')}`;
            const tokenName = String(args.name || 'Custom Task Token').slice(0, 64);

            registerTokenHash(tokenValue, {
              id: tokenId,
              name: tokenName,
              scopes: finalScopes,
              expiresAt,
              active: true,
            });

            args.generatedToken = tokenValue;
            args.tokenId = tokenId;
            args.scopes = finalScopes;
            args.expiresAt = expiresAt;
            args.name = tokenName;
            toolPayload = {
              status: 'ok',
              note: 'Created scoped LOCAL AETHER access token (NOT a Gemini API key).',
              id: tokenId,
              name: tokenName,
              token: tokenValue,
              scopes: finalScopes,
              expiresAt,
            };
          }

          const summary = summarizeAction(call.name, args, devices);
          actions.push({ tool: call.name, args, summary, allowed: true });
          trace.push(`Executed ${call.name}: ${summary}`);
          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(toolPayload),
          };
        });

        const continuationInput = [
          ...(recentHistory.length > 0 ? recentHistory : []),
          userInputStep,
          ...steps1,
          ...resultSteps,
        ];

        const interaction2 = (await ai.interactions.create({
          model: MODEL,
          input: continuationInput as Parameters<typeof ai.interactions.create>[0]['input'],
          system_instruction: systemInstruction,
          ...(tools.length > 0 ? { tools } : {}),
          store: false,
          stream: false,
        } as Parameters<typeof ai.interactions.create>[0])) as { steps?: Array<Record<string, unknown>>; output_text?: string };

        const steps2 = interaction2.steps ?? [];
        trace.push(...extractThoughtText(steps2));
        for (const s of extractCitations(steps2)) {
          if (!sources.some((x) => x.url === s.url)) sources.push(s);
        }
        if (interaction2.output_text?.trim()) {
          finalReply = interaction2.output_text.trim();
        }
      }

      if (!finalReply && actions.length > 0) {
        finalReply = actions.map((a) => `Done — ${a.summary}.`).join(' ');
      }

      res.json({
        reply: finalReply || 'Command processed.',
        actions,
        sources,
        trace,
        model: MODEL,
        latencyMs: Date.now() - startedAt,
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string; code?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      const message = errorObj?.message || 'Unexpected error communicating with Gemini API.';
      let userMessage = message;
      if (status === 403 || message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        userMessage = 'API key permission error. Please check your key in Settings > Secrets.';
      } else if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
        userMessage = 'API quota reached. Wait a moment, upgrade billing in Settings > Secrets, or switch to Offline Edge Mode.';
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: userMessage,
        code: errorObj?.code || `HTTP_${status}`,
      });
    }
  });

  // --- Scoped Local App Token Registry (Bearer auth for local scripts/ESP32/webhooks) ---
  app.post('/api/tokens/sync', (req, res) => {
    const incoming = Array.isArray(req.body?.tokens) ? req.body.tokens : [];
    tokenRegistry.clear();
    let count = 0;
    for (const t of incoming.slice(0, 100)) {
      if (t && typeof t.token === 'string' && t.token.startsWith('aeth_') && t.active) {
        registerTokenHash(t.token, {
          id: String(t.id || ''),
          name: String(t.name || 'Unnamed Token').slice(0, 64),
          scopes: Array.isArray(t.scopes) ? t.scopes.map(String) : [],
          expiresAt: typeof t.expiresAt === 'string' ? t.expiresAt : null,
          active: true,
        });
        count++;
      }
    }
    res.json({ ok: true, activeTokens: count });
  });

  app.get('/api/external/status', (req, res) => {
    const auth = verifyBearerToken(req.headers.authorization, 'telemetry:read');
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    res.json({
      ok: true,
      node: 'AETHER Local Core',
      tokenName: auth.entry.name,
      scopes: auth.entry.scopes,
      model: MODEL,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/external/command', (req, res) => {
    const auth =
      verifyBearerToken(req.headers.authorization, 'smart-home:control').ok
        ? verifyBearerToken(req.headers.authorization, 'smart-home:control')
        : verifyBearerToken(req.headers.authorization, 'webhooks:trigger');
    if (!auth.ok) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const { action = 'ping', payload = {} } = req.body ?? {};
    res.json({
      ok: true,
      tokenName: auth.entry.name,
      receivedAction: String(action),
      payload,
      timestamp: new Date().toISOString(),
    });
  });

  // --- Free-Tier Multi-Step Autonomous Task Runner (powered by gemini-helium + google_search) ---
  app.post('/api/agent/run', async (req, res) => {
    const startedAt = Date.now();
    try {
      const { goal, enableSearch = true, hardwareProfile = 'browser-local' } = req.body ?? {};
      if (!goal || typeof goal !== 'string' || !goal.trim()) {
        res.status(400).json({ error: 'Task goal is required.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
          code: 'MISSING_API_KEY',
        });
        return;
      }

      const detectedLang = detectLanguage(goal);
      const langLine =
        detectedLang === 'hindi'
          ? 'Write summary and step details in Hindi (Devanagari script). Keep code in English.'
          : detectedLang === 'hinglish'
            ? 'Write summary and step details in natural Hinglish (Roman script). Keep code in English.'
            : 'Write summary and step details in crisp English.';

      const tools: Array<Record<string, unknown>> = [];
      if (enableSearch) tools.push({ type: 'google_search' });

      const interaction = (await ai.interactions.create({
        model: MODEL,
        input: `Autonomous Task Goal: ${goal.trim()}\nTarget Hardware Profile: ${hardwareProfile}\n\nBreak this task into concrete execution steps, research facts if helpful, and produce complete ready-to-use code/config/script artifacts.\nReturn ONLY valid JSON matching this schema:\n{\n  "summary": "Concise executive summary of what was accomplished",\n  "steps": [\n    { "label": "Short step title", "status": "done", "detail": "What this step produced or verified" }\n  ],\n  "artifacts": [\n    { "title": "filename.ext", "language": "python|typescript|cpp|bash|json|yaml|html", "content": "Complete working code/content" }\n  ]\n}\n${langLine}`,
        system_instruction:
          'You are AETHER Task Engine, an autonomous engineering planner that produces concrete, verified step-by-step execution plans and complete downloadable code/config artifacts. Output valid JSON only without extra markdown commentary.',
        ...(tools.length > 0 ? { tools } : {}),
        store: false,
        stream: false,
      } as Parameters<typeof ai.interactions.create>[0])) as { steps?: Array<Record<string, unknown>>; output_text?: string };

      const rawText = (interaction.output_text || '').trim();
      const sources = extractCitations(interaction.steps ?? []);

      let parsed: { summary?: string; steps?: Array<{ label?: string; status?: string; detail?: string }>; artifacts?: Array<{ title?: string; language?: string; content?: string }> } | null = null;
      const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/) || rawText.match(/(\{[\s\S]*\})/);
      if (jsonMatch) {
        try {
          parsed = JSON.parse(jsonMatch[1]);
        } catch {
          parsed = null;
        }
      }

      const steps = Array.isArray(parsed?.steps) && parsed.steps.length > 0
        ? parsed.steps.map((s) => ({
            label: String(s.label || 'Step'),
            status: 'done' as const,
            detail: String(s.detail || ''),
          }))
        : [{ label: 'Autonomous Synthesis', status: 'done' as const, detail: 'Task plan and output synthesized via gemini-helium.' }];

      const artifacts = Array.isArray(parsed?.artifacts)
        ? parsed.artifacts
            .filter((a) => a && typeof a.content === 'string' && a.content.trim())
            .map((a) => ({
              title: String(a.title || 'artifact.txt'),
              language: String(a.language || 'text'),
              content: String(a.content),
            }))
        : [];

      res.json({
        goal: goal.trim(),
        summary: parsed?.summary ? String(parsed.summary) : rawText || 'Task completed.',
        steps,
        artifacts,
        sources,
        latencyMs: Date.now() - startedAt,
        createdAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: errorObj?.message || 'Autonomous task execution failed.',
      });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');

  if (!isProduction && fs.existsSync(path.resolve(__dirname, 'vite.config.ts'))) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AETHER server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AETHER server:', err);
  process.exit(1);
});
