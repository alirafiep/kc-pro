import * as THREE from 'three';
import {
  COACH_LENGTH,
  COACH_WIDTH,
  KERALA_LEVEL_CROSSINGS,
  KERALA_RAIL_TUNNELS,
  KERALA_RAILWAY_STATIONS,
  KERALA_TRAINS,
  RAIL_CORRIDOR_CENTER_X,
  RAIL_MAX_Z,
  RAIL_MIN_Z,
  RAIL_TRACK_NORTH_X,
  RAIL_TRACK_SOUTH_X,
  type TrainSpec,
  getCoachSeatLocalOffset,
} from '../shared/railway';
import type { InteractableTarget, SolidCollider } from '../shared/types';
import { createSignTexture, type VillageTextureSet } from './textures';
import { riverCenterZ } from './worldLogic';

export interface LevelCrossingRig {
  id: string;
  z: number;
  westGates: THREE.Object3D[];
  eastGates: THREE.Object3D[];
  lampLeftMeshes: THREE.Mesh[];
  lampRightMeshes: THREE.Mesh[];
}

export interface RailSignalRig {
  z: number;
  trackX: number;
  redLight: THREE.Mesh;
  amberLight: THREE.Mesh;
  greenLight: THREE.Mesh;
}

export interface TrainCoachRig {
  coachIndex: number;
  root: THREE.Group;
  roofMesh: THREE.Object3D;
  doorsLeft: THREE.Mesh[];
  doorsRight: THREE.Mesh[];
  ceilingFans: THREE.Object3D[];
  wheels: THREE.Object3D[];
  headlightCone?: THREE.Mesh;
}

export interface TrainRig {
  spec: TrainSpec;
  coaches: TrainCoachRig[];
}

export interface KeralaRailwayBuildResult {
  trains: Map<string, TrainRig>;
  crossings: LevelCrossingRig[];
  signals: RailSignalRig[];
  staticColliders: SolidCollider[];
  staticInteractables: InteractableTarget[];
}

function buildSeatAndNpcPassenger(
  seatIdx: number,
  includeNpc: boolean,
  shirtHex: string
): THREE.Group {
  const g = new THREE.Group();
  const seatMat = new THREE.MeshStandardMaterial({ color: '#1e40af', roughness: 0.78 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.65, roughness: 0.35 });

  // Cushioned base & backrest
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.72), seatMat);
  base.position.y = 0.44;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.78, 0.14), seatMat);
  back.position.set(0, 0.84, -0.3);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.12), frameMat);
  leg.position.set(0, 0.21, 0);
  const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.62), frameMat);
  armrest.position.set(seatIdx % 2 === 0 ? 0.38 : -0.38, 0.62, 0);
  g.add(base, back, leg, armrest);

  if (includeNpc) {
    const skinMat = new THREE.MeshStandardMaterial({ color: '#a86e48', roughness: 0.75 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.82 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#181412', roughness: 0.88 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.5, 0.22), shirtMat);
    torso.position.set(0, 0.78, -0.05);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat);
    head.position.set(0, 1.18, -0.04);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hair.position.set(0, 1.2, -0.05);
    const lap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.38), pantsMat);
    lap.position.set(0, 0.55, 0.12);
    g.add(torso, head, hair, lap);
  }
  return g;
}

function buildDetailedLocomotive(spec: TrainSpec): TrainCoachRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.type === 'express' ? '#b91c1c' : '#0f766e',
    roughness: 0.36,
    metalness: 0.32,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: spec.stripeColor, roughness: 0.35, metalness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.7, metalness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#bae6fd',
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#fde047',
    emissiveIntensity: 2.8,
  });

  // Undercarriage chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(COACH_WIDTH - 0.1, 0.55, COACH_LENGTH), darkMat);
  chassis.position.y = 0.55;
  root.add(chassis);

  // Main WAP-7 Locomotive Body
  const hull = new THREE.Mesh(new THREE.BoxGeometry(COACH_WIDTH, 2.55, COACH_LENGTH - 0.4), bodyMat);
  hull.position.y = 2.08;
  hull.castShadow = true;
  root.add(hull);

  // Horizontal Livery Stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(COACH_WIDTH + 0.04, 0.38, COACH_LENGTH - 0.34), stripeMat);
  stripe.position.y = 1.68;
  root.add(stripe);

  // Front Aerodynamic Nose & Windshields (+Z is forward in train local space)
  const nose = new THREE.Mesh(new THREE.BoxGeometry(COACH_WIDTH - 0.18, 1.35, 1.1), bodyMat);
  nose.position.set(0, 1.48, COACH_LENGTH / 2 + 0.22);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(COACH_WIDTH - 0.5, 0.85, 0.12), glassMat);
  windshield.position.set(0, 2.58, COACH_LENGTH / 2 - 0.15);
  windshield.rotation.x = -0.18;
  root.add(nose, windshield);

  // Locomotive Number Board
  const numBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.48),
    new THREE.MeshBasicMaterial({ map: createSignTexture(`${spec.number} WAP-7`, spec.name.toUpperCase(), '#1e293b', '#fde047') })
  );
  numBoard.position.set(0, 1.52, COACH_LENGTH / 2 + 0.79);
  root.add(numBoard);

  // Dual Glowing Headlights + Volumetric Forward Beam Cone
  for (const hx of [-0.82, 0.82]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 10), lampMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(hx, 1.25, COACH_LENGTH / 2 + 0.78);
    root.add(lamp);
  }
  const topBeamLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 10), lampMat);
  topBeamLamp.rotation.x = Math.PI / 2;
  topBeamLamp.position.set(0, 3.12, COACH_LENGTH / 2 - 0.15);
  root.add(topBeamLamp);

  const coneGeo = new THREE.ConeGeometry(2.4, 14, 12, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  coneGeo.translate(0, 0, 7.2);
  const headlightCone = new THREE.Mesh(
    coneGeo,
    new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  headlightCone.position.set(0, 1.25, COACH_LENGTH / 2 + 0.8);
  root.add(headlightCone);

  // Roof Pantograph
  const roofMesh = new THREE.Group();
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(COACH_WIDTH - 0.25, 0.24, COACH_LENGTH - 0.6), darkMat);
  roofCap.position.y = 3.45;
  roofMesh.add(roofCap);
  const panto = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.25), stripeMat);
  panto.position.set(0, 4.15, -1.5);
  const strut1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 6), darkMat);
  strut1.position.set(0, 3.8, -1.75);
  strut1.rotation.x = 0.45;
  const strut2 = strut1.clone();
  strut2.position.z = -1.25;
  strut2.rotation.x = -0.45;
  roofMesh.add(panto, strut1, strut2);
  root.add(roofMesh);

  // Steel Bogie Wheels
  const wheels: THREE.Object3D[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.22, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wz of [-4.0, -2.5, 2.5, 4.0]) {
    const axle = new THREE.Group();
    axle.position.set(0, 0.42, wz);
    const wL = new THREE.Mesh(wheelGeo, darkMat);
    wL.position.x = -0.88;
    const wR = new THREE.Mesh(wheelGeo, darkMat);
    wR.position.x = 0.88;
    axle.add(wL, wR);
    root.add(axle);
    wheels.push(axle);
  }

  return {
    coachIndex: 0,
    root,
    roofMesh,
    doorsLeft: [],
    doorsRight: [],
    ceilingFans: [],
    wheels,
    headlightCone,
  };
}

function buildWalkInPassengerCoach(spec: TrainSpec, coachIndex: number): TrainCoachRig {
  const root = new THREE.Group();
  const extMat = new THREE.MeshStandardMaterial({ color: spec.primaryColor, roughness: 0.4, metalness: 0.28 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: spec.stripeColor, roughness: 0.35 });
  const interiorWallMat = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.8 });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 });
  const aisleMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.45 });
  const rackMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.72, roughness: 0.28 });
  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    metalness: 0.15,
  });

  // 1. Chassis & Walkable Interior Floor
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(COACH_WIDTH, 0.48, COACH_LENGTH), darkMat);
  chassis.position.y = 0.38;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(COACH_WIDTH - 0.16, 0.1, COACH_LENGTH - 0.2), floorMat);
  floor.position.y = 0.64;
  const aisle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.02, COACH_LENGTH - 0.4), aisleMat);
  aisle.position.y = 0.7;
  root.add(chassis, floor, aisle);

  // 2. End Bulkheads with Inter-Coach Vestibule Doorway Arch
  for (const ez of [-COACH_LENGTH / 2 + 0.12, COACH_LENGTH / 2 - 0.12]) {
    const leftEnd = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.55, 0.22), extMat);
    leftEnd.position.set(-1.02, 1.92, ez);
    const rightEnd = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.55, 0.22), extMat);
    rightEnd.position.set(1.02, 1.92, ez);
    const topEnd = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.22), extMat);
    topEnd.position.set(0, 2.88, ez);
    root.add(leftEnd, rightEnd, topEnd);
  }

  // 3. Lower Side Walls + Wide Panoramic Window Pillars + Sliding Doors (Left & Right sides)
  const doorsLeft: THREE.Mesh[] = [];
  const doorsRight: THREE.Mesh[] = [];
  const halfW = COACH_WIDTH / 2 - 0.08;

  for (const side of [-1, 1]) {
    // Lower skirt wall below windows (leaves 1.5m doorway opening at z = +4.2)
    const lowerMain = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 8.2), extMat);
    lowerMain.position.set(side * halfW, 1.18, -1.2);
    const stripeMain = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 8.22), stripeMat);
    stripeMain.position.set(side * halfW, 1.56, -1.2);

    // Interior lower panel liner
    const liner = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.0, 8.1), interiorWallMat);
    liner.position.set(side * (halfW - 0.07), 1.18, -1.2);

    // Upper header above windows & doorway
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, COACH_LENGTH - 0.3), extMat);
    header.position.set(side * halfW, 3.0, 0);
    root.add(lowerMain, stripeMain, liner, header);

    // Window Pillars dividing 3 large crystal-clear panoramic windows
    for (const pz of [-5.2, -2.5, 0.2, 2.9]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.36), extMat);
      pillar.position.set(side * halfW, 2.24, pz);
      root.add(pillar);
    }

    // Transparent Panoramic Windows (players inside can look right out at Kerala!)
    for (const wz of [-3.85, -1.15, 1.55]) {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.08, 2.34), windowGlassMat);
      glass.position.set(side * halfW, 2.24, wz);
      root.add(glass);
    }

    // Animated Sliding Door at Boarding Vestibule (z = 4.25)
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2.18, 1.48),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4, metalness: 0.35 })
    );
    doorMesh.position.set(side * (halfW + 0.02), 1.75, 4.25);
    doorMesh.userData.closedZ = 4.25;
    doorMesh.userData.openZ = 2.85;
    root.add(doorMesh);
    if (side < 0) doorsLeft.push(doorMesh);
    else doorsRight.push(doorMesh);

    // Overhead Chrome Luggage Racks running above both rows of windows
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 8.0), rackMat);
    rack.position.set(side * (halfW - 0.34), 2.74, -1.2);
    root.add(rack);

    // Exterior Coach Name Board
    const sideBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.34),
      new THREE.MeshBasicMaterial({
        map: createSignTexture(`COACH S${coachIndex} · ${spec.name.toUpperCase()}`, 'KERALA RAILWAYS', '#0f172a', '#fde047'),
      })
    );
    sideBoard.position.set(side * (halfW + 0.09), 1.18, -1.2);
    sideBoard.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    root.add(sideBoard);
  }

  // 4. 6 Numbered Cushioned Window Seats + Live Seated NPC Passengers in alternate seats
  const npcShirts = ['#f59e0b', '#059669', '#db2777', '#2563eb', '#9333ea', '#dc2626'];
  for (let s = 0; s < 6; s++) {
    const off = getCoachSeatLocalOffset(s);
    // Leave seats 0, 1, 2 open for players & friends; put friendly Kerala NPC passengers in seats 3 & 5!
    const hasNpc = (s === 3 || s === 5) && coachIndex % 2 === 1 || (s === 4 && coachIndex % 2 === 0);
    const seatGroup = buildSeatAndNpcPassenger(s, hasNpc, npcShirts[(s + coachIndex) % npcShirts.length]);
    seatGroup.position.set(off.lx, 0.66, off.lz);
    root.add(seatGroup);
  }

  // 5. Roof with Spinning Interior Ceiling Fans & Warm Interior Lights
  const roofMesh = new THREE.Group();
  const roofSlab = new THREE.Mesh(
    new THREE.BoxGeometry(COACH_WIDTH + 0.08, 0.24, COACH_LENGTH + 0.1),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5, metalness: 0.25 })
  );
  roofSlab.position.y = 3.34;
  roofMesh.add(roofSlab);

  const ceilingFans: THREE.Object3D[] = [];
  const fanBladeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.6, roughness: 0.3 });
  const cabinLightMat = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: '#fef08a',
    emissiveIntensity: 1.4,
  });

  for (const fz of [-3.2, 0, 3.2]) {
    const fanHub = new THREE.Group();
    fanHub.position.set(0, 3.08, fz);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), darkMat);
    stem.position.y = 0.12;
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.02, 0.11), fanBladeMat);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.86), fanBladeMat);
    fanHub.add(stem, bladeA, bladeB);
    roofMesh.add(fanHub);
    ceilingFans.push(fanHub);

    // Warm fluorescent cabin tube light beside each fan
    const tube = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 1.1), cabinLightMat);
    tube.position.set(0.55, 3.19, fz);
    const tube2 = tube.clone();
    tube2.position.x = -0.55;
    roofMesh.add(tube, tube2);
  }
  root.add(roofMesh);

  // 6. Steel Bogie Wheels
  const wheels: THREE.Object3D[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.2, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wz of [-4.0, -2.7, 2.7, 4.0]) {
    const axle = new THREE.Group();
    axle.position.set(0, 0.38, wz);
    const wL = new THREE.Mesh(wheelGeo, darkMat);
    wL.position.x = -0.88;
    const wR = new THREE.Mesh(wheelGeo, darkMat);
    wR.position.x = 0.88;
    axle.add(wL, wR);
    root.add(axle);
    wheels.push(axle);
  }

  return {
    coachIndex,
    root,
    roofMesh,
    doorsLeft,
    doorsRight,
    ceilingFans,
    wheels,
  };
}

/**
 * Builds the COMPLETE Kerala Railway Network across all 14 districts:
 * - Continuous double-track broad gauge (x=86 Southbound & x=93 Northbound, z=-585..+585)
 * - Steel-truss Railway River Bridge
 * - 2 Scenic Railway Tunnels
 * - All 14 Enterable Railway Stations (platforms, ticket counters, waiting rooms, canopies, yellow boards)
 * - 7 Animated Highway Level Crossings with red/white boom arms & flashing warning lights
 * - Block Signals along the corridor
 * - 2 Detailed Walk-In Trains (Malabar Express & Vande Kerala Passenger)
 */
export function buildKeralaRailwaySystem(
  scene: THREE.Scene,
  textures: VillageTextureSet
): KeralaRailwayBuildResult {
  const staticColliders: SolidCollider[] = [];
  const staticInteractables: InteractableTarget[] = [];
  const crossings: LevelCrossingRig[] = [];
  const signals: RailSignalRig[] = [];
  const trains = new Map<string, TrainRig>();

  const railLen = RAIL_MAX_Z - RAIL_MIN_Z; // 1170m
  const railMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.82, roughness: 0.28 });
  const ballastMat = new THREE.MeshStandardMaterial({ color: '#6b655d', roughness: 0.96 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: '#5c4028', roughness: 0.9 });

  // 1. Continuous Double-Track Ballast Bed & 4 Steel Rails
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.14, railLen), ballastMat);
  ballast.position.set(RAIL_CORRIDOR_CENTER_X, 0.05, 0);
  ballast.receiveShadow = true;
  scene.add(ballast);

  for (const trackX of [RAIL_TRACK_SOUTH_X, RAIL_TRACK_NORTH_X]) {
    for (const dx of [-0.85, 0.85]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, railLen), railMat);
      rail.position.set(trackX + dx, 0.16, 0);
      scene.add(rail);
    }
  }

  // Instanced Sleepers for both tracks (fast single draw call!)
  const sleeperStep = 2.0;
  const sleeperZCoords: number[] = [];
  for (let z = RAIL_MIN_Z + 2; z <= RAIL_MAX_Z - 2; z += sleeperStep) {
    sleeperZCoords.push(z);
  }
  const sleeperGeo = new THREE.BoxGeometry(2.65, 0.08, 0.26);
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperZCoords.length * 2);
  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (const z of sleeperZCoords) {
    for (const tx of [RAIL_TRACK_SOUTH_X, RAIL_TRACK_NORTH_X]) {
      dummy.position.set(tx, 0.12, z);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  sleeperInst.computeBoundingSphere();
  scene.add(sleeperInst);

  // 2. Steel-Truss Railway Bridge spanning the Central Backwater River
  const riverZ = riverCenterZ(RAIL_CORRIDOR_CENTER_X);
  const railBridge = new THREE.Group();
  railBridge.position.set(RAIL_CORRIDOR_CENTER_X, 0, riverZ);
  const trussMat = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.48, metalness: 0.55 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.88 });
  const bridgeLen = 26;
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.42, bridgeLen), concreteMat);
  bridgeDeck.position.y = 0.05;
  railBridge.add(bridgeDeck);
  for (const sx of [-6.0, 0, 6.0]) {
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, bridgeLen), trussMat);
    topBeam.position.set(sx, 5.2, 0);
    railBridge.add(topBeam);
    for (let bz = -11; bz <= 11; bz += 4.4) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.2, 0.32), trussMat);
      post.position.set(sx, 2.6, bz);
      railBridge.add(post);
    }
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 1.8), concreteMat);
    pier.position.set(sx, -1.6, 0);
    railBridge.add(pier);
  }
  for (let bz = -10; bz <= 10; bz += 5) {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.28, 0.28), trussMat);
    cross.position.set(0, 5.2, bz);
    railBridge.add(cross);
  }
  scene.add(railBridge);

  // 3. 2 Scenic Double-Track Railway Tunnels
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.92 });
  const hillMat = new THREE.MeshStandardMaterial({ color: '#3b6b33', roughness: 0.9 });
  for (const tun of KERALA_RAIL_TUNNELS) {
    const tg = new THREE.Group();
    tg.position.set(RAIL_CORRIDOR_CENTER_X, 0, tun.z);
    for (const sx of [-6.6, 6.6]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.2, tun.length), stoneMat);
      wall.position.set(sx, 3.1, 0);
      tg.add(wall);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(14.6, 1.6, tun.length), stoneMat);
    roof.position.set(0, 6.4, 0);
    const mound = new THREE.Mesh(new THREE.SphereGeometry(12.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hillMat);
    mound.position.set(0, 5.8, 0);
    mound.scale.set(1.15, 0.45, 1.1);
    const portalSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 1.1),
      new THREE.MeshBasicMaterial({ map: createSignTexture(tun.name.toUpperCase(), 'KERALA RAIL TUNNEL', '#1c1917', '#fde047') })
    );
    portalSign.position.set(0, 6.3, tun.length / 2 + 0.08);
    const portalSignBack = portalSign.clone();
    portalSignBack.position.z = -tun.length / 2 - 0.08;
    portalSignBack.rotation.y = Math.PI;
    tg.add(roof, mound, portalSign, portalSignBack);
    scene.add(tg);
  }

  // 4. All 14 Enterable Kerala District Railway Stations!
  const platformMat = new THREE.MeshStandardMaterial({ color: '#a8a29e', roughness: 0.86 });
  const safetyLineMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.5 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.55, metalness: 0.25 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.5, roughness: 0.4 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f5ebd6', map: textures.plasterMap, roughness: 0.85 });
  const roofTileMat = new THREE.MeshStandardMaterial({ color: '#b4492d', map: textures.terracottaMap, roughness: 0.78 });
  const benchMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 });

  for (const stn of KERALA_RAILWAY_STATIONS) {
    const sg = new THREE.Group();
    sg.position.set(RAIL_CORRIDOR_CENTER_X, 0, stn.z);
    const len = stn.platformLength;

    // West Platform (Platform 1 — serves Track 1 Southbound x=86, centered at local x = -7.6)
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.72, len), platformMat);
    p1.position.set(-7.6, 0.36, 0);
    p1.receiveShadow = true;
    const p1Line = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, len - 0.5), safetyLineMat);
    p1Line.position.set(-5.95, 0.74, 0);
    sg.add(p1, p1Line);

    // East Platform (Platform 2 — serves Track 2 Northbound x=93, centered at local x = +7.6)
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.72, len), platformMat);
    p2.position.set(7.8, 0.36, 0);
    p2.receiveShadow = true;
    const p2Line = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, len - 0.5), safetyLineMat);
    p2Line.position.set(5.85, 0.74, 0);
    sg.add(p2, p2Line);

    // Level pedestrian access walkway across both platforms at south end
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.16, 2.4), platformMat);
    walkway.position.set(0, 0.09, len / 2 + 1.4);
    sg.add(walkway);

    // Platform Canopies & Steel Pillars
    for (const cx of [-7.6, 7.8]) {
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, len * 0.72), canopyMat);
      canopy.position.set(cx, 3.85, 0);
      sg.add(canopy);
      for (let pz = -len * 0.3; pz <= len * 0.3 + 0.1; pz += len * 0.3) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.2, 8), pillarMat);
        pillar.position.set(cx, 2.25, pz);
        sg.add(pillar);
      }
      // Classic Indian Railways Yellow Station Nameboards at both ends!
      const boardTex = createSignTexture(stn.name.toUpperCase(), `${stn.code} · PLATFORM ${cx < 0 ? 1 : 2}`, '#facc15', '#111827');
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 4.6), new THREE.MeshBasicMaterial({ map: boardTex }));
      board.position.set(cx, 2.15, -len * 0.38);
      sg.add(board);
      // Platform waiting benches
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 2.8), benchMat);
      bench.position.set(cx + (cx < 0 ? -0.9 : 0.9), 0.96, 3.2);
      sg.add(bench);
    }

    // Enterable Station Building (Ticket Counter + Waiting Hall on East Platform x = +12.5)
    const bldgX = 12.6;
    const bldgW = 5.4;
    const bldgL = 14.0;
    const bFloor = new THREE.Mesh(new THREE.BoxGeometry(bldgW, 0.72, bldgL), platformMat);
    bFloor.position.set(bldgX, 0.36, 0);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, bldgL), wallMat);
    backWall.position.set(bldgX + bldgW / 2 - 0.16, 2.5, 0);
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(bldgW, 3.6, 0.32), wallMat);
    northWall.position.set(bldgX, 2.5, -bldgL / 2 + 0.16);
    const southWall = northWall.clone();
    southWall.position.z = bldgL / 2 - 0.16;
    const bRoof = new THREE.Mesh(new THREE.BoxGeometry(bldgW + 1.2, 0.35, bldgL + 1.2), roofTileMat);
    bRoof.position.set(bldgX, 4.45, 0);
    sg.add(bFloor, backWall, northWall, southWall, bRoof);

    // Ticket Counter Booth inside station hall
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 4.2), benchMat);
    counter.position.set(bldgX + 0.8, 1.32, -2.8);
    const ticketSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.72),
      new THREE.MeshBasicMaterial({ map: createSignTexture('TICKET COUNTER', `${stn.code} · BOOK RAIL PASS`, '#0f766e', '#fef08a') })
    );
    ticketSign.position.set(bldgX - 0.05, 3.05, -2.8);
    ticketSign.rotation.y = -Math.PI / 2;

    // Waiting Room Benches inside station hall
    const waitBench = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 3.4), benchMat);
    waitBench.position.set(bldgX + 0.6, 0.96, 3.2);

    // Main Facade Signboard facing Platform & Village
    const mainSign = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 1.3),
      new THREE.MeshBasicMaterial({ map: createSignTexture(`${stn.name.toUpperCase()} (${stn.code})`, 'INDIAN RAILWAYS · KERALA MAIN LINE', '#facc15', '#111827') })
    );
    mainSign.position.set(bldgX - bldgW / 2 - 0.06, 4.3, 0);
    mainSign.rotation.y = -Math.PI / 2;
    sg.add(counter, ticketSign, waitBench, mainSign);

    scene.add(sg);

    // Solid Station Building Wall Colliders (Enterable from Platform 2 west side!)
    const wx = RAIL_CORRIDOR_CENTER_X + bldgX;
    staticColliders.push(
      {
        id: `col_${stn.id}_back`,
        kind: 'box',
        category: 'building',
        label: `${stn.name} Station Wall`,
        minX: wx + bldgW / 2 - 0.4,
        maxX: wx + bldgW / 2 + 0.25,
        minZ: stn.z - bldgL / 2,
        maxZ: stn.z + bldgL / 2,
      },
      {
        id: `col_${stn.id}_north`,
        kind: 'box',
        category: 'wall',
        label: `${stn.name} Station Wall`,
        minX: wx - bldgW / 2,
        maxX: wx + bldgW / 2,
        minZ: stn.z - bldgL / 2 - 0.2,
        maxZ: stn.z - bldgL / 2 + 0.35,
      },
      {
        id: `col_${stn.id}_south`,
        kind: 'box',
        category: 'wall',
        label: `${stn.name} Station Wall`,
        minX: wx - bldgW / 2,
        maxX: wx + bldgW / 2,
        minZ: stn.z + bldgL / 2 - 0.35,
        maxZ: stn.z + bldgL / 2 + 0.2,
      },
      {
        id: `col_${stn.id}_counter`,
        kind: 'box',
        category: 'furniture',
        label: `${stn.name} Ticket Counter`,
        minX: wx + 0.1,
        maxX: wx + 1.6,
        minZ: stn.z - 4.9,
        maxZ: stn.z - 0.7,
      }
    );

    // Ticket Counter & Waiting Room Interactables
    staticInteractables.push(
      {
        id: `ticket_${stn.id}`,
        kind: 'station_ticket',
        label: `Buy Train Ticket & View Schedule (${stn.name})`,
        hintKey: 'E',
        x: wx - 2.6,
        y: 0.72,
        z: stn.z - 2.8,
        refId: stn.id,
      },
      {
        id: `ticket_west_${stn.id}`,
        kind: 'station_ticket',
        label: `Station Schedule & Tickets (${stn.name})`,
        hintKey: 'E',
        x: RAIL_CORRIDOR_CENTER_X - 7.6,
        y: 0.72,
        z: stn.z,
        refId: stn.id,
      },
      {
        id: `wait_${stn.id}`,
        kind: 'station_waiting',
        label: `Sit in Waiting Room (${stn.name})`,
        hintKey: 'E',
        x: wx - 0.8,
        y: 0.72,
        z: stn.z + 3.2,
        refId: stn.id,
      }
    );
  }

  // 5. 7 Automated Level Crossings with Striped Red/White Boom Gates & Flashing Lights
  const postMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.5 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 });
  const whiteStripeMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 });
  const plankMat = new THREE.MeshStandardMaterial({ color: '#44403c', roughness: 0.9 });

  for (const lc of KERALA_LEVEL_CROSSINGS) {
    const lcg = new THREE.Group();
    lcg.position.set(RAIL_CORRIDOR_CENTER_X, 0, lc.z);

    // Flush Road Crossing Deck across both tracks so vehicles glide smoothly when gates are open
    const deck = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.14, lc.roadHalfWidth * 2 + 0.4), plankMat);
    deck.position.y = 0.08;
    lcg.add(deck);

    const westGates: THREE.Object3D[] = [];
    const eastGates: THREE.Object3D[] = [];
    const lampLeftMeshes: THREE.Mesh[] = [];
    const lampRightMeshes: THREE.Mesh[] = [];

    const buildGatePivot = (gx: number, gz: number, boomDirZ: number) => {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.42), postMat);
      stand.position.set(gx, 0.68, gz);
      lcg.add(stand);

      const pivot = new THREE.Group();
      pivot.position.set(gx, 1.15, gz);
      // Striped red & white boom arm spanning half the 14m highway (7.2m)
      const segCount = 6;
      const segLen = 7.2 / segCount;
      for (let i = 0; i < segCount; i++) {
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.16, segLen),
          i % 2 === 0 ? redStripeMat : whiteStripeMat
        );
        seg.position.set(0, 0, boomDirZ * (i + 0.5) * segLen);
        pivot.add(seg);
      }
      lcg.add(pivot);
      return pivot;
    };

    // West side gates (x = 81.2 -> local -8.3) & East side gates (x = 97.8 -> local +8.3)
    westGates.push(buildGatePivot(-8.3, -lc.roadHalfWidth - 0.5, 1));
    westGates.push(buildGatePivot(-8.3, lc.roadHalfWidth + 0.5, -1));
    eastGates.push(buildGatePivot(8.3, -lc.roadHalfWidth - 0.5, 1));
    eastGates.push(buildGatePivot(8.3, lc.roadHalfWidth + 0.5, -1));

    // Warning Signal Posts with Alternating Red Flashing Lights on both highway approaches
    for (const side of [-1, 1]) {
      const px = side * 9.2;
      const pz = side * (lc.roadHalfWidth + 1.4);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.2, 8), postMat);
      pole.position.set(px, 2.1, pz);
      const crossBoard = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.85, 2.2),
        new THREE.MeshBasicMaterial({ map: createSignTexture('RAIL CROSSING', 'STOP WHEN FLASHING', '#facc15', '#991b1b') })
      );
      crossBoard.position.set(px, 3.6, pz);

      const lampL = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 10),
        new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.1 })
      );
      lampL.position.set(px, 2.75, pz - 0.42);
      const lampR = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 10, 10),
        new THREE.MeshStandardMaterial({ color: '#7f1d1d', emissive: '#ef4444', emissiveIntensity: 0.1 })
      );
      lampR.position.set(px, 2.75, pz + 0.42);

      lcg.add(pole, crossBoard, lampL, lampR);
      lampLeftMeshes.push(lampL);
      lampRightMeshes.push(lampR);
    }

    scene.add(lcg);
    crossings.push({
      id: lc.id,
      z: lc.z,
      westGates,
      eastGates,
      lampLeftMeshes,
      lampRightMeshes,
    });
  }

  // 6. Block Railway Signals (Red / Amber / Green Aspect Lights)
  const signalZs = [-500, -345, -210, -110, 5, 55, 165, 260, 355, 495];
  for (const sz of signalZs) {
    for (const trackX of [RAIL_TRACK_SOUTH_X, RAIL_TRACK_NORTH_X]) {
      const sx = trackX === RAIL_TRACK_SOUTH_X ? trackX - 2.6 : trackX + 2.6;
      const sg = new THREE.Group();
      sg.position.set(sx, 0, sz);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 8), postMat);
      mast.position.y = 2.6;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.4, 0.42), postMat);
      head.position.y = 4.6;
      const redLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#450a0a', emissive: '#ef4444', emissiveIntensity: 0.1 })
      );
      redLight.position.set(0, 5.02, 0.22);
      const amberLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#451a03', emissive: '#f59e0b', emissiveIntensity: 0.1 })
      );
      amberLight.position.set(0, 4.6, 0.22);
      const greenLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshStandardMaterial({ color: '#052e16', emissive: '#22c55e', emissiveIntensity: 2.2 })
      );
      greenLight.position.set(0, 4.18, 0.22);
      sg.add(mast, head, redLight, amberLight, greenLight);
      scene.add(sg);
      signals.push({ z: sz, trackX, redLight, amberLight, greenLight });
    }
  }

  // 7. Build Both Detailed Walk-In Trains!
  for (const spec of KERALA_TRAINS) {
    const coaches: TrainCoachRig[] = [];
    const loco = buildDetailedLocomotive(spec);
    scene.add(loco.root);
    coaches.push(loco);
    for (let c = 1; c <= spec.coachCount; c++) {
      const coach = buildWalkInPassengerCoach(spec, c);
      scene.add(coach.root);
      coaches.push(coach);
    }
    trains.set(spec.id, { spec, coaches });
  }

  return {
    trains,
    crossings,
    signals,
    staticColliders,
    staticInteractables,
  };
}
