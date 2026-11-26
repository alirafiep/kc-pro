import React, { useState } from 'react';
import {
  Anchor,
  Compass,
  MapPin,
  Mountain,
  Navigation,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_TOURIST_SPOTS,
  KERALA_DISTRICTS,
  KERALA_GLASS_BRIDGES,
  KERALA_HARBOURS,
} from '../../shared/keralaDistricts';
import type { DistrictId, DistrictSpec, HudSnapshot, PlayerSaveData } from '../../shared/types';

interface DistrictsModalProps {
  player: PlayerSaveData;
  hud: HudSnapshot;
  onClose: () => void;
  onTravelTo: (x: number, z: number, label: string, districtId?: DistrictId) => void;
  onSetRoute: (target: { x: number; z: number; label: string }) => void;
  onBoardShip: (harbourId: string) => void;
  onStepGlassBridge: (bridgeId: string) => void;
}

type RegionFilter = 'All' | DistrictSpec['region'];

export const DistrictsModal: React.FC<DistrictsModalProps> = ({
  player,
  hud,
  onClose,
  onTravelTo,
  onSetRoute,
  onBoardShip,
  onStepGlassBridge,
}) => {
  const [section, setSection] = useState<'districts' | 'harbours' | 'bridges'>('districts');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('All');
  const [search, setSearch] = useState('');
  const [selectedDistrictId, setSelectedDistrictId] = useState<DistrictId>(hud.districtId || 'thrissur');

  const discovered = new Set(player.discoveredSpots ?? []);

  const filteredDistricts = KERALA_DISTRICTS.filter((d) => {
    if (regionFilter !== 'All' && d.region !== regionFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      d.tagline.toLowerCase().includes(q) ||
      d.spots.some((s) => s.name.toLowerCase().includes(q))
    );
  });

  const activeDistrict =
    filteredDistricts.find((d) => d.id === selectedDistrictId) ??
    KERALA_DISTRICTS.find((d) => d.id === selectedDistrictId) ??
    KERALA_DISTRICTS[0];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-black/70">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f5f1e6]">
              Explore Kerala — All 14 Districts & Iconic Destinations
            </h2>
            <p className="text-xs text-[#aeb8ac]">
              Currently in <span className="text-[#d4a24c] font-semibold">{hud.districtName}</span> · Discovered{' '}
              <span className="font-mono-num text-[#86efac]">
                {discovered.size}/{ALL_TOURIST_SPOTS.length}
              </span>{' '}
              Tourist Landmarks
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close districts travel guide"
            className="p-2 rounded-lg bg-[#1c2b21] hover:bg-[#2a3f31] text-[#f5f1e6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#0e1711]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSection('districts')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                section === 'districts' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" /> All 14 Districts ({KERALA_DISTRICTS.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('harbours')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                section === 'harbours' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
              }`}
            >
              <Anchor className="w-3.5 h-3.5" /> Walkable Ships & Harbours ({KERALA_HARBOURS.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('bridges')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                section === 'bridges' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
              }`}
            >
              <Mountain className="w-3.5 h-3.5" /> Glass Bridges & Skywalks ({KERALA_GLASS_BRIDGES.length})
            </button>
          </div>

          {section === 'districts' && (
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#8a9889] absolute left-2.5 top-2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Munnar, Kovalam, Bekal..."
                aria-label="Search Kerala districts and landmarks"
                className="w-full rounded-lg border border-[#d4a24c]/30 bg-[#121c16] pl-8 pr-2.5 py-1.5 text-xs text-[#f5f1e6]"
              />
            </div>
          )}
        </div>

        {/* Body */}
        {section === 'districts' && (
          <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0">
            {/* Left List: 14 Districts */}
            <div className="md:col-span-5 border-r border-[#d4a24c]/20 bg-[#0f1913] p-3 overflow-y-auto village-scroll space-y-2">
              <div className="flex flex-wrap gap-1 mb-2">
                {(['All', 'South Kerala', 'Central Kerala', 'High Ranges', 'North Malabar'] as RegionFilter[]).map(
                  (reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => setRegionFilter(reg)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold ${
                        regionFilter === reg
                          ? 'bg-[#215732] text-[#f5f1e6] border border-[#d4a24c]/60'
                          : 'bg-[#17241c] text-[#9aa898]'
                      }`}
                    >
                      {reg}
                    </button>
                  )
                )}
              </div>

              {filteredDistricts.map((dist, idx) => {
                const isSelected = dist.id === activeDistrict.id;
                const isHere = dist.id === hud.districtId;
                const foundCount = dist.spots.filter((s) => discovered.has(s.id)).length;
                return (
                  <button
                    key={dist.id}
                    type="button"
                    onClick={() => setSelectedDistrictId(dist.id)}
                    className={`w-full text-left rounded-xl p-3 border transition-colors ${
                      isSelected
                        ? 'border-[#d4a24c] bg-[#1a2d21]'
                        : 'border-white/10 bg-[#15211a] hover:bg-[#1a2920]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: dist.accentColor }}
                        />
                        <span className="text-xs font-bold text-[#f5f1e6] truncate">
                          {idx + 1}. {dist.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isHere && (
                          <span className="px-1.5 py-0.5 rounded bg-[#d4a24c] text-[#111913] text-[10px] font-bold">
                            HERE
                          </span>
                        )}
                        <span className="font-mono-num text-[10px] text-[#9aa898]">
                          {foundCount}/{dist.spots.length}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] text-[#9aa898] mt-1 truncate">{dist.malayalamTag}</div>
                  </button>
                );
              })}
            </div>

            {/* Right Detail Panel */}
            <div className="md:col-span-7 p-4 sm:p-5 overflow-y-auto village-scroll space-y-4">
              <div className="rounded-xl border border-[#d4a24c]/30 bg-[#16241b] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] uppercase tracking-wider text-[#d4a24c] font-semibold">
                    {activeDistrict.region} · {activeDistrict.biome}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#f5f1e6] mt-0.5">{activeDistrict.name}</h3>
                  <p className="text-xs text-[#b5c2b4] mt-1">{activeDistrict.tagline}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSetRoute({ x: activeDistrict.cx, z: activeDistrict.cz, label: `${activeDistrict.name} Center` });
                      onClose();
                    }}
                    className="px-3 py-2 rounded-lg bg-[#1d3225] border border-[#d4a24c]/40 text-xs font-semibold text-[#f5f1e6] flex items-center gap-1.5"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#d4a24c]" /> GPS Route
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTravelTo(activeDistrict.cx, activeDistrict.cz, activeDistrict.name, activeDistrict.id);
                      onClose();
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-xs font-bold flex items-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5" /> Travel to {activeDistrict.name}
                  </button>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-[#d4a24c] mb-2.5 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Tourist Destinations in {activeDistrict.name} (
                  {activeDistrict.spots.length})
                </h4>
                <div className="space-y-2.5">
                  {activeDistrict.spots.map((spot) => {
                    const isFound = discovered.has(spot.id);
                    return (
                      <div
                        key={spot.id}
                        className="rounded-xl border border-white/10 bg-[#17241c] p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#f5f1e6]">{spot.name}</span>
                            <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#0e1711] text-[#d4a24c]">
                              {spot.kind.replace('_', ' ')}
                            </span>
                            {isFound && (
                              <span className="text-[10px] font-semibold text-[#86efac]">Visited</span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#9aa898] mt-1">{spot.description}</p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onSetRoute({ x: spot.x, z: spot.z, label: spot.name });
                              onClose();
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1d2e23] text-xs font-semibold text-[#d4a24c]"
                          >
                            Route
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onTravelTo(spot.x, spot.z + 10, spot.name, spot.districtId);
                              onClose();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-semibold text-[#f5f1e6]"
                          >
                            Visit Now
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {section === 'harbours' && (
          <div className="p-5 overflow-y-auto village-scroll flex-1">
            <p className="text-xs text-[#aeb8ac] mb-4">
              Board full walk-in Kerala ships, royal Alappuzha houseboats, and coastal fishing vessels directly on the deck, or spawn and sail your own boats from the Vehicles Garage.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {KERALA_HARBOURS.map((hb) => (
                <div
                  key={hb.id}
                  className="rounded-xl border border-[#38bdf8]/30 bg-[#152429] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#7dd3fc] font-semibold">
                      {hb.districtId} · {hb.vesselType.replace('_', ' ')}
                    </div>
                    <h3 className="text-sm font-bold text-[#f5f1e6] mt-0.5">{hb.vesselName}</h3>
                    <p className="text-xs text-[#b6cbd3] mt-1">{hb.name}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onBoardShip(hb.id);
                        onClose();
                      }}
                      className="flex-1 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-xs font-bold text-white"
                    >
                      Board & Walk On Deck
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTravelTo(hb.x + 12, hb.z, hb.name, hb.districtId);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1d2e23] text-xs font-semibold text-[#f5f1e6]"
                    >
                      Harbour Jetty
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'bridges' && (
          <div className="p-5 overflow-y-auto village-scroll flex-1">
            <p className="text-xs text-[#aeb8ac] mb-4">
              Walk across Kerala’s iconic elevated mountain glass bridges, Vagamon cantilever skywalk, and Malampuzha suspension bridge with clear views of the valleys below.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {KERALA_GLASS_BRIDGES.map((gb) => (
                <div
                  key={gb.id}
                  className="rounded-xl border border-[#d4a24c]/30 bg-[#17241c] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#d4a24c] font-semibold">
                      {gb.districtId} · {gb.kind.replace('_', ' ')} · Deck +{gb.deckY}m
                    </div>
                    <h3 className="text-sm font-bold text-[#f5f1e6] mt-0.5">{gb.name}</h3>
                    <p className="text-xs text-[#9aa898] mt-1">
                      Span {gb.length}m · Transparent tempered-glass deck with steel cable arches.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onStepGlassBridge(gb.id);
                        onClose();
                      }}
                      className="flex-1 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-xs font-bold text-[#111913]"
                    >
                      Walk on Glass Bridge
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetRoute({ x: gb.x, z: gb.z, label: gb.name });
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1d2e23] text-xs font-semibold text-[#f5f1e6]"
                    >
                      GPS Route
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
