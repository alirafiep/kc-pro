import { computeProximityVoiceGain } from './worldLogic';
import type { RemotePlayerState, VoiceMode, VoiceStateSnapshot } from '../shared/types';

export interface VoiceSignalSender {
  sendRtcOffer: (targetPlayerId: string, sdp: RTCSessionDescriptionInit) => void;
  sendRtcAnswer: (targetPlayerId: string, sdp: RTCSessionDescriptionInit) => void;
  sendRtcIce: (targetPlayerId: string, candidate: RTCIceCandidateInit) => void;
  sendVoiceState: (speaking: boolean, voiceGroup: string | null) => void;
}

interface VoicePeerEntry {
  playerId: string;
  username: string;
  pc: RTCPeerConnection;
  audioEl: HTMLAudioElement;
  gainNode: GainNode | null;
  pannerNode: StereoPannerNode | null;
  lastGain: number;
  lastDistance: number;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

/**
 * Real-Time WebRTC Proximity Voice Chat Engine
 * - Captures real user microphone audio via getUserMedia (requests permission cleanly)
 * - Establishes live peer-to-peer RTCPeerConnection audio streams signaled over /ws
 * - Modulates remote peer volume & left/right stereo panning in real time from 3D world positions
 * - Supports Proximity mode, In-Vehicle passenger voice, Group Voice, Mute/Unmute, Push-to-Talk & Speaker Volume
 */
export class ProximityVoiceEngine {
  private sender: VoiceSignalSender;
  private onStateChange: (snapshot: VoiceStateSnapshot) => void;
  private localStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserBuf = new Uint8Array(256);
  private peers = new Map<string, VoicePeerEntry>();

  private enabled = false;
  private muted = false;
  private pushToTalk = false;
  private pttPressed = false;
  private speakerVolume = 0.85;
  private mode: VoiceMode = 'proximity';
  private groupName = 'Kerala Travellers';
  private speaking = false;
  private lastError: string | null = null;
  private localPlayerId = '';
  private meterTimer: number | null = null;

  constructor(sender: VoiceSignalSender, onStateChange: (snapshot: VoiceStateSnapshot) => void) {
    this.sender = sender;
    this.onStateChange = onStateChange;
  }

  public setLocalPlayerId(playerId: string) {
    this.localPlayerId = playerId;
  }

  public getSnapshot(): VoiceStateSnapshot {
    return {
      enabled: this.enabled,
      muted: this.muted,
      pushToTalk: this.pushToTalk,
      pttPressed: this.pttPressed,
      speakerVolume: this.speakerVolume,
      mode: this.mode,
      groupName: this.groupName,
      speaking: this.speaking,
      activePeers: Array.from(this.peers.values()).map((p) => ({
        playerId: p.playerId,
        username: p.username,
        gain: p.lastGain,
        distance: p.lastDistance,
      })),
      error: this.lastError,
    };
  }

  private emitState() {
    this.onStateChange(this.getSnapshot());
  }

  private ensureAudioContext(): AudioContext | null {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    }
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    this.audioCtx = new Ctx();
    return this.audioCtx;
  }

  public async enableMicrophone(remotePlayers: RemotePlayerState[]): Promise<boolean> {
    if (this.enabled && this.localStream) return true;
    this.lastError = null;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      this.lastError = 'Microphone capture is not supported in this browser context.';
      this.emitState();
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;
      this.enabled = true;
      this.syncMicTrackEnabled();

      const ctx = this.ensureAudioContext();
      if (ctx) {
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        this.analyser = analyser;
        this.analyserBuf = new Uint8Array(analyser.frequencyBinCount);
      }

      if (this.meterTimer === null) {
        this.meterTimer = window.setInterval(() => this.sampleSpeakingLevel(), 140);
      }

      // Connect to existing remote peers (deterministic tie-break so only one side initiates offer)
      for (const rp of remotePlayers) {
        void this.connectToPeer(rp.id, rp.username);
      }

      this.emitState();
      return true;
    } catch (err) {
      this.lastError =
        err instanceof Error
          ? err.name === 'NotAllowedError'
            ? 'Microphone permission denied. Allow microphone access to use live proximity voice chat.'
            : err.message
          : 'Unable to access microphone.';
      this.enabled = false;
      this.emitState();
      return false;
    }
  }

  public disableMicrophone() {
    this.enabled = false;
    this.speaking = false;
    this.sender.sendVoiceState(false, null);
    if (this.meterTimer !== null) {
      clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    for (const peer of this.peers.values()) {
      peer.pc.close();
      peer.audioEl.srcObject = null;
    }
    this.peers.clear();
    this.emitState();
  }

  private syncMicTrackEnabled() {
    if (!this.localStream) return;
    const transmit = this.enabled && !this.muted && (!this.pushToTalk || this.pttPressed);
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = transmit;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.syncMicTrackEnabled();
    this.emitState();
  }

  public setPushToTalk(ptt: boolean) {
    this.pushToTalk = ptt;
    this.syncMicTrackEnabled();
    this.emitState();
  }

  public setPttPressed(pressed: boolean) {
    if (this.pttPressed === pressed) return;
    this.pttPressed = pressed;
    this.syncMicTrackEnabled();
    this.emitState();
  }

  public setSpeakerVolume(vol: number) {
    this.speakerVolume = Math.max(0, Math.min(1, vol));
    this.emitState();
  }

  public setVoiceMode(mode: VoiceMode, groupName?: string) {
    this.mode = mode;
    if (groupName !== undefined) this.groupName = groupName;
    this.sender.sendVoiceState(this.speaking, mode === 'group' ? this.groupName : null);
    this.emitState();
  }

  private sampleSpeakingLevel() {
    if (!this.enabled || !this.analyser) return;
    const transmit = !this.muted && (!this.pushToTalk || this.pttPressed);
    let isSpeaking = false;
    if (transmit) {
      this.analyser.getByteTimeDomainData(this.analyserBuf);
      let sum = 0;
      for (let i = 0; i < this.analyserBuf.length; i++) {
        const v = (this.analyserBuf[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / this.analyserBuf.length);
      isSpeaking = rms > 0.025;
    }
    if (isSpeaking !== this.speaking) {
      this.speaking = isSpeaking;
      this.sender.sendVoiceState(this.speaking, this.mode === 'group' ? this.groupName : null);
      this.emitState();
    }
  }

  private createPeerConnection(targetPlayerId: string, username: string): VoicePeerEntry {
    const existing = this.peers.get(targetPlayerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    const audioEl = new Audio();
    audioEl.autoplay = true;
    audioEl.volume = 1;

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    const entry: VoicePeerEntry = {
      playerId: targetPlayerId,
      username,
      pc,
      audioEl,
      gainNode: null,
      pannerNode: null,
      lastGain: 0,
      lastDistance: 999,
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.sender.sendRtcIce(targetPlayerId, ev.candidate.toJSON());
      }
    };

    pc.ontrack = (ev) => {
      const remoteStream = ev.streams[0] ?? new MediaStream([ev.track]);
      const ctx = this.ensureAudioContext();
      if (ctx) {
        const src = ctx.createMediaStreamSource(remoteStream);
        const gain = ctx.createGain();
        gain.gain.value = entry.lastGain;
        const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
        if (panner) {
          src.connect(panner);
          panner.connect(gain);
        } else {
          src.connect(gain);
        }
        gain.connect(ctx.destination);
        entry.gainNode = gain;
        entry.pannerNode = panner;
      } else {
        audioEl.srcObject = remoteStream;
        audioEl.volume = entry.lastGain;
        void audioEl.play().catch(() => {});
      }
    };

    this.peers.set(targetPlayerId, entry);
    return entry;
  }

  public async connectToPeer(targetPlayerId: string, username: string) {
    if (!this.enabled || !this.localStream || targetPlayerId === this.localPlayerId) return;
    if (this.peers.has(targetPlayerId)) return;
    // Lexicographical tie-breaker ensures deterministic offerer
    if (this.localPlayerId > targetPlayerId) return;

    const entry = this.createPeerConnection(targetPlayerId, username);
    try {
      const offer = await entry.pc.createOffer();
      await entry.pc.setLocalDescription(offer);
      this.sender.sendRtcOffer(targetPlayerId, offer);
    } catch {
      // Peer connection will retry on next presence sync
    }
  }

  public async handleOffer(fromPlayerId: string, username: string, sdp: RTCSessionDescriptionInit) {
    if (!this.enabled) return;
    const entry = this.createPeerConnection(fromPlayerId, username);
    try {
      await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await entry.pc.createAnswer();
      await entry.pc.setLocalDescription(answer);
      this.sender.sendRtcAnswer(fromPlayerId, answer);
    } catch {
      // Ignore stale offer
    }
  }

  public async handleAnswer(fromPlayerId: string, sdp: RTCSessionDescriptionInit) {
    const entry = this.peers.get(fromPlayerId);
    if (!entry) return;
    try {
      await entry.pc.setRemoteDescription(new RTCSessionDescription(sdp));
    } catch {
      // Ignore duplicate answer
    }
  }

  public async handleIceCandidate(fromPlayerId: string, candidate: RTCIceCandidateInit) {
    const entry = this.peers.get(fromPlayerId);
    if (!entry) return;
    try {
      await entry.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // Ignore late ICE candidate
    }
  }

  public removePeer(playerId: string) {
    const entry = this.peers.get(playerId);
    if (!entry) return;
    entry.pc.close();
    entry.audioEl.srcObject = null;
    this.peers.delete(playerId);
    this.emitState();
  }

  /**
   * Called periodically with local player position/yaw and all remote players' true synchronized positions.
   * Updates real-time proximity attenuation and stereo panning.
   */
  public updateSpatialAudio(
    localPos: { x: number; z: number; yaw: number },
    localVehicleDriverId: string | null,
    remotePlayers: RemotePlayerState[],
    localTrainId: string | null = null
  ) {
    if (!this.enabled) return;

    for (const rp of remotePlayers) {
      if (!this.peers.has(rp.id)) {
        void this.connectToPeer(rp.id, rp.username);
      }
      const entry = this.peers.get(rp.id);
      if (!entry) continue;

      const dx = rp.x - localPos.x;
      const dz = rp.z - localPos.z;
      const distance = Math.hypot(dx, dz);

      const sameVehicle = Boolean(
        (localVehicleDriverId && (rp.id === localVehicleDriverId || rp.passengerOfPlayerId === localVehicleDriverId)) ||
          (rp.passengerOfPlayerId && rp.passengerOfPlayerId === this.localPlayerId)
      );
      const sameTrain = Boolean(localTrainId && rp.trainId && localTrainId === rp.trainId);
      const sameGroup =
        this.mode === 'group' && Boolean(this.groupName && rp.voiceGroup === this.groupName);

      const gain = computeProximityVoiceGain({
        distance,
        maxRange: 34,
        fullVolumeRange: 4.5,
        sameVehicle: sameVehicle || (this.mode === 'vehicle' && distance < 6),
        sameTrain,
        sameGroup,
        speakerVolume: this.speakerVolume,
      });

      entry.lastGain = gain;
      entry.lastDistance = Math.round(distance);

      if (entry.gainNode && this.audioCtx) {
        entry.gainNode.gain.setTargetAtTime(gain, this.audioCtx.currentTime, 0.08);
      } else {
        entry.audioEl.volume = gain;
      }

      if (entry.pannerNode && this.audioCtx && distance > 0.5 && !sameVehicle && !sameTrain) {
        // Project relative vector onto player's right axis for natural stereo positioning
        const rightX = Math.cos(localPos.yaw);
        const rightZ = -Math.sin(localPos.yaw);
        const pan = Math.max(-0.85, Math.min(0.85, (dx * rightX + dz * rightZ) / distance));
        entry.pannerNode.pan.setTargetAtTime(pan, this.audioCtx.currentTime, 0.08);
      }
    }
  }

  public dispose() {
    this.disableMicrophone();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
