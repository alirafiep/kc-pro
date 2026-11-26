import React, { useState } from 'react';
import { Bed, DoorOpen, Home, MapPin, Monitor, PaintBucket, Plus, Sofa, Tv, Utensils, X } from 'lucide-react';
import { WALL_COLOR_OPTIONS } from '../../shared/catalog';
import type { HouseData, PlayerSaveData } from '../../shared/types';

interface HouseModalProps {
  player: PlayerSaveData;
  onClose: () => void;
  onEnterHouse: (house: HouseData, room?: 'living' | 'bedroom' | 'kitchen' | 'bathroom') => void;
  onToggleDoor: (houseId: string) => void;
  onChangeWallColor: (houseId: string, color: string) => void;
  onUpgradeHouse: (houseId: string) => void;
  onHouseActivity: (activity: 'sleep' | 'cook' | 'sit' | 'tv' | 'computer', house: HouseData) => void;
  onBuyLand: (landId: string) => void;
  onBuildHouseOnLand: (landId: string) => void;
  onPinHouse: (house: HouseData) => void;
  onStoreItem: (houseId: string, itemId: string) => void;
  onRetrieveItem: (houseId: string, itemId: string) => void;
}

export const HouseModal: React.FC<HouseModalProps> = ({
  player,
  onClose,
  onEnterHouse,
  onToggleDoor,
  onChangeWallColor,
  onUpgradeHouse,
  onHouseActivity,
  onBuyLand,
  onBuildHouseOnLand,
  onPinHouse,
  onStoreItem,
  onRetrieveItem,
}) => {
  const [selectedHouseId, setSelectedHouseId] = useState(player.houses[0]?.id ?? '');
  const house = player.houses.find((h) => h.id === selectedHouseId) ?? player.houses[0];

  const upgradeCost = house ? (house.tier === 1 ? 12000 : house.tier === 2 ? 25000 : 0) : 0;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f5f1e6]">My House & Village Real Estate</h2>
            <p className="text-xs text-[#aeb8ac]">
              Walk every room, sleep, cook, watch TV, decorate walls, store items, upgrade, or buy land & build extra houses.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close house menu"
            className="p-2 rounded-lg bg-[#1c2b21] hover:bg-[#2a3f31] text-[#f5f1e6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto village-scroll space-y-5">
          {/* Owned Houses Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {player.houses.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setSelectedHouseId(h.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                  house?.id === h.id
                    ? 'bg-[#d4a24c] text-[#111913] border-[#d4a24c]'
                    : 'bg-[#19261d] text-[#f5f1e6] border-white/15'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>{h.name} (Tier {h.tier})</span>
              </button>
            ))}
          </div>

          {house && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Rooms & Daily Life Inside House */}
              <div className="rounded-xl border border-[#d4a24c]/20 bg-[#16231b] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#f5f1e6]">Rooms & Home Activities</h3>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleDoor(house.id)}
                      className="px-2.5 py-1 rounded-md bg-[#203427] text-xs font-semibold text-[#f5f1e6] flex items-center gap-1"
                    >
                      <DoorOpen className="w-3.5 h-3.5" /> {house.doorOpen ? 'Close Door' : 'Open Door'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPinHouse(house)}
                      className="px-2.5 py-1 rounded-md bg-[#203427] text-xs font-semibold text-[#d4a24c] flex items-center gap-1"
                    >
                      <MapPin className="w-3.5 h-3.5" /> Pin on Map
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['living', 'Living Room'],
                      ['bedroom', 'Bedroom'],
                      ['kitchen', 'Kitchen'],
                      ['bathroom', 'Bathroom'],
                    ] as const
                  ).map(([roomKey, label]) => (
                    <button
                      key={roomKey}
                      type="button"
                      onClick={() => {
                        onEnterHouse(house, roomKey);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-semibold text-[#f5f1e6]"
                    >
                      Walk Into {label}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onHouseActivity('sleep', house);
                      onClose();
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1d303f] hover:bg-[#264257] text-xs font-semibold text-[#e0f2fe]"
                  >
                    <Bed className="w-3.5 h-3.5" /> Sleep in Bed
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onHouseActivity('cook', house);
                      onClose();
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#422a18] hover:bg-[#593920] text-xs font-semibold text-[#fef3c7]"
                  >
                    <Utensils className="w-3.5 h-3.5" /> Cook Meal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onHouseActivity('sit', house);
                      onClose();
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1e2d23] hover:bg-[#283d2f] text-xs font-semibold text-[#f5f1e6]"
                  >
                    <Sofa className="w-3.5 h-3.5" /> Sit on Sofa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onHouseActivity('tv', house);
                      onClose();
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1e2d23] hover:bg-[#283d2f] text-xs font-semibold text-[#f5f1e6]"
                  >
                    <Tv className="w-3.5 h-3.5" /> Watch TV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onHouseActivity('computer', house);
                      onClose();
                    }}
                    className="col-span-2 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#1e2d23] hover:bg-[#283d2f] text-xs font-semibold text-[#f5f1e6]"
                  >
                    <Monitor className="w-3.5 h-3.5" /> Use Study Computer (Village Network)
                  </button>
                </div>
              </div>

              {/* Decorate Walls, Upgrade & Chest Storage */}
              <div className="rounded-xl border border-[#d4a24c]/20 bg-[#16231b] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#f5f1e6] flex items-center gap-1.5">
                    <PaintBucket className="w-4 h-4 text-[#d4a24c]" /> Decorate & Upgrade
                  </h3>
                  {upgradeCost > 0 ? (
                    <button
                      type="button"
                      onClick={() => onUpgradeHouse(house.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold"
                    >
                      Upgrade to Tier {house.tier + 1} (₹{upgradeCost.toLocaleString()})
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-[#4ade80]">Max Nalukettu Mansion</span>
                  )}
                </div>

                <div>
                  <div className="text-xs text-[#aeb8ac] mb-2">Exterior & Interior Wall Paint</div>
                  <div className="grid grid-cols-4 gap-2">
                    {WALL_COLOR_OPTIONS.map((opt) => (
                      <button
                        key={opt.hex}
                        type="button"
                        onClick={() => onChangeWallColor(house.id, opt.hex)}
                        className={`p-1.5 rounded-lg border text-left ${
                          house.wallColor === opt.hex
                            ? 'border-[#d4a24c] bg-[#24362a]'
                            : 'border-white/10 bg-[#101a14]'
                        }`}
                      >
                        <div className="w-full h-4 rounded mb-1" style={{ backgroundColor: opt.hex }} />
                        <div className="text-[10px] text-[#e5e9e4] truncate">{opt.name}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Home Storage Chest */}
                <div className="pt-2 border-t border-white/10">
                  <div className="text-xs font-semibold text-[#d4a24c] mb-1.5">
                    Home Teak Storage Chest ({house.storage.length} types)
                  </div>
                  <div className="grid grid-cols-2 gap-2 max-h-28 overflow-y-auto village-scroll">
                    {house.storage.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onRetrieveItem(house.id, item.id)}
                        className="px-2.5 py-1.5 rounded bg-[#101a14] hover:bg-[#203326] text-left text-[11px] text-[#f5f1e6]"
                      >
                        Take {item.name} ({item.quantity})
                      </button>
                    ))}
                    {player.inventory.slice(0, 4).map((inv) => (
                      <button
                        key={`store_${inv.id}`}
                        type="button"
                        onClick={() => onStoreItem(house.id, inv.id)}
                        className="px-2.5 py-1.5 rounded bg-[#1c2e22] hover:bg-[#274430] text-left text-[11px] text-[#cbd5e1]"
                      >
                        Store {inv.name} ({inv.quantity})
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Buy Village Land & Build Additional Houses */}
          <div className="rounded-xl border border-[#d4a24c]/20 bg-[#16231b] p-4">
            <h3 className="text-sm font-bold text-[#f5f1e6] mb-2">Buy Land & Build Additional Houses</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {player.landPlots.map((plot) => (
                <div key={plot.id} className="rounded-lg bg-[#101a14] border border-white/10 p-3 flex flex-col justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#f5f1e6]">{plot.name}</div>
                    <div className="text-[11px] text-[#9aa898]">
                      Location ({plot.x}, {plot.z}) · {plot.hasHouse ? 'House Built' : plot.owned ? 'Owned Land' : `₹${plot.price.toLocaleString()}`}
                    </div>
                  </div>
                  {!plot.owned ? (
                    <button
                      type="button"
                      onClick={() => onBuyLand(plot.id)}
                      className="w-full py-1.5 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold"
                    >
                      Buy Land (₹{plot.price.toLocaleString()})
                    </button>
                  ) : !plot.hasHouse ? (
                    <button
                      type="button"
                      onClick={() => onBuildHouseOnLand(plot.id)}
                      className="w-full py-1.5 rounded-lg bg-[#215732] text-[#f5f1e6] text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Build House (₹10,000)
                    </button>
                  ) : (
                    <span className="text-xs text-[#4ade80] font-semibold">Completed & Added to My Houses</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
