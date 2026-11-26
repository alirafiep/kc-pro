import * as THREE from 'three';

export interface VillageTextureSet {
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  roadMap: THREE.CanvasTexture;
  terracottaMap: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  paddyMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createVillageTextures(renderer: THREE.WebGLRenderer): VillageTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // 1. Lush Kerala tropical grass + laterite soil flecks
  const [gCanvas, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#4e7d3c';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const shade = (i % 5) * 9;
    gCtx.fillStyle = i % 11 === 0 ? `rgb(${112 + shade}, ${94 + shade}, ${58})` : `rgb(${64 + shade}, ${114 + shade}, ${48 + (i % 15)})`;
    gCtx.fillRect(x, y, 2 + (i % 3), 2 + ((i >> 2) % 3));
  }
  const grassMap = finalizeTexture(gCanvas, maxAniso, true, 36, 36);

  // Grass bump map (linear)
  const [gbCanvas, gbCtx] = makeCanvas(128, 128);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1200; i++) {
    const x = (i * 41) % 128;
    const y = (i * 89) % 128;
    const v = 96 + (i % 70);
    gbCtx.fillStyle = `rgb(${v},${v},${v})`;
    gbCtx.fillRect(x, y, 2, 2);
  }
  const grassBump = finalizeTexture(gbCanvas, maxAniso, false, 36, 36);

  // 2. Village asphalt road with warm laterite shoulder dust & crisp white center dashes
  const [rCanvas, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#3b3e42';
  rCtx.fillRect(0, 0, 256, 256);
  // Laterite shoulders
  rCtx.fillStyle = '#8f593c';
  rCtx.fillRect(0, 0, 14, 256);
  rCtx.fillRect(242, 0, 14, 256);
  // Road aggregate grain
  for (let i = 0; i < 1800; i++) {
    const x = 14 + ((i * 53) % 228);
    const y = (i * 97) % 256;
    const v = 50 + (i % 24);
    rCtx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    rCtx.fillRect(x, y, 2, 2);
  }
  // White edge lines & dashed center line
  rCtx.fillStyle = '#e5e2d7';
  rCtx.fillRect(18, 0, 4, 256);
  rCtx.fillRect(234, 0, 4, 256);
  rCtx.fillStyle = '#f2c96b';
  for (let y = 12; y < 256; y += 64) {
    rCtx.fillRect(125, y, 6, 36);
  }
  const roadMap = finalizeTexture(rCanvas, maxAniso, true, 1, 14);

  // 3. Mangalore Terracotta Roof Tiles
  const [tCanvas, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#9c3d22';
  tCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    tCtx.fillStyle = row % 2 === 0 ? '#ae4628' : '#8f351c';
    tCtx.fillRect(0, y, 256, 14);
    tCtx.fillStyle = '#5e2111';
    tCtx.fillRect(0, y + 14, 256, 2);
    for (let col = 0; col < 16; col++) {
      const x = col * 16 + (row % 2) * 8;
      tCtx.fillStyle = 'rgba(255,210,170,0.12)';
      tCtx.fillRect(x, y + 1, 6, 12);
      tCtx.fillStyle = 'rgba(30,10,5,0.22)';
      tCtx.fillRect(x + 13, y, 3, 14);
    }
  }
  const terracottaMap = finalizeTexture(tCanvas, maxAniso, true, 4, 3);

  // 4. Lime Plaster Wall Texture
  const [pCanvas, pCtx] = makeCanvas(128, 128);
  pCtx.fillStyle = '#f5f0e4';
  pCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) {
    const x = (i * 29) % 128;
    const y = (i * 67) % 128;
    pCtx.fillStyle = i % 2 === 0 ? 'rgba(180,165,140,0.12)' : 'rgba(255,255,255,0.15)';
    pCtx.fillRect(x, y, 4, 2);
  }
  const plasterMap = finalizeTexture(pCanvas, maxAniso, true, 2, 2);

  // 5. Teak Wood Planks
  const [wCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#704526';
  wCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const y = p * 32;
    wCtx.fillStyle = p % 2 === 0 ? '#794b2a' : '#683e21';
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = '#402411';
    wCtx.fillRect(0, y + 30, 256, 2);
    for (let g = 0; g < 18; g++) {
      wCtx.fillStyle = 'rgba(42, 21, 9, 0.16)';
      wCtx.fillRect(0, y + ((g * 7) % 28), 256, 1);
    }
  }
  const woodMap = finalizeTexture(wCanvas, maxAniso, true, 2, 2);

  // 6. Emerald Paddy Field Terraced Rows
  const [pdCanvas, pdCtx] = makeCanvas(256, 256);
  pdCtx.fillStyle = '#3c6e2f';
  pdCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    pdCtx.fillStyle = '#2d5738'; // shallow water glint between rice rows
    pdCtx.fillRect(0, y, 256, 5);
    pdCtx.fillStyle = '#6db33f';
    pdCtx.fillRect(0, y + 5, 256, 11);
    for (let x = 0; x < 256; x += 8) {
      pdCtx.fillStyle = (x + row) % 16 === 0 ? '#8ad149' : '#55992e';
      pdCtx.fillRect(x, y + 5, 4, 10);
    }
  }
  const paddyMap = finalizeTexture(pdCanvas, maxAniso, true, 4, 4);

  // 7. Radial Contact Shadow Disc (for actors & vehicles)
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 14, 10, 0.65)');
  grad.addColorStop(0.55, 'rgba(10, 14, 10, 0.3)');
  grad.addColorStop(1, 'rgba(10, 14, 10, 0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;

  return {
    grassMap,
    grassBump,
    roadMap,
    terracottaMap,
    plasterMap,
    woodMap,
    paddyMap,
    contactShadowMap,
    dispose: () => {
      grassMap.dispose();
      grassBump.dispose();
      roadMap.dispose();
      terracottaMap.dispose();
      plasterMap.dispose();
      woodMap.dispose();
      paddyMap.dispose();
      contactShadowMap.dispose();
    },
  };
}

export function createSignTexture(title: string, subtitle: string, bg: string, fg: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#d4a24c';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = fg;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 68, 460);
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = '#e7d5a8';
  ctx.fillText(subtitle, 256, 118, 460);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createNameplateTexture(username: string, emoteText?: string | null): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(320, 96);
  ctx.clearRect(0, 0, 320, 96);
  if (emoteText) {
    ctx.fillStyle = 'rgba(212, 162, 76, 0.94)';
    ctx.beginPath();
    ctx.roundRect(70, 4, 180, 34, 10);
    ctx.fill();
    ctx.fillStyle = '#141c16';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoteText, 160, 21);
  }
  ctx.fillStyle = 'rgba(15, 23, 18, 0.86)';
  ctx.beginPath();
  ctx.roundRect(36, 44, 248, 42, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 162, 76, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f5f1e6';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(username, 160, 65, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
