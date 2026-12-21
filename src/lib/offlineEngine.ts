import type {
  ActionReceipt,
  BiometricState,
  EnvironmentState,
  LearnedLesson,
  PermissionMatrix,
  SmartDevice,
} from '../types/aether';

interface OfflineResult {
  reply: string;
  actions: ActionReceipt[];
  trace: string[];
}

function safeEvalArithmetic(expr: string): number | null {
  const cleaned = expr.replace(/[^0-9+\-*/().\s]/g, '').trim();
  if (!cleaned || !/[0-9]/.test(cleaned)) return null;
  // Reject unsafe patterns
  if (cleaned.length > 64) return null;
  try {
    // Recursive descent arithmetic parser (no eval / Function)
    let pos = 0;
    const peek = () => cleaned[pos];
    const skip = () => {
      while (pos < cleaned.length && cleaned[pos] === ' ') pos++;
    };
    const parseExpr = (): number => {
      let val = parseTerm();
      while (true) {
        skip();
        const ch = peek();
        if (ch === '+') {
          pos++;
          val += parseTerm();
        } else if (ch === '-') {
          pos++;
          val -= parseTerm();
        } else {
          break;
        }
      }
      return val;
    };
    const parseTerm = (): number => {
      let val = parseFactor();
      while (true) {
        skip();
        const ch = peek();
        if (ch === '*') {
          pos++;
          val *= parseFactor();
        } else if (ch === '/') {
          pos++;
          const d = parseFactor();
          if (d === 0) throw new Error('Division by zero');
          val /= d;
        } else {
          break;
        }
      }
      return val;
    };
    const parseFactor = (): number => {
      skip();
      if (peek() === '(') {
        pos++;
        const v = parseExpr();
        skip();
        if (peek() === ')') pos++;
        return v;
      }
      if (peek() === '-') {
        pos++;
        return -parseFactor();
      }
      const start = pos;
      while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) pos++;
      const num = parseFloat(cleaned.slice(start, pos));
      if (Number.isNaN(num)) throw new Error('Invalid number');
      return num;
    };
    const result = parseExpr();
    skip();
    if (pos !== cleaned.length || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

export function runOfflineCommand(
  input: string,
  devices: SmartDevice[],
  biometrics: BiometricState,
  environment: EnvironmentState,
  permissions: PermissionMatrix,
  learnedLessons: LearnedLesson[]
): OfflineResult {
  const lower = input.toLowerCase().trim();
  const actions: ActionReceipt[] = [];
  const trace: string[] = ['Offline Edge Engine invoked (zero external network calls).'];

  // Macro triggers
  const macroMap: Array<{ keywords: string[]; macro: string; label: string }> = [
    { keywords: ['focus mode', 'study mode', 'coding mode', 'code mode'], macro: 'focus', label: 'Focus Mode' },
    { keywords: ['night lock', 'lockdown', 'sleep mode', 'raat mode', 'sab lock'], macro: 'night_lock', label: 'Night Lock' },
    { keywords: ['movie mode', 'cinema mode', 'film mode'], macro: 'movie', label: 'Movie Mode' },
    { keywords: ['eco save', 'energy save', 'power save', 'bijli bachao'], macro: 'eco_save', label: 'Eco Save' },
    { keywords: ['all off', 'sab band', 'everything off'], macro: 'all_off', label: 'All Off' },
    { keywords: ['diagnostic', 'system check', 'health check', 'status check'], macro: 'diagnostics', label: 'Diagnostics' },
  ];

  for (const m of macroMap) {
    if (m.keywords.some((k) => lower.includes(k))) {
      if (!permissions.smartHome || !permissions.autonomousMacros) {
        trace.push(`Blocked macro ${m.macro} due to locked permission.`);
        return {
          reply: `${m.label} execute nahi kar sakta — System tab mein Smart Home ya Autonomous Macros permission locked hai.`,
          actions: [{ tool: 'trigger_scene_macro', args: { macro: m.macro }, summary: `Blocked: ${m.label}`, allowed: false }],
          trace,
        };
      }
      actions.push({
        tool: 'trigger_scene_macro',
        args: { macro: m.macro },
        summary: `Macro activated: ${m.label}`,
        allowed: true,
      });
      trace.push(`Matched macro keyword -> ${m.macro}`);
      return {
        reply: `${m.label} offline edge engine se activate kar diya. Saare linked devices update ho chuke hain.`,
        actions,
        trace,
      };
    }
  }

  // Learn / remember rule offline
  const learnMatch = input.match(/(?:remember|yaad rakho|learn|rule)\s*[:\-]?\s*(.+)/i);
  if (learnMatch && learnMatch[1] && learnMatch[1].trim().length > 4) {
    if (!permissions.selfLearning) {
      return {
        reply: 'Self-Learning memory abhi locked hai. System tab mein enable karein phir main ye rule save kar dunga.',
        actions: [],
        trace: [...trace, 'Blocked record_learned_lesson: permission disabled.'],
      };
    }
    const rule = learnMatch[1].trim();
    actions.push({
      tool: 'record_learned_lesson',
      args: { category: 'Preference', rule },
      summary: `Learned [Preference]: ${rule}`,
      allowed: true,
    });
    return {
      reply: `Samajh gaya. Offline memory mein save kar liya: "${rule}". Next command se iska dhyan rakhunga.`,
      actions,
      trace: [...trace, 'Stored rule in local learning ledger.'],
    };
  }

  // Arithmetic calculation
  if (/^(?:calc|calculate|math|kitna|=)\s+/i.test(lower) || /^[0-9+\-*/().\s]+$/.test(lower)) {
    const expr = lower.replace(/^(?:calc|calculate|math|kitna|=)\s+/i, '');
    const val = safeEvalArithmetic(expr);
    if (val !== null) {
      trace.push(`Evaluated safe arithmetic parser locally: ${expr}`);
      return {
        reply: `Result: \`${expr.trim()} = ${Number(val.toFixed(6))}\` (computed locally offline).`,
        actions,
        trace,
      };
    }
  }

  // Smart device control matching
  const numMatch = lower.match(/\b(\d{1,3})\s*(?:%|percent|c|°c|deg|degree)?\b/);
  const targetNum = numMatch ? Number(numMatch[1]) : undefined;
  const turnOff = /\b(off|band|shut|disable|stop|dim down)\b/.test(lower);
  const turnOn = /\b(on|chalu|start|enable|open|khol)\b/.test(lower);
  const lockCmd = /\b(lock|band kar|taala)\b/.test(lower) && !/\bunlock\b/.test(lower);
  const unlockCmd = /\b(unlock|khol do)\b/.test(lower);

  const deviceAliases: Array<{ id: string; terms: string[] }> = [
    { id: 'living-lights', terms: ['living light', 'living room light', 'hall light', 'lights', 'light', 'batti'] },
    { id: 'studio-lamp', terms: ['studio lamp', 'desk lamp', 'office light', 'desk light'] },
    { id: 'bedroom-lights', terms: ['bedroom light', 'bedroom strip', 'room light'] },
    { id: 'main-hvac', terms: ['hvac', 'ac', 'thermostat', 'temp', 'temperature', 'cooling', 'heating'] },
    { id: 'air-purifier', terms: ['purifier', 'hepa', 'air filter', 'fan'] },
    { id: 'front-lock', terms: ['front lock', 'door', 'deadbolt', 'darwaza', 'lock'] },
    { id: 'sec-array', terms: ['camera', 'cameras', 'security', 'cctv', 'perimeter'] },
    { id: 'office-blinds', terms: ['blinds', 'curtain', 'parda', 'shades'] },
    { id: 'media-hub', terms: ['media', 'audio', 'speaker', 'music', 'sound'] },
    { id: 'solar-grid', terms: ['solar', 'battery', 'grid', 'inverter', 'power'] },
  ];

  for (const alias of deviceAliases) {
    if (alias.terms.some((t) => lower.includes(t))) {
      const dev = devices.find((d) => d.id === alias.id);
      if (!dev) continue;
      if (!permissions.smartHome) {
        return {
          reply: `${dev.name} ko control karne ki permission abhi locked hai. System tab se Smart Home enable karein.`,
          actions: [{ tool: 'control_smart_device', args: { deviceId: dev.id }, summary: `Blocked: ${dev.name}`, allowed: false }],
          trace: [...trace, `Blocked control_smart_device on ${dev.id}`],
        };
      }
      const args: Record<string, unknown> = { deviceId: dev.id };
      if (dev.type === 'lock') {
        if (unlockCmd) args.locked = false;
        else if (lockCmd) args.locked = true;
        else args.locked = !dev.locked;
        actions.push({
          tool: 'control_smart_device',
          args,
          summary: `${dev.name} -> ${args.locked ? 'LOCKED' : 'UNLOCKED'}`,
          allowed: true,
        });
        return {
          reply: `${dev.name} ab ${args.locked ? 'LOCKED' : 'UNLOCKED'} hai (offline local engine).`,
          actions,
          trace: [...trace, `Local intent -> lock state updated for ${dev.id}`],
        };
      }

      if (targetNum !== undefined) {
        const clamped = Math.min(dev.max ?? 100, Math.max(dev.min ?? 0, targetNum));
        args.value = clamped;
        args.isOn = clamped > 0;
      } else if (turnOff) {
        args.isOn = false;
      } else if (turnOn) {
        args.isOn = true;
      } else {
        args.isOn = !dev.isOn;
      }

      const parts: string[] = [];
      if (args.isOn !== undefined) parts.push(args.isOn ? 'ON' : 'OFF');
      if (args.value !== undefined) parts.push(`${args.value}${dev.unit || ''}`);
      const summary = `${dev.name} -> ${parts.join(', ')}`;
      actions.push({ tool: 'control_smart_device', args, summary, allowed: true });
      return {
        reply: `Done — ${summary}. (Executed offline via local Hinglish parser.)`,
        actions,
        trace: [...trace, `Matched device alias "${alias.id}" -> ${summary}`],
      };
    }
  }

  // Telemetry & status report
  if (/(status|report|room|environment|biometric|heart|pulse|spo2|temp|co2|kya haal|haalat)/.test(lower)) {
    trace.push('Read current local biometric and environmental snapshot.');
    return {
      reply: `Offline Status Report:\n- Biometrics (simulated feed): HR ${biometrics.heartRate} BPM, SpO2 ${biometrics.spo2}%, Focus ${biometrics.focus}%, Stress ${biometrics.stress}/100.\n- Environment: ${environment.roomTemp.toFixed(1)}°C, Humidity ${environment.humidity}%, CO2 ${environment.co2} ppm, Power ${environment.powerDrawKw.toFixed(2)} kW.\n- Smart Home: ${devices.filter((d) => d.isOn).length}/${devices.length} devices active.\n- Active learned rules: ${learnedLessons.filter((l) => l.active).length}.`,
      actions,
      trace,
    };
  }

  // Offline code templates
  if (/(code|python|fastapi|script|arduino|esp32|mqtt|react|typescript)/.test(lower)) {
    trace.push('Served offline code template from local cache.');
    if (lower.includes('python') || lower.includes('fastapi')) {
      return {
        reply: `Offline Mode mein local FastAPI smart-home bridge template de raha hoon (full custom code generation ke liye Cloud AGI switch karein):\n\n\`\`\`python\nfrom fastapi import FastAPI\nfrom pydantic import BaseModel\n\napp = FastAPI(title="AETHER Edge Bridge")\n\nclass DeviceCmd(BaseModel):\n    device_id: str\n    is_on: bool\n    value: int | None = None\n\n@app.post("/device/command")\nasync def control_device(cmd: DeviceCmd):\n    # Forward to MQTT broker here (paho-mqtt)\n    return {"status": "ok", "applied": cmd.model_dump()}\n\`\`\``,
        actions,
        trace,
      };
    }
    return {
      reply: `Offline Mode mein cached ESP32/MQTT template Code Lab mein ready hai. Live custom coding ke liye upar System ya Command Bar se Cloud AGI mode enable karein.`,
      actions,
      trace,
    };
  }

  // Help / fallback matched to user language
  const isHindi = /[\u0900-\u097F]/.test(input);
  const isHinglish =
    /\b(hai|hain|ho|kya|kaise|karo|batao|mujhe|mera|aap|nahi|acha|theek|chahiye|band|chalu|kholo|lagao|sab|aur|mein|abhi|namaste)\b/i.test(
      lower
    );

  if (isHindi) {
    return {
      reply: `मैं अभी **ऑफ़लाइन एज मोड** में हूँ (बिना इंटरनेट)। आप ये कमांड सीधे चला सकते हैं:\n- \`Lights 30%\`, \`AC 21\`, \`Door lock\`, \`Studio lamp off\`\n- \`Focus mode\`, \`Night lock\`, \`Movie mode\`, \`Eco save\`\n- \`Room status\` या \`Biometrics\`\n- \`Remember: always keep temp at 22\`\n- \`calc 245 * 18\`\n\nगहन बातचीत और कस्टम कोडिंग के लिए Cloud AGI मोड चालू करें।`,
      actions,
      trace: [...trace, 'Returned offline capability guide in Hindi.'],
    };
  }

  if (isHinglish) {
    return {
      reply: `Main abhi **Offline Edge Mode** mein hoon (zero internet). Aap ye commands directly chala sakte hain:\n- \`Lights 30%\`, \`AC 21\`, \`Door lock\`, \`Studio lamp off\`\n- \`Focus mode\`, \`Night lock\`, \`Movie mode\`, \`Eco save\`\n- \`Room status\` ya \`Biometrics\`\n- \`Remember: always keep temp at 22\`\n- \`calc 245 * 18\`\n\nDeep A-to-Z AGI conversation aur custom coding ke liye Cloud AGI switch karein.`,
      actions,
      trace: [...trace, 'Returned offline capability guide in Hinglish.'],
    };
  }

  return {
    reply: `I am currently in **Offline Edge Mode** (no network). You can run these commands locally:\n- \`Lights 30%\`, \`AC 21\`, \`Door lock\`, \`Studio lamp off\`\n- \`Focus mode\`, \`Night lock\`, \`Movie mode\`, \`Eco save\`\n- \`Room status\` or \`Biometrics\`\n- \`Remember: always keep temp at 22\`\n- \`calc 245 * 18\`\n\nSwitch to Cloud AGI mode for full conversation and custom coding.`,
    actions,
    trace: [...trace, 'Returned offline capability guide in English.'],
  };
}
