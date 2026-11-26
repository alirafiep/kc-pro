import React, { useState } from 'react';
import { Camera, CloudRain, Play, Save, Sun, User, Utensils, Volume2, X } from 'lucide-react';
import { VILLAGE_LOCATIONS } from '../../shared/catalog';
import type {
  CharacterAppearance,
  GameSettings,
  HudSnapshot,
  PlayerSaveData,
  SeasonType,
  WeatherType,
} from '../../shared/types';

/* ================= INVENTORY & PHOTO GALLERY MODAL ================= */
interface InventoryModalProps {
  player: PlayerSaveData;
  onClose: () => void;
  onUseItem: (itemId: string) => void;
  onCapturePhoto: () => void;
  onTravelFavorite: (x: number, z: number, name: string) => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  player,
  onClose,
  onUseItem,
  onCapturePhoto,
  onTravelFavorite,
}) => {
  const [tab, setTab] = useState<'items' | 'photos' | 'favorites'>('items');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-4xl max-h-[85vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f5f1e6]">Backpack, Travel Photos & Favorites</h2>
            <p className="text-xs text-[#aeb8ac]">Eat meals, drink water, use tools, and browse village photographs.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close inventory" className="p-2 rounded-lg bg-[#1c2b21] text-[#f5f1e6]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-white/10 flex items-center gap-2 bg-[#0e1711]">
          <button
            type="button"
            onClick={() => setTab('items')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${tab === 'items' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'}`}
          >
            Inventory ({player.inventory.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('photos')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${tab === 'photos' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'}`}
          >
            Photographs ({player.photos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('favorites')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${tab === 'favorites' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'}`}
          >
            Favorite Places ({player.favorites.length})
          </button>
        </div>

        <div className="p-5 overflow-y-auto village-scroll flex-1">
          {tab === 'items' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {player.inventory.map((item) => (
                <div key={item.id} className="rounded-xl border border-white/10 bg-[#17241c] p-3.5 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-[#f5f1e6]">{item.name}</span>
                      <span className="font-mono-num text-xs text-[#d4a24c]">x{item.quantity}</span>
                    </div>
                    <div className="text-[11px] text-[#9aa898] capitalize mt-0.5">{item.category}</div>
                  </div>
                  {(item.category === 'food' ||
                    item.category === 'drink' ||
                    item.category === 'tool' ||
                    item.category === 'medicine') && (
                    <button
                      type="button"
                      onClick={() => onUseItem(item.id)}
                      className="w-full py-1.5 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-semibold text-[#f5f1e6] flex items-center justify-center gap-1"
                    >
                      <Utensils className="w-3.5 h-3.5" />
                      {item.category === 'drink'
                        ? 'Drink'
                        : item.category === 'food'
                        ? 'Eat Meal'
                        : item.category === 'medicine'
                        ? `Use Medicine (+${item.healthRestore ?? 40} HP)`
                        : 'Use Tool'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'photos' && (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs text-[#aeb8ac]">Capture memories across hills, rivers, festivals, and farms.</span>
                <button
                  type="button"
                  onClick={onCapturePhoto}
                  className="px-3.5 py-1.5 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" /> Snap Photo Now
                </button>
              </div>
              {player.photos.length === 0 ? (
                <p className="text-xs text-[#9aa898]">No photos taken yet. Click the camera button on your HUD or above!</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {player.photos.map((ph) => (
                    <div key={ph.id} className="rounded-xl overflow-hidden border border-[#d4a24c]/25 bg-[#0e1711]">
                      <img src={ph.dataUrl} alt={ph.title} className="w-full h-40 object-cover" />
                      <div className="px-3 py-2 flex justify-between text-xs">
                        <span className="font-semibold text-[#f5f1e6]">{ph.locationName}</span>
                        <span className="text-[#9aa898]">{new Date(ph.timestamp).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'favorites' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {VILLAGE_LOCATIONS.filter((l) => player.favorites.includes(l.id)).map((loc) => (
                <div key={loc.id} className="rounded-xl border border-white/10 bg-[#17241c] p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-[#f5f1e6]">{loc.name}</div>
                    <div className="text-[11px] text-[#9aa898]">{loc.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onTravelFavorite(loc.x, loc.z, loc.name);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#215732] text-xs font-semibold text-[#f5f1e6] shrink-0"
                  >
                    Visit
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ================= PROFILE & CHARACTER CUSTOMIZER MODAL ================= */
interface ProfileModalProps {
  player: PlayerSaveData;
  onClose: () => void;
  onUpdateAppearance: (appearance: CharacterAppearance) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ player, onClose, onUpdateAppearance }) => {
  const [draft, setDraft] = useState<CharacterAppearance>({ ...player.appearance });
  const draftRef = React.useRef<CharacterAppearance>({ ...player.appearance });

  const update = (patch: Partial<CharacterAppearance>) => {
    const next = { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraft(next);
    onUpdateAppearance(next);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full border-2 border-[#d4a24c] flex items-center justify-center text-[#f5f1e6] font-bold"
              style={{ backgroundColor: draft.avatarBadge }}
            >
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#f5f1e6]">{player.username} — Character Profile</h2>
              <p className="text-xs text-[#aeb8ac]">
                Houses: {player.houses.length} · Vehicles: {player.ownedVehicles.length} · Businesses: {player.businesses.length} · ₹{Math.round(player.money).toLocaleString()}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close profile" className="p-2 rounded-lg bg-[#1c2b21] text-[#f5f1e6]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto village-scroll grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3 rounded-xl bg-[#16231b] border border-white/10 p-4">
            <h3 className="text-xs font-bold text-[#d4a24c]">Body, Hair & Face</h3>
            <div>
              <div className="text-xs text-[#aeb8ac] mb-1.5">Gender</div>
              <div className="grid grid-cols-2 gap-2">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => update({ gender: g })}
                    className={`py-2 rounded-lg text-xs font-semibold capitalize ${draft.gender === g ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#0f1913] text-[#f5f1e6]'}`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1.5">Hair Style</div>
              <div className="flex flex-wrap gap-1.5">
                {(['short', 'long', 'bun', 'curly', 'ponytail'] as const).map((hs) => (
                  <button
                    key={hs}
                    type="button"
                    onClick={() => update({ hairStyle: hs })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${draft.hairStyle === hs ? 'bg-[#215732] text-[#f5f1e6] border border-[#d4a24c]' : 'bg-[#0f1913] text-[#aeb8ac]'}`}
                  >
                    {hs}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1.5">Skin Tone</div>
              <div className="flex gap-2">
                {['#e0ac84', '#c68a5e', '#b97e56', '#965f3d', '#6d4329'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Skin tone ${c}`}
                    onClick={() => update({ skinTone: c })}
                    className={`w-7 h-7 rounded-full border-2 ${draft.skinTone === c ? 'border-[#d4a24c]' : 'border-white/20'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1.5">Hair Color</div>
              <div className="flex gap-2">
                {['#181412', '#3b2416', '#6b4226', '#9ca3af'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Hair color ${c}`}
                    onClick={() => update({ hairColor: c })}
                    className={`w-7 h-7 rounded-full border-2 ${draft.hairColor === c ? 'border-[#d4a24c]' : 'border-white/20'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl bg-[#16231b] border border-white/10 p-4">
            <h3 className="text-xs font-bold text-[#d4a24c]">Clothing & Accessories Wardrobe</h3>
            <div>
              <div className="text-xs text-[#aeb8ac] mb-1.5">Outfit Style</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['shirt_trousers', 'Shirt & Trousers'],
                    ['tshirt_jeans', 'T-Shirt & Jeans'],
                    ['jacket_jeans', 'Jacket & Jeans'],
                    ['mundu_shirt', 'Kasavu Mundu & Shirt'],
                    ['kasavu_saree', 'Kerala Kasavu Saree'],
                    ['kurta', 'Handloom Kurta'],
                    ['casual', 'Village Casual'],
                    ['farmer', 'Paddy Farmer'],
                  ] as const
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => update({ outfitStyle: st })}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${draft.outfitStyle === st ? 'bg-[#215732] text-[#f5f1e6] border border-[#d4a24c]' : 'bg-[#0f1913] text-[#aeb8ac]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1.5">Shirt / Top / Jacket Color</div>
              <div className="flex flex-wrap gap-2">
                {['#f2ece1', '#1f5633', '#b84b2c', '#1e40af', '#d4a24c', '#881337', '#0f766e', '#1f2937'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Top color ${c}`}
                    onClick={() => update({ shirtColor: c, jacketColor: c })}
                    className={`w-6 h-6 rounded-full border-2 ${draft.shirtColor === c ? 'border-[#d4a24c]' : 'border-white/20'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1.5">Jeans / Trousers / Mundu Color</div>
              <div className="flex flex-wrap gap-2">
                {['#1e3a8a', '#262626', '#e8dfc9', '#f5f1e6', '#78350f', '#14532d'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Bottom color ${c}`}
                    onClick={() => update({ bottomColor: c })}
                    className={`w-6 h-6 rounded-full border-2 ${draft.bottomColor === c ? 'border-[#d4a24c]' : 'border-white/20'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1.5">Shoes Color</div>
              <div className="flex flex-wrap gap-2">
                {['#262626', '#7c2d12', '#f8fafc', '#1e3a8a', '#b91c1c'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Shoe color ${c}`}
                    onClick={() => update({ shoeColor: c })}
                    className={`w-6 h-6 rounded-full border-2 ${(draft.shoeColor ?? '#262626') === c ? 'border-[#d4a24c]' : 'border-white/20'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10">
              <div>
                <div className="text-xs text-[#aeb8ac] mb-1">Cap / Sunhat</div>
                <div className="grid grid-cols-3 gap-1">
                  {(['none', 'cap', 'sunhat'] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => update({ hat: h })}
                      className={`py-1 rounded text-[11px] font-semibold capitalize ${
                        (draft.hat ?? 'none') === h
                          ? 'bg-[#d4a24c] text-[#111913]'
                          : 'bg-[#0f1913] text-[#aeb8ac]'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#aeb8ac] mb-1">Eyewear & Watch</div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      update({ glasses: draft.glasses === 'sunglasses' ? 'none' : 'sunglasses' })
                    }
                    className={`py-1 rounded text-[11px] font-semibold ${
                      draft.glasses === 'sunglasses'
                        ? 'bg-[#d4a24c] text-[#111913]'
                        : 'bg-[#0f1913] text-[#aeb8ac]'
                    }`}
                  >
                    Shades
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ watch: !draft.watch })}
                    className={`py-1 rounded text-[11px] font-semibold ${
                      draft.watch
                        ? 'bg-[#215732] text-[#f5f1e6] border border-[#d4a24c]'
                        : 'bg-[#0f1913] text-[#aeb8ac]'
                    }`}
                  >
                    Watch
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= SETTINGS & ATMOSPHERE MODAL ================= */
interface SettingsModalProps {
  settings: GameSettings;
  hud: HudSnapshot;
  onClose: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onSetAtmosphere: (opts: { timeOfDay?: number; weather?: WeatherType; season?: SeasonType }) => void;
  onSaveNow: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  hud,
  onClose,
  onUpdateSettings,
  onSetAtmosphere,
  onSaveNow,
}) => {
  const patch = (p: Partial<GameSettings>) => onUpdateSettings({ ...settings, ...p });

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <h2 className="font-display text-lg font-bold text-[#f5f1e6]">Graphics, Audio, Controls & World Settings</h2>
          <button type="button" onClick={onClose} aria-label="Close settings" className="p-2 rounded-lg bg-[#1c2b21] text-[#f5f1e6]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto village-scroll grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Graphics & Controls */}
          <div className="space-y-3 rounded-xl bg-[#16231b] border border-white/10 p-4">
            <h3 className="text-xs font-bold text-[#d4a24c]">Graphics & Controls</h3>
            <div>
              <div className="text-xs text-[#aeb8ac] mb-1">Graphics Quality</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => patch({ graphicsQuality: q })}
                    className={`py-1.5 rounded-lg text-xs font-semibold capitalize ${settings.graphicsQuality === q ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#0f1913] text-[#f5f1e6]'}`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1">Mobile Touch Joystick</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['auto', 'on', 'off'] as const).map((tc) => (
                  <button
                    key={tc}
                    type="button"
                    onClick={() => patch({ touchControls: tc })}
                    className={`py-1.5 rounded-lg text-xs font-semibold capitalize ${settings.touchControls === tc ? 'bg-[#215732] text-[#f5f1e6] border border-[#d4a24c]' : 'bg-[#0f1913] text-[#aeb8ac]'}`}
                  >
                    {tc}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-xs text-[#e5e9e4]">
              <span>Dynamic Shadows</span>
              <input
                type="checkbox"
                checked={settings.shadows}
                onChange={(e) => patch({ shadows: e.target.checked })}
                className="accent-[#d4a24c] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between text-xs text-[#e5e9e4]">
              <span>Show Overhead Usernames</span>
              <input
                type="checkbox"
                checked={settings.showUsernames}
                onChange={(e) => patch({ showUsernames: e.target.checked })}
                className="accent-[#d4a24c] w-4 h-4"
              />
            </label>

            <div>
              <div className="flex justify-between text-xs text-[#aeb8ac] mb-1">
                <span>Camera Sensitivity</span>
                <span className="font-mono-num">{settings.cameraSensitivity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.1}
                value={settings.cameraSensitivity}
                onChange={(e) => patch({ cameraSensitivity: Number(e.target.value) })}
                className="w-full accent-[#d4a24c]"
              />
            </div>
          </div>

          {/* Audio & Kerala Weather / Seasons */}
          <div className="space-y-3 rounded-xl bg-[#16231b] border border-white/10 p-4">
            <h3 className="text-xs font-bold text-[#d4a24c] flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5" /> Audio & Atmosphere
            </h3>
            <div>
              <div className="flex justify-between text-xs text-[#aeb8ac]">
                <span>Master Volume</span>
                <span className="font-mono-num">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => patch({ masterVolume: Number(e.target.value), muted: false })}
                className="w-full accent-[#d4a24c]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-[#aeb8ac]">
                <span>Proximity Voice Speaker Volume</span>
                <span className="font-mono-num">{Math.round((settings.voiceVolume ?? 0.85) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.voiceVolume ?? 0.85}
                onChange={(e) => patch({ voiceVolume: Number(e.target.value) })}
                className="w-full accent-[#d4a24c]"
              />
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1 flex items-center gap-1">
                <Sun className="w-3.5 h-3.5 text-[#facc15]" /> Time of Day ({Math.floor(hud.timeOfDay)}:00)
              </div>
              <input
                type="range"
                min={0}
                max={23.5}
                step={0.5}
                value={hud.timeOfDay}
                onChange={(e) => onSetAtmosphere({ timeOfDay: Number(e.target.value) })}
                className="w-full accent-[#d4a24c]"
              />
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1 flex items-center gap-1">
                <CloudRain className="w-3.5 h-3.5 text-[#7dd3fc]" /> Weather
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['sunny', 'cloudy', 'rain', 'monsoon'] as WeatherType[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onSetAtmosphere({ weather: w })}
                    className={`py-1.5 rounded text-[11px] font-semibold capitalize ${hud.weather === w ? 'bg-[#215732] text-[#f5f1e6] border border-[#d4a24c]' : 'bg-[#0f1913] text-[#aeb8ac]'}`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs text-[#aeb8ac] mb-1">Season</div>
              <div className="grid grid-cols-4 gap-1">
                {(['summer', 'monsoon', 'harvest', 'winter'] as SeasonType[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSetAtmosphere({ season: s })}
                    className={`py-1.5 rounded text-[11px] font-semibold capitalize ${hud.season === s ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#0f1913] text-[#aeb8ac]'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onSaveNow}
              className="w-full py-2 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" /> Save All Progress to Cloud Database
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ================= PAUSE MODAL ================= */
interface PauseModalProps {
  player: PlayerSaveData;
  onResume: () => void;
  onSave: () => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  player,
  onResume,
  onSave,
  onOpenSettings,
  onReturnTitle,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-md rounded-2xl border border-[#d4a24c]/45 bg-[#121c16] p-6 shadow-2xl space-y-5 text-center">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f5f1e6]">Village Paused</h2>
          <p className="text-xs text-[#aeb8ac] mt-1">{player.username} · Nadverse Living Village</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg bg-[#17241c] p-2.5">
            <div className="text-[10px] uppercase text-[#9aa898]">Rupees</div>
            <div className="font-mono-num text-sm font-bold text-[#d4a24c]">₹{Math.round(player.money).toLocaleString()}</div>
          </div>
          <div className="rounded-lg bg-[#17241c] p-2.5">
            <div className="text-[10px] uppercase text-[#9aa898]">Houses</div>
            <div className="font-mono-num text-sm font-bold text-[#f5f1e6]">{player.houses.length}</div>
          </div>
          <div className="rounded-lg bg-[#17241c] p-2.5">
            <div className="text-[10px] uppercase text-[#9aa898]">Vehicles</div>
            <div className="font-mono-num text-sm font-bold text-[#f5f1e6]">{player.ownedVehicles.length}</div>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-sm font-bold flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" /> Resume Village Life
          </button>
          <button
            type="button"
            onClick={onSave}
            className="w-full py-2.5 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-[#f5f1e6] text-xs font-semibold"
          >
            Save Progress Now
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 rounded-lg bg-[#1a2920] hover:bg-[#24382c] text-[#f5f1e6] text-xs font-semibold"
          >
            Settings & Weather
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full py-2.5 rounded-lg bg-[#301b1b] hover:bg-[#422323] text-[#fca5a5] text-xs font-semibold"
          >
            Save & Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
