import * as THREE from 'three';
import type {
  CharacterAppearance,
  EmoteType,
  HouseData,
  PlayerActionState,
  VehicleSpec,
} from '../shared/types';
import { createNameplateTexture, createSignTexture, type VillageTextureSet } from './textures';

export interface HumanRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  carriedProp: THREE.Mesh;
  nameSprite: THREE.Sprite;
  username: string;
  lastEmoteLabel: string | null;
}

export function createHumanRig(
  username: string,
  appearance: CharacterAppearance,
  contactShadowMap: THREE.Texture,
  showNameplate = true
): HumanRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft contact shadow disc at ground
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  const skinMat = new THREE.MeshStandardMaterial({ color: appearance.skinTone, roughness: 0.65, metalness: 0.04 });
  const hairMat = new THREE.MeshStandardMaterial({ color: appearance.hairColor, roughness: 0.82, metalness: 0.05 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: appearance.shirtColor, roughness: 0.72, metalness: 0.05 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: appearance.bottomColor, roughness: 0.76, metalness: 0.04 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: appearance.jacketColor || '#1e293b', roughness: 0.65, metalness: 0.1 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#d4a24c', roughness: 0.3, metalness: 0.65 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: appearance.shoeColor || '#2b211a', roughness: 0.7 });

  const isFemale = appearance.gender === 'female';
  const torsoWidth = isFemale ? 0.36 : 0.44;
  const hipWidth = isFemale ? 0.38 : 0.36;

  // Legs + Shoes
  const makeLeg = (xOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.78, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.72, 10), bottomMat);
    thigh.position.y = -0.36;
    thigh.castShadow = true;
    legPivot.add(thigh);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.22), shoeMat);
    foot.position.set(0, -0.74, 0.04);
    legPivot.add(foot);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.23), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.8 }));
    sole.position.set(0, -0.775, 0.04);
    legPivot.add(sole);
    return legPivot;
  };

  const leftLeg = makeLeg(-0.11);
  const rightLeg = makeLeg(0.11);
  bodyGroup.add(leftLeg, rightLeg);

  // Mundu / Saree skirt wrap for Kerala authenticity
  if (appearance.outfitStyle === 'mundu_shirt' || appearance.outfitStyle === 'kasavu_saree') {
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(hipWidth * 0.52, hipWidth * 0.58, 0.68, 12), bottomMat);
    wrap.position.y = 0.5;
    wrap.castShadow = true;
    bodyGroup.add(wrap);
    const kasavuBorder = new THREE.Mesh(new THREE.CylinderGeometry(hipWidth * 0.585, hipWidth * 0.59, 0.06, 12), goldTrimMat);
    kasavuBorder.position.y = 0.2;
    bodyGroup.add(kasavuBorder);
  }

  // Torso (Shirt / T-shirt / Kurta)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth, 0.58, 0.24), shirtMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Open Jacket overlay for jacket_jeans style
  if (appearance.outfitStyle === 'jacket_jeans') {
    const jLeft = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth * 0.36, 0.6, 0.27), jacketMat);
    jLeft.position.set(-torsoWidth * 0.34, 1.07, 0);
    const jRight = jLeft.clone();
    jRight.position.x = torsoWidth * 0.34;
    const jBack = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth + 0.04, 0.6, 0.07), jacketMat);
    jBack.position.set(0, 1.07, -0.11);
    bodyGroup.add(jLeft, jRight, jBack);
  }

  // Saree diagonal drape or shirt collar
  if (appearance.outfitStyle === 'kasavu_saree') {
    const drape = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth + 0.04, 0.6, 0.05), goldTrimMat);
    drape.position.set(0, 1.08, 0.12);
    drape.rotation.z = 0.45;
    bodyGroup.add(drape);
  } else if (appearance.outfitStyle === 'shirt_trousers' || appearance.outfitStyle === 'mundu_shirt' || appearance.outfitStyle === 'kurta') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.06, 10), appearance.outfitStyle === 'shirt_trousers' ? shirtMat : goldTrimMat);
    collar.position.y = 1.38;
    bodyGroup.add(collar);
  }

  // Arms + optional Wristwatch
  const isLongSleeve =
    appearance.outfitStyle === 'shirt_trousers' ||
    appearance.outfitStyle === 'jacket_jeans' ||
    appearance.outfitStyle === 'kurta';
  const sleeveMat = appearance.outfitStyle === 'jacket_jeans' ? jacketMat : shirtMat;

  const makeArm = (xOff: number, isLeft: boolean) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOff, 1.32, 0);
    const sleeveLen = isLongSleeve ? 0.48 : 0.24;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, sleeveLen, 10), sleeveMat);
    sleeve.position.y = -sleeveLen / 2;
    sleeve.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.046, 0.34, 10), skinMat);
    forearm.position.y = -0.41;
    forearm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
    hand.position.y = -0.59;
    armPivot.add(sleeve, forearm, hand);

    if (isLeft && appearance.watch) {
      const watchStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.055, 10), goldTrimMat);
      watchStrap.position.y = -0.51;
      armPivot.add(watchStrap);
    }
    return armPivot;
  };

  const leftArm = makeArm(-(torsoWidth * 0.5 + 0.08), true);
  const rightArm = makeArm(torsoWidth * 0.5 + 0.08, false);
  bodyGroup.add(leftArm, rightArm);

  // Carried prop (shown when farming, fishing, or carrying items)
  const carriedProp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8),
    new THREE.MeshStandardMaterial({ color: '#8d5b34', roughness: 0.8 })
  );
  carriedProp.position.set(0, -0.55, 0.32);
  carriedProp.rotation.x = Math.PI * 0.35;
  carriedProp.visible = false;
  rightArm.add(carriedProp);

  // Head & Hair
  const head = new THREE.Group();
  head.position.set(0, 1.54, 0);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), skinMat);
  neck.position.y = -0.1;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), skinMat);
  cranium.castShadow = true;
  head.add(neck, cranium);

  // Eyes
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.2 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
  leftEye.position.set(-0.055, 0.02, 0.145);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.055;
  head.add(leftEye, rightEye);

  // Sunglasses accessory
  if (appearance.glasses === 'sunglasses') {
    const shadeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.12, metalness: 0.7 });
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.048, 0.022), shadeMat);
    lensL.position.set(-0.058, 0.022, 0.162);
    const lensR = lensL.clone();
    lensR.position.x = 0.058;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.016, 0.02), goldTrimMat);
    bridge.position.set(0, 0.03, 0.164);
    head.add(lensL, lensR, bridge);
  }

  // Hair cap
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.position.y = 0.02;
  head.add(hairCap);

  if (appearance.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), hairMat);
    bun.position.set(0, 0.04, -0.17);
    head.add(bun);
  } else if (appearance.hairStyle === 'long' || appearance.hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.36, 10), hairMat);
    tail.position.set(0, -0.12, -0.12);
    head.add(tail);
  } else if (appearance.hairStyle === 'curly') {
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), hairMat);
      const a = (i / 6) * Math.PI * 2;
      puff.position.set(Math.cos(a) * 0.12, 0.11, Math.sin(a) * 0.12);
      head.add(puff);
    }
  }

  // Cap / Sunhat accessory
  if (appearance.hat === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: appearance.jacketColor || '#1e3a8a', roughness: 0.65 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.184, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
    dome.position.y = 0.04;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.16), capMat);
    brim.position.set(0, 0.07, 0.16);
    head.add(dome, brim);
  } else if (appearance.hat === 'sunhat') {
    const strawMat = new THREE.MeshStandardMaterial({ color: '#d6b57c', roughness: 0.85 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.03, 16), strawMat);
    brim.position.y = 0.1;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.12, 14), strawMat);
    crown.position.y = 0.16;
    head.add(brim, crown);
  }

  bodyGroup.add(head);

  // Overhead Username Sprite
  const nameTex = createNameplateTexture(username);
  const nameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false })
  );
  nameSprite.scale.set(1.75, 0.52, 1);
  nameSprite.position.set(0, 2.25, 0);
  nameSprite.visible = showNameplate;
  root.add(nameSprite);

  return {
    root,
    bodyGroup,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    carriedProp,
    nameSprite,
    username,
    lastEmoteLabel: null,
  };
}

export function updateHumanNameplate(rig: HumanRig, username: string, emote: EmoteType | null) {
  const emoteMap: Record<EmoteType, string> = {
    wave: 'Waving!',
    namaste: 'Namaste!',
    dance: 'Dancing!',
    cheer: 'Cheering!',
    clap: 'Clapping!',
  };
  const label = emote ? emoteMap[emote] : null;
  if (rig.username === username && rig.lastEmoteLabel === label) return;
  rig.username = username;
  rig.lastEmoteLabel = label;
  const mat = rig.nameSprite.material as THREE.SpriteMaterial;
  mat.map?.dispose();
  mat.map = createNameplateTexture(username, label);
  mat.needsUpdate = true;
}

export function animateHumanRig(
  rig: HumanRig,
  action: PlayerActionState,
  time: number,
  speed: number,
  emote: EmoteType | null
) {
  rig.bodyGroup.rotation.set(0, 0, 0);
  rig.bodyGroup.position.set(0, 0, 0);
  rig.carriedProp.visible = action === 'farm' || action === 'fish' || action === 'cut_grass' || action === 'build';

  if (emote === 'wave') {
    rig.rightArm.rotation.set(-2.5, 0, Math.sin(time * 10) * 0.45);
    rig.leftArm.rotation.set(0, 0, 0.12);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    return;
  }
  if (emote === 'namaste') {
    rig.leftArm.rotation.set(-1.1, 0, -0.55);
    rig.rightArm.rotation.set(-1.1, 0, 0.55);
    rig.head.rotation.x = 0.22;
    return;
  }
  if (emote === 'dance') {
    rig.bodyGroup.position.y = Math.abs(Math.sin(time * 7)) * 0.14;
    rig.bodyGroup.rotation.y = Math.sin(time * 3.5) * 0.35;
    rig.leftArm.rotation.set(-1.6 + Math.sin(time * 7) * 0.6, 0, -0.4);
    rig.rightArm.rotation.set(-1.6 - Math.sin(time * 7) * 0.6, 0, 0.4);
    rig.leftLeg.rotation.x = Math.sin(time * 7) * 0.45;
    rig.rightLeg.rotation.x = -Math.sin(time * 7) * 0.45;
    return;
  }
  if (emote === 'cheer') {
    rig.bodyGroup.position.y = Math.abs(Math.sin(time * 8)) * 0.16;
    rig.leftArm.rotation.set(-2.8, 0, -0.25);
    rig.rightArm.rotation.set(-2.8, 0, 0.25);
    return;
  }
  if (emote === 'clap') {
    rig.leftArm.rotation.set(-1.2, 0, -0.4 + Math.sin(time * 14) * 0.22);
    rig.rightArm.rotation.set(-1.2, 0, 0.4 - Math.sin(time * 14) * 0.22);
    return;
  }

  rig.head.rotation.set(0, 0, 0);

  switch (action) {
    case 'walk':
    case 'run': {
      const freq = action === 'run' ? 11.5 : 7.5;
      const amp = action === 'run' ? 0.85 : 0.52;
      const phase = time * freq;
      rig.leftLeg.rotation.x = Math.sin(phase) * amp;
      rig.rightLeg.rotation.x = -Math.sin(phase) * amp;
      rig.leftArm.rotation.x = -Math.sin(phase) * amp * 0.85;
      rig.rightArm.rotation.x = Math.sin(phase) * amp * 0.85;
      rig.bodyGroup.position.y = Math.abs(Math.sin(phase)) * (action === 'run' ? 0.08 : 0.04);
      rig.bodyGroup.rotation.x = action === 'run' ? 0.12 : 0.04;
      break;
    }
    case 'jump': {
      rig.leftLeg.rotation.x = -0.35;
      rig.rightLeg.rotation.x = 0.25;
      rig.leftArm.rotation.x = -1.2;
      rig.rightArm.rotation.x = -1.2;
      break;
    }
    case 'sit':
    case 'drive':
    case 'passenger': {
      rig.bodyGroup.position.y = -0.36;
      rig.leftLeg.rotation.x = -1.45;
      rig.rightLeg.rotation.x = -1.45;
      rig.leftArm.rotation.x = action === 'drive' ? -1.05 : -0.4;
      rig.rightArm.rotation.x = action === 'drive' ? -1.05 : -0.4;
      break;
    }
    case 'refuel': {
      rig.rightArm.rotation.set(-1.15, 0, 0.15 + Math.sin(time * 4) * 0.08);
      rig.leftArm.rotation.set(-0.6, 0, -0.1);
      break;
    }
    case 'swim': {
      rig.bodyGroup.rotation.x = 1.25;
      rig.bodyGroup.position.y = 0.2;
      rig.leftArm.rotation.x = Math.sin(time * 6) * 1.1 - 1.5;
      rig.rightArm.rotation.x = -Math.sin(time * 6) * 1.1 - 1.5;
      rig.leftLeg.rotation.x = Math.sin(time * 8) * 0.45;
      rig.rightLeg.rotation.x = -Math.sin(time * 8) * 0.45;
      break;
    }
    case 'climb': {
      rig.leftArm.rotation.x = -2.2 + Math.sin(time * 8) * 0.55;
      rig.rightArm.rotation.x = -2.2 - Math.sin(time * 8) * 0.55;
      rig.leftLeg.rotation.x = -0.6 - Math.sin(time * 8) * 0.45;
      rig.rightLeg.rotation.x = -0.6 + Math.sin(time * 8) * 0.45;
      break;
    }
    case 'farm':
    case 'cut_grass':
    case 'build': {
      const swing = Math.sin(time * 7.5);
      rig.bodyGroup.rotation.x = 0.28;
      rig.rightArm.rotation.x = -1.1 + swing * 0.7;
      rig.leftArm.rotation.x = -0.7 + swing * 0.4;
      rig.leftLeg.rotation.x = -0.15;
      rig.rightLeg.rotation.x = 0.15;
      break;
    }
    case 'fish': {
      rig.rightArm.rotation.x = -0.95 + Math.sin(time * 2.5) * 0.08;
      rig.leftArm.rotation.x = -0.5;
      break;
    }
    case 'eat': {
      rig.rightArm.rotation.x = -1.3 + Math.sin(time * 6) * 0.35;
      rig.leftArm.rotation.x = -0.4;
      rig.head.rotation.x = Math.sin(time * 6) * 0.12;
      break;
    }
    case 'sleep':
    case 'heal': {
      rig.bodyGroup.rotation.x = -Math.PI / 2;
      rig.bodyGroup.position.y = 0.25;
      rig.leftArm.rotation.x = 0;
      rig.rightArm.rotation.x = 0;
      rig.leftLeg.rotation.x = 0;
      rig.rightLeg.rotation.x = 0;
      break;
    }
    default: {
      // Gentle breathing idle
      const breath = Math.sin(time * 2.2 + speed);
      rig.leftArm.rotation.set(0, 0, -0.06 - breath * 0.02);
      rig.rightArm.rotation.set(0, 0, 0.06 + breath * 0.02);
      rig.leftLeg.rotation.set(0, 0, 0);
      rig.rightLeg.rotation.set(0, 0, 0);
      break;
    }
  }
}

export interface VehicleRig {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  bodyMeshes: THREE.Mesh[];
  headlightMeshes: THREE.Mesh[];
  leftIndicators: THREE.Mesh[];
  rightIndicators: THREE.Mesh[];
  headlightBeam: THREE.SpotLight | null;
  boomArm?: THREE.Group;
  doorLeftPivot?: THREE.Group;
  doorRightPivot?: THREE.Group;
}

export function createVehicleRig(
  spec: VehicleSpec,
  paintColor: string,
  contactShadowMap: THREE.Texture,
  enableSpotLight = false
): VehicleRig {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const bodyMeshes: THREE.Mesh[] = [];
  const headlightMeshes: THREE.Mesh[] = [];
  const leftIndicators: THREE.Mesh[] = [];
  const rightIndicators: THREE.Mesh[] = [];

  const paintMat = new THREE.MeshStandardMaterial({
    color: paintColor || spec.defaultColor,
    roughness: 0.28,
    metalness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.52,
    metalness: 0.28,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#93c5d8',
    roughness: 0.12,
    metalness: 0.35,
    transparent: true,
    opacity: 0.58,
  });
  const rubberMat = new THREE.MeshStandardMaterial({ color: '#1b1d1f', roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.8 });
  const interiorMat = new THREE.MeshStandardMaterial({ color: '#3b2b20', roughness: 0.82 });
  const headMat = new THREE.MeshStandardMaterial({
    color: '#fff8d6',
    emissive: '#ffd86b',
    emissiveIntensity: 0.25,
    roughness: 0.15,
  });
  const leftIndMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0.05 });
  const rightIndMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 0.05 });

  const addWheel = (x: number, y: number, z: number, radius: number, width: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), rubberMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, width + 0.02, 10), rimMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, hub);
    root.add(wg);
    wheels.push(wg);
  };

  const addLights = (halfW: number, y: number, zFront: number) => {
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), headMat);
    hlL.position.set(-halfW * 0.68, y, zFront);
    const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), headMat);
    hlR.position.set(halfW * 0.68, y, zFront);
    root.add(hlL, hlR);
    headlightMeshes.push(hlL, hlR);

    const indL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.09), leftIndMat);
    indL.position.set(-halfW * 0.9, y, zFront - 0.02);
    const indR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.09), rightIndMat);
    indR.position.set(halfW * 0.9, y, zFront - 0.02);
    root.add(indL, indR);
    leftIndicators.push(indL);
    rightIndicators.push(indR);
  };

  let shadowW = 2.4;
  let shadowL = 4.6;
  let boomArm: THREE.Group | undefined;
  let doorLeftPivot: THREE.Group | undefined;
  let doorRightPivot: THREE.Group | undefined;

  if (spec.archetype === 'houseboat' || spec.archetype === 'ship' || spec.archetype === 'boat') {
    const isShip = spec.archetype === 'ship';
    const isHouseboat = spec.archetype === 'houseboat';
    const len = isShip ? 11.5 : isHouseboat ? 8.6 : 5.4;
    const wid = isShip ? 3.8 : isHouseboat ? 2.9 : 1.9;
    shadowW = wid + 0.5;
    shadowL = len + 0.5;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(wid, isShip ? 1.35 : 0.88, len), paintMat);
    hull.position.set(0, 0.45, 0);
    hull.castShadow = true;
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 0.92, 0.14, len * 0.9),
      new THREE.MeshStandardMaterial({ color: '#c49a6c', roughness: 0.78 })
    );
    deck.position.set(0, isShip ? 1.16 : 0.92, 0);
    bodyMeshes.push(hull);
    root.add(hull, deck);

    if (isHouseboat) {
      // Iconic Kerala Kettuvallam arched bamboo canopy
      const canopy = new THREE.Mesh(
        new THREE.CylinderGeometry(wid * 0.48, wid * 0.52, len * 0.58, 12, 1, false, 0, Math.PI),
        accentMat
      );
      canopy.rotation.z = Math.PI / 2;
      canopy.rotation.y = Math.PI / 2;
      canopy.position.set(0, 1.0, -0.3);
      root.add(canopy);
    } else if (isShip) {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.78, 1.85, len * 0.52), accentMat);
      cabin.position.set(0, 2.08, -0.4);
      const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.8, 0.75, len * 0.46), glassMat);
      bridgeGlass.position.set(0, 2.35, -0.1);
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.4, 10), paintMat);
      funnel.position.set(0, 3.55, -1.2);
      root.add(cabin, bridgeGlass, funnel);
    } else {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.78, 0.32, 0.65), interiorMat);
      bench.position.set(0, 1.05, -0.4);
      const shade = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.85, 0.1, len * 0.45), accentMat);
      shade.position.set(0, 2.15, -0.2);
      root.add(bench, shade);
    }
    addLights(wid * 0.36, 1.25, len * 0.48);
  } else if (spec.archetype === 'bicycle' || spec.archetype === 'bike' || spec.archetype === 'scooter') {
    shadowW = 1.0;
    shadowL = 2.2;
    const r = spec.archetype === 'bicycle' ? 0.36 : spec.archetype === 'scooter' ? 0.25 : 0.34;
    const w = spec.archetype === 'bicycle' ? 0.06 : 0.15;
    addWheel(0, r, 0.72, r, w);
    addWheel(0, r, -0.72, r, w);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(spec.archetype === 'scooter' ? 0.42 : 0.26, spec.archetype === 'bicycle' ? 0.14 : 0.42, 1.35),
      paintMat
    );
    frame.position.set(0, r + 0.34, -0.05);
    frame.castShadow = true;
    bodyMeshes.push(frame);
    root.add(frame);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.64), interiorMat);
    seat.position.set(0, r + 0.62, -0.25);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 8), rimMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, r + 0.78, 0.52);
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 8), accentMat);
    fork.position.set(0, r + 0.4, 0.62);
    fork.rotation.x = -0.25;
    root.add(seat, handle, fork);
    addLights(0.24, r + 0.66, 0.72);
  } else if (spec.archetype === 'auto') {
    shadowW = 1.8;
    shadowL = 2.9;
    addWheel(0, 0.28, 1.02, 0.28, 0.18);
    addWheel(-0.68, 0.28, -0.78, 0.28, 0.18);
    addWheel(0.68, 0.28, -0.78, 0.28, 0.18);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.68, 2.35), accentMat);
    lower.position.set(0, 0.66, -0.05);
    lower.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.76, 1.95), paintMat);
    canopy.position.set(0, 1.38, -0.18);
    canopy.castShadow = true;
    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.08), glassMat);
    shield.position.set(0, 1.24, 0.85);
    shield.rotation.x = -0.18;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.26, 0.52), interiorMat);
    seat.position.set(0, 0.75, -0.58);
    bodyMeshes.push(canopy);
    root.add(lower, canopy, shield, seat);
    addLights(0.55, 0.78, 1.15);
  } else if (spec.archetype === 'bus') {
    shadowW = 2.8;
    shadowL = 8.4;
    addWheel(-1.12, 0.52, 2.5, 0.52, 0.34);
    addWheel(1.12, 0.52, 2.5, 0.52, 0.34);
    addWheel(-1.12, 0.52, -2.5, 0.52, 0.34);
    addWheel(1.12, 0.52, -2.5, 0.52, 0.34);

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.95, 7.8), paintMat);
    body.position.set(0, 1.55, 0);
    body.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.39, 0.38, 7.84), accentMat);
    stripe.position.set(0, 1.25, 0);
    const windows = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.74, 7.2), glassMat);
    windows.position.set(0, 1.96, 0.1);
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 5.4), rimMat);
    roofRack.position.set(0, 2.58, -0.4);
    bodyMeshes.push(body);
    root.add(body, stripe, windows, roofRack);

    doorLeftPivot = new THREE.Group();
    doorLeftPivot.position.set(-1.19, 1.32, 2.4);
    const bDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.55, 0.95), accentMat);
    bDoor.position.set(0, 0, -0.45);
    doorLeftPivot.add(bDoor);
    root.add(doorLeftPivot);

    addLights(1.1, 0.95, 3.92);
  } else if (spec.archetype === 'tractor' || spec.archetype === 'harvester') {
    shadowW = 2.4;
    shadowL = 4.2;
    addWheel(-0.92, 0.42, 1.25, 0.42, 0.28);
    addWheel(0.92, 0.42, 1.25, 0.42, 0.28);
    addWheel(-1.02, 0.74, -0.95, 0.74, 0.44);
    addWheel(1.02, 0.74, -0.95, 0.74, 0.44);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 2.4), paintMat);
    hood.position.set(0, 1.15, 0.55);
    hood.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.25, 1.45), accentMat);
    cabin.position.set(0, 1.62, -0.95);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.12, 1.65), paintMat);
    roof.position.set(0, 2.35, -0.95);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.2, 8), rubberMat);
    exhaust.position.set(0.45, 1.9, 1.15);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.5), interiorMat);
    seat.position.set(0, 1.32, -0.85);
    bodyMeshes.push(hood, roof);
    root.add(hood, cabin, roof, exhaust, seat);

    if (spec.archetype === 'harvester') {
      const header = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.9, 12), accentMat);
      header.rotation.z = Math.PI / 2;
      header.position.set(0, 0.55, 2.25);
      root.add(header);
    }
    addLights(0.68, 1.15, 1.78);
  } else if (spec.archetype === 'excavator' || spec.archetype === 'bulldozer') {
    shadowW = 2.6;
    shadowL = 5.0;
    addWheel(-1.05, 0.48, 1.25, 0.48, 0.36);
    addWheel(1.05, 0.48, 1.25, 0.48, 0.36);
    addWheel(-1.05, 0.62, -1.15, 0.62, 0.42);
    addWheel(1.05, 0.62, -1.15, 0.62, 0.42);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.85, 3.2), paintMat);
    chassis.position.set(0, 0.95, 0);
    chassis.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.18, 1.5), glassMat);
    cab.position.set(0, 1.9, -0.2);
    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.14, 1.62), paintMat);
    cabRoof.position.set(0, 2.52, -0.2);
    bodyMeshes.push(chassis, cabRoof);
    root.add(chassis, cab, cabRoof);

    // Front loader blade/bucket
    boomArm = new THREE.Group();
    boomArm.position.set(0, 1.0, 1.55);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 1.45), accentMat);
    armL.position.set(-0.78, 0.15, 0.6);
    armL.rotation.x = 0.2;
    const armR = armL.clone();
    armR.position.x = 0.78;
    const bucket = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.75, 0.68), accentMat);
    bucket.position.set(0, -0.15, 1.35);
    boomArm.add(armL, armR, bucket);
    root.add(boomArm);

    if (spec.archetype === 'excavator') {
      const rearBoom = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.65, 0.28), paintMat);
      rearBoom.position.set(0, 1.55, -2.0);
      rearBoom.rotation.x = -0.5;
      const dipper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.2, 0.22), accentMat);
      dipper.position.set(0, 1.65, -2.75);
      dipper.rotation.x = 0.6;
      root.add(rearBoom, dipper);
    }
    addLights(0.85, 1.12, 1.62);
  } else if (spec.archetype === 'lorry' || spec.archetype === 'pickup' || spec.archetype === 'van') {
    const isLorry = spec.archetype === 'lorry';
    const len = isLorry ? 6.2 : 4.6;
    const wid = isLorry ? 2.2 : 1.85;
    shadowW = wid + 0.4;
    shadowL = len + 0.4;
    const wr = isLorry ? 0.5 : 0.38;
    addWheel(-wid * 0.48, wr, len * 0.32, wr, 0.3);
    addWheel(wid * 0.48, wr, len * 0.32, wr, 0.3);
    addWheel(-wid * 0.48, wr, -len * 0.32, wr, 0.3);
    addWheel(wid * 0.48, wr, -len * 0.32, wr, 0.3);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(wid, 1.35, 1.85), paintMat);
    cab.position.set(0, wr + 0.85, len * 0.28);
    cab.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.88, 0.62, 0.08), glassMat);
    windshield.position.set(0, wr + 1.1, len * 0.28 + 0.92);
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 0.98, spec.archetype === 'pickup' ? 0.65 : 1.65, len * 0.6),
      spec.archetype === 'van' ? paintMat : accentMat
    );
    cargo.position.set(0, wr + (spec.archetype === 'pickup' ? 0.58 : 1.08), -len * 0.18);
    cargo.castShadow = true;
    bodyMeshes.push(cab);
    if (spec.archetype === 'van') bodyMeshes.push(cargo);
    root.add(cab, windshield, cargo);

    // Ambulance flashing roof beacon if ambulance
    if (spec.id === 'van_ambulance') {
      const siren = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.22, 0.3),
        new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 1.5 })
      );
      siren.position.set(0, wr + 2.02, len * 0.28);
      root.add(siren);
    }

    doorLeftPivot = new THREE.Group();
    doorLeftPivot.position.set(-wid * 0.51, wr + 0.72, len * 0.28 + 0.45);
    const dl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.88), paintMat);
    dl.position.set(0, 0, -0.44);
    doorLeftPivot.add(dl);
    doorRightPivot = new THREE.Group();
    doorRightPivot.position.set(wid * 0.51, wr + 0.72, len * 0.28 + 0.45);
    const dr = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.88), paintMat);
    dr.position.set(0, 0, -0.44);
    doorRightPivot.add(dr);
    root.add(doorLeftPivot, doorRightPivot);

    addLights(wid * 0.46, wr + 0.55, len * 0.28 + 0.94);
  } else {
    // Cars: sedan, suv, hatchback (with openable side doors!)
    const isSuv = spec.archetype === 'suv';
    const isHatch = spec.archetype === 'hatchback';
    const len = isHatch ? 3.55 : isSuv ? 4.4 : 4.25;
    const wid = isSuv ? 1.92 : 1.74;
    const wr = isSuv ? 0.42 : 0.34;
    shadowW = wid + 0.4;
    shadowL = len + 0.4;

    addWheel(-wid * 0.48, wr, len * 0.31, wr, 0.24);
    addWheel(wid * 0.48, wr, len * 0.31, wr, 0.24);
    addWheel(-wid * 0.48, wr, -len * 0.31, wr, 0.24);
    addWheel(wid * 0.48, wr, -len * 0.31, wr, 0.24);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(wid, isSuv ? 0.72 : 0.58, len), paintMat);
    chassis.position.set(0, wr + (isSuv ? 0.42 : 0.34), 0);
    chassis.castShadow = true;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 0.86, isSuv ? 0.72 : 0.56, len * (isHatch ? 0.64 : 0.54)),
      paintMat
    );
    cabin.position.set(0, wr + (isSuv ? 1.05 : 0.84), isHatch ? -0.25 : -0.15);
    cabin.castShadow = true;

    const glassBand = new THREE.Mesh(
      new THREE.BoxGeometry(wid * 0.89, isSuv ? 0.5 : 0.42, len * (isHatch ? 0.58 : 0.48)),
      glassMat
    );
    glassBand.position.copy(cabin.position);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.58, 0.24, 0.08), accentMat);
    grille.position.set(0, wr + 0.35, len * 0.5 + 0.02);
    const interiorSeat = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.72, 0.45, 0.55), interiorMat);
    interiorSeat.position.set(0, wr + 0.7, -0.2);

    // Hinged Left & Right Side Doors
    doorLeftPivot = new THREE.Group();
    doorLeftPivot.position.set(-wid * 0.51, wr + 0.55, 0.42);
    const dlMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.96), paintMat);
    dlMesh.position.set(0, 0, -0.48);
    doorLeftPivot.add(dlMesh);

    doorRightPivot = new THREE.Group();
    doorRightPivot.position.set(wid * 0.51, wr + 0.55, 0.42);
    const drMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.96), paintMat);
    drMesh.position.set(0, 0, -0.48);
    doorRightPivot.add(drMesh);

    bodyMeshes.push(chassis, cabin, dlMesh, drMesh);
    root.add(chassis, cabin, glassBand, grille, interiorSeat, doorLeftPivot, doorRightPivot);
    addLights(wid * 0.45, wr + 0.42, len * 0.5 + 0.02);
  }

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowW, shadowL),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  let headlightBeam: THREE.SpotLight | null = null;
  if (enableSpotLight) {
    headlightBeam = new THREE.SpotLight('#fff6d1', 0, 32, Math.PI / 4.5, 0.5, 1.4);
    headlightBeam.position.set(0, 1.0, 1.5);
    headlightBeam.target.position.set(0, 0.2, 16);
    root.add(headlightBeam);
    root.add(headlightBeam.target);
  }

  return {
    root,
    wheels,
    bodyMeshes,
    headlightMeshes,
    leftIndicators,
    rightIndicators,
    headlightBeam,
    boomArm,
    doorLeftPivot,
    doorRightPivot,
  };
}

export interface KeralaHouseRig {
  id: string;
  root: THREE.Group;
  wallMeshes: THREE.Mesh[];
  doorPivot: THREE.Group;
  roofGroup: THREE.Group;
  interiorGroup: THREE.Group;
  tvScreen: THREE.Mesh;
}

export function createKeralaHouseRig(
  house: HouseData,
  textures: VillageTextureSet
): KeralaHouseRig {
  const root = new THREE.Group();
  root.position.set(house.x, 0, house.z);

  const wallMat = new THREE.MeshStandardMaterial({
    color: house.wallColor,
    map: textures.plasterMap,
    roughness: 0.85,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: house.roofColor || '#b84b2c',
    map: textures.terracottaMap,
    roughness: 0.72,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#6e4122',
    map: textures.woodMap,
    roughness: 0.62,
  });
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#a34832', // Traditional Kerala red oxide floor
    roughness: 0.34,
    metalness: 0.08,
  });
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#8f4f38', roughness: 0.88 });

  const scale = house.tier === 3 ? 1.22 : house.tier === 2 ? 1.1 : 1.0;
  const W = 11 * scale;
  const D = 9 * scale;
  const H = 3.5;

  // Raised laterite plinth & red oxide floor
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 1.4, 0.42, D + 2.4), plinthMat);
  plinth.position.set(0, 0.21, 0.6);
  plinth.receiveShadow = true;
  root.add(plinth);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.06, D - 0.1), floorMat);
  floor.position.set(0, 0.45, 0);
  floor.receiveShadow = true;
  root.add(floor);

  const wallMeshes: THREE.Mesh[] = [];
  const addWall = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    wallMeshes.push(m);
  };

  // Back, Left, Right walls
  addWall(W, H, 0.28, 0, 0.42 + H / 2, -D / 2);
  addWall(0.28, H, D, -W / 2, 0.42 + H / 2, 0);
  addWall(0.28, H, D, W / 2, 0.42 + H / 2, 0);

  // Front wall with doorway framed by solid jambs on both sides
  const sideW = (W - 1.8) / 2;
  addWall(sideW, H, 0.28, -(sideW / 2 + 0.9), 0.42 + H / 2, D / 2);
  addWall(sideW, H, 0.28, sideW / 2 + 0.9, 0.42 + H / 2, D / 2);
  addWall(1.8, 1.0, 0.28, 0, 0.42 + H - 0.5, D / 2);

  // Room divider walls inside (Bedroom, Kitchen, Bathroom, Living Room)
  addWall(0.18, H - 0.3, D * 0.48, 0, 0.42 + (H - 0.3) / 2, -D * 0.25);
  addWall(W * 0.42, H - 0.3, 0.18, -W * 0.28, 0.42 + (H - 0.3) / 2, 0.1);
  addWall(W * 0.35, H - 0.3, 0.18, W * 0.32, 0.42 + (H - 0.3) / 2, 0.1);

  // Carved wooden doorway jambs + swinging wooden door
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 0.34), woodMat);
  jambL.position.set(-0.9, 1.69, D / 2);
  const jambR = jambL.clone();
  jambR.position.x = 0.9;
  root.add(jambL, jambR);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.84, 0.45, D / 2);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.68, 2.45, 0.1), woodMat);
  doorMesh.position.set(0.84, 1.225, 0);
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#d4a24c', metalness: 0.85, roughness: 0.2 })
  );
  knob.position.set(1.48, 1.15, 0.08);
  doorPivot.add(doorMesh, knob);
  root.add(doorPivot);

  // Front verandah teak pillars
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, H - 0.1, 10), woodMat);
    pillar.position.set(i * (W * 0.22), 0.42 + (H - 0.1) / 2, D / 2 + 1.45);
    pillar.castShadow = true;
    root.add(pillar);
  }

  // Front steps
  const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.85), plinthMat);
  step.position.set(0, 0.11, D / 2 + 1.9);
  root.add(step);

  // Sloped Kerala hipped terracotta roof (fades/lifts smoothly when walking inside!)
  const roofGroup = new THREE.Group();
  const roofMain = new THREE.Mesh(new THREE.ConeGeometry(W * 0.78, 2.8, 4), roofMat);
  roofMain.rotation.y = Math.PI / 4;
  roofMain.scale.set(1.06, 1, (D + 2.6) / (W + 0.5));
  roofMain.position.set(0, 0.42 + H + 1.32, 0.45);
  roofMain.castShadow = true;
  roofGroup.add(roofMain);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(W * 0.4, 0.2, 0.25), woodMat);
  ridge.position.set(0, 0.42 + H + 2.65, 0.45);
  roofGroup.add(ridge);
  root.add(roofGroup);

  // House Signboard
  const signTex = createSignTexture(house.name, 'Traditional Kerala Home', '#1e3a28', '#f5f1e6');
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.88),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  sign.position.set(0, 3.35, D / 2 + 1.65);
  root.add(sign);

  // Furnished Interior (Bedroom, Living Room, Kitchen, Bathroom)
  const interiorGroup = new THREE.Group();
  const fabricMat = new THREE.MeshStandardMaterial({ color: '#2b5e41', roughness: 0.85 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: '#e6dcc5', roughness: 0.8 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#d4a24c', metalness: 0.75, roughness: 0.28 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: '#f3f4f6', roughness: 0.18 });

  // Living Room (Front-Left): Sofa + TV + Brass Lamp
  const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 0.9), fabricMat);
  sofa.position.set(-W * 0.28, 0.78, D * 0.26);
  const tvStand = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 0.45), woodMat);
  tvStand.position.set(-W * 0.28, 0.72, 0.48);
  const tvScreen = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.68, 0.08),
    new THREE.MeshStandardMaterial({ color: '#111827', emissive: '#1e3a5f', emissiveIntensity: 0.65, roughness: 0.2 })
  );
  tvScreen.position.set(-W * 0.28, 1.35, 0.48);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 1.15, 10), metalMat);
  lamp.position.set(-1.35, 1.02, D * 0.34);

  // Bedroom (Back-Left): Four-poster Bed + Study Computer Desk
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 2.5), woodMat);
  bedFrame.position.set(-W * 0.3, 0.68, -D * 0.28);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.24, 2.35), cushionMat);
  mattress.position.set(-W * 0.3, 0.98, -D * 0.28);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.75, 0.6), woodMat);
  desk.position.set(-1.1, 0.82, -D * 0.36);
  const monitor = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.42, 0.06),
    new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.5 })
  );
  monitor.position.set(-1.1, 1.42, -D * 0.38);

  // Kitchen (Back-Right): Counter, Clay/Gas Stove, Fridge
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.75), plinthMat);
  counter.position.set(W * 0.26, 0.88, -D * 0.38);
  const stove = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.14, 0.55),
    new THREE.MeshStandardMaterial({ color: '#27272a', metalness: 0.7, roughness: 0.35 })
  );
  stove.position.set(W * 0.22, 1.35, -D * 0.38);
  const fridge = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.78, 0.72), ceramicMat);
  fridge.position.set(W * 0.4, 1.34, -D * 0.35);

  // Bathroom (Front-Right): Basin & Shower Tile Partition
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.82, 12), ceramicMat);
  basin.position.set(W * 0.36, 0.86, D * 0.24);

  interiorGroup.add(sofa, tvStand, tvScreen, lamp, bedFrame, mattress, desk, monitor, counter, stove, fridge, basin);
  root.add(interiorGroup);

  return {
    id: house.id,
    root,
    wallMeshes,
    doorPivot,
    roofGroup,
    interiorGroup,
    tvScreen,
  };
}

export function createCoconutPalm(height = 10.5, lean = 0.22): THREE.Group {
  const palm = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b533b', roughness: 0.92 });
  const frondMat = new THREE.MeshStandardMaterial({ color: '#2b6e2f', roughness: 0.72, side: THREE.DoubleSide });
  const nutMat = new THREE.MeshStandardMaterial({ color: '#4d7c2c', roughness: 0.6 });

  const segs = 7;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < segs; i++) {
    const segH = height / segs;
    const rBot = 0.28 - i * 0.022;
    const rTop = 0.26 - i * 0.022;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.08, 7), trunkMat);
    const angle = lean * (i / segs);
    seg.position.set(cx + Math.sin(angle) * segH * 0.5, cy + segH * 0.5, 0);
    seg.rotation.z = -angle;
    seg.castShadow = true;
    palm.add(seg);
    cx += Math.sin(angle) * segH;
    cy += Math.cos(angle) * segH;
  }

  const crown = new THREE.Group();
  crown.position.set(cx, cy, 0);
  // Coconuts cluster
  for (let n = 0; n < 4; n++) {
    const a = (n / 4) * Math.PI * 2;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), nutMat);
    nut.position.set(Math.cos(a) * 0.28, -0.22, Math.sin(a) * 0.28);
    crown.add(nut);
  }
  // 8 arching fronds
  for (let f = 0; f < 8; f++) {
    const a = (f / 8) * Math.PI * 2;
    const frondGroup = new THREE.Group();
    frondGroup.rotation.y = a;
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 2.2), frondMat);
    blade1.position.set(0, 0.15, 1.1);
    blade1.rotation.x = 0.25;
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 1.6), frondMat);
    blade2.position.set(0, -0.35, 2.55);
    blade2.rotation.x = 0.78;
    frondGroup.add(blade1, blade2);
    crown.add(frondGroup);
  }
  palm.add(crown);
  return palm;
}

export function createBananaPlant(): THREE.Group {
  const g = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: '#5c8532', roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3b8c32', roughness: 0.62, side: THREE.DoubleSide });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.3, 8), stemMat);
  stem.position.y = 1.15;
  stem.castShadow = true;
  g.add(stem);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 1.95), leafMat);
    leaf.position.set(Math.sin(a) * 0.85, 2.25, Math.cos(a) * 0.85);
    leaf.rotation.y = a;
    leaf.rotation.x = 0.42;
    g.add(leaf);
  }
  const bunch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.09, 0.65, 8),
    new THREE.MeshStandardMaterial({ color: '#d4b42c', roughness: 0.5 })
  );
  bunch.position.set(0.28, 1.75, 0);
  g.add(bunch);
  return g;
}

export function createShopBuilding(
  title: string,
  subtitle: string,
  wallColor: string,
  awningColor: string,
  textures: VillageTextureSet,
  width = 8.4,
  depth = 6.2
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, map: textures.plasterMap, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#9c3e24', map: textures.terracottaMap, roughness: 0.75 });
  const awningMat = new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#9ed0e0', roughness: 0.15, metalness: 0.25 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.35, depth + 0.6), new THREE.MeshStandardMaterial({ color: '#6b5344', roughness: 0.9 }));
  base.position.y = 0.175;
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, 3.6, depth), wallMat);
  body.position.y = 2.15;
  body.castShadow = true;
  body.receiveShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(width * 0.72, 1.8, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.1, 1, depth / width);
  roof.position.y = 4.8;
  roof.castShadow = true;

  const awning = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.14, 1.55), awningMat);
  awning.position.set(0, 2.75, depth / 2 + 0.68);
  awning.rotation.x = 0.22;

  const windowGlass = new THREE.Mesh(new THREE.BoxGeometry(width * 0.45, 1.4, 0.12), glassMat);
  windowGlass.position.set(-width * 0.2, 1.6, depth / 2 + 0.02);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.14), new THREE.MeshStandardMaterial({ color: '#5c3419', map: textures.woodMap, roughness: 0.65 }));
  door.position.set(width * 0.22, 1.45, depth / 2 + 0.02);

  const signTex = createSignTexture(title, subtitle, '#16281c', '#f5f1e6');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.82, 1.1), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(0, 3.45, depth / 2 + 0.12);

  g.add(base, body, roof, awning, windowGlass, door, sign);
  return g;
}
