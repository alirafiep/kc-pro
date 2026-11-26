import type { GameSettings, WeatherType } from '../shared/types';

export class VillageAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private birdTimer = 0;
  private unlocked = false;
  private settings: GameSettings;

  constructor(settings: GameSettings) {
    this.settings = { ...settings };
  }

  public unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.ambientGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startAmbientBeds();
      this.setupEngineSynth();
      this.applySettings(this.settings);
      this.unlocked = true;
    } catch {
      // Ignore audio errors in headless environments
    }
  }

  private startAmbientBeds() {
    if (!this.ctx || !this.ambientGain) return;
    // Continuous filtered pink-ish noise for tropical breeze & rain
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.2;
    }

    // Gentle wind bed
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.7;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.14;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambientGain);
    windSrc.start();

    // Rain bed (faded in/out dynamically)
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1100;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambientGain);
    rainSrc.start();
  }

  private setupEngineSynth() {
    if (!this.ctx || !this.sfxGain) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 58;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);
    this.engineOsc.start();
  }

  public applySettings(settings: GameSettings) {
    this.settings = { ...settings };
    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = settings.muted ? 0 : settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.ambientGain.gain.setTargetAtTime(settings.ambientVolume, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(settings.sfxVolume, now, 0.05);
  }

  public updateAmbience(dt: number, weather: WeatherType, timeOfDay: number, vehicleSpeed: number | null) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;

    // Rain volume
    if (this.rainGain) {
      const targetRain = weather === 'monsoon' ? 0.34 : weather === 'rain' ? 0.2 : 0;
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.4);
    }

    // Engine hum when driving
    if (this.engineGain && this.engineOsc) {
      if (vehicleSpeed !== null) {
        const speedAbs = Math.abs(vehicleSpeed);
        this.engineOsc.frequency.setTargetAtTime(55 + speedAbs * 5.2, now, 0.06);
        this.engineGain.gain.setTargetAtTime(0.06 + Math.min(0.08, speedAbs * 0.004), now, 0.08);
      } else {
        this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      }
    }

    // Periodic tropical birdsong (day) or soft crickets (night)
    this.birdTimer -= dt;
    if (this.birdTimer <= 0 && !this.settings.muted) {
      this.birdTimer = 3.2 + Math.random() * 4.5;
      if (timeOfDay >= 6 && timeOfDay <= 18.5) {
        this.playBirdChirp();
      } else {
        this.playCricketChirp();
      }
    }
  }

  private playBirdChirp() {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 1850 + Math.random() * 900;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.38, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.19);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private playCricketChirp() {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 3900 + Math.random() * 300;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.02, now + 0.02);
    g.gain.linearRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playFootstep(inWater = false) {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = inWater ? 'sine' : 'triangle';
    const pitch = (inWater ? 260 : 120) * (0.92 + Math.random() * 0.16);
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.07);
    g.gain.setValueAtTime(inWater ? 0.12 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playHorn(heavy = false) {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const freqs = heavy ? [185, 233] : [415, 523];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.03);
      g.gain.setValueAtTime(0.11, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.38);
    }
  }

  public playActionChime(kind: 'coin' | 'farm' | 'door' | 'eat' | 'emote' | 'photo') {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const notes: Record<typeof kind, number[]> = {
      coin: [660, 880, 1175],
      farm: [340, 440, 523],
      door: [180, 130],
      eat: [320, 260, 390],
      emote: [523, 659, 784],
      photo: [1200, 420],
    };
    const seq = notes[kind];
    seq.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = kind === 'door' ? 'triangle' : 'sine';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  /**
   * Authentic dual-tone Indian Railways locomotive horn (F#4 + A#4 resonant chord)
   */
  public playTrainHorn() {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    for (const freq of [370, 466.16]) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'lowpass';
      filter.frequency.value = 1150;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.08);
      gain.gain.setValueAtTime(0.13, t + 0.72);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.98);
      osc.connect(filter).connect(gain).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 1.02);
    }
  }

  /**
   * Rhythmic steel wheel rail-joint clack-clack synced to train movement
   */
  public playRailClack(intensity = 0.6) {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.02, Math.min(0.12, intensity * 0.1));
    for (const delay of [0, 0.11]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, t + delay);
      osc.frequency.exponentialRampToValueAtTime(48, t + delay + 0.06);
      gain.gain.setValueAtTime(vol, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.075);
      osc.connect(gain).connect(this.sfxGain);
      osc.start(t + delay);
      osc.stop(t + delay + 0.085);
    }
  }

  /**
   * Metallic level crossing warning bell ding-ding
   */
  public playCrossingBell(proximityGain = 0.8) {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const vol = Math.max(0.015, Math.min(0.12, proximityGain * 0.1));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, t);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  /**
   * Classic Indian Railways 4-note station PA announcement chime
   */
  public playStationAnnouncementChime() {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 659.25];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.16);
      gain.gain.setValueAtTime(0.001, t + idx * 0.16);
      gain.gain.linearRampToValueAtTime(0.11, t + idx * 0.16 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.16 + 0.26);
      osc.connect(gain).connect(this.sfxGain);
      osc.start(t + idx * 0.16);
      osc.stop(t + idx * 0.16 + 0.28);
    });
  }

  public dispose() {
    try {
      this.engineOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
