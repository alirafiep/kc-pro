import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Globe,
  Home,
  Map as MapIcon,
  Mic,
  MicOff,
  Pause,
  Save,
  Settings,
  ShoppingBag,
  Sprout,
  Sun,
  TrainFront,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { RAIL_CORRIDOR_CENTER_X } from '../shared/railway';
import { VEHICLE_CATALOG, VILLAGE_LOCATIONS } from '../shared/catalog';
import {
  HIGHWAY_X_SPINES,
  HIGHWAY_Z_BANDS,
  KERALA_HARBOURS,
  KERALA_HOSPITALS,
  KERALA_PETROL_STATIONS,
} from '../shared/keralaDistricts';
import type {
  EmoteType,
  HudSnapshot,
  PlayerSaveData,
  RemotePlayerState,
  VoiceStateSnapshot,
} from '../shared/types';

export type ActiveModalType =
  | null
  | 'districts'
  | 'multiplayer'
  | 'friends'
  | 'house'
  | 'map'
  | 'vehicles'
  | 'farming'
  | 'inventory'
  | 'shop'
  | 'profile'
  | 'settings'
  | 'hospital'
  | 'petrol'
  | 'railway';

interface GameHUDProps {
  player: PlayerSaveData;
  hud: HudSnapshot;
  remotePlayers: RemotePlayerState[];
  onlineConnected: boolean;
  voiceState: VoiceStateSnapshot;
  activeModal: ActiveModalType;
  toast: string | null;
  onOpenModal: (modal: ActiveModalType) => void;
  onPause: () => void;
  onSave: () => void;
  onToggleMute: () => void;
  onToggleVoiceQuick: () => void;
  onVoicePttChange: (pressed: boolean) => void;
  onCapturePhoto: () => void;
  onTriggerInteract: () => void;
  onTriggerVehicleToggle: () => void;
  onTriggerJump: () => void;
  onEmote: (emote: EmoteType) => void;
  onVehicleAction: (
    action: 'headlights' | 'left' | 'right' | 'cockpit' | 'horn' | 'doors' | 'exit'
  ) => void;
  onTrainAction: (
    action: 'view' | 'sit_toggle' | 'coach_prev' | 'coach_next' | 'horn' | 'alight' | 'open_modal'
  ) => void;
  onTouchMove: (x: number, y: number, sprint: boolean) => void;
}

function formatClock(hourFloat: number): string {
  const h24 = Math.floor(hourFloat) % 24;
  const m = Math.floor((hourFloat - Math.floor(hourFloat)) * 60);
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  player,
  hud,
  remotePlayers,
  onlineConnected,
  voiceState,
  activeModal,
  toast,
  onOpenModal,
  onPause,
  onSave,
  onToggleMute,
  onToggleVoiceQuick,
  onVoicePttChange,
  onCapturePhoto,
  onTriggerInteract,
  onTriggerVehicleToggle,
  onTriggerJump,
  onEmote,
  onVehicleAction,
  onTrainAction,
  onTouchMove,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [touchRun, setTouchRun] = useState(false);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyActiveRef = useRef(false);

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  // Draw live Kerala highway & landmark corner minimap
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.42;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#18281d';
    ctx.fillRect(0, 0, w, h);

    // Arabian Sea on the West (x < -228)
    const seaRight = cx + (-228 - hud.x) * scale;
    if (seaRight > 0) {
      ctx.fillStyle = '#155e75';
      ctx.fillRect(0, 0, Math.min(w, seaRight), h);
    }

    // Western Ghats Highlands on the East (x > 165)
    const hillLeft = cx + (165 - hud.x) * scale;
    if (hillLeft < w) {
      ctx.fillStyle = '#143321';
      ctx.fillRect(Math.max(0, hillLeft), 0, w - Math.max(0, hillLeft), h);
    }

    // Connected Kerala Highways
    ctx.strokeStyle = '#646b70';
    ctx.lineWidth = 3.5;
    for (const sxWorld of HIGHWAY_X_SPINES) {
      const sx = cx + (sxWorld - hud.x) * scale;
      if (sx < -6 || sx > w + 6) continue;
      ctx.beginPath();
      ctx.moveTo(sx, cy + (-560 - hud.z) * scale);
      ctx.lineTo(sx, cy + (560 - hud.z) * scale);
      ctx.stroke();
    }
    for (const szWorld of HIGHWAY_Z_BANDS) {
      const sy = cy + (szWorld - hud.z) * scale;
      if (sy < -6 || sy > h + 6) continue;
      ctx.beginPath();
      ctx.moveTo(cx + (-140 - hud.x) * scale, sy);
      ctx.lineTo(cx + (140 - hud.x) * scale, sy);
      ctx.stroke();
    }

    // Hospitals (red), Petrol (blue), Harbours (cyan)
    const drawDot = (wx: number, wz: number, color: string, r = 2.6) => {
      const sx = cx + (wx - hud.x) * scale;
      const sy = cy + (wz - hud.z) * scale;
      if (sx < 3 || sx > w - 3 || sy < 3 || sy > h - 3) return;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    };

    for (const loc of VILLAGE_LOCATIONS) {
      drawDot(loc.x, loc.z, loc.category === 'house' ? '#d4a24c' : '#94a3b8', 2.0);
    }
    for (const hsp of KERALA_HOSPITALS) drawDot(hsp.x, hsp.z, '#ef4444', 3.0);
    for (const st of KERALA_PETROL_STATIONS) drawDot(st.x, st.z, '#3b82f6', 2.8);
    for (const hb of KERALA_HARBOURS) drawDot(hb.x, hb.z, '#22d3ee', 2.8);

    // Kerala Double-Track Railway Corridor & Live Trains
    const railX = cx + (RAIL_CORRIDOR_CENTER_X - hud.x) * scale;
    if (railX >= -6 && railX <= w + 6) {
      ctx.strokeStyle = '#d4a24c';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(railX, cy + (-585 - hud.z) * scale);
      ctx.lineTo(railX, cy + (585 - hud.z) * scale);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (hud.trainsSummary) {
      for (const tr of hud.trainsSummary) {
        const tx = cx + (tr.x - hud.x) * scale;
        const ty = cy + (tr.z - hud.z) * scale;
        if (tx >= 2 && tx <= w - 2 && ty >= 2 && ty <= h - 2) {
          ctx.fillStyle = tr.id === 'train_malabar_express' ? '#3b82f6' : '#f97316';
          ctx.fillRect(tx - 3, ty - 5, 6, 10);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx - 3, ty - 5, 6, 10);
        }
      }
    }

    // Live online friends
    for (const rp of remotePlayers) {
      drawDot(rp.x, rp.z, '#38bdf8', 3.6);
    }

    // Player heading arrow
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-hud.yaw + Math.PI);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud.x, hud.z, hud.yaw, hud.trainsSummary, remotePlayers]);

  const showTouch =
    player.settings.touchControls === 'on' ||
    (player.settings.touchControls === 'auto' && isTouchDevice);

  const handleJoyMove = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const maxR = rect.width * 0.38;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0 ? (dx / dist) * (clamped / maxR) : 0;
    const ny = dist > 0 ? (dy / dist) * (clamped / maxR) : 0;
    setJoyKnob({ x: nx * maxR, y: ny * maxR });
    onTouchMove(nx, ny, touchRun || dist > maxR * 0.85);
  };

  const resetJoy = () => {
    joyActiveRef.current = false;
    setJoyKnob({ x: 0, y: 0 });
    onTouchMove(0, 0, false);
  };

  const activeVehSpec = hud.activeVehicle
    ? VEHICLE_CATALOG.find((v) => v.id === hud.activeVehicle?.specId)
    : null;

  const dockItems: Array<{ key: ActiveModalType; label: string; icon: React.ReactNode }> = [
    { key: null, label: 'Play', icon: <Compass className="w-4 h-4" /> },
    { key: 'districts', label: '14 Districts', icon: <Globe className="w-4 h-4" /> },
    { key: 'map', label: 'Map', icon: <MapIcon className="w-4 h-4" /> },
    { key: 'multiplayer', label: 'Online & Voice', icon: <Users className="w-4 h-4" /> },
    { key: 'house', label: 'My House', icon: <Home className="w-4 h-4" /> },
    { key: 'vehicles', label: 'Vehicles', icon: <Car className="w-4 h-4" /> },
    { key: 'railway', label: 'Trains', icon: <TrainFront className="w-4 h-4" /> },
    { key: 'farming', label: 'Farm', icon: <Sprout className="w-4 h-4" /> },
    { key: 'shop', label: 'Shops', icon: <ShoppingBag className="w-4 h-4" /> },
    { key: 'inventory', label: 'Bag', icon: <Backpack className="w-4 h-4" /> },
    { key: 'profile', label: 'Wardrobe', icon: <User className="w-4 h-4" /> },
    { key: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const healthVal = player.vitals.health ?? 100;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Compact Kerala District Badge, Money & Core Vitals */}
        <div className="pointer-events-auto rounded-xl border border-[#d4a24c]/30 bg-[#111a14]/92 px-2.5 sm:px-3 py-2 shadow-lg min-w-0 flex-1 max-w-[252px] sm:flex-none sm:min-w-[274px] sm:max-w-[330px]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-[#f5f1e6] truncate">{player.username}</span>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onOpenModal('districts');
                  }}
                  title="Switch or explore all 14 Kerala districts"
                  className="px-1.5 py-0.5 rounded bg-[#215732] hover:bg-[#2c7042] text-[10px] font-bold text-[#f5f1e6] shrink-0"
                >
                  {hud.districtName}
                </button>
              </div>
              <div className="text-[11px] text-[#aeb8ac] truncate mt-0.5">{hud.locationName}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-num text-xs sm:text-sm font-bold text-[#d4a24c]">
                ₹{Math.round(player.money).toLocaleString()}
              </div>
              <div className="text-[10px] text-[#b8c4b6] flex items-center justify-end gap-1">
                {hud.weather === 'rain' || hud.weather === 'monsoon' ? (
                  <CloudRain className="w-3 h-3 text-[#7dd3fc]" />
                ) : (
                  <Sun className="w-3 h-3 text-[#facc15]" />
                )}
                <span className="font-mono-num">{formatClock(hud.timeOfDay)}</span>
              </div>
            </div>
          </div>

          {/* Minimal 4-Bar Vitals Strip: Health, Food, Energy, Water */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2 mt-2">
            {(
              [
                ['Health', 'HP', healthVal, healthVal > 40 ? '#ef4444' : '#dc2626'],
                ['Food', 'Food', player.vitals.hunger, '#d97706'],
                ['Energy', 'En', player.vitals.energy, '#22c55e'],
                ['Water', 'H2O', player.vitals.hydration, '#38bdf8'],
              ] as const
            ).map(([label, shortLabel, val, color]) => (
              <div key={label} className="min-w-0">
                <div className="flex items-center justify-between gap-0.5 text-[10px] text-[#aeb8ac] mb-0.5">
                  <span className="hidden sm:inline truncate">{label}</span>
                  <span className="sm:hidden truncate">{shortLabel}</span>
                  <span className="font-mono-num shrink-0">{Math.round(val)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#090f0b] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(4, Math.min(100, val))}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#9aa898]">
            <span>
              {onlineConnected ? `Live · ${remotePlayers.length + 1} in Kerala` : 'Connecting...'}
            </span>
            <span className="capitalize">
              {hud.onTrainId
                ? `On ${hud.trainName ?? 'Train'}`
                : hud.onShipId
                ? 'On Vessel Deck'
                : `${hud.season} · ${hud.weather}`}
            </span>
          </div>
        </div>

        {/* Top-Right: Voice Mic, Utility Controls & Minimap */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto shrink-0">
          <div className="flex flex-wrap justify-end items-center gap-1 sm:gap-1.5 max-w-[112px] sm:max-w-none">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleVoiceQuick();
              }}
              aria-label={
                !voiceState.enabled
                  ? 'Enable proximity voice chat'
                  : voiceState.muted
                  ? 'Unmute microphone'
                  : 'Mute microphone'
              }
              title={
                !voiceState.enabled
                  ? 'Enable Proximity Voice Chat'
                  : voiceState.muted
                  ? 'Unmute Voice Mic'
                  : 'Voice Live (Click to Mute · Hold T for PTT)'
              }
              className={`h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg border flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                voiceState.enabled && !voiceState.muted
                  ? voiceState.speaking
                    ? 'border-[#4ade80] bg-[#166534] text-white'
                    : 'border-[#22c55e]/60 bg-[#143321] text-[#86efac]'
                  : voiceState.enabled && voiceState.muted
                  ? 'border-[#ef4444]/60 bg-[#351618] text-[#fca5a5]'
                  : 'border-[#d4a24c]/30 bg-[#111a14]/92 hover:bg-[#1e3124] text-[#f5f1e6]'
              }`}
            >
              {voiceState.enabled && !voiceState.muted ? (
                <Mic className="w-4 h-4" />
              ) : (
                <MicOff className="w-4 h-4" />
              )}
              <span className="hidden md:inline">
                {!voiceState.enabled ? 'Voice' : voiceState.muted ? 'Muted' : voiceState.speaking ? 'Talking' : 'Live'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCapturePhoto();
              }}
              aria-label="Take photograph"
              title="Take Photo"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-[#d4a24c]/30 bg-[#111a14]/92 hover:bg-[#1e3124] flex items-center justify-center text-[#f5f1e6]"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={player.settings.muted ? 'Unmute game audio' : 'Mute game audio'}
              title="Toggle Game Audio"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-[#d4a24c]/30 bg-[#111a14]/92 hover:bg-[#1e3124] flex items-center justify-center text-[#f5f1e6]"
            >
              {player.settings.muted ? <VolumeX className="w-4 h-4 text-[#f87171]" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onSave();
              }}
              aria-label="Save progress"
              title="Save Progress"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-[#d4a24c]/30 bg-[#111a14]/92 hover:bg-[#1e3124] flex items-center justify-center text-[#d4a24c]"
            >
              <Save className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause game"
              title="Pause (Esc)"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-[#d4a24c]/30 bg-[#111a14]/92 hover:bg-[#1e3124] flex items-center justify-center text-[#f5f1e6]"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenModal('map');
            }}
            aria-label="Open full 14-district Kerala map"
            className="hidden sm:block rounded-xl border border-[#d4a24c]/40 overflow-hidden shadow-lg bg-[#111a14]"
          >
            <canvas ref={minimapRef} width={128} height={96} className="block" />
            <div className="text-[10px] font-medium text-[#d4a24c] bg-[#0e1711] py-0.5 text-center">
              Kerala Map [M]
            </div>
          </button>
        </div>
      </div>

      {/* Railway Station PA Announcement & Transient Toast */}
      <div className="mx-auto flex flex-col items-center gap-1.5 max-w-[92vw]">
        {hud.stationAnnouncement && !activeModal && (
          <div className="px-3.5 py-1.5 rounded-lg border border-[#facc15]/50 bg-[#142319]/95 text-[11px] font-semibold text-[#fef08a] shadow-lg text-center">
            {hud.stationAnnouncement}
          </div>
        )}
        {toast && (
          <div
            role="status"
            className="px-4 py-2 rounded-lg border border-[#d4a24c]/45 bg-[#121e16]/95 text-xs font-medium text-[#f5f1e6] shadow-lg text-center"
          >
            {toast}
          </div>
        )}
      </div>

      {/* Bottom Area: Context Interact Prompt, Vehicle/Train Dashboard, Mobile Touch Controls & Collapsible Dock */}
      <div className="flex flex-col items-center gap-2">
        {/* Contextual World Interact Prompt */}
        {!activeModal && hud.nearestInteractable && !hud.activeVehicle && !hud.onTrainId && (
          <button
            type="button"
            onClick={onTriggerInteract}
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-2 rounded-lg border border-[#d4a24c]/60 bg-[#121e16]/94 text-sm font-semibold text-[#f5f1e6] shadow-lg hover:bg-[#1d3425]"
          >
            <span className="font-mono-num px-1.5 py-0.5 rounded bg-[#d4a24c] text-[#111913] text-xs font-bold">
              {hud.nearestInteractable.hintKey}
            </span>
            <span>{hud.nearestInteractable.label}</span>
          </button>
        )}

        {/* Active Kerala Train Journey Control Bar */}
        {hud.onTrainId && !activeModal && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2 rounded-xl border border-[#facc15]/45 bg-[#111a14]/95 shadow-xl max-w-[95vw]">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#aeb8ac] flex items-center gap-1.5">
                <TrainFront className="w-3.5 h-3.5 text-[#facc15]" />
                <span>{hud.trainName ?? 'Kerala Express'}</span>
                <span className="px-1.5 py-0.2 rounded bg-[#215732] text-[#f5f1e6] text-[9px] font-bold">
                  Coach S{hud.trainCoachIndex ?? 1}
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono-num text-lg font-bold text-[#f5f1e6]">
                  {Math.round(hud.speedKmh)}
                </span>
                <span className="text-[11px] text-[#d4a24c]">km/h</span>
                <span className="text-xs text-[#93c5fd] ml-1">
                  {hud.trainCurrentStation
                    ? `At ${hud.trainCurrentStation} (Doors Open)`
                    : `Next: ${hud.trainNextStation ?? 'Station'} (${hud.trainEtaSec ?? 0}s)`}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onTrainAction('sit_toggle')}
                className="px-2 py-1.5 rounded-md text-xs font-semibold bg-[#19261d] text-[#d8e0d6] border border-white/15 hover:bg-[#24382a]"
              >
                {hud.trainSeatIndex !== null && hud.trainSeatIndex !== undefined
                  ? `Seat ${hud.trainSeatIndex + 1} · Walk [E]`
                  : 'Sit Window [E]'}
              </button>
              <button
                type="button"
                onClick={() => onTrainAction('coach_prev')}
                className="px-2 py-1.5 rounded-md text-xs font-semibold bg-[#19261d] text-[#d8e0d6] border border-white/15 hover:bg-[#24382a]"
              >
                ◀ Coach
              </button>
              <button
                type="button"
                onClick={() => onTrainAction('coach_next')}
                className="px-2 py-1.5 rounded-md text-xs font-semibold bg-[#19261d] text-[#d8e0d6] border border-white/15 hover:bg-[#24382a]"
              >
                Coach ▶
              </button>
              <button
                type="button"
                onClick={() => onTrainAction('view')}
                className={`px-2 py-1.5 rounded-md text-xs font-semibold border ${
                  hud.trainInsideView
                    ? 'bg-[#215732] text-[#f5f1e6] border-[#4ade80]'
                    : 'bg-[#d4a24c] text-[#111913] border-[#d4a24c]'
                }`}
              >
                {hud.trainInsideView ? 'Outside View [V]' : 'Inside Window [V]'}
              </button>
              <button
                type="button"
                onClick={() => onTrainAction('horn')}
                className="px-2 py-1.5 rounded-md text-xs font-semibold bg-[#19261d] text-[#d8e0d6] border border-white/15 hover:bg-[#24382a]"
              >
                Horn [H]
              </button>
              <button
                type="button"
                onClick={() => onTrainAction('open_modal')}
                className="px-2 py-1.5 rounded-md text-xs font-semibold bg-[#19261d] text-[#facc15] border border-[#d4a24c]/35 hover:bg-[#24382a]"
              >
                Schedule
              </button>
              <button
                type="button"
                onClick={() => onTrainAction('alight')}
                className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#991b1b] text-white border border-[#dc2626]"
              >
                Alight [F]
              </button>
            </div>
          </div>
        )}

        {/* Active Vehicle Driving / Passenger Dashboard */}
        {hud.activeVehicle && activeVehSpec && !activeModal && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2 rounded-xl border border-[#d4a24c]/40 bg-[#111a14]/94 shadow-xl max-w-[95vw]">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#aeb8ac] flex items-center gap-1.5">
                <span>{activeVehSpec.name}</span>
                {hud.activeVehicle.isPassenger && (
                  <span className="px-1.5 py-0.2 rounded bg-[#0284c7] text-white text-[9px] font-bold">
                    PASSENGER
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono-num text-xl font-bold text-[#f5f1e6]">
                  {Math.round(hud.speedKmh)}
                </span>
                <span className="text-[11px] text-[#d4a24c]">km/h</span>
                {activeVehSpec.fuelCapacity > 0 && (
                  <span className="text-xs font-mono-num text-[#60a5fa] ml-1">
                    Fuel {Math.round((hud.activeVehicle.fuel / activeVehSpec.fuelCapacity) * 100)}%
                  </span>
                )}
                <span className="text-xs font-mono-num text-[#4ade80]">
                  Cond {Math.round(hud.activeVehicle.condition ?? 100)}%
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {!hud.activeVehicle.isPassenger && (
                <>
                  <button
                    type="button"
                    onClick={() => onVehicleAction('doors')}
                    className={`px-2 py-1.5 rounded-md text-xs font-semibold border ${
                      hud.activeVehicle.doorsOpen
                        ? 'bg-[#215732] text-[#f5f1e6] border-[#4ade80]'
                        : 'bg-[#19261d] text-[#d8e0d6] border-white/15'
                    }`}
                  >
                    {hud.activeVehicle.doorsOpen ? 'Close Doors [G]' : 'Doors [G]'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onVehicleAction('headlights')}
                    className={`px-2 py-1.5 rounded-md text-xs font-semibold border ${
                      hud.activeVehicle.headlights
                        ? 'bg-[#d4a24c] text-[#111913] border-[#d4a24c]'
                        : 'bg-[#19261d] text-[#d8e0d6] border-white/15'
                    }`}
                  >
                    Lights [L]
                  </button>
                  <button
                    type="button"
                    onClick={() => onVehicleAction('left')}
                    className={`px-2 py-1.5 rounded-md text-xs font-semibold border ${
                      hud.activeVehicle.indicator === 'left'
                        ? 'bg-[#f59e0b] text-[#111913] border-[#f59e0b]'
                        : 'bg-[#19261d] text-[#d8e0d6] border-white/15'
                    }`}
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    onClick={() => onVehicleAction('right')}
                    className={`px-2 py-1.5 rounded-md text-xs font-semibold border ${
                      hud.activeVehicle.indicator === 'right'
                        ? 'bg-[#f59e0b] text-[#111913] border-[#f59e0b]'
                        : 'bg-[#19261d] text-[#d8e0d6] border-white/15'
                    }`}
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    onClick={() => onVehicleAction('cockpit')}
                    className="px-2 py-1.5 rounded-md text-xs font-semibold bg-[#19261d] text-[#d8e0d6] border border-white/15 hover:bg-[#24382a]"
                  >
                    {hud.activeVehicle.cockpitView ? 'Chase [V]' : 'Interior [V]'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onVehicleAction('horn')}
                    className="px-2 py-1.5 rounded-md text-xs font-semibold bg-[#19261d] text-[#d8e0d6] border border-white/15 hover:bg-[#24382a]"
                  >
                    Horn [H]
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onVehicleAction('exit')}
                className="px-2.5 py-1.5 rounded-md text-xs font-semibold bg-[#991b1b] text-white border border-[#dc2626]"
              >
                Exit [F]
              </button>
            </div>
          </div>
        )}

        {/* Mobile-First Touch Controls (Joystick + Clean Action Buttons) */}
        {showTouch && !activeModal && (
          <div className="w-full flex items-end justify-between px-2 pb-1 pointer-events-none">
            <div className="flex items-end gap-2 pointer-events-auto">
              <div
                ref={joyBaseRef}
                onPointerDown={(e) => {
                  joyActiveRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleJoyMove(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (joyActiveRef.current) handleJoyMove(e.clientX, e.clientY);
                }}
                onPointerUp={resetJoy}
                onPointerCancel={resetJoy}
                className="w-28 h-28 rounded-full border-2 border-[#d4a24c]/55 bg-[#111a14]/78 relative flex items-center justify-center touch-none"
              >
                <div
                  className="w-11 h-11 rounded-full bg-[#d4a24c] shadow-md"
                  style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                />
              </div>
              <button
                type="button"
                onClick={() => setTouchRun((r) => !r)}
                className={`w-11 h-11 rounded-full text-[11px] font-bold border ${
                  touchRun
                    ? 'bg-[#d4a24c] text-[#111913] border-[#d4a24c]'
                    : 'bg-[#111a14]/85 text-[#f5f1e6] border-white/20'
                }`}
              >
                Run
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              {voiceState.enabled && voiceState.pushToTalk && (
                <button
                  type="button"
                  onPointerDown={() => onVoicePttChange(true)}
                  onPointerUp={() => onVoicePttChange(false)}
                  onPointerLeave={() => onVoicePttChange(false)}
                  className={`w-12 h-12 rounded-full border text-[11px] font-bold ${
                    voiceState.pttPressed
                      ? 'bg-[#16a34a] border-[#86efac] text-white'
                      : 'bg-[#111a14]/85 border-[#4ade80]/50 text-[#86efac]'
                  }`}
                >
                  Talk
                </button>
              )}
              <button
                type="button"
                onClick={onTriggerInteract}
                className="w-13 h-13 rounded-full bg-[#215732] border border-[#d4a24c]/60 text-xs font-bold text-[#f5f1e6]"
              >
                Use
              </button>
              <button
                type="button"
                onClick={onTriggerVehicleToggle}
                className="w-13 h-13 rounded-full bg-[#1e3a5f] border border-[#d4a24c]/60 text-xs font-bold text-[#f5f1e6]"
              >
                Drive
              </button>
              <button
                type="button"
                onClick={onTriggerJump}
                className="w-13 h-13 rounded-full bg-[#d4a24c] text-xs font-bold text-[#111913]"
              >
                Jump
              </button>
            </div>
          </div>
        )}

        {/* Quick Emote Bar */}
        {showEmotes && !dockCollapsed && (
          <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#d4a24c]/30 bg-[#111a14]/94">
            {(['wave', 'namaste', 'dance', 'cheer', 'clap'] as EmoteType[]).map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  onEmote(em);
                  setShowEmotes(false);
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#1b2b20] hover:bg-[#274430] text-[#f5f1e6] capitalize"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {/* Collapsible Bottom Control Dock */}
        <div className="pointer-events-auto flex flex-col items-center max-w-[96vw]">
          <div className="flex items-center gap-1.5 mb-1">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              aria-label={dockCollapsed ? 'Show game menu dock' : 'Hide game menu dock'}
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-t-md border border-b-0 border-[#d4a24c]/30 bg-[#111a14]/92 text-[11px] font-medium text-[#d4a24c]"
            >
              {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{dockCollapsed ? 'Menu' : 'Hide'}</span>
            </button>
            {!dockCollapsed && (
              <button
                type="button"
                onClick={() => setShowEmotes((s) => !s)}
                className="px-2.5 py-0.5 rounded-t-md border border-b-0 border-[#d4a24c]/30 bg-[#111a14]/92 text-[11px] font-medium text-[#e5e9e4] hover:text-[#d4a24c]"
              >
                Emotes
              </button>
            )}
          </div>

          {!dockCollapsed && (
            <nav
              aria-label="Nadverse Kerala Menu"
              className="flex items-center gap-1 overflow-x-auto village-scroll max-w-[95vw] rounded-xl border border-[#d4a24c]/35 bg-[#111a14]/94 p-1.5 shadow-xl"
            >
              {dockItems.map((item) => {
                const isActive = activeModal === item.key;
                return (
                  <button
                    key={item.label}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onOpenModal(item.key);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#d4a24c] text-[#111913]'
                        : 'text-[#dfe5dd] hover:bg-[#1e3124]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
};
