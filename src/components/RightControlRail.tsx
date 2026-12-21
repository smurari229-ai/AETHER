import { Lock, Power, Unlock } from 'lucide-react';
import type { SmartDevice, TransparencyLogEntry } from '../types/aether';

interface RightControlRailProps {
  devices: SmartDevice[];
  logs: TransparencyLogEntry[];
  onToggleDevice: (id: string) => void;
  onUpdateValue: (id: string, value: number) => void;
  onTriggerMacro: (macro: string) => void;
  onClearLogs: () => void;
}

const MACROS = [
  { id: 'focus', label: 'Focus' },
  { id: 'night_lock', label: 'Night Lock' },
  { id: 'movie', label: 'Movie' },
  { id: 'eco_save', label: 'Eco Save' },
  { id: 'all_off', label: 'All Off' },
  { id: 'diagnostics', label: 'Diagnostics' },
];

export function RightControlRail({
  devices,
  logs,
  onToggleDevice,
  onUpdateValue,
  onTriggerMacro,
  onClearLogs,
}: RightControlRailProps) {
  const priorityIds = ['living-lights', 'studio-lamp', 'main-hvac', 'air-purifier', 'front-lock', 'sec-array'];
  const quickDevices = priorityIds
    .map((id) => devices.find((d) => d.id === id))
    .filter((d): d is SmartDevice => Boolean(d));

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Quick Smart Home Controls */}
      <section className="hud-panel p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold tracking-wide text-slate-100">
            Smart Home Quick Control
          </h2>
          <span className="font-mono text-[11px] text-slate-400">
            {devices.filter((d) => d.isOn).length}/{devices.length} active
          </span>
        </div>

        <div className="space-y-2.5">
          {quickDevices.map((dev) => {
            const isLock = dev.type === 'lock';
            const activeState = isLock ? Boolean(dev.locked) : dev.isOn;
            return (
              <div key={dev.id} className="border-b border-slate-800/70 pb-2.5 last:border-b-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-200 truncate">{dev.name}</div>
                    <div className="font-mono text-[10px] text-slate-500 truncate">
                      {dev.room}
                      {isLock
                        ? ` · ${dev.locked ? 'Locked' : 'Unlocked'}`
                        : dev.value !== undefined
                          ? ` · ${dev.isOn ? `${dev.value}${dev.unit || ''}` : 'Off'}`
                          : ` · ${dev.isOn ? 'Active' : 'Off'}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleDevice(dev.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono border transition-colors whitespace-nowrap shrink-0 ${
                      activeState
                        ? isLock
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
                        : 'border-slate-700/80 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {isLock ? (
                      dev.locked ? (
                        <Lock className="w-3 h-3" />
                      ) : (
                        <Unlock className="w-3 h-3" />
                      )
                    ) : (
                      <Power className="w-3 h-3" />
                    )}
                    {isLock ? (dev.locked ? 'Lock' : 'Open') : dev.isOn ? 'On' : 'Off'}
                  </button>
                </div>

                {dev.value !== undefined && !isLock && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="range"
                      min={dev.min ?? 0}
                      max={dev.max ?? 100}
                      value={dev.value}
                      onChange={(e) => onUpdateValue(dev.id, Number(e.target.value))}
                      className="hud-slider flex-1"
                      aria-label={`${dev.name} level`}
                    />
                    <span className="font-mono tabular-nums text-[10px] text-slate-400 w-9 text-right">
                      {dev.value}
                      {dev.unit}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Scene Macros */}
      <section className="hud-panel p-4">
        <h2 className="font-display text-sm font-semibold tracking-wide text-slate-100 mb-2.5">
          Autonomous Macros
        </h2>
        <div className="grid grid-cols-3 gap-1.5">
          {MACROS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onTriggerMacro(m.id)}
              className="py-1.5 px-2 text-[11px] font-medium border border-slate-700/80 bg-slate-900/50 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200 hover:bg-cyan-500/10 transition-colors whitespace-nowrap truncate"
            >
              {m.label}
            </button>
          ))}
        </div>
      </section>

      {/* Full Transparency Log */}
      <section className="hud-panel p-4 flex flex-col gap-2.5 flex-1 min-h-[200px]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold tracking-wide text-slate-100">
            Transparency Log
          </h2>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="text-[11px] text-slate-400 hover:text-slate-200 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto hud-scroll space-y-2 pr-1 max-h-[260px]">
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500 font-mono">No actions logged yet.</p>
          ) : (
            logs.slice(0, 30).map((entry) => (
              <div key={entry.id} className="border-b border-slate-800/60 pb-2 last:border-b-0">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span
                    className={
                      entry.category === 'error'
                        ? 'text-rose-400'
                        : entry.category === 'learning'
                          ? 'text-emerald-400'
                          : entry.source === 'offline'
                            ? 'text-amber-400'
                            : 'text-cyan-400'
                    }
                  >
                    {entry.source} · {entry.category}
                  </span>
                  <span className="text-slate-500 tabular-nums">{entry.timestamp}</span>
                </div>
                <div className="text-[11.5px] text-slate-200 mt-0.5 leading-snug">{entry.message}</div>
                {entry.detail && (
                  <div className="font-mono text-[10px] text-slate-500 mt-0.5 truncate">{entry.detail}</div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
