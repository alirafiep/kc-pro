import React, { useState } from 'react';
import { DEFAULT_APPEARANCE } from '../shared/catalog';
import type { CharacterAppearance, Gender } from '../shared/types';

interface TitleScreenProps {
  loading: boolean;
  error: string | null;
  onQuickPlay: (username: string, appearance: CharacterAppearance) => void;
  onRegister: (username: string, password: string, appearance: CharacterAppearance) => void;
  onLogin: (username: string, password: string) => void;
}

const SKIN_TONES = ['#d8a47f', '#b97e56', '#965f3d', '#6d4329'];
const SHIRT_COLORS = ['#f2ece1', '#1f5633', '#b84b2c', '#1e40af', '#d4a24c', '#881337'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  loading,
  error,
  onQuickPlay,
  onRegister,
  onLogin,
}) => {
  const [authTab, setAuthTab] = useState<'quick' | 'register' | 'login'>('quick');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [appearance, setAppearance] = useState<CharacterAppearance>({ ...DEFAULT_APPEARANCE });

  const setGender = (gender: Gender) => {
    setAppearance((prev) => ({
      ...prev,
      gender,
      hairStyle: gender === 'female' ? 'bun' : 'short',
      outfitStyle: gender === 'female' ? 'kasavu_saree' : 'mundu_shirt',
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (authTab === 'quick') {
      onQuickPlay(username.trim(), appearance);
    } else if (authTab === 'register') {
      onRegister(username.trim(), password, appearance);
    } else {
      onLogin(username.trim(), password);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Subtle left-side contrast gradient so title reads crisply against sky/village */}
      <div
        className="fixed inset-0 -z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(12,20,15,0.88) 0%, rgba(12,20,15,0.62) 42%, rgba(12,20,15,0.12) 72%, rgba(12,20,15,0.28) 100%)',
        }}
      />

      {/* Main Left-Third Title Lockup & Entry Card */}
      <div className="w-full max-w-[430px] my-auto pointer-events-auto">
        {/* Bespoke inline SVG Kerala Heritage Title Lockup */}
        <svg
          viewBox="0 0 420 116"
          className="w-full max-w-[390px] h-auto mb-5"
          role="img"
          aria-label="NADVERSE — Live Your Kerala Life"
        >
          {/* Kerala Nalukettu Roofline & Palm Frond Crest */}
          <path
            d="M22 32 L58 10 L94 32 M32 32 L58 16 L84 32"
            fill="none"
            stroke="#d4a24c"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M58 10 C52 24 40 28 24 30 M58 10 C64 24 76 28 92 30"
            fill="none"
            stroke="#59a869"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <line x1="112" y1="24" x2="396" y2="24" stroke="rgba(212,162,76,0.45)" strokeWidth="1" />
          <text
            x="20"
            y="76"
            fill="#f5f1e6"
            fontFamily="Fraunces, Georgia, serif"
            fontWeight="700"
            fontSize="48"
            letterSpacing="3"
          >
            NADVERSE
          </text>
          <text
            x="22"
            y="104"
            fill="#d4a24c"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontWeight="600"
            fontSize="14"
            letterSpacing="4.5"
          >
            LIVE YOUR KERALA LIFE.
          </text>
        </svg>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#d4a24c]/30 bg-[#121c16]/94 p-5 shadow-2xl space-y-4"
        >
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0b120e] p-1">
            {(
              [
                ['quick', 'Quick Play'],
                ['register', 'Register'],
                ['login', 'Sign In'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setAuthTab(key)}
                className={`py-2 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  authTab === key
                    ? 'bg-[#215732] text-[#f5f1e6]'
                    : 'text-[#aeb8ac] hover:text-[#f5f1e6]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Username & Password Fields */}
          <div className="space-y-3">
            <div>
              <label htmlFor="title-username" className="block text-xs font-medium text-[#c5cfc3] mb-1">
                {authTab === 'quick' ? 'Villager Username (Optional)' : 'Unique Username'}
              </label>
              <input
                id="title-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={authTab === 'quick' ? 'e.g. Arjun_Kerala' : '3-20 letters, numbers, or _'}
                maxLength={20}
                className="w-full rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-3 py-2 text-sm text-[#f5f1e6] placeholder-[#6d7a6e] focus:outline-none focus:border-[#d4a24c]"
              />
            </div>

            {authTab !== 'quick' && (
              <div>
                <label htmlFor="title-password" className="block text-xs font-medium text-[#c5cfc3] mb-1">
                  Password
                </label>
                <input
                  id="title-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 4 characters"
                  maxLength={64}
                  className="w-full rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-3 py-2 text-sm text-[#f5f1e6] placeholder-[#6d7a6e] focus:outline-none focus:border-[#d4a24c]"
                />
              </div>
            )}
          </div>

          {/* Compact Character Selection for Quick Play & Registration */}
          {authTab !== 'login' && (
            <div className="space-y-2.5 pt-1 border-t border-[#d4a24c]/15">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#c5cfc3]">Character</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGender('male')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md border ${
                      appearance.gender === 'male'
                        ? 'border-[#d4a24c] bg-[#215732] text-[#f5f1e6]'
                        : 'border-white/15 bg-[#0d1510] text-[#b4bfb3]'
                    }`}
                  >
                    Male
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('female')}
                    className={`px-3 py-1 text-xs font-semibold rounded-md border ${
                      appearance.gender === 'female'
                        ? 'border-[#d4a24c] bg-[#215732] text-[#f5f1e6]'
                        : 'border-white/15 bg-[#0d1510] text-[#b4bfb3]'
                    }`}
                  >
                    Female
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-[#aeb8ac]">Skin Tone</span>
                <div className="flex gap-2">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      aria-label={`Select skin tone ${tone}`}
                      onClick={() => setAppearance((p) => ({ ...p, skinTone: tone }))}
                      className={`w-6 h-6 rounded-full border-2 ${
                        appearance.skinTone === tone ? 'border-[#d4a24c] scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: tone }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-[#aeb8ac]">Attire Color</span>
                <div className="flex gap-2">
                  {SHIRT_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      aria-label={`Select outfit color ${col}`}
                      onClick={() => setAppearance((p) => ({ ...p, shirtColor: col }))}
                      className={`w-6 h-6 rounded-full border-2 ${
                        appearance.shirtColor === col ? 'border-[#d4a24c] scale-110' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-[#fca5a5] bg-[#451515]/90 border border-[#dc2626]/50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            data-start="true"
            disabled={loading}
            className="w-full py-3 px-5 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] font-bold text-sm tracking-wide transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading
              ? 'Entering Nadverse...'
              : authTab === 'login'
              ? 'Sign In & Play'
              : authTab === 'register'
              ? 'Create Villager & Play'
              : 'Play Nadverse'}
          </button>
        </form>
      </div>

      {/* Single Flat Borderless Control Hint Line */}
      <div className="w-full flex items-center justify-between text-xs text-[#e3e8e1]/90 hud-text-shadow pointer-events-none">
        <span>WASD Move · Mouse Drag Look · Space Jump · E Interact · F Vehicle · G Doors · T Voice · M Map</span>
        <span className="hidden sm:inline text-[#d4a24c]">14 Kerala Districts · 37 Vehicles · Proximity Voice · Live Multiplayer</span>
      </div>
    </div>
  );
};
