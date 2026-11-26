import React, { useState } from 'react';
import { Car, Fuel, PaintBucket, Play, ShoppingCart, X } from 'lucide-react';
import { VEHICLE_CATALOG, VEHICLE_PAINT_COLORS } from '../../shared/catalog';
import type { PlayerSaveData, VehicleCategory, VehicleSpec } from '../../shared/types';

interface VehiclesModalProps {
  player: PlayerSaveData;
  onClose: () => void;
  onBuyVehicle: (spec: VehicleSpec, paintColor: string) => void;
  onDriveVehicle: (specId: string, paintColor: string) => void;
  onRecolorOwnedVehicle: (specId: string, paintColor: string) => void;
  onRefuelAll: () => void;
}

const CATEGORIES: Array<{ key: 'all' | VehicleCategory; label: string }> = [
  { key: 'all', label: `All (${VEHICLE_CATALOG.length})` },
  { key: 'car', label: 'Cars' },
  { key: 'bike', label: 'Bikes' },
  { key: 'scooter', label: 'Scooters' },
  { key: 'bicycle', label: 'Bicycles' },
  { key: 'auto', label: 'Autos' },
  { key: 'bus', label: 'Buses' },
  { key: 'tractor', label: 'Tractors' },
  { key: 'construction', label: 'JCB & Heavy' },
  { key: 'commercial', label: 'Lorries & Vans' },
  { key: 'boat', label: 'Ships & Boats' },
];

export const VehiclesModal: React.FC<VehiclesModalProps> = ({
  player,
  onClose,
  onBuyVehicle,
  onDriveVehicle,
  onRecolorOwnedVehicle,
  onRefuelAll,
}) => {
  const [cat, setCat] = useState<'all' | VehicleCategory>('all');
  const [selectedColor, setSelectedColor] = useState<string>('');

  const filtered = VEHICLE_CATALOG.filter((v) => cat === 'all' || v.category === cat);
  const ownedMap = new Map(player.ownedVehicles.map((ov) => [ov.specId, ov]));

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f5f1e6]">
              Village Garage & Vehicle Showroom ({VEHICLE_CATALOG.length} Vehicles)
            </h2>
            <p className="text-xs text-[#aeb8ac]">
              Owned: {player.ownedVehicles.length} · Balance: ₹{Math.round(player.money).toLocaleString()} · Test-drive or buy cars, bikes, autos, buses, tractors, JCBs, and lorries.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefuelAll}
              className="px-3 py-1.5 rounded-lg bg-[#1d3b53] hover:bg-[#274f70] text-xs font-semibold text-[#e0f2fe] flex items-center gap-1.5"
            >
              <Fuel className="w-3.5 h-3.5" /> Refuel Fleet (₹150)
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close vehicles menu"
              className="p-2 rounded-lg bg-[#1c2b21] hover:bg-[#2a3f31] text-[#f5f1e6]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter & Paint Customizer Bar */}
        <div className="px-5 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#0e1711]">
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setCat(c.key)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  cat === c.key ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#c7d1c5] hover:bg-[#253a2c]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <PaintBucket className="w-3.5 h-3.5 text-[#d4a24c]" />
            <span className="text-[11px] text-[#aeb8ac]">Paint:</span>
            {VEHICLE_PAINT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Select paint color ${hex}`}
                onClick={() => setSelectedColor(hex)}
                className={`w-5 h-5 rounded-full border-2 ${
                  selectedColor === hex ? 'border-[#d4a24c] scale-110' : 'border-white/25'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {/* Vehicles Grid */}
        <div className="p-5 overflow-y-auto village-scroll grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filtered.map((spec) => {
            const owned = ownedMap.get(spec.id);
            const activePaint = selectedColor || owned?.paintColor || spec.defaultColor;
            return (
              <div
                key={spec.id}
                className="rounded-xl border border-[#d4a24c]/20 bg-[#17241c] p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#f5f1e6]">{spec.name}</div>
                      <div className="text-[11px] text-[#aeb8ac] capitalize">
                        {spec.category} · {spec.seats} seats · {Math.round(spec.topSpeed * 3.6)} km/h
                      </div>
                    </div>
                    <div
                      className="w-7 h-7 rounded-lg border border-white/20 shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: activePaint }}
                    >
                      <Car className="w-4 h-4 text-black/60" />
                    </div>
                  </div>
                  <p className="text-xs text-[#9aa898] mt-1.5 leading-relaxed">{spec.description}</p>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#aeb8ac]">
                      {spec.fuelCapacity > 0 ? `Tank: ${spec.fuelCapacity}L` : 'Pedal Powered'}
                    </span>
                    <span className="font-mono-num font-bold text-[#d4a24c]">
                      {owned ? 'Owned' : spec.price === 0 ? 'Free' : `₹${spec.price.toLocaleString()}`}
                    </span>
                  </div>

                  <div className="flex gap-1.5">
                    {owned ? (
                      <>
                        <button
                          type="button"
                          aria-label={`Spawn and drive ${spec.name}`}
                          onClick={() => {
                            if (selectedColor) onRecolorOwnedVehicle(spec.id, selectedColor);
                            onDriveVehicle(spec.id, activePaint);
                            onClose();
                          }}
                          className="flex-1 py-2 px-3 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-bold text-[#f5f1e6] flex items-center justify-center gap-1"
                        >
                          <Play className="w-3.5 h-3.5" /> Spawn & Drive
                        </button>
                        {selectedColor && selectedColor !== owned.paintColor && (
                          <button
                            type="button"
                            aria-label={`Repaint ${spec.name}`}
                            onClick={() => onRecolorOwnedVehicle(spec.id, selectedColor)}
                            className="px-2.5 py-2 rounded-lg bg-[#1d303f] text-xs font-semibold text-[#e0f2fe]"
                          >
                            Repaint
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          aria-label={`Buy ${spec.name}`}
                          onClick={() => onBuyVehicle(spec, activePaint)}
                          className="flex-1 py-2 px-3 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-xs font-bold text-[#111913] flex items-center justify-center gap-1"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" /> Buy
                        </button>
                        <button
                          type="button"
                          aria-label={`Test drive ${spec.name}`}
                          onClick={() => {
                            onDriveVehicle(spec.id, activePaint);
                            onClose();
                          }}
                          className="px-3 py-2 rounded-lg bg-[#203326] hover:bg-[#2a4533] text-xs font-semibold text-[#f5f1e6]"
                        >
                          Test Drive
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
