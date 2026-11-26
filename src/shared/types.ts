export type Gender = 'male' | 'female';

export type WeatherType = 'sunny' | 'cloudy' | 'rain' | 'monsoon';
export type SeasonType = 'summer' | 'monsoon' | 'harvest' | 'winter';

export type DistrictId =
  | 'thiruvananthapuram'
  | 'kollam'
  | 'pathanamthitta'
  | 'alappuzha'
  | 'kottayam'
  | 'idukki'
  | 'ernakulam'
  | 'thrissur'
  | 'palakkad'
  | 'malappuram'
  | 'kozhikode'
  | 'wayanad'
  | 'kannur'
  | 'kasaragod';

export type PlayerActionState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'sit'
  | 'swim'
  | 'climb'
  | 'farm'
  | 'eat'
  | 'sleep'
  | 'drive'
  | 'passenger'
  | 'train_ride'
  | 'fish'
  | 'cut_grass'
  | 'build'
  | 'refuel'
  | 'heal';

export type EmoteType = 'wave' | 'namaste' | 'dance' | 'cheer' | 'clap';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type OutfitStyle =
  | 'mundu_shirt'
  | 'kasavu_saree'
  | 'kurta'
  | 'casual'
  | 'farmer'
  | 'shirt_trousers'
  | 'tshirt_jeans'
  | 'jacket_jeans';

export interface CharacterAppearance {
  gender: Gender;
  skinTone: string;
  hairStyle: 'short' | 'long' | 'bun' | 'curly' | 'ponytail';
  hairColor: string;
  outfitStyle: OutfitStyle;
  shirtColor: string;
  bottomColor: string;
  jacketColor?: string;
  shoeColor?: string;
  hat?: 'none' | 'cap' | 'sunhat';
  glasses?: 'none' | 'sunglasses';
  watch?: boolean;
  avatarBadge: string;
}

export interface PlayerVitals {
  health: number;    // 0-100 (100 = healthy)
  hunger: number;    // 0-100 (100 = full)
  energy: number;    // 0-100
  sleep: number;     // 0-100 (100 = well rested)
  hydration: number; // 0-100
}

export interface InventoryItem {
  id: string;
  name: string;
  category:
    | 'food'
    | 'drink'
    | 'seed'
    | 'crop'
    | 'material'
    | 'furniture'
    | 'tool'
    | 'clothing'
    | 'fish'
    | 'medicine';
  quantity: number;
  price: number;
  hungerRestore?: number;
  energyRestore?: number;
  hydrationRestore?: number;
  healthRestore?: number;
  description?: string;
}

export type VehicleCategory =
  | 'car'
  | 'bike'
  | 'scooter'
  | 'bicycle'
  | 'bus'
  | 'tractor'
  | 'construction'
  | 'commercial'
  | 'auto'
  | 'boat';

export interface VehicleSpec {
  id: string;
  name: string;
  category: VehicleCategory;
  archetype:
    | 'sedan'
    | 'suv'
    | 'hatchback'
    | 'bike'
    | 'scooter'
    | 'bicycle'
    | 'bus'
    | 'tractor'
    | 'harvester'
    | 'excavator'
    | 'bulldozer'
    | 'lorry'
    | 'pickup'
    | 'van'
    | 'auto'
    | 'boat'
    | 'houseboat'
    | 'ship';
  price: number;
  topSpeed: number; // m/s
  acceleration: number;
  handling: number;
  seats: number;
  fuelCapacity: number; // 0 for bicycle
  fuelConsumption: number; // per second at full throttle
  offRoadCapable?: boolean;
  defaultColor: string;
  accentColor: string;
  description: string;
}

export interface OwnedVehicle {
  specId: string;
  paintColor: string;
  fuel: number;
  health?: number; // 0-100 mechanical condition
  parkedPos: Vec3;
  parkedYaw: number;
}

export interface ActiveVehicleState {
  specId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  fuel: number;
  condition: number; // 0-100
  headlights: boolean;
  doorsOpen: boolean;
  indicator: 'none' | 'left' | 'right' | 'hazard';
  paintColor: string;
  cockpitView: boolean;
  passengers: string[];
  isPassenger?: boolean;
  driverPlayerId?: string;
  seatIndex?: number;
}

export interface SolidCollider {
  id: string;
  kind: 'box' | 'circle' | 'obb';
  label?: string;
  // For 'box'
  minX?: number;
  maxX?: number;
  minZ?: number;
  maxZ?: number;
  // For 'circle' or 'obb' center
  cx?: number;
  cz?: number;
  radius?: number;
  // For 'obb' (Oriented Bounding Box: cars, buses, trains, ships)
  halfW?: number;
  halfL?: number;
  yaw?: number;
  // Dynamic gate/door colliders can open
  doorId?: string;
  active?: boolean;
  category?: 'building' | 'wall' | 'tree' | 'furniture' | 'vehicle' | 'train' | 'gate' | 'npc' | 'ship';
}

export interface RailwayStationSpec {
  id: string;
  code: string;
  name: string;
  districtId: DistrictId;
  x: number;
  z: number;
  platformLength: number;
  ticketBaseFare: number;
}

export interface LevelCrossingSpec {
  id: string;
  name: string;
  districtId: DistrictId;
  x: number;
  z: number;
  roadHalfWidth: number;
}

export interface TrainTicket {
  id: string;
  trainId: string;
  trainName: string;
  fromStationId: string;
  fromStationName: string;
  toStationId: string;
  toStationName: string;
  fare: number;
  coachIndex: number;
  seatNumber: number;
  purchasedAt: number;
  used?: boolean;
}

export interface TrainCoachPose {
  coachIndex: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  length: number;
  width: number;
}

export interface TrainRuntimeState {
  id: string;
  number: string;
  name: string;
  type: 'express' | 'passenger';
  direction: 1 | -1;
  trackX: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  speedKmh: number;
  phase: 'running' | 'braking' | 'boarding' | 'departing';
  doorsOpen: boolean;
  headlightOn: boolean;
  currentStationId: string | null;
  currentStationName: string | null;
  nextStationId: string;
  nextStationName: string;
  etaSec: number;
  stopRemainingSec: number;
  coaches: TrainCoachPose[];
}

export interface TravelGroupState {
  id: string;
  name: string;
  leaderId: string;
  leaderUsername: string;
  memberIds: string[];
  memberUsernames: string[];
  destination: {
    label: string;
    x: number;
    z: number;
    districtId?: DistrictId;
    stationId?: string;
    transportMode: 'car' | 'bike' | 'bus' | 'train' | 'boat' | 'ship';
  } | null;
  createdAt: number;
}

export interface FavoriteDestination {
  id: string;
  label: string;
  x: number;
  z: number;
  districtId: DistrictId;
  kind?: 'district' | 'landmark' | 'station' | 'custom';
  transportMode?: 'car' | 'bike' | 'bus' | 'train' | 'boat' | 'ship';
}

export interface TouristSpot {
  id: string;
  districtId: DistrictId;
  name: string;
  kind:
    | 'beach'
    | 'hill'
    | 'waterfall'
    | 'backwater'
    | 'fort'
    | 'temple'
    | 'dam'
    | 'park'
    | 'glass_bridge'
    | 'harbour'
    | 'cave'
    | 'wildlife'
    | 'heritage';
  x: number;
  z: number;
  description: string;
}

export interface DistrictSpec {
  id: DistrictId;
  name: string;
  malayalamTag: string;
  region: 'South Kerala' | 'Central Kerala' | 'High Ranges' | 'North Malabar';
  biome: 'coastal' | 'backwater' | 'highland' | 'heritage' | 'forest';
  cx: number;
  cz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  accentColor: string;
  tagline: string;
  spots: TouristSpot[];
}

export interface HospitalFacility {
  id: string;
  name: string;
  districtId: DistrictId;
  x: number;
  z: number;
  doorOpen: boolean;
}

export interface PetrolStationSpec {
  id: string;
  name: string;
  districtId: DistrictId;
  x: number;
  z: number;
}

export interface HarbourSpec {
  id: string;
  name: string;
  districtId: DistrictId;
  x: number;
  z: number;
  vesselType: 'ship' | 'houseboat' | 'fishing_boat' | 'tourist_boat';
  vesselName: string;
}

export interface GlassBridgeSpec {
  id: string;
  name: string;
  districtId: DistrictId;
  x: number;
  z: number;
  deckY: number;
  length: number;
  kind: 'glass_bridge' | 'suspension_bridge' | 'skywalk';
}

export interface HouseFurnitureItem {
  id: string;
  type: 'bed' | 'sofa' | 'chair' | 'table' | 'tv' | 'computer' | 'stove' | 'fridge' | 'storage' | 'lamp' | 'plant';
  room: 'living' | 'bedroom' | 'kitchen' | 'bathroom';
  label: string;
  installed: boolean;
}

export interface HouseData {
  id: string;
  name: string;
  ownerUsername: string;
  x: number;
  z: number;
  tier: 1 | 2 | 3;
  wallColor: string;
  roofColor: string;
  doorOpen: boolean;
  pinnedOnMap: boolean;
  furniture: HouseFurnitureItem[];
  storage: InventoryItem[];
}

export interface LandPlot {
  id: string;
  name: string;
  x: number;
  z: number;
  price: number;
  owned: boolean;
  hasHouse: boolean;
}

export type CropId =
  | 'rice'
  | 'tapioca'
  | 'okra'
  | 'chili'
  | 'tomato'
  | 'banana'
  | 'mango'
  | 'coconut'
  | 'pepper'
  | 'jackfruit';

export interface CropSpec {
  id: CropId;
  name: string;
  kind: 'paddy' | 'vegetable' | 'fruit' | 'tree';
  seedPrice: number;
  sellPrice: number;
  growSeconds: number;
  yieldCount: number;
  color: string;
}

export interface FarmPlot {
  id: string;
  name: string;
  x: number;
  z: number;
  owned: boolean;
  price: number;
  soilPrepared: boolean;
  cropId: CropId | null;
  growth: number; // 0 to 1
  watered: number; // 0 to 1
  isTreePlot?: boolean;
}

export type ShopType =
  | 'grocery'
  | 'vegetable'
  | 'fruit'
  | 'clothing'
  | 'restaurant'
  | 'tea_shop'
  | 'dealership'
  | 'construction'
  | 'furniture';

export interface ShopCatalogItem {
  id: string;
  name: string;
  shopType: ShopType;
  category: InventoryItem['category'];
  price: number;
  hungerRestore?: number;
  energyRestore?: number;
  hydrationRestore?: number;
  healthRestore?: number;
  description: string;
}

export interface ShopLocation {
  id: string;
  name: string;
  type: ShopType;
  districtId?: DistrictId;
  x: number;
  z: number;
  buyPrice: number;
  description: string;
}

export interface PlayerBusiness {
  shopId: string;
  shopType: ShopType;
  name: string;
  stock: number;
  maxStock: number;
  priceMultiplier: number; // 0.8 to 1.5
  pendingEarnings: number;
  totalEarned: number;
  open: boolean;
}

export interface MapPin {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
  category: 'custom' | 'house' | 'favorite';
}

export interface VillageLocation {
  id: string;
  name: string;
  districtId?: DistrictId;
  category:
    | 'house'
    | 'shop'
    | 'petrol'
    | 'hospital'
    | 'school'
    | 'farm'
    | 'transport'
    | 'nature'
    | 'landmark'
    | 'friends'
    | 'park'
    | 'harbour';
  x: number;
  z: number;
  description: string;
}

export interface PhotoCapture {
  id: string;
  title: string;
  locationName: string;
  timestamp: number;
  dataUrl: string;
}

export type VoiceMode = 'proximity' | 'vehicle' | 'group';

export interface VoiceStateSnapshot {
  enabled: boolean;
  muted: boolean;
  pushToTalk: boolean;
  pttPressed: boolean;
  speakerVolume: number; // 0..1
  mode: VoiceMode;
  groupName: string;
  speaking: boolean;
  activePeers: Array<{ playerId: string; username: string; gain: number; distance: number }>;
  error: string | null;
}

export interface GameSettings {
  graphicsQuality: 'low' | 'medium' | 'high';
  shadows: boolean;
  masterVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  muted: boolean;
  cameraSensitivity: number;
  touchControls: 'auto' | 'on' | 'off';
  showUsernames: boolean;
  daySpeed: number; // 0 = paused time, 1 = normal, 3 = fast
}

export interface PlayerSaveData {
  id: string;
  username: string;
  appearance: CharacterAppearance;
  money: number;
  vitals: PlayerVitals;
  position: Vec3;
  yaw: number;
  currentDistrictId?: DistrictId;
  discoveredSpots?: string[];
  inventory: InventoryItem[];
  ownedVehicles: OwnedVehicle[];
  houses: HouseData[];
  landPlots: LandPlot[];
  farms: FarmPlot[];
  businesses: PlayerBusiness[];
  friends: string[];
  pins: MapPin[];
  favorites: string[];
  favoriteDestinations?: FavoriteDestination[];
  trainTickets?: TrainTicket[];
  photos: PhotoCapture[];
  settings: GameSettings;
}

export interface RemotePlayerState {
  id: string;
  username: string;
  appearance: CharacterAppearance;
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
  speaking?: boolean;
  voiceGroup?: string | null;
  emote: EmoteType | null;
  emoteUntil?: number;
  houseX: number;
  houseZ: number;
  online: boolean;
}

export interface ChatMessage {
  id: string;
  channel: 'nearby' | 'global' | 'private' | 'group';
  senderId: string;
  senderName: string;
  recipientName?: string;
  groupName?: string;
  text: string;
  timestamp: number;
}

export interface InteractableTarget {
  id: string;
  kind:
    | 'house_door'
    | 'house_bed'
    | 'house_stove'
    | 'house_sofa'
    | 'house_tv'
    | 'house_computer'
    | 'hospital_door'
    | 'hospital_reception'
    | 'hospital_doctor'
    | 'hospital_bed'
    | 'hospital_pharmacy'
    | 'station_ticket'
    | 'station_waiting'
    | 'train_board'
    | 'vehicle'
    | 'remote_vehicle'
    | 'shop'
    | 'farm'
    | 'tree'
    | 'petrol'
    | 'petrol_shop'
    | 'petrol_service'
    | 'ship_board'
    | 'glass_bridge'
    | 'district_board'
    | 'wardrobe'
    | 'fishing'
    | 'npc'
    | 'grass'
    | 'playground'
    | 'festival';
  label: string;
  hintKey: 'E' | 'F';
  x: number;
  y: number;
  z: number;
  refId?: string;
}

export interface TrainMapSummary {
  id: string;
  number: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  speedKmh: number;
  phase: TrainRuntimeState['phase'];
  doorsOpen: boolean;
  currentStationName: string | null;
  nextStationName: string;
  etaSec: number;
}

export interface HudSnapshot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speedKmh: number;
  action: PlayerActionState;
  inWater: boolean;
  insideHouseId: string | null;
  insideHospitalId: string | null;
  onShipId: string | null;
  onTrainId: string | null;
  trainName?: string;
  trainCoachIndex?: number;
  trainSeatIndex?: number | null;
  trainInsideView?: boolean;
  trainCurrentStation?: string | null;
  trainNextStation?: string;
  trainEtaSec?: number;
  trainDoorsOpen?: boolean;
  trainPhase?: TrainRuntimeState['phase'];
  nearStationId?: string | null;
  stationAnnouncement?: string | null;
  trainsSummary?: TrainMapSummary[];
  activeVehicle: ActiveVehicleState | null;
  nearestInteractable: InteractableTarget | null;
  timeOfDay: number; // 0..24
  weather: WeatherType;
  season: SeasonType;
  districtId: DistrictId;
  districtName: string;
  locationName: string;
  fps: number;
}
