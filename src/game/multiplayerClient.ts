import type {
  CharacterAppearance,
  ChatMessage,
  DistrictId,
  EmoteType,
  PlayerActionState,
  PlayerSaveData,
  RemotePlayerState,
  TravelGroupState,
} from '../shared/types';

export interface MultiplayerCallbacks {
  onConnected: () => void;
  onDisconnected: () => void;
  onWorldInit: (
    players: RemotePlayerState[],
    messages: ChatMessage[],
    serverTimeMs?: number,
    groups?: TravelGroupState[]
  ) => void;
  onPlayerJoined: (player: RemotePlayerState) => void;
  onPlayerLeft: (playerId: string, username: string) => void;
  onPlayerState: (player: RemotePlayerState) => void;
  onEmote: (playerId: string, username: string, emote: EmoteType) => void;
  onChatMessage: (message: ChatMessage) => void;
  onInviteNotice: (text: string, x: number, z: number) => void;
  onGroupsSync?: (groups: TravelGroupState[]) => void;
  onPassengerJoined?: (passengerId: string, passengerUsername: string, seatIndex: number) => void;
  onRtcOffer?: (fromPlayerId: string, fromUsername: string, sdp: RTCSessionDescriptionInit) => void;
  onRtcAnswer?: (fromPlayerId: string, sdp: RTCSessionDescriptionInit) => void;
  onRtcIce?: (fromPlayerId: string, candidate: RTCIceCandidateInit) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private callbacks: MultiplayerCallbacks;
  private reconnectTimer: number | null = null;
  private closedManually = false;
  private lastStateSentAt = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(token: string) {
    this.token = token;
    this.closedManually = false;
    this.openSocket();
  }

  private openSocket() {
    if (!this.token) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(this.token)}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onConnected();
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.type === 'world:init') {
        this.callbacks.onWorldInit(
          (msg.players as RemotePlayerState[]) ?? [],
          (msg.messages as ChatMessage[]) ?? [],
          typeof msg.serverTimeMs === 'number' ? msg.serverTimeMs : undefined,
          (msg.groups as TravelGroupState[]) ?? []
        );
      } else if (msg.type === 'groups:sync') {
        this.callbacks.onGroupsSync?.((msg.groups as TravelGroupState[]) ?? []);
      } else if (msg.type === 'group:invite') {
        this.callbacks.onInviteNotice(
          `${String(msg.fromUsername ?? 'Friend')} invited you to Travel Group "${String(msg.groupName ?? 'Trip')}"!`,
          Number(msg.x ?? 0),
          Number(msg.z ?? 0)
        );
      } else if (msg.type === 'group:destination_updated' && msg.destination) {
        const dest = msg.destination as { label?: string; x?: number; z?: number; transportMode?: string };
        this.callbacks.onInviteNotice(
          `${String(msg.fromUsername ?? 'Leader')} set group destination: ${dest.label ?? 'Kerala'} (${dest.transportMode ?? 'car'})!`,
          Number(dest.x ?? 0),
          Number(dest.z ?? 0)
        );
      } else if (msg.type === 'group:meet_station') {
        this.callbacks.onInviteNotice(
          `${String(msg.fromUsername ?? 'Friend')} says: Meet at ${String(msg.stationName ?? 'Railway Station')}!`,
          Number(msg.x ?? 89.5),
          Number(msg.z ?? 28)
        );
      } else if (msg.type === 'player:joined' && msg.player) {
        this.callbacks.onPlayerJoined(msg.player as RemotePlayerState);
      } else if (msg.type === 'player:left') {
        this.callbacks.onPlayerLeft(String(msg.playerId ?? ''), String(msg.username ?? ''));
      } else if (msg.type === 'player:state' && msg.player) {
        this.callbacks.onPlayerState(msg.player as RemotePlayerState);
      } else if (msg.type === 'emote:trigger') {
        this.callbacks.onEmote(
          String(msg.playerId ?? ''),
          String(msg.username ?? ''),
          String(msg.emote ?? 'wave') as EmoteType
        );
      } else if (msg.type === 'chat:message' && msg.message) {
        this.callbacks.onChatMessage(msg.message as ChatMessage);
      } else if (msg.type === 'vehicle:ride_request') {
        this.callbacks.onInviteNotice(
          `${String(msg.fromUsername ?? 'Friend')} invited you to ride together!`,
          Number(msg.x ?? 0),
          Number(msg.z ?? 0)
        );
      } else if (msg.type === 'house:invite') {
        this.callbacks.onInviteNotice(
          `${String(msg.fromUsername ?? 'Friend')} invited you to visit their house!`,
          Number(msg.x ?? -34),
          Number(msg.z ?? 20)
        );
      } else if (msg.type === 'vehicle:passenger_joined') {
        this.callbacks.onPassengerJoined?.(
          String(msg.passengerId ?? ''),
          String(msg.passengerUsername ?? 'Friend'),
          Number(msg.seatIndex ?? 1)
        );
      } else if (msg.type === 'rtc:offer' && msg.sdp) {
        this.callbacks.onRtcOffer?.(
          String(msg.fromPlayerId ?? ''),
          String(msg.fromUsername ?? 'Friend'),
          msg.sdp as RTCSessionDescriptionInit
        );
      } else if (msg.type === 'rtc:answer' && msg.sdp) {
        this.callbacks.onRtcAnswer?.(
          String(msg.fromPlayerId ?? ''),
          msg.sdp as RTCSessionDescriptionInit
        );
      } else if (msg.type === 'rtc:ice' && msg.candidate) {
        this.callbacks.onRtcIce?.(
          String(msg.fromPlayerId ?? ''),
          msg.candidate as RTCIceCandidateInit
        );
      }
    };

    ws.onclose = () => {
      this.callbacks.onDisconnected();
      if (!this.closedManually && this.token) {
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), 2500);
      }
    };
  }

  public sendPlayerState(payload: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    action: PlayerActionState;
    districtId?: DistrictId;
    vehicleSpecId: string | null;
    vehicleColor?: string;
    passengerOfPlayerId?: string | null;
    seatIndex?: number;
    trainId?: string | null;
    trainCoachIndex?: number;
    trainSeatIndex?: number | null;
    travelGroupId?: string | null;
    appearance?: CharacterAppearance;
  }) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastStateSentAt < 90) return;
    this.lastStateSentAt = now;
    this.ws.send(JSON.stringify({ type: 'player:state', ...payload }));
  }

  public sendEmote(emote: EmoteType) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'emote:trigger', emote }));
  }

  public sendChat(channel: ChatMessage['channel'], text: string, recipientName?: string, groupName?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'chat:send',
        channel,
        text,
        recipientName,
        groupName,
      })
    );
  }

  public sendRideInvite(targetUsername: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'vehicle:ride_request', targetUsername }));
  }

  public sendHouseInvite(targetUsername: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'house:invite', targetUsername }));
  }

  public sendBoardVehicle(driverPlayerId: string, seatIndex = 1) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'vehicle:board', driverPlayerId, seatIndex }));
  }

  public sendLeaveVehicle() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'vehicle:leave' }));
  }

  public createTravelGroup(name: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'group:create', name }));
  }

  public joinTravelGroup(groupId: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'group:join', groupId }));
  }

  public leaveTravelGroup() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'group:leave' }));
  }

  public inviteToTravelGroup(targetUsername: string, groupId?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'group:invite', targetUsername, groupId }));
  }

  public setGroupDestination(dest: {
    groupId?: string;
    label: string;
    x: number;
    z: number;
    districtId?: DistrictId;
    stationId?: string;
    transportMode: 'car' | 'bike' | 'bus' | 'train' | 'boat' | 'ship';
  }) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'group:set_destination', ...dest }));
  }

  public sendMeetAtStation(stationName: string, x: number, z: number) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'group:meet_station', stationName, x, z }));
  }

  public sendVoiceState(speaking: boolean, voiceGroup: string | null) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'voice:state', speaking, voiceGroup }));
  }

  public sendRtcOffer(targetPlayerId: string, sdp: RTCSessionDescriptionInit) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'rtc:offer', targetPlayerId, sdp }));
  }

  public sendRtcAnswer(targetPlayerId: string, sdp: RTCSessionDescriptionInit) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'rtc:answer', targetPlayerId, sdp }));
  }

  public sendRtcIce(targetPlayerId: string, candidate: RTCIceCandidateInit) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'rtc:ice', targetPlayerId, candidate }));
  }

  public disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; token?: string | null; body?: unknown } = {}
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function persistPlayerSave(token: string, player: PlayerSaveData): Promise<void> {
  await apiRequest('/api/save', {
    method: 'POST',
    token,
    body: { player },
  });
}
