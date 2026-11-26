import React, { useState } from 'react';
import { Briefcase, Coins, PackagePlus, ShoppingBag, Store, X } from 'lucide-react';
import { SHOP_CATALOG_ITEMS, SHOP_LOCATIONS } from '../../shared/catalog';
import type { PlayerSaveData, ShopCatalogItem, ShopLocation, ShopType } from '../../shared/types';

interface ShopModalProps {
  player: PlayerSaveData;
  initialShopType?: ShopType;
  onClose: () => void;
  onBuyItem: (item: ShopCatalogItem) => void;
  onSellInventoryItem: (itemId: string) => void;
  onBuyBusiness: (shop: ShopLocation) => void;
  onRestockBusiness: (shopId: string) => void;
  onSetBusinessPrice: (shopId: string, multiplier: number) => void;
  onCollectEarnings: (shopId: string) => void;
  onOpenVehicles: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  player,
  initialShopType = 'tea_shop',
  onClose,
  onBuyItem,
  onSellInventoryItem,
  onBuyBusiness,
  onRestockBusiness,
  onSetBusinessPrice,
  onCollectEarnings,
  onOpenVehicles,
}) => {
  const [tab, setTab] = useState<'market' | 'businesses' | 'sell'>('market');
  const [activeShopType, setActiveShopType] = useState<ShopType>(initialShopType);

  const items = SHOP_CATALOG_ITEMS.filter((i) => i.shopType === activeShopType);
  const ownedBizMap = new Map(player.businesses.map((b) => [b.shopId, b]));

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f5f1e6]">Nadverse Village Shops & Business Ownership</h2>
            <p className="text-xs text-[#aeb8ac]">
              Balance: ₹{Math.round(player.money).toLocaleString()} · Buy essentials, trade harvests, or own and operate any of the 9 village businesses.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shop menu"
            className="p-2 rounded-lg bg-[#1c2b21] hover:bg-[#2a3f31] text-[#f5f1e6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 py-2.5 border-b border-white/10 flex items-center gap-2 bg-[#0e1711]">
          <button
            type="button"
            onClick={() => setTab('market')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'market' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" /> Village Shops (Buy)
          </button>
          <button
            type="button"
            onClick={() => setTab('businesses')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'businesses' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" /> Own & Manage Businesses ({player.businesses.length}/9)
          </button>
          <button
            type="button"
            onClick={() => setTab('sell')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'sell' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <Coins className="w-3.5 h-3.5" /> Sell & Trade Items
          </button>
        </div>

        <div className="p-5 overflow-y-auto village-scroll flex-1">
          {tab === 'market' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {SHOP_LOCATIONS.map((shop) => (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => setActiveShopType(shop.type)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      activeShopType === shop.type
                        ? 'bg-[#215732] text-[#f5f1e6] border border-[#d4a24c]'
                        : 'bg-[#17241c] text-[#b9c4b7] hover:bg-[#223428]'
                    }`}
                  >
                    {shop.name.split('(')[0].trim()}
                  </button>
                ))}
              </div>

              {activeShopType === 'dealership' ? (
                <div className="rounded-xl border border-[#d4a24c]/30 bg-[#17241c] p-6 text-center space-y-3">
                  <Store className="w-8 h-8 text-[#d4a24c] mx-auto" />
                  <h3 className="text-base font-bold text-[#f5f1e6]">Green Valley Vehicle Dealership</h3>
                  <p className="text-xs text-[#aeb8ac] max-w-md mx-auto">
                    Browse all 32 cars, bikes, scooters, auto rickshaws, KSRTC buses, tractors, JCB excavators, and lorries in our showroom.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenVehicles}
                    className="px-5 py-2.5 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold"
                  >
                    Open Full 32-Vehicle Showroom
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#d4a24c]/20 bg-[#17241c] p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#f5f1e6]">{item.name}</span>
                          <span className="font-mono-num text-xs font-bold text-[#d4a24c]">₹{item.price}</span>
                        </div>
                        <p className="text-xs text-[#9aa898] mt-1">{item.description}</p>
                        {(item.hungerRestore || item.energyRestore || item.hydrationRestore) && (
                          <div className="mt-1.5 text-[11px] text-[#86efac]">
                            {item.hungerRestore ? `+${item.hungerRestore} Food ` : ''}
                            {item.hydrationRestore ? `+${item.hydrationRestore} Water ` : ''}
                            {item.energyRestore ? `+${item.energyRestore} Energy` : ''}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onBuyItem(item)}
                        className="w-full py-2 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-semibold text-[#f5f1e6]"
                      >
                        Buy for ₹{item.price}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'businesses' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {SHOP_LOCATIONS.map((shop) => {
                const biz = ownedBizMap.get(shop.id);
                return (
                  <div
                    key={shop.id}
                    className="rounded-xl border border-[#d4a24c]/25 bg-[#17241c] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#f5f1e6]">{shop.name}</div>
                      <div className="text-[11px] text-[#9aa898] mt-0.5">{shop.description}</div>
                    </div>

                    {biz ? (
                      <div className="space-y-2.5 pt-2 border-t border-white/10">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#aeb8ac]">Stock</span>
                          <span className="font-mono-num text-[#f5f1e6]">{biz.stock} / {biz.maxStock}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-[#aeb8ac]">Pending Revenue</span>
                          <span className="font-mono-num font-bold text-[#4ade80]">
                            ₹{Math.round(biz.pendingEarnings).toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <label className="flex justify-between text-[11px] text-[#aeb8ac] mb-1">
                            <span>Price Markup</span>
                            <span className="font-mono-num">{Math.round(biz.priceMultiplier * 100)}%</span>
                          </label>
                          <input
                            type="range"
                            min={0.8}
                            max={1.5}
                            step={0.1}
                            value={biz.priceMultiplier}
                            onChange={(e) => onSetBusinessPrice(shop.id, Number(e.target.value))}
                            className="w-full accent-[#d4a24c]"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => onRestockBusiness(shop.id)}
                            className="flex-1 py-1.5 rounded-lg bg-[#1d3b53] text-xs font-semibold text-[#e0f2fe] flex items-center justify-center gap-1"
                          >
                            <PackagePlus className="w-3.5 h-3.5" /> Restock (₹600)
                          </button>
                          <button
                            type="button"
                            onClick={() => onCollectEarnings(shop.id)}
                            disabled={biz.pendingEarnings <= 0}
                            className="flex-1 py-1.5 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold disabled:opacity-40"
                          >
                            Collect
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onBuyBusiness(shop)}
                        className="w-full py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-xs font-bold"
                      >
                        Buy Business (₹{shop.buyPrice.toLocaleString()})
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'sell' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {player.inventory.length === 0 ? (
                <p className="text-xs text-[#9aa898]">Your backpack is empty. Harvest crops, catch fish, or buy goods to trade.</p>
              ) : (
                player.inventory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-white/10 bg-[#17241c] p-3.5 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-[#f5f1e6]">{item.name}</div>
                      <div className="text-[11px] text-[#9aa898] font-mono-num">
                        Qty: {item.quantity} · Sells ₹{Math.round(item.price * 0.85)} each
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSellInventoryItem(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold shrink-0"
                    >
                      Sell 1
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
