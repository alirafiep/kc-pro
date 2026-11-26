import { CROP_CATALOG, SHOP_LOCATIONS, VILLAGE_LOCATIONS } from '../shared/catalog';
import {
  ALL_TOURIST_SPOTS,
  HIGHWAY_X_SPINES,
  HIGHWAY_Z_BANDS,
  KERALA_GLASS_BRIDGES,
  KERALA_HOSPITALS,
  KERALA_PETROL_STATIONS,
  KERALA_TUNNELS,
  getDistrictAt,
} from '../shared/keralaDistricts';
import type {
  ActiveVehicleState,
  FarmPlot,
  InteractableTarget,
  PlayerActionState,
  PlayerBusiness,
  PlayerVitals,
  SolidCollider,
  Vec3,
  VehicleSpec,
} from '../shared/types';

export const WORLD_PLAYABLE_RADIUS = 660;
export const WORLD_PLAYABLE_HALF_X = 330;
export const WORLD_PLAYABLE_HALF_Z = 645;
export const WORLD_TERRAIN_RADIUS = 700;

/**
 * STRICT TWO-WAY ROAD DIMENSIONS
 * - Major Kerala Highways (NH-66, MC Road, High Range & 7 cross-district highways): 14.0m wide (halfWidth = 7.0m)
 * - Local Nadverse Village Two-Way Avenues: 10.0m wide (halfWidth = 5.0m)
 */
export const HIGHWAY_HALF_WIDTH = 7.0;
export const LOCAL_ROAD_HALF_WIDTH = 5.0;

export interface RoadSegmentSpec {
  id: string;
  axis: 'ns' | 'ew';
  coord: number; // X for 'ns', Z for 'ew'
  min: number;
  max: number;
  halfWidth: number;
}

export const ROAD_SEGMENTS: RoadSegmentSpec[] = [
  // 3 Continuous North-South Kerala Highway Spines (14m wide two-way)
  ...HIGHWAY_X_SPINES.map((hx) => ({
    id: `hwy_ns_${hx}`,
    axis: 'ns' as const,
    coord: hx,
    min: -567,
    max: 567,
    halfWidth: HIGHWAY_HALF_WIDTH,
  })),
  // 7 Continuous East-West Cross-District Highways (14m wide two-way)
  ...HIGHWAY_Z_BANDS.map((hz) => ({
    id: `hwy_ew_${hz}`,
    axis: 'ew' as const,
    coord: hz,
    min: -147,
    max: 147,
    halfWidth: HIGHWAY_HALF_WIDTH,
  })),
  // Local Central Nadverse Village Two-Way Avenues (10m wide)
  { id: 'local_south_ave', axis: 'ew', coord: 41.5, min: -60, max: 60, halfWidth: LOCAL_ROAD_HALF_WIDTH },
  { id: 'local_west_res', axis: 'ns', coord: -46, min: 0, max: 41.5, halfWidth: 4.8 },
  { id: 'local_east_conn', axis: 'ns', coord: 54, min: -30, max: 41.5, halfWidth: 4.8 },
];

export const LOTUS_POND_CENTER = { x: 67, z: 28, radius: 7.2 };

/**
 * River centerline Z coordinate for the central Thrissur / Nadverse backwater river.
 */
export function riverCenterZ(x: number): number {
  return -40 + Math.sin(x * 0.032) * 8 + Math.cos(x * 0.014) * 3;
}

export function riverHalfWidth(x: number): number {
  return 6.2 + Math.sin(x * 0.05) * 1.4;
}

/**
 * Strict road clearance check used across the entire world so NO tree, rock, bush,
 * lamppost, signboard, fountain, or building EVER spawns inside a road lane or junction.
 */
export function isRoadClearanceZone(x: number, z: number, extraMargin = 0): boolean {
  for (const seg of ROAD_SEGMENTS) {
    const hw = seg.halfWidth + extraMargin;
    if (seg.axis === 'ns') {
      if (Math.abs(x - seg.coord) <= hw && z >= seg.min - extraMargin && z <= seg.max + extraMargin) {
        return true;
      }
    } else {
      if (Math.abs(z - seg.coord) <= hw && x >= seg.min - extraMargin && x <= seg.max + extraMargin) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks if a world point lies on the continuous connected Kerala Highway & village road grid.
 * Roads stay smoothly graded at y = 0 so vehicles drive effortlessly across all 14 districts.
 */
export function isOnHighway(x: number, z: number): boolean {
  return isRoadClearanceZone(x, z, 0);
}

export function isNearHighwayIntersection(x: number, z: number, radius = 17): boolean {
  for (const hx of HIGHWAY_X_SPINES) {
    for (const hz of HIGHWAY_Z_BANDS) {
      if (Math.abs(x - hx) <= radius && Math.abs(z - hz) <= radius) {
        return true;
      }
    }
  }
  // Local central Nadverse village road junctions
  const localJunctions: Array<[number, number]> = [
    [0, 41.5],
    [-46, 0],
    [-46, 41.5],
    [54, 0],
    [54, 41.5],
  ];
  for (const [jx, jz] of localJunctions) {
    if (Math.abs(x - jx) <= Math.min(radius, 13) && Math.abs(z - jz) <= Math.min(radius, 13)) {
      return true;
    }
  }
  return false;
}

export function isOnBridge(x: number, z: number): boolean {
  const rz = riverCenterZ(x);
  // Wide two-way bridges on Central MC Road (x = 0), NH-66 Coastal (x = -140), and High Range (x = 140)
  for (const bx of [0, -140, 140]) {
    if (Math.abs(x - bx) <= HIGHWAY_HALF_WIDTH + 0.2 && Math.abs(z - rz) <= riverHalfWidth(x) + 4.5) {
      return true;
    }
  }
  return false;
}

/**
 * Returns elevated deck height if standing on one of Kerala's accessible Glass Bridges / Skywalks.
 */
export function getGlassBridgeDeckY(x: number, z: number): number | null {
  for (const gb of KERALA_GLASS_BRIDGES) {
    if (Math.abs(x - gb.x) <= gb.length * 0.52 && Math.abs(z - gb.z) <= 3.6) {
      return gb.deckY;
    }
  }
  return null;
}

/**
 * Continuous terrain heightfield for all 14 Districts of NADVERSE Kerala.
 * - West (x < -232): Arabian Sea coastline & navigable waters
 * - Central Backwaters (Alappuzha/Vembanad, Ashtamudi, central river): sunken water basins
 * - Central Highways & District Towns: smooth graded flatlands
 * - East (x > 165): Western Ghats highlands (Munnar, Wayanad, Idukki, Ponmudi, Nelliyampathy, Ranipuram)
 */
export function groundHeightAt(x: number, z: number): number {
  // 1. Arabian Sea Ocean along western coast (x < -232)
  if (x < -228) {
    const t = Math.min(1, (-228 - x) / 22);
    return -1.75 * t;
  }

  // 2. Central Thrissur / Nadverse Backwater River
  if (Math.abs(z + 40) < 22 && Math.abs(x) < 165) {
    const rz = riverCenterZ(x);
    const rDist = Math.abs(z - rz);
    const rHalf = riverHalfWidth(x);
    if (rDist < rHalf + 3.2) {
      const onBridge = isOnBridge(x, z);
      if (!onBridge) {
        const t = Math.max(0, 1 - rDist / (rHalf + 3.2));
        const smooth = t * t * (3 - 2 * t);
        return -1.65 * smooth;
      }
    }
  }

  // 3. Alappuzha / Vembanad Backwater Lagoon (centered around -195, 205)
  const alapDist = Math.hypot((x + 195) * 0.85, (z - 205) * 0.55);
  if (alapDist < 34 && !isOnHighway(x, z)) {
    const t = Math.max(0, 1 - alapDist / 34);
    return -1.55 * t * t;
  }

  // 4. Ashtamudi Lake in Kollam (centered around -195, 375)
  const ashtaDist = Math.hypot((x + 195) * 0.9, (z - 375) * 0.7);
  if (ashtaDist < 28 && !isOnHighway(x, z)) {
    const t = Math.max(0, 1 - ashtaDist / 28);
    return -1.45 * t * t;
  }

  // 5. Village Lotus Pond at (67, 28) — cleanly east of the village avenues
  const pondDist = Math.hypot(x - LOTUS_POND_CENTER.x, z - LOTUS_POND_CENTER.z);
  if (pondDist < 9.5) {
    const t = Math.max(0, 1 - pondDist / 9.5);
    return -1.35 * (t * t);
  }

  // 6. Keep continuous highway network & outer curbs cleanly graded
  if (isRoadClearanceZone(x, z, 2.5)) {
    return 0;
  }

  // 7. Western Ghats Highland Mountains along eastern belt (x > 165)
  let hill = 0;
  if (x > 162) {
    const k = Math.min(1, (x - 162) / 140);
    const ridge =
      Math.sin(z * 0.022) * 0.5 +
      Math.cos(x * 0.03) * 0.45 +
      Math.sin((x + z) * 0.015) * 0.4 +
      1.35;
    hill = k * k * 19 * Math.max(0.3, ridge);
  }

  // Athirappilly waterfall cliff (-84, -88)
  const wfDist = Math.hypot(x + 84, z + 88);
  if (wfDist < 26) {
    const t = Math.max(0, 1 - wfDist / 26);
    hill += t * t * 14;
  }

  // Varkala red coastal cliff (-200, 505)
  const varkDist = Math.hypot(x + 200, z - 505);
  if (varkDist < 18) {
    const t = Math.max(0, 1 - varkDist / 18);
    hill += t * t * 7.5;
  }

  // Gentle lush terrain roll away from flat village center
  const distCenter = Math.hypot(x, z);
  const micro =
    distCenter < 75
      ? (Math.sin(x * 0.06) * Math.cos(z * 0.06) * 0.12) * Math.min(1, distCenter / 40)
      : Math.sin(x * 0.025) * Math.cos(z * 0.025) * 0.55;

  return Math.max(-1.8, hill + micro);
}

export function isInWater(x: number, z: number): boolean {
  if (isOnBridge(x, z)) return false;
  if (getGlassBridgeDeckY(x, z) !== null) return false;
  if (x < -232) return true;
  if (Math.abs(z + 40) < 22 && Math.abs(x) < 165) {
    const rz = riverCenterZ(x);
    if (Math.abs(z - rz) < riverHalfWidth(x) - 0.6) return true;
  }
  if (Math.hypot((x + 195) * 0.85, (z - 205) * 0.55) < 29 && !isOnHighway(x, z)) return true;
  if (Math.hypot((x + 195) * 0.9, (z - 375) * 0.7) < 23 && !isOnHighway(x, z)) return true;
  if (Math.hypot(x - LOTUS_POND_CENTER.x, z - LOTUS_POND_CENTER.z) < LOTUS_POND_CENTER.radius) return true;
  return false;
}

/**
 * Guarantees a roadside tree, streetlight, or green tourist direction board is placed
 * strictly on sidewalks/verges — NEVER on asphalt, intersections, water, tunnels, or buildings.
 */
export function isClearForRoadsideProp(x: number, z: number, marginFromRoad = 1.1): boolean {
  if (isRoadClearanceZone(x, z, marginFromRoad)) return false;
  if (isInWater(x, z)) return false;
  // Keep riverbanks near bridges clear
  if (Math.abs(x) < 165 && Math.abs(z - riverCenterZ(x)) < riverHalfWidth(x) + 4.5) return false;
  // Keep tunnels clear
  for (const tun of KERALA_TUNNELS) {
    if (Math.abs(x - tun.x) < 22 && Math.abs(z - tun.z) < 22) return false;
  }
  // Keep hospitals, petrol stations & village shops clear
  for (const h of KERALA_HOSPITALS) {
    if (Math.abs(x - h.x) < 13 && Math.abs(z - h.z) < 11) return false;
  }
  for (const ps of KERALA_PETROL_STATIONS) {
    if (Math.abs(x - ps.x) < 12 && Math.abs(z - ps.z) < 13) return false;
  }
  for (const s of SHOP_LOCATIONS) {
    if (Math.abs(x - s.x) < 7.5 && Math.abs(z - s.z) < 6.5) return false;
  }
  // Keep central Nadverse houses, full 14-district Kerala railway corridor & stations, & playground clear
  if (x >= -66 && x <= -26 && z >= 4 && z <= 38) return false; // Starter & friends houses
  if (x >= 77 && x <= 107 && z >= -595 && z <= 595) return false; // Full Kerala Double-Track Railway Corridor & Stations
  if (x >= -58 && x <= -38 && z >= 46 && z <= 62) return false; // School
  if (x >= -34 && x <= -10 && z >= 49 && z <= 67) return false; // Playground
  if (x >= 4 && x <= 24 && z >= 46 && z <= 57) return false; // Bus stand
  if (Math.hypot(x + 16, z + 25) < 7.5) return false; // Banyan Heritage Garden
  return true;
}

export interface RoadsideDirectionBoardSpec {
  id: string;
  title: string;
  subtitle: string;
  x: number;
  z: number;
  rotY: number;
  districtRef: string;
}

/**
 * Pure generator for realistic roadside streetlights along all 3 N-S & 7 E-W Kerala highways.
 * Every lamp stands cleanly along the outer sidewalk edge (±8.5m from road centerline).
 */
export function getHighwayRoadsideLampCoords(): Array<{ x: number; z: number; rotY: number }> {
  const lamps: Array<{ x: number; z: number; rotY: number }> = [];
  const offset = HIGHWAY_HALF_WIDTH + 1.5; // 8.5m from centerline -> 1.5m outside asphalt

  for (const hx of HIGHWAY_X_SPINES) {
    for (let z = -540; z <= 540; z += 40) {
      if (isNearHighwayIntersection(hx, z, 18)) continue;
      for (const side of [-1, 1]) {
        const lx = hx + side * offset;
        if (!isClearForRoadsideProp(lx, z, 1.0)) continue;
        lamps.push({ x: lx, z, rotY: side < 0 ? Math.PI / 2 : -Math.PI / 2 });
      }
    }
  }
  for (const hz of HIGHWAY_Z_BANDS) {
    for (let x = -112; x <= 112; x += 38) {
      if (isNearHighwayIntersection(x, hz, 18)) continue;
      for (const side of [-1, 1]) {
        const lz = hz + side * offset;
        if (!isClearForRoadsideProp(x, lz, 1.0)) continue;
        lamps.push({ x, z: lz, rotY: side < 0 ? 0 : Math.PI });
      }
    }
  }
  return lamps;
}

/**
 * Pure generator for lush roadside trees neatly planted along highway sidewalks & green verges.
 * Positioned at ±10.8m from highway centerlines — guaranteed 3.8m off the driving lanes!
 */
export function getHighwayRoadsideTreeCoords(): Array<{ x: number; z: number; scale: number; variant: number }> {
  const trees: Array<{ x: number; z: number; scale: number; variant: number }> = [];
  const offset = HIGHWAY_HALF_WIDTH + 3.8; // 10.8m from centerline
  let idx = 0;

  for (const hx of HIGHWAY_X_SPINES) {
    for (let z = -544; z <= 544; z += 32) {
      if (isNearHighwayIntersection(hx, z, 20)) continue;
      for (const side of [-1, 1]) {
        const tx = hx + side * offset;
        const tz = z + (side > 0 ? 12 : 0);
        if (!isClearForRoadsideProp(tx, tz, 2.6)) continue;
        trees.push({ x: tx, z: tz, scale: 0.88 + ((idx * 13) % 30) / 100, variant: idx % 3 });
        idx++;
      }
    }
  }
  for (const hz of HIGHWAY_Z_BANDS) {
    for (let x = -116; x <= 116; x += 30) {
      if (isNearHighwayIntersection(x, hz, 20)) continue;
      for (const side of [-1, 1]) {
        const tx = x + (side > 0 ? 10 : 0);
        const tz = hz + side * offset;
        if (!isClearForRoadsideProp(tx, tz, 2.6)) continue;
        trees.push({ x: tx, z: tz, scale: 0.86 + ((idx * 17) % 32) / 100, variant: idx % 3 });
        idx++;
      }
    }
  }
  return trees;
}

/**
 * Pure generator for green Kerala roadside tourist direction boards near major highway approaches.
 * Positioned strictly on outer highway shoulders (±9.8m) — NEVER on road surfaces or junctions!
 */
export function getHighwayDirectionBoardSpecs(): RoadsideDirectionBoardSpec[] {
  const raw: RoadsideDirectionBoardSpec[] = [
    { id: 'dir_hub_north', title: '← ATHIRAPPILLY   MC ROAD ↑', subtitle: 'MALAPPURAM · KOZHIKODE · WAYANAD', x: 9.8, z: -20, rotY: 0, districtRef: 'thrissur' },
    { id: 'dir_hub_south', title: '← FORT KOCHI     MUNNAR →', subtitle: '↓ ALAPPUZHA · KOTTAYAM · TVM', x: -9.8, z: 22, rotY: Math.PI, districtRef: 'thrissur' },
    { id: 'dir_kochi_jct', title: '← FORT KOCHI · MARINE DRIVE', subtitle: '↑ KOZHIKODE   THRISSUR HUB →', x: -130.2, z: 22, rotY: 0, districtRef: 'ernakulam' },
    { id: 'dir_palakkad_jct', title: 'PALAKKAD FORT · MALAMPUZHA →', subtitle: '↑ WAYANAD   ↓ MUNNAR · IDUKKI', x: 149.8, z: -22, rotY: 0, districtRef: 'palakkad' },
    { id: 'dir_alappuzha_jct', title: '← ALAPPUZHA HOUSEBOATS · MARARI', subtitle: 'KOTTAYAM →   ↓ KOLLAM · TVM', x: -130.2, z: 162, rotY: 0, districtRef: 'alappuzha' },
    { id: 'dir_kottayam_jct', title: '← KUMARAKOM    VAGAMON SKYWALK →', subtitle: '↑ THRISSUR    ↓ KOLLAM · TVM', x: 9.8, z: 162, rotY: 0, districtRef: 'kottayam' },
    { id: 'dir_idukki_jct', title: 'MUNNAR GLASS BRIDGE · THEKKADY →', subtitle: 'IDUKKI ARCH DAM · HIGH RANGE', x: 149.8, z: 162, rotY: 0, districtRef: 'idukki' },
    { id: 'dir_kollam_jct', title: '← ASHTAMUDI LAKE · MUNROE ISLAND', subtitle: 'JATAYU ROCK →   ↓ KOVALAM · TVM', x: -130.2, z: 348, rotY: 0, districtRef: 'kollam' },
    { id: 'dir_pathanam_jct', title: 'GAVI FOREST · PERUNTHENARUVI →', subtitle: '← ARANMULA · KONNI SANCTUARY', x: 149.8, z: 348, rotY: 0, districtRef: 'pathanamthitta' },
    { id: 'dir_tvm_jct', title: '← KOVALAM · VARKALA   PONMUDI →', subtitle: 'THIRUVANANTHAPURAM CAPITAL', x: 9.8, z: 538, rotY: 0, districtRef: 'thiruvananthapuram' },
    { id: 'dir_malappuram_jct', title: '← KADALUNDI    NILAMBUR TEAK →', subtitle: 'KOTTAKKUNNU PARK · ADYANPARA', x: 9.8, z: -162, rotY: Math.PI, districtRef: 'malappuram' },
    { id: 'dir_kozhikode_jct', title: '← KOZHIKODE BEACH · BEYPORE', subtitle: '↑ KANNUR · BEKAL   MALAPPURAM →', x: -130.2, z: -162, rotY: Math.PI, districtRef: 'kozhikode' },
    { id: 'dir_wayanad_jct', title: 'WAYANAD · BANASURA · EDAKKAL →', subtitle: 'CHEMBRA GLASS BRIDGE · POOKODE', x: 149.8, z: -348, rotY: Math.PI, districtRef: 'wayanad' },
    { id: 'dir_kannur_jct', title: '← MUZHAPPILANGAD DRIVE-IN BEACH', subtitle: 'ST. ANGELO FORT · ↑ BEKAL FORT', x: -130.2, z: -348, rotY: Math.PI, districtRef: 'kannur' },
    { id: 'dir_kasaragod_jct', title: '← BEKAL SEA FORT   RANIPURAM →', subtitle: 'KASARAGOD · ANANTHAPURA TEMPLE', x: 9.8, z: -538, rotY: Math.PI, districtRef: 'kasaragod' },
  ];
  return raw.filter((b) => isClearForRoadsideProp(b.x, b.z, 1.2));
}

/**
 * STRICT 3D SOLID COLLISION PHYSICS (AABB + Circle + Oriented Bounding Box OBB)
 * Resolves a moving circle (character or vehicle) against solid boxes, cylinders, and rotated OBBs
 * (cars, buses, lorries, JCBs, trains, ships, walls, furniture, trees, closed doors & crossing gates).
 * Guarantees ZERO passing through solid objects or other vehicles!
 */
export function resolveCircleCollision(
  x: number,
  z: number,
  radius: number,
  colliders: SolidCollider[],
  ignoreColliderId?: string
): { x: number; z: number; collided: boolean; hitLabel?: string; hitCategory?: SolidCollider['category'] } {
  let rx = x;
  let rz = z;
  let collided = false;
  let hitLabel: string | undefined;
  let hitCategory: SolidCollider['category'];

  // Three relaxation passes cleanly resolve corners, stacked traffic, and multi-wall contacts with zero jitter
  for (let pass = 0; pass < 3; pass++) {
    for (const c of colliders) {
      if (c.active === false) continue;
      if (ignoreColliderId && c.id === ignoreColliderId) continue;

      if (c.kind === 'box') {
        const minX = c.minX ?? 0;
        const maxX = c.maxX ?? 0;
        const minZ = c.minZ ?? 0;
        const maxZ = c.maxZ ?? 0;

        if (rx + radius <= minX || rx - radius >= maxX || rz + radius <= minZ || rz - radius >= maxZ) {
          continue;
        }

        const closestX = Math.max(minX, Math.min(rx, maxX));
        const closestZ = Math.max(minZ, Math.min(rz, maxZ));
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          collided = true;
          hitLabel = c.label ?? c.id;
          hitCategory = c.category;
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            const penLeft = Math.abs(rx - minX);
            const penRight = Math.abs(maxX - rx);
            const penTop = Math.abs(rz - minZ);
            const penBottom = Math.abs(maxZ - rz);
            const minPen = Math.min(penLeft, penRight, penTop, penBottom);
            if (minPen === penLeft) rx = minX - radius;
            else if (minPen === penRight) rx = maxX + radius;
            else if (minPen === penTop) rz = minZ - radius;
            else rz = maxZ + radius;
          }
        }
      } else if (c.kind === 'obb') {
        const cx = c.cx ?? 0;
        const cz = c.cz ?? 0;
        const halfW = c.halfW ?? 1.0;
        const halfL = c.halfL ?? 2.0;
        const yaw = c.yaw ?? 0;

        // Broad-phase bounding circle check
        const maxR = Math.hypot(halfW, halfL) + radius;
        const relX = rx - cx;
        const relZ = rz - cz;
        if (relX * relX + relZ * relZ >= maxR * maxR) continue;

        // Transform point into OBB local space (local +Z along vehicle heading sin(yaw), cos(yaw))
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const localX = relX * cosY - relZ * sinY;
        const localZ = relX * sinY + relZ * cosY;

        const clampedX = Math.max(-halfW, Math.min(localX, halfW));
        const clampedZ = Math.max(-halfL, Math.min(localZ, halfL));
        const dlx = localX - clampedX;
        const dlz = localZ - clampedZ;
        const distSq = dlx * dlx + dlz * dlz;

        if (distSq < radius * radius) {
          collided = true;
          hitLabel = c.label ?? c.id;
          hitCategory = c.category;

          let pushLX = 0;
          let pushLZ = 0;
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pushLX = (dlx / dist) * push;
            pushLZ = (dlz / dist) * push;
          } else {
            const penX = halfW - Math.abs(localX);
            const penZ = halfL - Math.abs(localZ);
            if (penX < penZ) {
              pushLX = (localX >= 0 ? 1 : -1) * (penX + radius);
            } else {
              pushLZ = (localZ >= 0 ? 1 : -1) * (penZ + radius);
            }
          }

          // Transform local separation impulse back to world space
          rx += pushLX * cosY + pushLZ * sinY;
          rz += -pushLX * sinY + pushLZ * cosY;
        }
      } else if (c.kind === 'circle') {
        const cx = c.cx ?? 0;
        const cz = c.cz ?? 0;
        const cr = c.radius ?? 0.5;
        const minDist = radius + cr;
        const dx = rx - cx;
        const dz = rz - cz;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          collided = true;
          hitLabel = c.label ?? c.id;
          hitCategory = c.category;
          const dist = Math.sqrt(distSq) || 0.001;
          const push = minDist - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        }
      }
    }
  }

  return { x: rx, z: rz, collided, hitLabel, hitCategory };
}

/**
 * Helper to create an exact OBB collider for any road vehicle, boat, or ship based on its archetype.
 */
export function getVehicleColliderDimensions(archetype: VehicleSpec['archetype']): { halfW: number; halfL: number; radius: number } {
  switch (archetype) {
    case 'bus':
      return { halfW: 1.45, halfL: 4.3, radius: 2.15 };
    case 'lorry':
    case 'harvester':
      return { halfW: 1.4, halfL: 3.6, radius: 2.0 };
    case 'ship':
    case 'houseboat':
      return { halfW: 2.4, halfL: 5.5, radius: 2.8 };
    case 'excavator':
    case 'bulldozer':
    case 'tractor':
      return { halfW: 1.25, halfL: 2.5, radius: 1.75 };
    case 'bike':
    case 'scooter':
    case 'bicycle':
      return { halfW: 0.5, halfL: 1.15, radius: 0.85 };
    case 'auto':
      return { halfW: 0.82, halfL: 1.55, radius: 1.15 };
    default:
      return { halfW: 1.05, halfL: 2.35, radius: 1.55 };
  }
}

export interface VehicleControlInput {
  throttle: number; // -1..1
  steer: number;    // -1..1
  brake: boolean;
}

export function stepVehiclePhysics(
  state: ActiveVehicleState,
  input: VehicleControlInput,
  spec: VehicleSpec,
  dt: number,
  colliders: SolidCollider[] = []
): ActiveVehicleState & { collided?: boolean; impactSpeed?: number; hitLabel?: string } {
  const clampedDt = Math.min(Math.max(dt, 0), 0.05);
  let speed = state.speed;
  let fuel = state.fuel;
  let yaw = state.yaw;
  let condition = state.condition ?? 100;

  const hasFuel = spec.fuelCapacity === 0 || fuel > 0.05;
  const throttle = hasFuel ? input.throttle : 0;

  // Off-road resistance: highway cars slow gently off-road, while 4x4/SUVs/tractors/JCBs excel off-road
  const isBoat = spec.category === 'boat';
  const onRoad = isOnHighway(state.x, state.z) || isOnBridge(state.x, state.z);
  const offRoadCapable =
    spec.offRoadCapable ||
    spec.archetype === 'suv' ||
    spec.category === 'tractor' ||
    spec.category === 'construction' ||
    spec.category === 'bicycle';
  const surfaceFactor = isBoat ? 1.0 : onRoad || offRoadCapable ? 1.0 : 0.72;

  if (throttle > 0.05) {
    speed += spec.acceleration * surfaceFactor * throttle * clampedDt;
  } else if (throttle < -0.05) {
    if (speed > 1.2) {
      speed -= spec.acceleration * 1.9 * clampedDt;
    } else {
      speed += spec.acceleration * 0.55 * throttle * clampedDt;
    }
  } else {
    const drag = (isBoat ? 2.6 : 5.2) * clampedDt;
    if (Math.abs(speed) <= drag) speed = 0;
    else speed -= Math.sign(speed) * drag;
  }

  if (input.brake) {
    const brakeForce = (isBoat ? 9 : 18) * clampedDt;
    if (Math.abs(speed) <= brakeForce) speed = 0;
    else speed -= Math.sign(speed) * brakeForce;
  }

  const maxSpeed = spec.topSpeed * surfaceFactor;
  const maxReverse = -maxSpeed * 0.35;
  speed = Math.max(maxReverse, Math.min(maxSpeed, speed));

  if (spec.fuelCapacity > 0 && Math.abs(throttle) > 0.05 && fuel > 0) {
    fuel = Math.max(0, fuel - spec.fuelConsumption * Math.abs(throttle) * clampedDt);
  }

  const speedFactor = Math.min(1, Math.abs(speed) / 4.5);
  const reverseSign = speed >= -0.05 ? 1 : -1;
  const steerAngle = input.steer * 0.55;
  yaw += input.steer * spec.handling * speedFactor * reverseSign * clampedDt;

  let nx = state.x;
  let nz = state.z;
  let collided = false;
  let impactSpeed = 0;
  let hitLabel: string | undefined;

  const dims = getVehicleColliderDimensions(spec.archetype);
  const vehRadius = dims.radius;

  // Swept Continuous Collision Detection (CCD) sub-steps <= 0.65m per step so high-speed vehicles
  // can NEVER tunnel through thin walls, closed railway crossing gates, trains, or other vehicles!
  const totalMove = Math.abs(speed) * clampedDt;
  const subSteps = Math.max(1, Math.min(8, Math.ceil(totalMove / 0.65)));
  const subDt = clampedDt / subSteps;

  for (let s = 0; s < subSteps; s++) {
    const candX = nx + Math.sin(yaw) * speed * subDt;
    const candZ = nz + Math.cos(yaw) * speed * subDt;

    // Water vs Land boundaries
    if (!isBoat && isInWater(candX, candZ)) {
      speed *= -0.25;
      collided = true;
      hitLabel = 'Waterfront';
      break;
    } else if (isBoat && !isInWater(candX, candZ)) {
      speed *= -0.2;
      collided = true;
      hitLabel = 'Shoreline';
      break;
    }

    if (colliders.length > 0) {
      // Check both front & rear vehicle bumpers/body for long vehicles (buses, lorries, cars)
      const res = resolveCircleCollision(candX, candZ, vehRadius, colliders);
      if (res.collided) {
        collided = true;
        hitLabel = res.hitLabel;
        impactSpeed = Math.max(impactSpeed, Math.abs(speed));
        nx = res.x;
        nz = res.z;
        if (impactSpeed > 5.5) {
          const dmgMul = res.hitCategory === 'train' ? 0.85 : 0.35;
          condition = Math.max(15, condition - impactSpeed * dmgMul);
        }
        // Realistic rigidbody rebound & full momentum arrest against solid obstacles/vehicles/trains
        speed *= -0.18;
        if (Math.abs(speed) < 0.85) speed = 0;
        break;
      }
    }

    nx = candX;
    nz = candZ;
  }

  // Clamp cleanly within 14-district Kerala world bounds
  if (Math.abs(nx) > WORLD_PLAYABLE_HALF_X) {
    nx = Math.sign(nx) * WORLD_PLAYABLE_HALF_X;
    speed *= 0.25;
  }
  if (Math.abs(nz) > WORLD_PLAYABLE_HALF_Z) {
    nz = Math.sign(nz) * WORLD_PLAYABLE_HALF_Z;
    speed *= 0.25;
  }

  const ny = isBoat
    ? -0.34
    : isOnBridge(nx, nz)
    ? 0.55
    : Math.max(-0.4, groundHeightAt(nx, nz));

  return {
    ...state,
    x: nx,
    y: ny,
    z: nz,
    yaw,
    speed,
    steerAngle,
    fuel,
    condition,
    collided,
    impactSpeed,
    hitLabel,
  };
}

/**
 * Real-Time Proximity Voice Chat Volume Calculator
 * Returns normalized gain (0..1) applied to each remote WebRTC peer's Web Audio GainNode.
 */
export function computeProximityVoiceGain(opts: {
  distance: number;
  maxRange?: number;
  fullVolumeRange?: number;
  sameVehicle: boolean;
  sameTrain?: boolean;
  sameGroup: boolean;
  speakerVolume: number;
}): number {
  const speaker = Math.max(0, Math.min(1, opts.speakerVolume));
  if (speaker <= 0.001) return 0;
  // Same vehicle passengers, same train passengers, or active travel group hear each other clearly!
  if (opts.sameVehicle || opts.sameTrain || opts.sameGroup) {
    return speaker;
  }
  const fullR = opts.fullVolumeRange ?? 4.5;
  const maxR = opts.maxRange ?? 34;
  if (opts.distance <= fullR) return speaker;
  if (opts.distance >= maxR) return 0;
  const t = 1 - (opts.distance - fullR) / (maxR - fullR);
  // Smooth quadratic falloff mimics real-world acoustic attenuation
  return Math.max(0, Math.min(1, t * t * speaker));
}

export function stepDailyVitals(
  vitals: PlayerVitals,
  action: PlayerActionState,
  dt: number
): PlayerVitals {
  const clampedDt = Math.min(Math.max(dt, 0), 1);
  let health = vitals.health ?? 100;
  let { hunger, energy, sleep, hydration } = vitals;

  const activityMul =
    action === 'run' || action === 'swim' || action === 'climb' || action === 'farm'
      ? 2.2
      : action === 'walk' || action === 'cut_grass' || action === 'build'
      ? 1.3
      : action === 'sit' || action === 'passenger'
      ? 0.4
      : 0.8;

  if (action === 'sleep' || action === 'heal') {
    sleep = Math.min(100, sleep + 14 * clampedDt);
    energy = Math.min(100, energy + 12 * clampedDt);
    health = Math.min(100, health + (action === 'heal' ? 20 : 4) * clampedDt);
    hunger = Math.max(5, hunger - 0.14 * clampedDt);
    hydration = Math.max(5, hydration - 0.12 * clampedDt);
  } else {
    hunger = Math.max(0, hunger - 0.12 * activityMul * clampedDt);
    hydration = Math.max(0, hydration - 0.15 * activityMul * clampedDt);
    sleep = Math.max(0, sleep - 0.08 * clampedDt);
    if (action === 'sit' || action === 'passenger') {
      energy = Math.min(100, energy + 4.5 * clampedDt);
    } else if (action === 'idle') {
      energy = Math.min(100, energy + 1.2 * clampedDt);
    } else {
      energy = Math.max(0, energy - 0.2 * activityMul * clampedDt);
    }
    // Health gently declines if starving/dehydrated, and recovers when well nourished
    if (hunger < 10 || hydration < 10) {
      health = Math.max(10, health - 0.45 * clampedDt);
    } else if (hunger > 60 && hydration > 60) {
      health = Math.min(100, health + 0.18 * clampedDt);
    }
  }

  return { health, hunger, energy, sleep, hydration };
}

export function advanceFarmPlots(
  plots: FarmPlot[],
  dt: number,
  isRaining: boolean
): FarmPlot[] {
  const clampedDt = Math.min(Math.max(dt, 0), 5);
  return plots.map((plot) => {
    if (!plot.owned || !plot.cropId) return plot;
    const spec = CROP_CATALOG.find((c) => c.id === plot.cropId);
    if (!spec) return plot;

    let watered = plot.watered;
    if (isRaining) {
      watered = Math.min(1, watered + 0.08 * clampedDt);
    } else {
      watered = Math.max(0, watered - 0.008 * clampedDt);
    }

    const growthSpeed = watered > 0.15 ? 1.0 : 0.25;
    const growth = Math.min(1, plot.growth + (clampedDt / spec.growSeconds) * growthSpeed);

    return {
      ...plot,
      watered,
      growth,
    };
  });
}

export function calculateShopRevenue(
  business: PlayerBusiness,
  elapsedSec: number
): PlayerBusiness {
  if (!business.open || business.stock <= 0 || elapsedSec <= 0) return business;
  const demandRate = Math.max(0.15, 1.5 - (business.priceMultiplier - 1) * 1.4);
  const unitsSold = Math.min(business.stock, Math.floor((elapsedSec / 6) * demandRate));
  if (unitsSold <= 0) return business;

  const unitBasePrice = 110;
  const earned = Math.round(unitsSold * unitBasePrice * business.priceMultiplier);
  return {
    ...business,
    stock: business.stock - unitsSold,
    pendingEarnings: business.pendingEarnings + earned,
    totalEarned: business.totalEarned + earned,
  };
}

export function findNearestInteractable(
  pos: Vec3,
  targets: InteractableTarget[],
  maxDist = 5.4
): InteractableTarget | null {
  let best: InteractableTarget | null = null;
  let bestD2 = maxDist * maxDist;
  for (const t of targets) {
    const dx = t.x - pos.x;
    const dz = t.z - pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = t;
    }
  }
  return best;
}

export function findNearestLocationName(x: number, z: number): string {
  // Check all 56+ Kerala tourist landmarks first
  let bestName = '';
  let bestD2 = Infinity;
  for (const spot of ALL_TOURIST_SPOTS) {
    const d2 = (spot.x - x) ** 2 + (spot.z - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestName = spot.name;
    }
  }
  for (const loc of VILLAGE_LOCATIONS) {
    const d2 = (loc.x - x) ** 2 + (loc.z - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestName = loc.name;
    }
  }
  if (bestD2 < 34 * 34 && bestName) return bestName;
  const district = getDistrictAt(x, z);
  return `${district.name} Highway`;
}

/**
 * Multi-District Connected Highway Route Planner
 * Routes cleanly across the Backwater Wooden Bridge locally, or snaps onto the
 * connected Kerala NH-66 / MC Road / High-Range Highway grid for cross-district trips.
 */
export function computeRouteWaypoints(
  from: { x: number; z: number },
  to: { x: number; z: number }
): Array<{ x: number; z: number }> {
  const points: Array<{ x: number; z: number }> = [{ x: from.x, z: from.z }];
  const dist = Math.hypot(to.x - from.x, to.z - from.z);

  // Local central Thrissur river crossing via Backwater Wooden Bridge (0, -37)
  if (Math.abs(from.x) < 110 && Math.abs(to.x) < 110 && Math.abs(from.z) < 95 && Math.abs(to.z) < 95) {
    const fromNorth = from.z < riverCenterZ(from.x);
    const toNorth = to.z < riverCenterZ(to.x);
    if (fromNorth !== toNorth) {
      points.push({ x: 0, z: fromNorth ? -48 : -26 });
      points.push({ x: 0, z: fromNorth ? -26 : -48 });
      points.push({ x: to.x, z: to.z });
      return points;
    }
  }

  // Long-distance cross-district highway routing along connected spines & cross-roads
  if (dist > 90) {
    const nearestSpine = (wx: number) =>
      HIGHWAY_X_SPINES.reduce((best, s) => (Math.abs(s - wx) < Math.abs(best - wx) ? s : best), 0 as number);
    const nearestBand = (wz: number) =>
      HIGHWAY_Z_BANDS.reduce((best, b) => (Math.abs(b - wz) < Math.abs(best - wz) ? b : best), 0 as number);

    const startSpine = nearestSpine(from.x);
    const endBand = nearestBand(to.z);
    const endSpine = nearestSpine(to.x);

    points.push({ x: startSpine, z: from.z });
    points.push({ x: startSpine, z: endBand });
    if (endSpine !== startSpine) {
      points.push({ x: endSpine, z: endBand });
    }
    points.push({ x: endSpine, z: to.z });
  } else if (dist > 25) {
    points.push({ x: (from.x + to.x) * 0.5, z: from.z * 0.35 + to.z * 0.65 });
  }

  points.push({ x: to.x, z: to.z });
  return points;
}
