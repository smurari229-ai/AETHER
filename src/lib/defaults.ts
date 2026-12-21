import type {
  BiometricState,
  CodeSnippet,
  HardwareProfile,
  LearnedLesson,
  PermissionMatrix,
  SmartDevice,
  SystemModule,
} from '../types/aether';

export const INITIAL_DEVICES: SmartDevice[] = [
  {
    id: 'living-lights',
    name: 'Living Room Lights',
    room: 'Living Lab',
    type: 'light',
    isOn: true,
    value: 70,
    min: 0,
    max: 100,
    unit: '%',
    mode: 'cyan',
    modes: ['warm', 'daylight', 'cyan'],
    powerWatts: 42,
    mqttTopic: 'home/living/lights/set',
  },
  {
    id: 'studio-lamp',
    name: 'Studio Desk Array',
    room: 'Studio Office',
    type: 'light',
    isOn: true,
    value: 85,
    min: 0,
    max: 100,
    unit: '%',
    mode: 'daylight',
    modes: ['warm', 'daylight', 'cyan'],
    powerWatts: 28,
    mqttTopic: 'home/studio/lamp/set',
  },
  {
    id: 'bedroom-lights',
    name: 'Bedroom Ambient Strip',
    room: 'Bedroom',
    type: 'light',
    isOn: false,
    value: 30,
    min: 0,
    max: 100,
    unit: '%',
    mode: 'warm',
    modes: ['warm', 'daylight', 'cyan'],
    powerWatts: 18,
    mqttTopic: 'home/bedroom/lights/set',
  },
  {
    id: 'main-hvac',
    name: 'Central Climate HVAC',
    room: 'Living Lab',
    type: 'climate',
    isOn: true,
    value: 22,
    min: 16,
    max: 30,
    unit: '°C',
    mode: 'auto',
    modes: ['cool', 'heat', 'auto', 'eco'],
    powerWatts: 680,
    mqttTopic: 'home/hvac/main/set',
  },
  {
    id: 'air-purifier',
    name: 'HEPA Air Purifier',
    room: 'Studio Office',
    type: 'purifier',
    isOn: true,
    value: 60,
    min: 0,
    max: 100,
    unit: '%',
    mode: 'auto',
    modes: ['silent', 'auto', 'turbo'],
    powerWatts: 48,
    mqttTopic: 'home/studio/purifier/set',
  },
  {
    id: 'front-lock',
    name: 'Main Entry Deadbolt',
    room: 'Perimeter',
    type: 'lock',
    isOn: true,
    locked: true,
    mode: 'armed',
    modes: ['armed', 'manual'],
    powerWatts: 4,
    mqttTopic: 'home/security/front-lock/set',
  },
  {
    id: 'sec-array',
    name: 'Perimeter Camera Grid',
    room: 'Perimeter',
    type: 'camera',
    isOn: true,
    mode: 'armed',
    modes: ['armed', 'privacy', 'standby'],
    powerWatts: 22,
    mqttTopic: 'home/security/cameras/set',
  },
  {
    id: 'office-blinds',
    name: 'Motorized Acoustic Blinds',
    room: 'Studio Office',
    type: 'blinds',
    isOn: true,
    value: 45,
    min: 0,
    max: 100,
    unit: '%',
    mode: 'auto',
    modes: ['auto', 'manual'],
    powerWatts: 12,
    mqttTopic: 'home/studio/blinds/set',
  },
  {
    id: 'media-hub',
    name: 'Spatial Audio Hub',
    room: 'Living Lab',
    type: 'media',
    isOn: false,
    value: 40,
    min: 0,
    max: 100,
    unit: '%',
    mode: 'standby',
    modes: ['music', 'cinema', 'voice', 'standby'],
    powerWatts: 65,
    mqttTopic: 'home/living/media/set',
  },
  {
    id: 'solar-grid',
    name: 'Solar Storage Inverter',
    room: 'Power Grid',
    type: 'power',
    isOn: true,
    value: 84,
    min: 0,
    max: 100,
    unit: '%',
    mode: 'hybrid',
    modes: ['hybrid', 'island', 'charge'],
    powerWatts: 0,
    mqttTopic: 'home/grid/inverter/set',
  },
];

export const INITIAL_PERMISSIONS: PermissionMatrix = {
  smartHome: true,
  voiceInterface: true,
  webSearch: true,
  codeEngine: true,
  selfLearning: true,
  biometrics: true,
  autonomousMacros: true,
  systemAutonomy: true,
};

export const INITIAL_LESSONS: LearnedLesson[] = [
  {
    id: 'lesson-hinglish',
    category: 'Language',
    rule: 'When the user speaks Hinglish, reply in crisp natural Hinglish like Jarvis—calm, sharp, and direct.',
    active: true,
    createdAt: '2026-12-21T09:00:00Z',
  },
  {
    id: 'lesson-transparency',
    category: 'Transparency',
    rule: 'Always summarize every smart home action, setting update, or permission block transparently with zero hidden steps.',
    active: true,
    createdAt: '2026-12-21T09:05:00Z',
  },
];

export const INITIAL_MODULES: SystemModule[] = [
  {
    id: 'mod-voice',
    name: 'Voice Interface Bridge',
    category: 'I/O',
    version: '1.4.2',
    latestVersion: '1.5.0',
    enabled: true,
    description: 'Web Speech recognition & low-latency speech synthesis with reactive frequency telemetry.',
    localCapable: true,
  },
  {
    id: 'mod-hinglish',
    name: 'Bilingual Hinglish Parser',
    category: 'NLP',
    version: '2.1.0',
    latestVersion: '2.2.1',
    enabled: true,
    description: 'Offline intent parser recognizing Hindi/Roman-script and English smart home commands.',
    localCapable: true,
  },
  {
    id: 'mod-mqtt',
    name: 'MQTT / ESP32 Device Bridge',
    category: 'Hardware',
    version: '1.2.0',
    latestVersion: '1.2.0',
    enabled: true,
    description: 'Generates JSON topic schemas for connecting real Home Assistant, Zigbee, and ESP32 nodes.',
    localCapable: true,
  },
  {
    id: 'mod-bio',
    name: 'Biometric Telemetry Engine',
    category: 'Sensors',
    version: '1.3.1',
    latestVersion: '1.4.0',
    enabled: true,
    description: 'Real-time waveform synthesis for ECG, SpO2, HRV, and environmental drift simulation.',
    localCapable: true,
  },
  {
    id: 'mod-code',
    name: 'Sandboxed Code Lab',
    category: 'Developer',
    version: '1.1.0',
    latestVersion: '1.1.0',
    enabled: true,
    description: 'Multi-language code workspace with isolated HTML/JS preview sandbox and snippet vault.',
    localCapable: true,
  },
  {
    id: 'mod-memory',
    name: 'Self-Learning Rules Ledger',
    category: 'Memory',
    version: '1.6.0',
    latestVersion: '1.6.0',
    enabled: true,
    description: 'Persists user corrections in local storage and injects active rules into every prompt.',
    localCapable: true,
  },
];

export const HARDWARE_PROFILES: HardwareProfile[] = [
  {
    id: 'browser-local',
    name: 'Browser Local Node',
    cpu: 'Host Browser Thread',
    memory: 'LocalStorage (~5 MB)',
    accelerator: 'WebGL / Canvas 2D',
    powerBudget: '< 2 W',
    offlineModel: 'Built-in Hinglish Rule Parser',
    deployCommand: 'npm install && npm run dev',
    notes: 'Runs immediately inside any modern browser with zero extra hardware required.',
  },
  {
    id: 'raspberry-pi-5',
    name: 'Raspberry Pi 5 (8GB)',
    cpu: '4x Cortex-A76 @ 2.4 GHz',
    memory: '8 GB LPDDR4X',
    accelerator: 'Optional Hailo-8L NPU',
    powerBudget: '5–12 W',
    offlineModel: 'Llama 3.2 3B / Qwen 2.5 3B (GGUF)',
    deployCommand: 'docker compose --profile pi5 up -d',
    notes: 'Ideal always-on home hub for MQTT smart switches, Zigbee2MQTT, and wake-word audio.',
  },
  {
    id: 'jetson-orin',
    name: 'NVIDIA Jetson Orin Nano',
    cpu: '6x Cortex-A78AE',
    memory: '8 GB Unified',
    accelerator: '1024-core Ampere GPU (40 TOPS)',
    powerBudget: '7–15 W',
    offlineModel: 'Qwen 2.5 7B INT4 + Whisper Small',
    deployCommand: 'docker compose --profile jetson up -d',
    notes: 'Best compact edge box for local vision cameras, fast speech-to-text, and offline AGI.',
  },
  {
    id: 'esp32-hub',
    name: 'ESP32-S3 Edge Mesh',
    cpu: 'Dual Xtensa LX7 @ 240 MHz',
    memory: '512 KB SRAM + 8 MB PSRAM',
    accelerator: 'Vector SIMD Extensions',
    powerBudget: '< 0.8 W per node',
    offlineModel: 'MQTT Relay + Sensor Firmware',
    deployCommand: 'pio run -t upload --environment esp32s3',
    notes: 'Ultra-low-cost relay & sensor endpoints publishing biometrics and room climate over Wi-Fi.',
  },
  {
    id: 'desktop-core',
    name: 'Desktop Workstation',
    cpu: '12+ Core x86_64 / Apple Silicon',
    memory: '32–64 GB RAM',
    accelerator: 'Dedicated GPU / Unified NPU',
    powerBudget: '65–300 W',
    offlineModel: 'Qwen 2.5 Coder 14B–32B + Kokoro TTS',
    deployCommand: 'docker compose --profile desktop up -d',
    notes: 'Full offline coding intelligence, multi-stream camera analytics, and instant voice clone.',
  },
];

export const SCENARIO_BASELINES: Record<BiometricState['scenario'], Omit<BiometricState, 'scenario'>> = {
  resting: { heartRate: 64, spo2: 99, focus: 68, stress: 18, bodyTemp: 36.5, hrv: 74 },
  focused: { heartRate: 72, spo2: 98, focus: 92, stress: 28, bodyTemp: 36.6, hrv: 62 },
  active: { heartRate: 108, spo2: 97, focus: 76, stress: 44, bodyTemp: 37.1, hrv: 42 },
  stress: { heartRate: 98, spo2: 96, focus: 54, stress: 78, bodyTemp: 36.9, hrv: 26 },
};

export const INITIAL_SNIPPETS: CodeSnippet[] = [
  {
    id: 'snip-esp32',
    title: 'ESP32 MQTT Smart Light Node',
    language: 'cpp',
    prompt: 'ESP32 C++ firmware to subscribe to AETHER MQTT lighting topic',
    createdAt: '2026-12-21T10:00:00Z',
    code: `#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

const char* SSID = "YOUR_WIFI_SSID";
const char* PASSWORD = "YOUR_WIFI_PASSWORD";
const char* MQTT_BROKER = "192.168.1.10";
const int LED_PIN = 2;

WiFiClient espClient;
PubSubClient client(espClient);

void onMessage(char* topic, byte* payload, unsigned int length) {
  StaticJsonDocument<256> doc;
  if (deserializeJson(doc, payload, length)) return;

  bool isOn = doc["isOn"] | false;
  int value = doc["value"] | 100;
  int pwm = isOn ? map(value, 0, 100, 0, 255) : 0;
  analogWrite(LED_PIN, pwm);
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  WiFi.begin(SSID, PASSWORD);
  while (WiFi.status() != WL_CONNECTED) delay(300);

  client.setServer(MQTT_BROKER, 1883);
  client.setCallback(onMessage);
  client.connect("aether-living-light");
  client.subscribe("home/living/lights/set");
}

void loop() {
  client.loop();
}`,
  },
  {
    id: 'snip-hud-demo',
    title: 'Interactive Radar Sweep Widget',
    language: 'html',
    prompt: 'Previewable HTML/JS neon radar sweep',
    createdAt: '2026-12-21T10:15:00Z',
    code: `<!doctype html>
<html>
<head>
<style>
  body { margin: 0; background: #04070d; display: grid; place-items: center; height: 100vh; font-family: monospace; color: #22d3ee; }
  canvas { border: 1px solid rgba(34,211,238,0.3); border-radius: 50%; background: radial-gradient(circle, #061421, #04070d); }
</style>
</head>
<body>
  <canvas id="r" width="220" height="220"></canvas>
  <script>
    const c = document.getElementById('r');
    const ctx = c.getContext('2d');
    let a = 0;
    const blips = [{x: 0.4, y: -0.3}, {x: -0.5, y: 0.25}, {x: 0.15, y: 0.58}];
    function draw() {
      const r = 100, cx = 110, cy = 110;
      ctx.clearRect(0, 0, 220, 220);
      ctx.strokeStyle = 'rgba(34,211,238,0.22)';
      [33, 66, 99].forEach(rad => { ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI*2); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(cx, 10); ctx.lineTo(cx, 210); ctx.moveTo(10, cy); ctx.lineTo(210, cy); ctx.stroke();
      const grad = ctx.createConicGradient(a, cx, cy);
      grad.addColorStop(0, 'rgba(34,211,238,0.45)');
      grad.addColorStop(0.18, 'rgba(34,211,238,0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2); ctx.fill();
      blips.forEach(b => {
        ctx.fillStyle = '#10b981';
        ctx.beginPath(); ctx.arc(cx + b.x * r, cy + b.y * r, 3.5, 0, Math.PI*2); ctx.fill();
      });
      a += 0.035;
      requestAnimationFrame(draw);
    }
    draw();
  </script>
</body>
</html>`,
  },
];

export const DOCKER_COMPOSE_BLUEPRINT = `services:
  aether-core:
    image: node:22-alpine
    working_dir: /app
    ports:
      - "3000:3000"
    volumes:
      - ./:/app
    environment:
      - PORT=3000
      - MQTT_URL=mqtt://mosquitto:1883
    command: npm start

  mosquitto:
    image: eclipse-mosquitto:2
    ports:
      - "1883:1883"
      - "9001:9001"
    restart: unless-stopped

  local-llm:
    image: ollama/ollama:latest
    profiles: ["pi5", "jetson", "desktop"]
    ports:
      - "11434:11434"
    volumes:
      - ollama-data:/root/.ollama

volumes:
  ollama-data:`;
