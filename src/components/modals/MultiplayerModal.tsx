import React, { useMemo, useState } from 'react';
import {
  Camera,
  Car,
  Compass,
  Copy,
  Heart,
  Home,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Navigation,
  Plus,
  Radio,
  Send,
  TrainFront,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  ALL_TOURIST_SPOTS,
  KERALA_DISTRICTS,
  getDistrictAt,
} from '../../shared/keralaDistricts';
import { KERALA_RAILWAY_STATIONS } from '../../shared/railway';
import type {
  ChatMessage,
  DistrictId,
  EmoteType,
  FavoriteDestination,
  HudSnapshot,
  PlayerSaveData,
  RemotePlayerState,
  TravelGroupState,
  VoiceMode,
  VoiceStateSnapshot,
} from '../../shared/types';

interface MultiplayerModalProps {
  initialTab: 'multiplayer' | 'friends';
  player: PlayerSaveData;
  hud: HudSnapshot;
  remotePlayers: RemotePlayerState[];
  directoryPlayers: Array<{ id: string; username: string; houseX: number; houseZ: number; houseName: string; online: boolean }>;
  messages: ChatMessage[];
  travelGroups: TravelGroupState[];
  onlineConnected: boolean;
  voiceState: VoiceStateSnapshot;
  onClose: () => void;
  onSendChat: (channel: ChatMessage['channel'], text: string, recipientName?: string, groupName?: string) => void;
  onAddFriend: (username: string) => void;
  onRemoveFriend: (username: string) => void;
  onVisitHouse: (username: string, x: number, z: number) => void;
  onTravelToFriendLive: (rp: RemotePlayerState) => void;
  onFollowFriendOnMap: (rp: RemotePlayerState) => void;
  onBoardFriendVehicle: (rp: RemotePlayerState) => void;
  onJoinFriendTrain: (rp: RemotePlayerState) => void;
  onRideTogether: (username: string) => void;
  onInviteToHouse: (username: string) => void;
  onTriggerEmote: (emote: EmoteType) => void;
  onEnableVoice: () => void;
  onDisableVoice: () => void;
  onToggleVoiceMute: () => void;
  onTogglePushToTalk: (ptt: boolean) => void;
  onSetVoiceVolume: (vol: number) => void;
  onSetVoiceMode: (mode: VoiceMode, groupName?: string) => void;
  onCreateTravelGroup: (name: string) => void;
  onJoinTravelGroup: (groupId: string) => void;
  onLeaveTravelGroup: () => void;
  onInviteToTravelGroup: (username: string, groupId?: string) => void;
  onSetGroupDestination: (dest: {
    groupId?: string;
    label: string;
    x: number;
    z: number;
    districtId?: DistrictId;
    stationId?: string;
    transportMode: 'car' | 'bike' | 'bus' | 'train' | 'boat' | 'ship';
  }) => void;
  onTravelToDestination: (x: number, z: number, label: string, transportMode?: 'car' | 'bike' | 'bus' | 'train' | 'boat' | 'ship') => void;
  onMeetFriendsAtStation: (stationId: string, stationName: string) => void;
  onCaptureGroupPhoto: () => void;
  onAddFavoriteDestination: (fav: FavoriteDestination) => void;
  onRemoveFavoriteDestination: (favId: string) => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  initialTab,
  player,
  hud,
  remotePlayers,
  directoryPlayers,
  messages,
  travelGroups,
  onlineConnected,
  voiceState,
  onClose,
  onSendChat,
  onAddFriend,
  onRemoveFriend,
  onVisitHouse,
  onTravelToFriendLive,
  onFollowFriendOnMap,
  onBoardFriendVehicle,
  onJoinFriendTrain,
  onRideTogether,
  onInviteToHouse,
  onTriggerEmote,
  onEnableVoice,
  onDisableVoice,
  onToggleVoiceMute,
  onTogglePushToTalk,
  onSetVoiceVolume,
  onSetVoiceMode,
  onCreateTravelGroup,
  onJoinTravelGroup,
  onLeaveTravelGroup,
  onInviteToTravelGroup,
  onSetGroupDestination,
  onTravelToDestination,
  onMeetFriendsAtStation,
  onCaptureGroupPhoto,
  onAddFavoriteDestination,
  onRemoveFavoriteDestination,
}) => {
  const [tab, setTab] = useState<'online' | 'groups' | 'friends' | 'voice' | 'chat'>(
    initialTab === 'friends' ? 'friends' : 'online'
  );
  const [chatChannel, setChatChannel] = useState<ChatMessage['channel']>('global');
  const [chatInput, setChatInput] = useState('');
  const [dmTarget, setDmTarget] = useState('');
  const [groupName, setGroupName] = useState(voiceState.groupName || 'Kerala Travellers');
  const [newGroupName, setNewGroupName] = useState('Kerala Road Trip');
  const [destChoiceKey, setDestChoiceKey] = useState('spot:munnar');
  const [transportMode, setTransportMode] = useState<'car' | 'bike' | 'bus' | 'train' | 'boat' | 'ship'>('car');
  const [meetStationId, setMeetStationId] = useState('stn_thrissur');
  const [friendInput, setFriendInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const destinationOptions = useMemo(() => {
    const items: Array<{
      key: string;
      label: string;
      x: number;
      z: number;
      districtId: DistrictId;
      stationId?: string;
    }> = [];
    for (const d of KERALA_DISTRICTS) {
      items.push({
        key: `dist:${d.id}`,
        label: `District: ${d.name}`,
        x: d.cx,
        z: d.cz,
        districtId: d.id,
      });
    }
    for (const st of KERALA_RAILWAY_STATIONS) {
      items.push({
        key: `stn:${st.id}`,
        label: `Railway Station: ${st.name} [${st.code}]`,
        x: st.x - 10,
        z: st.z,
        districtId: st.districtId,
        stationId: st.id,
      });
    }
    for (const sp of ALL_TOURIST_SPOTS) {
      items.push({
        key: `spot:${sp.id}`,
        label: `Landmark: ${sp.name}`,
        x: sp.x,
        z: sp.z,
        districtId: sp.districtId,
      });
    }
    return items;
  }, []);

  const selectedDestination = useMemo(
    () =>
      destinationOptions.find((d) => d.key === destChoiceKey) ??
      destinationOptions.find((d) => d.label.includes('Munnar')) ??
      destinationOptions[0],
    [destinationOptions, destChoiceKey]
  );

  const myGroup = useMemo(
    () => travelGroups.find((g) => g.memberIds.includes(player.id)) ?? null,
    [travelGroups, player.id]
  );

  const favorites = player.favoriteDestinations ?? [];

  const visibleMessages = messages.filter((m) => {
    if (chatChannel === 'private') return m.channel === 'private';
    if (chatChannel === 'group') return m.channel === 'group';
    if (chatChannel === 'nearby') return m.channel === 'nearby';
    return m.channel === 'global';
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean) return;
    onSendChat(
      chatChannel,
      clean,
      chatChannel === 'private' ? dmTarget.trim() : undefined,
      chatChannel === 'group' ? groupName : undefined
    );
    setChatInput('');
  };

  const copyInviteLink = () => {
    const link = `${window.location.origin}/?invite=${encodeURIComponent(player.username)}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-black/70">
      <div className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-2xl border border-[#d4a24c]/40 bg-[#121c16] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/20">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f5f1e6]">
              Nadverse Online Multiplayer, Friends & Proximity Voice
            </h2>
            <p className="text-xs text-[#aeb8ac]">
              {onlineConnected ? 'Real-Time Kerala Server Connected' : 'Connecting...'} · {remotePlayers.length + 1} Active Across 14 Districts
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyInviteLink}
              className="px-3 py-1.5 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-semibold text-[#f5f1e6] flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" /> {copiedInvite ? 'Link Copied!' : 'Invite Friends'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close multiplayer menu"
              className="p-2 rounded-lg bg-[#1c2b21] hover:bg-[#2a3f31] text-[#f5f1e6]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 border-b border-white/10 flex flex-wrap items-center gap-2 bg-[#0e1711]">
          <button
            type="button"
            onClick={() => setTab('online')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'online' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Online ({remotePlayers.length + 1})
          </button>
          <button
            type="button"
            onClick={() => setTab('groups')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'groups' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" /> Group Travel ({travelGroups.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('friends')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'friends' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" /> Friends ({player.friends.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('voice')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'voice' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            {voiceState.enabled && !voiceState.muted ? (
              <Mic className="w-3.5 h-3.5 text-[#4ade80]" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
            Voice Chat {voiceState.enabled ? '(Live)' : ''}
          </button>
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === 'chat' ? 'bg-[#d4a24c] text-[#111913]' : 'bg-[#19261d] text-[#d8e0d6]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> Live Chat ({messages.length})
          </button>
        </div>

        <div className="p-5 overflow-y-auto village-scroll flex-1 space-y-4">
          {tab === 'online' && (
            <>
              <div className="rounded-xl border border-[#d4a24c]/20 bg-[#17241c] p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#d4a24c]">Sync Multiplayer Emotes & Gestures</div>
                  <div className="text-[11px] text-[#9aa898]">
                    Synced in real time above your character for all nearby players.
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['wave', 'namaste', 'dance', 'cheer', 'clap'] as EmoteType[]).map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => onTriggerEmote(em)}
                      className="px-3 py-1.5 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-semibold text-[#f5f1e6] capitalize"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[#d4a24c]">Live Players Across Kerala</h3>
                {remotePlayers.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-[#16231b] p-4 text-xs text-[#aeb8ac]">
                    You are currently the first explorer online in this session. Open another browser tab or share the Invite Link above to walk together, ride in the same car, and talk via live proximity voice chat!
                  </div>
                ) : (
                  remotePlayers.map((rp) => {
                    const dist = getDistrictAt(rp.x, rp.z);
                    return (
                      <div
                        key={rp.id}
                        className="rounded-xl border border-white/10 bg-[#17241c] p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-bold text-[#f5f1e6] flex items-center gap-2">
                            <span>{rp.username}</span>
                            <span className="px-1.5 py-0.5 rounded bg-[#0f1913] text-[10px] font-semibold text-[#d4a24c]">
                              {dist.name}
                            </span>
                            {rp.speaking && (
                              <span className="px-1.5 py-0.5 rounded bg-[#166534] text-[10px] font-bold text-[#86efac]">
                                Speaking
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#9aa898] capitalize mt-0.5">
                            {rp.action} {rp.trainId ? '· On Train' : rp.vehicleSpecId ? '· Driving Vehicle' : ''} · Live ({Math.round(rp.x)},{' '}
                            {Math.round(rp.z)})
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onTravelToFriendLive(rp);
                              onClose();
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-xs font-bold text-white flex items-center gap-1"
                          >
                            <MapPin className="w-3.5 h-3.5" /> Meet Live
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onFollowFriendOnMap(rp);
                              onClose();
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1d3b53] hover:bg-[#234866] text-xs font-semibold text-[#e0f2fe] flex items-center gap-1"
                          >
                            <Navigation className="w-3.5 h-3.5" /> Follow GPS
                          </button>
                          {rp.trainId ? (
                            <button
                              type="button"
                              onClick={() => {
                                onJoinFriendTrain(rp);
                                onClose();
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-xs font-bold flex items-center gap-1"
                            >
                              <TrainFront className="w-3.5 h-3.5" /> Join Train
                            </button>
                          ) : rp.vehicleSpecId ? (
                            <button
                              type="button"
                              onClick={() => {
                                onBoardFriendVehicle(rp);
                                onClose();
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-bold text-[#f5f1e6] flex items-center gap-1"
                            >
                              <Car className="w-3.5 h-3.5" /> Join Car
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onRideTogether(rp.username)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1d3b53] text-xs font-semibold text-[#e0f2fe] flex items-center gap-1"
                            >
                              <Car className="w-3.5 h-3.5" /> Ride Invite
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onVisitHouse(rp.username, rp.houseX, rp.houseZ);
                              onClose();
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#203326] text-xs font-semibold text-[#f5f1e6] flex items-center gap-1"
                          >
                            <Home className="w-3.5 h-3.5" /> House
                          </button>
                          <button
                            type="button"
                            onClick={() => onInviteToHouse(rp.username)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#2b3f2f] text-xs font-semibold text-[#d4a24c]"
                          >
                            Invite
                          </button>
                          {!player.friends.includes(rp.username) && (
                            <button
                              type="button"
                              onClick={() => onAddFriend(rp.username)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold"
                            >
                              + Friend
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {tab === 'groups' && (
            <div className="space-y-4">
              {/* Create / Current Travel Group + Shared Destination Planner */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#d4a24c]/30 bg-[#16231b] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#f5f1e6] flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-[#d4a24c]" />
                      {myGroup ? `Active Group: ${myGroup.name}` : 'Create a Kerala Travel Group'}
                    </h3>
                    {myGroup && (
                      <button
                        type="button"
                        onClick={onLeaveTravelGroup}
                        className="px-2.5 py-1 rounded bg-[#3b1c1c] text-[11px] font-semibold text-[#fca5a5]"
                      >
                        Leave Group
                      </button>
                    )}
                  </div>

                  {!myGroup ? (
                    <div className="space-y-2.5">
                      <p className="text-xs text-[#aeb8ac]">
                        Form a multiplayer travel group to plan shared trips across all 14 districts by car, bike, bus, train, boat, or ship!
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          placeholder="Group name (e.g., Munnar Squad)"
                          aria-label="New travel group name"
                          className="flex-1 rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-3 py-2 text-xs text-[#f5f1e6]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (newGroupName.trim()) {
                              onCreateTravelGroup(newGroupName.trim());
                            }
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-xs font-bold flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Create
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="text-xs text-[#aeb8ac]">
                        Leader: <strong className="text-[#f5f1e6]">{myGroup.leaderUsername}</strong> · Members (
                        {myGroup.memberIds.length}):{' '}
                        <span className="text-[#86efac]">
                          {myGroup.memberUsernames.join(', ')}
                        </span>
                      </div>

                      {myGroup.destination && (
                        <div className="rounded-lg border border-[#4ade80]/30 bg-[#0f1c14] p-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10px] uppercase text-[#86efac] font-bold">
                              Shared Destination ({myGroup.destination.transportMode})
                            </div>
                            <div className="text-xs font-bold text-[#f5f1e6] truncate">
                              {myGroup.destination.label}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (myGroup.destination) {
                                onTravelToDestination(
                                  myGroup.destination.x,
                                  myGroup.destination.z,
                                  myGroup.destination.label,
                                  myGroup.destination.transportMode
                                );
                                onClose();
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-bold text-[#f5f1e6] shrink-0"
                          >
                            Go Together
                          </button>
                        </div>
                      )}

                      {remotePlayers.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {remotePlayers
                            .filter((rp) => !myGroup.memberIds.includes(rp.id))
                            .map((rp) => (
                              <button
                                key={rp.id}
                                type="button"
                                onClick={() => onInviteToTravelGroup(rp.username, myGroup.id)}
                                className="px-2.5 py-1 rounded bg-[#1d3b53] hover:bg-[#244a69] text-[11px] font-semibold text-[#e0f2fe]"
                              >
                                + Invite {rp.username}
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quick Group Actions: Meet at Station & Group Photo */}
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <div className="text-[11px] font-bold text-[#d4a24c]">Meet Friends at Railway Station & Group Photo</div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        aria-label="Select station to meet friends"
                        value={meetStationId}
                        onChange={(e) => setMeetStationId(e.target.value)}
                        className="flex-1 min-w-[160px] rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-2.5 py-1.5 text-xs text-[#f5f1e6]"
                      >
                        {KERALA_RAILWAY_STATIONS.map((s) => (
                          <option key={s.id} value={s.id}>
                            [{s.code}] {s.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const st = KERALA_RAILWAY_STATIONS.find((s) => s.id === meetStationId);
                          if (st) onMeetFriendsAtStation(st.id, st.name);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-semibold text-[#f5f1e6] flex items-center gap-1"
                      >
                        <TrainFront className="w-3.5 h-3.5" /> Meet Here
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCaptureGroupPhoto();
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#1e3a5f] hover:bg-[#284b7a] text-xs font-semibold text-[#e0f2fe] flex items-center gap-1"
                      >
                        <Camera className="w-3.5 h-3.5" /> Group Photo
                      </button>
                    </div>
                  </div>
                </div>

                {/* Shared Destination & Transport Mode Picker */}
                <div className="rounded-xl border border-white/10 bg-[#16231b] p-4 space-y-3">
                  <h3 className="text-sm font-bold text-[#d4a24c]">Plan Destination & Transport Mode</h3>
                  <div>
                    <label className="block text-[11px] text-[#aeb8ac] mb-1">Choose Kerala Destination</label>
                    <select
                      aria-label="Group destination selector"
                      value={destChoiceKey}
                      onChange={(e) => setDestChoiceKey(e.target.value)}
                      className="w-full rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-3 py-2 text-xs text-[#f5f1e6]"
                    >
                      {destinationOptions.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#aeb8ac] mb-1">Transport Mode</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['car', 'bike', 'bus', 'train', 'boat', 'ship'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setTransportMode(mode)}
                          className={`py-1.5 rounded-lg text-xs font-semibold capitalize ${
                            transportMode === mode
                              ? 'bg-[#d4a24c] text-[#111913]'
                              : 'bg-[#0f1913] text-[#aeb8ac]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedDestination) return;
                        if (myGroup) {
                          onSetGroupDestination({
                            groupId: myGroup.id,
                            label: selectedDestination.label,
                            x: selectedDestination.x,
                            z: selectedDestination.z,
                            districtId: selectedDestination.districtId,
                            stationId: selectedDestination.stationId,
                            transportMode,
                          });
                        } else {
                          onTravelToDestination(
                            selectedDestination.x,
                            selectedDestination.z,
                            selectedDestination.label,
                            transportMode
                          );
                          onClose();
                        }
                      }}
                      className="flex-1 py-2 px-3 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-xs font-bold"
                    >
                      {myGroup ? 'Set Group Destination' : 'Start Trip Now'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedDestination) return;
                        onAddFavoriteDestination({
                          id: `fav_${Date.now()}`,
                          label: selectedDestination.label.replace(/^(District|Landmark|Railway Station):\s*/, ''),
                          districtId: selectedDestination.districtId,
                          x: selectedDestination.x,
                          z: selectedDestination.z,
                          transportMode,
                        });
                      }}
                      className="py-2 px-3 rounded-lg bg-[#215732] hover:bg-[#2a6d3f] text-xs font-semibold text-[#f5f1e6] flex items-center gap-1"
                    >
                      <Heart className="w-3.5 h-3.5" /> Save Fav
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Server Travel Groups */}
              {travelGroups.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-[#d4a24c]">Open Travel Groups in Kerala ({travelGroups.length})</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {travelGroups.map((grp) => {
                      const isMember = grp.memberIds.includes(player.id);
                      return (
                        <div
                          key={grp.id}
                          className="rounded-xl border border-white/10 bg-[#17241c] p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#f5f1e6] truncate">{grp.name}</div>
                            <div className="text-[11px] text-[#9aa898] truncate">
                              {grp.memberIds.length} travellers ·{' '}
                              {grp.destination ? `${grp.destination.label} (${grp.destination.transportMode})` : 'Planning route'}
                            </div>
                          </div>
                          {isMember ? (
                            <span className="px-2 py-1 rounded bg-[#166534] text-[#86efac] text-[10px] font-bold shrink-0">
                              Joined
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onJoinTravelGroup(grp.id)}
                              className="px-3 py-1 rounded bg-[#d4a24c] text-[#111913] text-xs font-bold shrink-0"
                            >
                              Join
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Saved Favourite Destinations */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#d4a24c] flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5 text-[#f43f5e]" /> Favourite Kerala Destinations ({favorites.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      onAddFavoriteDestination({
                        id: `fav_cur_${Date.now()}`,
                        label: hud.locationName,
                        districtId: hud.districtId,
                        x: Math.round(hud.x),
                        z: Math.round(hud.z),
                        transportMode: 'car',
                      })
                    }
                    className="px-2.5 py-1 rounded bg-[#1b2e21] hover:bg-[#24402d] text-[11px] font-semibold text-[#d4a24c]"
                  >
                    + Save Current Spot
                  </button>
                </div>

                {favorites.length === 0 ? (
                  <p className="text-xs text-[#9aa898]">
                    Save your favourite beaches, hill stations, waterfalls, or railway stations here for instant 1-click group travel!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {favorites.map((fav) => (
                      <div
                        key={fav.id}
                        className="rounded-lg bg-[#16231b] border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#f5f1e6] truncate">{fav.label}</div>
                          <div className="text-[10px] text-[#9aa898] capitalize">
                            {fav.districtId} · Preferred: {fav.transportMode ?? 'car'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onTravelToDestination(fav.x, fav.z, fav.label, fav.transportMode);
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded bg-[#215732] text-[11px] font-semibold text-[#f5f1e6]"
                          >
                            Travel
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove favourite ${fav.label}`}
                            onClick={() => onRemoveFavoriteDestination(fav.id)}
                            className="p-1 text-[#94a3b8] hover:text-[#f87171]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'friends' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (friendInput.trim()) {
                    onAddFriend(friendInput.trim());
                    setFriendInput('');
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={friendInput}
                  onChange={(e) => setFriendInput(e.target.value)}
                  placeholder="Enter player username to add friend..."
                  aria-label="Friend username"
                  className="flex-1 rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-3 py-2 text-xs text-[#f5f1e6]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold"
                >
                  Add Friend
                </button>
              </form>

              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[#d4a24c]">My Friends List (Live Tracking)</h3>
                {player.friends.length === 0 ? (
                  <p className="text-xs text-[#9aa898]">No friends added yet. Add any registered resident below!</p>
                ) : (
                  player.friends.map((fname) => {
                    const liveRp = remotePlayers.find((r) => r.username.toLowerCase() === fname.toLowerCase());
                    const info = directoryPlayers.find((d) => d.username.toLowerCase() === fname.toLowerCase());
                    const liveDistrict = liveRp ? getDistrictAt(liveRp.x, liveRp.z).name : null;
                    return (
                      <div
                        key={fname}
                        className="rounded-xl border border-white/10 bg-[#17241c] p-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#f5f1e6] flex items-center gap-1.5">
                            <span>{fname}</span>
                            {liveRp ? (
                              <span className="px-1.5 py-0.5 rounded bg-[#166534] text-[#86efac] text-[10px]">
                                Online · {liveDistrict}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#9aa898]">Offline</span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#9aa898]">
                            {liveRp
                              ? `Currently ${liveRp.action} at (${Math.round(liveRp.x)}, ${Math.round(liveRp.z)})`
                              : info?.houseName ?? 'Kerala Resident'}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {liveRp && (
                            <button
                              type="button"
                              onClick={() => {
                                onTravelToFriendLive(liveRp);
                                onClose();
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0284c7] text-xs font-bold text-white"
                            >
                              Meet Live
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onVisitHouse(fname, info?.houseX ?? -58, info?.houseZ ?? 20);
                              onClose();
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#215732] text-xs font-semibold text-[#f5f1e6]"
                          >
                            Visit House
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDmTarget(fname);
                              setChatChannel('private');
                              setTab('chat');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1d3b53] text-xs font-semibold text-[#e0f2fe]"
                          >
                            Message
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveFriend(fname)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#3b1c1c] text-xs text-[#fca5a5]"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {directoryPlayers.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <h3 className="text-xs font-bold text-[#d4a24c]">Registered Residents</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {directoryPlayers
                      .filter((d) => d.username !== player.username)
                      .map((d) => (
                        <div
                          key={d.id}
                          className="rounded-lg bg-[#16231b] border border-white/10 px-3 py-2 flex items-center justify-between"
                        >
                          <div>
                            <div className="text-xs font-semibold text-[#f5f1e6]">{d.username}</div>
                            <div className="text-[10px] text-[#9aa898]">{d.online ? 'Online Now' : 'Resident'}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddFriend(d.username)}
                            className="px-2.5 py-1 rounded bg-[#215732] text-[11px] font-semibold text-[#f5f1e6]"
                          >
                            + Friend
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'voice' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#22c55e]/35 bg-[#14251c] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#f5f1e6] flex items-center gap-2">
                    <Radio className="w-4 h-4 text-[#4ade80]" /> Real-Time WebRTC Proximity Voice Chat
                  </div>
                  <p className="text-xs text-[#b5c7ba] mt-0.5">
                    Voices naturally get louder as friends walk closer, fade out with distance, and stay crystal-clear inside shared vehicles or voice groups.
                  </p>
                </div>
                {voiceState.enabled ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={onToggleVoiceMute}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                        voiceState.muted
                          ? 'bg-[#dc2626] text-white'
                          : 'bg-[#215732] text-[#f5f1e6]'
                      }`}
                    >
                      {voiceState.muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                      {voiceState.muted ? 'Unmute Mic' : 'Mute Mic'}
                    </button>
                    <button
                      type="button"
                      onClick={onDisableVoice}
                      className="px-3 py-2 rounded-lg bg-[#2b1a1a] text-xs font-semibold text-[#fca5a5]"
                    >
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onEnableVoice}
                    className="px-4 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e1b462] text-[#111913] text-xs font-bold flex items-center gap-1.5"
                  >
                    <Mic className="w-3.5 h-3.5" /> Enable Microphone & Join Voice
                  </button>
                )}
              </div>

              {voiceState.error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#ef4444]/50 bg-[#3a1618] px-3.5 py-2.5 text-xs text-[#fecaca]"
                >
                  {voiceState.error}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#16231b] p-4 space-y-3">
                  <h3 className="text-xs font-bold text-[#d4a24c]">Voice Mode & Push-to-Talk</h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['proximity', 'Proximity 3D'],
                        ['vehicle', 'In-Vehicle'],
                        ['group', 'Group Voice'],
                      ] as const
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onSetVoiceMode(m, groupName)}
                        className={`py-2 rounded-lg text-xs font-semibold ${
                          voiceState.mode === m
                            ? 'bg-[#d4a24c] text-[#111913]'
                            : 'bg-[#0f1913] text-[#aeb8ac]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {voiceState.mode === 'group' && (
                    <div>
                      <label className="block text-[11px] text-[#aeb8ac] mb-1">Group Voice Channel Name</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={groupName}
                          onChange={(e) => setGroupName(e.target.value)}
                          className="flex-1 rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-2.5 py-1.5 text-xs text-[#f5f1e6]"
                        />
                        <button
                          type="button"
                          onClick={() => onSetVoiceMode('group', groupName)}
                          className="px-3 py-1.5 rounded-lg bg-[#215732] text-xs font-semibold text-[#f5f1e6]"
                        >
                          Join
                        </button>
                      </div>
                    </div>
                  )}

                  <label className="flex items-center justify-between text-xs text-[#e5e9e4] pt-1">
                    <span>Push-to-Talk Mode (Hold [T] to Speak)</span>
                    <input
                      type="checkbox"
                      checked={voiceState.pushToTalk}
                      onChange={(e) => onTogglePushToTalk(e.target.checked)}
                      className="accent-[#d4a24c] w-4 h-4"
                    />
                  </label>

                  <div>
                    <div className="flex justify-between text-xs text-[#aeb8ac] mb-1">
                      <span className="flex items-center gap-1">
                        <Volume2 className="w-3.5 h-3.5" /> Speaker Volume
                      </span>
                      <span className="font-mono-num">{Math.round(voiceState.speakerVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={voiceState.speakerVolume}
                      onChange={(e) => onSetVoiceVolume(Number(e.target.value))}
                      className="w-full accent-[#d4a24c]"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#16231b] p-4 space-y-2.5">
                  <h3 className="text-xs font-bold text-[#d4a24c]">
                    Nearby Audible Voices ({voiceState.activePeers.length})
                  </h3>
                  {voiceState.activePeers.length === 0 ? (
                    <p className="text-xs text-[#9aa898]">
                      {voiceState.enabled
                        ? 'Microphone active. Move within 34m of another voice-enabled player or join the same vehicle/group to hear each other live.'
                        : 'Enable your microphone above to connect live peer-to-peer spatial voice.'}
                    </p>
                  ) : (
                    voiceState.activePeers.map((peer) => (
                      <div
                        key={peer.playerId}
                        className="rounded-lg bg-[#0f1913] px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#f5f1e6]">{peer.username}</div>
                          <div className="text-[10px] text-[#9aa898]">{peer.distance}m away</div>
                        </div>
                        <div className="w-24">
                          <div className="h-1.5 rounded-full bg-[#1a2920] overflow-hidden">
                            <div
                              className="h-full bg-[#4ade80] rounded-full"
                              style={{ width: `${Math.round(peer.gain * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'chat' && (
            <div className="flex flex-col h-[380px]">
              <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                {(
                  [
                    ['global', 'Kerala Global'],
                    ['nearby', 'Nearby Players'],
                    ['private', 'Private DM'],
                    ['group', 'Group Chat'],
                  ] as const
                ).map(([ch, label]) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setChatChannel(ch)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold ${
                      chatChannel === ch ? 'bg-[#215732] text-[#f5f1e6]' : 'bg-[#17241c] text-[#aeb8ac]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                {chatChannel === 'private' && (
                  <input
                    type="text"
                    value={dmTarget}
                    onChange={(e) => setDmTarget(e.target.value)}
                    placeholder="Recipient username"
                    aria-label="Private message recipient"
                    className="rounded-md border border-[#d4a24c]/30 bg-[#0d1510] px-2.5 py-1 text-xs text-[#f5f1e6] w-40"
                  />
                )}
                {chatChannel === 'group' && (
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Group name"
                    aria-label="Group chat room name"
                    className="rounded-md border border-[#d4a24c]/30 bg-[#0d1510] px-2.5 py-1 text-xs text-[#f5f1e6] w-40"
                  />
                )}
              </div>

              <div className="flex-1 rounded-xl border border-white/10 bg-[#0d1510] p-3 overflow-y-auto village-scroll space-y-2 mb-3">
                {visibleMessages.length === 0 ? (
                  <div className="text-xs text-[#7c8c7e]">No messages in this channel yet. Say Namaste to Kerala!</div>
                ) : (
                  visibleMessages.map((m) => (
                    <div key={m.id} className="text-xs leading-relaxed">
                      <span className="font-bold text-[#d4a24c]">{m.senderName}</span>
                      {m.recipientName && <span className="text-[#7dd3fc]"> → {m.recipientName}</span>}
                      {m.groupName && <span className="text-[#86efac]"> [{m.groupName}]</span>}
                      <span className="text-[#f5f1e6]">: {m.text}</span>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSend} className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={`Message ${chatChannel}...`}
                  aria-label="Chat message input"
                  maxLength={300}
                  className="flex-1 rounded-lg border border-[#d4a24c]/30 bg-[#0d1510] px-3 py-2 text-xs text-[#f5f1e6]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#d4a24c] text-[#111913] text-xs font-bold flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" /> Send
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
