import * as THREE from 'three';
import {
  HIGHWAY_X_SPINES,
  HIGHWAY_Z_BANDS,
  KERALA_DISTRICTS,
  KERALA_GLASS_BRIDGES,
  KERALA_HARBOURS,
  KERALA_HOSPITALS,
  KERALA_PETROL_STATIONS,
  KERALA_ROUNDABOUTS,
  KERALA_TUNNELS,
} from '../shared/keralaDistricts';
import type { InteractableTarget, SolidCollider } from '../shared/types';
import { createSignTexture, type VillageTextureSet } from './textures';
import {
  HIGHWAY_HALF_WIDTH,
  getHighwayDirectionBoardSpecs,
  getHighwayRoadsideLampCoords,
  getHighwayRoadsideTreeCoords,
  groundHeightAt,
  isClearForRoadsideProp,
  isInWater,
  isNearHighwayIntersection,
  isRoadClearanceZone,
  riverCenterZ,
} from './worldLogic';

export interface HospitalRig {
  id: string;
  name: string;
  x: number;
  z: number;
  roofGroup: THREE.Group;
  doorPivot: THREE.Group;
  doorOpen: boolean;
}

export interface PetrolStationRig {
  id: string;
  name: string;
  x: number;
  z: number;
  hoseMesh: THREE.Mesh;
}

export interface WalkableShipRig {
  id: string;
  name: string;
  vesselName: string;
  vesselType: 'ship' | 'houseboat' | 'fishing_boat' | 'tourist_boat';
  root: THREE.Group;
  x: number;
  z: number;
  baseY: number;
  halfW: number;
  halfL: number;
  deckY: number;
}

export interface TrafficSignalRig {
  red: THREE.Mesh;
  amber: THREE.Mesh;
  green: THREE.Mesh;
  phaseOffset: number;
}

export interface KeralaWorldExtensions {
  hospitals: Map<string, HospitalRig>;
  petrolStations: Map<string, PetrolStationRig>;
  ships: Map<string, WalkableShipRig>;
  trafficSignals: TrafficSignalRig[];
  highwayLamps: THREE.Mesh[];
}

/**
 * Builds the entire 14-District connected Kerala Open World:
 *  - Continuous Highway Network (NH-66 Coastal, MC Road Central, High Range Mountain, 7 cross-roads)
 *  - Highway dividers, median shrubs, 10 roundabouts, 3 drive-through tunnels, cycling traffic signals
 *  - All 14 District Entrance Arches & Green Roadside Tourist Information Boards
 *  - Iconic Kerala Landmarks (Kovalam Lighthouse, Varkala Cliff, Padmanabhaswamy Gopuram, Jatayu Rock,
 *    Idukki & Banasura Arch Dams, Fort Kochi Chinese Nets, Bekal/St.Angelo/Palakkad Forts, Munnar Tea Hills,
 *    Waterfalls, Botanical Parks & Fountains)
 *  - 5 Fully Enterable Hospitals with solid walls, toggleable doors, reception, doctor rooms, beds, pharmacy, ambulances
 *  - 6 Working Petrol Stations with visible animated 3D fuel hose, convenience shop & service bay
 *  - 4 Walkable Harbours & Ships / Houseboats / Boats
 *  - 4 Accessible Mountain Glass Bridges, Suspension Bridges & Skywalks
 */
export function buildKeralaWorldExtensions(
  scene: THREE.Scene,
  textures: VillageTextureSet,
  staticInteractables: InteractableTarget[],
  colliders: SolidCollider[]
): KeralaWorldExtensions {
  const hospitals = new Map<string, HospitalRig>();
  const petrolStations = new Map<string, PetrolStationRig>();
  const ships = new Map<string, WalkableShipRig>();
  const trafficSignals: TrafficSignalRig[] = [];
  const highwayLamps: THREE.Mesh[] = [];

  // Shared materials to minimize draw calls & memory
  const highwayMat = new THREE.MeshStandardMaterial({
    map: textures.roadMap,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.86 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.55, metalness: 0.65 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: '#6b645c', roughness: 0.92 });
  const lateriteMat = new THREE.MeshStandardMaterial({ color: '#9c4b34', roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#784826', map: textures.woodMap, roughness: 0.72 });
  const whitePlasterMat = new THREE.MeshStandardMaterial({ color: '#f4f6f4', map: textures.plasterMap, roughness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#a5f3fc',
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.45,
    clearcoat: 1.0,
  });

  // =========================================================================
  // 1. CONTINUOUS CONNECTED KERALA HIGHWAY NETWORK (14m TWO-WAY, ZERO OBSTACLES)
  // =========================================================================
  const highwayWidth = HIGHWAY_HALF_WIDTH * 2; // 14.0m wide comfortable two-way asphalt
  const junctionAsphaltMat = new THREE.MeshStandardMaterial({
    color: '#4e545a',
    roughness: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const yellowLineMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const whiteLineMat = new THREE.MeshBasicMaterial({
    color: '#f1f5f9',
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const addHighwaySegment = (w: number, len: number, x: number, z: number, rotY = 0, y = 0.045) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), highwayMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotY;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
  };

  // Three long North-South Highway Spines spanning Kasaragod (-567) to Thiruvananthapuram (+567)
  for (const hx of HIGHWAY_X_SPINES) {
    // Split cleanly at central river crossing for wide two-way bridges
    const rz = riverCenterZ(hx);
    const northLen = Math.abs(-567 - (rz - 10));
    addHighwaySegment(highwayWidth, northLen, hx, (-567 + (rz - 10)) / 2, 0, 0.044);
    const southLen = Math.abs(567 - (rz + 10));
    addHighwaySegment(highwayWidth, southLen, hx, (567 + (rz + 10)) / 2, 0, 0.044);

    // Wide two-way Highway River Bridges on NH-66 (-140) and High Range (+140) (x=0 has wide wooden bridge)
    if (hx !== 0) {
      const br = new THREE.Group();
      br.position.set(hx, 0, rz);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(highwayWidth + 0.8, 0.45, 22), concreteMat);
      deck.position.y = 0.42;
      br.add(deck);
      for (const sx of [-(HIGHWAY_HALF_WIDTH + 0.15), HIGHWAY_HALF_WIDTH + 0.15]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 22), concreteMat);
        rail.position.set(sx, 1.1, 0);
        br.add(rail);
      }
      scene.add(br);
    }
  }

  // Seven East-West Cross-District Highways linking NH-66 (-140), MC Road (0), and High Range (+140)
  for (const hz of HIGHWAY_Z_BANDS) {
    addHighwaySegment(highwayWidth, 294, 0, hz, Math.PI / 2, 0.049);
  }

  // FLUSH FLAT PAINTED DOUBLE-YELLOW LANE DIVIDERS (Zero physical height, NEVER blocks vehicle movement!)
  const nsStripes: Array<[number, number]> = [];
  for (const hx of HIGHWAY_X_SPINES) {
    for (let z = -548; z <= 548; z += 20) {
      if (isNearHighwayIntersection(hx, z, 15)) continue;
      if (Math.abs(z - riverCenterZ(hx)) < 16) continue;
      nsStripes.push([hx - 0.22, z], [hx + 0.22, z]);
    }
  }
  const ewStripes: Array<[number, number]> = [];
  for (const hz of HIGHWAY_Z_BANDS) {
    for (let x = -124; x <= 124; x += 20) {
      if (isNearHighwayIntersection(x, hz, 15)) continue;
      ewStripes.push([x, hz - 0.22], [x, hz + 0.22]);
    }
  }

  const dummy = new THREE.Object3D();
  const stripePlaneGeo = new THREE.PlaneGeometry(0.16, 12.5);
  stripePlaneGeo.rotateX(-Math.PI / 2);
  const totalStripes = nsStripes.length + ewStripes.length;
  const dividerLineInst = new THREE.InstancedMesh(stripePlaneGeo, yellowLineMat, totalStripes);
  let sIdx = 0;
  for (const [sx, sz] of nsStripes) {
    dummy.position.set(sx, 0.068, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dividerLineInst.setMatrixAt(sIdx++, dummy.matrix);
  }
  for (const [sx, sz] of ewStripes) {
    dummy.position.set(sx, 0.068, sz);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dividerLineInst.setMatrixAt(sIdx++, dummy.matrix);
  }
  dividerLineInst.instanceMatrix.needsUpdate = true;
  scene.add(dividerLineInst);

  // =========================================================================
  // 2. CLEAR UNOBSTRUCTED INTERSECTIONS, WIDE TUNNELS & CORNER TRAFFIC SIGNALS
  // =========================================================================
  const junctionApronGeo = new THREE.PlaneGeometry(15.2, 15.2);
  junctionApronGeo.rotateX(-Math.PI / 2);
  const crosswalkGeo = new THREE.PlaneGeometry(0.65, 2.8);
  crosswalkGeo.rotateX(-Math.PI / 2);

  for (const rb of KERALA_ROUNDABOUTS) {
    // Clean solid dark-asphalt junction box — eliminates overlapping lane textures and keeps junctions 100% open!
    const apron = new THREE.Mesh(junctionApronGeo, junctionAsphaltMat);
    apron.position.set(rb.x, 0.056, rb.z);
    apron.receiveShadow = true;
    scene.add(apron);

    // Subtle flush painted intersection guide ring (pure flat paint, zero height, zero collision!)
    const paintedRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.95, 24),
      yellowLineMat
    );
    paintedRing.rotation.x = -Math.PI / 2;
    paintedRing.position.set(rb.x, 0.068, rb.z);
    scene.add(paintedRing);

    // Flush painted pedestrian crosswalk bars on all 4 junction approaches
    for (const barOff of [-4.5, -2.7, -0.9, 0.9, 2.7, 4.5]) {
      for (const dir of [-9.4, 9.4]) {
        const cwNS = new THREE.Mesh(crosswalkGeo, whiteLineMat);
        cwNS.position.set(rb.x + barOff, 0.068, rb.z + dir);
        const cwEW = new THREE.Mesh(crosswalkGeo, whiteLineMat);
        cwEW.rotation.y = Math.PI / 2;
        cwEW.position.set(rb.x + dir, 0.068, rb.z + barOff);
        scene.add(cwNS, cwEW);
      }
    }

    // Cycling traffic signal pole placed strictly on the outer sidewalk corner (outside ±7m road!)
    const sigX = rb.x + HIGHWAY_HALF_WIDTH + 2.4;
    const sigZ = rb.z + HIGHWAY_HALF_WIDTH + 2.4;
    if (!isRoadClearanceZone(sigX, sigZ, 0.8)) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 5.4, 8), darkMetalMat);
      pole.position.set(sigX, 2.7, sigZ);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.45), darkMetalMat);
      box.position.set(sigX, 4.8, sigZ);
      const makeBulb = (color: string, dy: number) => {
        const b = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 8, 8),
          new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.15 })
        );
        b.position.set(sigX, 4.8 + dy, sigZ + 0.24);
        scene.add(b);
        return b;
      };
      const red = makeBulb('#ef4444', 0.42);
      const amber = makeBulb('#f59e0b', 0);
      const green = makeBulb('#22c55e', -0.42);
      scene.add(pole, box);
      trafficSignals.push({ red, amber, green, phaseOffset: rb.x * 0.02 + rb.z * 0.01 });
    }
  }

  // Wide Drive-Through Mountain Tunnels (radius 9.2m -> generous clearance around 14m two-way highway!)
  for (const tun of KERALA_TUNNELS) {
    const tg = new THREE.Group();
    tg.position.set(tun.x, 0, tun.z);
    tg.rotation.y = tun.rotY;
    const archShell = new THREE.Mesh(
      new THREE.CylinderGeometry(9.2, 9.5, tun.length, 16, 1, true, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9, side: THREE.DoubleSide })
    );
    archShell.rotation.z = Math.PI / 2;
    archShell.rotation.y = Math.PI / 2;
    archShell.position.y = 0.2;
    const innerGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.14, tun.length - 4),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 1.5 })
    );
    innerGlow.position.set(0, 8.4, 0);
    const tSign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, 1.6),
      new THREE.MeshBasicMaterial({ map: createSignTexture(tun.name.toUpperCase(), 'TWO-WAY TUNNEL · HEADLIGHTS ON', '#14532d', '#fef08a') })
    );
    tSign.position.set(0, 8.8, tun.length / 2 + 0.25);
    tg.add(archShell, innerGlow, tSign);
    scene.add(tg);
    highwayLamps.push(innerGlow);
  }

  // =========================================================================
  // 3. ROADSIDE STREETLIGHTS, TREES & GREEN TOURIST DIRECTION BOARDS
  // =========================================================================
  // 3a. Instanced Roadside Streetlights along all highway sidewalks (±8.5m off centerlines)
  const lampSpecs = getHighwayRoadsideLampCoords();
  if (lampSpecs.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 5.4, 6);
    poleGeo.translate(0, 2.7, 0);
    const armGeo = new THREE.BoxGeometry(0.12, 0.12, 1.6);
    armGeo.translate(0, 5.35, 0.75);
    const bulbGeo = new THREE.SphereGeometry(0.22, 8, 8);
    bulbGeo.translate(0, 5.2, 1.45);

    const poleInst = new THREE.InstancedMesh(poleGeo, darkMetalMat, lampSpecs.length);
    const armInst = new THREE.InstancedMesh(armGeo, darkMetalMat, lampSpecs.length);
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: '#fff7d6',
      emissive: '#facc15',
      emissiveIntensity: 0.35,
    });
    const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampSpecs.length);

    lampSpecs.forEach((lp, i) => {
      const gy = Math.max(0, groundHeightAt(lp.x, lp.z));
      dummy.position.set(lp.x, gy, lp.z);
      dummy.rotation.set(0, lp.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      armInst.setMatrixAt(i, dummy.matrix);
      bulbInst.setMatrixAt(i, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    scene.add(poleInst, armInst, bulbInst);
    highwayLamps.push(bulbInst);
  }

  // 3b. Instanced Roadside Avenue Trees neatly planted along sidewalks/verges (±10.8m off road!)
  const roadsideTrees = getHighwayRoadsideTreeCoords();
  if (roadsideTrees.length > 0) {
    const rTrunkGeo = new THREE.CylinderGeometry(0.2, 0.32, 4.6, 6);
    rTrunkGeo.translate(0, 2.3, 0);
    const rCrownGeo = new THREE.DodecahedronGeometry(2.35, 0);
    rCrownGeo.translate(0, 5.3, 0);
    const rTrunks = new THREE.InstancedMesh(
      rTrunkGeo,
      new THREE.MeshStandardMaterial({ color: '#614129', roughness: 0.92 }),
      roadsideTrees.length
    );
    const rCrowns = new THREE.InstancedMesh(
      rCrownGeo,
      new THREE.MeshStandardMaterial({ color: '#2b7a34', roughness: 0.82 }),
      roadsideTrees.length
    );
    const rTint = new THREE.Color();
    roadsideTrees.forEach((rt, i) => {
      const gy = Math.max(0, groundHeightAt(rt.x, rt.z));
      dummy.position.set(rt.x, gy - 0.1, rt.z);
      dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
      dummy.scale.set(rt.scale, rt.scale * (rt.variant === 0 ? 1.15 : 0.95), rt.scale);
      dummy.updateMatrix();
      rTrunks.setMatrixAt(i, dummy.matrix);
      rCrowns.setMatrixAt(i, dummy.matrix);
      rTint.setHSL(0.28 + (rt.variant - 1) * 0.025, 0.52, 0.27 + (i % 3) * 0.035);
      rCrowns.setColorAt(i, rTint);
    });
    rTrunks.instanceMatrix.needsUpdate = true;
    rCrowns.instanceMatrix.needsUpdate = true;
    if (rCrowns.instanceColor) rCrowns.instanceColor.needsUpdate = true;
    rTrunks.computeBoundingSphere();
    rCrowns.computeBoundingSphere();
    scene.add(rTrunks, rCrowns);
  }

  // =========================================================================
  // 4. ALL 14 KERALA DISTRICTS: WIDE ENTRANCE ARCHES, GREEN TOURIST BOARDS & LANDMARKS
  // =========================================================================
  const addGreenTouristBoard = (
    title: string,
    subtitle: string,
    x: number,
    z: number,
    refId: string,
    rotY = 0,
    boardId?: string
  ) => {
    // Strictly never place a tourist board on road pavement
    if (isRoadClearanceZone(x, z, 1.0)) return;
    const gy = Math.max(0, groundHeightAt(x, z));
    const g = new THREE.Group();
    g.position.set(x, gy, z);
    g.rotation.y = rotY;
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 6), darkMetalMat);
    p1.position.set(-1.8, 1.8, 0);
    const p2 = p1.clone();
    p2.position.x = 1.8;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 1.85, 0.14),
      new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.48 })
    );
    board.position.set(0, 2.95, 0);
    const borderFrame = new THREE.Mesh(
      new THREE.BoxGeometry(4.52, 1.96, 0.1),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 })
    );
    borderFrame.position.set(0, 2.95, -0.02);
    const faceTex = createSignTexture(title, subtitle, '#14532d', '#ffffff');
    const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, side: THREE.DoubleSide });
    const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.68), faceMat);
    faceFront.position.set(0, 2.95, 0.09);
    const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.68), faceMat);
    faceBack.position.set(0, 2.95, -0.09);
    faceBack.rotation.y = Math.PI;
    g.add(p1, p2, borderFrame, board, faceFront, faceBack);
    scene.add(g);

    staticInteractables.push({
      id: boardId ?? `tboard_${refId}`,
      kind: 'district_board',
      label: `Read Tourist Guide: ${title}`,
      hintKey: 'E',
      x,
      y: gy,
      z: z + 1.8,
      refId,
    });
  };

  // Place green highway directional tourist boards cleanly along highway shoulders
  for (const db of getHighwayDirectionBoardSpecs()) {
    addGreenTouristBoard(db.title, db.subtitle, db.x, db.z, db.districtRef, db.rotY, db.id);
  }

  for (const dist of KERALA_DISTRICTS) {
    // Wide District Entrance Archway straddling the highway strictly from outer sidewalks (±9.4m!)
    if (dist.id !== 'thrissur') {
      const nearSpine = HIGHWAY_X_SPINES.find((hx) => Math.abs(dist.cx - hx) <= 18);
      const nearBand = HIGHWAY_Z_BANDS.find((hz) => Math.abs(dist.cz - hz) <= 18);
      let archX = dist.cx;
      let archZ = dist.cz - 24;
      let archRotY = 0;

      if (nearSpine !== undefined) {
        archX = nearSpine;
        archZ = nearBand !== undefined ? nearBand - 24 : dist.cz - 18;
        archRotY = 0;
      } else if (nearBand !== undefined) {
        archX = dist.cx;
        archZ = nearBand;
        archRotY = Math.PI / 2;
      }

      const pillarHalfSpan = HIGHWAY_HALF_WIDTH + 2.4; // ±9.4m -> 2.4m clear of asphalt!
      const lx = archX + (archRotY === 0 ? -pillarHalfSpan : 0);
      const lz = archZ + (archRotY === 0 ? 0 : -pillarHalfSpan);
      const rx = archX + (archRotY === 0 ? pillarHalfSpan : 0);
      const rz = archZ + (archRotY === 0 ? 0 : pillarHalfSpan);

      if (!isRoadClearanceZone(lx, lz, 0.9) && !isRoadClearanceZone(rx, rz, 0.9)) {
        const gy = Math.max(0, groundHeightAt(archX, archZ));
        const arch = new THREE.Group();
        arch.position.set(archX, gy, archZ);
        arch.rotation.y = archRotY;
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 6.8, 0.85), lateriteMat);
        pL.position.set(-pillarHalfSpan, 3.4, 0);
        const pR = pL.clone();
        pR.position.x = pillarHalfSpan;
        const topBeam = new THREE.Mesh(
          new THREE.BoxGeometry(pillarHalfSpan * 2 + 1.4, 1.9, 0.95),
          new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.55 })
        );
        topBeam.position.set(0, 6.7, 0);
        const signMat = new THREE.MeshBasicMaterial({
          map: createSignTexture(`WELCOME TO ${dist.name.toUpperCase()}`, dist.malayalamTag, '#14532d', '#fef08a'),
          side: THREE.DoubleSide,
        });
        const signFront = new THREE.Mesh(new THREE.PlaneGeometry(pillarHalfSpan * 2 - 0.6, 1.6), signMat);
        signFront.position.set(0, 6.7, 0.52);
        const signBack = new THREE.Mesh(new THREE.PlaneGeometry(pillarHalfSpan * 2 - 0.6, 1.6), signMat);
        signBack.position.set(0, 6.7, -0.52);
        signBack.rotation.y = Math.PI;
        arch.add(pL, pR, topBeam, signFront, signBack);
        scene.add(arch);
        colliders.push(
          { id: `arch_l_${dist.id}`, kind: 'circle', label: `${dist.name} Arch`, cx: lx, cz: lz, radius: 0.7 },
          { id: `arch_r_${dist.id}`, kind: 'circle', label: `${dist.name} Arch`, cx: rx, cz: rz, radius: 0.7 }
        );
      }
    }

    // Green Roadside Tourist Information Board for every district (strictly outside road clearance!)
    const primarySpot = dist.spots[0];
    if (primarySpot) {
      let bx = dist.cx + 10.5;
      let bz = dist.cz - 11;
      if (!isClearForRoadsideProp(bx, bz, 1.2)) {
        bx = dist.cx - 10.5;
        bz = dist.cz + 11;
      }
      if (isClearForRoadsideProp(bx, bz, 1.2)) {
        addGreenTouristBoard(
          `${dist.name} Tourism`,
          dist.spots.map((s) => s.name.split(' ')[0]).slice(0, 3).join(' · '),
          bx,
          bz,
          dist.id
        );
      }
    }

    for (const spot of dist.spots) {
      const sy = Math.max(0, groundHeightAt(spot.x, spot.z));
      if (spot.id === 'spot_kovalam') {
        // Kovalam Red-and-White Striped Lighthouse
        const lh = new THREE.Group();
        lh.position.set(spot.x, sy, spot.z);
        for (let seg = 0; seg < 6; seg++) {
          const m = new THREE.Mesh(
            new THREE.CylinderGeometry(1.4 - seg * 0.12, 1.52 - seg * 0.12, 3.0, 14),
            new THREE.MeshStandardMaterial({ color: seg % 2 === 0 ? '#dc2626' : '#f8fafc', roughness: 0.55 })
          );
          m.position.y = 1.5 + seg * 3.0;
          lh.add(m);
        }
        const lantern = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 0.95, 2.0, 12),
          new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 2.0 })
        );
        lantern.position.y = 19.0;
        lh.add(lantern);
        scene.add(lh);
        colliders.push({ id: 'col_kovalam_lh', kind: 'circle', label: 'Kovalam Lighthouse', cx: spot.x, cz: spot.z, radius: 1.9 });
      } else if (spot.kind === 'fort') {
        // Sea & Granite Forts (Bekal, St. Angelo, Palakkad)
        const fg = new THREE.Group();
        fg.position.set(spot.x, sy, spot.z);
        const wall = new THREE.Mesh(new THREE.CylinderGeometry(12, 13.5, 5.8, 12, 1, true), lateriteMat);
        wall.position.y = 2.9;
        const watchTower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 10.5, 12), lateriteMat);
        watchTower.position.set(-4, 5.2, -3);
        fg.add(wall, watchTower);
        scene.add(fg);
        colliders.push({ id: `col_fort_${spot.id}`, kind: 'circle', label: spot.name, cx: spot.x - 4, cz: spot.z - 3, radius: 3.8 });
      } else if (spot.kind === 'dam') {
        // Idukki Curved Arch Dam, Banasura, Malampuzha, Bhoothathankettu
        const dg = new THREE.Group();
        dg.position.set(spot.x, sy, spot.z);
        const damWall = new THREE.Mesh(new THREE.BoxGeometry(28, 13, 3.6), concreteMat);
        damWall.position.y = 6.5;
        const spill = new THREE.Mesh(
          new THREE.PlaneGeometry(9, 12),
          new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 0.35, transparent: true, opacity: 0.8 })
        );
        spill.position.set(0, 6.2, 1.9);
        dg.add(damWall, spill);
        scene.add(dg);
        colliders.push({
          id: `col_dam_${spot.id}`,
          kind: 'box',
          label: spot.name,
          minX: spot.x - 14,
          maxX: spot.x + 14,
          minZ: spot.z - 2.1,
          maxZ: spot.z + 2.1,
        });
      } else if (spot.kind === 'temple') {
        // Padmanabhaswamy Gopuram & Ananthapura Lake Temple
        const tg = new THREE.Group();
        tg.position.set(spot.x, sy, spot.z);
        const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.35, metalness: 0.55 });
        for (let tier = 0; tier < 5; tier++) {
          const w = 9 - tier * 1.4;
          const d = 5.4 - tier * 0.7;
          const block = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), tier === 4 ? goldMat : lateriteMat);
          block.position.y = 1.1 + tier * 2.1;
          tg.add(block);
        }
        scene.add(tg);
        colliders.push({
          id: `col_temple_${spot.id}`,
          kind: 'box',
          label: spot.name,
          minX: spot.x - 4.8,
          maxX: spot.x + 4.8,
          minZ: spot.z - 3.0,
          maxZ: spot.z + 3.0,
        });
      } else if (spot.id === 'spot_jatayu') {
        // Jatayu Giant Eagle Rock Monument
        const jg = new THREE.Group();
        jg.position.set(spot.x, sy, spot.z);
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(9, 1), graniteMat);
        rock.scale.set(1.4, 0.7, 1.1);
        rock.position.y = 4.5;
        const wingL = new THREE.Mesh(new THREE.BoxGeometry(12, 1.2, 4.2), new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.75 }));
        wingL.position.set(-7, 9.8, 0);
        wingL.rotation.z = 0.25;
        const wingR = wingL.clone();
        wingR.position.x = 7;
        wingR.rotation.z = -0.25;
        const body = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.2, 7.5), new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.7 }));
        body.position.set(0, 9.5, 0);
        jg.add(rock, wingL, wingR, body);
        scene.add(jg);
        colliders.push({ id: 'col_jatayu', kind: 'circle', label: "Jatayu Earth's Center", cx: spot.x, cz: spot.z, radius: 9.0 });
      } else if (spot.kind === 'waterfall' && spot.id !== 'spot_athirappilly') {
        // District Waterfalls (Palaruvi, Perunthenaruvi, Adyanpara, Thusharagiri, Soochipara)
        const wf = new THREE.Group();
        wf.position.set(spot.x, sy, spot.z);
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5, 1), graniteMat);
        rock.scale.set(1.3, 1.6, 0.9);
        rock.position.set(0, 6.2, -2);
        const stream = new THREE.Mesh(
          new THREE.PlaneGeometry(5.2, 11.5),
          new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 0.3, transparent: true, opacity: 0.85 })
        );
        stream.position.set(0, 5.8, 2.2);
        const pool = new THREE.Mesh(
          new THREE.CircleGeometry(5.5, 16),
          new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.15, transparent: true, opacity: 0.8 })
        );
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(0, 0.18, 4.8);
        wf.add(rock, stream, pool);
        scene.add(wf);
      } else if (spot.kind === 'park') {
        // Botanical Public Parks with Fountain, Gazebo, Walking Paths & Benches
        const pk = new THREE.Group();
        pk.position.set(spot.x, sy, spot.z);
        const lawn = new THREE.Mesh(
          new THREE.CircleGeometry(13, 20),
          new THREE.MeshStandardMaterial({ color: '#4d9a3e', roughness: 0.88 })
        );
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.y = 0.08;
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 0.8, 16), concreteMat);
        basin.position.y = 0.4;
        const jet = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.65, 2.8, 10),
          new THREE.MeshStandardMaterial({ color: '#7dd3fc', emissive: '#38bdf8', emissiveIntensity: 0.35, transparent: true, opacity: 0.82 })
        );
        jet.position.y = 1.9;
        // Gazebo
        const gazeboRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.8, 6), new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.7 }));
        gazeboRoof.position.set(7.5, 3.8, -5);
        for (let b = 0; b < 4; b++) {
          const a = (b / 4) * Math.PI * 2;
          const bench = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.75), woodMat);
          bench.position.set(Math.cos(a) * 6.5, 0.35, Math.sin(a) * 6.5);
          bench.rotation.y = -a + Math.PI / 2;
          pk.add(bench);
        }
        pk.add(lawn, basin, jet, gazeboRoof);
        scene.add(pk);
        colliders.push({ id: `col_fountain_${spot.id}`, kind: 'circle', label: `${spot.name} Fountain`, cx: spot.x, cz: spot.z, radius: 2.8 });
      } else if (spot.kind === 'cave') {
        // Edakkal Caves Archway
        const cg = new THREE.Group();
        cg.position.set(spot.x, sy, spot.z);
        const cL = new THREE.Mesh(new THREE.DodecahedronGeometry(5.5, 1), graniteMat);
        cL.position.set(-4.2, 4.5, 0);
        const cR = cL.clone();
        cR.position.x = 4.2;
        const cTop = new THREE.Mesh(new THREE.DodecahedronGeometry(5.2, 1), graniteMat);
        cTop.scale.set(1.5, 0.8, 1.0);
        cTop.position.set(0, 9.2, 0);
        cg.add(cL, cR, cTop);
        scene.add(cg);
      } else if (spot.id === 'spot_fort_kochi') {
        // Iconic Fort Kochi Chinese Fishing Nets
        for (let n = 0; n < 2; n++) {
          const netG = new THREE.Group();
          netG.position.set(spot.x - 10, 0.2, spot.z + n * 12);
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 12, 8), woodMat);
          arm.position.set(-4, 5.2, 0);
          arm.rotation.z = 0.72;
          const meshNet = new THREE.Mesh(
            new THREE.PlaneGeometry(7.2, 7.2),
            new THREE.MeshStandardMaterial({ color: '#d6c7a1', transparent: true, opacity: 0.65, side: THREE.DoubleSide })
          );
          meshNet.rotation.x = -Math.PI / 2;
          meshNet.position.set(-8.5, 2.2, 0);
          netG.add(arm, meshNet);
          scene.add(netG);
        }
      }
    }
  }

  // =========================================================================
  // 4. FIVE FULLY ENTERABLE HOSPITALS (Solid Walls, Toggleable Door, Reception,
  //    Doctor's Room, Emergency Beds, Pharmacy, Parked 108 Ambulance)
  // =========================================================================
  for (const h of KERALA_HOSPITALS) {
    const gy = Math.max(0, groundHeightAt(h.x, h.z));
    const root = new THREE.Group();
    root.position.set(h.x, gy, h.z);

    const W = 18;
    const D = 14;
    const H = 4.2;
    const floorMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.35 });
    const tealMat = new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.55 });
    const redCrossMat = new THREE.MeshStandardMaterial({ color: '#dc2626', emissive: '#b91c1c', emissiveIntensity: 0.5 });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 0.32, D + 2.2), floorMat);
    floor.position.set(0, 0.16, 0.6);
    floor.receiveShadow = true;
    root.add(floor);

    const addHospWall = (w: number, hh: number, d: number, wx: number, wz: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), whitePlasterMat);
      m.position.set(wx, 0.32 + hh / 2, wz);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
    };

    // Exterior walls with a wide 3.0m front entrance doorway at z = +D/2
    addHospWall(W, H, 0.36, 0, -D / 2); // Back
    addHospWall(0.36, H, D, -W / 2, 0); // Left
    addHospWall(0.36, H, D, W / 2, 0);  // Right
    const sideW = (W - 3.0) / 2;
    addHospWall(sideW, H, 0.36, -(sideW / 2 + 1.5), D / 2); // Front-Left
    addHospWall(sideW, H, 0.36, sideW / 2 + 1.5, D / 2);    // Front-Right

    // Interior room dividers (Corridor, Doctor's Room back-left, Emergency Ward back-right, Pharmacy front-right)
    addHospWall(0.22, H - 0.5, 5.2, -1.5, -D / 2 + 2.6);
    addHospWall(5.2, H - 0.5, 0.22, -W / 2 + 2.6, -1.0);
    addHospWall(5.4, H - 0.5, 0.22, W / 2 - 2.7, -1.0);

    // Solid exterior wall colliders + toggleable front entrance door collider!
    colliders.push(
      { id: `${h.id}_w_back`, kind: 'box', label: `${h.name} Wall`, minX: h.x - W / 2 - 0.2, maxX: h.x + W / 2 + 0.2, minZ: h.z - D / 2 - 0.25, maxZ: h.z - D / 2 + 0.25 },
      { id: `${h.id}_w_left`, kind: 'box', label: `${h.name} Wall`, minX: h.x - W / 2 - 0.25, maxX: h.x - W / 2 + 0.25, minZ: h.z - D / 2, maxZ: h.z + D / 2 },
      { id: `${h.id}_w_right`, kind: 'box', label: `${h.name} Wall`, minX: h.x + W / 2 - 0.25, maxX: h.x + W / 2 + 0.25, minZ: h.z - D / 2, maxZ: h.z + D / 2 },
      { id: `${h.id}_w_fl`, kind: 'box', label: `${h.name} Wall`, minX: h.x - W / 2, maxX: h.x - 1.5, minZ: h.z + D / 2 - 0.25, maxZ: h.z + D / 2 + 0.25 },
      { id: `${h.id}_w_fr`, kind: 'box', label: `${h.name} Wall`, minX: h.x + 1.5, maxX: h.x + W / 2, minZ: h.z + D / 2 - 0.25, maxZ: h.z + D / 2 + 0.25 },
      { id: `${h.id}_door_col`, doorId: `hosp_door_${h.id}`, active: true, kind: 'box', label: `${h.name} Entrance Door`, minX: h.x - 1.5, maxX: h.x + 1.5, minZ: h.z + D / 2 - 0.22, maxZ: h.z + D / 2 + 0.22 }
    );

    // Swinging Hospital Glass Entrance Door
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-1.45, 0.34, D / 2);
    const doorPane = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.8, 0.1), glassMat);
    doorPane.position.set(1.45, 1.4, 0);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.14, 0.14), tealMat);
    doorFrame.position.set(1.45, 2.8, 0);
    doorPivot.add(doorPane, doorFrame);
    root.add(doorPivot);

    // Interior Furniture: Reception Counter, Doctor Desk, 2 Emergency Patient Beds, Medical Pharmacy Counter
    const reception = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.15, 0.9), tealMat);
    reception.position.set(-4.5, 0.9, 2.8);
    const docDesk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.82, 1.1), woodMat);
    docDesk.position.set(-5.2, 0.72, -4.4);
    const pharmCounter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.12, 0.85), tealMat);
    pharmCounter.position.set(5.2, 0.88, 3.0);
    root.add(reception, docDesk, pharmCounter);

    for (const bx of [2.5, 6.0]) {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.65, 2.4), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 }));
      bed.position.set(bx, 0.65, -4.4);
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.16, 1.6), new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.8 }));
      blanket.position.set(bx, 1.0, -4.8);
      root.add(bed, blanket);
    }

    // Lift-off Roof & Red Cross Signboard
    const roofGroup = new THREE.Group();
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, 0.55, D + 1.8), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65 }));
    roofSlab.position.set(0, 0.32 + H + 0.25, 0.2);
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 1.7),
      new THREE.MeshBasicMaterial({ map: createSignTexture(h.name.toUpperCase(), '24/7 EMERGENCY · DOCTOR · PHARMACY', '#0f766e', '#ffffff') })
    );
    signBoard.position.set(0, 0.32 + H + 1.15, D / 2 + 0.85);
    const cH = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.16), redCrossMat);
    cH.position.set(-6.8, 0.32 + H + 1.15, D / 2 + 0.85);
    const cV = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.9, 0.16), redCrossMat);
    cV.position.set(-6.8, 0.32 + H + 1.15, D / 2 + 0.85);
    roofGroup.add(roofSlab, signBoard, cH, cV);
    root.add(roofGroup);

    // Ambulance Parking Bay outside Hospital
    const ambBay = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.08, 7.2), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.88 }));
    ambBay.position.set(-W / 2 - 4.2, 0.06, 2.2);
    root.add(ambBay);

    scene.add(root);
    hospitals.set(h.id, { id: h.id, name: h.name, x: h.x, z: h.z, roofGroup, doorPivot, doorOpen: false });

    // Hospital Interactables
    staticInteractables.push(
      { id: `hdoor_${h.id}`, kind: 'hospital_door', label: `Open/Close ${h.name} Entrance`, hintKey: 'E', x: h.x, y: gy, z: h.z + D / 2 + 1.4, refId: h.id },
      { id: `hrec_${h.id}`, kind: 'hospital_reception', label: `Hospital Reception & Check-In`, hintKey: 'E', x: h.x - 4.5, y: gy + 0.4, z: h.z + 4.0, refId: h.id },
      { id: `hdoc_${h.id}`, kind: 'hospital_doctor', label: `Consult Doctor (Full Health Treatment)`, hintKey: 'E', x: h.x - 5.2, y: gy + 0.4, z: h.z - 3.0, refId: h.id },
      { id: `hbed_${h.id}`, kind: 'hospital_bed', label: `Rest on Emergency Patient Bed`, hintKey: 'E', x: h.x + 4.2, y: gy + 0.4, z: h.z - 2.8, refId: h.id },
      { id: `hpharm_${h.id}`, kind: 'hospital_pharmacy', label: `Medical Pharmacy (First-Aid & Tonics)`, hintKey: 'E', x: h.x + 5.2, y: gy + 0.4, z: h.z + 4.2, refId: h.id }
    );
  }

  // =========================================================================
  // 5. SIX WORKING PETROL STATIONS (Pump Islands, Visible 3D Hose, Mart, Service Bay)
  // =========================================================================
  for (const ps of KERALA_PETROL_STATIONS) {
    const gy = Math.max(0, groundHeightAt(ps.x, ps.z));
    const root = new THREE.Group();
    root.position.set(ps.x, gy, ps.z);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(15, 0.22, 12), new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 }));
    pad.position.y = 0.11;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.6, 9.5), new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35 }));
    canopy.position.y = 4.8;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(13.7, 0.3, 9.7), new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35 }));
    stripe.position.y = 4.4;
    root.add(pad, canopy, stripe);

    // 4 Canopy Columns (with solid colliders!)
    for (const [px, pz] of [[-5.2, -3.4], [5.2, -3.4], [-5.2, 3.4], [5.2, 3.4]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 4.6, 10), new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.4 }));
      col.position.set(px, 2.3, pz);
      root.add(col);
      colliders.push({ id: `${ps.id}_col_${px}_${pz}`, kind: 'circle', label: 'Petrol Canopy Pillar', cx: ps.x + px, cz: ps.z + pz, radius: 0.4 });
    }

    // 2 Fuel Dispenser Islands (solid colliders)
    for (const dx of [-2.4, 2.4]) {
      const disp = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.7), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.32 }));
      disp.position.set(dx, 1.05, 0);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.42), new THREE.MeshBasicMaterial({ color: '#bef264' }));
      screen.position.set(dx, 1.55, 0.36);
      root.add(disp, screen);
      colliders.push({
        id: `${ps.id}_pump_${dx}`,
        kind: 'box',
        label: 'Fuel Dispenser Pump',
        minX: ps.x + dx - 0.6,
        maxX: ps.x + dx + 0.6,
        minZ: ps.z - 0.45,
        maxZ: ps.z + 0.45,
      });
    }

    // Visible 3D Petrol Hose (hidden until refueling, stretches smoothly from pump to car!)
    const hoseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.65 })
    );
    hoseMesh.position.set(2.4, 1.25, 1.6);
    hoseMesh.rotation.x = Math.PI * 0.42;
    hoseMesh.visible = false;
    root.add(hoseMesh);

    // Adjacent Petrol Convenience Mart & Vehicle Service Bay
    const mart = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.4, 4.4), whitePlasterMat);
    mart.position.set(-4.0, 1.8, -7.8);
    const serviceBay = new THREE.Mesh(new THREE.BoxGeometry(6.0, 3.6, 4.8), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.72 }));
    serviceBay.position.set(4.2, 1.9, -7.8);
    const pSign = new THREE.Mesh(
      new THREE.PlaneGeometry(10.5, 1.5),
      new THREE.MeshBasicMaterial({ map: createSignTexture(ps.name.toUpperCase(), 'PETROL · DIESEL · MART · SERVICE', '#1e3a8a', '#facc15') })
    );
    pSign.position.set(0, 4.8, 4.9);
    root.add(mart, serviceBay, pSign);

    colliders.push(
      { id: `${ps.id}_mart`, kind: 'box', label: 'Petrol Convenience Mart', minX: ps.x - 7.1, maxX: ps.x - 0.9, minZ: ps.z - 10.0, maxZ: ps.z - 5.6 },
      { id: `${ps.id}_service`, kind: 'box', label: 'Vehicle Service Centre', minX: ps.x + 1.2, maxX: ps.x + 7.2, minZ: ps.z - 10.2, maxZ: ps.z - 5.4 }
    );

    scene.add(root);
    petrolStations.set(ps.id, { id: ps.id, name: ps.name, x: ps.x, z: ps.z, hoseMesh });

    staticInteractables.push(
      { id: `fuel_${ps.id}`, kind: 'petrol', label: `Refuel at ${ps.name}`, hintKey: 'E', x: ps.x + 1.8, y: gy, z: ps.z + 3.2, refId: ps.id },
      { id: `pmart_${ps.id}`, kind: 'petrol_shop', label: `Petrol Mart Snacks & Drinks`, hintKey: 'E', x: ps.x - 4.0, y: gy, z: ps.z - 4.8, refId: ps.id },
      { id: `pserv_${ps.id}`, kind: 'petrol_service', label: `Vehicle Repair & Service Bay`, hintKey: 'E', x: ps.x + 4.2, y: gy, z: ps.z - 4.8, refId: ps.id }
    );
  }

  // =========================================================================
  // 6. HARBOURS & WALKABLE SHIPS / KERALA HOUSEBOATS / FISHING BOATS
  // =========================================================================
  for (const hb of KERALA_HARBOURS) {
    // Timber Jetty Pier extending out from the shoreline
    const pier = new THREE.Mesh(new THREE.BoxGeometry(16, 0.38, 4.2), woodMat);
    pier.position.set(hb.x + 4, 0.42, hb.z);
    scene.add(pier);

    // Large Walkable Ship / Kettuvallam Houseboat moored directly alongside pier
    const shipRoot = new THREE.Group();
    const isShip = hb.vesselType === 'ship';
    const isHouseboat = hb.vesselType === 'houseboat';
    const halfW = isShip ? 4.4 : isHouseboat ? 3.2 : 2.3;
    const halfL = isShip ? 9.5 : isHouseboat ? 7.2 : 4.6;
    const deckY = isShip ? 1.55 : 1.05;
    const sx = hb.x - 6.5;
    const sz = hb.z;

    shipRoot.position.set(sx, -0.25, sz);
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2, deckY + 0.35, halfL * 2),
      new THREE.MeshStandardMaterial({ color: isShip ? '#1e3a8a' : '#5c3419', roughness: 0.55 })
    );
    hull.position.y = deckY * 0.5;
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 1.92, 0.16, halfL * 1.92),
      new THREE.MeshStandardMaterial({ color: '#c49a6c', roughness: 0.78 })
    );
    deck.position.y = deckY;
    shipRoot.add(hull, deck);

    // Safety railings along port & starboard sides
    for (const side of [-halfW + 0.15, halfW - 0.15]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, halfL * 1.85), whitePlasterMat);
      rail.position.set(side, deckY + 0.5, 0);
      shipRoot.add(rail);
    }

    if (isHouseboat) {
      const thatch = new THREE.Mesh(
        new THREE.CylinderGeometry(halfW * 0.85, halfW * 0.92, halfL * 1.1, 14, 1, true, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#b48a4e', roughness: 0.9, side: THREE.DoubleSide })
      );
      thatch.rotation.z = Math.PI / 2;
      thatch.rotation.y = Math.PI / 2;
      thatch.position.set(0, deckY + 0.2, -0.8);
      shipRoot.add(thatch);
    } else if (isShip) {
      const upperCabin = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.4, 2.6, halfL * 0.85), whitePlasterMat);
      upperCabin.position.set(0, deckY + 1.35, -2.2);
      const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(halfW * 1.44, 0.9, halfL * 0.78), glassMat);
      bridgeWin.position.set(0, deckY + 1.8, -2.0);
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 2.2, 12), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 }));
      funnel.position.set(0, deckY + 3.6, -3.5);
      shipRoot.add(upperCabin, bridgeWin, funnel);
    }

    const vSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 1.15),
      new THREE.MeshBasicMaterial({ map: createSignTexture(hb.vesselName.toUpperCase(), 'WALK ABOARD · SAIL BOAT [E]', '#0f172a', '#fde047') })
    );
    vSign.position.set(0, deckY + 2.6, halfL * 0.72);
    shipRoot.add(vSign);
    scene.add(shipRoot);

    ships.set(hb.id, {
      id: hb.id,
      name: hb.name,
      vesselName: hb.vesselName,
      vesselType: hb.vesselType,
      root: shipRoot,
      x: sx,
      z: sz,
      baseY: -0.25,
      halfW,
      halfL,
      deckY: deckY - 0.15,
    });

    staticInteractables.push({
      id: `ship_${hb.id}`,
      kind: 'ship_board',
      label: `Board / Sail ${hb.vesselName}`,
      hintKey: 'E',
      x: hb.x + 1.5,
      y: 0.45,
      z: hb.z,
      refId: hb.id,
    });
  }

  // =========================================================================
  // 7. ACCESSIBLE MOUNTAIN GLASS BRIDGES, SUSPENSION BRIDGES & SKYWALKS
  // =========================================================================
  for (const gb of KERALA_GLASS_BRIDGES) {
    const g = new THREE.Group();
    g.position.set(gb.x, 0, gb.z);

    // Tempered transparent glass deck (or wooden plank deck for suspension bridge)
    const deckMat = gb.kind === 'suspension_bridge' ? woodMat : glassMat;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(gb.length, 0.28, 4.4), deckMat);
    deck.position.y = gb.deckY;
    g.add(deck);

    // Steel side railings & tall scenic cable arches
    const steelMat = new THREE.MeshStandardMaterial({ color: gb.kind === 'glass_bridge' ? '#e11d48' : '#d97706', metalness: 0.65, roughness: 0.3 });
    for (const sz of [-2.1, 2.1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(gb.length, 1.15, 0.12), glassMat);
      rail.position.set(0, gb.deckY + 0.65, sz);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(gb.length, 0.12, 0.18), steelMat);
      topBar.position.set(0, gb.deckY + 1.25, sz);
      g.add(rail, topBar);
    }

    for (const ax of [-gb.length * 0.42, gb.length * 0.42]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, gb.deckY + 6.5, 10), steelMat);
      tower.position.set(ax, (gb.deckY + 6.5) / 2, -2.2);
      const tower2 = tower.clone();
      tower2.position.z = 2.2;
      const archCross = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 4.8), steelMat);
      archCross.position.set(ax, gb.deckY + 6.2, 0);
      g.add(tower, tower2, archCross);
    }

    const gbSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.3),
      new THREE.MeshBasicMaterial({ map: createSignTexture(gb.name.toUpperCase(), 'STEP ONTO GLASS SKYWALK [E]', '#14532d', '#ffffff') })
    );
    gbSign.position.set(-gb.length * 0.42, gb.deckY + 4.4, 0);
    gbSign.rotation.y = Math.PI / 2;
    g.add(gbSign);
    scene.add(g);

    const entryX = gb.x - gb.length * 0.48 - 2.5;
    const entryY = groundHeightAt(entryX, gb.z);
    staticInteractables.push({
      id: `gb_${gb.id}`,
      kind: 'glass_bridge',
      label: `Walk onto ${gb.name}`,
      hintKey: 'E',
      x: entryX,
      y: entryY,
      z: gb.z,
      refId: gb.id,
    });
  }

  // =========================================================================
  // 8. INSTANCED WESTERN GHATS FORESTS, TEA SLOPES & COASTAL PALMS (STRICTLY OFF ROADS)
  // =========================================================================
  const forestCoords: Array<{ x: number; z: number; sc: number; i: number }> = [];
  for (let i = 0; i < 320 && forestCoords.length < 260; i++) {
    // Spread lush trees across the Western Ghats mountains (East) & Malabar/South coastal belts (West)
    const isEast = i % 3 !== 0;
    const tx = isEast ? 168 + ((i * 53) % 132) : -218 + ((i * 31) % 58);
    const tz = -590 + ((i * 89) % 1180);
    // Strict road & water clearance: NEVER place forest trees on roads, shoulders, or water!
    if (isRoadClearanceZone(tx, tz, 4.5) || isInWater(tx, tz)) continue;
    forestCoords.push({ x: tx, z: tz, sc: 0.85 + ((i * 17) % 45) / 100, i });
  }
  const fTrunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 5.2, 6);
  fTrunkGeo.translate(0, 2.6, 0);
  const fCrownGeo = new THREE.DodecahedronGeometry(3.2, 0);
  fCrownGeo.translate(0, 6.4, 0);
  const fTrunks = new THREE.InstancedMesh(fTrunkGeo, new THREE.MeshStandardMaterial({ color: '#5c3f28', roughness: 0.92 }), forestCoords.length);
  const fCrowns = new THREE.InstancedMesh(fCrownGeo, new THREE.MeshStandardMaterial({ color: '#24662a', roughness: 0.84 }), forestCoords.length);
  const tint = new THREE.Color();

  forestCoords.forEach(({ x: tx, z: tz, sc, i }, idx) => {
    const ty = Math.max(0, groundHeightAt(tx, tz));
    dummy.position.set(tx, ty - 0.15, tz);
    dummy.rotation.set(0, (i * 1.9) % (Math.PI * 2), 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    fTrunks.setMatrixAt(idx, dummy.matrix);
    fCrowns.setMatrixAt(idx, dummy.matrix);
    tint.setHSL(0.29 + ((i % 7) - 3) * 0.014, 0.5, 0.24 + (i % 4) * 0.04);
    fCrowns.setColorAt(idx, tint);
  });
  fTrunks.instanceMatrix.needsUpdate = true;
  fCrowns.instanceMatrix.needsUpdate = true;
  if (fCrowns.instanceColor) fCrowns.instanceColor.needsUpdate = true;
  fTrunks.computeBoundingSphere();
  fCrowns.computeBoundingSphere();
  scene.add(fTrunks, fCrowns);

  return {
    hospitals,
    petrolStations,
    ships,
    trafficSignals,
    highwayLamps,
  };
}
