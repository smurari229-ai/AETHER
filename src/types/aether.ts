export type NavView = 'hud' | 'home' | 'code' | 'memory' | 'system';

export type HudAccent = 'cyan' | 'emerald' | 'amber';

export type BiometricScenario = 'resting' | 'focused' | 'active' | 'stress';

export type DeviceType =
  | 'light'
  | 'climate'
  | 'lock'
  | 'purifier'
  | 'camera'
  | 'blinds'
  | 'media'
  | 'power';

export interface SmartDevice {
  id: string;
  name: string;
  room: string;
  type: DeviceType;
  isOn: boolean;
  value?: number;
  min?: number;
  max?: number;
  unit?: string;
  mode?: string;
  modes?: string[];
  locked?: boolean;
  powerWatts: number;
  mqttTopic: string;
}

export interface BiometricState {
  scenario: BiometricScenario;
  heartRate: number; // bpm
  spo2: number; // %
  focus: number; // %
  stress: number; // 0-100
  bodyTemp: number; // °C
  hrv: number; // ms
}

export interface EnvironmentState {
  roomTemp: number; // °C
  humidity: number; // %
  co2: number; // ppm
  noiseDb: number; // dB
  pressureHpa: number; // hPa
  powerDrawKw: number; // kW
}

export interface LearnedLesson {
  id: string;
  category: string;
  rule: string;
  correctionFrom?: string;
  active: boolean;
  createdAt: string;
}

export interface PermissionMatrix {
  smartHome: boolean;
  voiceInterface: boolean;
  webSearch: boolean;
  codeEngine: boolean;
  selfLearning: boolean;
  biometrics: boolean;
  autonomousMacros: boolean;
  systemAutonomy: boolean;
}

export interface SystemModule {
  id: string;
  name: string;
  category: string;
  version: string;
  latestVersion: string;
  enabled: boolean;
  description: string;
  localCapable: boolean;
}

export interface HardwareProfile {
  id: string;
  name: string;
  cpu: string;
  memory: string;
  accelerator: string;
  powerBudget: string;
  offlineModel: string;
  deployCommand: string;
  notes: string;
}

export interface ActionReceipt {
  tool: string;
  args: Record<string, unknown>;
  summary: string;
  allowed: boolean;
}

export interface GroundingSource {
  url: string;
  title?: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: 'image/png' | 'image/jpeg' | 'application/pdf';
  kind: 'image' | 'pdf';
  sizeBytes: number;
  dataUrl: string;
  base64Data: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  timestamp: string;
  engine: 'cloud' | 'offline';
  attachments?: ChatAttachment[];
  actions?: ActionReceipt[];
  sources?: GroundingSource[];
  trace?: string[];
  latencyMs?: number;
  flagged?: boolean;
  remembered?: boolean;
}

export interface TransparencyLogEntry {
  id: string;
  timestamp: string;
  source: 'cloud' | 'offline' | 'user' | 'system';
  category: 'command' | 'device' | 'learning' | 'permission' | 'update' | 'macro' | 'system' | 'error';
  message: string;
  detail?: string;
}

export interface CodeSnippet {
  id: string;
  title: string;
  language: string;
  code: string;
  prompt?: string;
  createdAt: string;
}

export interface AetherExportSnapshot {
  schema: 'aether-open-brain-v1';
  exportedAt: string;
  hardwareProfile: string;
  hudAccent: HudAccent;
  autoSpeak: boolean;
  permissions: PermissionMatrix;
  devices: SmartDevice[];
  learnedLessons: LearnedLesson[];
  modules: SystemModule[];
  snippets: CodeSnippet[];
}

export type TokenScope =
  | 'smart-home:control'
  | 'telemetry:read'
  | 'chat:send'
  | 'webhooks:trigger'
  | 'memory:read'
  | 'code:lab';

export interface AppToken {
  id: string;
  name: string;
  token: string;
  scopes: TokenScope[];
  expiresAt: string | null;
  createdAt: string;
  active: boolean;
  usageCount: number;
  lastUsedAt?: string;
}

export interface AgentStep {
  label: string;
  status: 'done' | 'note';
  detail: string;
}

export interface AgentArtifact {
  title: string;
  language: string;
  content: string;
}

export interface AgentRunResult {
  goal: string;
  summary: string;
  steps: AgentStep[];
  artifacts: AgentArtifact[];
  sources: GroundingSource[];
  latencyMs: number;
  createdAt: string;
}
