import { useState } from 'react';
import { Check, Copy, Lock, Plus, Power, Trash2, Unlock } from 'lucide-react';
import type { DeviceType, SmartDevice } from '../types/aether';

interface SmartHomeViewProps {
  devices: SmartDevice[];
  onToggleDevice: (id: string) => void;
  onUpdateDevice: (id: string, patch: Partial<SmartDevice>) => void;
  onAddDevice: (device: Omit<SmartDevice, 'id'>) => void;
  onRemoveDevice: (id: string) => void;
  onTriggerMacro: (macro: string) => void;
}

const DEVICE_TYPES: DeviceType[] = ['light', 'climate', 'lock', 'purifier', 'camera', 'blinds', 'media', 'power'];

export function SmartHomeView({
  devices,
  onToggleDevice,
  onUpdateDevice,
  onAddDevice,
  onRemoveDevice,
  onTriggerMacro,
}: SmartHomeViewProps) {
  const [selectedRoom, setSelectedRoom] = useState<string>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRoom, setNewRoom] = useState('Living Lab');
  const [newType, setNewType] = useState<DeviceType>('light');
  const [newTopic, setNewTopic] = useState('home/custom/node/set');
  const [newWatts, setNewWatts] = useState(15);

  const rooms = ['All', ...Array.from(new Set(devices.map((d) => d.room)))];
  const filtered = selectedRoom === 'All' ? devices : devices.filter((d) => d.room === selectedRoom);
  const totalWatts = devices.reduce((sum, d) => sum + (d.isOn ? d.powerWatts : 0), 0);

  const handleCopyMqtt = (dev: SmartDevice) => {
    const payload = JSON.stringify(
      {
        topic: dev.mqttTopic,
        payload: {
          deviceId: dev.id,
          isOn: dev.isOn,
          ...(dev.value !== undefined ? { value: dev.value } : {}),
          ...(dev.mode ? { mode: dev.mode } : {}),
          ...(dev.locked !== undefined ? { locked: dev.locked } : {}),
        },
      },
      null,
      2
    );
    navigator.clipboard?.writeText(payload).catch(() => {});
    setCopiedId(dev.id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddDevice({
      name: newName.trim(),
      room: newRoom.trim() || 'Custom Zone',
      type: newType,
      isOn: true,
      value: newType === 'climate' ? 22 : newType === 'lock' || newType === 'camera' ? undefined : 75,
      min: newType === 'climate' ? 16 : 0,
      max: newType === 'climate' ? 30 : 100,
      unit: newType === 'climate' ? '°C' : newType === 'lock' || newType === 'camera' ? undefined : '%',
      locked: newType === 'lock' ? true : undefined,
      mode: newType === 'climate' ? 'auto' : newType === 'light' ? 'cyan' : 'auto',
      modes: newType === 'light' ? ['warm', 'daylight', 'cyan'] : newType === 'climate' ? ['cool', 'heat', 'auto'] : ['auto', 'manual'],
      powerWatts: Number(newWatts) || 0,
      mqttTopic: newTopic.trim() || `home/custom/${Date.now()}/set`,
    });
    setNewName('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-4">
      <div className="hud-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <p className="w-full text-[11px] font-mono text-amber-300 border border-amber-500/30 bg-amber-500/5 px-3 py-2">
          SIMULATION MODE — these controls change browser demo state only. No real locks, cameras, lights, MQTT broker, or Home Assistant instance is connected.
        </p>
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-100">Smart Home Matrix & IoT Bridge</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Local simulation only · {devices.filter((d) => d.isOn).length} simulated active nodes · {totalWatts} W estimated load
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onTriggerMacro('focus')}
            className="px-3 py-1.5 text-xs border border-slate-700 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200 transition-colors whitespace-nowrap"
          >
            Focus Scene
          </button>
          <button
            type="button"
            onClick={() => onTriggerMacro('night_lock')}
            className="px-3 py-1.5 text-xs border border-slate-700 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200 transition-colors whitespace-nowrap"
          >
            Night Lock
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-cyan-500/15 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Hardware Node
          </button>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="hud-panel p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Device Name</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Balcony Relay Light"
              className="w-full px-3 py-1.5 text-xs bg-slate-950 border border-slate-700 text-slate-100"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Room</label>
            <input
              type="text"
              value={newRoom}
              onChange={(e) => setNewRoom(e.target.value)}
              className="w-full px-3 py-1.5 text-xs bg-slate-950 border border-slate-700 text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Type</label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as DeviceType)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-950 border border-slate-700 text-slate-100"
            >
              {DEVICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">MQTT Topic</label>
            <input
              type="text"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-950 border border-slate-700 text-slate-100"
            />
          </div>
          <div className="flex gap-2">
            <div className="w-16 shrink-0">
              <label className="block text-[11px] text-slate-400 mb-1">Watts</label>
              <input
                type="number"
                min={0}
                value={newWatts}
                onChange={(e) => setNewWatts(Number(e.target.value))}
                className="w-full px-2 py-1.5 text-xs font-mono bg-slate-950 border border-slate-700 text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="flex-1 px-3 py-1.5 text-xs font-medium bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              Save
            </button>
          </div>
        </form>
      )}

      {/* Room filter bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {rooms.map((room) => (
          <button
            key={room}
            type="button"
            onClick={() => setSelectedRoom(room)}
            className={`px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              selectedRoom === room
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            {room}
          </button>
        ))}
      </div>

      {/* Devices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {filtered.map((dev) => {
          const isLock = dev.type === 'lock';
          const active = isLock ? Boolean(dev.locked) : dev.isOn;
          return (
            <article key={dev.id} className="hud-panel p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-semibold text-slate-100 truncate">{dev.name}</h3>
                  <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                    {dev.room} · {dev.type} · {dev.isOn ? `${dev.powerWatts}W` : '0W'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleDevice(dev.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? isLock
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {isLock ? (dev.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />) : <Power className="w-3.5 h-3.5" />}
                  {isLock ? (dev.locked ? 'Locked' : 'Unlocked') : dev.isOn ? 'On' : 'Off'}
                </button>
              </div>

              {dev.type === 'camera' && (
                <div className="border border-slate-800 bg-slate-950/90 p-3 flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-300">
                    Feed status: {dev.isOn && dev.mode === 'armed' ? 'Recording' : dev.mode === 'privacy' ? 'Shutter Closed' : 'Standby'}
                  </span>
                  <span className={dev.isOn && dev.mode === 'armed' ? 'text-emerald-400' : 'text-amber-400'}>
                    4 nodes
                  </span>
                </div>
              )}

              {dev.value !== undefined && !isLock && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {dev.type === 'climate'
                        ? 'Target Temp'
                        : dev.type === 'blinds'
                          ? 'Open Position'
                          : dev.type === 'power'
                            ? 'Battery Charge'
                            : 'Intensity'}
                    </span>
                    <span className="font-mono tabular-nums text-slate-100 font-medium">
                      {dev.value}
                      {dev.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={dev.min ?? 0}
                    max={dev.max ?? 100}
                    value={dev.value}
                    onChange={(e) => onUpdateDevice(dev.id, { value: Number(e.target.value), isOn: true })}
                    className="hud-slider w-full"
                  />
                </div>
              )}

              {dev.modes && dev.modes.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {dev.modes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onUpdateDevice(dev.id, { mode: m })}
                      className={`px-2 py-1 text-[11px] font-mono border transition-colors ${
                        dev.mode === m
                          ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-auto pt-2 border-t border-slate-800/70 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-slate-500 truncate">{dev.mqttTopic}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyMqtt(dev)}
                    className="flex items-center gap-1 text-slate-400 hover:text-cyan-200 transition-colors"
                  >
                    {copiedId === dev.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedId === dev.id ? 'Copied' : 'JSON'}
                  </button>
                  {dev.id.startsWith('custom-') && (
                    <button
                      type="button"
                      onClick={() => onRemoveDevice(dev.id)}
                      className="text-slate-500 hover:text-rose-400 transition-colors"
                      aria-label={`Remove ${dev.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
