import React, { useEffect, useRef, useState } from 'react';
import {
  Compass,
  MapPin as PinIcon,
  Navigation,
  Plus,
  Search,
  Trash2,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ALL_TOURIST_SPOTS,
  HIGHWAY_X_SPINES,
  HIGHWAY_Z_BANDS,
  KERALA_DISTRICTS,
  KERALA_GLASS_BRIDGES,
  KERALA_HARBOURS,
  KERALA_HOSPITALS,
  KERALA_PETROL_STATIONS,
  KERALA_ROUNDABOUTS,
  getDistrictAt,
} from '../../shared/keralaDistricts';
import {
  KERALA_RAILWAY_STATIONS,
  RAIL_CORRIDOR_CENTER_X,
  RAIL_MAX_Z,
  RAIL_MIN_Z,
} from '../../shared/railway';
import { VILLAGE_LOCATIONS } from '../../shared/catalog';
import { computeRouteWaypoints } from '../../game/worldLogic';
import type { HudSnapshot, MapPin, PlayerSaveData, RemotePlayerState } from '../../shared/types';

interface MapModalProps {
  player: PlayerSaveData;
  hud: HudSnapshot;
  remotePlayers: RemotePlayerState[];
  activeRouteTarget: { x: number; z: number; label: string } | null;
  onClose: () => void;
  onSetRoute: (target: { x: number; z: number; label: string } | null) => void;
  onFastTravel: (x: number, z: number, label: string) => void;
  onAddPin: (pin: MapPin) => void;
  onRemovePin: (pinId: string) => void;
}

export const MapModal: React.FC<MapModalProps> = ({
  player,
  hud,
  remotePlayers,
  activeRouteTarget,
  onClose,
  onSetRoute,
  onFastTravel,
  onAddPin,
  onRemovePin,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(0.34);
  const [pan, setPan] = useState({ x: 0, z: 0 });
  const [search, setSearch] = useState('');
  const [pinLabel, setPinLabel] = useState('');
  const [placingPin, setPlacingPin] = useState(false);
  const [selectedLoc, setSelectedLoc] = useState<{ label: string; x: number; z: number; desc: string } | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const combinedDirectory = [
    ...KERALA_DISTRICTS.map((d) => ({
      id: `dist_${d.id}`,
      name: `${d.name} District`,
      category: d.region,
      x: d.cx,
      z: d.cz,
      description: d.tagline,
    })),
    ...ALL_TOURIST_SPOTS.map((s) => ({
      id: s.id,
      name: s.name,
      category: `${s.districtId} · ${s.kind.replace('_', ' ')}`,
      x: s.x,
      z: s.z,
      description: s.description,
    })),
    ...KERALA_HOSPITALS.map((h) => ({
      id: h.id,
      name: h.name,
      category: 'Hospital',
      x: h.x,
      z: h.z + 10,
      description: `Enterable hospital in ${h.districtId} with emergency beds & pharmacy.`,
    })),
    ...KERALA_PETROL_STATIONS.map((p) => ({
      id: p.id,
      name: p.name,
      category: 'Petrol Pump',
      x: p.x,
      z: p.z + 9,
      description: `Highway fuel & service station in ${p.districtId}.`,
    })),
    ...KERALA_RAILWAY_STATIONS.map((st) => ({
      id: st.id,
      name: `${st.name} [${st.code}]`,
      category: 'Railway Station',
      x: st.x - 10,
      z: st.z,
      description: `Enterable Kerala railway station in ${st.districtId} with live trains, ticket counter & platforms.`,
    })),
    ...VILLAGE_LOCATIONS.map((v) => ({
      id: v.id,
      name: v.name,
      category: v.category,
      x: v.x,
      z: v.z,
      description: v.description,
    })),
  ];

  const q = search.trim().toLowerCase();
  const filteredLocations = q
    ? combinedDirectory.filter(
        (l) =>
          l.name.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q)
      )
    : combinedDirectory.slice(0, 32);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2 - pan.x * zoom;
    const cy = h / 2 - pan.z * zoom;
    const toScreen = (wx: number, wz: number) => ({ x: cx + wx * zoom, y: cy + wz * zoom });

    // Background land
    ctx.fillStyle = '#193121';
    ctx.fillRect(0, 0, w, h);

    // Arabian Sea on West (x < -228)
    const seaEdge = toScreen(-228, 0).x;
    if (seaEdge > 0) {
      ctx.fillStyle = '#0e4f68';
      ctx.fillRect(0, 0, Math.min(w, seaEdge), h);
      // Golden beach coastline strip
      ctx.fillStyle = '#c9a66b';
      ctx.fillRect(seaEdge - 3, 0, 5, h);
    }

    // Western Ghats Mountains on East (x > 165)
    const ghatsEdge = toScreen(165, 0).x;
    if (ghatsEdge < w) {
      ctx.fillStyle = '#13291b';
      ctx.fillRect(Math.max(0, ghatsEdge), 0, w - Math.max(0, ghatsEdge), h);
    }

    // 14 District Zone Borders & Labels
    for (const d of KERALA_DISTRICTS) {
      const tl = toScreen(d.minX, d.minZ);
      const br = toScreen(d.maxX, d.maxZ);
      ctx.strokeStyle = 'rgba(212, 162, 76, 0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

      const center = toScreen(d.cx, d.cz);
      ctx.fillStyle = 'rgba(245, 241, 230, 0.82)';
      ctx.font = zoom < 0.9 ? '700 10px Plus Jakarta Sans, sans-serif' : '700 12px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d.name.toUpperCase(), center.x, center.y - 6);
    }
    ctx.textAlign = 'left';

    // Continuous Connected Kerala Highway Network (NH-66, MC Road, High Range & 7 E-W highways)
    ctx.strokeStyle = '#6c7378';
    ctx.lineWidth = Math.max(2.5, 5.5 * zoom);
    ctx.lineCap = 'round';
    for (const xSpine of HIGHWAY_X_SPINES) {
      const a = toScreen(xSpine, -560);
      const b = toScreen(xSpine, 560);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (const zBand of HIGHWAY_Z_BANDS) {
      const a = toScreen(-140, zBand);
      const b = toScreen(140, zBand);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Roundabouts
    for (const rb of KERALA_ROUNDABOUTS) {
      const pt = toScreen(rb.x, rb.z);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(3, 5.5 * zoom), 0, Math.PI * 2);
      ctx.fill();
    }

    // Continuous Kerala Double-Track Railway Corridor (All 14 Districts)
    const railTop = toScreen(RAIL_CORRIDOR_CENTER_X, RAIL_MIN_Z);
    const railBot = toScreen(RAIL_CORRIDOR_CENTER_X, RAIL_MAX_Z);
    ctx.strokeStyle = '#d4a24c';
    ctx.lineWidth = Math.max(2, 3.2 * zoom);
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(railTop.x, railTop.y);
    ctx.lineTo(railBot.x, railBot.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // All 14 Railway Station Markers
    for (const st of KERALA_RAILWAY_STATIONS) {
      const pt = toScreen(st.x, st.z);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 4.5);
      ctx.lineTo(pt.x + 4.5, pt.y);
      ctx.lineTo(pt.x, pt.y + 4.5);
      ctx.lineTo(pt.x - 4.5, pt.y);
      ctx.closePath();
      ctx.fill();
      if (zoom >= 0.85) {
        ctx.fillStyle = '#fef08a';
        ctx.font = '700 9px Plus Jakarta Sans, sans-serif';
        ctx.fillText(st.code, pt.x + 6, pt.y + 3);
      }
    }

    // Live Moving Kerala Trains
    if (hud.trainsSummary) {
      for (const tr of hud.trainsSummary) {
        const pt = toScreen(tr.x, tr.z);
        ctx.fillStyle = tr.id === 'train_malabar_express' ? '#2563eb' : '#ea580c';
        ctx.fillRect(pt.x - 4.5, pt.y - 8, 9, 16);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(pt.x - 4.5, pt.y - 8, 9, 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 9px Plus Jakarta Sans, sans-serif';
        ctx.fillText(tr.name.split(' ')[0], pt.x + 7, pt.y + 3);
      }
    }

    // Active GPS Navigation Route
    if (activeRouteTarget) {
      const pts = computeRouteWaypoints({ x: hud.x, z: hud.z }, activeRouteTarget);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const s = toScreen(p.x, p.z);
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Tourist Spots
    for (const spot of ALL_TOURIST_SPOTS) {
      const pt = toScreen(spot.x, spot.z);
      if (pt.x < -10 || pt.x > w + 10 || pt.y < -10 || pt.y > h + 10) continue;
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, zoom > 1.1 ? 3.8 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      if (zoom >= 1.35) {
        ctx.fillStyle = '#d1fae5';
        ctx.font = '600 10px Plus Jakarta Sans, sans-serif';
        ctx.fillText(spot.name.split(' ').slice(0, 2).join(' '), pt.x + 6, pt.y + 3);
      }
    }

    // Harbours (cyan), Glass Bridges (amber), Petrol (blue), Hospitals (red cross)
    for (const hb of KERALA_HARBOURS) {
      const pt = toScreen(hb.x, hb.z);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const gb of KERALA_GLASS_BRIDGES) {
      const pt = toScreen(gb.x, gb.z);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(pt.x - 3.5, pt.y - 3.5, 7, 7);
    }
    for (const st of KERALA_PETROL_STATIONS) {
      const pt = toScreen(st.x, st.z);
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const hsp of KERALA_HOSPITALS) {
      const pt = toScreen(hsp.x, hsp.z);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(pt.x - 4.5, pt.y - 1.5, 9, 3);
      ctx.fillRect(pt.x - 1.5, pt.y - 4.5, 3, 9);
    }

    // Player Houses
    for (const house of player.houses) {
      const pt = toScreen(house.x, house.z);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(pt.x - 4.5, pt.y - 4.5, 9, 9);
      ctx.strokeStyle = '#111913';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pt.x - 4.5, pt.y - 4.5, 9, 9);
    }

    // Custom Pins
    for (const pin of player.pins) {
      const pt = toScreen(pin.x, pin.z);
      ctx.fillStyle = pin.color || '#f43f5e';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live Online Friends (synchronized real positions across all 14 districts)
    for (const rp of remotePlayers) {
      const pt = toScreen(rp.x, rp.z);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '700 10px Plus Jakarta Sans, sans-serif';
      ctx.fillText(rp.username, pt.x + 8, pt.y + 3);
    }

    // Current Player Marker
    const me = toScreen(hud.x, hud.z);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(me.x, me.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111913';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [zoom, pan, hud.x, hud.z, hud.trainsSummary, player.houses, player.pins, remotePlayers, activeRouteTarget]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const wx = (sx - canvas.width / 2) / zoom + pan.x;
    const wz = (sy - canvas.height / 2) / zoom + pan.z;
    const dist = getDistrictAt(wx, wz);

    if (placingPin) {
      onAddPin({
        id: `pin_${Date.now()}`,
        label: pinLabel.trim() || `${dist.name} Pin`,
        x: Math.round(wx),
        z: Math.round(wz),
        color: '#f43f5e',
        category: 'custom',
      });
      setPinLabel('');
      setPlacingPin(false);
      return;
    }

    setSelectedLoc({
      label: `${dist.name} (${Math.round(wx)}, ${Math.round(wz)})`,
      x: Math.round(wx),
      z: Math.round(wz),
      desc: `${dist.region} · Click Route Guide for highway GPS or Travel Here.`,
    });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-black/70">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f5f1e6]">
              Kerala 14-District Open World Map
            </h2>
            <p className="text-xs text-[#aeb8ac]">
              All 14 districts, continuous highways, hospitals (+), petrol pumps, harbours, glass bridges & live online friends.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Kerala map"
            className="p-2 rounded-lg bg-[#1c2b21] hover:bg-[#2a3f31] text-[#f5f1e6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 flex-1 min-h-0">
          {/* Interactive Map Canvas */}
          <div className="lg:col-span-2 relative flex flex-col bg-[#0e1711] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3.6, Number((z + 0.35).toFixed(2))))}
                  aria-label="Zoom in map"
                  className="px-2.5 py-1.5 rounded-lg bg-[#1a281f] text-xs font-semibold text-[#f5f1e6] flex items-center gap-1"
                >
                  <ZoomIn className="w-3.5 h-3.5" /> In
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.28, Number((z - 0.25).toFixed(2))))}
                  aria-label="Zoom out map"
                  className="px-2.5 py-1.5 rounded-lg bg-[#1a281f] text-xs font-semibold text-[#f5f1e6] flex items-center gap-1"
                >
                  <ZoomOut className="w-3.5 h-3.5" /> Out
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(0.34);
                    setPan({ x: 0, z: 0 });
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1a281f] text-xs font-semibold text-[#aeb8ac]"
                >
                  All Kerala
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1.4);
                    setPan({ x: hud.x, z: hud.z });
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1a281f] text-xs font-semibold text-[#d4a24c] flex items-center gap-1"
                >
                  <Compass className="w-3.5 h-3.5" /> Me
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={pinLabel}
                  onChange={(e) => setPinLabel(e.target.value)}
                  placeholder="Pin label..."
                  aria-label="Custom map pin label"
                  className="rounded-lg border border-[#d4a24c]/30 bg-[#121c16] px-2.5 py-1 text-xs text-[#f5f1e6] w-32"
                />
                <button
                  type="button"
                  onClick={() => setPlacingPin((p) => !p)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                    placingPin ? 'bg-[#f43f5e] text-white' : 'bg-[#215732] text-[#f5f1e6]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" /> {placingPin ? 'Click Map' : 'Pin'}
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={640}
              height={460}
              onClick={handleCanvasClick}
              onPointerDown={(e) => {
                dragRef.current = { active: true, x: e.clientX, y: e.clientY };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current.active) return;
                const dx = e.clientX - dragRef.current.x;
                const dy = e.clientY - dragRef.current.y;
                dragRef.current.x = e.clientX;
                dragRef.current.y = e.clientY;
                if (Math.abs(dx) + Math.abs(dy) > 1) {
                  setPan((p) => ({ x: p.x - dx / zoom, z: p.z - dy / zoom }));
                }
              }}
              onPointerUp={() => {
                dragRef.current.active = false;
              }}
              className="w-full h-[320px] lg:h-full rounded-xl border border-[#d4a24c]/25 cursor-crosshair"
            />

            <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-[#aeb8ac]">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#facc15] inline-block" /> You
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8] inline-block" /> Live Friends
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4ade80] inline-block" /> Tourist Spots
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#ef4444] inline-block" /> Hospitals
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#3b82f6] inline-block" /> Petrol Pumps
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[#22d3ee] inline-block" /> Harbours
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#fbbf24] inline-block" /> Glass Bridges
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2563eb] border border-[#facc15] inline-block" /> Live Trains
              </span>
            </div>

            {selectedLoc && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#16241b] border border-[#d4a24c]/30 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#f5f1e6] truncate">{selectedLoc.label}</div>
                  <div className="text-[11px] text-[#aeb8ac] truncate">{selectedLoc.desc}</div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSetRoute({ x: selectedLoc.x, z: selectedLoc.z, label: selectedLoc.label })}
                    className="px-3 py-1.5 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold flex items-center gap-1"
                  >
                    <Navigation className="w-3.5 h-3.5" /> GPS Route
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onFastTravel(selectedLoc.x, selectedLoc.z, selectedLoc.label);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#215732] text-[#f5f1e6] text-xs font-semibold"
                  >
                    Travel Here
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Searchable Directory, Live Friends & Pins */}
          <div className="flex flex-col border-l border-[#d4a24c]/20 bg-[#121c16] p-3 overflow-y-auto village-scroll max-h-[500px] lg:max-h-full space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8a9889] absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 14 districts, Munnar, Bekal, hospital..."
                aria-label="Search Kerala locations"
                className="w-full rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] pl-8 pr-3 py-2 text-xs text-[#f5f1e6]"
              />
            </div>

            {activeRouteTarget && (
              <div className="rounded-lg border border-[#facc15]/40 bg-[#292412] p-2.5 flex items-center justify-between">
                <span className="text-xs font-medium text-[#fef08a] truncate">
                  GPS → {activeRouteTarget.label}
                </span>
                <button
                  type="button"
                  onClick={() => onSetRoute(null)}
                  className="text-xs text-[#fca5a5] underline shrink-0 ml-2"
                >
                  Clear
                </button>
              </div>
            )}

            {/* Live Kerala Trains Tracker */}
            {hud.trainsSummary && hud.trainsSummary.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-[#facc15] mb-1.5">
                  Live Kerala Trains ({hud.trainsSummary.length})
                </h3>
                <div className="space-y-1.5">
                  {hud.trainsSummary.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => {
                        setZoom(1.2);
                        setPan({ x: tr.x, z: tr.z });
                        setSelectedLoc({
                          label: `${tr.name} (${tr.speedKmh} km/h)`,
                          x: Math.round(tr.x - 10),
                          z: Math.round(tr.z),
                          desc: `Next stop: ${tr.nextStationName} · Open Trains menu to board live!`,
                        });
                      }}
                      className="w-full text-left rounded-lg bg-[#17261d] border border-[#facc15]/30 px-2.5 py-1.5 flex items-center justify-between gap-2 hover:bg-[#203628]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#f5f1e6] truncate">{tr.name}</div>
                        <div className="text-[10px] text-[#aeb8ac] truncate">
                          Next: {tr.nextStationName}
                        </div>
                      </div>
                      <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0f1913] text-[#facc15] shrink-0">
                        {tr.speedKmh} km/h
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Live Friends Tracker (True Synchronized Positions) */}
            <div>
              <h3 className="text-xs font-bold text-[#7dd3fc] mb-1.5 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Live Online Friends ({remotePlayers.length})
              </h3>
              {remotePlayers.length === 0 ? (
                <p className="text-[11px] text-[#8a9889]">
                  Invite friends to see their live GPS dots across Kerala and meet them in person.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {remotePlayers.map((rp) => {
                    const dist = getDistrictAt(rp.x, rp.z);
                    return (
                      <div
                        key={rp.id}
                        className="rounded-lg bg-[#142530] border border-[#38bdf8]/30 px-2.5 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#e0f2fe] truncate">{rp.username}</div>
                          <div className="text-[10px] text-[#93c5fd] truncate">
                            {dist.name} · {rp.action}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onFastTravel(rp.x + 2.5, rp.z + 2.5, `${rp.username}'s live location (${dist.name})`);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded bg-[#0284c7] text-white text-[11px] font-bold shrink-0"
                        >
                          Meet Live
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Saved Pins */}
            {player.pins.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-[#d4a24c] mb-1.5">Saved Pins & Houses</h3>
                <div className="space-y-1.5">
                  {player.pins.map((pin) => (
                    <div
                      key={pin.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#17241c] px-2.5 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setZoom(1.4);
                          setPan({ x: pin.x, z: pin.z });
                          setSelectedLoc({ label: pin.label, x: pin.x, z: pin.z, desc: 'Pinned Kerala location' });
                        }}
                        className="flex items-center gap-1.5 text-left text-xs text-[#f5f1e6] truncate"
                      >
                        <PinIcon className="w-3.5 h-3.5 text-[#f43f5e] shrink-0" />
                        <span className="truncate">{pin.label}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove pin ${pin.label}`}
                        onClick={() => onRemovePin(pin.id)}
                        className="text-[#94a3b8] hover:text-[#f87171]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-bold text-[#d4a24c] mb-1.5">
                Districts & Landmarks ({filteredLocations.length})
              </h3>
              <div className="space-y-1.5">
                {filteredLocations.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setZoom(1.3);
                      setPan({ x: loc.x, z: loc.z });
                      setSelectedLoc({ label: loc.name, x: loc.x, z: loc.z, desc: loc.description });
                    }}
                    className="w-full text-left rounded-lg bg-[#17241c] hover:bg-[#213327] px-3 py-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#f5f1e6] truncate">{loc.name}</span>
                      <span className="text-[10px] text-[#d4a24c] capitalize shrink-0">{loc.category}</span>
                    </div>
                    <div className="text-[11px] text-[#9aa898] truncate">{loc.description}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
