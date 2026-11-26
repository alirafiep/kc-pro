import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CROP_CATALOG,
  SHOP_LOCATIONS,
  VEHICLE_CATALOG,
  createStarterFarms,
  createStarterHouse,
} from '../shared/catalog';
import {
  KERALA_GLASS_BRIDGES,
  KERALA_HOSPITALS,
  getDistrictAt,
} from '../shared/keralaDistricts';
import {
  KERALA_LEVEL_CROSSINGS,
  KERALA_RAILWAY_STATIONS,
  RAIL_CORRIDOR_CENTER_X,
  computeAllTrainsState,
  computeLevelCrossingState,
  computeRailSignalAspect,
  getPlayerWorldPoseOnTrain,
  getTrainSolidColliders,
} from '../shared/railway';
import type {
  ActiveVehicleState,
  CharacterAppearance,
  DistrictId,
  EmoteType,
  FarmPlot,
  GameSettings,
  HouseData,
  HudSnapshot,
  InteractableTarget,
  OwnedVehicle,
  PlayerActionState,
  RemotePlayerState,
  SeasonType,
  SolidCollider,
  TrainRuntimeState,
  WeatherType,
} from '../shared/types';
import { VillageAudioEngine } from './audio';
import {
  type HumanRig,
  type KeralaHouseRig,
  type VehicleRig,
  animateHumanRig,
  createBananaPlant,
  createCoconutPalm,
  createHumanRig,
  createKeralaHouseRig,
  createShopBuilding,
  createVehicleRig,
  updateHumanNameplate,
} from './models';
import {
  type LevelCrossingRig,
  type RailSignalRig,
  type TrainRig,
  buildKeralaRailwaySystem,
} from './railwayBuilder';
import { createSignTexture, createVillageTextures, type VillageTextureSet } from './textures';
import {
  type HospitalRig,
  type PetrolStationRig,
  type TrafficSignalRig,
  type WalkableShipRig,
  buildKeralaWorldExtensions,
} from './worldBuilders';
import {
  HIGHWAY_HALF_WIDTH,
  LOCAL_ROAD_HALF_WIDTH,
  WORLD_PLAYABLE_HALF_X,
  WORLD_PLAYABLE_HALF_Z,
  computeRouteWaypoints,
  findNearestInteractable,
  findNearestLocationName,
  getGlassBridgeDeckY,
  getVehicleColliderDimensions,
  groundHeightAt,
  isClearForRoadsideProp,
  isInWater,
  isOnBridge,
  isRoadClearanceZone,
  resolveCircleCollision,
  riverCenterZ,
  stepVehiclePhysics,
} from './worldLogic';

interface NpcActor {
  rig: HumanRig;
  waypoints: Array<{ x: number; z: number }>;
  wpIdx: number;
  speed: number;
  role: string;
  name: string;
}

interface TrafficVehicle {
  id: string;
  specId: string;
  rig: VehicleRig;
  waypoints: Array<{ x: number; z: number }>;
  wpIdx: number;
  speed: number;
  currentSpeed: number;
}

interface ParkedVehicleEntity {
  id: string;
  specId: string;
  paintColor: string;
  fuel: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  rig: VehicleRig;
}

interface RemoteActorEntity {
  id: string;
  username: string;
  rig: HumanRig;
  vehicleRig: VehicleRig | null;
  vehicleSpecId: string | null;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  action: PlayerActionState;
  emote: EmoteType | null;
  passengerOfPlayerId?: string | null;
  trainId?: string | null;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onInteract: (target: InteractableTarget) => void;
  onVehicleStateChange: (active: ActiveVehicleState | null) => void;
  onCrashImpact?: (healthDelta: number) => void;
  onPlayerBroadcast: (payload: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    action: PlayerActionState;
    districtId: DistrictId;
    vehicleSpecId: string | null;
    vehicleColor?: string;
    passengerOfPlayerId?: string | null;
    seatIndex?: number;
    trainId?: string | null;
    trainCoachIndex?: number;
    trainSeatIndex?: number | null;
  }) => void;
  onToast: (message: string) => void;
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _moveVec = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class NadverseEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: VillageTextureSet;
  public audio: VillageAudioEngine;

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;
  private lastFrameMs = 0;
  private elapsed = 0;
  private lastHudMs = 0;
  private fpsSmooth = 60;

  // Game mode & world atmosphere
  private mode: 'title' | 'playing' | 'paused' = 'title';
  private timeOfDay = 9.2; // Warm Kerala morning sunlight
  private weather: WeatherType = 'sunny';
  private season: SeasonType = 'harvest';
  private settings: GameSettings;

  // Lighting
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private streetLampMeshes: THREE.Mesh[] = [];
  private clouds: THREE.Group[] = [];
  private rainPoints: THREE.Points;
  private waterMesh: THREE.Mesh;
  private waterfallMist: THREE.Points;

  // Complete 14-District Kerala Railway System
  private trainRigs = new Map<string, TrainRig>();
  private crossingRigs: LevelCrossingRig[] = [];
  private railSignals: RailSignalRig[] = [];
  private latestTrainStates: TrainRuntimeState[] = [];
  private activeGateColliders: SolidCollider[] = [];
  private serverClockOffsetMs = 0;
  private lastRailClackAt = 0;
  private lastCrossingBellAt = 0;
  private lastAnnouncedKey = '';
  private activeAnnouncement: string | null = null;
  private activeAnnouncementUntil = 0;

  // Player state
  private playerRig: HumanRig;
  private playerX = -6;
  private playerY = 0;
  private playerZ = 18;
  private playerVy = 0;
  private playerYaw = 0.25;
  private playerAction: PlayerActionState = 'idle';
  private timedActionUntil = 0;
  private activeEmote: EmoteType | null = null;
  private activeEmoteUntil = 0;
  private climbTreePos: { x: number; z: number; height: number } | null = null;
  private footstepAccum = 0;
  private insideHouseId: string | null = null;
  private insideHospitalId: string | null = null;
  private onShipId: string | null = null;
  private onTrainId: string | null = null;
  private trainCoachIndex = 1;
  private trainSeatIndex: number | null = 0;
  private trainCorridorZ = 0;
  private trainInsideView = true;
  private passengerTargetId: string | null = null;
  private passengerSeatIndex = 1;
  private lastCrashToastMs = 0;

  // Camera orbit
  private camYaw = 0.25;
  private camPitch = 0.24;
  private camDistance = 7.0;
  private pointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Input state
  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchSprint = false;

  // Dynamic world registries & strict 3D solid colliders
  private staticColliders: SolidCollider[] = [];
  private houseColliders = new Map<string, SolidCollider[]>();
  private hospitalRigs = new Map<string, HospitalRig>();
  private petrolRigs = new Map<string, PetrolStationRig>();
  private shipRigs = new Map<string, WalkableShipRig>();
  private trafficSignals: TrafficSignalRig[] = [];

  private houseRigs = new Map<string, KeralaHouseRig>();
  private houseDataMap = new Map<string, HouseData>();
  private farmMeshes = new Map<string, THREE.Group>();
  private farmSignatures = new Map<string, string>();
  private parkedVehicles = new Map<string, ParkedVehicleEntity>();
  private activeVehicle: ActiveVehicleState | null = null;
  private activeVehicleRig: VehicleRig | null = null;
  private activeVehicleSpec = VEHICLE_CATALOG[0];

  private npcs: NpcActor[] = [];
  private traffic: TrafficVehicle[] = [];
  private remoteActors = new Map<string, RemoteActorEntity>();
  private staticInteractables: InteractableTarget[] = [];
  private routeGroup = new THREE.Group();
  private navDestination: { x: number; z: number; label: string } | null = null;
  private appearance: CharacterAppearance;
  private username = 'Villager';

  constructor(
    container: HTMLElement,
    initialAppearance: CharacterAppearance,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.appearance = { ...initialAppearance };
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.audio = new VillageAudioEngine(this.settings);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#95c8e0');
    this.scene.fog = new THREE.FogExp2('#a7d1e2', 0.0056);

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.15, 420);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Mandatory studio environment map for PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createVillageTextures(this.renderer);

    // Balanced warm/cool outdoor rig
    this.hemiLight = new THREE.HemisphereLight('#a9dcf2', '#4c6137', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d6', 2.0);
    this.sunLight.position.set(54, 72, 38);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const sd = 78;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build Connected 14-District Kerala World
    this.waterMesh = this.buildTerrainAndWater();
    this.buildRoadsAndBridge();
    this.buildVillageInstitutions();
    this.buildShops();
    this.buildVegetationAndForest();
    this.waterfallMist = this.buildWaterfall();

    // Complete 14-District Kerala Double-Track Railway, 14 Enterable Stations, 7 Automated Crossings & 2 Walk-In Trains
    const rail = buildKeralaRailwaySystem(this.scene, this.textures);
    this.trainRigs = rail.trains;
    this.crossingRigs = rail.crossings;
    this.railSignals = rail.signals;
    this.staticColliders.push(...rail.staticColliders);
    this.staticInteractables.push(...rail.staticInteractables);

    // Expand with all 14 Kerala districts, highways, roundabouts, tunnels, hospitals, petrol stations, harbours & glass bridges
    const ext = buildKeralaWorldExtensions(
      this.scene,
      this.textures,
      this.staticInteractables,
      this.staticColliders
    );
    this.hospitalRigs = ext.hospitals;
    this.petrolRigs = ext.petrolStations;
    this.shipRigs = ext.ships;
    this.trafficSignals = ext.trafficSignals;
    this.streetLampMeshes.push(...ext.highwayLamps);

    this.buildClouds();
    this.rainPoints = this.buildRainSystem();
    this.buildNpcVillagers();
    this.buildAmbientTraffic();
    this.scene.add(this.routeGroup);

    // Initial starter house & farms before player login loads custom data
    this.syncHouses([createStarterHouse('Villager')]);
    this.syncFarms(createStarterFarms());

    // Local Player Rig
    this.playerRig = createHumanRig(this.username, this.appearance, this.textures.contactShadowMap, false);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.scene.add(this.playerRig.root);

    // Starter parked vehicles around village square, starter house, hospitals & harbours
    this.spawnStarterWorldVehicles();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastFrameMs = performance.now();
    this.tick();
  }

  private buildTerrainAndWater(): THREE.Mesh {
    // Full 14-district sculpted Kerala terrain (Arabian Sea West, Backwaters, Flat Highways, Western Ghats East)
    const widthX = 760;
    const depthZ = 1440;
    const segX = 112;
    const segZ = 156;
    const geo = new THREE.PlaneGeometry(widthX, depthZ, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundHeightAt(x, z);
      pos.setY(i, y);

      if (x < -202 && y < 1.2) {
        c.set('#dfd1a7'); // Golden Kerala beaches (Kovalam, Marari, Cherai, Muzhappilangad)
      } else if (y < -0.45) {
        c.set('#8d7d5e'); // Riverbed & backwater sand
      } else if (y > 5.0) {
        c.set('#2e5c2b'); // Lush Munnar & Wayanad tea hills / Western Ghats
      } else if (Math.abs(x + 34) < 12 && Math.abs(z - 20) < 12) {
        c.set('#966343'); // Laterite home courtyard
      } else {
        c.set('#689649'); // Lush Kerala grass
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.grassMap,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.14,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrain = new THREE.Mesh(geo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // Arabian Sea, Backwaters (Alappuzha, Ashtamudi) & Central River water plane
    const waterGeo = new THREE.PlaneGeometry(widthX, depthZ, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: '#1e7b8a',
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.85,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.y = -0.36;
    this.scene.add(water);

    return water;
  }

  private buildRoadsAndBridge() {
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadMap,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dashLineMat = new THREE.MeshBasicMaterial({ color: '#facc15' });

    const addRoad = (w: number, len: number, x: number, z: number, rotY = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), roadMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rotY;
      m.position.set(x, 0.042, z);
      m.receiveShadow = true;
      this.scene.add(m);
    };

    // Note: Main 14m two-way MC Road (x = 0) and East-West Highway (z = 0) run continuously from worldBuilders.ts!
    // Add the wide two-way secondary village avenues connecting School, Hospital, Bus Stand, Starter House & Dealership
    addRoad(LOCAL_ROAD_HALF_WIDTH * 2, 120, 0, 41.5, Math.PI / 2); // 10m wide South school-hospital-bus avenue
    addRoad(9.6, 44, -46, 21, 0); // 9.6m wide Residential & friends' lane (z: -1..43)
    addRoad(9.6, 74, 54, 6, 0); // 9.6m wide Dealership & Hospital east connector (z: -31..43)

    // Flush flat painted center dashed lines along local village avenues (zero physical height, never blocks vehicles!)
    const addLocalDashes = (axis: 'ns' | 'ew', coord: number, min: number, max: number) => {
      const geo = new THREE.PlaneGeometry(0.16, 4.5);
      geo.rotateX(-Math.PI / 2);
      for (let p = min + 6; p <= max - 6; p += 10) {
        if (axis === 'ew' && (Math.abs(p) < 10 || Math.abs(p + 46) < 8 || Math.abs(p - 54) < 8)) continue;
        if (axis === 'ns' && (Math.abs(p) < 10 || Math.abs(p - 41.5) < 8)) continue;
        const stripe = new THREE.Mesh(geo, dashLineMat);
        if (axis === 'ew') {
          stripe.rotation.y = Math.PI / 2;
          stripe.position.set(p, 0.056, coord);
        } else {
          stripe.position.set(coord, 0.056, p);
        }
        this.scene.add(stripe);
      }
    };
    addLocalDashes('ew', 41.5, -56, 56);
    addLocalDashes('ns', -46, 2, 40);
    addLocalDashes('ns', 54, -26, 40);

    // Traditional Village Banyan Tree & Stone Heritage Garden placed cleanly OFF the road at (-16, -25)
    // Keeping the central (0, 0) road intersection 100% open and unobstructed for two-way traffic!
    const banyanX = -16;
    const banyanZ = -25;
    const gardenLawn = new THREE.Mesh(
      new THREE.CircleGeometry(6.2, 24),
      new THREE.MeshStandardMaterial({ color: '#4d923a', roughness: 0.88 })
    );
    gardenLawn.rotation.x = -Math.PI / 2;
    gardenLawn.position.set(banyanX, 0.05, banyanZ);
    gardenLawn.receiveShadow = true;
    this.scene.add(gardenLawn);

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(2.9, 3.2, 0.55, 16),
      new THREE.MeshStandardMaterial({ color: '#8f4f38', roughness: 0.88 })
    );
    platform.position.set(banyanX, 0.28, banyanZ);
    this.scene.add(platform);

    const banyanTrunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 1.08, 5.2, 10),
      new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.92 })
    );
    banyanTrunk.position.set(banyanX, 3.0, banyanZ);
    banyanTrunk.castShadow = true;
    const banyanCrown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(4.2, 1),
      new THREE.MeshStandardMaterial({ color: '#26612b', roughness: 0.8 })
    );
    banyanCrown.scale.set(1.25, 0.72, 1.25);
    banyanCrown.position.set(banyanX, 6.4, banyanZ);
    banyanCrown.castShadow = true;
    this.scene.add(banyanTrunk, banyanCrown);
    this.staticColliders.push({
      id: 'col_banyan',
      kind: 'circle',
      label: 'Village Banyan Heritage Garden',
      cx: banyanX,
      cz: banyanZ,
      radius: 3.1,
    });

    // Wide Kerala Festival Archway straddling the 14m MC Road from outer sidewalks (±8.8m!)
    const archGroup = new THREE.Group();
    archGroup.position.set(0, 0, 14);
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#c84b2c', roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35, metalness: 0.55 });
    const archSpan = HIGHWAY_HALF_WIDTH + 1.8; // ±8.8m cleanly off the ±7.0m road
    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 6.4, 10), pillarMat);
    pL.position.set(-archSpan, 3.2, 0);
    const pR = pL.clone();
    pR.position.x = archSpan;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(archSpan * 2 + 1.4, 0.85, 0.65), goldMat);
    beam.position.set(0, 6.45, 0);
    const signTex = createSignTexture('NADVERSE FESTIVAL SQUARE', 'Welcome to The Living Village', '#1a3824', '#f5f1e6');
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 1.3), new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
    banner.position.set(0, 6.45, 0.36);
    archGroup.add(pL, pR, beam, banner);
    this.scene.add(archGroup);
    this.staticColliders.push(
      { id: 'col_fest_arch_l', kind: 'circle', label: 'Festival Arch Pillar', cx: -archSpan, cz: 14, radius: 0.45 },
      { id: 'col_fest_arch_r', kind: 'circle', label: 'Festival Arch Pillar', cx: archSpan, cz: 14, radius: 0.45 }
    );
    this.staticInteractables.push({
      id: 'festival_square',
      kind: 'festival',
      label: 'Join Village Festival Dance',
      hintKey: 'E',
      x: banyanX + 2.5,
      y: 0,
      z: banyanZ + 5.2,
    });

    // Wide Two-Way Backwater Wooden Bridge centered at x = 0 connecting the 14m MC Road seamlessly
    const rz = riverCenterZ(0);
    const bridge = new THREE.Group();
    bridge.position.set(0, 0, rz);
    const woodMat = new THREE.MeshStandardMaterial({ color: '#784826', map: this.textures.woodMap, roughness: 0.72 });
    const bridgeW = HIGHWAY_HALF_WIDTH * 2 + 0.6; // 14.6m wide deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(bridgeW, 0.36, 20.4), woodMat);
    deck.position.y = 0.44;
    deck.receiveShadow = true;
    deck.castShadow = true;
    bridge.add(deck);
    for (const side of [-(HIGHWAY_HALF_WIDTH + 0.1), HIGHWAY_HALF_WIDTH + 0.1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 20.4), woodMat);
      rail.position.set(side, 1.48, 0);
      bridge.add(rail);
      for (let z = -9.2; z <= 9.2; z += 3.0) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.32, 0.26), woodMat);
        post.position.set(side, 0.92, z);
        bridge.add(post);
      }
    }
    this.scene.add(bridge);

    // Streetlamps placed strictly on secondary village avenue sidewalks (MC Road & E-W Highway already have highway lamps!)
    const lampPostMat = new THREE.MeshStandardMaterial({ color: '#27302a', roughness: 0.6, metalness: 0.5 });
    const lampPositions: Array<[number, number]> = [
      [-32, 35.2], [32, 35.2], [-32, 47.8], [32, 47.8],
      [-40.2, 16], [-51.8, 26], [48.2, -10], [59.8, 12],
    ];
    for (const [lx, lz] of lampPositions) {
      if (isRoadClearanceZone(lx, lz, 0.8)) continue;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.0, 8), lampPostMat);
      pole.position.set(lx, 2.5, lz);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 10),
        new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffcf6e', emissiveIntensity: 0.2 })
      );
      bulb.position.set(lx, 5.05, lz);
      this.scene.add(pole, bulb);
      this.streetLampMeshes.push(bulb);
    }
  }

  private buildVillageInstitutions() {
    // Note: Bharat Petrol Pump (48, -46) and Enterable Taluk Hospital (48, 54) are built with full
    // interiors, 3D fuel hose, pharmacy, emergency beds, and solid colliders in worldBuilders.ts!

    // 1. Nadverse Model School (-48, 54)
    const school = createShopBuilding('NADVERSE MODEL SCHOOL', 'Village Public School', '#efe4c8', '#1e40af', this.textures, 14, 8);
    school.position.set(-48, 0, 54);
    this.scene.add(school);
    this.staticColliders.push({
      id: 'col_school',
      kind: 'box',
      label: 'Nadverse Model School',
      minX: -55,
      maxX: -41,
      minZ: 50,
      maxZ: 58,
    });

    // 2. KSRTC Village Bus Stand (14, 51.5) — cleanly south of the 10m wide z=41.5 avenue!
    const busStand = new THREE.Group();
    busStand.position.set(14, 0, 51.5);
    const bDeck = new THREE.Mesh(new THREE.BoxGeometry(12, 0.25, 5), new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.85 }));
    bDeck.position.y = 0.125;
    const bRoof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.26, 4.6), new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.5 }));
    bRoof.position.y = 3.4;
    const bBack = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.1, 0.22), new THREE.MeshStandardMaterial({ color: '#f5f1e6', roughness: 0.8 }));
    bBack.position.set(0, 1.75, 2.1);
    const bSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 1.0),
      new THREE.MeshBasicMaterial({ map: createSignTexture('KSRTC BUS STAND', 'Nadverse Express Stop', '#991b1b', '#fef08a') })
    );
    bSign.position.set(0, 3.4, -2.36);
    bSign.rotation.y = Math.PI;
    busStand.add(bDeck, bRoof, bBack, bSign);
    this.scene.add(busStand);
    this.staticColliders.push({
      id: 'col_bus_stand',
      kind: 'box',
      label: 'KSRTC Bus Stand Wall',
      minX: 8.2,
      maxX: 19.8,
      minZ: 53.3,
      maxZ: 54.0,
    });

    // 5. Village Playground (-22, 58)
    const pg = new THREE.Group();
    pg.position.set(-22, 0, 58);
    const turf = new THREE.Mesh(new THREE.BoxGeometry(16, 0.08, 12), new THREE.MeshStandardMaterial({ color: '#4d943c', roughness: 0.9 }));
    turf.position.y = 0.05;
    const frameMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.4, metalness: 0.5 });
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8), frameMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(-4, 2.8, -3);
    const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.1, 8), frameMat);
    leg1.position.set(-6, 1.45, -3);
    const leg2 = leg1.clone();
    leg2.position.x = -2;
    pg.add(turf, topBar, leg1, leg2);
    this.scene.add(pg);
    this.staticInteractables.push({
      id: 'playground_game',
      kind: 'playground',
      label: 'Play Outdoor Village Games',
      hintKey: 'E',
      x: -22,
      y: 0,
      z: 58,
    });

    // 6. River Fishing Ghat (-64, -38)
    const ghat = new THREE.Group();
    const ghatZ = riverCenterZ(-64) + 5.8;
    ghat.position.set(-64, 0, ghatZ);
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 0.28, 1.0),
        new THREE.MeshStandardMaterial({ color: '#8f6b54', roughness: 0.9 })
      );
      step.position.set(0, 0.1 - s * 0.22, -s * 0.9);
      ghat.add(step);
    }
    this.scene.add(ghat);
    this.staticInteractables.push({
      id: 'fishing_ghat',
      kind: 'fishing',
      label: 'Go Fishing in Backwater River',
      hintKey: 'E',
      x: -64,
      y: 0,
      z: ghatZ + 1.2,
    });

    // 7. Neighbor & Friends Residential Row (-58, 14..34)
    const friendHomes = [
      { id: 'friend_arjun', name: "Arjun's House", x: -58, z: 12, wall: '#e8d0a9' },
      { id: 'friend_meera', name: "Meera's Courtyard", x: -58, z: 30, wall: '#8fb198' },
    ];
    for (const fh of friendHomes) {
      const rig = createKeralaHouseRig(
        {
          ...createStarterHouse(fh.name),
          id: fh.id,
          name: fh.name,
          x: fh.x,
          z: fh.z,
          wallColor: fh.wall,
        },
        this.textures
      );
      this.scene.add(rig.root);
    }
  }

  private buildShops() {
    const palette: Record<string, { wall: string; awning: string; sub: string }> = {
      tea_shop: { wall: '#f5e8cc', awning: '#166534', sub: 'Chai · Pazhampori · Snacks' },
      grocery: { wall: '#ecebe4', awning: '#0f766e', sub: 'Supermarket & Essentials' },
      vegetable: { wall: '#f0ead8', awning: '#4d7c0f', sub: 'Fresh Farm Vegetables' },
      fruit: { wall: '#f7ead4', awning: '#d97706', sub: 'Tropical Fruits & Karikku' },
      restaurant: { wall: '#f2e1c9', awning: '#b91c1c', sub: 'Kerala Sadhya & Meals' },
      clothing: { wall: '#f5ece1', awning: '#7e22ce', sub: 'Kasavu Handloom & Apparel' },
      dealership: { wall: '#e5eaed', awning: '#1d4ed8', sub: '32 Vehicles Showroom' },
      construction: { wall: '#e8ddd0', awning: '#9a3412', sub: 'Laterite · Timber · Tiles' },
      furniture: { wall: '#eee2d1', awning: '#78350f', sub: 'Nilambur Teak Furniture' },
    };

    for (const shop of SHOP_LOCATIONS) {
      const style = palette[shop.type] ?? { wall: '#efe7d6', awning: '#1f4d36', sub: 'Village Shop' };
      const isLarge = shop.type === 'dealership' || shop.type === 'grocery';
      const w = isLarge ? 10.8 : 8.4;
      const d = isLarge ? 7.4 : 6.0;
      const mesh = createShopBuilding(
        shop.name,
        style.sub,
        style.wall,
        style.awning,
        this.textures,
        w,
        d
      );
      mesh.position.set(shop.x, 0, shop.z);
      if (shop.z < 0) mesh.rotation.y = 0;
      else mesh.rotation.y = Math.PI;
      this.scene.add(mesh);

      // Register solid building collider for every shop!
      this.staticColliders.push({
        id: `col_shop_${shop.id}`,
        kind: 'box',
        label: shop.name,
        minX: shop.x - w / 2 - 0.15,
        maxX: shop.x + w / 2 + 0.15,
        minZ: shop.z - d / 2 - 0.15,
        maxZ: shop.z + d / 2 + 0.15,
      });

      const frontOffset = shop.z < 0 ? 4.8 : -4.8;
      this.staticInteractables.push({
        id: `shop_${shop.id}`,
        kind: 'shop',
        label: `Enter ${shop.name}`,
        hintKey: 'E',
        x: shop.x,
        y: 0,
        z: shop.z + frontOffset,
        refId: shop.id,
      });
    }
  }

  private buildVegetationAndForest() {
    // Climbable Hero Coconut Palms placed strictly in gardens, sidewalks & green areas (NEVER on roads!)
    const palmCoords: Array<[number, number]> = [
      [-11.5, 24], [-22, 20], [-36, 32], [-11.5, 32], [11.5, 24], [30, 22], [32, -12],
      [-26, -26], [14, -24], [26, -28], [-40, -30], [-52, -48], [18, -50], [38, -28],
      [64, 14], [64, 38], [-54, -12], [24, 54], [-34, 52], [34, 52],
    ];
    palmCoords.forEach(([px, pz], i) => {
      if (isRoadClearanceZone(px, pz, 2.0) || isInWater(px, pz)) return;
      const h = 9.5 + (i % 4) * 1.4;
      const palm = createCoconutPalm(h, 0.18 + (i % 3) * 0.08);
      palm.position.set(px, groundHeightAt(px, pz), pz);
      palm.rotation.y = i * 1.3;
      this.scene.add(palm);
      this.staticColliders.push({ id: `col_palm_${i}`, kind: 'circle', label: 'Coconut Palm', cx: px, cz: pz, radius: 0.45 });

      if (i < 12) {
        this.staticInteractables.push({
          id: `palm_${i}`,
          kind: 'tree',
          label: 'Climb Coconut Palm & Pick Karikku',
          hintKey: 'E',
          x: px,
          y: groundHeightAt(px, pz),
          z: pz,
        });
      }
    });

    // Banana Plantation Grove (strictly inside designated garden & plantation zones!)
    const bananaCoords: Array<[number, number]> = [
      [20, -52], [24, -52], [28, -52], [32, -52],
      [22, -62], [26, -62], [30, -62], [34, -62],
      [-32, 31], [-36, 33], [-30, 34],
    ];
    for (const [bx, bz] of bananaCoords) {
      if (isRoadClearanceZone(bx, bz, 1.8) || isInWater(bx, bz)) continue;
      const bp = createBananaPlant();
      bp.position.set(bx, groundHeightAt(bx, bz), bz);
      bp.rotation.y = bx * 0.7;
      this.scene.add(bp);
    }

    // Lush Grass Cutting Patch near Starter House
    this.staticInteractables.push({
      id: 'grass_patch',
      kind: 'grass',
      label: 'Cut Tall Meadow Grass',
      hintKey: 'E',
      x: -24,
      y: 0,
      z: 28,
    });

    // Instanced Forest Trees encircling the hills & perimeter (STRICTLY off ALL highways, roads & water!)
    const validForestSpots: Array<{ x: number; z: number; sc: number; i: number }> = [];
    for (let i = 0; i < 360 && validForestSpots.length < 190; i++) {
      const angle = (i / 360) * Math.PI * 2 + (i % 5) * 0.08;
      const rad = 84 + ((i * 37) % 64);
      const tx = Math.cos(angle) * rad;
      const tz = Math.sin(angle) * rad;
      // Strict road & water clearance: NEVER spawn a single tree on or near any road!
      if (!isClearForRoadsideProp(tx, tz, 4.5)) continue;
      validForestSpots.push({ x: tx, z: tz, sc: 0.85 + ((i * 19) % 35) / 100, i });
    }

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 4.2, 6);
    trunkGeo.translate(0, 2.1, 0);
    const canopyGeo = new THREE.DodecahedronGeometry(2.5, 0);
    canopyGeo.translate(0, 5.2, 0);

    const trunkMesh = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.92 }),
      validForestSpots.length
    );
    const canopyMesh = new THREE.InstancedMesh(
      canopyGeo,
      new THREE.MeshStandardMaterial({ color: '#2b6a2e', roughness: 0.82 }),
      validForestSpots.length
    );
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    validForestSpots.forEach(({ x: tx, z: tz, sc, i }, idx) => {
      const ty = groundHeightAt(tx, tz);
      dummy.position.set(tx, ty - 0.15, tz);
      dummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
      dummy.scale.set(sc, sc * (0.95 + (i % 3) * 0.12), sc);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(idx, dummy.matrix);
      canopyMesh.setMatrixAt(idx, dummy.matrix);

      tint.setHSL(0.28 + ((i % 7) - 3) * 0.015, 0.45, 0.28 + (i % 4) * 0.04);
      canopyMesh.setColorAt(idx, tint);
    });
    trunkMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceMatrix.needsUpdate = true;
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
    trunkMesh.computeBoundingSphere();
    canopyMesh.computeBoundingSphere();
    this.scene.add(trunkMesh, canopyMesh);
  }

  private buildWaterfall(): THREE.Points {
    // Sculpted Western Ghats rocky cliff & waterfall cascade at NW (-80, -82)
    const wfGroup = new THREE.Group();
    wfGroup.position.set(-80, 0, -82);
    wfGroup.rotation.y = Math.PI * 0.25;

    const cliffRockMat = new THREE.MeshStandardMaterial({ color: '#4c524a', roughness: 0.92, metalness: 0.04 });
    const mossRockMat = new THREE.MeshStandardMaterial({ color: '#3b5734', roughness: 0.88 });
    const rockSpecs: Array<[number, number, number, number, number, number, boolean]> = [
      [-6.2, 6.0, -1.2, 4.6, 8.2, 4.4, false],
      [6.2, 5.6, -1.0, 4.4, 7.6, 4.2, false],
      [0, 12.6, -2.6, 8.8, 3.8, 4.8, true],
      [-4.2, 1.4, 1.6, 2.8, 2.0, 2.4, true],
      [4.4, 1.3, 1.5, 2.9, 1.9, 2.5, true],
    ];
    for (const [rx, ry, rz, sx, sy, sz, mossy] of rockSpecs) {
      const boulder = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1, 1),
        mossy ? mossRockMat : cliffRockMat
      );
      boulder.position.set(rx, ry, rz);
      boulder.scale.set(sx, sy, sz);
      wfGroup.add(boulder);
    }

    const fall = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 13.5),
      new THREE.MeshStandardMaterial({
        color: '#a5e4f3',
        emissive: '#38bdf8',
        emissiveIntensity: 0.24,
        transparent: true,
        opacity: 0.82,
        roughness: 0.12,
      })
    );
    fall.position.set(0, 6.4, 0.2);
    wfGroup.add(fall);

    // Turquoise splash pool at cliff base
    const basin = new THREE.Mesh(
      new THREE.CircleGeometry(6.8, 20),
      new THREE.MeshStandardMaterial({
        color: '#3498a8',
        emissive: '#1e6b78',
        emissiveIntensity: 0.18,
        roughness: 0.14,
        transparent: true,
        opacity: 0.85,
      })
    );
    basin.rotation.x = -Math.PI / 2;
    basin.position.set(0, 0.35, 3.4);
    wfGroup.add(basin);
    this.scene.add(wfGroup);

    // Rising mist particles at waterfall base
    const count = 90;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = -80 + (Math.random() - 0.5) * 9;
      arr[i * 3 + 1] = Math.random() * 5.5;
      arr[i * 3 + 2] = -82 + (Math.random() - 0.5) * 9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mist = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: '#e0f7fa', size: 0.85, transparent: true, opacity: 0.55 })
    );
    this.scene.add(mist);
    return mist;
  }

  public syncServerTime(serverTimeMs: number) {
    this.serverClockOffsetMs = serverTimeMs - Date.now();
  }

  private getRailwayWorldTimeMs(): number {
    return Date.now() + this.serverClockOffsetMs;
  }

  public getLatestTrains(): TrainRuntimeState[] {
    return this.latestTrainStates;
  }

  public teleportToStation(stationId: string) {
    const stn = KERALA_RAILWAY_STATIONS.find((s) => s.id === stationId);
    if (!stn) return;
    if (this.onTrainId) this.alightTrain(true);
    // Place cleanly on East Station Platform (Platform 2) facing the tracks & ticket counter
    this.teleportPlayer(RAIL_CORRIDOR_CENTER_X + 7.4, stn.z, null);
    this.playerY = 0.74;
    this.playerYaw = -Math.PI / 2;
    this.camYaw = Math.PI / 2;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.callbacks.onToast(`Arrived at ${stn.name} (${stn.code}).`);
  }

  public boardTrain(trainId: string, coachIndex = 1, seatIndex: number | null = 0): boolean {
    const train = this.latestTrainStates.find((t) => t.id === trainId);
    if (!train) return false;
    if (this.activeVehicle) this.exitVehicle();
    if (this.passengerTargetId) this.leaveRemoteVehicle();
    this.climbTreePos = null;
    this.insideHouseId = null;
    this.insideHospitalId = null;
    this.onShipId = null;

    const maxCoach = Math.max(1, train.coaches.length - 1);
    this.onTrainId = train.id;
    this.trainCoachIndex = Math.max(1, Math.min(maxCoach, coachIndex));
    this.trainSeatIndex = seatIndex;
    this.trainCorridorZ = 0;
    this.trainInsideView = true;
    this.playerAction = seatIndex !== null ? 'train_ride' : 'idle';
    this.playerRig.root.visible = true;
    this.audio.playTrainHorn();
    this.callbacks.onToast(
      `Boarded ${train.number} ${train.name} (Coach S${this.trainCoachIndex}${
        seatIndex !== null ? `, Seat ${seatIndex + 1}` : ' Aisle'
      })! Press [V] to switch Inside/Outside view, [F] to alight at stations.`
    );
    return true;
  }

  public setTrainCoach(coachIndex: number) {
    if (!this.onTrainId) return;
    const train = this.latestTrainStates.find((t) => t.id === this.onTrainId);
    if (!train) return;
    const maxCoach = Math.max(1, train.coaches.length - 1);
    this.trainCoachIndex = Math.max(1, Math.min(maxCoach, coachIndex));
    this.callbacks.onToast(`Moved to Coach S${this.trainCoachIndex} of ${train.name}.`);
  }

  public setTrainSeat(seatIndex: number | null) {
    if (!this.onTrainId) return;
    this.trainSeatIndex = seatIndex;
    this.playerAction = seatIndex !== null ? 'train_ride' : 'idle';
    this.callbacks.onToast(
      seatIndex !== null
        ? `Seated in Window Seat ${seatIndex + 1}. Enjoy the Kerala view!`
        : 'Standing in coach corridor — use W/S to walk through the compartment!'
    );
  }

  public toggleTrainCameraView() {
    if (!this.onTrainId) return;
    this.trainInsideView = !this.trainInsideView;
    this.camYaw = this.trainInsideView ? 0.08 : 0.78;
    this.callbacks.onToast(
      this.trainInsideView ? 'Switched to Inside Compartment Window View.' : 'Switched to Exterior Cinematic Train View.'
    );
  }

  public alightTrain(force = false): boolean {
    if (!this.onTrainId) return false;
    const train = this.latestTrainStates.find((t) => t.id === this.onTrainId);
    if (train && !force && !train.doorsOpen && train.speed > 3.5) {
      this.callbacks.onToast(
        `Train is moving at ${train.speedKmh} km/h! Wait for ${train.nextStationName} (${train.etaSec}s) or click Emergency Alight.`
      );
      return false;
    }
    const exitX = train ? (train.direction === 1 ? RAIL_CORRIDOR_CENTER_X - 7.5 : RAIL_CORRIDOR_CENTER_X + 7.5) : RAIL_CORRIDOR_CENTER_X + 7.5;
    const exitZ = train ? train.coaches[this.trainCoachIndex]?.z ?? train.z : this.playerZ;
    this.onTrainId = null;
    this.trainSeatIndex = 0;
    this.playerX = exitX;
    this.playerZ = exitZ;
    this.playerY = 0.74;
    this.playerVy = 0;
    this.playerAction = 'idle';
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.audio.playActionChime('door');
    this.callbacks.onToast(
      train?.currentStationName
        ? `Alighted safely onto ${train.currentStationName} platform!`
        : 'Stepped off the train onto the station platform.'
    );
    return true;
  }

  private buildClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 14; i++) {
      const cg = new THREE.Group();
      for (let p = 0; p < 4; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(4 + p * 1.1, 10, 8), cloudMat);
        puff.position.set((p - 1.5) * 3.8, (p % 2) * 1.1, (p % 3) * 1.4);
        puff.scale.set(1.3, 0.62, 1.0);
        cg.add(puff);
      }
      cg.position.set(-140 + i * 24, 48 + (i % 4) * 5, -110 + ((i * 53) % 210));
      this.scene.add(cg);
      this.clouds.push(cg);
    }
  }

  private buildRainSystem(): THREE.Points {
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 34;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: '#cfe7f5', size: 0.24, transparent: true, opacity: 0.65 })
    );
    pts.visible = false;
    this.scene.add(pts);
    return pts;
  }

  private buildNpcVillagers() {
    const npcConfigs: Array<{
      name: string;
      role: string;
      gender: 'male' | 'female';
      shirt: string;
      bottom: string;
      outfit: CharacterAppearance['outfitStyle'];
      waypoints: Array<{ x: number; z: number }>;
    }> = [
      { name: 'Rajan Ettan', role: 'Tea Master', gender: 'male', shirt: '#f4efe1', bottom: '#e5dac3', outfit: 'mundu_shirt', waypoints: [{ x: -16, z: 10 }, { x: -12, z: 6 }, { x: -18, z: 12 }] },
      { name: 'Lakshmi Chechi', role: 'Farmer', gender: 'female', shirt: '#d97706', bottom: '#f3ebd8', outfit: 'kasavu_saree', waypoints: [{ x: -18, z: -48 }, { x: -26, z: -52 }, { x: -12, z: -48 }] },
      { name: 'Gopal', role: 'Shopkeeper', gender: 'male', shirt: '#2563eb', bottom: '#e5e7eb', outfit: 'mundu_shirt', waypoints: [{ x: 16, z: 8 }, { x: 22, z: 6 }, { x: 12, z: 4 }] },
      { name: 'Ananya', role: 'Student', gender: 'female', shirt: '#db2777', bottom: '#1e3a8a', outfit: 'casual', waypoints: [{ x: -42, z: 46 }, { x: -14, z: 42 }, { x: 4, z: 44 }] },
      { name: 'Suresh', role: 'Auto Driver', gender: 'male', shirt: '#4b5563', bottom: '#1f2937', outfit: 'casual', waypoints: [{ x: 6, z: 36 }, { x: 12, z: 16 }, { x: -4, z: 18 }] },
      { name: 'Meenakshi', role: 'Market Vendor', gender: 'female', shirt: '#15803d', bottom: '#f5f1e6', outfit: 'kasavu_saree', waypoints: [{ x: -14, z: -6 }, { x: 14, z: -6 }, { x: 4, z: -12 }] },
      { name: 'Biju', role: 'Fisherman', gender: 'male', shirt: '#b45309', bottom: '#d6d3d1', outfit: 'farmer', waypoints: [{ x: -58, z: -30 }, { x: -64, z: -34 }, { x: -48, z: -28 }] },
      { name: 'Dr. Kavitha', role: 'Doctor', gender: 'female', shirt: '#f8fafc', bottom: '#0f766e', outfit: 'kurta', waypoints: [{ x: 44, z: 46 }, { x: 34, z: 42 }, { x: 48, z: 44 }] },
      { name: 'Unni', role: 'Villager', gender: 'male', shirt: '#7c3aed', bottom: '#e5dac3', outfit: 'kurta', waypoints: [{ x: -4, z: 24 }, { x: -24, z: 24 }, { x: -24, z: 4 }] },
      { name: 'Devika', role: 'Villager', gender: 'female', shirt: '#be123c', bottom: '#f5f1e6', outfit: 'kasavu_saree', waypoints: [{ x: 24, z: 26 }, { x: 28, z: 6 }, { x: 8, z: 6 }] },
    ];

    npcConfigs.forEach((cfg, idx) => {
      const rig = createHumanRig(
        `${cfg.name} (${cfg.role})`,
        {
          gender: cfg.gender,
          skinTone: idx % 2 === 0 ? '#b67950' : '#9c6440',
          hairStyle: cfg.gender === 'female' ? 'bun' : 'short',
          hairColor: '#1a1614',
          outfitStyle: cfg.outfit,
          shirtColor: cfg.shirt,
          bottomColor: cfg.bottom,
          avatarBadge: '#2d7a47',
        },
        this.textures.contactShadowMap,
        this.settings.showUsernames
      );
      const start = cfg.waypoints[0];
      rig.root.position.set(start.x, groundHeightAt(start.x, start.z), start.z);
      this.scene.add(rig.root);
      this.npcs.push({
        rig,
        waypoints: cfg.waypoints,
        wpIdx: 1,
        speed: 1.6 + (idx % 3) * 0.35,
        role: cfg.role,
        name: cfg.name,
      });
    });
  }

  private buildAmbientTraffic() {
    // Route ambient NPC traffic strictly inside proper two-way asphalt lanes (NEVER across buildings or lawns!)
    const trafficSpecs: Array<{
      id: string;
      specId: string;
      speed: number;
      waypoints: Array<{ x: number; z: number }>;
    }> = [
      {
        id: 'tr_ksrtc',
        specId: 'bus_ksrtc',
        speed: 9.5,
        waypoints: [
          { x: 3.2, z: -120 },
          { x: 3.2, z: 120 },
          { x: -3.2, z: 120 },
          { x: -3.2, z: -120 },
        ],
      },
      {
        id: 'tr_auto',
        specId: 'auto_kerala',
        speed: 8.2,
        waypoints: [
          { x: -43.8, z: 3.2 },
          { x: 51.8, z: 3.2 },
          { x: 51.8, z: 39.2 },
          { x: -43.8, z: 39.2 },
        ],
      },
      {
        id: 'tr_ambassador',
        specId: 'car_ambassador',
        speed: 10.5,
        waypoints: [
          { x: -120, z: -3.2 },
          { x: 120, z: -3.2 },
          { x: 120, z: 3.2 },
          { x: -120, z: 3.2 },
        ],
      },
      {
        id: 'tr_pickup',
        specId: 'comm_pickup',
        speed: 9.0,
        waypoints: [
          { x: -48.2, z: 43.8 },
          { x: 56.2, z: 43.8 },
          { x: 56.2, z: -3.2 },
          { x: -48.2, z: -3.2 },
        ],
      },
    ];
    for (const t of trafficSpecs) {
      const spec = VEHICLE_CATALOG.find((v) => v.id === t.specId)!;
      const rig = createVehicleRig(spec, spec.defaultColor, this.textures.contactShadowMap, false);
      const start = t.waypoints[0];
      rig.root.position.set(start.x, Math.max(0.05, groundHeightAt(start.x, start.z)), start.z);
      this.scene.add(rig.root);
      this.traffic.push({
        id: t.id,
        specId: t.specId,
        rig,
        waypoints: t.waypoints,
        wpIdx: 1,
        speed: t.speed,
        currentSpeed: t.speed,
      });
    }
  }

  private spawnStarterWorldVehicles() {
    // Park iconic sample vehicles cleanly curbside off the 14m two-way roads + 108 Ambulances at Hospitals
    const samples = [
      { id: 'parked_ambassador', specId: 'car_ambassador', x: 10.6, z: 22, yaw: -0.2 },
      { id: 'parked_bullet', specId: 'bike_bullet350', x: -13.5, z: 9.6, yaw: 1.55 },
      { id: 'parked_tractor', specId: 'tractor_mahindra', x: -16, z: -56, yaw: 0 },
      { id: 'parked_jcb', specId: 'const_jcb', x: -38, z: -12, yaw: 0.4 },
      { id: 'parked_bus', specId: 'bus_ksrtc', x: 14, z: 48.2, yaw: Math.PI / 2 },
      { id: 'parked_thar_munnar', specId: 'car_thar', x: 196, z: 104, yaw: 0.5 },
      { id: 'parked_jeep_wayanad', specId: 'car_jeep_willys', x: 215, z: -330, yaw: -0.4 },
      ...KERALA_HOSPITALS.map((h) => ({
        id: `parked_amb_${h.id}`,
        specId: 'van_ambulance',
        x: h.x - 13.2,
        z: h.z + 2.2,
        yaw: 0,
      })),
    ];
    for (const s of samples) {
      const spec = VEHICLE_CATALOG.find((v) => v.id === s.specId);
      if (!spec) continue;
      this.addOrUpdateParkedVehicle(s.id, spec.id, spec.defaultColor, spec.fuelCapacity, s.x, s.z, s.yaw);
    }
  }

  public addOrUpdateParkedVehicle(
    id: string,
    specId: string,
    paintColor: string,
    fuel: number,
    x: number,
    z: number,
    yaw: number
  ) {
    const existing = this.parkedVehicles.get(id);
    if (existing) {
      this.scene.remove(existing.rig.root);
    }
    const spec = VEHICLE_CATALOG.find((v) => v.id === specId) ?? VEHICLE_CATALOG[0];
    const rig = createVehicleRig(spec, paintColor, this.textures.contactShadowMap, false);
    const y = spec.category === 'boat' ? -0.34 : groundHeightAt(x, z);
    rig.root.position.set(x, y, z);
    rig.root.rotation.y = yaw;
    this.scene.add(rig.root);
    this.parkedVehicles.set(id, { id, specId: spec.id, paintColor, fuel, x, y, z, yaw, rig });
  }

  public syncOwnedVehicles(owned: OwnedVehicle[]) {
    owned.forEach((ov, idx) => {
      this.addOrUpdateParkedVehicle(
        `owned_${ov.specId}_${idx}`,
        ov.specId,
        ov.paintColor,
        ov.fuel,
        ov.parkedPos.x,
        ov.parkedPos.z,
        ov.parkedYaw
      );
    });
  }

  public syncHouses(houses: HouseData[]) {
    const activeIds = new Set(houses.map((h) => h.id));
    for (const [id, rig] of this.houseRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        this.houseRigs.delete(id);
        this.houseDataMap.delete(id);
        this.houseColliders.delete(id);
      }
    }

    for (const h of houses) {
      this.houseDataMap.set(h.id, h);
      const scale = h.tier === 3 ? 1.22 : h.tier === 2 ? 1.1 : 1.0;
      const W = 11 * scale;
      const D = 9 * scale;
      const existing = this.houseRigs.get(h.id);
      if (existing) {
        for (const wm of existing.wallMeshes) {
          const mat = wm.material as THREE.MeshStandardMaterial;
          mat.color.set(h.wallColor);
        }
        existing.doorPivot.rotation.y = h.doorOpen ? -Math.PI * 0.58 : 0;
      } else {
        const rig = createKeralaHouseRig(h, this.textures);
        rig.doorPivot.rotation.y = h.doorOpen ? -Math.PI * 0.58 : 0;
        this.scene.add(rig.root);
        this.houseRigs.set(h.id, rig);
      }

      // Solid exterior wall colliders + toggleable front doorway collider + SOLID interior furniture colliders!
      // When doorOpen === false, players CANNOT walk through the closed front door; furniture is also solid!
      this.houseColliders.set(h.id, [
        { id: `${h.id}_wb`, kind: 'box', category: 'wall', label: `${h.name} Wall`, minX: h.x - W / 2 - 0.18, maxX: h.x + W / 2 + 0.18, minZ: h.z - D / 2 - 0.2, maxZ: h.z - D / 2 + 0.2 },
        { id: `${h.id}_wl`, kind: 'box', category: 'wall', label: `${h.name} Wall`, minX: h.x - W / 2 - 0.2, maxX: h.x - W / 2 + 0.2, minZ: h.z - D / 2, maxZ: h.z + D / 2 },
        { id: `${h.id}_wr`, kind: 'box', category: 'wall', label: `${h.name} Wall`, minX: h.x + W / 2 - 0.2, maxX: h.x + W / 2 + 0.2, minZ: h.z - D / 2, maxZ: h.z + D / 2 },
        { id: `${h.id}_wfl`, kind: 'box', category: 'wall', label: `${h.name} Wall`, minX: h.x - W / 2, maxX: h.x - 0.9, minZ: h.z + D / 2 - 0.2, maxZ: h.z + D / 2 + 0.2 },
        { id: `${h.id}_wfr`, kind: 'box', category: 'wall', label: `${h.name} Wall`, minX: h.x + 0.9, maxX: h.x + W / 2, minZ: h.z + D / 2 - 0.2, maxZ: h.z + D / 2 + 0.2 },
        { id: `${h.id}_door`, doorId: h.id, active: !h.doorOpen, kind: 'box', category: 'wall', label: `${h.name} Closed Door`, minX: h.x - 0.9, maxX: h.x + 0.9, minZ: h.z + D / 2 - 0.18, maxZ: h.z + D / 2 + 0.18 },
        // Solid interior furniture colliders (bed, sofa, kitchen counter)
        { id: `${h.id}_bed`, kind: 'box', category: 'furniture', label: 'Bedroom Bed', minX: h.x - 4.4, maxX: h.x - 2.3, minZ: h.z - 3.6, maxZ: h.z - 1.7 },
        { id: `${h.id}_sofa`, kind: 'box', category: 'furniture', label: 'Living Room Sofa', minX: h.x - 4.1, maxX: h.x - 1.9, minZ: h.z + 1.8, maxZ: h.z + 2.9 },
        { id: `${h.id}_kitchen`, kind: 'box', category: 'furniture', label: 'Kitchen Counter', minX: h.x + 1.4, maxX: h.x + 4.3, minZ: h.z - 3.9, maxZ: h.z - 2.7 },
      ]);
    }
  }

  public toggleHospitalDoor(hospitalId: string): boolean {
    const h = this.hospitalRigs.get(hospitalId);
    if (!h) return false;
    h.doorOpen = !h.doorOpen;
    h.doorPivot.rotation.y = h.doorOpen ? -Math.PI * 0.56 : 0;
    const col = this.staticColliders.find((c) => c.doorId === `hosp_door_${hospitalId}`);
    if (col) col.active = !h.doorOpen;
    this.audio.playActionChime('door');
    return h.doorOpen;
  }

  public setPetrolHoseActive(stationId: string, active: boolean) {
    const ps = this.petrolRigs.get(stationId);
    if (ps) {
      ps.hoseMesh.visible = active;
    }
  }

  public stepOnGlassBridge(bridgeId: string) {
    const gb = KERALA_GLASS_BRIDGES.find((b) => b.id === bridgeId);
    if (!gb) return;
    if (this.activeVehicle) this.exitVehicle();
    this.playerX = gb.x - gb.length * 0.32;
    this.playerZ = gb.z;
    this.playerY = gb.deckY + 0.22;
    this.playerVy = 0;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.callbacks.onToast(`Walking on ${gb.name}! Enjoy the panoramic view.`);
  }

  public boardWalkableShip(harbourId: string) {
    const ship = this.shipRigs.get(harbourId);
    if (!ship) return;
    if (this.activeVehicle) this.exitVehicle();
    this.playerX = ship.x;
    this.playerZ = ship.z + ship.halfL * 0.45;
    this.playerY = ship.deckY + 0.2;
    this.playerVy = 0;
    this.onShipId = ship.id;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.callbacks.onToast(`Aboard ${ship.vesselName}! Walk the deck or open Vehicles to sail.`);
  }

  public boardRemoteVehicle(driverPlayerId: string, seatIndex = 1): boolean {
    const remote = this.remoteActors.get(driverPlayerId);
    if (!remote || !remote.vehicleSpecId) return false;
    if (this.activeVehicle) this.exitVehicle();
    this.passengerTargetId = driverPlayerId;
    this.passengerSeatIndex = seatIndex;
    this.playerAction = 'passenger';
    this.playerRig.root.visible = true;
    const spec = VEHICLE_CATALOG.find((v) => v.id === remote.vehicleSpecId) ?? VEHICLE_CATALOG[0];
    this.callbacks.onVehicleStateChange({
      specId: spec.id,
      x: remote.targetX,
      y: remote.targetY,
      z: remote.targetZ,
      yaw: remote.targetYaw,
      speed: 0,
      steerAngle: 0,
      fuel: spec.fuelCapacity,
      condition: 100,
      headlights: false,
      doorsOpen: false,
      indicator: 'none',
      paintColor: spec.defaultColor,
      cockpitView: false,
      passengers: [this.username],
      isPassenger: true,
      driverPlayerId,
      seatIndex,
    });
    this.callbacks.onToast(`Riding as passenger with ${remote.username}! Press [F] to step out.`);
    return true;
  }

  public leaveRemoteVehicle() {
    if (!this.passengerTargetId) return;
    this.passengerTargetId = null;
    this.playerX += 2.1;
    this.playerY = Math.max(-0.35, groundHeightAt(this.playerX, this.playerZ));
    this.playerAction = 'idle';
    this.callbacks.onVehicleStateChange(null);
  }

  public syncFarms(farms: FarmPlot[]) {
    for (const plot of farms) {
      const growthBucket = Math.floor(plot.growth * 10);
      const wetBucket = plot.watered > 0.25 ? 1 : 0;
      const sig = `${plot.owned ? 1 : 0}|${plot.soilPrepared ? 1 : 0}|${plot.cropId ?? ''}|${wetBucket}|${growthBucket}`;
      if (this.farmSignatures.get(plot.id) === sig) continue;
      this.farmSignatures.set(plot.id, sig);

      const prev = this.farmMeshes.get(plot.id);
      if (prev) {
        this.scene.remove(prev);
        prev.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            const mat = obj.material;
            if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
            else if (mat) mat.dispose();
          }
        });
      }

      const g = new THREE.Group();
      g.position.set(plot.x, groundHeightAt(plot.x, plot.z) + 0.04, plot.z);

      const soilColor = plot.soilPrepared
        ? plot.watered > 0.25
          ? '#4a321d'
          : '#785535'
        : '#5d7c41';

      const bedMatOpts: THREE.MeshStandardMaterialParameters = {
        color: plot.cropId === 'rice' ? '#ffffff' : soilColor,
        roughness: 0.9,
      };
      if (plot.cropId === 'rice') {
        bedMatOpts.map = this.textures.paddyMap;
      }

      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 0.14, 7.2),
        new THREE.MeshStandardMaterial(bedMatOpts)
      );
      bed.receiveShadow = true;
      g.add(bed);

      // Bund border
      const borderMat = new THREE.MeshStandardMaterial({
        color: plot.owned ? '#b88642' : '#6b7280',
        roughness: 0.85,
      });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.2, 0.25), borderMat);
      b1.position.set(0, 0.08, -3.65);
      const b2 = b1.clone();
      b2.position.z = 3.65;
      g.add(b1, b2);

      // Render growing crops or saplings scaled by plot.growth
      if (plot.cropId) {
        const spec = CROP_CATALOG.find((c) => c.id === plot.cropId);
        const stage = 0.25 + plot.growth * 0.95;
        const cropMat = new THREE.MeshStandardMaterial({
          color: plot.growth >= 0.99 ? '#eab308' : spec?.color ?? '#4ade80',
          roughness: 0.72,
        });
        for (let row = -1; row <= 1; row++) {
          for (let col = -2; col <= 2; col++) {
            if (plot.isTreePlot) {
              if (col % 2 !== 0 || row !== 0) continue;
              const trunk = new THREE.Mesh(
                new THREE.CylinderGeometry(0.12 * stage, 0.16 * stage, 2.2 * stage, 7),
                new THREE.MeshStandardMaterial({ color: '#6b4c2e', roughness: 0.9 })
              );
              trunk.position.set(col * 1.4, 1.1 * stage, row * 1.8);
              const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 * stage, 0), cropMat);
              foliage.position.set(col * 1.4, 2.3 * stage, row * 1.8);
              g.add(trunk, foliage);
            } else {
              const stalk = new THREE.Mesh(
                new THREE.ConeGeometry(0.28, 1.15 * stage, 6),
                cropMat
              );
              stalk.position.set(col * 1.45, 0.55 * stage, row * 2.0);
              g.add(stalk);
            }
          }
        }
      }

      this.scene.add(g);
      this.farmMeshes.set(plot.id, g);
    }
  }

  public setPlayerIdentity(username: string, appearance: CharacterAppearance) {
    this.username = username;
    this.appearance = { ...appearance };
    const pos = this.playerRig.root.position.clone();
    const yaw = this.playerRig.root.rotation.y;
    const vis = this.playerRig.root.visible;
    this.scene.remove(this.playerRig.root);
    this.playerRig = createHumanRig(username, appearance, this.textures.contactShadowMap, false);
    this.playerRig.root.position.copy(pos);
    this.playerRig.root.rotation.y = yaw;
    this.playerRig.root.visible = vis;
    this.scene.add(this.playerRig.root);
  }

  public setMode(mode: 'title' | 'playing' | 'paused') {
    this.mode = mode;
    if (mode !== 'playing') {
      this.keys.clear();
      this.touchMove = { x: 0, y: 0 };
      this.pointerDragging = false;
    } else {
      this.audio.unlock();
    }
  }

  public applySettings(settings: GameSettings) {
    this.settings = { ...settings };
    this.audio.applySettings(settings);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && settings.shadows;
    if (!this.isSoftwareGl) {
      const pr = settings.graphicsQuality === 'low' ? 1 : settings.graphicsQuality === 'medium' ? 1.5 : Math.min(window.devicePixelRatio, 2);
      this.renderer.setPixelRatio(pr);
    }
    for (const npc of this.npcs) {
      npc.rig.nameSprite.visible = settings.showUsernames;
    }
    for (const remote of this.remoteActors.values()) {
      remote.rig.nameSprite.visible = settings.showUsernames;
    }
  }

  public setAtmosphere(opts: { timeOfDay?: number; weather?: WeatherType; season?: SeasonType }) {
    if (opts.timeOfDay !== undefined) this.timeOfDay = ((opts.timeOfDay % 24) + 24) % 24;
    if (opts.weather !== undefined) this.weather = opts.weather;
    if (opts.season !== undefined) this.season = opts.season;
  }

  public teleportPlayer(x: number, z: number, insideHouseId: string | null = null) {
    if (this.activeVehicle) {
      this.exitVehicle();
    }
    if (this.passengerTargetId) {
      this.leaveRemoteVehicle();
    }
    if (this.onTrainId) {
      this.onTrainId = null;
    }
    this.climbTreePos = null;
    this.onShipId = null;
    this.playerX = Math.max(-WORLD_PLAYABLE_HALF_X, Math.min(WORLD_PLAYABLE_HALF_X, x));
    this.playerZ = Math.max(-WORLD_PLAYABLE_HALF_Z, Math.min(WORLD_PLAYABLE_HALF_Z, z));
    this.playerY = insideHouseId ? 0.5 : Math.max(-0.35, groundHeightAt(this.playerX, this.playerZ));
    this.playerVy = 0;
    this.insideHouseId = insideHouseId;
    this.insideHospitalId = null;
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
  }

  public triggerTimedAction(action: PlayerActionState, durationSec = 2.4) {
    this.playerAction = action;
    this.timedActionUntil = this.elapsed + durationSec;
    if (action === 'farm' || action === 'cut_grass' || action === 'build') {
      this.audio.playActionChime('farm');
    } else if (action === 'eat' || action === 'heal') {
      this.audio.playActionChime('eat');
    }
  }

  public triggerEmote(emote: EmoteType) {
    this.activeEmote = emote;
    this.activeEmoteUntil = this.elapsed + 3.8;
    this.audio.playActionChime('emote');
  }

  public startClimbingTree(x: number, z: number) {
    this.climbTreePos = { x, z, height: 0.4 };
    this.playerX = x + 0.45;
    this.playerZ = z;
    this.playerAction = 'climb';
    this.audio.playActionChime('farm');
  }

  public spawnAndDriveVehicle(specId: string, paintColor?: string, fuel?: number) {
    const spec = VEHICLE_CATALOG.find((v) => v.id === specId) ?? VEHICLE_CATALOG[0];
    if (this.activeVehicle) {
      this.exitVehicle();
    }
    if (this.passengerTargetId) {
      this.leaveRemoteVehicle();
    }
    this.climbTreePos = null;
    this.insideHouseId = null;
    this.insideHospitalId = null;
    this.onShipId = null;

    const color = paintColor || spec.defaultColor;
    let vx = this.playerX + Math.sin(this.playerYaw) * 2.2;
    let vz = this.playerZ + Math.cos(this.playerYaw) * 2.2;
    // If spawning a boat/houseboat/ship while on land, place it in nearby navigable water (Alappuzha or coast)
    if (spec.category === 'boat' && !isInWater(vx, vz)) {
      vx = -205;
      vz = 195;
    }
    const vy = spec.category === 'boat' ? -0.34 : Math.max(-0.3, groundHeightAt(vx, vz));

    const rig = createVehicleRig(spec, color, this.textures.contactShadowMap, !this.isSoftwareGl);
    rig.root.position.set(vx, vy, vz);
    rig.root.rotation.y = this.playerYaw;
    this.scene.add(rig.root);

    this.activeVehicleSpec = spec;
    this.activeVehicleRig = rig;
    this.activeVehicle = {
      specId: spec.id,
      x: vx,
      y: vy,
      z: vz,
      yaw: this.playerYaw,
      speed: 0,
      steerAngle: 0,
      fuel: fuel ?? spec.fuelCapacity,
      condition: 100,
      headlights: this.timeOfDay < 6 || this.timeOfDay > 18,
      doorsOpen: false,
      indicator: 'none',
      paintColor: color,
      cockpitView: false,
      passengers: [],
    };
    this.playerRig.root.visible =
      spec.archetype === 'bicycle' ||
      spec.archetype === 'bike' ||
      spec.archetype === 'scooter' ||
      spec.archetype === 'tractor' ||
      spec.category === 'boat';
    this.callbacks.onVehicleStateChange({ ...this.activeVehicle });
    this.audio.playHorn(spec.category === 'bus' || spec.category === 'commercial');
  }

  public exitVehicle() {
    if (this.passengerTargetId) {
      this.leaveRemoteVehicle();
      return;
    }
    if (!this.activeVehicle || !this.activeVehicleRig) return;
    const v = this.activeVehicle;
    this.scene.remove(this.activeVehicleRig.root);
    this.addOrUpdateParkedVehicle(`parked_last_${v.specId}`, v.specId, v.paintColor, v.fuel, v.x, v.z, v.yaw);
    this.playerX = v.x + Math.cos(v.yaw) * 2.2;
    this.playerZ = v.z - Math.sin(v.yaw) * 2.2;
    this.playerY = Math.max(-0.35, groundHeightAt(this.playerX, this.playerZ));
    this.playerRig.root.visible = true;
    this.playerAction = 'idle';
    this.activeVehicle = null;
    this.activeVehicleRig = null;
    this.callbacks.onVehicleStateChange(null);
  }

  public toggleVehicleDoors() {
    if (!this.activeVehicle || !this.activeVehicleRig) return;
    this.activeVehicle.doorsOpen = !this.activeVehicle.doorsOpen;
    const angle = this.activeVehicle.doorsOpen ? 0.95 : 0;
    if (this.activeVehicleRig.doorLeftPivot) this.activeVehicleRig.doorLeftPivot.rotation.y = angle;
    if (this.activeVehicleRig.doorRightPivot) this.activeVehicleRig.doorRightPivot.rotation.y = -angle;
    this.audio.playActionChime('door');
    this.callbacks.onVehicleStateChange({ ...this.activeVehicle });
  }

  public toggleVehicleHeadlights() {
    if (!this.activeVehicle) return;
    this.activeVehicle.headlights = !this.activeVehicle.headlights;
    this.callbacks.onVehicleStateChange({ ...this.activeVehicle });
  }

  public setVehicleIndicator(ind: ActiveVehicleState['indicator']) {
    if (!this.activeVehicle) return;
    this.activeVehicle.indicator = this.activeVehicle.indicator === ind ? 'none' : ind;
    this.callbacks.onVehicleStateChange({ ...this.activeVehicle });
  }

  public toggleVehicleCockpitView() {
    if (!this.activeVehicle) return;
    this.activeVehicle.cockpitView = !this.activeVehicle.cockpitView;
    this.callbacks.onVehicleStateChange({ ...this.activeVehicle });
  }

  public refuelActiveVehicle(): boolean {
    if (this.activeVehicle) {
      this.activeVehicle.fuel = this.activeVehicleSpec.fuelCapacity;
      this.callbacks.onVehicleStateChange({ ...this.activeVehicle });
      this.audio.playActionChime('coin');
      return true;
    }
    // Also allow refueling the nearest parked vehicle if the player stepped out beside the pump!
    const nearest = this.findNearestParkedVehicle(11);
    if (nearest) {
      const spec = VEHICLE_CATALOG.find((v) => v.id === nearest.specId);
      if (spec) {
        nearest.fuel = spec.fuelCapacity;
        this.audio.playActionChime('coin');
        return true;
      }
    }
    return false;
  }

  public repairActiveVehicle(): boolean {
    if (!this.activeVehicle) return false;
    this.activeVehicle.condition = 100;
    this.callbacks.onVehicleStateChange({ ...this.activeVehicle });
    this.audio.playActionChime('coin');
    return true;
  }

  public recolorActiveVehicle(color: string) {
    if (!this.activeVehicle || !this.activeVehicleRig) return;
    this.activeVehicle.paintColor = color;
    for (const m of this.activeVehicleRig.bodyMeshes) {
      (m.material as THREE.MeshStandardMaterial).color.set(color);
    }
    this.callbacks.onVehicleStateChange({ ...this.activeVehicle });
  }

  public setNavigationTarget(dest: { x: number; z: number; label: string } | null) {
    this.navDestination = dest;
    while (this.routeGroup.children.length > 0) {
      this.routeGroup.remove(this.routeGroup.children[0]);
    }
    if (!dest) return;

    const waypoints = computeRouteWaypoints({ x: this.playerX, z: this.playerZ }, dest);
    const pts = waypoints.map((p) => new THREE.Vector3(p.x, groundHeightAt(p.x, p.z) + 0.55, p.z));
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const lineMat = new THREE.LineBasicMaterial({ color: '#facc15' });
    this.routeGroup.add(new THREE.Line(lineGeo, lineMat));

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.7, 14, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    beacon.position.set(dest.x, groundHeightAt(dest.x, dest.z) + 7, dest.z);
    this.routeGroup.add(beacon);
  }

  public capturePhotograph(): string {
    this.renderer.render(this.scene, this.camera);
    this.audio.playActionChime('photo');
    return this.renderer.domElement.toDataURL('image/jpeg', 0.82);
  }

  public setTouchInput(x: number, y: number, sprint = false) {
    this.touchMove = { x, y };
    this.touchSprint = sprint;
  }

  public triggerJump() {
    if (this.activeVehicle) return;
    if (this.climbTreePos) {
      this.climbTreePos = null;
      this.playerVy = 4.2;
      return;
    }
    const groundY = this.insideHouseId ? 0.5 : groundHeightAt(this.playerX, this.playerZ);
    if (this.playerY <= groundY + 0.12 && !isInWater(this.playerX, this.playerZ)) {
      this.playerVy = 6.8;
      this.playerAction = 'jump';
      this.audio.playFootstep(false);
    }
  }

  public triggerPrimaryInteract() {
    if (this.onTrainId) {
      // Toggle between sitting in window seat and walking along compartment corridor
      this.setTrainSeat(this.trainSeatIndex === null ? 0 : null);
      return;
    }
    const target = this.getNearestInteractable();
    if (!target) return;
    if (target.kind === 'train_board' && target.refId) {
      this.boardTrain(target.refId, 1, 0);
      return;
    }
    if (target.kind === 'vehicle' && target.refId) {
      const parked = this.parkedVehicles.get(target.refId);
      if (parked) {
        this.scene.remove(parked.rig.root);
        this.parkedVehicles.delete(target.refId);
        this.spawnAndDriveVehicle(parked.specId, parked.paintColor, parked.fuel);
        return;
      }
    }
    this.callbacks.onInteract(target);
  }

  public triggerVehicleToggle() {
    if (this.onTrainId) {
      this.alightTrain(false);
      return;
    }
    if (this.passengerTargetId) {
      this.leaveRemoteVehicle();
      return;
    }
    if (this.activeVehicle) {
      this.exitVehicle();
      return;
    }
    // Check if near a stopped/slow train coach door on a platform!
    for (const train of this.latestTrainStates) {
      if (train.doorsOpen || train.speed < 4) {
        for (let c = 1; c < train.coaches.length; c++) {
          const coach = train.coaches[c];
          if (Math.hypot(coach.x - this.playerX, coach.z - this.playerZ) < 9.5) {
            this.boardTrain(train.id, c, 0);
            return;
          }
        }
      }
    }
    // Check if near an online friend's vehicle to board as a passenger!
    for (const remote of this.remoteActors.values()) {
      if (remote.vehicleSpecId && Math.hypot(remote.targetX - this.playerX, remote.targetZ - this.playerZ) < 6.5) {
        this.boardRemoteVehicle(remote.id, 1);
        return;
      }
    }
    const nearest = this.findNearestParkedVehicle(6.5);
    if (nearest) {
      this.scene.remove(nearest.rig.root);
      this.parkedVehicles.delete(nearest.id);
      this.spawnAndDriveVehicle(nearest.specId, nearest.paintColor, nearest.fuel);
    } else {
      this.callbacks.onToast('Walk closer to a vehicle or train door, or open Vehicles/Trains.');
    }
  }

  public syncRemotePlayers(players: RemotePlayerState[]) {
    const activeIds = new Set(players.map((p) => p.id));
    for (const [id, actor] of this.remoteActors.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(actor.rig.root);
        if (actor.vehicleRig) this.scene.remove(actor.vehicleRig.root);
        this.remoteActors.delete(id);
      }
    }

    for (const p of players) {
      let actor = this.remoteActors.get(p.id);
      if (!actor) {
        const rig = createHumanRig(p.username, p.appearance, this.textures.contactShadowMap, this.settings.showUsernames);
        rig.root.position.set(p.x, p.y, p.z);
        this.scene.add(rig.root);
        actor = {
          id: p.id,
          username: p.username,
          rig,
          vehicleRig: null,
          vehicleSpecId: null,
          targetX: p.x,
          targetY: p.y,
          targetZ: p.z,
          targetYaw: p.yaw,
          action: p.action,
          emote: p.emote,
          passengerOfPlayerId: p.passengerOfPlayerId,
          trainId: p.trainId ?? null,
        };
        this.remoteActors.set(p.id, actor);
      }
      actor.username = p.username;
      actor.targetX = p.x;
      actor.targetY = p.y;
      actor.targetZ = p.z;
      actor.targetYaw = p.yaw;
      actor.action = p.action;
      actor.emote = p.emote;
      actor.passengerOfPlayerId = p.passengerOfPlayerId;
      actor.trainId = p.trainId ?? null;
      updateHumanNameplate(actor.rig, p.speaking ? `${p.username} 🔊` : p.username, p.emote);

      if (p.vehicleSpecId !== actor.vehicleSpecId) {
        if (actor.vehicleRig) {
          this.scene.remove(actor.vehicleRig.root);
          actor.vehicleRig = null;
        }
        actor.vehicleSpecId = p.vehicleSpecId;
        if (p.vehicleSpecId) {
          const spec = VEHICLE_CATALOG.find((v) => v.id === p.vehicleSpecId);
          if (spec) {
            actor.vehicleRig = createVehicleRig(spec, p.vehicleColor || spec.defaultColor, this.textures.contactShadowMap, false);
            this.scene.add(actor.vehicleRig.root);
          }
        }
      }
    }
  }

  private findNearestParkedVehicle(maxDist: number): ParkedVehicleEntity | null {
    let best: ParkedVehicleEntity | null = null;
    let bestD2 = maxDist * maxDist;
    for (const pv of this.parkedVehicles.values()) {
      const d2 = (pv.x - this.playerX) ** 2 + (pv.z - this.playerZ) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = pv;
      }
    }
    return best;
  }

  private getNearestInteractable(): InteractableTarget | null {
    const dynamicTargets: InteractableTarget[] = [...this.staticInteractables];

    // Add player houses doors & interior furniture interactables
    for (const h of this.houseDataMap.values()) {
      const scale = h.tier === 3 ? 1.22 : h.tier === 2 ? 1.1 : 1.0;
      const halfD = (9 * scale) / 2;
      dynamicTargets.push({
        id: `door_${h.id}`,
        kind: 'house_door',
        label: h.doorOpen ? `Close Door / Enter ${h.name}` : `Open Door (${h.name})`,
        hintKey: 'E',
        x: h.x,
        y: 0.4,
        z: h.z + halfD + 1.2,
        refId: h.id,
      });
      if (this.insideHouseId === h.id) {
        dynamicTargets.push(
          { id: `bed_${h.id}`, kind: 'house_bed', label: 'Sleep in Bed (Restore Sleep & Energy)', hintKey: 'E', x: h.x - 3.2, y: 0.5, z: h.z - 2.4, refId: h.id },
          { id: `stove_${h.id}`, kind: 'house_stove', label: 'Cook Kerala Meal in Kitchen', hintKey: 'E', x: h.x + 2.6, y: 0.5, z: h.z - 3.2, refId: h.id },
          { id: `sofa_${h.id}`, kind: 'house_sofa', label: 'Sit & Relax on Sofa', hintKey: 'E', x: h.x - 2.8, y: 0.5, z: h.z + 2.2, refId: h.id },
          { id: `tv_${h.id}`, kind: 'house_tv', label: 'Watch Village Television', hintKey: 'E', x: h.x - 2.6, y: 0.5, z: h.z + 0.6, refId: h.id },
          { id: `comp_${h.id}`, kind: 'house_computer', label: 'Use Home Study Computer', hintKey: 'E', x: h.x - 1.1, y: 0.5, z: h.z - 3.1, refId: h.id }
        );
      }
    }

    // Add farm plots
    for (const [id, group] of this.farmMeshes.entries()) {
      dynamicTargets.push({
        id: `farm_${id}`,
        kind: 'farm',
        label: 'Manage & Farm Crop Plot',
        hintKey: 'E',
        x: group.position.x,
        y: group.position.y,
        z: group.position.z,
        refId: id,
      });
    }

    // Add boarding interactable when standing near a stopped/boarding train on platform!
    if (!this.activeVehicle && !this.passengerTargetId && !this.onTrainId) {
      for (const train of this.latestTrainStates) {
        if (train.doorsOpen || train.speed < 3.5) {
          for (let c = 1; c < train.coaches.length; c++) {
            const coach = train.coaches[c];
            dynamicTargets.push({
              id: `board_${train.id}_c${c}`,
              kind: 'train_board',
              label: `Board ${train.number} ${train.name} (Coach S${c})`,
              hintKey: 'E',
              x: coach.x,
              y: 0.72,
              z: coach.z,
              refId: train.id,
            });
          }
        }
      }
    }

    // Add parked vehicles & nearby online friends' vehicles (board as passenger!)
    if (!this.activeVehicle && !this.passengerTargetId && !this.onTrainId) {
      for (const pv of this.parkedVehicles.values()) {
        const spec = VEHICLE_CATALOG.find((v) => v.id === pv.specId);
        dynamicTargets.push({
          id: `veh_${pv.id}`,
          kind: 'vehicle',
          label: `Drive ${spec?.name ?? 'Vehicle'}`,
          hintKey: 'F',
          x: pv.x,
          y: pv.y,
          z: pv.z,
          refId: pv.id,
        });
      }
      for (const remote of this.remoteActors.values()) {
        if (remote.vehicleSpecId) {
          dynamicTargets.push({
            id: `rveh_${remote.id}`,
            kind: 'remote_vehicle',
            label: `Ride as Passenger with ${remote.username}`,
            hintKey: 'F',
            x: remote.targetX,
            y: remote.targetY,
            z: remote.targetZ,
            refId: remote.id,
          });
        }
      }
    }

    return findNearestInteractable({ x: this.playerX, y: this.playerY, z: this.playerZ }, dynamicTargets, 8.2);
  }

  private getActiveColliders(includeVehicles = true): SolidCollider[] {
    const all: SolidCollider[] = [...this.staticColliders, ...this.activeGateColliders];
    for (const hCols of this.houseColliders.values()) {
      all.push(...hCols);
    }

    // Solid moving Train OBB colliders (ZERO vehicles or players can ever pass through a train!)
    all.push(...getTrainSolidColliders(this.latestTrainStates, this.onTrainId));

    // Solid NPC villager colliders so neither players nor vehicles pass through people
    for (const npc of this.npcs) {
      all.push({
        id: `npc_${npc.name}`,
        kind: 'circle',
        category: 'npc',
        label: npc.name,
        cx: npc.rig.root.position.x,
        cz: npc.rig.root.position.z,
        radius: 0.42,
      });
    }

    if (includeVehicles) {
      for (const pv of this.parkedVehicles.values()) {
        const spec = VEHICLE_CATALOG.find((v) => v.id === pv.specId);
        const dims = getVehicleColliderDimensions(spec?.archetype ?? 'sedan');
        all.push({
          id: `pv_${pv.id}`,
          kind: 'obb',
          category: 'vehicle',
          label: spec?.name ?? 'Parked Vehicle',
          cx: pv.x,
          cz: pv.z,
          halfW: dims.halfW,
          halfL: dims.halfL,
          yaw: pv.yaw,
        });
      }
      for (const t of this.traffic) {
        const spec = VEHICLE_CATALOG.find((v) => v.id === t.specId);
        const dims = getVehicleColliderDimensions(spec?.archetype ?? 'sedan');
        all.push({
          id: t.id,
          kind: 'obb',
          category: 'vehicle',
          label: spec?.name ?? 'Road Traffic Vehicle',
          cx: t.rig.root.position.x,
          cz: t.rig.root.position.z,
          halfW: dims.halfW,
          halfL: dims.halfL,
          yaw: t.rig.root.rotation.y,
        });
      }
      for (const r of this.remoteActors.values()) {
        if (r.vehicleRig && r.vehicleSpecId) {
          const spec = VEHICLE_CATALOG.find((v) => v.id === r.vehicleSpecId);
          const dims = getVehicleColliderDimensions(spec?.archetype ?? 'sedan');
          all.push({
            id: `rm_${r.id}`,
            kind: 'obb',
            category: 'vehicle',
            label: `${r.username}'s ${spec?.name ?? 'Vehicle'}`,
            cx: r.vehicleRig.root.position.x,
            cz: r.vehicleRig.root.position.z,
            halfW: dims.halfW,
            halfL: dims.halfL,
            yaw: r.vehicleRig.root.rotation.y,
          });
        } else if (!r.trainId) {
          all.push({
            id: `rp_${r.id}`,
            kind: 'circle',
            category: 'npc',
            label: r.username,
            cx: r.rig.root.position.x,
            cz: r.rig.root.position.z,
            radius: 0.45,
          });
        }
      }
      // Solid moored ship hulls when driving boats/cars near harbours (unless walking on ship deck)
      if (!this.onShipId) {
        for (const ship of this.shipRigs.values()) {
          all.push({
            id: `col_ship_${ship.id}`,
            kind: 'box',
            category: 'ship',
            label: ship.vesselName,
            minX: ship.x - ship.halfW,
            maxX: ship.x + ship.halfW,
            minZ: ship.z - ship.halfL,
            maxZ: ship.z + ship.halfL,
          });
        }
      }
    }
    return all;
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onBlur = () => {
    this.keys.clear();
    this.pointerDragging = false;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (this.mode !== 'playing') return;

    const code = e.code;
    const wasHeld = this.keys.has(code);
    this.keys.add(code);

    if (!wasHeld) {
      if (code === 'Space' && !this.activeVehicle) {
        e.preventDefault();
        this.triggerJump();
      } else if (code === 'KeyE') {
        this.triggerPrimaryInteract();
      } else if (code === 'KeyF') {
        this.triggerVehicleToggle();
      } else if (code === 'KeyL' && this.activeVehicle) {
        this.toggleVehicleHeadlights();
      } else if (code === 'KeyG' && this.activeVehicle) {
        this.toggleVehicleDoors();
      } else if (code === 'KeyZ' && this.activeVehicle) {
        this.setVehicleIndicator('left');
      } else if (code === 'KeyX' && this.activeVehicle) {
        this.setVehicleIndicator('right');
      } else if (code === 'KeyV' && this.onTrainId) {
        this.toggleTrainCameraView();
      } else if (code === 'KeyV' && this.activeVehicle) {
        this.toggleVehicleCockpitView();
      } else if (code === 'KeyH' && this.onTrainId) {
        this.audio.playTrainHorn();
      } else if (code === 'KeyH' && this.activeVehicle) {
        this.audio.playHorn(this.activeVehicleSpec.category === 'bus' || this.activeVehicleSpec.category === 'commercial');
      } else if (code === 'Digit1') {
        this.triggerEmote('wave');
      } else if (code === 'Digit2') {
        this.triggerEmote('namaste');
      } else if (code === 'Digit3') {
        this.triggerEmote('dance');
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.mode !== 'playing') return;
    this.audio.unlock();
    this.pointerDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerDragging || this.mode !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const sens = 0.0055 * this.settings.cameraSensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = Math.max(-0.1, Math.min(1.05, this.camPitch + dy * sens));
  };

  private onPointerUp = () => {
    this.pointerDragging = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.mode !== 'playing') return;
    this.camDistance = Math.max(4.0, Math.min(18.0, this.camDistance + e.deltaY * 0.005));
  };

  private updateAtmosphere(dt: number) {
    if (this.mode === 'playing' && this.settings.daySpeed > 0) {
      // Full 24h cycle in ~8 minutes at 1x speed
      this.timeOfDay = (this.timeOfDay + dt * 0.05 * this.settings.daySpeed) % 24;
    }

    const sunAngle = ((this.timeOfDay - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(sunAngle);
    const daylight = THREE.MathUtils.clamp((sunElev + 0.18) / 0.72, 0, 1);

    this.sunLight.position.set(
      Math.cos(sunAngle) * 85,
      Math.max(12, Math.sin(sunAngle) * 90),
      42
    );

    const isStorm = this.weather === 'rain' || this.weather === 'monsoon';
    const rainDim = this.weather === 'monsoon' ? 0.58 : this.weather === 'rain' ? 0.75 : 1.0;

    // Warm golden sunrise/sunset, crisp Kerala daylight, deep indigo moonlight
    const skyDay = new THREE.Color(isStorm ? '#6e8796' : this.season === 'winter' ? '#a6cfe0' : '#85c4e2');
    const skyDusk = new THREE.Color('#d98a5b');
    const skyNight = new THREE.Color('#131d2b');

    const skyColor = new THREE.Color();
    if (daylight > 0.35) {
      skyColor.copy(skyDusk).lerp(skyDay, (daylight - 0.35) / 0.65);
    } else {
      skyColor.copy(skyNight).lerp(skyDusk, daylight / 0.35);
    }

    (this.scene.background as THREE.Color).copy(skyColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(skyColor);
      this.scene.fog.density = this.weather === 'monsoon' ? 0.011 : this.season === 'winter' ? 0.0078 : 0.0052;
    }

    this.sunLight.intensity = (0.35 + daylight * 1.9) * rainDim;
    this.sunLight.color.set(daylight > 0.3 ? '#fff1d0' : '#8cb4e8');
    this.hemiLight.intensity = (0.32 + daylight * 0.68) * rainDim;

    // Streetlamps turn on warmly at dusk/night
    const lampGlow = daylight < 0.38 ? 2.4 : 0.15;
    for (const b of this.streetLampMeshes) {
      (b.material as THREE.MeshStandardMaterial).emissiveIntensity = lampGlow;
    }

    // Drift clouds gently
    for (const c of this.clouds) {
      c.position.x += dt * (isStorm ? 2.4 : 0.9);
      if (c.position.x > 165) c.position.x = -165;
    }

    // Rain particle streak animation
    this.rainPoints.visible = isStorm;
    if (isStorm) {
      this.rainPoints.position.set(this.playerX, 0, this.playerZ);
      const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      const dropSpeed = this.weather === 'monsoon' ? 32 : 22;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dropSpeed * dt;
        if (y < 0) y = 32;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    // Waterfall mist float
    const mPos = this.waterfallMist.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mPos.count; i++) {
      let y = mPos.getY(i) + dt * 1.4;
      if (y > 6) y = 0.2;
      mPos.setY(i, y);
    }
    mPos.needsUpdate = true;

    // Subtle river shimmer
    this.waterMesh.position.y = -0.36 + Math.sin(this.elapsed * 1.4) * 0.03;

    // Update Synchronized 14-District Kerala Railway System (Trains, Animated Doors, Fans, Level Crossings & Signals)
    this.updateRailwaySystem(dt, daylight);
  }

  private updateRailwaySystem(dt: number, daylight: number) {
    const worldMs = this.getRailwayWorldTimeMs();
    this.latestTrainStates = computeAllTrainsState(worldMs);

    // 1. Update 3D Train Coaches, Sliding Doors, Spinning Ceiling Fans, Bogie Wheels & Headlights
    for (const ts of this.latestTrainStates) {
      const rig = this.trainRigs.get(ts.id);
      if (!rig) continue;

      const doorLerp = 1 - Math.exp(-6 * dt);
      ts.coaches.forEach((cPose, idx) => {
        const cRig = rig.coaches[idx];
        if (!cRig) return;
        cRig.root.position.set(cPose.x, cPose.y, cPose.z);
        cRig.root.rotation.y = cPose.yaw;

        // Spin bogie wheels proportional to train speed
        for (const axle of cRig.wheels) {
          axle.rotation.x += ts.speed * dt * 2.1;
        }
        // Spin interior coach ceiling fans smoothly!
        for (const fan of cRig.ceilingFans) {
          fan.rotation.y += dt * 7.5;
        }
        // Slide passenger doors open when boarding at stations
        for (const door of [...cRig.doorsLeft, ...cRig.doorsRight]) {
          const targetZ = ts.doorsOpen ? Number(door.userData.openZ ?? 2.85) : Number(door.userData.closedZ ?? 4.25);
          door.position.z += (targetZ - door.position.z) * doorLerp;
        }
        // Brighten locomotive headlight cone at dusk/night or inside tunnels
        if (cRig.headlightCone) {
          const mat = cRig.headlightCone.material as THREE.MeshBasicMaterial;
          mat.opacity = daylight < 0.4 ? 0.28 : 0.12;
        }
      });

      // Rhythmic steel track clack-clack audio when riding or standing near a moving train
      if (this.mode === 'playing' && ts.speed > 4) {
        const distToTrain = Math.hypot(ts.x - this.playerX, ts.z - this.playerZ);
        if (this.onTrainId === ts.id || distToTrain < 48) {
          const clackInterval = Math.max(0.42, 1.4 - ts.speed * 0.04);
          if (this.elapsed - this.lastRailClackAt > clackInterval) {
            this.lastRailClackAt = this.elapsed;
            const gain = this.onTrainId === ts.id ? 0.75 : Math.max(0.12, 1 - distToTrain / 48);
            this.audio.playRailClack(gain);
          }
        }
      }
    }

    // 2. Update All 7 Automated Highway Level Crossings (Pivoting Boom Arms, Flashing Warning Lights, Solid Colliders!)
    const gateColliders: SolidCollider[] = [];
    const flashTick = Math.floor(this.elapsed * 3.8) % 2 === 0;
    let nearestActiveCrossingDist = Infinity;

    for (let i = 0; i < KERALA_LEVEL_CROSSINGS.length; i++) {
      const spec = KERALA_LEVEL_CROSSINGS[i];
      const rig = this.crossingRigs[i];
      if (!rig) continue;
      const state = computeLevelCrossingState(spec, this.latestTrainStates);
      gateColliders.push(...state.gateColliders);

      // Animate boom arms pivoting smoothly vertically (open) <-> horizontally across road (closed)
      const smooth = 1 - Math.exp(-7 * dt);
      for (let gIdx = 0; gIdx < rig.westGates.length; gIdx++) {
        const targetRot = gIdx === 0 ? -state.gateAngle : state.gateAngle;
        rig.westGates[gIdx].rotation.x += (targetRot - rig.westGates[gIdx].rotation.x) * smooth;
      }
      for (let gIdx = 0; gIdx < rig.eastGates.length; gIdx++) {
        const targetRot = gIdx === 0 ? -state.gateAngle : state.gateAngle;
        rig.eastGates[gIdx].rotation.x += (targetRot - rig.eastGates[gIdx].rotation.x) * smooth;
      }

      // Alternating red warning lights when train approaches
      for (const l of rig.lampLeftMeshes) {
        (l.material as THREE.MeshStandardMaterial).emissiveIntensity = state.warningLights && flashTick ? 3.0 : 0.08;
      }
      for (const r of rig.lampRightMeshes) {
        (r.material as THREE.MeshStandardMaterial).emissiveIntensity = state.warningLights && !flashTick ? 3.0 : 0.08;
      }

      if (state.warningLights) {
        const dPlayer = Math.hypot(spec.x - this.playerX, spec.z - this.playerZ);
        if (dPlayer < nearestActiveCrossingDist) nearestActiveCrossingDist = dPlayer;
      }
    }
    this.activeGateColliders = gateColliders;

    // Level crossing warning bell audio when standing/driving near an active crossing
    if (this.mode === 'playing' && nearestActiveCrossingDist < 54 && this.elapsed - this.lastCrossingBellAt > 0.72) {
      this.lastCrossingBellAt = this.elapsed;
      this.audio.playCrossingBell(Math.max(0.15, 1 - nearestActiveCrossingDist / 54));
    }

    // 3. Update Block Railway Signals (Green / Amber / Red)
    for (const sig of this.railSignals) {
      const aspect = computeRailSignalAspect(sig.z, sig.trackX, this.latestTrainStates);
      (sig.redLight.material as THREE.MeshStandardMaterial).emissiveIntensity = aspect === 'red' ? 2.8 : 0.08;
      (sig.amberLight.material as THREE.MeshStandardMaterial).emissiveIntensity = aspect === 'amber' ? 2.8 : 0.08;
      (sig.greenLight.material as THREE.MeshStandardMaterial).emissiveIntensity = aspect === 'green' ? 2.6 : 0.08;
    }

    // 4. Station PA Announcements when near any of the 14 stations or riding a train
    if (this.elapsed > this.activeAnnouncementUntil) {
      this.activeAnnouncement = null;
    }
    if (this.mode === 'playing') {
      const nearStn = KERALA_RAILWAY_STATIONS.find(
        (s) => Math.abs(this.playerX - s.x) < 28 && Math.abs(this.playerZ - s.z) < 28
      );
      if (nearStn) {
        for (const t of this.latestTrainStates) {
          if (t.currentStationId === nearStn.id && t.doorsOpen) {
            const key = `board_${t.id}_${nearStn.id}`;
            if (this.lastAnnouncedKey !== key) {
              this.lastAnnouncedKey = key;
              this.activeAnnouncement = `PA: ${t.number} ${t.name} is now BOARDING on Platform ${t.direction === 1 ? 1 : 2} at ${nearStn.name}!`;
              this.activeAnnouncementUntil = this.elapsed + 8;
              this.audio.playStationAnnouncementChime();
            }
          } else if (t.nextStationId === nearStn.id && t.etaSec > 0 && t.etaSec <= 8) {
            const key = `arr_${t.id}_${nearStn.id}`;
            if (this.lastAnnouncedKey !== key) {
              this.lastAnnouncedKey = key;
              this.activeAnnouncement = `PA: ${t.number} ${t.name} arriving shortly at ${nearStn.name} (Platform ${t.direction === 1 ? 1 : 2}).`;
              this.activeAnnouncementUntil = this.elapsed + 7;
              this.audio.playStationAnnouncementChime();
            }
          }
        }
      }
    }
  }

  private updateLivingVillage(dt: number) {
    // Animate NPC villagers strolling between waypoints
    for (const npc of this.npcs) {
      const target = npc.waypoints[npc.wpIdx];
      const dx = target.x - npc.rig.root.position.x;
      const dz = target.z - npc.rig.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.6) {
        npc.wpIdx = (npc.wpIdx + 1) % npc.waypoints.length;
      } else {
        const vx = (dx / dist) * npc.speed * dt;
        const vz = (dz / dist) * npc.speed * dt;
        npc.rig.root.position.x += vx;
        npc.rig.root.position.z += vz;
        npc.rig.root.position.y = groundHeightAt(npc.rig.root.position.x, npc.rig.root.position.z);
        npc.rig.root.rotation.y = Math.atan2(dx, dz);
        animateHumanRig(npc.rig, 'walk', this.elapsed + npc.wpIdx, npc.speed, null);
      }
    }

    // Ambient NPC Traffic — OBEYS closed railway crossing gates, trains, player vehicles, and other traffic!
    const trafficBlockers: SolidCollider[] = [
      ...this.activeGateColliders,
      ...getTrainSolidColliders(this.latestTrainStates, null),
    ];
    if (this.activeVehicle) {
      const pDims = getVehicleColliderDimensions(this.activeVehicleSpec.archetype);
      trafficBlockers.push({
        id: 'local_player_veh',
        kind: 'obb',
        cx: this.activeVehicle.x,
        cz: this.activeVehicle.z,
        halfW: pDims.halfW + 0.5,
        halfL: pDims.halfL + 0.8,
        yaw: this.activeVehicle.yaw,
      });
    }

    for (const t of this.traffic) {
      const target = t.waypoints[t.wpIdx];
      const dx = target.x - t.rig.root.position.x;
      const dz = target.z - t.rig.root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.5) {
        t.wpIdx = (t.wpIdx + 1) % t.waypoints.length;
      } else {
        const dirX = dx / dist;
        const dirZ = dz / dist;
        // Look ahead 5.2m for closed level crossing gates, trains, or blocking vehicles
        const probeX = t.rig.root.position.x + dirX * 5.2;
        const probeZ = t.rig.root.position.z + dirZ * 5.2;
        let blocked = resolveCircleCollision(probeX, probeZ, 2.0, trafficBlockers).collided;

        // Also never drive through another ambient traffic vehicle ahead
        if (!blocked) {
          for (const other of this.traffic) {
            if (other.id === t.id) continue;
            if (Math.hypot(other.rig.root.position.x - probeX, other.rig.root.position.z - probeZ) < 4.5) {
              blocked = true;
              break;
            }
          }
        }

        const desiredSpeed = blocked ? 0 : t.speed;
        t.currentSpeed += (desiredSpeed - t.currentSpeed) * (1 - Math.exp(-8 * dt));
        if (t.currentSpeed > 0.08) {
          const step = Math.min(dist, t.currentSpeed * dt);
          const nx = t.rig.root.position.x + dirX * step;
          const nz = t.rig.root.position.z + dirZ * step;
          const ny = isOnBridge(nx, nz) ? 0.55 : Math.max(0.05, groundHeightAt(nx, nz));
          t.rig.root.position.set(nx, ny, nz);
          t.rig.root.rotation.y = Math.atan2(dx, dz);
          for (const w of t.rig.wheels) {
            w.rotation.x += t.currentSpeed * dt * 0.85;
          }
        }
      }
    }

    // Cycle real highway traffic signals (Green -> Amber -> Red)
    for (const sig of this.trafficSignals) {
      const cycle = (this.elapsed * 0.25 + sig.phaseOffset) % 3;
      (sig.green.material as THREE.MeshStandardMaterial).emissiveIntensity = cycle < 1.3 ? 2.4 : 0.1;
      (sig.amber.material as THREE.MeshStandardMaterial).emissiveIntensity = cycle >= 1.3 && cycle < 1.7 ? 2.4 : 0.1;
      (sig.red.material as THREE.MeshStandardMaterial).emissiveIntensity = cycle >= 1.7 ? 2.4 : 0.1;
    }

    // Gentle wave bobbing on walkable harbour ships & Kerala houseboats
    for (const ship of this.shipRigs.values()) {
      ship.root.position.y = ship.baseY + Math.sin(this.elapsed * 1.3 + ship.x * 0.1) * 0.08;
    }

    // Smoothly interpolate Remote Multiplayer Players
    const alpha = 1 - Math.exp(-10 * dt);
    for (const remote of this.remoteActors.values()) {
      remote.rig.root.position.x += (remote.targetX - remote.rig.root.position.x) * alpha;
      remote.rig.root.position.y += (remote.targetY - remote.rig.root.position.y) * alpha;
      remote.rig.root.position.z += (remote.targetZ - remote.rig.root.position.z) * alpha;
      remote.rig.root.rotation.y = remote.targetYaw;
      animateHumanRig(remote.rig, remote.action, this.elapsed, 2, remote.emote);
      if (remote.vehicleRig) {
        remote.vehicleRig.root.position.copy(remote.rig.root.position);
        remote.vehicleRig.root.rotation.y = remote.targetYaw;
      }
    }
  }

  private updatePlayerAndVehicle(dt: number) {
    if (this.activeEmote && this.elapsed > this.activeEmoteUntil) {
      this.activeEmote = null;
    }

    // Riding Inside a Live Synchronized Kerala Train (Seated or Walking through Coach Corridor!)
    if (this.onTrainId) {
      const train = this.latestTrainStates.find((t) => t.id === this.onTrainId);
      if (train) {
        if (this.trainSeatIndex === null) {
          const walkIn =
            (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
            (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
            this.touchMove.y;
          this.trainCorridorZ = Math.max(-4.3, Math.min(4.3, this.trainCorridorZ + walkIn * 3.4 * dt));
          this.playerAction = Math.abs(walkIn) > 0.1 ? 'walk' : 'idle';
        } else {
          this.playerAction = 'train_ride';
        }

        const pose = getPlayerWorldPoseOnTrain(train, this.trainCoachIndex, this.trainSeatIndex, this.trainCorridorZ);
        this.playerX = pose.x;
        this.playerY = pose.y;
        this.playerZ = pose.z;
        this.playerYaw = pose.yaw;
        this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerRig.root.rotation.y = this.playerYaw;
        animateHumanRig(
          this.playerRig,
          this.trainSeatIndex !== null ? 'sit' : this.playerAction,
          this.elapsed,
          this.playerAction === 'walk' ? 2.4 : 0,
          this.activeEmote
        );
        return;
      }
    }

    // Multiplayer Passenger Mode (riding inside a friend's live synchronized vehicle!)
    if (this.passengerTargetId) {
      const driver = this.remoteActors.get(this.passengerTargetId);
      if (!driver || !driver.vehicleSpecId) {
        this.leaveRemoteVehicle();
      } else {
        const sideOffset = this.passengerSeatIndex % 2 === 1 ? 0.52 : -0.52;
        this.playerX = driver.rig.root.position.x + Math.cos(driver.targetYaw) * sideOffset;
        this.playerY = driver.rig.root.position.y + 0.55;
        this.playerZ = driver.rig.root.position.z - Math.sin(driver.targetYaw) * sideOffset;
        this.playerYaw = driver.targetYaw;
        this.playerAction = 'passenger';
        this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
        this.playerRig.root.rotation.y = this.playerYaw;
        animateHumanRig(this.playerRig, 'passenger', this.elapsed, 0, this.activeEmote);
        return;
      }
    }

    // Driving mode (with STRICT 3D Solid Object Collision Physics!)
    if (this.activeVehicle && this.activeVehicleRig) {
      const fwd =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) +
        -this.touchMove.y;
      const steer =
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
        (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        this.touchMove.x;
      const brake = this.keys.has('Space');

      const colliders = this.getActiveColliders(true);
      const next = stepVehiclePhysics(
        this.activeVehicle,
        {
          throttle: Math.max(-1, Math.min(1, fwd)),
          steer: Math.max(-1, Math.min(1, steer)),
          brake,
        },
        this.activeVehicleSpec,
        dt,
        colliders
      );

      if (next.collided && (next.impactSpeed ?? 0) > 6.5 && performance.now() - this.lastCrashToastMs > 2500) {
        this.lastCrashToastMs = performance.now();
        this.callbacks.onCrashImpact?.(-Math.round((next.impactSpeed ?? 8) * 0.6));
        this.callbacks.onToast('Collision impact! Visit a Petrol Service Bay or Hospital if needed.');
      }

      this.activeVehicle = next;
      this.playerX = this.activeVehicle.x;
      this.playerY = this.activeVehicle.y;
      this.playerZ = this.activeVehicle.z;
      this.playerYaw = this.activeVehicle.yaw;
      this.playerAction = 'drive';

      const rig = this.activeVehicleRig;
      rig.root.position.set(this.activeVehicle.x, this.activeVehicle.y, this.activeVehicle.z);
      rig.root.rotation.y = this.activeVehicle.yaw;
      for (const w of rig.wheels) {
        w.rotation.x += this.activeVehicle.speed * dt * 2.2;
      }
      if (rig.boomArm) {
        rig.boomArm.rotation.x = Math.sin(this.elapsed * 2) * 0.12;
      }

      // Headlights & blinking indicators
      const hlIntensity = this.activeVehicle.headlights ? 2.2 : 0.15;
      for (const hl of rig.headlightMeshes) {
        (hl.material as THREE.MeshStandardMaterial).emissiveIntensity = hlIntensity;
      }
      if (rig.headlightBeam) {
        rig.headlightBeam.intensity = this.activeVehicle.headlights ? 18 : 0;
      }
      const blinkOn = Math.floor(this.elapsed * 3.5) % 2 === 0;
      const leftOn = (this.activeVehicle.indicator === 'left' || this.activeVehicle.indicator === 'hazard') && blinkOn;
      const rightOn = (this.activeVehicle.indicator === 'right' || this.activeVehicle.indicator === 'hazard') && blinkOn;
      for (const li of rig.leftIndicators) {
        (li.material as THREE.MeshStandardMaterial).emissiveIntensity = leftOn ? 2.5 : 0.05;
      }
      for (const ri of rig.rightIndicators) {
        (ri.material as THREE.MeshStandardMaterial).emissiveIntensity = rightOn ? 2.5 : 0.05;
      }

      // Keep open-cabin / boat rider seated properly
      this.playerRig.root.position.set(
        this.playerX,
        this.playerY + (this.activeVehicleSpec.category === 'boat' ? 1.05 : 0.55),
        this.playerZ
      );
      this.playerRig.root.rotation.y = this.playerYaw;
      animateHumanRig(this.playerRig, 'drive', this.elapsed, this.activeVehicle.speed, this.activeEmote);

      // Gentle chase camera yaw alignment behind vehicle when moving
      if (!this.pointerDragging && Math.abs(this.activeVehicle.speed) > 0.8) {
        const diff = Math.atan2(
          Math.sin(this.activeVehicle.yaw + Math.PI - this.camYaw),
          Math.cos(this.activeVehicle.yaw + Math.PI - this.camYaw)
        );
        this.camYaw += diff * (1 - Math.exp(-3.2 * dt));
      }
      return;
    }

    // Tree climbing mode
    if (this.climbTreePos) {
      const up =
        (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
        this.touchMove.y;
      this.climbTreePos.height = Math.max(0.2, Math.min(8.2, this.climbTreePos.height + up * 3.2 * dt));
      const baseH = groundHeightAt(this.climbTreePos.x, this.climbTreePos.z);
      this.playerY = baseH + this.climbTreePos.height;
      this.playerAction = 'climb';
      if (this.climbTreePos.height <= 0.25 && up < -0.1) {
        this.climbTreePos = null;
      }
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      animateHumanRig(this.playerRig, 'climb', this.elapsed, Math.abs(up), null);
      return;
    }

    // On-foot movement (camera-relative WASD + Touch joystick + STRICT 3D Solid Collision Physics!)
    const forwardIn =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) -
      this.touchMove.y;
    const strafeIn =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) +
      this.touchMove.x;

    // Check if walking on a walkable Ship / Houseboat deck
    let activeShip: WalkableShipRig | null = null;
    for (const s of this.shipRigs.values()) {
      if (Math.abs(this.playerX - s.x) <= s.halfW && Math.abs(this.playerZ - s.z) <= s.halfL) {
        activeShip = s;
        break;
      }
    }
    this.onShipId = activeShip?.id ?? null;

    const glassY = getGlassBridgeDeckY(this.playerX, this.playerZ);
    const mag = Math.hypot(forwardIn, strafeIn);
    const inWater = isInWater(this.playerX, this.playerZ) && !this.insideHouseId && !this.insideHospitalId && !activeShip && glassY === null;
    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) && !inWater;
    const moveSpeed = inWater ? 3.2 : sprinting ? 9.0 : 5.2;

    if (mag > 0.05) {
      const f = forwardIn / Math.max(1, mag);
      const s = strafeIn / Math.max(1, mag);
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      _moveVec.set(-sinY * f + cosY * s, 0, -cosY * f - sinY * s);

      const desiredX = Math.max(-WORLD_PLAYABLE_HALF_X, Math.min(WORLD_PLAYABLE_HALF_X, this.playerX + _moveVec.x * moveSpeed * dt));
      const desiredZ = Math.max(-WORLD_PLAYABLE_HALF_Z, Math.min(WORLD_PLAYABLE_HALF_Z, this.playerZ + _moveVec.z * moveSpeed * dt));

      // Enforce solid wall/door/building/tree/vehicle collision!
      const resolved = resolveCircleCollision(desiredX, desiredZ, 0.45, this.getActiveColliders(true));
      this.playerX = resolved.x;
      this.playerZ = resolved.z;

      const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
      const yawDiff = Math.atan2(Math.sin(targetYaw - this.playerYaw), Math.cos(targetYaw - this.playerYaw));
      this.playerYaw += yawDiff * (1 - Math.exp(-12 * dt));

      this.footstepAccum += moveSpeed * dt;
      if (this.footstepAccum > (sprinting ? 2.1 : 1.75)) {
        this.footstepAccum = 0;
        this.audio.playFootstep(inWater);
      }

      this.timedActionUntil = 0;
      this.playerAction = inWater ? 'swim' : sprinting ? 'run' : 'walk';
    } else if (this.elapsed > this.timedActionUntil) {
      this.playerAction = inWater ? 'swim' : 'idle';
    }

    // Detect if player walked inside any owned house footprint -> lift roof cleanly!
    let foundInsideHouse: string | null = null;
    for (const h of this.houseDataMap.values()) {
      const scale = h.tier === 3 ? 1.22 : h.tier === 2 ? 1.1 : 1.0;
      if (Math.abs(this.playerX - h.x) < 5.3 * scale && Math.abs(this.playerZ - h.z) < 4.3 * scale) {
        foundInsideHouse = h.id;
      }
      const rig = this.houseRigs.get(h.id);
      if (rig) {
        rig.roofGroup.visible = foundInsideHouse !== h.id;
      }
    }
    this.insideHouseId = foundInsideHouse;

    // Detect if player walked inside any enterable Hospital -> lift roof so Reception, Doctor, Beds & Pharmacy are clearly visible!
    let foundInsideHosp: string | null = null;
    for (const hosp of this.hospitalRigs.values()) {
      if (Math.abs(this.playerX - hosp.x) < 8.8 && Math.abs(this.playerZ - hosp.z) < 6.8) {
        foundInsideHosp = hosp.id;
      }
      hosp.roofGroup.visible = foundInsideHosp !== hosp.id;
    }
    this.insideHospitalId = foundInsideHosp;

    // Check if standing on any of the 14 raised Railway Station Platforms (y = 0.72)
    let onStationPlatform = false;
    if (
      (this.playerX >= RAIL_CORRIDOR_CENTER_X - 9.6 && this.playerX <= RAIL_CORRIDOR_CENTER_X - 5.6) ||
      (this.playerX >= RAIL_CORRIDOR_CENTER_X + 5.6 && this.playerX <= RAIL_CORRIDOR_CENTER_X + 15.6)
    ) {
      for (const stn of KERALA_RAILWAY_STATIONS) {
        if (Math.abs(this.playerZ - stn.z) <= stn.platformLength * 0.52) {
          onStationPlatform = true;
          break;
        }
      }
    }

    // Gravity & ground / house / hospital / station platform / ship / glass bridge / water height
    const floorY = this.insideHouseId
      ? 0.48
      : this.insideHospitalId
      ? groundHeightAt(this.playerX, this.playerZ) + 0.34
      : onStationPlatform
      ? 0.73
      : activeShip
      ? activeShip.deckY
      : glassY !== null
      ? glassY + 0.16
      : isOnBridge(this.playerX, this.playerZ)
      ? 0.62
      : inWater
      ? -0.78
      : groundHeightAt(this.playerX, this.playerZ);

    if (this.playerY > floorY || this.playerVy > 0) {
      this.playerVy -= 18 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= floorY) {
        this.playerY = floorY;
        this.playerVy = 0;
      } else {
        this.playerAction = 'jump';
      }
    } else {
      this.playerY += (floorY - this.playerY) * (1 - Math.exp(-14 * dt));
    }

    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    animateHumanRig(this.playerRig, this.playerAction, this.elapsed, mag * moveSpeed, this.activeEmote);

    // Clear route waypoint once arrived
    if (this.navDestination && Math.hypot(this.navDestination.x - this.playerX, this.navDestination.z - this.playerZ) < 8) {
      this.callbacks.onToast(`Arrived at ${this.navDestination.label}!`);
      this.setNavigationTarget(null);
    }
  }

  private updateCamera(dt: number) {
    if (this.mode === 'title') {
      // Atmospheric Live World Camera Tour gliding over Kerala village, paddy fields, river, and square
      const a = this.elapsed * 0.11;
      this.camera.position.set(Math.cos(a) * 52, 22 + Math.sin(a * 1.7) * 4, Math.sin(a) * 54 + 6);
      this.camera.lookAt(0, 3.2, -6);
      return;
    }

    if (this.onTrainId) {
      const train = this.latestTrainStates.find((t) => t.id === this.onTrainId);
      if (train) {
        const coach = train.coaches[this.trainCoachIndex] ?? train.coaches[1];
        if (this.trainInsideView) {
          // Inside Compartment First-Person / Window Panorama View!
          // Positioned cleanly in the upper aisle slightly inward from window seat so interior & Kerala scenery frame cleanly
          const eyeY = coach.y + 2.24;
          const isRightSeat = this.trainSeatIndex !== null && this.trainSeatIndex % 2 === 1;
          const camX = coach.x + (this.trainSeatIndex === null ? 0 : isRightSeat ? 0.14 : -0.14);
          const camZ = this.playerZ - train.direction * 0.15;
          this.camera.position.set(camX, eyeY, camZ);
          const lookAngle = this.camYaw;
          this.camera.lookAt(
            camX + Math.sin(lookAngle) * 20,
            eyeY - 0.14 - this.camPitch * 3.0,
            camZ + Math.cos(lookAngle) * 20
          );
          return;
        }
        // Outside Cinematic Train Camera orbiting the moving locomotive & coaches
        const dist = Math.max(15.5, this.camDistance + 8.5);
        const focusY = coach.y + 2.1;
        _camTarget.set(coach.x, focusY, coach.z);
        const horiz = Math.cos(Math.max(0.28, this.camPitch)) * dist;
        _camDesired.set(
          coach.x + Math.sin(this.camYaw) * horiz,
          focusY + Math.sin(Math.max(0.28, this.camPitch)) * dist + 1.8,
          coach.z + Math.cos(this.camYaw) * horiz
        );
        this.camera.position.lerp(_camDesired, 1 - Math.exp(-12 * dt));
        this.camera.lookAt(_camTarget);
        return;
      }
    }

    if (this.activeVehicle && this.activeVehicle.cockpitView) {
      // Interior cockpit first-person driving view
      const eyeY = this.activeVehicle.y + 1.45;
      this.camera.position.set(
        this.activeVehicle.x + Math.sin(this.activeVehicle.yaw) * 0.3,
        eyeY,
        this.activeVehicle.z + Math.cos(this.activeVehicle.yaw) * 0.3
      );
      this.camera.lookAt(
        this.activeVehicle.x + Math.sin(this.activeVehicle.yaw) * 20,
        eyeY - 0.15,
        this.activeVehicle.z + Math.cos(this.activeVehicle.yaw) * 20
      );
      return;
    }

    const dist = this.activeVehicle ? Math.max(8.5, this.camDistance + 2.2) : this.insideHouseId ? 6.8 : this.camDistance;
    const focusY = this.playerY + (this.activeVehicle ? 1.8 : 1.55);
    _camTarget.set(this.playerX, focusY, this.playerZ);

    const pitch = this.insideHouseId ? Math.max(0.65, this.camPitch) : this.camPitch;
    const horiz = Math.cos(pitch) * dist;
    _camDesired.set(
      this.playerX + Math.sin(this.camYaw) * horiz,
      focusY + Math.sin(pitch) * dist + 0.6,
      this.playerZ + Math.cos(this.camYaw) * horiz
    );

    const minCamY = groundHeightAt(_camDesired.x, _camDesired.z) + 1.2;
    if (_camDesired.y < minCamY) _camDesired.y = minCamY;

    const damp = 1 - Math.exp(-9 * dt);
    this.camera.position.lerp(_camDesired, damp);
    this.camera.lookAt(_camTarget);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.fpsSmooth = this.fpsSmooth * 0.9 + (1 / Math.max(rawDt, 0.001)) * 0.1;

    if (this.mode !== 'paused') {
      this.elapsed += dt;
      this.updateAtmosphere(dt);
      this.updateLivingVillage(dt);
      if (this.mode === 'playing') {
        this.updatePlayerAndVehicle(dt);
        this.audio.updateAmbience(
          dt,
          this.weather,
          this.timeOfDay,
          this.activeVehicle ? this.activeVehicle.speed : null
        );
      }
      this.updateCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);

    // Throttled HUD & multiplayer state broadcasts (<= 8Hz so React never stalls WebGL)
    if (this.mode === 'playing' && now - this.lastHudMs > 125) {
      this.lastHudMs = now;
      const activeTrain = this.onTrainId ? this.latestTrainStates.find((t) => t.id === this.onTrainId) ?? null : null;
      const speedKmh = activeTrain
        ? activeTrain.speedKmh
        : this.activeVehicle
        ? Math.abs(this.activeVehicle.speed) * 3.6
        : 0;
      const district = getDistrictAt(this.playerX, this.playerZ);
      const nearStation = KERALA_RAILWAY_STATIONS.find(
        (s) => Math.abs(this.playerX - s.x) < 26 && Math.abs(this.playerZ - s.z) < 26
      );

      this.callbacks.onHudUpdate({
        x: this.playerX,
        y: this.playerY,
        z: this.playerZ,
        yaw: this.playerYaw,
        speedKmh,
        action: this.playerAction,
        inWater:
          isInWater(this.playerX, this.playerZ) &&
          !this.insideHouseId &&
          !this.insideHospitalId &&
          !this.onShipId &&
          !this.onTrainId,
        insideHouseId: this.insideHouseId,
        insideHospitalId: this.insideHospitalId,
        onShipId: this.onShipId,
        onTrainId: this.onTrainId,
        trainName: activeTrain ? `${activeTrain.number} ${activeTrain.name}` : undefined,
        trainCoachIndex: activeTrain ? this.trainCoachIndex : undefined,
        trainSeatIndex: activeTrain ? this.trainSeatIndex : undefined,
        trainInsideView: activeTrain ? this.trainInsideView : undefined,
        trainCurrentStation: activeTrain?.currentStationName ?? null,
        trainNextStation: activeTrain?.nextStationName,
        trainEtaSec: activeTrain?.etaSec,
        trainDoorsOpen: activeTrain?.doorsOpen,
        trainPhase: activeTrain?.phase,
        nearStationId: nearStation?.id ?? null,
        stationAnnouncement: this.activeAnnouncement,
        trainsSummary: this.latestTrainStates.map((t) => ({
          id: t.id,
          number: t.number,
          name: t.name,
          x: t.x,
          z: t.z,
          yaw: t.yaw,
          speedKmh: t.speedKmh,
          phase: t.phase,
          doorsOpen: t.doorsOpen,
          currentStationName: t.currentStationName,
          nextStationName: t.nextStationName,
          etaSec: t.etaSec,
        })),
        activeVehicle: this.activeVehicle ? { ...this.activeVehicle } : null,
        nearestInteractable: this.getNearestInteractable(),
        timeOfDay: this.timeOfDay,
        weather: this.weather,
        season: this.season,
        districtId: district.id,
        districtName: district.name,
        locationName: activeTrain
          ? `${activeTrain.name} · Next: ${activeTrain.nextStationName}`
          : nearStation
          ? `${nearStation.name} (${nearStation.code})`
          : findNearestLocationName(this.playerX, this.playerZ),
        fps: Math.round(this.fpsSmooth),
      });

      this.callbacks.onPlayerBroadcast({
        x: this.playerX,
        y: this.playerY,
        z: this.playerZ,
        yaw: this.playerYaw,
        action: this.playerAction,
        districtId: district.id,
        vehicleSpecId: this.activeVehicle?.specId ?? null,
        vehicleColor: this.activeVehicle?.paintColor,
        passengerOfPlayerId: this.passengerTargetId,
        seatIndex: this.passengerTargetId ? this.passengerSeatIndex : undefined,
        trainId: this.onTrainId,
        trainCoachIndex: this.onTrainId ? this.trainCoachIndex : undefined,
        trainSeatIndex: this.onTrainId ? this.trainSeatIndex : undefined,
      });
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);

    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}
