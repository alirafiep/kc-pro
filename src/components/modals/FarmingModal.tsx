import React, { useState } from 'react';
import { Droplets, Shovel, Sprout, Tractor, Wheat, X } from 'lucide-react';
import { CROP_CATALOG } from '../../shared/catalog';
import type { CropId, FarmPlot, PlayerSaveData } from '../../shared/types';

interface FarmingModalProps {
  player: PlayerSaveData;
  onClose: () => void;
  onBuyFarmPlot: (plotId: string) => void;
  onPrepareSoil: (plotId: string) => void;
  onPlantCrop: (plotId: string, cropId: CropId) => void;
  onWaterPlot: (plotId: string) => void;
  onHarvestPlot: (plotId: string) => void;
  onSellAllCrops: () => void;
  onTeleportFarm: (plot: FarmPlot) => void;
  onDriveTractor: () => void;
}

export const FarmingModal: React.FC<FarmingModalProps> = ({
  player,
  onClose,
  onBuyFarmPlot,
  onPrepareSoil,
  onPlantCrop,
  onWaterPlot,
  onHarvestPlot,
  onSellAllCrops,
  onTeleportFarm,
  onDriveTractor,
}) => {
  const [selectedCrop, setSelectedCrop] = useState<CropId>('rice');

  const harvestedItems = player.inventory.filter((i) => i.category === 'crop');
  const totalCropValue = harvestedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f5f1e6]">Kerala Farming & Paddy Agriculture</h2>
            <p className="text-xs text-[#aeb8ac]">
              Prepare soil, plant rice, vegetables, fruits, coconut & mango trees, water fields, drive tractors, and sell harvests.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onDriveTractor();
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-semibold text-[#f5f1e6] flex items-center gap-1.5"
            >
              <Tractor className="w-3.5 h-3.5" /> Use Farm Tractor
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close farming menu"
              className="p-2 rounded-lg bg-[#1c2b21] hover:bg-[#2a3f31] text-[#f5f1e6]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto village-scroll space-y-5">
          {/* Seed & Sapling Selection Strip */}
          <div className="rounded-xl border border-[#d4a24c]/20 bg-[#16231b] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 className="text-sm font-bold text-[#f5f1e6]">Select Seed or Tree Sapling to Plant</h3>
              {totalCropValue > 0 && (
                <button
                  type="button"
                  onClick={onSellAllCrops}
                  className="px-3.5 py-1.5 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold"
                >
                  Sell All Harvested Crops (+₹{totalCropValue.toLocaleString()})
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
              {CROP_CATALOG.map((crop) => (
                <button
                  key={crop.id}
                  type="button"
                  onClick={() => setSelectedCrop(crop.id)}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    selectedCrop === crop.id
                      ? 'border-[#d4a24c] bg-[#213827]'
                      : 'border-white/10 bg-[#0f1913] hover:bg-[#19281e]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[#f5f1e6] truncate">{crop.name}</span>
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: crop.color }} />
                  </div>
                  <div className="text-[11px] text-[#9aa898] mt-1 font-mono-num">
                    Seed ₹{crop.seedPrice} · Sells ₹{crop.sellPrice}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Farm & Orchard Plots */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {player.farms.map((plot) => {
              const cropSpec = plot.cropId ? CROP_CATALOG.find((c) => c.id === plot.cropId) : null;
              const ready = plot.cropId !== null && plot.growth >= 0.99;

              return (
                <div
                  key={plot.id}
                  className="rounded-xl border border-[#d4a24c]/25 bg-[#17241c] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-[#f5f1e6]">{plot.name}</h4>
                      <button
                        type="button"
                        onClick={() => {
                          onTeleportFarm(plot);
                          onClose();
                        }}
                        className="text-[11px] text-[#d4a24c] hover:underline"
                      >
                        Go to Field
                      </button>
                    </div>
                    <div className="text-xs text-[#9aa898] mt-0.5">
                      {!plot.owned
                        ? `Available Land · ₹${plot.price.toLocaleString()}`
                        : cropSpec
                        ? `${cropSpec.name} · ${ready ? 'Ready to Harvest!' : `${Math.round(plot.growth * 100)}% grown`}`
                        : plot.soilPrepared
                        ? 'Soil tilled & ready for planting'
                        : 'Untilled field — prepare soil first'}
                    </div>

                    {plot.owned && (
                      <div className="mt-2.5 space-y-1.5">
                        <div>
                          <div className="flex justify-between text-[11px] text-[#aeb8ac]">
                            <span>Growth</span>
                            <span className="font-mono-num">{Math.round(plot.growth * 100)}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#0c140f] overflow-hidden">
                            <div
                              className="h-full bg-[#84cc16]"
                              style={{ width: `${Math.round(plot.growth * 100)}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-[#aeb8ac]">
                            <span>Moisture</span>
                            <span className="font-mono-num">{Math.round(plot.watered * 100)}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#0c140f] overflow-hidden">
                            <div
                              className="h-full bg-[#38bdf8]"
                              style={{ width: `${Math.round(plot.watered * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                    {!plot.owned ? (
                      <button
                        type="button"
                        onClick={() => onBuyFarmPlot(plot.id)}
                        className="w-full py-2 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold"
                      >
                        Buy Field (₹{plot.price.toLocaleString()})
                      </button>
                    ) : !plot.soilPrepared ? (
                      <button
                        type="button"
                        onClick={() => onPrepareSoil(plot.id)}
                        className="w-full py-2 rounded-lg bg-[#784826] hover:bg-[#8f572e] text-[#f5f1e6] text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Shovel className="w-3.5 h-3.5" /> Prepare Soil
                      </button>
                    ) : !plot.cropId ? (
                      <button
                        type="button"
                        onClick={() => onPlantCrop(plot.id, selectedCrop)}
                        className="w-full py-2 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-[#f5f1e6] text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Sprout className="w-3.5 h-3.5" /> Plant {CROP_CATALOG.find((c) => c.id === selectedCrop)?.name}
                      </button>
                    ) : ready ? (
                      <button
                        type="button"
                        onClick={() => onHarvestPlot(plot.id)}
                        className="w-full py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Wheat className="w-3.5 h-3.5" /> Harvest Crop
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onWaterPlot(plot.id)}
                        className="w-full py-2 rounded-lg bg-[#0369a1] hover:bg-[#0284c7] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Droplets className="w-3.5 h-3.5" /> Water Plants
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
