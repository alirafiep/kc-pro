import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLE_CATALOG, createStarterFarms } from '../shared/catalog';
import { KERALA_DISTRICTS, getDistrictAt } from '../shared/keralaDistricts';
import {
  KERALA_LEVEL_CROSSINGS,
  KERALA_RAILWAY_STATIONS,
  KERALA_TRAINS,
  calculateTrainTicketFare,
  computeAllTrainsState,
  computeLevelCrossingState,
  getPlayerWorldPoseOnTrain,
  getStationArrivals,
  getTrainSolidColliders,
} from '../shared/railway';
import type { ActiveVehicleState, SolidCollider } from '../shared/types';
import {
  HIGHWAY_HALF_WIDTH,
  LOCAL_ROAD_HALF_WIDTH,
  ROAD_SEGMENTS,
  advanceFarmPlots,
  calculateShopRevenue,
  computeProximityVoiceGain,
  computeRouteWaypoints,
  findNearestInteractable,
  getHighwayDirectionBoardSpecs,
  getHighwayRoadsideLampCoords,
  getHighwayRoadsideTreeCoords,
  groundHeightAt,
  isInWater,
  isOnBridge,
  isOnHighway,
  isRoadClearanceZone,
  resolveCircleCollision,
  riverCenterZ,
  stepDailyVitals,
  stepVehiclePhysics,
} from './worldLogic';

test('all 14 Kerala districts exist with real landmarks and continuous lookup', () => {
  assert.equal(KERALA_DISTRICTS.length, 14, 'Must represent all 14 Kerala districts');
  const ids = new Set(KERALA_DISTRICTS.map((d) => d.id));
  for (const required of [
    'thiruvananthapuram',
    'kollam',
    'pathanamthitta',
    'alappuzha',
    'kottayam',
    'idukki',
    'ernakulam',
    'thrissur',
    'palakkad',
    'malappuram',
    'kozhikode',
    'wayanad',
    'kannur',
    'kasaragod',
  ]) {
    assert.ok(ids.has(required as never), `Missing Kerala district: ${required}`);
  }
  assert.equal(getDistrictAt(-195, -560).id, 'kasaragod');
  assert.equal(getDistrictAt(210, 105).id, 'idukki');
  assert.equal(getDistrictAt(-205, 585).id, 'thiruvananthapuram');
});

test('catalog contains at least 35 vehicles including cars, bikes, autos, buses, tractors, JCBs, and ships/houseboats', () => {
  assert.ok(VEHICLE_CATALOG.length >= 35, `Expected >= 35 vehicles, got ${VEHICLE_CATALOG.length}`);
  const ids = new Set(VEHICLE_CATALOG.map((v) => v.id));
  assert.equal(ids.size, VEHICLE_CATALOG.length, 'Vehicle IDs must be unique');
  const categories = new Set(VEHICLE_CATALOG.map((v) => v.category));
  for (const required of [
    'car',
    'bike',
    'scooter',
    'bicycle',
    'bus',
    'tractor',
    'construction',
    'commercial',
    'auto',
    'boat',
  ]) {
    assert.ok(categories.has(required as never), `Missing vehicle category: ${required}`);
  }
});

test('terrain heightfield keeps highways flat, river & Arabian Sea sunken, and Western Ghats mountains elevated', () => {
  const centerH = groundHeightAt(0, 0);
  assert.ok(Math.abs(centerH) < 0.2, `Village square should be near y=0, got ${centerH}`);

  const rz = riverCenterZ(20);
  assert.ok(groundHeightAt(20, rz) < -1.0, 'River bed should be below water level');
  assert.equal(isInWater(20, rz), true, 'River centerline should be water');

  const bridgeZ = riverCenterZ(0);
  assert.equal(isOnBridge(0, bridgeZ), true, 'Wooden bridge crossing should be detected');
  assert.equal(isInWater(0, bridgeZ), false, 'Crossing on bridge must not trigger swimming');

  assert.equal(isInWater(-260, 0), true, 'Western Arabian Sea should be water for ships');
  assert.ok(groundHeightAt(260, 120) > 6, 'Idukki Western Ghats highlands should be elevated');
});

test('strict road design guarantees wide two-way roads, clear intersections, and zero roadside trees, lamps, or signs on asphalt', () => {
  // 1. All roads have sufficient width for comfortable two-way traffic
  assert.ok(HIGHWAY_HALF_WIDTH * 2 >= 14, 'Highways must be at least 14m wide for two-way traffic');
  assert.ok(LOCAL_ROAD_HALF_WIDTH * 2 >= 10, 'Local avenues must be at least 10m wide for two-way traffic');
  for (const seg of ROAD_SEGMENTS) {
    assert.ok(seg.halfWidth * 2 >= 9.5, `Road ${seg.id} must be wide enough for two-way traffic`);
  }

  // 2. Roadside trees, streetlights, and green tourist direction boards exist and NEVER touch any road lane
  const trees = getHighwayRoadsideTreeCoords();
  const lamps = getHighwayRoadsideLampCoords();
  const boards = getHighwayDirectionBoardSpecs();
  assert.ok(trees.length >= 100, `Expected abundant roadside trees along highways, got ${trees.length}`);
  assert.ok(lamps.length >= 80, `Expected abundant roadside streetlights along highways, got ${lamps.length}`);
  assert.ok(boards.length >= 12, `Expected green tourist direction boards across districts, got ${boards.length}`);

  for (const t of trees) {
    assert.equal(
      isRoadClearanceZone(t.x, t.z, 2.2),
      false,
      `Roadside tree at (${t.x}, ${t.z}) encroaches on road clearance zone`
    );
    assert.equal(isInWater(t.x, t.z), false, `Roadside tree at (${t.x}, ${t.z}) is in water`);
  }
  for (const l of lamps) {
    assert.equal(
      isRoadClearanceZone(l.x, l.z, 0.9),
      false,
      `Streetlight at (${l.x}, ${l.z}) encroaches on road clearance zone`
    );
  }
  for (const b of boards) {
    assert.equal(
      isRoadClearanceZone(b.x, b.z, 1.0),
      false,
      `Green tourist board ${b.id} at (${b.x}, ${b.z}) encroaches on road clearance zone`
    );
  }

  // 3. Continuous connected highway spines stay dry and graded end-to-end across all 14 districts (incl. river bridges)
  for (const hx of [-140, 0, 140]) {
    for (let z = -560; z <= 560; z += 10) {
      assert.equal(isOnHighway(hx, z), true, `Highway spine x=${hx} broken at z=${z}`);
      assert.equal(isInWater(hx, z), false, `Highway spine x=${hx} flooded at z=${z}`);
      assert.equal(isInWater(hx - 3.2, z), false, `West two-way lane at (${hx - 3.2}, ${z}) flooded`);
      assert.equal(isInWater(hx + 3.2, z), false, `East two-way lane at (${hx + 3.2}, ${z}) flooded`);
    }
  }
  for (const hz of [-560, -370, -185, 0, 185, 370, 560]) {
    for (let x = -140; x <= 140; x += 10) {
      assert.equal(isOnHighway(x, hz), true, `Cross-district highway z=${hz} broken at x=${x}`);
      assert.equal(isInWater(x, hz), false, `Cross-district highway z=${hz} flooded at x=${x}`);
    }
  }

  // 4. Driving a wide KSRTC Bus smoothly through central (0,0) crossroads & river bridge works with zero obstacle hits
  const busSpec = VEHICLE_CATALOG.find((v) => v.id === 'bus_ksrtc')!;
  let busState: ActiveVehicleState = {
    specId: busSpec.id,
    x: 3.2,
    y: 0,
    z: 30,
    yaw: Math.PI, // driving north (-Z) straight through (0, 0) intersection and across river bridge
    speed: 12,
    steerAngle: 0,
    fuel: 80,
    condition: 100,
    headlights: false,
    doorsOpen: false,
    indicator: 'none',
    paintColor: busSpec.defaultColor,
    cockpitView: false,
    passengers: [],
  };
  for (let step = 0; step < 180; step++) {
    const next = stepVehiclePhysics(busState, { throttle: 1, steer: 0, brake: false }, busSpec, 0.05, []);
    assert.equal(next.collided, false, `KSRTC bus collided unexpectedly at z=${next.z.toFixed(1)}`);
    busState = next;
  }
  assert.ok(busState.z < -60, `Expected KSRTC bus to cross (0,0) & river bridge cleanly, stopped at z=${busState.z}`);
});

test('strict 3D collision physics prevents characters and vehicles from passing through walls, closed doors, and trees', () => {
  const colliders: SolidCollider[] = [
    { id: 'wall_1', kind: 'box', minX: -5, maxX: 5, minZ: 8, maxZ: 12, label: 'Hospital Wall' },
    { id: 'door_1', kind: 'box', minX: -1, maxX: 1, minZ: 12, maxZ: 13, active: true, label: 'Closed Door' },
    { id: 'tree_1', kind: 'circle', cx: 15, cz: 0, radius: 1.0, label: 'Coconut Palm' },
  ];

  // Attempt to walk directly into solid wall
  const blocked = resolveCircleCollision(0, 8.2, 0.5, colliders);
  assert.equal(blocked.collided, true);
  assert.ok(blocked.z <= 7.51, `Player must be pushed outside wall, got z=${blocked.z}`);

  // Closed door blocks passage; opening door (active=false) allows clean passage
  const doorBlocked = resolveCircleCollision(0, 12.5, 0.45, colliders);
  assert.equal(doorBlocked.collided, true);
  colliders[1].active = false;
  const doorOpened = resolveCircleCollision(0, 12.6, 0.45, colliders);
  assert.equal(doorOpened.collided, false);

  // Car driving straight into tree collides & stops
  const carSpec = VEHICLE_CATALOG.find((v) => v.id === 'car_ambassador')!;
  const carState: ActiveVehicleState = {
    specId: carSpec.id,
    x: 12.6,
    y: 0,
    z: 0,
    yaw: Math.PI / 2, // pointing +X toward tree at (15, 0)
    speed: 14,
    steerAngle: 0,
    fuel: 30,
    condition: 100,
    headlights: false,
    doorsOpen: false,
    indicator: 'none',
    paintColor: carSpec.defaultColor,
    cockpitView: false,
    passengers: [],
  };
  const afterImpact = stepVehiclePhysics(carState, { throttle: 1, steer: 0, brake: false }, carSpec, 0.05, colliders);
  assert.equal(afterImpact.collided, true, 'Vehicle must collide with solid tree trunk');
  assert.ok(afterImpact.x < 12.6, 'Vehicle must not penetrate tree collider');
  assert.ok(Math.abs(afterImpact.speed) < 4, 'Vehicle speed must drop on solid impact');
});

test('vehicle physics accelerates, steers, consumes fuel, and stops on zero fuel', () => {
  const carSpec = VEHICLE_CATALOG.find((v) => v.id === 'car_ambassador')!;
  let state: ActiveVehicleState = {
    specId: carSpec.id,
    x: 0,
    y: 0,
    z: 10,
    yaw: 0,
    speed: 0,
    steerAngle: 0,
    fuel: 10,
    condition: 100,
    headlights: false,
    doorsOpen: false,
    indicator: 'none',
    paintColor: carSpec.defaultColor,
    cockpitView: false,
    passengers: [],
  };

  for (let i = 0; i < 40; i++) {
    state = stepVehiclePhysics(state, { throttle: 1, steer: 0.5, brake: false }, carSpec, 0.05);
  }

  assert.ok(state.speed > 5, 'Vehicle should accelerate forward');
  assert.ok(state.fuel < 10, 'Vehicle should consume fuel while throttling');
  assert.ok(state.yaw > 0.2, 'Vehicle should turn while moving and steering');

  const dryState = stepVehiclePhysics(
    { ...state, speed: 0, fuel: 0 },
    { throttle: 1, steer: 0, brake: false },
    carSpec,
    0.05
  );
  assert.equal(dryState.speed, 0, 'Empty fuel tank must not accelerate motor vehicles');
});

test('proximity voice chat gain decreases smoothly with distance, mutes beyond range, and stays full in same vehicle', () => {
  const close = computeProximityVoiceGain({ distance: 2, sameVehicle: false, sameGroup: false, speakerVolume: 1 });
  const mid = computeProximityVoiceGain({ distance: 16, sameVehicle: false, sameGroup: false, speakerVolume: 1 });
  const far = computeProximityVoiceGain({ distance: 40, sameVehicle: false, sameGroup: false, speakerVolume: 1 });
  const inCar = computeProximityVoiceGain({ distance: 50, sameVehicle: true, sameGroup: false, speakerVolume: 0.8 });

  assert.equal(close, 1);
  assert.ok(mid > 0 && mid < close, `Expected mid gain between 0 and 1, got ${mid}`);
  assert.equal(far, 0, 'Voice beyond max proximity range must be silent');
  assert.equal(inCar, 0.8, 'Passengers in the same vehicle hear each other at full speaker volume');
});

test('daily vitals track health, hunger, energy, sleep, hydration and recover during hospital heal', () => {
  const start = { health: 65, hunger: 80, energy: 70, sleep: 60, hydration: 75 };
  const afterRun = stepDailyVitals(start, 'run', 1);
  assert.ok(afterRun.hunger < start.hunger);
  assert.ok(afterRun.energy < start.energy);
  assert.ok(afterRun.hydration < start.hydration);

  const afterHeal = stepDailyVitals(afterRun, 'heal', 1);
  assert.ok(afterHeal.health > afterRun.health, 'Hospital healing must restore health');
});

test('farm plots grow faster when watered and business revenue accumulates earnings', () => {
  const plots = createStarterFarms();
  const dryPlot = { ...plots[0], growth: 0.1, watered: 0 };
  const [afterRain] = advanceFarmPlots([dryPlot], 2, true);
  assert.ok(afterRain.watered > 0, 'Rain should replenish soil moisture');
  assert.ok(afterRain.growth > 0.1, 'Crops should advance growth');

  const biz = {
    shopId: 'shop_tea',
    shopType: 'tea_shop' as const,
    name: 'Kairali Tea Shop',
    stock: 20,
    maxStock: 40,
    priceMultiplier: 1.0,
    pendingEarnings: 0,
    totalEarned: 0,
    open: true,
  };
  const updated = calculateShopRevenue(biz, 18);
  assert.ok(updated.stock < biz.stock);
  assert.ok(updated.pendingEarnings > 0);
});

test('route guidance routes across river bridge locally and via connected highways across districts', () => {
  const localWaypoints = computeRouteWaypoints({ x: 10, z: 20 }, { x: -24, z: -60 });
  assert.ok(localWaypoints.length >= 4);
  assert.equal(localWaypoints[1].x, 0);

  const longWaypoints = computeRouteWaypoints({ x: 0, z: 0 }, { x: -195, z: -560 });
  assert.ok(longWaypoints.length >= 5, 'Cross-district route should follow connected Kerala highway spine');

  const nearest = findNearestInteractable(
    { x: 0, y: 0, z: 0 },
    [
      { id: 'far', kind: 'shop', label: 'Far', hintKey: 'E', x: 20, y: 0, z: 20 },
      { id: 'near', kind: 'tree', label: 'Palm', hintKey: 'E', x: 2, y: 0, z: 1 },
    ],
    5
  );
  assert.equal(nearest?.id, 'near');
});

test('complete 14-district Kerala railway has 14 unique stations clear of all highways, deterministic trains, and valid ticket fares', () => {
  assert.equal(KERALA_RAILWAY_STATIONS.length, 14, 'Must have a railway station in all 14 Kerala districts');
  const distSet = new Set(KERALA_RAILWAY_STATIONS.map((s) => s.districtId));
  assert.equal(distSet.size, 14, 'Every Kerala district must have its own station');

  const highwayZs = [-560, -370, -185, 0, 185, 370, 560];
  for (const st of KERALA_RAILWAY_STATIONS) {
    for (const hz of highwayZs) {
      assert.ok(Math.abs(st.z - hz) >= 20, `Station ${st.name} too close to E-W highway z=${hz}`);
    }
  }

  // Deterministic live train kinematics
  const trainsAt0 = computeAllTrainsState(0);
  assert.equal(trainsAt0.length, KERALA_TRAINS.length);
  assert.equal(trainsAt0[0].doorsOpen, true, 'Train at initial station stop must have doors open');
  assert.equal(trainsAt0[0].phase, 'boarding');

  // Later in journey (mid-segment between Kasaragod & Kannur), train moves smoothly along track and carries seated/walking passengers
  const trainsLater = computeAllTrainsState(14_500);
  assert.ok(trainsLater[0].speed > 1, `Train should depart and cruise between stations, got speed=${trainsLater[0].speed}`);
  const seated = getPlayerWorldPoseOnTrain(trainsLater[0], 1, 0, 0);
  const walking = getPlayerWorldPoseOnTrain(trainsLater[0], 1, null, 2.5);
  assert.ok(Math.abs(seated.x - trainsLater[0].trackX) < 1.5);
  assert.ok(Math.abs(walking.z - trainsLater[0].coaches[1].z) <= 4.5);

  // Ticket fares scale cleanly with distance & service class
  const expressFare = calculateTrainTicketFare('stn_kasaragod', 'stn_tvm', 'express');
  const passFare = calculateTrainTicketFare('stn_kasaragod', 'stn_tvm', 'passenger');
  assert.ok(expressFare > passFare && passFare > 100);

  // Arrival board returns all running trains sorted by ETA
  const arrivals = getStationArrivals('stn_thrissur', trainsLater);
  assert.equal(arrivals.length, KERALA_TRAINS.length);
  assert.ok(arrivals[0].etaSec <= arrivals[1].etaSec);
});

test('automated railway level crossings close solid barriers for approaching trains and strict OBB+CCD collision prevents cars from passing through cars, gates, or trains', () => {
  // Find a moment when Malabar Express is approaching the Thrissur crossing (z = 0)
  const thrissurCrossing = KERALA_LEVEL_CROSSINGS.find((lc) => lc.z === 0)!;
  let closedState = null;
  let trainNearCrossing = null;
  for (let sec = 0; sec < 600; sec += 1) {
    const trains = computeAllTrainsState(sec * 1000);
    const lcState = computeLevelCrossingState(thrissurCrossing, trains);
    if (lcState.closed) {
      closedState = lcState;
      trainNearCrossing = trains;
      break;
    }
  }
  assert.ok(closedState && closedState.gateColliders.length === 2, 'Level crossing must lower both solid barriers when train approaches');

  // 1. High-speed car heading East toward closed crossing barrier MUST collide and NEVER pass through gate
  const carSpec = VEHICLE_CATALOG.find((v) => v.id === 'car_kerala_suv')!;
  let fastCar: ActiveVehicleState = {
    specId: carSpec.id,
    x: 75,
    y: 0,
    z: 0,
    yaw: Math.PI / 2, // heading +X directly at West crossing gate (x = 80.7..81.9)
    speed: 26, // ~93 km/h fast speed to verify swept CCD prevents tunneling!
    steerAngle: 0,
    fuel: 40,
    condition: 100,
    headlights: false,
    doorsOpen: false,
    indicator: 'none',
    paintColor: carSpec.defaultColor,
    cockpitView: false,
    passengers: [],
  };
  let hitGate = false;
  for (let step = 0; step < 15; step++) {
    const res = stepVehiclePhysics(
      fastCar,
      { throttle: 1, steer: 0, brake: false },
      carSpec,
      0.05,
      closedState!.gateColliders
    );
    if (res.collided) hitGate = true;
    fastCar = res;
    assert.ok(fastCar.x < 81.2, `Car tunneled past closed level crossing gate to x=${fastCar.x}`);
  }
  assert.equal(hitGate, true, 'Car must physically collide with closed railway gate');

  // 2. Car driving directly at a solid moving train coach OBB MUST collide and NEVER pass through train
  const trainColliders = getTrainSolidColliders(trainNearCrossing!);
  const coach = trainNearCrossing![0].coaches[0];
  const carVsTrain: ActiveVehicleState = {
    ...fastCar,
    x: coach.x - 4.2,
    z: coach.z,
    yaw: Math.PI / 2,
    speed: 22,
  };
  let hitTrain = false;
  let curTrainCar = carVsTrain;
  for (let step = 0; step < 10; step++) {
    const res = stepVehiclePhysics(
      curTrainCar,
      { throttle: 1, steer: 0, brake: false },
      carSpec,
      0.05,
      trainColliders
    );
    if (res.collided) hitTrain = true;
    curTrainCar = res;
    assert.ok(curTrainCar.x < coach.x - 1.5, `Car passed inside solid train OBB at x=${curTrainCar.x}`);
  }
  assert.equal(hitTrain, true, 'Car must collide with solid train OBB');

  // 3. Car driving into another parked/moving vehicle OBB MUST collide (zero ghost mode)
  const otherBusObb: SolidCollider[] = [
    {
      id: 'bus_other',
      kind: 'obb',
      category: 'vehicle',
      label: 'KSRTC Express Bus',
      cx: 12,
      cz: 0,
      halfW: 1.55,
      halfL: 4.5,
      yaw: 0,
      active: true,
    },
  ];
  let carVsBus: ActiveVehicleState = {
    ...fastCar,
    x: 6.5,
    z: 0,
    yaw: Math.PI / 2,
    speed: 18,
  };
  let hitBus = false;
  for (let step = 0; step < 12; step++) {
    const res = stepVehiclePhysics(carVsBus, { throttle: 1, steer: 0, brake: false }, carSpec, 0.05, otherBusObb);
    if (res.collided) hitBus = true;
    carVsBus = res;
    assert.ok(carVsBus.x < 10.6, `Car clipped into solid bus OBB at x=${carVsBus.x}`);
  }
  assert.equal(hitBus, true, 'Car must collide solidly with another vehicle OBB');

  // 4. Friends riding inside the same train hear each other clearly on proximity voice chat
  const inTrainGain = computeProximityVoiceGain({
    distance: 45,
    sameVehicle: false,
    sameTrain: true,
    sameGroup: false,
    speakerVolume: 0.9,
  });
  assert.equal(inTrainGain, 0.9, 'Friends riding the same train must hear each other clearly');
});

