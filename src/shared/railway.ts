import type {
  LevelCrossingSpec,
  RailwayStationSpec,
  SolidCollider,
  TrainCoachPose,
  TrainRuntimeState,
} from './types';

/**
 * KERALA DOUBLE-TRACK BROAD-GAUGE RAILWAY CORRIDOR
 * - Track 1 (Down / Southbound — Kasaragod -> Thiruvananthapuram): x = 86
 * - Track 2 (Up / Northbound — Thiruvananthapuram -> Kasaragod):  x = 93
 * - Corridor Centerline: x = 89.5
 * - Spans z = -585 .. +585, connecting ALL 14 Kerala Districts with 14 enterable stations,
 *   7 animated highway level crossings, 2 scenic railway tunnels, and 1 steel-truss river bridge.
 */
export const RAIL_TRACK_SOUTH_X = 86;
export const RAIL_TRACK_NORTH_X = 93;
export const RAIL_CORRIDOR_CENTER_X = 89.5;
export const RAIL_MIN_Z = -585;
export const RAIL_MAX_Z = 585;

export const COACH_LENGTH = 11.4;
export const COACH_WIDTH = 3.1;
export const COACH_GAP = 1.0;
export const COACH_SPACING = COACH_LENGTH + COACH_GAP; // 12.4m center-to-center

export interface TrainSpec {
  id: string;
  number: string;
  name: string;
  type: 'express' | 'passenger';
  direction: 1 | -1; // +1 Southbound on x=86, -1 Northbound on x=93
  trackX: number;
  cruiseSpeed: number; // m/s
  stopDurationSec: number;
  coachCount: number; // passenger coaches behind locomotive
  primaryColor: string;
  stripeColor: string;
  phaseOffsetSec: number;
}

export interface RailTunnelSpec {
  id: string;
  name: string;
  z: number;
  length: number;
}

/**
 * All 14 Kerala District Railway Stations (ordered North -> South)
 * Every station sits cleanly outside the 7 E-W highways (-560, -370, -185, 0, +185, +370, +560)
 * and clear of the central backwater river (z ≈ -38).
 */
export const KERALA_RAILWAY_STATIONS: RailwayStationSpec[] = [
  { id: 'stn_kasaragod', code: 'KGQ', name: 'Kasaragod Junction', districtId: 'kasaragod', x: RAIL_CORRIDOR_CENTER_X, z: -522, platformLength: 32, ticketBaseFare: 45 },
  { id: 'stn_kannur', code: 'CAN', name: 'Kannur Main', districtId: 'kannur', x: RAIL_CORRIDOR_CENTER_X, z: -445, platformLength: 32, ticketBaseFare: 45 },
  { id: 'stn_wayanad', code: 'WYD', name: 'Wayanad Kalpetta Rd', districtId: 'wayanad', x: RAIL_CORRIDOR_CENTER_X, z: -315, platformLength: 30, ticketBaseFare: 45 },
  { id: 'stn_kozhikode', code: 'CLT', name: 'Kozhikode Central', districtId: 'kozhikode', x: RAIL_CORRIDOR_CENTER_X, z: -242, platformLength: 34, ticketBaseFare: 45 },
  { id: 'stn_malappuram', code: 'MLP', name: 'Malappuram Nilambur Rd', districtId: 'malappuram', x: RAIL_CORRIDOR_CENTER_X, z: -138, platformLength: 30, ticketBaseFare: 40 },
  { id: 'stn_palakkad', code: 'PGT', name: 'Palakkad Junction', districtId: 'palakkad', x: RAIL_CORRIDOR_CENTER_X, z: -86, platformLength: 32, ticketBaseFare: 40 },
  { id: 'stn_thrissur', code: 'TCR', name: 'Thrissur Nadverse Central', districtId: 'thrissur', x: RAIL_CORRIDOR_CENTER_X, z: 28, platformLength: 36, ticketBaseFare: 40 },
  { id: 'stn_ernakulam', code: 'ERS', name: 'Ernakulam Kochi Jn', districtId: 'ernakulam', x: RAIL_CORRIDOR_CENTER_X, z: 82, platformLength: 36, ticketBaseFare: 45 },
  { id: 'stn_idukki', code: 'IDK', name: 'Idukki Munnar Foothills', districtId: 'idukki', x: RAIL_CORRIDOR_CENTER_X, z: 140, platformLength: 30, ticketBaseFare: 45 },
  { id: 'stn_kottayam', code: 'KTYM', name: 'Kottayam Station', districtId: 'kottayam', x: RAIL_CORRIDOR_CENTER_X, z: 230, platformLength: 32, ticketBaseFare: 45 },
  { id: 'stn_alappuzha', code: 'ALLP', name: 'Alappuzha Backwater Stn', districtId: 'alappuzha', x: RAIL_CORRIDOR_CENTER_X, z: 286, platformLength: 32, ticketBaseFare: 45 },
  { id: 'stn_pathanamthitta', code: 'PTM', name: 'Pathanamthitta Chengannur', districtId: 'pathanamthitta', x: RAIL_CORRIDOR_CENTER_X, z: 334, platformLength: 30, ticketBaseFare: 45 },
  { id: 'stn_kollam', code: 'QLN', name: 'Kollam Junction', districtId: 'kollam', x: RAIL_CORRIDOR_CENTER_X, z: 430, platformLength: 34, ticketBaseFare: 45 },
  { id: 'stn_tvm', code: 'TVC', name: 'Thiruvananthapuram Central', districtId: 'thiruvananthapuram', x: RAIL_CORRIDOR_CENTER_X, z: 518, platformLength: 36, ticketBaseFare: 50 },
];

/**
 * 7 Automated Railway Level Crossings at every East-West Kerala Highway intersection
 */
export const KERALA_LEVEL_CROSSINGS: LevelCrossingSpec[] = [
  { id: 'lc_kasaragod', name: 'Kasaragod NH Level Crossing', districtId: 'kasaragod', x: RAIL_CORRIDOR_CENTER_X, z: -560, roadHalfWidth: 7.0 },
  { id: 'lc_kannur', name: 'Kannur-Wayanad Level Crossing', districtId: 'kannur', x: RAIL_CORRIDOR_CENTER_X, z: -370, roadHalfWidth: 7.0 },
  { id: 'lc_malappuram', name: 'Malappuram Highway Crossing', districtId: 'malappuram', x: RAIL_CORRIDOR_CENTER_X, z: -185, roadHalfWidth: 7.0 },
  { id: 'lc_thrissur', name: 'Thrissur Nadverse Main Crossing', districtId: 'thrissur', x: RAIL_CORRIDOR_CENTER_X, z: 0, roadHalfWidth: 7.0 },
  { id: 'lc_kottayam', name: 'Kottayam-Idukki Highway Crossing', districtId: 'kottayam', x: RAIL_CORRIDOR_CENTER_X, z: 185, roadHalfWidth: 7.0 },
  { id: 'lc_kollam', name: 'Kollam-Pathanamthitta Crossing', districtId: 'kollam', x: RAIL_CORRIDOR_CENTER_X, z: 370, roadHalfWidth: 7.0 },
  { id: 'lc_tvm', name: 'Thiruvananthapuram Capital Crossing', districtId: 'thiruvananthapuram', x: RAIL_CORRIDOR_CENTER_X, z: 560, roadHalfWidth: 7.0 },
];

/**
 * Scenic Double-Track Railway Tunnels
 */
export const KERALA_RAIL_TUNNELS: RailTunnelSpec[] = [
  { id: 'rail_tun_north', name: 'Malabar Laterite Rail Tunnel', z: -484, length: 24 },
  { id: 'rail_tun_south', name: 'Varkala Red Cliff Rail Tunnel', z: 474, length: 24 },
];

/**
 * Two Live Synchronized Trains traversing all 14 Kerala Districts continuously
 */
export const KERALA_TRAINS: TrainSpec[] = [
  {
    id: 'train_malabar_express',
    number: '16629',
    name: 'Malabar Express',
    type: 'express',
    direction: 1,
    trackX: RAIL_TRACK_SOUTH_X,
    cruiseSpeed: 22,
    stopDurationSec: 12,
    coachCount: 3,
    primaryColor: '#1d4ed8',
    stripeColor: '#facc15',
    phaseOffsetSec: 0,
  },
  {
    id: 'train_vande_kerala',
    number: '56301',
    name: 'Vande Kerala Passenger',
    type: 'passenger',
    direction: -1,
    trackX: RAIL_TRACK_NORTH_X,
    cruiseSpeed: 19,
    stopDurationSec: 12,
    coachCount: 2,
    primaryColor: '#0f766e',
    stripeColor: '#f59e0b',
    phaseOffsetSec: 52,
  },
];

interface TimelineSegment {
  kind: 'stop' | 'travel';
  startSec: number;
  endSec: number;
  startZ: number;
  endZ: number;
  stationId: string | null;
  stationName: string | null;
  nextStationId: string;
  nextStationName: string;
  wrapReset?: boolean;
}

const timelineCache = new Map<string, { segments: TimelineSegment[]; totalSec: number }>();

function buildTrainTimeline(spec: TrainSpec): { segments: TimelineSegment[]; totalSec: number } {
  const cached = timelineCache.get(spec.id);
  if (cached) return cached;

  const stops =
    spec.direction === 1
      ? [...KERALA_RAILWAY_STATIONS]
      : [...KERALA_RAILWAY_STATIONS].reverse();

  const segments: TimelineSegment[] = [];
  let t = 0;

  for (let i = 0; i < stops.length; i++) {
    const curr = stops[i];
    const next = stops[(i + 1) % stops.length];

    // 1. Stop at current station (doors open for boarding & alighting)
    segments.push({
      kind: 'stop',
      startSec: t,
      endSec: t + spec.stopDurationSec,
      startZ: curr.z,
      endZ: curr.z,
      stationId: curr.id,
      stationName: curr.name,
      nextStationId: next.id,
      nextStationName: next.name,
    });
    t += spec.stopDurationSec;

    // 2. Travel to next station (or wrap cleanly past northern/southern terminal portals)
    if (i < stops.length - 1) {
      const dist = Math.abs(next.z - curr.z);
      // Include gentle accel/decel time padding so speed transitions smoothly
      const travelSec = Math.max(5.5, dist / (spec.cruiseSpeed * 0.84));
      segments.push({
        kind: 'travel',
        startSec: t,
        endSec: t + travelSec,
        startZ: curr.z,
        endZ: next.z,
        stationId: null,
        stationName: null,
        nextStationId: next.id,
        nextStationName: next.name,
      });
      t += travelSec;
    } else {
      // Loop off terminal end -> re-enter from opposite terminal end smoothly
      const outEndZ = spec.direction === 1 ? RAIL_MAX_Z + 18 : RAIL_MIN_Z - 18;
      const inStartZ = spec.direction === 1 ? RAIL_MIN_Z - 18 : RAIL_MAX_Z + 18;
      const outDist = Math.abs(outEndZ - curr.z);
      const inDist = Math.abs(next.z - inStartZ);
      const outSec = Math.max(4, outDist / spec.cruiseSpeed);
      const inSec = Math.max(4, inDist / spec.cruiseSpeed);

      segments.push({
        kind: 'travel',
        startSec: t,
        endSec: t + outSec,
        startZ: curr.z,
        endZ: outEndZ,
        stationId: null,
        stationName: null,
        nextStationId: next.id,
        nextStationName: next.name,
      });
      t += outSec;

      segments.push({
        kind: 'travel',
        startSec: t,
        endSec: t + inSec,
        startZ: inStartZ,
        endZ: next.z,
        stationId: null,
        stationName: null,
        nextStationId: next.id,
        nextStationName: next.name,
        wrapReset: true,
      });
      t += inSec;
    }
  }

  const built = { segments, totalSec: t };
  timelineCache.set(spec.id, built);
  return built;
}

/**
 * Deterministic S-curve interpolation for realistic train acceleration & braking.
 */
function smoothStep01(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
}

function smoothStepDeriv(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return 6 * c * (1 - c);
}

/**
 * Computes the EXACT server-authoritative position, speed, phase, doors, and coach poses
 * of a Kerala train at any epoch timestamp (ms). Guarantees 100% multiplayer sync!
 */
export function computeTrainRuntimeState(spec: TrainSpec, worldTimeMs: number): TrainRuntimeState {
  const { segments, totalSec } = buildTrainTimeline(spec);
  const rawSec = worldTimeMs / 1000 + spec.phaseOffsetSec;
  const cycleSec = ((rawSec % totalSec) + totalSec) % totalSec;

  let active = segments[0];
  for (const seg of segments) {
    if (cycleSec >= seg.startSec && cycleSec < seg.endSec) {
      active = seg;
      break;
    }
  }

  let leadZ = active.startZ;
  let speed = 0;
  let phase: TrainRuntimeState['phase'] = 'running';
  let doorsOpen = false;
  let stopRemainingSec = 0;
  let etaSec = 0;

  if (active.kind === 'stop') {
    leadZ = active.startZ;
    speed = 0;
    phase = 'boarding';
    stopRemainingSec = Math.max(0, active.endSec - cycleSec);
    // Keep doors open during station halt except final 1.2s warning before departure
    doorsOpen = stopRemainingSec > 1.2;
    etaSec = 0;
  } else {
    const dur = Math.max(0.1, active.endSec - active.startSec);
    const u = (cycleSec - active.startSec) / dur;
    const eased = smoothStep01(u);
    const deltaZ = active.endZ - active.startZ;
    leadZ = active.startZ + deltaZ * eased;
    speed = Math.abs((deltaZ / dur) * smoothStepDeriv(u));
    etaSec = Math.max(0, active.endSec - cycleSec);
    if (u < 0.16) phase = 'departing';
    else if (u > 0.8) phase = 'braking';
    else phase = 'running';
    doorsOpen = false;
  }

  const yaw = spec.direction === 1 ? 0 : Math.PI;
  const coaches: TrainCoachPose[] = [];
  // Coach 0 = Locomotive at front; Coaches 1..N trail behind along -direction
  for (let i = 0; i <= spec.coachCount; i++) {
    coaches.push({
      coachIndex: i,
      x: spec.trackX,
      y: 0.22,
      z: leadZ - spec.direction * i * COACH_SPACING,
      yaw,
      length: COACH_LENGTH,
      width: COACH_WIDTH,
    });
  }

  return {
    id: spec.id,
    number: spec.number,
    name: spec.name,
    type: spec.type,
    direction: spec.direction,
    trackX: spec.trackX,
    x: spec.trackX,
    y: 0.22,
    z: leadZ,
    yaw,
    speed,
    speedKmh: Math.round(speed * 3.6),
    phase,
    doorsOpen,
    headlightOn: true,
    currentStationId: active.stationId,
    currentStationName: active.stationName,
    nextStationId: active.nextStationId,
    nextStationName: active.nextStationName,
    etaSec: Math.round(etaSec),
    stopRemainingSec: Math.round(stopRemainingSec),
    coaches,
  };
}

export function computeAllTrainsState(worldTimeMs: number): TrainRuntimeState[] {
  return KERALA_TRAINS.map((spec) => computeTrainRuntimeState(spec, worldTimeMs));
}

export interface LevelCrossingRuntimeState {
  id: string;
  closed: boolean;
  warningLights: boolean;
  gateAngle: number; // 0 = fully closed (horizontal across road), Math.PI * 0.46 = fully open (raised)
  nearestTrainDist: number;
  gateColliders: SolidCollider[];
}

/**
 * Pure Level Crossing Gate Controller:
 * - Closes barriers smoothly when ANY train approaches within 92m (or while train occupies crossing)
 * - Activates solid physical gate colliders when closed so player cars & ambient traffic MUST STOP!
 */
export function computeLevelCrossingState(
  crossing: LevelCrossingSpec,
  trains: TrainRuntimeState[]
): LevelCrossingRuntimeState {
  let nearestDist = Infinity;
  let trainNear = false;

  for (const train of trains) {
    // Check whole train span from locomotive front to tail coach rear
    for (const coach of train.coaches) {
      const d = Math.abs(coach.z - crossing.z);
      if (d < nearestDist) nearestDist = d;
      if (d < 86) {
        trainNear = true;
      }
    }
  }

  // Smooth transition zone between 64m (fully closed) and 90m (fully open)
  const closedRatio = Math.max(0, Math.min(1, (90 - nearestDist) / 26));
  const closed = trainNear && closedRatio > 0.35;
  const gateAngle = (1 - closedRatio) * (Math.PI * 0.45);
  const warningLights = nearestDist < 95;

  const gateColliders: SolidCollider[] = [];
  if (closed) {
    // Solid West barrier across East-West highway at x = 81.2
    gateColliders.push({
      id: `${crossing.id}_gate_west`,
      kind: 'box',
      category: 'gate',
      label: `${crossing.name} Closed Barrier`,
      minX: 80.7,
      maxX: 81.9,
      minZ: crossing.z - crossing.roadHalfWidth - 0.4,
      maxZ: crossing.z + crossing.roadHalfWidth + 0.4,
      active: true,
    });
    // Solid East barrier across East-West highway at x = 97.8
    gateColliders.push({
      id: `${crossing.id}_gate_east`,
      kind: 'box',
      category: 'gate',
      label: `${crossing.name} Closed Barrier`,
      minX: 97.1,
      maxX: 98.3,
      minZ: crossing.z - crossing.roadHalfWidth - 0.4,
      maxZ: crossing.z + crossing.roadHalfWidth + 0.4,
      active: true,
    });
  }

  return {
    id: crossing.id,
    closed,
    warningLights,
    gateAngle,
    nearestTrainDist: nearestDist,
    gateColliders,
  };
}

/**
 * Pure Railway Signal Aspect logic:
 * - RED when a train is occupying or within 38m of the signal block
 * - AMBER when a train is approaching within 110m
 * - GREEN when track block ahead is clear
 */
export function computeRailSignalAspect(
  signalZ: number,
  trackX: number,
  trains: TrainRuntimeState[]
): 'red' | 'amber' | 'green' {
  for (const t of trains) {
    if (Math.abs(t.trackX - trackX) > 2.5) continue;
    for (const c of t.coaches) {
      const dist = Math.abs(c.z - signalZ);
      if (dist < 38) return 'red';
      if (dist < 110) return 'amber';
    }
  }
  return 'green';
}

/**
 * Returns solid 3D OBB colliders for EVERY locomotive & coach of every live train.
 * Guarantees cars, buses, bikes, and players NEVER pass through a train!
 */
export function getTrainSolidColliders(
  trains: TrainRuntimeState[],
  ignoreTrainId?: string | null
): SolidCollider[] {
  const colliders: SolidCollider[] = [];
  for (const t of trains) {
    if (ignoreTrainId && t.id === ignoreTrainId) continue;
    for (const c of t.coaches) {
      colliders.push({
        id: `col_${t.id}_c${c.coachIndex}`,
        kind: 'obb',
        category: 'train',
        label: `${t.name} ${c.coachIndex === 0 ? 'Locomotive' : `Coach ${c.coachIndex}`}`,
        cx: c.x,
        cz: c.z,
        halfW: c.width * 0.5 + 0.12,
        halfL: c.length * 0.5 + 0.15,
        yaw: c.yaw,
        active: true,
      });
    }
  }
  return colliders;
}

/**
 * Seat coordinates inside each walkable passenger coach (6 window seats + wide central corridor).
 * Seat indices 0..5: Left side (seats 0, 2, 4) & Right side (seats 1, 3, 5) facing windows/forward.
 */
export function getCoachSeatLocalOffset(seatIndex: number): { lx: number; ly: number; lz: number; faceYawOffset: number } {
  const clamped = ((seatIndex % 6) + 6) % 6;
  const row = Math.floor(clamped / 2); // 0, 1, 2
  const isRight = clamped % 2 === 1;
  return {
    lx: isRight ? 0.92 : -0.92,
    ly: 0.72,
    lz: -3.2 + row * 3.2,
    faceYawOffset: isRight ? -Math.PI * 0.42 : Math.PI * 0.42, // Slight angle toward panoramic window!
  };
}

/**
 * Computes world coordinates for a player riding inside a train coach (either seated or walking the corridor).
 */
export function getPlayerWorldPoseOnTrain(
  train: TrainRuntimeState,
  coachIndex: number,
  seatIndex: number | null,
  corridorLocalZ: number
): { x: number; y: number; z: number; yaw: number } {
  const coach = train.coaches[Math.max(1, Math.min(train.coaches.length - 1, coachIndex))] ?? train.coaches[1];
  const cosY = Math.cos(coach.yaw);
  const sinY = Math.sin(coach.yaw);

  if (seatIndex !== null) {
    const seat = getCoachSeatLocalOffset(seatIndex);
    return {
      x: coach.x + seat.lx * cosY + seat.lz * sinY,
      y: coach.y + seat.ly,
      z: coach.z - seat.lx * sinY + seat.lz * cosY,
      yaw: coach.yaw + seat.faceYawOffset,
    };
  }

  // Standing/walking along the central corridor aisle (clamped cleanly inside coach!)
  const lz = Math.max(-4.4, Math.min(4.4, corridorLocalZ));
  return {
    x: coach.x + lz * sinY,
    y: coach.y + 0.56,
    z: coach.z + lz * cosY,
    yaw: coach.yaw,
  };
}

/**
 * Pure virtual train ticket fare calculator between any 2 of the 14 Kerala district stations.
 */
export function calculateTrainTicketFare(
  fromStationId: string,
  toStationId: string,
  trainType: 'express' | 'passenger' = 'express'
): number {
  const fromIdx = KERALA_RAILWAY_STATIONS.findIndex((s) => s.id === fromStationId);
  const toIdx = KERALA_RAILWAY_STATIONS.findIndex((s) => s.id === toStationId);
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return 40;
  const stopsCount = Math.abs(toIdx - fromIdx);
  const base = trainType === 'express' ? 45 : 25;
  const perStop = trainType === 'express' ? 25 : 15;
  return base + stopsCount * perStop;
}

export interface StationArrivalEntry {
  trainId: string;
  trainNumber: string;
  trainName: string;
  type: 'express' | 'passenger';
  directionLabel: string;
  platform: 1 | 2;
  etaSec: number;
  status: 'BOARDING NOW' | 'ARRIVING' | 'ON TIME';
  nextStopName: string;
}

/**
 * Computes real-time arrival/departure board entries for any of the 14 stations.
 */
export function getStationArrivals(
  stationId: string,
  trains: TrainRuntimeState[]
): StationArrivalEntry[] {
  const station = KERALA_RAILWAY_STATIONS.find((s) => s.id === stationId);
  if (!station) return [];

  return trains
    .map((t) => {
      const isHere = t.currentStationId === stationId;
      let etaSec = 0;
      if (!isHere) {
        const dz = (station.z - t.z) * t.direction;
        if (dz > 0) {
          etaSec = Math.round(dz / Math.max(12, t.type === 'express' ? 18 : 15));
        } else {
          // Train already passed; estimate full wrap-around ETA
          const wrapDist = (RAIL_MAX_Z - RAIL_MIN_Z) + dz;
          etaSec = Math.round(wrapDist / Math.max(12, t.type === 'express' ? 16 : 14));
        }
      }
      const status: StationArrivalEntry['status'] = isHere
        ? 'BOARDING NOW'
        : etaSec <= 18
        ? 'ARRIVING'
        : 'ON TIME';
      return {
        trainId: t.id,
        trainNumber: t.number,
        trainName: t.name,
        type: t.type,
        directionLabel: t.direction === 1 ? 'Southbound (→ TVM)' : 'Northbound (→ Kasaragod)',
        platform: (t.direction === 1 ? 1 : 2) as 1 | 2,
        etaSec,
        status,
        nextStopName: t.nextStationName,
      };
    })
    .sort((a, b) => a.etaSec - b.etaSec);
}
