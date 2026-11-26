import React from 'react';
import { Coffee, Fuel, MapPin, ShieldCheck, Wrench, X } from 'lucide-react';
import { VEHICLE_CATALOG } from '../../shared/catalog';
import { KERALA_PETROL_STATIONS } from '../../shared/keralaDistricts';
import type { HudSnapshot, PlayerSaveData } from '../../shared/types';

interface PetrolStationModalProps {
  player: PlayerSaveData;
  hud: HudSnapshot;
  stationId: string;
  onClose: () => void;
  onRefuelWithHose: (stationId: string) => void;
  onRepairVehicle: () => void;
  onBuyPitstopSnack: (item: 'chai' | 'water' | 'snacks') => void;
  onTravelStation: (x: number, z: number, name: string) => void;
}

export const PetrolStationModal: React.FC<PetrolStationModalProps> = ({
  player,
  hud,
  stationId,
  onClose,
  onRefuelWithHose,
  onRepairVehicle,
  onBuyPitstopSnack,
  onTravelStation,
}) => {
  const station = KERALA_PETROL_STATIONS.find((s) => s.id === stationId) ?? KERALA_PETROL_STATIONS[0];
  const activeVeh = hud.activeVehicle;
  const activeSpec = activeVeh ? VEHICLE_CATALOG.find((v) => v.id === activeVeh.specId) : null;
  const fuelPct =
    activeVeh && activeSpec && activeSpec.fuelCapacity > 0
      ? Math.round((activeVeh.fuel / activeSpec.fuelCapacity) * 100)
      : 100;
  const condPct = Math.round(activeVeh?.condition ?? 100);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl border border-[#3b82f6]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#3b82f6]/25 bg-[#121c29]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#2563eb] flex items-center justify-center text-white">
              <Fuel className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#f5f1e6]">{station.name}</h2>
              <p className="text-xs text-[#b8cde8] capitalize">
                {station.districtId} Highway Pitstop · Petrol/Diesel Pumps, 24x7 Mart & Service Bay
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close petrol station"
            className="p-2 rounded-lg bg-[#1c2b3d] hover:bg-[#263a52] text-[#f5f1e6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto village-scroll space-y-4">
          {/* Active Vehicle Status */}
          <div className="rounded-xl border border-white/10 bg-[#16231b] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[200px] space-y-2">
              <div className="text-xs font-bold text-[#f5f1e6]">
                {activeSpec ? `At Pump: ${activeSpec.name}` : 'No vehicle currently parked inside pump lane'}
              </div>
              {activeSpec && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] text-[#aeb8ac] mb-1">
                      <span>Fuel Tank</span>
                      <span className="font-mono-num text-[#60a5fa]">{fuelPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0a110d] overflow-hidden">
                      <div className="h-full bg-[#3b82f6] rounded-full" style={{ width: `${fuelPct}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-[#aeb8ac] mb-1">
                      <span>Vehicle Condition</span>
                      <span className="font-mono-num text-[#4ade80]">{condPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0a110d] overflow-hidden">
                      <div className="h-full bg-[#22c55e] rounded-full" style={{ width: `${condPct}%` }} />
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="font-mono-num text-sm font-bold text-[#d4a24c]">
              Balance: ₹{Math.round(player.money).toLocaleString()}
            </div>
          </div>

          {/* Pump & Service Bay Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#3b82f6]/30 bg-[#17241c] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#f5f1e6]">
                  <Fuel className="w-4 h-4 text-[#60a5fa]" /> Full Tank Petrol / Diesel Hose
                </div>
                <p className="text-[11px] text-[#9aa898] mt-1">
                  Connects the 3D station fuel hose to your active vehicle or fills your entire parked fleet to 100%.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRefuelWithHose(station.id)}
                className="w-full py-2 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-xs font-bold text-white"
              >
                Refuel to 100% — ₹120
              </button>
            </div>

            <div className="rounded-xl border border-[#22c55e]/30 bg-[#17241c] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#f5f1e6]">
                  <Wrench className="w-4 h-4 text-[#4ade80]" /> Highway Mechanic & Service Bay
                </div>
                <p className="text-[11px] text-[#9aa898] mt-1">
                  Repair bumper collision damage, align steering, and restore vehicle mechanical condition to 100%.
                </p>
              </div>
              <button
                type="button"
                onClick={onRepairVehicle}
                className="w-full py-2 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-bold text-[#f5f1e6] flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Full Repair & Wash — ₹300
              </button>
            </div>
          </div>

          {/* 24x7 Petrol Mart */}
          <div className="rounded-xl border border-white/10 bg-[#16231b] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#d4a24c] mb-2.5">
              <Coffee className="w-4 h-4" /> Highway Pitstop Convenience Mart
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onBuyPitstopSnack('chai')}
                className="rounded-lg bg-[#1d2e23] hover:bg-[#274030] p-2.5 text-left border border-white/10"
              >
                <div className="text-xs font-bold text-[#f5f1e6]">Hot Highway Chai</div>
                <div className="text-[11px] text-[#9aa898]">+30 Energy · ₹25</div>
              </button>
              <button
                type="button"
                onClick={() => onBuyPitstopSnack('water')}
                className="rounded-lg bg-[#1d2e23] hover:bg-[#274030] p-2.5 text-left border border-white/10"
              >
                <div className="text-xs font-bold text-[#f5f1e6]">Chilled Mineral Water</div>
                <div className="text-[11px] text-[#9aa898]">+50 Hydration · ₹20</div>
              </button>
              <button
                type="button"
                onClick={() => onBuyPitstopSnack('snacks')}
                className="rounded-lg bg-[#1d2e23] hover:bg-[#274030] p-2.5 text-left border border-white/10"
              >
                <div className="text-xs font-bold text-[#f5f1e6]">Banana Chips & Pazham Pori</div>
                <div className="text-[11px] text-[#9aa898]">+45 Food · ₹55</div>
              </button>
            </div>
          </div>

          {/* All Kerala Petrol Stations */}
          <div className="pt-2 border-t border-white/10">
            <h3 className="text-xs font-bold text-[#d4a24c] mb-2">
              Kerala Highway Fuel Stations ({KERALA_PETROL_STATIONS.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {KERALA_PETROL_STATIONS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    onTravelStation(st.x, st.z + 9, st.name);
                    onClose();
                  }}
                  className={`text-left rounded-lg px-3 py-2 border transition-colors flex items-center justify-between gap-2 ${
                    st.id === station.id
                      ? 'border-[#3b82f6]/60 bg-[#152233]'
                      : 'border-white/10 bg-[#16231b] hover:bg-[#1e3124]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-[#f5f1e6]">{st.name}</div>
                    <div className="text-[10px] text-[#9aa898] capitalize">{st.districtId} District</div>
                  </div>
                  <MapPin className="w-3.5 h-3.5 text-[#60a5fa] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
