import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD, type ActiveModalType } from './components/GameHUD';
import { TitleScreen } from './components/TitleScreen';
import { DistrictsModal } from './components/modals/DistrictsModal';
import { FarmingModal } from './components/modals/FarmingModal';
import { HospitalModal } from './components/modals/HospitalModal';
import { HouseModal } from './components/modals/HouseModal';
import {
  InventoryModal,
  PauseModal,
  ProfileModal,
  SettingsModal,
} from './components/modals/InventoryProfileSettingsModals';
import { MapModal } from './components/modals/MapModal';
import { MultiplayerModal } from './components/modals/MultiplayerModal';
import { PetrolStationModal } from './components/modals/PetrolStationModal';
import { RailwayModal } from './components/modals/RailwayModal';
import { ShopModal } from './components/modals/ShopModal';
import { VehiclesModal } from './components/modals/VehiclesModal';
import { NadverseEngine } from './game/engine';
import { MultiplayerClient, apiRequest, persistPlayerSave } from './game/multiplayerClient';
import { ProximityVoiceEngine } from './game/voiceChat';
import { advanceFarmPlots, calculateShopRevenue, stepDailyVitals } from './game/worldLogic';
import {
  CROP_CATALOG,
  DEFAULT_APPEARANCE,
  DEFAULT_SETTINGS,
  SHOP_LOCATIONS,
  VEHICLE_CATALOG,
  createStarterHouse,
} from './shared/catalog';
import {
  ALL_TOURIST_SPOTS,
  KERALA_HOSPITALS,
  KERALA_PETROL_STATIONS,
} from './shared/keralaDistricts';
import { KERALA_RAILWAY_STATIONS } from './shared/railway';
import type {
  CharacterAppearance,
  ChatMessage,
  CropId,
  DistrictId,
  EmoteType,
  FarmPlot,
  FavoriteDestination,
  GameSettings,
  HouseData,
  HudSnapshot,
  InteractableTarget,
  MapPin,
  PlayerSaveData,
  RemotePlayerState,
  SeasonType,
  ShopCatalogItem,
  ShopLocation,
  ShopType,
  TravelGroupState,
  VehicleSpec,
  VoiceMode,
  VoiceStateSnapshot,
  WeatherType,
} from './shared/types';

const INITIAL_HUD: HudSnapshot = {
  x: -8,
  y: 0,
  z: 16,
  yaw: 0.4,
  speedKmh: 0,
  action: 'idle',
  inWater: false,
  insideHouseId: null,
  insideHospitalId: null,
  onShipId: null,
  onTrainId: null,
  activeVehicle: null,
  nearestInteractable: null,
  timeOfDay: 9.2,
  weather: 'sunny',
  season: 'harvest',
  districtId: 'thrissur',
  districtName: 'Thrissur',
  locationName: 'Nadverse Village Square',
  fps: 60,
};

const INITIAL_VOICE_STATE: VoiceStateSnapshot = {
  enabled: false,
  muted: false,
  pushToTalk: false,
  pttPressed: false,
  speakerVolume: 0.85,
  mode: 'proximity',
  groupName: 'Kerala Travellers',
  speaking: false,
  activePeers: [],
  error: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NadverseEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const voiceEngineRef = useRef<ProximityVoiceEngine | null>(null);
  const tokenRef = useRef<string | null>(null);

  const [gameState, setGameState] = useState<'title' | 'playing' | 'paused'>('title');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [player, setPlayer] = useState<PlayerSaveData | null>(null);
  const playerRef = useRef<PlayerSaveData | null>(null);
  playerRef.current = player;

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const hudRef = useRef<HudSnapshot>(INITIAL_HUD);
  hudRef.current = hud;

  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [activeHospitalId, setActiveHospitalId] = useState<string>(KERALA_HOSPITALS[0].id);
  const [activePetrolId, setActivePetrolId] = useState<string>(KERALA_PETROL_STATIONS[0].id);
  const [activeStationId, setActiveStationId] = useState<string | null>(null);
  const [initialShopType, setInitialShopType] = useState<ShopType>('tea_shop');
  const [activeRouteTarget, setActiveRouteTarget] = useState<{ x: number; z: number; label: string } | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayerState[]>([]);
  const remotePlayersRef = useRef<RemotePlayerState[]>([]);
  remotePlayersRef.current = remotePlayers;
  const [travelGroups, setTravelGroups] = useState<TravelGroupState[]>([]);
  const travelGroupsRef = useRef<TravelGroupState[]>([]);
  travelGroupsRef.current = travelGroups;
  const [directoryPlayers, setDirectoryPlayers] = useState<
    Array<{ id: string; username: string; houseX: number; houseZ: number; houseName: string; online: boolean }>
  >([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [onlineConnected, setOnlineConnected] = useState(false);
  const [voiceState, setVoiceState] = useState<VoiceStateSnapshot>(INITIAL_VOICE_STATE);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  // Sync body dataset.state for accessibility & automation clarity
  useEffect(() => {
    document.body.dataset.state = gameState;
    engineRef.current?.setMode(gameState);
  }, [gameState]);

  const updatePlayer = useCallback((updater: (prev: PlayerSaveData) => PlayerSaveData) => {
    setPlayer((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      playerRef.current = next;
      return next;
    });
  }, []);

  const handleSaveProgress = useCallback(
    async (silent = false) => {
      const token = tokenRef.current;
      const current = playerRef.current;
      if (!token || !current) return;
      const withPos: PlayerSaveData = {
        ...current,
        position: { x: hudRef.current.x, y: hudRef.current.y, z: hudRef.current.z },
        yaw: hudRef.current.yaw,
        currentDistrictId: hudRef.current.districtId,
      };
      try {
        await persistPlayerSave(token, withPos);
        if (!silent) showToast('Village progress saved to database.');
      } catch {
        if (!silent) showToast('Could not save right now. Will retry automatically.');
      }
    },
    [showToast]
  );

  // World interaction handler (stable via ref inside engine)
  const handleWorldInteract = useCallback(
    (target: InteractableTarget) => {
      const p = playerRef.current;
      const engine = engineRef.current;
      if (!p || !engine) return;

      switch (target.kind) {
        case 'house_door': {
          const hid = target.refId;
          const house = p.houses.find((h) => h.id === hid);
          if (!house) return;
          const nextOpen = !house.doorOpen;
          updatePlayer((prev) => ({
            ...prev,
            houses: prev.houses.map((h) => (h.id === hid ? { ...h, doorOpen: nextOpen } : h)),
          }));
          engine.audio.playActionChime('door');
          if (nextOpen) {
            engine.teleportPlayer(house.x, house.z + 1.4, house.id);
            showToast(`Opened door and entered ${house.name}.`);
          } else {
            engine.teleportPlayer(house.x, house.z + 6.8, null);
            showToast(`Closed ${house.name} front door.`);
          }
          break;
        }
        case 'house_bed': {
          engine.triggerTimedAction('sleep', 3.5);
          updatePlayer((prev) => ({
            ...prev,
            vitals: { ...prev.vitals, sleep: 100, energy: 100 },
          }));
          engine.setAtmosphere({ timeOfDay: 7.0 });
          showToast('Slept soundly in bed! Morning arrived — Sleep & Energy 100%.');
          break;
        }
        case 'house_stove': {
          engine.triggerTimedAction('eat', 2.8);
          updatePlayer((prev) => ({
            ...prev,
            vitals: {
              ...prev.vitals,
              hunger: Math.min(100, prev.vitals.hunger + 55),
              energy: Math.min(100, prev.vitals.energy + 25),
            },
          }));
          showToast('Cooked hot Kerala Appam & Stew in your kitchen! Hunger restored.');
          break;
        }
        case 'house_sofa': {
          engine.triggerTimedAction('sit', 4.0);
          updatePlayer((prev) => ({
            ...prev,
            vitals: { ...prev.vitals, energy: Math.min(100, prev.vitals.energy + 25) },
          }));
          showToast('Relaxing on the teak living room sofa.');
          break;
        }
        case 'house_tv': {
          engine.triggerTimedAction('sit', 3.5);
          showToast('Watching Nadverse Village News & Evening Cinema on TV.');
          break;
        }
        case 'house_computer': {
          setActiveModal('shop');
          showToast('Opened Village Business Network on your home computer.');
          break;
        }
        case 'shop': {
          const shop = SHOP_LOCATIONS.find((s) => s.id === target.refId);
          if (shop?.type === 'dealership') {
            setActiveModal('vehicles');
          } else {
            if (shop) setInitialShopType(shop.type);
            setActiveModal('shop');
          }
          break;
        }
        case 'farm': {
          engine.triggerTimedAction('farm', 2.0);
          setActiveModal('farming');
          break;
        }
        case 'tree': {
          engine.startClimbingTree(target.x, target.z);
          updatePlayer((prev) => {
            const existing = prev.inventory.find((i) => i.id === 'item_tender_coconut');
            const inv = existing
              ? prev.inventory.map((i) => (i.id === 'item_tender_coconut' ? { ...i, quantity: i.quantity + 1 } : i))
              : [
                  ...prev.inventory,
                  {
                    id: 'item_tender_coconut',
                    name: 'Tender Coconut (Karikku)',
                    category: 'drink' as const,
                    quantity: 1,
                    price: 45,
                    hydrationRestore: 55,
                    energyRestore: 18,
                  },
                ];
            return { ...prev, inventory: inv };
          });
          showToast('Climbing coconut palm! Picked fresh Tender Coconut (W/S to climb, Space to hop down).');
          break;
        }
        case 'petrol':
        case 'petrol_shop':
        case 'petrol_service': {
          const stationId = target.refId ?? KERALA_PETROL_STATIONS[0].id;
          setActivePetrolId(stationId);
          setActiveModal('petrol');
          break;
        }
        case 'hospital_door': {
          const hid = target.refId ?? KERALA_HOSPITALS[0].id;
          const isOpen = engine.toggleHospitalDoor(hid);
          const hosp = KERALA_HOSPITALS.find((h) => h.id === hid);
          showToast(
            isOpen
              ? `Entered ${hosp?.name ?? 'Hospital'}. Visit Reception, Doctor, Emergency Beds, or Pharmacy inside!`
              : `Exited ${hosp?.name ?? 'Hospital'}.`
          );
          break;
        }
        case 'hospital_reception':
        case 'hospital_doctor':
        case 'hospital_bed':
        case 'hospital_pharmacy': {
          const hid = target.refId ?? hudRef.current.insideHospitalId ?? KERALA_HOSPITALS[0].id;
          setActiveHospitalId(hid);
          setActiveModal('hospital');
          break;
        }
        case 'ship_board': {
          if (target.refId) {
            engine.boardWalkableShip(target.refId);
          }
          break;
        }
        case 'glass_bridge': {
          if (target.refId) {
            engine.stepOnGlassBridge(target.refId);
          }
          break;
        }
        case 'district_board': {
          setActiveModal('districts');
          break;
        }
        case 'wardrobe': {
          setActiveModal('profile');
          break;
        }
        case 'station_ticket': {
          setActiveStationId(target.refId ?? hudRef.current.nearStationId ?? 'stn_thrissur');
          setActiveModal('railway');
          break;
        }
        case 'station_waiting': {
          engine.triggerTimedAction('sit', 3.5);
          setActiveStationId(target.refId ?? hudRef.current.nearStationId ?? 'stn_thrissur');
          showToast('Seated in the Railway Waiting Room. Open Trains to check live arrival schedules!');
          break;
        }
        case 'train_board': {
          if (target.refId) {
            engine.boardTrain(target.refId, 1, 0);
          } else {
            setActiveModal('railway');
          }
          break;
        }
        case 'remote_vehicle': {
          const driverId = target.refId;
          if (driverId && engine.boardRemoteVehicle(driverId, 1)) {
            mpClientRef.current?.sendBoardVehicle(driverId, 1);
          }
          break;
        }
        case 'fishing': {
          engine.triggerTimedAction('fish', 3.0);
          updatePlayer((prev) => {
            const existing = prev.inventory.find((i) => i.id === 'fish_karimeen');
            const inv = existing
              ? prev.inventory.map((i) => (i.id === 'fish_karimeen' ? { ...i, quantity: i.quantity + 1 } : i))
              : [
                  ...prev.inventory,
                  {
                    id: 'fish_karimeen',
                    name: 'Fresh Pearl Spot (Karimeen)',
                    category: 'fish' as const,
                    quantity: 1,
                    price: 165,
                    hungerRestore: 45,
                  },
                ];
            return { ...prev, inventory: inv };
          });
          engine.audio.playActionChime('coin');
          showToast('Caught a fresh Backwater Karimeen fish! Added to backpack.');
          break;
        }
        case 'grass': {
          engine.triggerTimedAction('cut_grass', 2.4);
          updatePlayer((prev) => ({ ...prev, money: prev.money + 75 }));
          showToast('Trimmed the village meadow grass cleanly (+₹75 village upkeep reward).');
          break;
        }
        case 'playground': {
          engine.triggerEmote('cheer');
          updatePlayer((prev) => ({
            ...prev,
            vitals: { ...prev.vitals, energy: Math.max(15, prev.vitals.energy - 8) },
          }));
          showToast('Played an evening match at the Village Playground!');
          break;
        }
        case 'festival': {
          engine.triggerEmote('dance');
          mpClientRef.current?.sendEmote('dance');
          showToast('Celebrating at the Nadverse Festival Square!');
          break;
        }
        default:
          break;
      }
    },
    [showToast, updatePlayer]
  );

  const handleWorldInteractRef = useRef(handleWorldInteract);
  handleWorldInteractRef.current = handleWorldInteract;

  // Mount Three.js Engine ONCE (strictly isolated from React HUD re-renders)
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new NadverseEngine(mountRef.current, DEFAULT_APPEARANCE, DEFAULT_SETTINGS, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onInteract: (target) => handleWorldInteractRef.current(target),
      onVehicleStateChange: (active) => {
        if (active) {
          const spec = VEHICLE_CATALOG.find((v) => v.id === active.specId);
          showToast(
            active.isPassenger
              ? `Riding as passenger in ${spec?.name ?? 'Vehicle'} · F Exit`
              : `Driving ${spec?.name ?? 'Vehicle'} · WASD Drive · G Doors · L Lights · V Interior · F Exit`
          );
        } else {
          mpClientRef.current?.sendLeaveVehicle();
        }
      },
      onCrashImpact: (healthDelta) => {
        updatePlayer((prev) => {
          const nextHealth = Math.max(10, (prev.vitals.health ?? 100) + healthDelta);
          return { ...prev, vitals: { ...prev.vitals, health: nextHealth } };
        });
        showToast('Collision impact! Visit any Kerala Hospital to heal or a Petrol Station to repair.');
      },
      onPlayerBroadcast: (payload) => {
        const pid = playerRef.current?.id;
        const myGrp = pid ? travelGroupsRef.current.find((g) => g.memberIds.includes(pid)) : undefined;
        mpClientRef.current?.sendPlayerState({
          ...payload,
          travelGroupId: myGrp?.id ?? null,
          appearance: playerRef.current?.appearance,
        });
      },
      onToast: (msg) => showToast(msg),
    });
    engineRef.current = engine;

    const voice = new ProximityVoiceEngine(
      {
        sendRtcOffer: (id, sdp) => mpClientRef.current?.sendRtcOffer(id, sdp),
        sendRtcAnswer: (id, sdp) => mpClientRef.current?.sendRtcAnswer(id, sdp),
        sendRtcIce: (id, cand) => mpClientRef.current?.sendRtcIce(id, cand),
        sendVoiceState: (speaking, group) => mpClientRef.current?.sendVoiceState(speaking, group),
      },
      (snap) => setVoiceState(snap)
    );
    voiceEngineRef.current = voice;

    return () => {
      voice.dispose();
      voiceEngineRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, [showToast, updatePlayer]);

  // Sync houses, farms, appearance, and settings into 3D engine when changed
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !player) return;
    eng.syncHouses(player.houses);
  }, [player?.houses]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !player) return;
    eng.syncFarms(player.farms);
  }, [player?.farms]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !player) return;
    eng.applySettings(player.settings);
  }, [player?.settings]);

  useEffect(() => {
    engineRef.current?.syncRemotePlayers(remotePlayers);
  }, [remotePlayers]);

  // Connect real-time WebSocket multiplayer client after auth
  const enterWorldWithSession = useCallback(
    (token: string, loadedPlayer: PlayerSaveData) => {
      tokenRef.current = token;
      setPlayer(loadedPlayer);
      playerRef.current = loadedPlayer;
      setGameState('playing');
      setAuthError(null);

      const eng = engineRef.current;
      if (eng) {
        eng.setPlayerIdentity(loadedPlayer.username, loadedPlayer.appearance);
        eng.syncHouses(loadedPlayer.houses);
        eng.syncFarms(loadedPlayer.farms);
        eng.syncOwnedVehicles(loadedPlayer.ownedVehicles);
        eng.applySettings(loadedPlayer.settings);
        eng.teleportPlayer(loadedPlayer.position.x, loadedPlayer.position.z, null);
      }

      voiceEngineRef.current?.setLocalPlayerId(loadedPlayer.id);
      voiceEngineRef.current?.setSpeakerVolume(loadedPlayer.settings.voiceVolume ?? 0.85);

      mpClientRef.current?.disconnect();
      const client = new MultiplayerClient({
        onConnected: () => setOnlineConnected(true),
        onDisconnected: () => setOnlineConnected(false),
        onWorldInit: (others, history, serverTimeMs, groups) => {
          setRemotePlayers(others);
          setMessages(history);
          if (typeof serverTimeMs === 'number') {
            engineRef.current?.syncServerTime(serverTimeMs);
          }
          if (groups) {
            setTravelGroups(groups);
          }
        },
        onGroupsSync: (groups) => {
          setTravelGroups(groups);
        },
        onPlayerJoined: (joined) => {
          setRemotePlayers((prev) =>
            prev.some((x) => x.id === joined.id) ? prev : [...prev, joined]
          );
          showToast(`${joined.username} joined Kerala online.`);
        },
        onPlayerLeft: (pid, uname) => {
          voiceEngineRef.current?.removePeer(pid);
          setRemotePlayers((prev) => prev.filter((x) => x.id !== pid));
          if (uname) showToast(`${uname} left the session.`);
        },
        onPlayerState: (updated) => {
          setRemotePlayers((prev) => {
            const exists = prev.some((x) => x.id === updated.id);
            return exists
              ? prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x))
              : [...prev, updated];
          });
        },
        onEmote: (pid, uname, emote) => {
          setRemotePlayers((prev) =>
            prev.map((x) => (x.id === pid ? { ...x, emote, emoteUntil: Date.now() + 4000 } : x))
          );
          if (uname !== loadedPlayer.username) {
            showToast(`${uname} performed ${emote}!`);
          }
        },
        onChatMessage: (message) => {
          setMessages((prev) =>
            prev.some((m) => m.id === message.id) ? prev : [...prev.slice(-79), message]
          );
        },
        onInviteNotice: (text, x, z) => {
          showToast(text);
          setActiveRouteTarget({ x, z, label: 'Friend Invite' });
          engineRef.current?.setNavigationTarget({ x, z, label: 'Friend Invite' });
        },
        onPassengerJoined: (_pid, uname) => {
          showToast(`${uname} boarded your vehicle as a passenger!`);
        },
        onRtcOffer: (fromId, fromName, sdp) => {
          void voiceEngineRef.current?.handleOffer(fromId, fromName, sdp);
        },
        onRtcAnswer: (fromId, sdp) => {
          void voiceEngineRef.current?.handleAnswer(fromId, sdp);
        },
        onRtcIce: (fromId, cand) => {
          void voiceEngineRef.current?.handleIceCandidate(fromId, cand);
        },
      });
      client.connect(token);
      mpClientRef.current = client;

      // Load directory of residents for friends tab
      apiRequest<{
        players: Array<{ id: string; username: string; houseX: number; houseZ: number; houseName: string; online: boolean }>;
      }>('/api/players', { token })
        .then((res) => setDirectoryPlayers(res.players))
        .catch(() => {});

      showToast(`Welcome to Nadverse Kerala, ${loadedPlayer.username}! Explore all 14 districts.`);
    },
    [showToast]
  );

  // Auth handlers
  const handleQuickPlay = useCallback(
    async (username: string, appearance: CharacterAppearance) => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const res = await apiRequest<{ token: string; player: PlayerSaveData }>('/api/auth/guest', {
          method: 'POST',
          body: { username, appearance },
        });
        enterWorldWithSession(res.token, res.player);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to enter village.');
      } finally {
        setAuthLoading(false);
      }
    },
    [enterWorldWithSession]
  );

  const handleRegister = useCallback(
    async (username: string, password: string, appearance: CharacterAppearance) => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const res = await apiRequest<{ token: string; player: PlayerSaveData }>('/api/auth/register', {
          method: 'POST',
          body: { username, password, appearance },
        });
        enterWorldWithSession(res.token, res.player);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Registration failed.');
      } finally {
        setAuthLoading(false);
      }
    },
    [enterWorldWithSession]
  );

  const handleLogin = useCallback(
    async (username: string, password: string) => {
      setAuthLoading(true);
      setAuthError(null);
      try {
        const res = await apiRequest<{ token: string; player: PlayerSaveData }>('/api/auth/login', {
          method: 'POST',
          body: { username, password },
        });
        enterWorldWithSession(res.token, res.player);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Sign in failed.');
      } finally {
        setAuthLoading(false);
      }
    },
    [enterWorldWithSession]
  );

  // ?autostart=1 support for seamless jump into gameplay
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      void handleQuickPlay('KeralaExplorer', DEFAULT_APPEARANCE);
    }
    return () => {
      mpClientRef.current?.disconnect();
    };
  }, [handleQuickPlay]);

  // Global keyboard shortcuts (Esc/P Pause, M Map, T Voice Push-to-Talk, Enter/Space on Title)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (gameState === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        if (!authLoading) {
          void handleQuickPlay('', DEFAULT_APPEARANCE);
        }
        return;
      }

      if (gameState === 'playing') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          if (activeModal) {
            setActiveModal(null);
          } else {
            setGameState('paused');
          }
        } else if (e.code === 'KeyM') {
          setActiveModal((prev) => (prev === 'map' ? null : 'map'));
        } else if (e.code === 'KeyT' && !e.repeat) {
          voiceEngineRef.current?.setPttPressed(true);
        }
      } else if (gameState === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
        setGameState('playing');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyT') {
        voiceEngineRef.current?.setPttPressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gameState, activeModal, authLoading, handleQuickPlay]);

  // Simulation ticks: Daily vitals, Farm crop growth, Business earnings, Landmark discovery & Spatial Voice Audio
  useEffect(() => {
    if (gameState !== 'playing') return;
    const simInterval = window.setInterval(() => {
      const isRaining = hudRef.current.weather === 'rain' || hudRef.current.weather === 'monsoon';
      const action = hudRef.current.action;
      const px = hudRef.current.x;
      const pz = hudRef.current.z;
      const newlyDiscovered = ALL_TOURIST_SPOTS.find(
        (sp) =>
          Math.hypot(sp.x - px, sp.z - pz) < 28 &&
          !(playerRef.current?.discoveredSpots ?? []).includes(sp.id)
      );
      if (newlyDiscovered) {
        showToast(`Discovered ${newlyDiscovered.name} (${hudRef.current.districtName})!`);
      }
      updatePlayer((prev) => ({
        ...prev,
        currentDistrictId: hudRef.current.districtId,
        discoveredSpots: newlyDiscovered
          ? [...(prev.discoveredSpots ?? []), newlyDiscovered.id]
          : prev.discoveredSpots,
        vitals: stepDailyVitals(prev.vitals, action, 1.5),
        farms: advanceFarmPlots(prev.farms, 2.0, isRaining),
        businesses: prev.businesses.map((b) => calculateShopRevenue(b, 2.0)),
      }));
    }, 2000);

    const voiceInterval = window.setInterval(() => {
      const h = hudRef.current;
      const driverId = h.activeVehicle?.isPassenger
        ? h.activeVehicle.driverPlayerId ?? null
        : h.activeVehicle
        ? playerRef.current?.id ?? null
        : null;
      voiceEngineRef.current?.updateSpatialAudio(
        { x: h.x, z: h.z, yaw: h.yaw },
        driverId,
        remotePlayersRef.current,
        h.onTrainId ?? null
      );
    }, 140);

    const autoSaveInterval = window.setInterval(() => {
      void handleSaveProgress(true);
    }, 25000);

    return () => {
      clearInterval(simInterval);
      clearInterval(voiceInterval);
      clearInterval(autoSaveInterval);
    };
  }, [gameState, updatePlayer, handleSaveProgress, showToast]);

  // Refresh resident directory when opening multiplayer/friends
  useEffect(() => {
    if ((activeModal === 'multiplayer' || activeModal === 'friends') && tokenRef.current) {
      apiRequest<{
        players: Array<{ id: string; username: string; houseX: number; houseZ: number; houseName: string; online: boolean }>;
      }>('/api/players', { token: tokenRef.current })
        .then((res) => setDirectoryPlayers(res.players))
        .catch(() => {});
    }
  }, [activeModal]);

  const handleCapturePhoto = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || !playerRef.current) return;
    const dataUrl = eng.capturePhotograph();
    const loc = hudRef.current.locationName;
    updatePlayer((prev) => ({
      ...prev,
      photos: [
        {
          id: `photo_${Date.now()}`,
          title: `Snapshot at ${loc}`,
          locationName: loc,
          timestamp: Date.now(),
          dataUrl,
        },
        ...prev.photos,
      ].slice(0, 12),
    }));
    showToast(`Photo saved to your album (${loc})!`);
  }, [showToast, updatePlayer]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0f1611]">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div
        ref={mountRef}
        data-testid="nadverse-3d-canvas"
        className="fixed inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {gameState === 'title' && (
        <TitleScreen
          loading={authLoading}
          error={authError}
          onQuickPlay={handleQuickPlay}
          onRegister={handleRegister}
          onLogin={handleLogin}
        />
      )}

      {/* Active Gameplay HUD */}
      {gameState === 'playing' && player && (
        <GameHUD
          player={player}
          hud={hud}
          remotePlayers={remotePlayers}
          onlineConnected={onlineConnected}
          voiceState={voiceState}
          activeModal={activeModal}
          toast={toast}
          onOpenModal={(m) => setActiveModal(m)}
          onPause={() => setGameState('paused')}
          onSave={() => void handleSaveProgress(false)}
          onToggleMute={() =>
            updatePlayer((prev) => ({
              ...prev,
              settings: { ...prev.settings, muted: !prev.settings.muted },
            }))
          }
          onToggleVoiceQuick={() => {
            const voice = voiceEngineRef.current;
            if (!voice) return;
            if (!voiceState.enabled) {
              void voice.enableMicrophone(remotePlayersRef.current).then((ok) => {
                if (ok) showToast('Proximity Voice Chat live! Walk near friends or hold [T] for PTT.');
                else setActiveModal('multiplayer');
              });
            } else {
              voice.setMuted(!voiceState.muted);
              showToast(voiceState.muted ? 'Microphone unmuted.' : 'Microphone muted.');
            }
          }}
          onVoicePttChange={(pressed) => voiceEngineRef.current?.setPttPressed(pressed)}
          onCapturePhoto={handleCapturePhoto}
          onTriggerInteract={() => engineRef.current?.triggerPrimaryInteract()}
          onTriggerVehicleToggle={() => engineRef.current?.triggerVehicleToggle()}
          onTriggerJump={() => engineRef.current?.triggerJump()}
          onEmote={(emote) => {
            engineRef.current?.triggerEmote(emote);
            mpClientRef.current?.sendEmote(emote);
          }}
          onVehicleAction={(action) => {
            const eng = engineRef.current;
            if (!eng) return;
            if (action === 'headlights') eng.toggleVehicleHeadlights();
            else if (action === 'left') eng.setVehicleIndicator('left');
            else if (action === 'right') eng.setVehicleIndicator('right');
            else if (action === 'cockpit') eng.toggleVehicleCockpitView();
            else if (action === 'horn') eng.audio.playHorn(false);
            else if (action === 'doors') eng.toggleVehicleDoors();
            else if (action === 'exit') {
              if (hudRef.current.activeVehicle?.isPassenger) {
                eng.leaveRemoteVehicle();
                mpClientRef.current?.sendLeaveVehicle();
              } else {
                eng.exitVehicle();
              }
            }
          }}
          onTrainAction={(action) => {
            const eng = engineRef.current;
            if (!eng) return;
            const curCoach = hudRef.current.trainCoachIndex ?? 1;
            const curSeat = hudRef.current.trainSeatIndex ?? null;
            if (action === 'view') eng.toggleTrainCameraView();
            else if (action === 'sit_toggle') eng.setTrainSeat(curSeat === null ? 0 : null);
            else if (action === 'coach_prev') eng.setTrainCoach(Math.max(1, curCoach - 1));
            else if (action === 'coach_next') eng.setTrainCoach(curCoach + 1);
            else if (action === 'horn') eng.audio.playTrainHorn();
            else if (action === 'alight') eng.alightTrain(true);
            else if (action === 'open_modal') setActiveModal('railway');
          }}
          onTouchMove={(x, y, sprint) => engineRef.current?.setTouchInput(x, y, sprint)}
        />
      )}

      {/* Kerala Railways 14-District Station, Ticket Counter & Live Trains Modal */}
      {gameState === 'playing' && player && activeModal === 'railway' && (
        <RailwayModal
          player={player}
          hud={hud}
          trains={engineRef.current?.getLatestTrains() ?? []}
          remotePlayers={remotePlayers}
          initialStationId={activeStationId}
          onClose={() => setActiveModal(null)}
          onBoardTrain={(trainId, coachIndex, seatIndex) => {
            engineRef.current?.boardTrain(trainId, coachIndex, seatIndex);
          }}
          onAlightTrain={(force) => {
            engineRef.current?.alightTrain(force);
          }}
          onToggleTrainView={() => {
            engineRef.current?.toggleTrainCameraView();
          }}
          onBookTicket={(fromId, toId, trainId, trainName, fare) => {
            if (player.money < fare) {
              showToast(`Need ₹${fare} to purchase this train ticket.`);
              return;
            }
            const fromSt = KERALA_RAILWAY_STATIONS.find((s) => s.id === fromId);
            const toSt = KERALA_RAILWAY_STATIONS.find((s) => s.id === toId);
            if (!fromSt || !toSt) return;
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - fare,
              trainTickets: [
                {
                  id: `tkt_${Date.now()}`,
                  fromStationId: fromSt.id,
                  fromStationName: fromSt.name,
                  toStationId: toSt.id,
                  toStationName: toSt.name,
                  trainId,
                  trainName,
                  coachIndex: 1,
                  seatNumber: Math.floor(Math.random() * 6) + 1,
                  fare,
                  purchasedAt: Date.now(),
                },
                ...(prev.trainTickets ?? []),
              ].slice(0, 12),
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast(`Booked ${trainName} ticket (${fromSt.code} → ${toSt.code}) for ₹${fare}!`);
          }}
          onGoToStation={(stationId) => {
            engineRef.current?.teleportToStation(stationId);
          }}
          onMeetFriendsAtStation={(stationId, stationName) => {
            const st = KERALA_RAILWAY_STATIONS.find((s) => s.id === stationId);
            if (st) {
              mpClientRef.current?.sendMeetAtStation(stationName, st.x - 10, st.z);
              engineRef.current?.teleportToStation(stationId);
              showToast(`Sent meetup ping to all friends: Meet at ${stationName}!`);
            }
          }}
        />
      )}

      {/* All 14 Kerala Districts, Harbours & Glass Bridges Explorer Modal */}
      {gameState === 'playing' && player && activeModal === 'districts' && (
        <DistrictsModal
          player={player}
          hud={hud}
          onClose={() => setActiveModal(null)}
          onTravelTo={(x, z, label, districtId) => {
            engineRef.current?.teleportPlayer(x, z, null);
            if (districtId) {
              updatePlayer((prev) => ({ ...prev, currentDistrictId: districtId }));
            }
            showToast(`Arrived at ${label}!`);
          }}
          onSetRoute={(target) => {
            setActiveRouteTarget(target);
            engineRef.current?.setNavigationTarget(target);
            showToast(`GPS Highway Route set to ${target.label}.`);
          }}
          onBoardShip={(harbourId) => engineRef.current?.boardWalkableShip(harbourId)}
          onStepGlassBridge={(bridgeId) => engineRef.current?.stepOnGlassBridge(bridgeId)}
        />
      )}

      {/* Enterable Kerala Hospital Modal */}
      {gameState === 'playing' && player && activeModal === 'hospital' && (
        <HospitalModal
          player={player}
          hud={hud}
          hospitalId={activeHospitalId}
          onClose={() => setActiveModal(null)}
          onDoctorTreat={() => {
            if (player.money < 250) {
              showToast('Need ₹250 for doctor consultation. Emergency Bed Rest is free!');
              return;
            }
            engineRef.current?.triggerTimedAction('heal', 2.4);
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - 250,
              vitals: {
                ...prev.vitals,
                health: 100,
                energy: Math.min(100, prev.vitals.energy + 50),
                hydration: Math.min(100, prev.vitals.hydration + 40),
              },
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast('Doctor completed full treatment! Health restored to 100% (-₹250).');
          }}
          onEmergencyRest={() => {
            engineRef.current?.triggerTimedAction('sleep', 3.0);
            updatePlayer((prev) => ({
              ...prev,
              vitals: {
                ...prev.vitals,
                health: Math.min(100, (prev.vitals.health ?? 80) + 45),
                sleep: Math.min(100, prev.vitals.sleep + 35),
                energy: Math.min(100, prev.vitals.energy + 35),
              },
            }));
            showToast('Rested in Emergency Ward bed! Health & Energy recovered.');
          }}
          onBuyMedicine={(medId) => {
            const isFirstAid = medId === 'first_aid';
            const cost = isFirstAid ? 180 : 95;
            if (player.money < cost) {
              showToast(`Need ₹${cost} to purchase medicine.`);
              return;
            }
            const itemId = isFirstAid ? 'item_first_aid' : 'item_health_tonic';
            const itemName = isFirstAid ? 'First-Aid Medical Kit' : 'Ayurvedic Health Tonic';
            updatePlayer((prev) => {
              const ex = prev.inventory.find((i) => i.id === itemId);
              const inv = ex
                ? prev.inventory.map((i) => (i.id === itemId ? { ...i, quantity: i.quantity + 1 } : i))
                : [
                    ...prev.inventory,
                    {
                      id: itemId,
                      name: itemName,
                      category: 'medicine' as const,
                      quantity: 1,
                      price: cost,
                      healthRestore: isFirstAid ? 55 : 25,
                      energyRestore: isFirstAid ? 15 : 35,
                    },
                  ];
              return { ...prev, money: prev.money - cost, inventory: inv };
            });
            engineRef.current?.audio.playActionChime('coin');
            showToast(`Purchased ${itemName} (-₹${cost}). Use it anytime from your Bag.`);
          }}
          onToggleHospitalDoor={(hid) => {
            engineRef.current?.toggleHospitalDoor(hid);
          }}
          onTravelHospital={(hid, x, z, name) => {
            setActiveHospitalId(hid);
            engineRef.current?.teleportPlayer(x, z, null);
            showToast(`Arrived at ${name}.`);
          }}
          onDriveAmbulance={() => {
            engineRef.current?.spawnAndDriveVehicle('van_ambulance', '#f8fafc', 70);
          }}
        />
      )}

      {/* Working Kerala Petrol Station Modal */}
      {gameState === 'playing' && player && activeModal === 'petrol' && (
        <PetrolStationModal
          player={player}
          hud={hud}
          stationId={activePetrolId}
          onClose={() => setActiveModal(null)}
          onRefuelWithHose={(stationId) => {
            if (player.money < 120) {
              showToast('Need ₹120 for a full fuel tank.');
              return;
            }
            engineRef.current?.setPetrolHoseActive(stationId, true);
            engineRef.current?.triggerTimedAction('refuel', 2.6);
            engineRef.current?.refuelActiveVehicle();
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - 120,
              ownedVehicles: prev.ownedVehicles.map((ov) => {
                const spec = VEHICLE_CATALOG.find((v) => v.id === ov.specId);
                return { ...ov, fuel: spec?.fuelCapacity ?? ov.fuel };
              }),
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast('Fuel hose connected! Tank filled to 100% (-₹120).');
            window.setTimeout(() => {
              engineRef.current?.setPetrolHoseActive(stationId, false);
            }, 2800);
          }}
          onRepairVehicle={() => {
            if (player.money < 300) {
              showToast('Need ₹300 for full vehicle repair & service.');
              return;
            }
            const repaired = engineRef.current?.repairActiveVehicle();
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - 300,
              ownedVehicles: prev.ownedVehicles.map((ov) => ({ ...ov, health: 100 })),
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast(
              repaired
                ? 'Active vehicle repaired and serviced to 100% condition (-₹300)!'
                : 'Fleet serviced and restored to 100% condition (-₹300)!'
            );
          }}
          onBuyPitstopSnack={(item) => {
            const spec =
              item === 'chai'
                ? { name: 'Hot Highway Chai', cost: 25, energy: 30, hydration: 18, hunger: 5 }
                : item === 'water'
                ? { name: 'Chilled Mineral Water', cost: 20, energy: 10, hydration: 50, hunger: 0 }
                : { name: 'Banana Chips & Pazham Pori', cost: 55, energy: 15, hydration: 0, hunger: 45 };
            if (player.money < spec.cost) {
              showToast(`Need ₹${spec.cost} for ${spec.name}.`);
              return;
            }
            engineRef.current?.triggerTimedAction('eat', 1.8);
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - spec.cost,
              vitals: {
                ...prev.vitals,
                hunger: Math.min(100, prev.vitals.hunger + spec.hunger),
                energy: Math.min(100, prev.vitals.energy + spec.energy),
                hydration: Math.min(100, prev.vitals.hydration + spec.hydration),
              },
            }));
            showToast(`Enjoyed ${spec.name} at the Petrol Mart (-₹${spec.cost})!`);
          }}
          onTravelStation={(x, z, name) => {
            engineRef.current?.teleportPlayer(x, z, null);
            showToast(`Arrived at ${name}.`);
          }}
        />
      )}

      {/* Interactive Village Map Modal */}
      {gameState === 'playing' && player && activeModal === 'map' && (
        <MapModal
          player={player}
          hud={hud}
          remotePlayers={remotePlayers}
          activeRouteTarget={activeRouteTarget}
          onClose={() => setActiveModal(null)}
          onSetRoute={(target) => {
            setActiveRouteTarget(target);
            engineRef.current?.setNavigationTarget(target);
            if (target) showToast(`GPS Route active to ${target.label}. Follow the gold path!`);
          }}
          onFastTravel={(x, z, label) => {
            engineRef.current?.teleportPlayer(x, z, null);
            showToast(`Travelled to ${label}.`);
          }}
          onAddPin={(pin: MapPin) => {
            updatePlayer((prev) => ({ ...prev, pins: [...prev.pins, pin] }));
            showToast(`Pinned "${pin.label}" on the village map.`);
          }}
          onRemovePin={(pinId) =>
            updatePlayer((prev) => ({ ...prev, pins: prev.pins.filter((p) => p.id !== pinId) }))
          }
        />
      )}

      {/* My House & Real Estate Modal */}
      {gameState === 'playing' && player && activeModal === 'house' && (
        <HouseModal
          player={player}
          onClose={() => setActiveModal(null)}
          onEnterHouse={(house: HouseData, room) => {
            const offsets = {
              living: { dx: -2.2, dz: 2.0 },
              bedroom: { dx: -2.6, dz: -2.0 },
              kitchen: { dx: 2.4, dz: -2.2 },
              bathroom: { dx: 2.8, dz: 2.0 },
            };
            const off = room ? offsets[room] : { dx: 0, dz: 1.5 };
            updatePlayer((prev) => ({
              ...prev,
              houses: prev.houses.map((h) => (h.id === house.id ? { ...h, doorOpen: true } : h)),
            }));
            engineRef.current?.teleportPlayer(house.x + off.dx, house.z + off.dz, house.id);
            showToast(`Entered ${house.name}${room ? ` (${room})` : ''}.`);
          }}
          onToggleDoor={(houseId) => {
            updatePlayer((prev) => ({
              ...prev,
              houses: prev.houses.map((h) => (h.id === houseId ? { ...h, doorOpen: !h.doorOpen } : h)),
            }));
            engineRef.current?.audio.playActionChime('door');
          }}
          onChangeWallColor={(houseId, color) => {
            updatePlayer((prev) => ({
              ...prev,
              houses: prev.houses.map((h) => (h.id === houseId ? { ...h, wallColor: color } : h)),
            }));
            showToast('Repainted house walls!');
          }}
          onUpgradeHouse={(houseId) => {
            const house = player.houses.find((h) => h.id === houseId);
            if (!house || house.tier >= 3) return;
            const cost = house.tier === 1 ? 12000 : 25000;
            if (player.money < cost) {
              showToast(`Need ₹${cost.toLocaleString()} to upgrade house.`);
              return;
            }
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - cost,
              houses: prev.houses.map((h) =>
                h.id === houseId ? { ...h, tier: (h.tier + 1) as 1 | 2 | 3 } : h
              ),
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast(`Upgraded ${house.name} to Tier ${house.tier + 1}!`);
          }}
          onHouseActivity={(activity, house) => {
            engineRef.current?.teleportPlayer(house.x, house.z, house.id);
            if (activity === 'sleep') {
              engineRef.current?.triggerTimedAction('sleep', 3.5);
              engineRef.current?.setAtmosphere({ timeOfDay: 7.0 });
              updatePlayer((prev) => ({ ...prev, vitals: { ...prev.vitals, sleep: 100, energy: 100 } }));
              showToast('Slept peacefully! Woke up refreshed at sunrise.');
            } else if (activity === 'cook') {
              engineRef.current?.triggerTimedAction('eat', 2.8);
              updatePlayer((prev) => ({
                ...prev,
                vitals: { ...prev.vitals, hunger: Math.min(100, prev.vitals.hunger + 60), energy: Math.min(100, prev.vitals.energy + 25) },
              }));
              showToast('Cooked a warm Kerala meal in your kitchen!');
            } else if (activity === 'sit') {
              engineRef.current?.triggerTimedAction('sit', 3.5);
              showToast('Relaxing on your living room sofa.');
            } else if (activity === 'tv') {
              engineRef.current?.triggerTimedAction('sit', 3.5);
              showToast('Watching Kerala evening broadcast on your TV.');
            } else if (activity === 'computer') {
              setActiveModal('shop');
              showToast('Opened online village market on your study computer.');
            }
          }}
          onBuyLand={(landId) => {
            const plot = player.landPlots.find((l) => l.id === landId);
            if (!plot || plot.owned) return;
            if (player.money < plot.price) {
              showToast(`Need ₹${plot.price.toLocaleString()} to buy ${plot.name}.`);
              return;
            }
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - plot.price,
              landPlots: prev.landPlots.map((l) => (l.id === landId ? { ...l, owned: true } : l)),
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast(`Purchased ${plot.name}! You can now build an additional house there.`);
          }}
          onBuildHouseOnLand={(landId) => {
            const plot = player.landPlots.find((l) => l.id === landId);
            if (!plot || !plot.owned || plot.hasHouse) return;
            const buildCost = 10000;
            if (player.money < buildCost) {
              showToast(`Need ₹${buildCost.toLocaleString()} for building materials & construction.`);
              return;
            }
            const newHouse: HouseData = {
              ...createStarterHouse(player.username),
              id: `house_${plot.id}`,
              name: `${plot.name} Villa`,
              x: plot.x,
              z: plot.z,
              wallColor: '#e8d0a9',
            };
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - buildCost,
              landPlots: prev.landPlots.map((l) => (l.id === landId ? { ...l, hasHouse: true } : l)),
              houses: [...prev.houses, newHouse],
              pins: [
                ...prev.pins,
                { id: `pin_${newHouse.id}`, label: newHouse.name, x: newHouse.x, z: newHouse.z, color: '#d4a24c', category: 'house' },
              ],
            }));
            engineRef.current?.triggerTimedAction('build', 2.6);
            showToast(`Built ${newHouse.name}! Pinned on your map.`);
          }}
          onPinHouse={(house) => {
            if (!player.pins.some((p) => p.label === house.name)) {
              updatePlayer((prev) => ({
                ...prev,
                pins: [
                  ...prev.pins,
                  { id: `pin_${house.id}_${Date.now()}`, label: house.name, x: house.x, z: house.z, color: '#d4a24c', category: 'house' },
                ],
              }));
            }
            showToast(`Pinned ${house.name} on the village map.`);
          }}
          onStoreItem={(houseId, itemId) => {
            const item = player.inventory.find((i) => i.id === itemId);
            if (!item) return;
            updatePlayer((prev) => ({
              ...prev,
              inventory: prev.inventory
                .map((i) => (i.id === itemId ? { ...i, quantity: i.quantity - 1 } : i))
                .filter((i) => i.quantity > 0),
              houses: prev.houses.map((h) => {
                if (h.id !== houseId) return h;
                const ex = h.storage.find((s) => s.id === itemId);
                return {
                  ...h,
                  storage: ex
                    ? h.storage.map((s) => (s.id === itemId ? { ...s, quantity: s.quantity + 1 } : s))
                    : [...h.storage, { ...item, quantity: 1 }],
                };
              }),
            }));
          }}
          onRetrieveItem={(houseId, itemId) => {
            const house = player.houses.find((h) => h.id === houseId);
            const item = house?.storage.find((s) => s.id === itemId);
            if (!item) return;
            updatePlayer((prev) => {
              const ex = prev.inventory.find((i) => i.id === itemId);
              return {
                ...prev,
                inventory: ex
                  ? prev.inventory.map((i) => (i.id === itemId ? { ...i, quantity: i.quantity + 1 } : i))
                  : [...prev.inventory, { ...item, quantity: 1 }],
                houses: prev.houses.map((h) =>
                  h.id === houseId
                    ? {
                        ...h,
                        storage: h.storage
                          .map((s) => (s.id === itemId ? { ...s, quantity: s.quantity - 1 } : s))
                          .filter((s) => s.quantity > 0),
                      }
                    : h
                ),
              };
            });
          }}
        />
      )}

      {/* 32-Vehicles Dealership & Garage Modal */}
      {gameState === 'playing' && player && activeModal === 'vehicles' && (
        <VehiclesModal
          player={player}
          onClose={() => setActiveModal(null)}
          onBuyVehicle={(spec: VehicleSpec, paintColor: string) => {
            if (player.money < spec.price) {
              showToast(`Need ₹${spec.price.toLocaleString()} to purchase ${spec.name}.`);
              return;
            }
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - spec.price,
              ownedVehicles: [
                ...prev.ownedVehicles,
                {
                  specId: spec.id,
                  paintColor,
                  fuel: spec.fuelCapacity,
                  parkedPos: { x: hudRef.current.x + 2, y: 0, z: hudRef.current.z + 2 },
                  parkedYaw: hudRef.current.yaw,
                },
              ],
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast(`Purchased ${spec.name}! Click Spawn & Drive to take the wheel.`);
          }}
          onDriveVehicle={(specId, paintColor) => {
            const owned = player.ownedVehicles.find((ov) => ov.specId === specId);
            engineRef.current?.spawnAndDriveVehicle(specId, paintColor, owned?.fuel);
          }}
          onRecolorOwnedVehicle={(specId, paintColor) => {
            updatePlayer((prev) => ({
              ...prev,
              ownedVehicles: prev.ownedVehicles.map((ov) =>
                ov.specId === specId ? { ...ov, paintColor } : ov
              ),
            }));
            engineRef.current?.recolorActiveVehicle(paintColor);
            showToast('Updated vehicle custom paint!');
          }}
          onRefuelAll={() => {
            if (player.money < 150) {
              showToast('Need ₹150 to refuel fleet.');
              return;
            }
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - 150,
              ownedVehicles: prev.ownedVehicles.map((ov) => {
                const spec = VEHICLE_CATALOG.find((v) => v.id === ov.specId);
                return { ...ov, fuel: spec?.fuelCapacity ?? ov.fuel };
              }),
            }));
            engineRef.current?.refuelActiveVehicle();
            showToast('All vehicles refueled to 100%!');
          }}
        />
      )}

      {/* Farming & Agriculture Modal */}
      {gameState === 'playing' && player && activeModal === 'farming' && (
        <FarmingModal
          player={player}
          onClose={() => setActiveModal(null)}
          onBuyFarmPlot={(plotId) => {
            const plot = player.farms.find((f) => f.id === plotId);
            if (!plot || plot.owned) return;
            if (player.money < plot.price) {
              showToast(`Need ₹${plot.price.toLocaleString()} to buy ${plot.name}.`);
              return;
            }
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - plot.price,
              farms: prev.farms.map((f) => (f.id === plotId ? { ...f, owned: true } : f)),
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast(`Bought ${plot.name}!`);
          }}
          onPrepareSoil={(plotId) => {
            engineRef.current?.triggerTimedAction('farm', 2.0);
            updatePlayer((prev) => ({
              ...prev,
              farms: prev.farms.map((f) => (f.id === plotId ? { ...f, soilPrepared: true } : f)),
            }));
            showToast('Soil tilled and prepared for planting.');
          }}
          onPlantCrop={(plotId, cropId: CropId) => {
            const spec = CROP_CATALOG.find((c) => c.id === cropId);
            if (!spec) return;
            if (player.money < spec.seedPrice) {
              showToast(`Need ₹${spec.seedPrice} for ${spec.name} seeds.`);
              return;
            }
            engineRef.current?.triggerTimedAction('farm', 2.0);
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - spec.seedPrice,
              farms: prev.farms.map((f) =>
                f.id === plotId ? { ...f, cropId, growth: 0.08, watered: Math.max(0.5, f.watered) } : f
              ),
            }));
            showToast(`Planted ${spec.name}! Keep it watered or wait for rain.`);
          }}
          onWaterPlot={(plotId) => {
            engineRef.current?.triggerTimedAction('farm', 1.8);
            updatePlayer((prev) => ({
              ...prev,
              farms: prev.farms.map((f) => (f.id === plotId ? { ...f, watered: 1.0 } : f)),
            }));
            showToast('Watered crops — growth speed boosted!');
          }}
          onHarvestPlot={(plotId) => {
            const plot = player.farms.find((f) => f.id === plotId);
            const spec = plot?.cropId ? CROP_CATALOG.find((c) => c.id === plot.cropId) : null;
            if (!plot || !spec) return;
            engineRef.current?.triggerTimedAction('farm', 2.2);
            engineRef.current?.audio.playActionChime('coin');
            updatePlayer((prev) => {
              const cropItemId = `crop_${spec.id}`;
              const ex = prev.inventory.find((i) => i.id === cropItemId);
              const inv = ex
                ? prev.inventory.map((i) =>
                    i.id === cropItemId ? { ...i, quantity: i.quantity + spec.yieldCount } : i
                  )
                : [
                    ...prev.inventory,
                    {
                      id: cropItemId,
                      name: `Fresh ${spec.name}`,
                      category: 'crop' as const,
                      quantity: spec.yieldCount,
                      price: Math.round(spec.sellPrice / spec.yieldCount),
                      hungerRestore: 22,
                    },
                  ];
              return {
                ...prev,
                inventory: inv,
                farms: prev.farms.map((f) =>
                  f.id === plotId ? { ...f, cropId: null, growth: 0, soilPrepared: false } : f
                ),
              };
            });
            showToast(`Harvested ${spec.yieldCount}x ${spec.name}! Sell them for profit.`);
          }}
          onSellAllCrops={() => {
            let earned = 0;
            updatePlayer((prev) => {
              const remaining = prev.inventory.filter((i) => {
                if (i.category === 'crop') {
                  earned += i.price * i.quantity;
                  return false;
                }
                return true;
              });
              return { ...prev, money: prev.money + earned, inventory: remaining };
            });
            if (earned > 0) {
              engineRef.current?.audio.playActionChime('coin');
              showToast(`Sold agricultural harvest for ₹${earned.toLocaleString()}!`);
            }
          }}
          onTeleportFarm={(plot: FarmPlot) => {
            engineRef.current?.teleportPlayer(plot.x, plot.z + 5.5, null);
            showToast(`Arrived at ${plot.name}.`);
          }}
          onDriveTractor={() => {
            engineRef.current?.teleportPlayer(-20, -50, null);
            engineRef.current?.spawnAndDriveVehicle('tractor_mahindra', '#c82828', 70);
          }}
        />
      )}

      {/* Shops & Player Businesses Modal */}
      {gameState === 'playing' && player && activeModal === 'shop' && (
        <ShopModal
          player={player}
          initialShopType={initialShopType}
          onClose={() => setActiveModal(null)}
          onOpenVehicles={() => setActiveModal('vehicles')}
          onBuyItem={(item: ShopCatalogItem) => {
            if (player.money < item.price) {
              showToast(`Need ₹${item.price} to buy ${item.name}.`);
              return;
            }
            updatePlayer((prev) => {
              const ex = prev.inventory.find((i) => i.id === item.id);
              const inv = ex
                ? prev.inventory.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i))
                : [
                    ...prev.inventory,
                    {
                      id: item.id,
                      name: item.name,
                      category: item.category,
                      quantity: 1,
                      price: item.price,
                      hungerRestore: item.hungerRestore,
                      energyRestore: item.energyRestore,
                      hydrationRestore: item.hydrationRestore,
                    },
                  ];
              return { ...prev, money: prev.money - item.price, inventory: inv };
            });
            engineRef.current?.audio.playActionChime('coin');
            showToast(`Bought ${item.name} (-₹${item.price}).`);
          }}
          onSellInventoryItem={(itemId) => {
            const item = player.inventory.find((i) => i.id === itemId);
            if (!item) return;
            const sellVal = Math.max(10, Math.round(item.price * 0.85));
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money + sellVal,
              inventory: prev.inventory
                .map((i) => (i.id === itemId ? { ...i, quantity: i.quantity - 1 } : i))
                .filter((i) => i.quantity > 0),
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast(`Sold ${item.name} for ₹${sellVal}.`);
          }}
          onBuyBusiness={(shop: ShopLocation) => {
            if (player.money < shop.buyPrice) {
              showToast(`Need ₹${shop.buyPrice.toLocaleString()} to purchase ${shop.name}.`);
              return;
            }
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - shop.buyPrice,
              businesses: [
                ...prev.businesses,
                {
                  shopId: shop.id,
                  shopType: shop.type,
                  name: shop.name,
                  stock: 25,
                  maxStock: 50,
                  priceMultiplier: 1.0,
                  pendingEarnings: 0,
                  totalEarned: 0,
                  open: true,
                },
              ],
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast(`You now own ${shop.name}! Villagers will shop here automatically.`);
          }}
          onRestockBusiness={(shopId) => {
            if (player.money < 600) {
              showToast('Need ₹600 to restock shop inventory.');
              return;
            }
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money - 600,
              businesses: prev.businesses.map((b) =>
                b.shopId === shopId ? { ...b, stock: b.maxStock } : b
              ),
            }));
            showToast('Restocked shop shelves to 100%!');
          }}
          onSetBusinessPrice={(shopId, multiplier) => {
            updatePlayer((prev) => ({
              ...prev,
              businesses: prev.businesses.map((b) =>
                b.shopId === shopId ? { ...b, priceMultiplier: multiplier } : b
              ),
            }));
          }}
          onCollectEarnings={(shopId) => {
            const biz = player.businesses.find((b) => b.shopId === shopId);
            if (!biz || biz.pendingEarnings <= 0) return;
            const amount = Math.round(biz.pendingEarnings);
            updatePlayer((prev) => ({
              ...prev,
              money: prev.money + amount,
              businesses: prev.businesses.map((b) =>
                b.shopId === shopId ? { ...b, pendingEarnings: 0 } : b
              ),
            }));
            engineRef.current?.audio.playActionChime('coin');
            showToast(`Collected ₹${amount.toLocaleString()} from ${biz.name}!`);
          }}
        />
      )}

      {/* Multiplayer, Friends, Group Travel & Proximity Voice Modal */}
      {gameState === 'playing' && player && (activeModal === 'multiplayer' || activeModal === 'friends') && (
        <MultiplayerModal
          initialTab={activeModal}
          player={player}
          hud={hud}
          remotePlayers={remotePlayers}
          directoryPlayers={directoryPlayers}
          messages={messages}
          travelGroups={travelGroups}
          onlineConnected={onlineConnected}
          voiceState={voiceState}
          onClose={() => setActiveModal(null)}
          onSendChat={(channel, text, recipientName, groupName) => {
            mpClientRef.current?.sendChat(channel, text, recipientName, groupName);
          }}
          onAddFriend={(username) => {
            if (username.toLowerCase() === player.username.toLowerCase()) return;
            if (player.friends.some((f) => f.toLowerCase() === username.toLowerCase())) {
              showToast(`${username} is already on your friends list.`);
              return;
            }
            updatePlayer((prev) => ({ ...prev, friends: [...prev.friends, username] }));
            showToast(`Added ${username} as a friend!`);
          }}
          onRemoveFriend={(username) => {
            updatePlayer((prev) => ({
              ...prev,
              friends: prev.friends.filter((f) => f !== username),
            }));
          }}
          onVisitHouse={(username, x, z) => {
            engineRef.current?.teleportPlayer(x, z + 6.5, null);
            showToast(`Visiting ${username}'s Kerala house!`);
          }}
          onTravelToFriendLive={(rp) => {
            if (rp.trainId) {
              engineRef.current?.boardTrain(rp.trainId, rp.trainCoachIndex ?? 1, ((rp.trainSeatIndex ?? 0) + 1) % 6);
              return;
            }
            engineRef.current?.teleportPlayer(rp.x + 2.4, rp.z + 2.4, null);
            showToast(`Travelled to ${rp.username}'s live location! You are right next to them.`);
          }}
          onFollowFriendOnMap={(rp) => {
            const target = { x: Math.round(rp.x), z: Math.round(rp.z), label: `Follow ${rp.username}` };
            setActiveRouteTarget(target);
            engineRef.current?.setNavigationTarget(target);
            showToast(`GPS Route locked onto ${rp.username}! Follow the golden path.`);
          }}
          onBoardFriendVehicle={(rp) => {
            if (engineRef.current?.boardRemoteVehicle(rp.id, 1)) {
              mpClientRef.current?.sendBoardVehicle(rp.id, 1);
            }
          }}
          onJoinFriendTrain={(rp) => {
            if (rp.trainId) {
              const nextSeat = ((rp.trainSeatIndex ?? 0) + 1) % 6;
              engineRef.current?.boardTrain(rp.trainId, rp.trainCoachIndex ?? 1, nextSeat);
            }
          }}
          onRideTogether={(username) => {
            mpClientRef.current?.sendRideInvite(username);
            showToast(`Sent ride-together invite to ${username}!`);
          }}
          onInviteToHouse={(username) => {
            mpClientRef.current?.sendHouseInvite(username);
            showToast(`Invited ${username} to your house!`);
          }}
          onTriggerEmote={(emote: EmoteType) => {
            engineRef.current?.triggerEmote(emote);
            mpClientRef.current?.sendEmote(emote);
          }}
          onEnableVoice={() => {
            void voiceEngineRef.current?.enableMicrophone(remotePlayersRef.current).then((ok) => {
              if (ok) showToast('Proximity Voice Chat enabled!');
            });
          }}
          onDisableVoice={() => {
            voiceEngineRef.current?.disableMicrophone();
            showToast('Voice chat disconnected.');
          }}
          onToggleVoiceMute={() => {
            voiceEngineRef.current?.setMuted(!voiceState.muted);
          }}
          onTogglePushToTalk={(ptt) => {
            voiceEngineRef.current?.setPushToTalk(ptt);
          }}
          onSetVoiceVolume={(vol) => {
            voiceEngineRef.current?.setSpeakerVolume(vol);
            updatePlayer((prev) => ({ ...prev, settings: { ...prev.settings, voiceVolume: vol } }));
          }}
          onSetVoiceMode={(mode: VoiceMode, grp?: string) => {
            voiceEngineRef.current?.setVoiceMode(mode, grp);
          }}
          onCreateTravelGroup={(name) => {
            mpClientRef.current?.createTravelGroup(name);
            showToast(`Created Travel Group "${name}"! Invite friends and pick a destination.`);
          }}
          onJoinTravelGroup={(groupId) => {
            mpClientRef.current?.joinTravelGroup(groupId);
            showToast('Joined Travel Group!');
          }}
          onLeaveTravelGroup={() => {
            mpClientRef.current?.leaveTravelGroup();
            showToast('Left Travel Group.');
          }}
          onInviteToTravelGroup={(username, groupId) => {
            mpClientRef.current?.inviteToTravelGroup(username, groupId);
            showToast(`Invited ${username} to join your Travel Group!`);
          }}
          onSetGroupDestination={(dest) => {
            mpClientRef.current?.setGroupDestination(dest);
            const route = { x: dest.x, z: dest.z, label: dest.label };
            setActiveRouteTarget(route);
            engineRef.current?.setNavigationTarget(route);
            showToast(`Group destination set: ${dest.label} (${dest.transportMode})!`);
          }}
          onTravelToDestination={(x, z, label, mode) => {
            const route = { x, z, label };
            setActiveRouteTarget(route);
            engineRef.current?.setNavigationTarget(route);
            if (mode === 'train') {
              engineRef.current?.boardTrain('train_malabar_express', 1, 0);
            } else {
              engineRef.current?.teleportPlayer(x, z, null);
              if (mode === 'car') engineRef.current?.spawnAndDriveVehicle('car_kerala_suv', '#f8fafc', 55);
              else if (mode === 'bike') engineRef.current?.spawnAndDriveVehicle('bike_bullet350', '#1e293b', 18);
              else if (mode === 'bus') engineRef.current?.spawnAndDriveVehicle('bus_ksrtc', '#b91c1c', 120);
              else if (mode === 'boat') engineRef.current?.spawnAndDriveVehicle('boat_houseboat', '#92400e', 60);
              else if (mode === 'ship') engineRef.current?.spawnAndDriveVehicle('boat_passenger_ship', '#f8fafc', 110);
              showToast(`Started ${mode ?? 'group'} journey to ${label}!`);
            }
          }}
          onMeetFriendsAtStation={(stationId, stationName) => {
            const st = KERALA_RAILWAY_STATIONS.find((s) => s.id === stationId);
            if (st) {
              mpClientRef.current?.sendMeetAtStation(stationName, st.x - 10, st.z);
              engineRef.current?.teleportToStation(stationId);
              showToast(`Broadcasted station meetup: Meet at ${stationName}!`);
            }
          }}
          onCaptureGroupPhoto={() => {
            handleCapturePhoto();
          }}
          onAddFavoriteDestination={(fav: FavoriteDestination) => {
            updatePlayer((prev) => ({
              ...prev,
              favoriteDestinations: [fav, ...(prev.favoriteDestinations ?? [])].slice(0, 16),
            }));
            showToast(`Saved "${fav.label}" to Favourite Destinations!`);
          }}
          onRemoveFavoriteDestination={(favId) => {
            updatePlayer((prev) => ({
              ...prev,
              favoriteDestinations: (prev.favoriteDestinations ?? []).filter((f) => f.id !== favId),
            }));
          }}
        />
      )}

      {/* Inventory, Photos & Favorites Modal */}
      {gameState === 'playing' && player && activeModal === 'inventory' && (
        <InventoryModal
          player={player}
          onClose={() => setActiveModal(null)}
          onUseItem={(itemId) => {
            const item = player.inventory.find((i) => i.id === itemId);
            if (!item) return;
            if (item.category === 'tool') {
              engineRef.current?.triggerTimedAction('fish', 2.5);
              showToast(`Equipped ${item.name}! Head to the river ghat to fish.`);
              return;
            }
            engineRef.current?.triggerTimedAction(item.category === 'medicine' ? 'heal' : 'eat', 2.0);
            updatePlayer((prev) => ({
              ...prev,
              vitals: {
                ...prev.vitals,
                health: Math.min(100, (prev.vitals.health ?? 100) + (item.healthRestore ?? 0)),
                hunger: Math.min(100, prev.vitals.hunger + (item.hungerRestore ?? 0)),
                energy: Math.min(100, prev.vitals.energy + (item.energyRestore ?? 0)),
                hydration: Math.min(100, prev.vitals.hydration + (item.hydrationRestore ?? 0)),
              },
              inventory: prev.inventory
                .map((i) => (i.id === itemId ? { ...i, quantity: i.quantity - 1 } : i))
                .filter((i) => i.quantity > 0),
            }));
            showToast(item.category === 'medicine' ? `Used ${item.name}! Health restored.` : `Enjoyed ${item.name}!`);
          }}
          onCapturePhoto={handleCapturePhoto}
          onTravelFavorite={(x, z, name) => {
            engineRef.current?.teleportPlayer(x, z, null);
            showToast(`Arrived at ${name}.`);
          }}
        />
      )}

      {/* Profile & Clothing Wardrobe Customizer Modal */}
      {gameState === 'playing' && player && activeModal === 'profile' && (
        <ProfileModal
          player={player}
          onClose={() => setActiveModal(null)}
          onUpdateAppearance={(appearance) => {
            updatePlayer((prev) => ({ ...prev, appearance }));
            engineRef.current?.setPlayerIdentity(player.username, appearance);
          }}
        />
      )}

      {/* Settings & Atmosphere Modal */}
      {gameState === 'playing' && player && activeModal === 'settings' && (
        <SettingsModal
          settings={player.settings}
          hud={hud}
          onClose={() => setActiveModal(null)}
          onUpdateSettings={(next: GameSettings) => {
            voiceEngineRef.current?.setSpeakerVolume(next.voiceVolume ?? 0.85);
            updatePlayer((prev) => ({ ...prev, settings: next }));
          }}
          onSetAtmosphere={(opts: { timeOfDay?: number; weather?: WeatherType; season?: SeasonType }) =>
            engineRef.current?.setAtmosphere(opts)
          }
          onSaveNow={() => void handleSaveProgress(false)}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && player && (
        <PauseModal
          player={player}
          onResume={() => setGameState('playing')}
          onSave={() => void handleSaveProgress(false)}
          onOpenSettings={() => {
            setGameState('playing');
            setActiveModal('settings');
          }}
          onReturnTitle={async () => {
            await handleSaveProgress(true);
            mpClientRef.current?.disconnect();
            setActiveModal(null);
            setGameState('title');
          }}
        />
      )}
    </div>
  );
}
