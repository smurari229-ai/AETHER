import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  FileText,
  Flag,
  Globe,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { CodeLabView } from './components/CodeLabView';
import { getAuthToken } from './auth';
import { MarkdownMessage } from './components/MarkdownMessage';
import { MemoryView } from './components/MemoryView';
import { RightControlRail } from './components/RightControlRail';
import { SmartHomeView } from './components/SmartHomeView';
import { SystemView } from './components/SystemView';
import { TelemetryPanel } from './components/TelemetryPanel';
import { VoiceCore, type CoreState } from './components/VoiceCore';
import {
  INITIAL_DEVICES,
  INITIAL_LESSONS,
  INITIAL_MODULES,
  INITIAL_PERMISSIONS,
  INITIAL_SNIPPETS,
  SCENARIO_BASELINES,
} from './lib/defaults';
import { runOfflineCommand } from './lib/offlineEngine';
import type {
  ActionReceipt,
  AetherExportSnapshot,
  AgentArtifact,
  AppToken,
  BiometricScenario,
  BiometricState,
  ChatAttachment,
  ChatMessage,
  CodeSnippet,
  EnvironmentState,
  HudAccent,
  LearnedLesson,
  NavView,
  PermissionMatrix,
  SmartDevice,
  SystemModule,
  TokenScope,
  TransparencyLogEntry,
} from './types/aether';

const STORAGE_KEY = 'aether_hud_state_v1';
const CHAT_HISTORY_KEY = 'aether_chat_history_v1';
const MAX_SAVED_MESSAGES = 20;

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function loadPersisted<T>(fallback: T, selector: (data: Record<string, unknown>) => T | undefined): T {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const val = selector(parsed);
    return val !== undefined ? val : fallback;
  } catch {
    return fallback;
  }
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome-1',
  role: 'assistant',
  text: `Namaste. **AETHER** online hai — aapka autonomous command HUD.\n\nMujhse Hinglish ya English mein baat karein: smart home devices control karein (\`Living lights 30%\`, \`Focus mode\`), koi bhi code likhwayein, live biometric/environment metrics dekhein, ya galat jawab par **Correct** dabakar mujhe nayi rule sikhayein. Har action aur permission niche Transparency Log mein khula dikhega.`,
  timestamp: nowTime(),
  engine: 'cloud',
  trace: ['HUD initialized', 'Smart home registry mounted (10 nodes)', 'Self-learning ledger loaded'],
};

function loadSavedMessages(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(CHAT_HISTORY_KEY);
    if (raw === null) return [WELCOME_MESSAGE];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return (parsed as ChatMessage[]).slice(-MAX_SAVED_MESSAGES);
    }
    return [WELCOME_MESSAGE];
  } catch {
    return [WELCOME_MESSAGE];
  }
}

const QUICK_PROMPTS = [
  'Living lights 30% aur cyan mode karo',
  'Focus mode activate karo',
  'Room status aur biometrics batao',
  'Python FastAPI MQTT bridge code likho',
  'Night lock lagao',
];

export default function App() {
  const [view, setView] = useState<NavView>('hud');
  const [hudAccent, setHudAccent] = useState<HudAccent>(() =>
    loadPersisted('cyan', (d) => (['cyan', 'emerald', 'amber'].includes(String(d.hudAccent)) ? (d.hudAccent as HudAccent) : undefined))
  );
  const [offlineMode, setOfflineMode] = useState<boolean>(() =>
    loadPersisted(false, (d) => (typeof d.offlineMode === 'boolean' ? d.offlineMode : undefined))
  );
  const [enableSearch, setEnableSearch] = useState<boolean>(false);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() =>
    loadPersisted(false, (d) => (typeof d.autoSpeak === 'boolean' ? d.autoSpeak : undefined))
  );
  const [hardwareProfile, setHardwareProfile] = useState<string>(() =>
    loadPersisted('browser-local', (d) => (typeof d.hardwareProfile === 'string' ? d.hardwareProfile : undefined))
  );

  const [devices, setDevices] = useState<SmartDevice[]>(() =>
    loadPersisted(INITIAL_DEVICES, (d) => (Array.isArray(d.devices) && d.devices.length > 0 ? (d.devices as SmartDevice[]) : undefined))
  );
  const [permissions, setPermissions] = useState<PermissionMatrix>(() =>
    loadPersisted(INITIAL_PERMISSIONS, (d) =>
      d.permissions && typeof d.permissions === 'object' ? { ...INITIAL_PERMISSIONS, ...(d.permissions as Partial<PermissionMatrix>) } : undefined
    )
  );
  const [lessons, setLessons] = useState<LearnedLesson[]>(() =>
    loadPersisted(INITIAL_LESSONS, (d) => (Array.isArray(d.lessons) ? (d.lessons as LearnedLesson[]) : undefined))
  );
  const [modules, setModules] = useState<SystemModule[]>(() =>
    loadPersisted(INITIAL_MODULES, (d) => (Array.isArray(d.modules) && d.modules.length > 0 ? (d.modules as SystemModule[]) : undefined))
  );
  const [snippets, setSnippets] = useState<CodeSnippet[]>(() =>
    loadPersisted(INITIAL_SNIPPETS, (d) => (Array.isArray(d.snippets) ? (d.snippets as CodeSnippet[]) : undefined))
  );
  const [tokens, setTokens] = useState<AppToken[]>(() =>
    loadPersisted<AppToken[]>([], (d) => (Array.isArray(d.tokens) ? (d.tokens as AppToken[]) : undefined))
  );

  const [biometrics, setBiometrics] = useState<BiometricState>({
    scenario: 'focused',
    ...SCENARIO_BASELINES.focused,
  });

  const [environment, setEnvironment] = useState<EnvironmentState>({
    roomTemp: 22.8,
    humidity: 46,
    co2: 520,
    noiseDb: 34,
    pressureHpa: 1013,
    powerDrawKw: 0.88,
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedMessages());
  const [cloudConversationId, setCloudConversationId] = useState<string>(() => {
    try { return window.localStorage.getItem('aether_cloud_conversation_id') || window.crypto.randomUUID(); }
    catch { return window.crypto.randomUUID(); }
  });
  const [cloudHistoryReady, setCloudHistoryReady] = useState(false);
  const [logs, setLogs] = useState<TransparencyLogEntry[]>([
    {
      id: 'init-log',
      timestamp: nowTime(),
      source: 'system',
      category: 'update',
      message: 'AETHER HUD initialized with local-first storage.',
      detail: 'No hidden telemetry — all logs stay inside your browser.',
    },
  ]);

  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [interimText, setInterimText] = useState('');

  // Code Lab editor state
  const [activeCode, setActiveCode] = useState(INITIAL_SNIPPETS[0].code);
  const [activeLanguage, setActiveLanguage] = useState(INITIAL_SNIPPETS[0].language);
  const [activeTitle, setActiveTitle] = useState(INITIAL_SNIPPETS[0].title);
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);

  // Per-message UI toggles
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);
  const [correctingMsgId, setCorrectingMsgId] = useState<string | null>(null);
  const [correctionText, setCorrectionText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const levelRafRef = useRef<number>(0);

  // Check server health once on load
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { apiConfigured?: boolean }) => {
        setApiConfigured(Boolean(d.apiConfigured));
      })
      .catch(() => setApiConfigured(false));

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setVoiceSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  // Persist user state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          hudAccent,
          offlineMode,
          autoSpeak,
          hardwareProfile,
          devices,
          permissions,
          lessons,
          modules,
          snippets,
          tokens,
        })
      );
    } catch {
      // Storage quota full — silently skip
    }
  }, [hudAccent, offlineMode, autoSpeak, hardwareProfile, devices, permissions, lessons, modules, snippets, tokens]);

  // Sync active local access token hashes to server registry
  useEffect(() => {
    fetch('/api/tokens/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tokens: tokens.map((t) => ({
          id: t.id,
          name: t.name,
          token: t.token,
          scopes: t.scopes,
          expiresAt: t.expiresAt,
          active: t.active,
        })),
      }),
    }).catch(() => {});
  }, [tokens]);

  // Persist last 20 chat messages to localStorage across page refreshes
  useEffect(() => {
    const recent = messages.slice(-MAX_SAVED_MESSAGES);
    const lightweight = recent.map((m) => ({
      ...m,
      attachments: m.attachments?.map((att) => ({
        ...att,
        base64Data: '',
        dataUrl: att.dataUrl && att.dataUrl.length <= 180_000 ? att.dataUrl : '',
      })),
    }));
    try {
      window.localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(lightweight));
    } catch {
      // Fallback: strip image dataUrls if localStorage quota is tight
      try {
        const metaOnly = recent.map((m) => ({
          ...m,
          attachments: m.attachments?.map((att) => ({
            ...att,
            base64Data: '',
            dataUrl: '',
          })),
        }));
        window.localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(metaOnly));
      } catch {
        // Storage unavailable or completely full
      }
    }
  }, [messages]);

  // Cloud history restore and secure persistence (local browser copy remains the fallback).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await getAuthToken();
        const response = await fetch('/api/chat/history', { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error(`History load failed (${response.status})`);
        const data = await response.json() as { conversationId?: string | null; messages?: Array<{ role: 'user' | 'assistant'; text: string; timestamp?: string }> };
        if (!active) return;
        if (data.conversationId) {
          setCloudConversationId(data.conversationId);
          window.localStorage.setItem('aether_cloud_conversation_id', data.conversationId);
        }
        if (Array.isArray(data.messages) && data.messages.length > 0) {
          setMessages(data.messages.map((message, index) => ({
            id: `cloud-${index}-${Date.now()}`,
            role: message.role,
            text: message.text,
            timestamp: message.timestamp || nowTime(),
            engine: 'cloud',
          })));
        }
      } catch (error) {
        console.warn('[AETHER] Cloud history unavailable; keeping browser history.', error);
      } finally {
        if (active) setCloudHistoryReady(true);
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!cloudHistoryReady) return;
    const timer = window.setTimeout(async () => {
      try {
        const token = await getAuthToken();
        const recent = messages
          .filter((message) => message.role === 'user' || message.role === 'assistant')
          .slice(-20)
          .map((message) => ({ role: message.role, text: message.text.slice(0, 12_000), timestamp: message.timestamp }));
        const response = await fetch('/api/chat/history', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ conversationId: cloudConversationId, messages: recent }),
        });
        if (!response.ok) throw new Error(`History save failed (${response.status})`);
      } catch (error) {
        console.warn('[AETHER] Cloud history save failed; browser history is retained.', error);
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [messages, cloudConversationId, cloudHistoryReady]);

  // Smooth live biometric & smart-home-coupled environmental telemetry loop
  useEffect(() => {
    const timer = window.setInterval(() => {
      setBiometrics((prev) => {
        const base = SCENARIO_BASELINES[prev.scenario];
        const jitter = (range: number) => Math.round((Math.random() - 0.5) * 2 * range);
        return {
          ...prev,
          heartRate: Math.max(48, Math.min(145, base.heartRate + jitter(3))),
          spo2: Math.max(94, Math.min(100, base.spo2 + (Math.random() > 0.78 ? -1 : 0))),
          focus: Math.max(30, Math.min(100, base.focus + jitter(4))),
          stress: Math.max(5, Math.min(98, base.stress + jitter(4))),
          bodyTemp: Number((base.bodyTemp + (Math.random() - 0.5) * 0.2).toFixed(1)),
          hrv: Math.max(18, Math.min(110, base.hrv + jitter(4))),
        };
      });

      setEnvironment((prev) => {
        const hvac = devices.find((d) => d.id === 'main-hvac');
        const purifier = devices.find((d) => d.id === 'air-purifier');
        const media = devices.find((d) => d.id === 'media-hub');
        const targetTemp = hvac && hvac.isOn && typeof hvac.value === 'number' ? hvac.value : 25.5;
        const nextTemp = prev.roomTemp + (targetTemp - prev.roomTemp) * 0.08 + (Math.random() - 0.5) * 0.08;
        const targetCo2 = purifier && purifier.isOn ? 430 + (100 - (purifier.value ?? 50)) * 2.2 : 890;
        const nextCo2 = Math.round(prev.co2 + (targetCo2 - prev.co2) * 0.1 + (Math.random() - 0.5) * 10);
        const totalWatts = devices.reduce((sum, d) => {
          if (!d.isOn) return sum;
          const factor = d.value !== undefined && d.type !== 'climate' && d.type !== 'power' ? 0.35 + (d.value / 100) * 0.65 : 1;
          return sum + d.powerWatts * factor;
        }, 0);
        const nextNoise = media && media.isOn ? 48 + Math.round(((media.value ?? 40) / 100) * 24) : 31 + Math.round(Math.random() * 5);

        return {
          roomTemp: Number(nextTemp.toFixed(1)),
          humidity: Math.max(30, Math.min(72, prev.humidity + (Math.random() > 0.8 ? (Math.random() > 0.5 ? 1 : -1) : 0))),
          co2: Math.max(390, Math.min(1400, nextCo2)),
          noiseDb: nextNoise,
          pressureHpa: 1013 + (Math.random() > 0.9 ? (Math.random() > 0.5 ? 1 : -1) : 0),
          powerDrawKw: Number((totalWatts / 1000).toFixed(2)),
        };
      });
    }, 1500);

    return () => window.clearInterval(timer);
  }, [devices]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  const addLog = useCallback(
    (source: TransparencyLogEntry['source'], category: TransparencyLogEntry['category'], message: string, detail?: string) => {
      setLogs((prev) => [
        { id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, timestamp: nowTime(), source, category, message, detail },
        ...prev.slice(0, 79),
      ]);
    },
    []
  );

  const speakText = useCallback(
    (text: string) => {
      if (!autoSpeak || !permissions.voiceInterface || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const plain = text
          .replace(/```[\s\S]*?```/g, 'Code block ready on screen.')
          .replace(/[*`#_]/g, '')
          .slice(0, 380);
        const utter = new SpeechSynthesisUtterance(plain);
        utter.rate = 1.04;
        utter.pitch = 0.98;
        const isHindi = /[\u0900-\u097F]/.test(plain);
        utter.lang = isHindi ? 'hi-IN' : 'en-IN';
        const voices = window.speechSynthesis.getVoices();
        const preferred = isHindi
          ? voices.find((v) => /hi-IN/i.test(v.lang)) || voices.find((v) => /en-IN/i.test(v.lang))
          : voices.find((v) => /en-IN/i.test(v.lang)) || voices.find((v) => /en/i.test(v.lang));
        if (preferred) utter.voice = preferred;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [autoSpeak, permissions.voiceInterface]
  );

  const stopSpeaking = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
    setIsSpeaking(false);
  }, []);

  const applyMacro = useCallback(
    (macro: string, source: TransparencyLogEntry['source'] = 'user') => {
      if (!permissions.smartHome || !permissions.autonomousMacros) {
        addLog(source, 'permission', `Blocked macro "${macro}"`, 'Enable Smart Home & Autonomous Macros in System tab.');
        return;
      }
      setDevices((prev) =>
        prev.map((d) => {
          if (macro === 'focus') {
            if (d.id === 'studio-lamp') return { ...d, isOn: true, value: 95, mode: 'daylight' };
            if (d.id === 'living-lights') return { ...d, isOn: true, value: 35, mode: 'cyan' };
            if (d.id === 'main-hvac') return { ...d, isOn: true, value: 21, mode: 'cool' };
            if (d.id === 'air-purifier') return { ...d, isOn: true, value: 80, mode: 'turbo' };
            if (d.id === 'media-hub') return { ...d, isOn: false };
            if (d.id === 'office-blinds') return { ...d, isOn: true, value: 30 };
          } else if (macro === 'night_lock') {
            if (d.type === 'light') return { ...d, isOn: false };
            if (d.id === 'front-lock') return { ...d, isOn: true, locked: true, mode: 'armed' };
            if (d.id === 'sec-array') return { ...d, isOn: true, mode: 'armed' };
            if (d.id === 'office-blinds') return { ...d, isOn: true, value: 0 };
            if (d.id === 'main-hvac') return { ...d, isOn: true, value: 23, mode: 'eco' };
            if (d.id === 'air-purifier') return { ...d, isOn: true, value: 30, mode: 'silent' };
            if (d.id === 'media-hub') return { ...d, isOn: false };
          } else if (macro === 'movie') {
            if (d.id === 'living-lights') return { ...d, isOn: true, value: 18, mode: 'warm' };
            if (d.id === 'studio-lamp') return { ...d, isOn: false };
            if (d.id === 'office-blinds') return { ...d, isOn: true, value: 0 };
            if (d.id === 'media-hub') return { ...d, isOn: true, value: 68, mode: 'cinema' };
          } else if (macro === 'eco_save') {
            if (d.type === 'light') return { ...d, isOn: d.id === 'studio-lamp', value: 40 };
            if (d.id === 'main-hvac') return { ...d, isOn: true, value: 25, mode: 'eco' };
            if (d.id === 'air-purifier') return { ...d, isOn: true, value: 35, mode: 'silent' };
            if (d.id === 'solar-grid') return { ...d, isOn: true, mode: 'island' };
          } else if (macro === 'all_off') {
            if (d.type !== 'lock' && d.type !== 'camera' && d.type !== 'power') {
              return { ...d, isOn: false };
            }
          } else if (macro === 'diagnostics') {
            return d;
          }
          return d;
        })
      );
      if (macro === 'focus') {
        setBiometrics((b) => ({ ...b, scenario: 'focused', ...SCENARIO_BASELINES.focused }));
      }
      addLog(source, 'macro', `Macro executed: ${macro.replace('_', ' ')}`);
    },
    [addLog, permissions.autonomousMacros, permissions.smartHome]
  );

  const applyActionReceipts = useCallback(
    (actions: ActionReceipt[], source: 'cloud' | 'offline') => {
      for (const act of actions) {
        if (!act.allowed) {
          addLog(source, 'permission', act.summary);
          continue;
        }
        const args = act.args || {};
        if (act.tool === 'control_smart_device' && typeof args.deviceId === 'string') {
          setDevices((prev) =>
            prev.map((d) => {
              if (d.id !== args.deviceId) return d;
              return {
                ...d,
                ...(typeof args.isOn === 'boolean' ? { isOn: args.isOn } : {}),
                ...(typeof args.value === 'number'
                  ? { value: Math.max(d.min ?? 0, Math.min(d.max ?? 100, args.value)) }
                  : {}),
                ...(typeof args.mode === 'string' ? { mode: args.mode } : {}),
                ...(typeof args.locked === 'boolean' ? { locked: args.locked } : {}),
              };
            })
          );
          addLog(source, 'device', act.summary);
        } else if (act.tool === 'trigger_scene_macro' && typeof args.macro === 'string') {
          applyMacro(args.macro, source);
        } else if (act.tool === 'record_learned_lesson' && typeof args.rule === 'string') {
          const newLesson: LearnedLesson = {
            id: `lesson-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            category: typeof args.category === 'string' ? args.category : 'Preference',
            rule: args.rule,
            correctionFrom: typeof args.correctionFrom === 'string' ? args.correctionFrom : undefined,
            active: true,
            createdAt: new Date().toISOString(),
          };
          setLessons((prev) => [newLesson, ...prev]);
          addLog(source, 'learning', `Saved rule: ${args.rule}`, newLesson.category);
        } else if (act.tool === 'set_biometric_scenario' && typeof args.scenario === 'string') {
          const sc = args.scenario as BiometricScenario;
          if (sc in SCENARIO_BASELINES) {
            setBiometrics((b) => ({ ...b, scenario: sc, ...SCENARIO_BASELINES[sc] }));
            addLog(source, 'system', `Biometric scenario -> ${sc}`);
          }
        } else if (act.tool === 'update_system_setting' && typeof args.setting === 'string' && typeof args.value === 'string') {
          if (args.setting === 'hardwareProfile') setHardwareProfile(args.value);
          if (args.setting === 'autoSpeak') setAutoSpeak(args.value === 'true');
          if (args.setting === 'hudAccent' && ['cyan', 'emerald', 'amber'].includes(args.value)) {
            setHudAccent(args.value as HudAccent);
          }
          addLog(source, 'system', `Updated ${args.setting} -> ${args.value}`);
        } else if (act.tool === 'create_app_token' && typeof args.generatedToken === 'string') {
          const id = typeof args.tokenId === 'string' ? args.tokenId : `tok-${Date.now()}`;
          const newTok: AppToken = {
            id,
            name: typeof args.name === 'string' ? args.name : 'AETHER Local Token',
            token: args.generatedToken,
            scopes: Array.isArray(args.scopes)
              ? (args.scopes as TokenScope[])
              : ['smart-home:control', 'telemetry:read'],
            createdAt: new Date().toISOString(),
            expiresAt: typeof args.expiresAt === 'string' ? args.expiresAt : null,
            active: true,
            usageCount: 0,
          };
          setTokens((prev) => (prev.some((t) => t.id === id) ? prev : [newTok, ...prev]));
          addLog(source, 'system', act.summary, `Scopes: ${newTok.scopes.join(', ')}`);
        }
      }
    },
    [addLog, applyMacro]
  );

  const handleCreateToken = useCallback(
    (name: string, scopes: TokenScope[], expiryDays: number) => {
      const bytes = new Uint8Array(24);
      window.crypto.getRandomValues(bytes);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const raw = window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const expiresAt = expiryDays > 0 ? new Date(Date.now() + expiryDays * 86_400_000).toISOString() : null;
      const newTok: AppToken = {
        id: `tok-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        token: `aeth_${raw}`,
        scopes,
        createdAt: new Date().toISOString(),
        expiresAt,
        active: true,
        usageCount: 0,
      };
      setTokens((prev) => [newTok, ...prev]);
      addLog('user', 'system', `Generated local token: ${name}`, `Scopes: ${scopes.join(', ')}`);
    },
    [addLog]
  );

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAttachmentError(null);

    const allowed: Record<string, 'image/png' | 'image/jpeg' | 'application/pdf'> = {
      'image/png': 'image/png',
      'image/jpeg': 'image/jpeg',
      'image/jpg': 'image/jpeg',
      'application/pdf': 'application/pdf',
    };
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const resolvedMime =
      allowed[file.type.toLowerCase()] ||
      (ext === 'png'
        ? 'image/png'
        : ext === 'jpg' || ext === 'jpeg'
          ? 'image/jpeg'
          : ext === 'pdf'
            ? 'application/pdf'
            : null);

    if (!resolvedMime) {
      setAttachmentError('Only PNG, JPG, and PDF files are supported.');
      return;
    }

    const MAX_BYTES = 2.5 * 1024 * 1024;
    if (file.size > MAX_BYTES) {
      setAttachmentError('File is too large. Maximum supported size is 2.5 MB on this serverless deployment.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
      if (!base64Data) {
        setAttachmentError('Failed to read file contents.');
        return;
      }
      setPendingAttachment({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        mimeType: resolvedMime,
        kind: resolvedMime === 'application/pdf' ? 'pdf' : 'image',
        sizeBytes: file.size,
        dataUrl,
        base64Data,
      });
      addLog('user', 'command', `Staged file: ${file.name}`, `${resolvedMime} · ${formatFileSize(file.size)}`);
    };
    reader.onerror = () => {
      setAttachmentError('Could not read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const sendCommand = useCallback(
    async (
      rawText: string,
      attachedFile?: ChatAttachment | null,
      options?: { replaceMessageId?: string; skipUserBubble?: boolean; historyMessages?: ChatMessage[] }
    ) => {
      const text = rawText.trim();
      const fileToSend = attachedFile ?? null;
      if ((!text && !fileToSend) || isProcessing) return;

      const displayPrompt = text || `Analyze ${fileToSend?.name || 'this file'}`;
      const replaceId = options?.replaceMessageId;
      const skipUserBubble = Boolean(options?.skipUserBubble);

      if (!skipUserBubble) {
        const userMsg: ChatMessage = {
          id: `u-${Date.now()}`,
          role: 'user',
          text: displayPrompt,
          timestamp: nowTime(),
          engine: offlineMode ? 'offline' : 'cloud',
          attachments: fileToSend ? [fileToSend] : undefined,
        };
        setMessages((prev) => [...prev, userMsg]);
        setInput('');
        setPendingAttachment(null);
        setAttachmentError(null);
        setInterimText('');
      }

      addLog(
        'user',
        'command',
        skipUserBubble ? `Regenerated: ${displayPrompt}` : displayPrompt,
        fileToSend ? `Attached ${fileToSend.name} (${formatFileSize(fileToSend.sizeBytes)})` : undefined
      );

      const upsertReply = (nextMsg: ChatMessage) => {
        if (replaceId) {
          setMessages((prev) =>
            prev.some((m) => m.id === replaceId)
              ? prev.map((m) => (m.id === replaceId ? nextMsg : m))
              : [...prev, nextMsg]
          );
        } else {
          setMessages((prev) => [...prev, nextMsg]);
        }
      };

      if (offlineMode) {
        if (fileToSend) {
          upsertReply({
            id: replaceId || `e-${Date.now()}`,
            role: 'error',
            text: 'Image and PDF analysis requires Cloud AGI mode (Gemini Helium). Switch back to Cloud AGI to analyze your uploaded file.',
            timestamp: nowTime(),
            engine: 'offline',
          });
          addLog('offline', 'permission', 'Blocked file analysis in Offline Edge Mode', fileToSend.name);
          return;
        }
        const result = runOfflineCommand(displayPrompt, devices, biometrics, environment, permissions, lessons);
        applyActionReceipts(result.actions, 'offline');
        const replyMsg: ChatMessage = {
          id: replaceId || `a-${Date.now()}`,
          role: 'assistant',
          text: result.reply,
          timestamp: nowTime(),
          engine: 'offline',
          actions: result.actions,
          trace: result.trace,
          latencyMs: 8,
        };
        upsertReply(replyMsg);
        speakText(result.reply);
        return;
      }

      setIsProcessing(true);
      try {
        const sourceHistory = options?.historyMessages ?? messages;
        const history = sourceHistory
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .slice(-8)
          .map((m) => ({ role: m.role as 'user' | 'assistant', text: m.text }));

        const resp = await fetch('/api/jarvis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getAuthToken()}` },
          body: JSON.stringify({
            prompt: displayPrompt,
            history,
            attachments:
              fileToSend && fileToSend.base64Data
                ? [
                    {
                      name: fileToSend.name,
                      mimeType: fileToSend.mimeType,
                      data: fileToSend.base64Data,
                    },
                  ]
                : [],
            devices,
            biometrics,
            environment,
            learnedLessons: lessons,
            permissions,
            activeModules: modules.filter((m) => m.enabled).map((m) => `${m.name} v${m.version}`),
            hardwareProfile,
            enableSearch,
            mode: 'chat',
          }),
        });

        let data: Record<string, unknown> = {};
        try {
          data = (await resp.json()) as Record<string, unknown>;
        } catch {
          throw new Error('Server se invalid response mila.');
        }

        if (!resp.ok) {
          throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${resp.status})`);
        }

        const actions = (Array.isArray(data.actions) ? data.actions : []) as ActionReceipt[];
        applyActionReceipts(actions, 'cloud');

        const replyMsg: ChatMessage = {
          id: replaceId || `a-${Date.now()}`,
          role: 'assistant',
          text: String(data.reply || 'Done.'),
          timestamp: nowTime(),
          engine: 'cloud',
          actions,
          sources: Array.isArray(data.sources) ? (data.sources as ChatMessage['sources']) : [],
          trace: Array.isArray(data.trace) ? (data.trace as string[]) : [],
          latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
        };
        upsertReply(replyMsg);
        speakText(replyMsg.text);
      } catch (err: unknown) {
        const detail = err instanceof Error ? err.message : 'Unable to reach AETHER Cloud API.';
        addLog('cloud', 'error', 'API request failed', detail);
        upsertReply({
          id: replaceId || `e-${Date.now()}`,
          role: 'error',
          text: `Kuch galat ho gaya, dobara try karein.\n\n(${detail})`,
          timestamp: nowTime(),
          engine: 'cloud',
        });
      } finally {
        setIsProcessing(false);
      }
    },
    [
      addLog,
      applyActionReceipts,
      biometrics,
      devices,
      enableSearch,
      environment,
      hardwareProfile,
      isProcessing,
      lessons,
      messages,
      modules,
      offlineMode,
      permissions,
      speakText,
    ]
  );

  const handleRegenerate = useCallback(
    (targetMsgId?: string) => {
      if (isProcessing) return;
      const targetIdx = targetMsgId ? messages.findIndex((m) => m.id === targetMsgId) : messages.length - 1;
      const searchEnd = targetIdx >= 0 ? targetIdx : messages.length;
      let lastUserIdx = -1;
      for (let i = searchEnd - 1; i >= 0; i--) {
        if (messages[i].role === 'user') {
          lastUserIdx = i;
          break;
        }
      }
      if (lastUserIdx === -1) return;
      const lastUserMsg = messages[lastUserIdx];
      const historyBefore = messages.slice(0, lastUserIdx);
      const attachment = lastUserMsg.attachments?.[0]?.base64Data ? lastUserMsg.attachments[0] : null;
      void sendCommand(lastUserMsg.text, attachment, {
        replaceMessageId: targetMsgId,
        skipUserBubble: true,
        historyMessages: historyBefore,
      });
    },
    [isProcessing, messages, sendCommand]
  );

  // Stop voice capture cleanly
  const stopVoice = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    if (levelRafRef.current) window.cancelAnimationFrame(levelRafRef.current);
    audioStreamRef.current?.getTracks().forEach((t) => t.stop());
    audioStreamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setIsListening(false);
    setAudioLevel(0);
    setInterimText('');
  }, []);

  const toggleVoice = useCallback(async () => {
    if (isListening) {
      stopVoice();
      return;
    }
    if (!permissions.voiceInterface) {
      addLog('system', 'permission', 'Voice Interface is locked in System tab.');
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    stopSpeaking();
    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = 'en-IN';
    recognitionRef.current = rec;

    rec.onresult = (event) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      setInterimText(interim);
      if (finalText.trim()) {
        stopVoice();
        setView('hud');
        void sendCommand(finalText.trim());
      }
    };
    rec.onerror = (ev) => {
      addLog('system', 'error', `Voice input error: ${ev.error}`);
      stopVoice();
    };
    rec.onend = () => {
      stopVoice();
    };

    try {
      rec.start();
      setIsListening(true);
      // Optional microphone audio meter for the VoiceCore visualizer
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioStreamRef.current = stream;
        const ctx = new AudioContext();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          setAudioLevel(Math.min(1, sum / (data.length * 140)));
          levelRafRef.current = window.requestAnimationFrame(tick);
        };
        levelRafRef.current = window.requestAnimationFrame(tick);
      }
    } catch {
      // Recognition may still work even without getUserMedia analyser
      addLog('system', 'error', 'Microphone stream denied or unavailable.');
    }
  }, [addLog, isListening, permissions.voiceInterface, sendCommand, stopSpeaking, stopVoice]);

  useEffect(() => {
    return () => {
      stopVoice();
      stopSpeaking();
    };
  }, [stopSpeaking, stopVoice]);

  // Code Lab generation
  const handleGenerateCode = async (prompt: string, language: string) => {
    setIsGeneratingCode(true);
    try {
      if (offlineMode) {
        const template = `// Offline template for ${language}\n// Request: ${prompt}\n// Switch to Cloud AGI mode for full custom code synthesis.\n\nconsole.log("AETHER edge node ready");`;
        setActiveCode(template);
        setActiveTitle(prompt.slice(0, 32));
        addLog('offline', 'command', `Generated offline ${language} stub`, prompt);
        return;
      }

      const resp = await fetch('/api/jarvis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getAuthToken()}` },
        body: JSON.stringify({
          prompt: `Write clean, complete, production-ready ${language} code for: ${prompt}. Return the full code inside a single fenced \`\`\`${language} code block.`,
          devices,
          biometrics,
          environment,
          learnedLessons: lessons,
          permissions,
          hardwareProfile,
          mode: 'code',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Code generation failed.');
      const raw = String(data.reply || '');
      const match = raw.match(/```(?:\w+)?\n([\s\S]*?)```/);
      setActiveCode(match ? match[1].trim() : raw);
      setActiveTitle(prompt.slice(0, 36));
      addLog('cloud', 'command', `Code Lab generated ${language}`, prompt);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Code generation error.';
      addLog('cloud', 'error', msg);
      setActiveCode(`// Error: ${msg}\n// Check API configuration or switch to Offline Edge Mode.`);
    } finally {
      setIsGeneratingCode(false);
    }
  };

  const handleToggleDevice = (id: string) => {
    setDevices((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        if (d.type === 'lock') {
          const nextLocked = !d.locked;
          addLog('user', 'device', `${d.name} -> ${nextLocked ? 'LOCKED' : 'UNLOCKED'}`);
          return { ...d, locked: nextLocked };
        }
        const nextOn = !d.isOn;
        addLog('user', 'device', `${d.name} -> ${nextOn ? 'ON' : 'OFF'}`);
        return { ...d, isOn: nextOn };
      })
    );
  };

  const handleUpdateDevice = (id: string, patch: Partial<SmartDevice>) => {
    setDevices((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const handleAddDevice = (device: Omit<SmartDevice, 'id'>) => {
    const newDev: SmartDevice = { ...device, id: `custom-${Date.now()}` };
    setDevices((prev) => [...prev, newDev]);
    addLog('user', 'device', `Registered new hardware node: ${newDev.name}`, newDev.mqttTopic);
  };

  const handleRemoveDevice = (id: string) => {
    setDevices((prev) => prev.filter((d) => d.id !== id));
    addLog('user', 'device', `Removed custom device node ${id}`);
  };

  const handleAddLesson = (category: string, rule: string, correctionFrom?: string) => {
    const newLesson: LearnedLesson = {
      id: `lesson-${Date.now()}`,
      category,
      rule,
      correctionFrom,
      active: true,
      createdAt: new Date().toISOString(),
    };
    setLessons((prev) => [newLesson, ...prev]);
    addLog('user', 'learning', `Saved learned rule [${category}]`, rule);
  };

  const handleSaveCorrection = (msg: ChatMessage) => {
    if (!correctionText.trim()) return;
    handleAddLesson('Correction', correctionText.trim(), msg.text.slice(0, 80));
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, flagged: true } : m)));
    setCorrectingMsgId(null);
    setCorrectionText('');
  };

  const handleRememberMessage = (msg: ChatMessage) => {
    if (msg.remembered) return;
    const summary = msg.text.replace(/\s+/g, ' ').trim();
    if (!summary) return;
    handleAddLesson('Saved Memory', summary);
    setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, remembered: true } : m)));
  };

  const handleClearChat = () => {
    stopSpeaking();
    setMessages([]);
    try {
      window.localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify([]));
    } catch {
      // ignore storage errors
    }
    setExpandedTraceId(null);
    setCorrectingMsgId(null);
    setCorrectionText('');
    setPendingAttachment(null);
    setAttachmentError(null);
    setInterimText('');
    addLog('user', 'system', 'Chat history cleared.');
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleExportBrain = () => {
    const snapshot: AetherExportSnapshot = {
      schema: 'aether-open-brain-v1',
      exportedAt: new Date().toISOString(),
      hardwareProfile,
      hudAccent,
      autoSpeak,
      permissions,
      devices,
      learnedLessons: lessons,
      modules,
      snippets,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aether-open-brain-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addLog('user', 'update', 'Exported portable JSON brain snapshot.');
  };

  const handleImportBrain = (snapshot: AetherExportSnapshot) => {
    setDevices(snapshot.devices);
    if (Array.isArray(snapshot.learnedLessons)) setLessons(snapshot.learnedLessons);
    if (snapshot.permissions) setPermissions({ ...INITIAL_PERMISSIONS, ...snapshot.permissions });
    if (Array.isArray(snapshot.modules)) setModules(snapshot.modules);
    if (Array.isArray(snapshot.snippets)) setSnippets(snapshot.snippets);
    if (snapshot.hardwareProfile) setHardwareProfile(snapshot.hardwareProfile);
    if (['cyan', 'emerald', 'amber'].includes(snapshot.hudAccent)) setHudAccent(snapshot.hudAccent);
    addLog('user', 'update', 'Imported open-brain JSON snapshot.', snapshot.exportedAt);
  };

  const coreState: CoreState = isListening
    ? 'listening'
    : isProcessing
      ? 'processing'
      : isSpeaking
        ? 'speaking'
        : offlineMode
          ? 'offline'
          : 'idle';

  const navItems: Array<{ id: NavView; label: string }> = [
    { id: 'hud', label: 'HUD' },
    { id: 'home', label: 'Smart Home' },
    { id: 'code', label: 'Code Lab' },
    { id: 'memory', label: 'Memory' },
    { id: 'system', label: 'System' },
  ];

  return (
    <div
      className={`min-h-screen hud-canvas text-slate-100 flex flex-col hud-accent-${hudAccent}`}
      data-accent={hudAccent}
    >
      {/* Top Bar Contract: 3 clean single-row zones */}
      <header className="sticky top-0 z-30 border-b border-cyan-500/20 bg-[#04070d]/92 backdrop-blur-sm">
        <div className="max-w-[1600px] mx-auto px-4 lg:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand wordmark */}
          <button
            type="button"
            onClick={() => setView('hud')}
            className="font-display text-lg font-bold tracking-[0.16em] text-cyan-200 hover:text-cyan-100 transition-colors whitespace-nowrap shrink-0"
          >
            AETHER
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="flex items-center gap-4 md:gap-6 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`py-1 text-xs md:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-cyan-400 text-cyan-200'
                      : 'border-transparent text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={toggleVoice}
              disabled={!voiceSupported}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                isListening
                  ? 'bg-rose-500/20 border-rose-400/70 text-rose-200'
                  : 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200 hover:bg-cyan-500/25'
              }`}
            >
              {isListening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              {isListening ? 'Stop Voice' : 'Voice Live'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 lg:px-6 py-4">
        {view === 'hud' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[calc(100vh-5.75rem)]">
            {/* Left Column: Biometric & Environmental Monitoring */}
            <aside className="lg:col-span-3 order-2 lg:order-1">
              <TelemetryPanel
                biometrics={biometrics}
                environment={environment}
                accent={hudAccent}
                onScenarioChange={(scenario) => {
                  setBiometrics({ scenario, ...SCENARIO_BASELINES[scenario] });
                  addLog('user', 'system', `Biometric scenario -> ${scenario}`);
                }}
              />
            </aside>

            {/* Center Stage: Voice Core + AGI Command Stream */}
            <section className="lg:col-span-6 order-1 lg:order-2 flex flex-col gap-3 min-h-[620px]">
              <VoiceCore
                state={coreState}
                audioLevel={audioLevel}
                accent={hudAccent}
                offlineMode={offlineMode}
                onToggleListen={toggleVoice}
                voiceSupported={voiceSupported}
                autoSpeak={autoSpeak}
                onToggleAutoSpeak={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak((v) => !v);
                }}
              />

              {/* Conversation Stream */}
              <div className="hud-panel flex-1 flex flex-col min-h-[360px] max-h-[520px] overflow-hidden">
                <div className="px-4 py-2 border-b border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                  <span className="font-display font-semibold text-slate-200">Autonomous Command Stream</span>
                  <div className="flex items-center gap-3 font-mono text-[11px] text-slate-400">
                    {isSpeaking && (
                      <button
                        type="button"
                        onClick={stopSpeaking}
                        className="flex items-center gap-1 text-amber-300 hover:text-amber-200"
                      >
                        <VolumeX className="w-3 h-3" />
                        Mute
                      </button>
                    )}
                    <span className="hidden sm:inline">{lessons.filter((l) => l.active).length} active rules</span>
                    <button
                      type="button"
                      onClick={handleClearChat}
                      disabled={messages.length === 0}
                      className="flex items-center gap-1 px-2 py-0.5 border border-slate-700/90 text-slate-300 hover:border-rose-500/50 hover:text-rose-200 disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                      title="Clear chat history"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear chat
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto hud-scroll px-4 py-3 space-y-4">
                  {messages.length === 0 && !isProcessing && !interimText && (
                    <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center px-4">
                      <p className="font-display text-sm text-slate-300">Chat cleared</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Type a message in Hindi, Hinglish, or English below to start a new conversation.
                      </p>
                    </div>
                  )}
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div className="font-mono text-[10px] text-slate-500 mb-1 flex items-center gap-2">
                        <span>{msg.role === 'user' ? 'You' : msg.role === 'error' ? 'System Error' : 'AETHER'}</span>
                        <span>·</span>
                        <span>{msg.engine === 'offline' ? 'Offline' : 'Cloud'}</span>
                        <span>·</span>
                        <span className="tabular-nums">{msg.timestamp}</span>
                        {msg.latencyMs !== undefined && (
                          <>
                            <span>·</span>
                            <span className="tabular-nums">{msg.latencyMs}ms</span>
                          </>
                        )}
                      </div>

                      <div
                        className={`max-w-[92%] px-3.5 py-2.5 border ${
                          msg.role === 'user'
                            ? 'border-cyan-500/35 bg-cyan-500/10 text-slate-100'
                            : msg.role === 'error'
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-100'
                              : 'border-slate-800/90 bg-slate-950/75 text-slate-200'
                        }`}
                      >
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mb-2 space-y-1.5">
                            {msg.attachments.map((att) =>
                              att.kind === 'image' && att.dataUrl ? (
                                <div key={att.id} className="overflow-hidden border border-cyan-500/30 bg-slate-950/70">
                                  <img
                                    src={att.dataUrl}
                                    alt={att.name}
                                    className="max-h-44 max-w-full object-contain block"
                                  />
                                  <div className="px-2 py-1 text-[10px] font-mono text-slate-400 truncate border-t border-slate-800/80">
                                    {att.name} · {formatFileSize(att.sizeBytes)}
                                  </div>
                                </div>
                              ) : (
                                <div
                                  key={att.id}
                                  className="flex items-center gap-2 px-2.5 py-2 border border-cyan-500/30 bg-slate-950/70"
                                >
                                  <FileText className="w-4 h-4 text-cyan-300 shrink-0" />
                                  <div className="min-w-0">
                                    <div className="text-xs font-medium text-slate-100 truncate">{att.name}</div>
                                    <div className="font-mono text-[10px] text-slate-400">
                                      {att.kind === 'pdf' ? 'PDF' : att.mimeType.replace('image/', '').toUpperCase()} · {formatFileSize(att.sizeBytes)}
                                    </div>
                                  </div>
                                </div>
                              )
                            )}
                          </div>
                        )}
                        <MarkdownMessage
                          text={msg.text}
                          onOpenInCodeLab={(code, language) => {
                            setActiveCode(code);
                            setActiveLanguage(language);
                            setActiveTitle(`AETHER ${language} snippet`);
                            setView('code');
                          }}
                        />

                        {msg.actions && msg.actions.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-800/80 space-y-1">
                            {msg.actions.map((act, idx) => (
                              <div key={idx} className="font-mono text-[11px] flex items-center gap-1.5">
                                <span className={act.allowed ? 'text-emerald-400' : 'text-rose-400'}>
                                  {act.allowed ? '✓' : '✕'}
                                </span>
                                <span className="text-slate-300">{act.summary}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {msg.sources && msg.sources.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap gap-x-3 gap-y-1">
                            {msg.sources.map((src, i) => (
                              <a
                                key={i}
                                href={src.url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-mono text-[10px] text-cyan-300 hover:underline truncate max-w-[220px]"
                              >
                                {src.title || src.url}
                              </a>
                            ))}
                          </div>
                        )}

                        {msg.role === 'error' && (
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {messages.some((m) => m.role === 'user') && (
                              <button
                                type="button"
                                onClick={() => handleRegenerate(msg.id)}
                                disabled={isProcessing}
                                className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border border-cyan-400/50 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-45"
                              >
                                <RefreshCw className="w-3 h-3" />
                                Dobara try karein
                              </button>
                            )}
                            {!offlineMode && (
                              <button
                                type="button"
                                onClick={() => setOfflineMode(true)}
                                className="px-2.5 py-1 text-[11px] font-mono border border-amber-400/50 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                              >
                                Switch to Offline Edge Mode
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {msg.role === 'assistant' && (
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                          <button
                            type="button"
                            onClick={() => handleRegenerate(msg.id)}
                            disabled={isProcessing || !messages.some((m) => m.role === 'user')}
                            className="flex items-center gap-1 hover:text-cyan-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                            title="Re-send the previous user message and generate a fresh reply"
                          >
                            <RefreshCw className={`w-3 h-3 ${isProcessing ? 'animate-spin' : ''}`} />
                            Regenerate
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRememberMessage(msg)}
                            disabled={Boolean(msg.remembered)}
                            className={`flex items-center gap-1 transition-colors whitespace-nowrap ${
                              msg.remembered
                                ? 'text-emerald-400 cursor-default'
                                : 'hover:text-cyan-200'
                            }`}
                            title={msg.remembered ? 'Saved to persistent memory' : 'Save this reply to persistent memory'}
                          >
                            {msg.remembered ? (
                              <BookmarkCheck className="w-3 h-3" />
                            ) : (
                              <BookmarkPlus className="w-3 h-3" />
                            )}
                            {msg.remembered ? 'Remembered' : 'Remember this'}
                          </button>
                          {msg.id !== 'welcome-1' && msg.trace && msg.trace.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedTraceId(expandedTraceId === msg.id ? null : msg.id)}
                              className="flex items-center gap-1 hover:text-cyan-200 transition-colors"
                            >
                              {expandedTraceId === msg.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              Trace ({msg.trace.length})
                            </button>
                          )}
                          {msg.id !== 'welcome-1' && (
                            <button
                              type="button"
                              onClick={() => {
                                setCorrectingMsgId(correctingMsgId === msg.id ? null : msg.id);
                                setCorrectionText('');
                              }}
                              className={`flex items-center gap-1 transition-colors ${
                                msg.flagged ? 'text-emerald-400' : 'hover:text-amber-300'
                              }`}
                            >
                              <Flag className="w-3 h-3" />
                              {msg.flagged ? 'Learned' : 'Correct'}
                            </button>
                          )}
                        </div>
                      )}

                      {expandedTraceId === msg.id && msg.trace && (
                        <div className="mt-1.5 max-w-[92%] w-full border border-slate-800 bg-[#03060c] p-2.5 font-mono text-[10.5px] text-slate-400 space-y-1">
                          {msg.trace.map((line, i) => (
                            <div key={i}>
                              <span className="text-cyan-500 mr-1.5">{i + 1}.</span>
                              {line}
                            </div>
                          ))}
                        </div>
                      )}

                      {correctingMsgId === msg.id && (
                        <div className="mt-1.5 max-w-[92%] w-full flex gap-2">
                          <input
                            type="text"
                            value={correctionText}
                            onChange={(e) => setCorrectionText(e.target.value)}
                            placeholder="Teach the correct rule so AETHER never repeats this mistake..."
                            className="flex-1 px-2.5 py-1.5 text-xs bg-slate-950 border border-amber-500/50 text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveCorrection(msg)}
                            className="px-3 py-1.5 text-xs font-medium bg-amber-500 text-slate-950 hover:bg-amber-400"
                          >
                            Save
                          </button>
                        </div>
                      )}
                    </div>
                  ))}

                  {interimText && (
                    <div className="flex justify-end">
                      <div className="px-3 py-2 border border-dashed border-cyan-500/40 text-xs font-mono text-cyan-200/80">
                        {interimText}
                      </div>
                    </div>
                  )}

                  {isProcessing && (
                    <div className="font-mono text-xs text-amber-300">
                      Reasoning & executing autonomous tools...
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Command Composer */}
                <div className="border-t border-slate-800/90 p-3 space-y-2 bg-[#060b14]">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void sendCommand(q)}
                        className="px-2.5 py-1 text-[11px] border border-slate-800 bg-slate-950/70 text-slate-400 hover:text-cyan-200 hover:border-cyan-500/40 transition-colors whitespace-nowrap shrink-0"
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  {attachmentError && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border border-rose-500/40 bg-rose-500/10 text-xs text-rose-200">
                      <span>{attachmentError}</span>
                      <button
                        type="button"
                        onClick={() => setAttachmentError(null)}
                        className="text-rose-300 hover:text-rose-100"
                        aria-label="Dismiss file error"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {pendingAttachment && (
                    <div className="flex items-center gap-2.5 px-2.5 py-2 border border-cyan-500/35 bg-slate-950/90 max-w-full">
                      {pendingAttachment.kind === 'image' ? (
                        <img
                          src={pendingAttachment.dataUrl}
                          alt={pendingAttachment.name}
                          className="w-10 h-10 object-cover border border-slate-700 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 border border-cyan-500/40 bg-cyan-500/10 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-cyan-300" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-slate-100 truncate">{pendingAttachment.name}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {pendingAttachment.kind === 'pdf' ? 'PDF document' : pendingAttachment.mimeType.replace('image/', '').toUpperCase()} · {formatFileSize(pendingAttachment.sizeBytes)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPendingAttachment(null)}
                        className="p-1 text-slate-400 hover:text-rose-300 transition-colors shrink-0"
                        aria-label="Remove attached file"
                        title="Remove file"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendCommand(input, pendingAttachment);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                      onChange={handleFileSelected}
                      className="hidden"
                      aria-label="Upload PNG, JPG, or PDF file"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isProcessing}
                      className="w-10 h-[42px] border border-cyan-500/40 bg-slate-950 text-cyan-300 hover:bg-cyan-500/15 hover:border-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center justify-center shrink-0"
                      aria-label="Attach image or PDF"
                      title="Attach PNG, JPG, or PDF"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder={
                        pendingAttachment
                          ? 'Ask a question about the attached file...'
                          : 'Type in Hindi or English... / हिंदी या इंग्लिश में लिखें...'
                      }
                      aria-label="Message input"
                      className="flex-1 px-3.5 py-2.5 text-sm bg-slate-950 border border-cyan-500/35 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
                    />
                    <button
                      type="submit"
                      disabled={(!input.trim() && !pendingAttachment) || isProcessing}
                      className="px-4 py-2.5 bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 text-xs font-semibold shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </form>

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setOfflineMode((v) => !v)}
                        className={`flex items-center gap-1 px-2 py-0.5 border font-mono transition-colors ${
                          offlineMode
                            ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                            : 'border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <WifiOff className="w-3 h-3" />
                        {offlineMode ? 'Offline Edge' : 'Cloud AGI'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEnableSearch((v) => !v)}
                        disabled={offlineMode || !permissions.webSearch}
                        className={`flex items-center gap-1 px-2 py-0.5 border font-mono transition-colors disabled:opacity-40 ${
                          enableSearch && !offlineMode
                            ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                            : 'border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Globe className="w-3 h-3" />
                        Link Research
                      </button>
                    </div>
                    <span className="font-mono text-slate-500 hidden sm:inline">
                      {offlineMode ? 'Local parser · Zero network' : 'Gemini Helium · Tool calling'}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Right Column: Smart Home Quick Controls & Transparency Log */}
            <aside className="lg:col-span-3 order-3">
              <RightControlRail
                devices={devices}
                logs={logs}
                onToggleDevice={handleToggleDevice}
                onUpdateValue={(id, value) => handleUpdateDevice(id, { value, isOn: value > 0 })}
                onTriggerMacro={(m) => applyMacro(m, 'user')}
                onClearLogs={() => setLogs([])}
              />
            </aside>
          </div>
        )}

        {view === 'home' && (
          <SmartHomeView
            devices={devices}
            onToggleDevice={handleToggleDevice}
            onUpdateDevice={handleUpdateDevice}
            onAddDevice={handleAddDevice}
            onRemoveDevice={handleRemoveDevice}
            onTriggerMacro={(m) => applyMacro(m, 'user')}
          />
        )}

        {view === 'code' && (
          <CodeLabView
            snippets={snippets}
            activeCode={activeCode}
            activeLanguage={activeLanguage}
            activeTitle={activeTitle}
            isGenerating={isGeneratingCode}
            codeEngineEnabled={permissions.codeEngine}
            offlineMode={offlineMode}
            onChangeCode={setActiveCode}
            onChangeLanguage={setActiveLanguage}
            onChangeTitle={setActiveTitle}
            onGenerateCode={handleGenerateCode}
            onSaveSnippet={() => {
              const newSnip: CodeSnippet = {
                id: `snip-${Date.now()}`,
                title: activeTitle.trim() || `Snippet ${snippets.length + 1}`,
                language: activeLanguage,
                code: activeCode,
                createdAt: new Date().toISOString(),
              };
              setSnippets((prev) => [newSnip, ...prev]);
              addLog('user', 'command', `Saved code snippet: ${newSnip.title}`);
            }}
            onLoadSnippet={(sn) => {
              setActiveTitle(sn.title);
              setActiveLanguage(sn.language);
              setActiveCode(sn.code);
            }}
            onDeleteSnippet={(id) => setSnippets((prev) => prev.filter((s) => s.id !== id))}
          />
        )}

        {view === 'memory' && (
          <MemoryView
            lessons={lessons}
            permissions={permissions}
            hardwareProfile={hardwareProfile}
            onAddLesson={handleAddLesson}
            onToggleLesson={(id) =>
              setLessons((prev) => prev.map((l) => (l.id === id ? { ...l, active: !l.active } : l)))
            }
            onDeleteLesson={(id) => setLessons((prev) => prev.filter((l) => l.id !== id))}
            onExportBrain={handleExportBrain}
            onImportBrain={handleImportBrain}
          />
        )}

        {view === 'system' && (
          <SystemView
            permissions={permissions}
            onTogglePermission={(key) => {
              setPermissions((prev) => {
                const next = { ...prev, [key]: !prev[key] };
                addLog('user', 'permission', `Permission "${key}" -> ${next[key] ? 'Allowed' : 'Locked'}`);
                return next;
              });
            }}
            offlineMode={offlineMode}
            onToggleOfflineMode={() => {
              setOfflineMode((prev) => {
                addLog('user', 'system', `Switched engine -> ${!prev ? 'Offline Edge' : 'Cloud AGI'}`);
                return !prev;
              });
            }}
            hudAccent={hudAccent}
            onChangeAccent={setHudAccent}
            hardwareProfile={hardwareProfile}
            onSelectHardware={(id) => {
              setHardwareProfile(id);
              addLog('user', 'system', `Hardware profile -> ${id}`);
            }}
            modules={modules}
            onToggleModule={(id) =>
              setModules((prev) => prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)))
            }
            onApplyUpdates={() => {
              setModules((prev) => prev.map((m) => ({ ...m, version: m.latestVersion })));
              addLog('system', 'update', 'Applied staged module updates locally.');
            }}
            onAddModule={(name, category, description) => {
              setModules((prev) => [
                ...prev,
                {
                  id: `mod-${Date.now()}`,
                  name,
                  category,
                  version: '1.0.0',
                  latestVersion: '1.0.0',
                  enabled: true,
                  description,
                  localCapable: true,
                },
              ]);
              addLog('user', 'update', `Registered custom module: ${name}`);
            }}
            onExportBrain={handleExportBrain}
            apiConfigured={apiConfigured}
            tokens={tokens}
            onCreateToken={handleCreateToken}
            onToggleToken={(id) =>
              setTokens((prev) =>
                prev.map((t) => {
                  if (t.id !== id) return t;
                  const nextActive = !t.active;
                  addLog('user', 'system', `Token "${t.name}" -> ${nextActive ? 'Active' : 'Revoked'}`);
                  return { ...t, active: nextActive };
                })
              )
            }
            onDeleteToken={(id) =>
              setTokens((prev) => {
                const target = prev.find((t) => t.id === id);
                if (target) addLog('user', 'system', `Deleted local token: ${target.name}`);
                return prev.filter((t) => t.id !== id);
              })
            }
            onRecordTokenUsage={(id) =>
              setTokens((prev) =>
                prev.map((t) =>
                  t.id === id ? { ...t, usageCount: t.usageCount + 1, lastUsedAt: new Date().toISOString() } : t
                )
              )
            }
            onOpenArtifactInCodeLab={(artifact: AgentArtifact) => {
              setActiveTitle(artifact.title);
              setActiveLanguage(artifact.language);
              setActiveCode(artifact.content);
              setView('code');
              addLog('user', 'command', `Opened artifact in Code Lab: ${artifact.title}`);
            }}
            onLogAgentRun={(goal, ok, detail) =>
              addLog('cloud', ok ? 'command' : 'error', `Task Runner: ${goal}`, detail)
            }
          />
        )}
      </main>
    </div>
  );
}
