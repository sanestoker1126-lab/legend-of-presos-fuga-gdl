import * as THREE from 'three';
import { TrackId } from './types';

export interface TrackTextureBundle {
  roadAlbedo: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  boostPadMap: THREE.CanvasTexture;
  gantryBannerMap: THREE.CanvasTexture;
  vialidadSignMap: THREE.CanvasTexture;
  buildingFacadeMap: THREE.CanvasTexture;
  buildingEmissiveMap: THREE.CanvasTexture;
  skyscraperMap: THREE.CanvasTexture;
  billboardMaps: THREE.CanvasTexture[];
  skyDomeMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createVialidadSignTexture(
  line1: string,
  line2: string,
  arrows: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);
  // Authentic Mexican SCT / Vialidad Jalisco emerald green reflective road sign
  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 1000, 232);

  // Inner subtle sheen gradient
  const sheen = ctx.createLinearGradient(0, 0, 1024, 256);
  sheen.addColorStop(0, 'rgba(255,255,255,0.09)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(18, 18, 988, 220);

  // Jalisco highway shield badge on left
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(42, 46, 98, 110);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(48, 52, 86, 26);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JAL', 91, 71);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 42px "Chakra Petch", sans-serif';
  ctx.fillText('GDL', 91, 132);

  // Main destinations
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = 'bold 48px "Chakra Petch", sans-serif';
  ctx.fillText(line1, 175, 102);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.fillText(line2, 175, 158);

  // Crisp lane arrows along bottom
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 38px "JetBrains Mono", monospace';
  ctx.fillText(arrows, 560, 218);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBillboardTexture(
  bgTop: string,
  bgBot: string,
  accent: string,
  eyebrow: string,
  headline: string,
  subline: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, bgTop);
  g.addColorStop(1, bgBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal urban accent stripe
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(130, 0);
  ctx.lineTo(75, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // Gritty weathering border
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(eyebrow, 118, 62);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px "Chakra Petch", sans-serif';
  ctx.fillText(headline, 118, 128);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subline, 118, 184);

  // Bottom neon strip
  ctx.fillStyle = accent;
  ctx.fillRect(118, 206, 355, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSkyDomeTexture(trackId: TrackId): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const isNight = trackId === 'volcanic-overpass';
  const isPeriferico = trackId === 'coastal-solar';

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (isNight) {
    // Deep Guadalajara nocturnal sky with warm amber/cyan urban light pollution near horizon
    grad.addColorStop(0.0, '#020510');
    grad.addColorStop(0.32, '#070e24');
    grad.addColorStop(0.50, '#121c38');
    grad.addColorStop(0.58, '#2b1e36');
    grad.addColorStop(0.64, '#542d26'); // Guadalajara sodium city-glow horizon
    grad.addColorStop(0.72, '#141722');
    grad.addColorStop(1.0, '#090b10');
  } else if (isPeriferico) {
    // Dusty raw Jalisco late-afternoon industrial haze (Puente Grande)
    grad.addColorStop(0.0, '#3a6289');
    grad.addColorStop(0.32, '#6f94b0');
    grad.addColorStop(0.50, '#c4a882');
    grad.addColorStop(0.60, '#e8b97c');
    grad.addColorStop(0.68, '#a38262');
    grad.addColorStop(1.0, '#463f38');
  } else {
    // Iconic dramatic Guadalajara golden-hour crimson/amber sunset (Calzada Olímpica)
    grad.addColorStop(0.0, '#1b3564');
    grad.addColorStop(0.28, '#4a558c');
    grad.addColorStop(0.45, '#b85b52');
    grad.addColorStop(0.55, '#eb8b42');
    grad.addColorStop(0.62, '#fcd183');
    grad.addColorStop(0.70, '#855848');
    grad.addColorStop(1.0, '#362d2a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  if (isNight) {
    // Crisp stars in upper dome
    for (let i = 0; i < 160; i++) {
      const sx = (i * 97 + 19) % 512;
      const sy = (i * 43 + 7) % 110;
      const alpha = 0.35 + ((i * 29) % 65) / 100;
      ctx.fillStyle = `rgba(226, 232, 240, ${alpha})`;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    // Subtle moon glow
    const moon = ctx.createRadialGradient(380, 68, 2, 380, 68, 34);
    moon.addColorStop(0, 'rgba(248, 250, 252, 0.95)');
    moon.addColorStop(0.25, 'rgba(186, 230, 253, 0.35)');
    moon.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = moon;
    ctx.fillRect(340, 28, 80, 80);
  } else {
    // Glowing Jalisco sun disc low on horizon + warm cloud streaks
    const sunX = isPeriferico ? 140 : 350;
    const sunY = isPeriferico ? 112 : 138;
    const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 72);
    sun.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
    sun.addColorStop(0.22, 'rgba(253, 186, 116, 0.65)');
    sun.addColorStop(0.6, 'rgba(249, 115, 22, 0.18)');
    sun.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(sunX - 72, sunY - 72, 144, 144);

    // High altitude Jalisco cloud bands
    ctx.fillStyle = isPeriferico ? 'rgba(255,244,229,0.22)' : 'rgba(254,215,170,0.26)';
    for (let i = 0; i < 18; i++) {
      const cx = (i * 83) % 512;
      const cy = 54 + ((i * 23) % 72);
      const cw = 48 + ((i * 19) % 70);
      ctx.fillRect(cx, cy, cw, 4 + (i % 4));
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingFacadeTextures(
  trackId: TrackId,
  maxAnisotropy: number,
): { albedo: THREE.CanvasTexture; emissive: THREE.CanvasTexture; skyscraper: THREE.CanvasTexture } {
  const isNight = trackId === 'volcanic-overpass';
  const [c, ctx] = makeCanvas(512, 512);
  const [ec, eCtx] = makeCanvas(512, 512);

  // Gritty Guadalajara concrete / stucco urban building base
  ctx.fillStyle = isNight ? '#1e2430' : '#a8a29e';
  ctx.fillRect(0, 0, 512, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);

  // Weathering vertical rain streaks & stucco grit
  for (let i = 0; i < 1800; i++) {
    const x = (i * 67) % 512;
    const y = (i * 131) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, 4, 8);
  }

  // Horizontal floor concrete slabs (6 floors)
  const floors = 6;
  const cols = 6;
  const floorH = Math.floor(420 / floors);
  const colW = Math.floor(512 / cols);

  for (let f = 0; f < floors; f++) {
    const fy = f * floorH;
    // Floor concrete cornice / balcony ledge
    ctx.fillStyle = isNight ? '#111827' : '#78716c';
    ctx.fillRect(0, fy, 512, 8);
    ctx.fillStyle = isNight ? '#334155' : '#d6d3d1';
    ctx.fillRect(0, fy + 8, 512, 3);

    for (let col = 0; col < cols; col++) {
      const wx = col * colW + 14;
      const wy = fy + 18;
      const ww = colW - 28;
      const wh = floorH - 28;

      const hash = (f * 13 + col * 29 + (isNight ? 7 : 3)) % 11;
      const lit = isNight ? hash < 6 : hash < 3;

      // Dark window frame
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

      if (lit) {
        const warm = hash % 3 !== 0;
        const winCol = warm ? '#fde68a' : '#bae6fd';
        ctx.fillStyle = winCol;
        ctx.fillRect(wx, wy, ww, wh);
        // Subtle venetian blind / curtain lines
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.fillRect(wx, wy, ww, Math.floor(wh * 0.35));

        eCtx.fillStyle = warm ? '#f59e0b' : '#38bdf8';
        eCtx.fillRect(wx, wy, ww, wh);
      } else {
        ctx.fillStyle = isNight ? '#0b1220' : '#293548';
        ctx.fillRect(wx, wy, ww, wh);
        // Sky diagonal reflection on glass
        ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.fillRect(wx + 2, wy + 2, Math.floor(ww * 0.45), Math.floor(wh * 0.4));
      }
    }
  }

  // Ground-floor Mexican street commerce (cortinas metálicas, toldos, rótulos luminosos)
  ctx.fillStyle = isNight ? '#0f172a' : '#57534e';
  ctx.fillRect(0, 420, 512, 92);

  // Colorful striped Mexican shop awning (toldo rojo/amarillo o azul/blanco)
  const awningColors = ['#dc2626', '#f8fafc', '#dc2626', '#f8fafc', '#f59e0b', '#0284c7', '#f59e0b', '#0284c7'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = awningColors[i];
    ctx.fillRect(i * 64, 422, 64, 24);
  }
  // Glowing storefront sign strip
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(18, 454, 210, 44);
  ctx.fillStyle = '#dc2626';
  ctx.font = 'bold 20px "Chakra Petch", sans-serif';
  ctx.fillText('ABARROTES · TACOS', 28, 483);

  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(274, 454, 216, 44);
  ctx.fillStyle = '#0f172a';
  ctx.fillText('FARMACIA · 24H', 292, 483);

  eCtx.fillStyle = isNight ? '#fbbf24' : '#78350f';
  eCtx.fillRect(18, 454, 210, 44);
  eCtx.fillStyle = isNight ? '#38bdf8' : '#0c4a6e';
  eCtx.fillRect(274, 454, 216, 44);

  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAnisotropy;

  const emissive = new THREE.CanvasTexture(ec);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = THREE.RepeatWrapping;
  emissive.wrapT = THREE.RepeatWrapping;
  emissive.anisotropy = maxAnisotropy;

  // Modern Guadalajara Glass Curtain-Wall Skyscraper Texture (Hotel Riu / Torre Américas)
  const [sc, sCtx] = makeCanvas(512, 512);
  sCtx.fillStyle = isNight ? '#09111f' : '#1e3a5f';
  sCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const ry = row * 32;
    sCtx.fillStyle = '#0f172a';
    sCtx.fillRect(0, ry, 512, 5);
    for (let col = 0; col < 12; col++) {
      const rx = col * 42 + 4;
      const isLit = (row * 7 + col * 11) % 5 < (isNight ? 3 : 2);
      sCtx.fillStyle = isLit
        ? row % 3 === 0
          ? '#fde68a'
          : '#7dd3fc'
        : isNight
          ? '#132038'
          : '#38bdf8';
      sCtx.globalAlpha = isLit ? (isNight ? 0.85 : 0.45) : 0.28;
      sCtx.fillRect(rx, ry + 7, 34, 21);
    }
  }
  sCtx.globalAlpha = 1;
  const skyscraper = new THREE.CanvasTexture(sc);
  skyscraper.colorSpace = THREE.SRGBColorSpace;
  skyscraper.wrapS = THREE.RepeatWrapping;
  skyscraper.wrapT = THREE.RepeatWrapping;
  skyscraper.anisotropy = maxAnisotropy;

  return { albedo, emissive, skyscraper };
}

export function createTrackTextures(
  trackId: TrackId,
  maxAnisotropy: number,
): TrackTextureBundle {
  const isNight = trackId === 'volcanic-overpass';
  const isPeriferico = trackId === 'coastal-solar';

  // 1. High-Detail 1024x1024 Gritty Guadalajara Asphalt Albedo Texture
  const [roadCanvas, ctx] = makeCanvas(1024, 1024);

  ctx.fillStyle = isNight ? '#151922' : isPeriferico ? '#2a2b2f' : '#21242b';
  ctx.fillRect(0, 0, 1024, 1024);

  // Coarse gritty aggregate + concrete dust speckles
  for (let i = 0; i < 16000; i++) {
    const x = (i * 137) % 1024;
    const y = (i * 389 + Math.floor(i / 7) * 23) % 1024;
    const lum = isNight ? 18 + (i % 19) : isPeriferico ? 36 + (i % 26) : 26 + (i % 25);
    ctx.fillStyle = `rgb(${lum},${lum + 1},${lum + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Patched asphalt repairs (bacheo típico de Guadalajara)
  ctx.fillStyle = isNight ? 'rgba(9, 11, 16, 0.55)' : 'rgba(18, 20, 24, 0.45)';
  ctx.fillRect(150, 190, 128, 84);
  ctx.fillRect(670, 560, 146, 98);
  ctx.fillRect(360, 790, 110, 74);

  // Raw tar repair cracks
  ctx.strokeStyle = isNight ? 'rgba(4, 6, 10, 0.85)' : 'rgba(10, 12, 16, 0.72)';
  ctx.lineWidth = 5;
  for (let c = 0; c < 8; c++) {
    ctx.beginPath();
    let cx = 110 + ((c * 149) % 780);
    let cy = (c * 137) % 1024;
    ctx.moveTo(cx, cy);
    for (let seg = 0; seg < 6; seg++) {
      cx += ((c + seg) % 2 === 0 ? 1 : -1) * (18 + (seg * 13) % 34);
      cy += 28 + (seg * 19) % 40;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Heavy rubber tire wear grooves along the 4 boulevard lanes
  ctx.fillStyle = isNight ? 'rgba(4, 6, 10, 0.44)' : 'rgba(8, 10, 14, 0.34)';
  ctx.fillRect(120, 0, 116, 1024);
  ctx.fillRect(328, 0, 116, 1024);
  ctx.fillRect(580, 0, 116, 1024);
  ctx.fillRect(788, 0, 116, 1024);

  // SIAPA cast-iron manhole covers on outer shoulders
  for (const [mx, my] of [
    [168, 320],
    [846, 740],
  ]) {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(mx - 10, my - 2, 20, 4);
  }

  // Reflective wet street puddles on López Mateos night circuit
  if (isNight) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.11)';
    ctx.fillRect(140, 96, 82, 260);
    ctx.fillRect(620, 440, 92, 310);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.09)';
    ctx.fillRect(360, 620, 74, 240);
  }

  // Authentic Mexican boulevard curbs (vivid weathered traffic yellow + concrete/charcoal)
  const stripeCount = 8;
  const stripeH = 1024 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const colorA = '#eab308';
    const colorB = isPeriferico ? '#1f2937' : isNight ? '#1e293b' : '#94a3b8';
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, i * stripeH, 46, stripeH);
    ctx.fillRect(978, i * stripeH, 46, stripeH);
  }

  // Outer white shoulder lines
  ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
  ctx.fillRect(54, 0, 12, 1024);
  ctx.fillRect(958, 0, 12, 1024);

  // Double-yellow Mexican avenue median lines + reflective vialetas (cat's eyes)
  ctx.fillStyle = isNight ? '#f59e0b' : '#eab308';
  ctx.fillRect(492, 0, 14, 1024);
  ctx.fillRect(518, 0, 14, 1024);
  ctx.fillStyle = '#fef08a';
  for (let y = 48; y < 1024; y += 256) {
    ctx.fillRect(506, y, 12, 24);
  }

  // Crisp white dashed lane dividers + painted Mexican forward road arrows
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  for (let y = 36; y < 1024; y += 168) {
    ctx.fillRect(276, y, 12, 80);
    ctx.fillRect(736, y, 12, 80);
  }

  // Painted boulevard lane direction arrows (right lanes forward, left lanes oncoming!)
  ctx.fillStyle = 'rgba(241, 245, 249, 0.34)';
  // Forward arrow on right lane
  ctx.beginPath();
  ctx.moveTo(640, 200);
  ctx.lineTo(680, 260);
  ctx.lineTo(656, 260);
  ctx.lineTo(656, 360);
  ctx.lineTo(624, 360);
  ctx.lineTo(624, 260);
  ctx.lineTo(600, 260);
  ctx.closePath();
  ctx.fill();

  // Oncoming arrow on left lane (subtle warning for Burnout contramano!)
  ctx.beginPath();
  ctx.moveTo(384, 820);
  ctx.lineTo(424, 760);
  ctx.lineTo(400, 760);
  ctx.lineTo(400, 660);
  ctx.lineTo(368, 660);
  ctx.lineTo(368, 760);
  ctx.lineTo(344, 760);
  ctx.closePath();
  ctx.fill();

  const roadAlbedo = new THREE.CanvasTexture(roadCanvas);
  roadAlbedo.colorSpace = THREE.SRGBColorSpace;
  roadAlbedo.wrapS = THREE.RepeatWrapping;
  roadAlbedo.wrapT = THREE.RepeatWrapping;
  roadAlbedo.repeat.set(1, 56);
  roadAlbedo.anisotropy = maxAnisotropy;

  // 2. Grayscale Asphalt Bump Map
  const [bumpCanvas, bCtx] = makeCanvas(512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = (i * 53) % 512;
    const y = (i * 113 + Math.floor(i / 5) * 19) % 512;
    const v = 74 + (i % 105);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  const roadBump = new THREE.CanvasTexture(bumpCanvas);
  roadBump.wrapS = THREE.RepeatWrapping;
  roadBump.wrapT = THREE.RepeatWrapping;
  roadBump.repeat.set(2, 112);
  roadBump.anisotropy = maxAnisotropy;

  // 3. Asphalt Roughness Map (slick wet puddles at night vs gritty dry tarmac)
  const [roughCanvas, rCtx] = makeCanvas(512, 512);
  rCtx.fillStyle = isNight ? '#7a7a7a' : '#d2d2d2';
  rCtx.fillRect(0, 0, 512, 512);
  // Smoother polished tire tracks
  rCtx.fillStyle = isNight ? '#444444' : '#a8a8a8';
  rCtx.fillRect(60, 0, 58, 512);
  rCtx.fillRect(164, 0, 58, 512);
  rCtx.fillRect(290, 0, 58, 512);
  rCtx.fillRect(394, 0, 58, 512);
  if (isNight) {
    // Mirror-slick rain puddles
    rCtx.fillStyle = '#181818';
    rCtx.fillRect(70, 48, 41, 130);
    rCtx.fillRect(310, 220, 46, 155);
    rCtx.fillRect(180, 310, 37, 120);
  }
  const roadRoughness = new THREE.CanvasTexture(roughCanvas);
  roadRoughness.wrapS = THREE.RepeatWrapping;
  roadRoughness.wrapT = THREE.RepeatWrapping;
  roadRoughness.repeat.set(1, 56);
  roadRoughness.anisotropy = maxAnisotropy;

  // 4. Gritty Burnout Industrial Boost Pad Texture
  const [padCanvas, pCtx] = makeCanvas(256, 512);
  pCtx.fillStyle = '#111318';
  pCtx.fillRect(0, 0, 256, 512);
  pCtx.fillStyle = '#f59e0b';
  pCtx.fillRect(0, 0, 14, 512);
  pCtx.fillRect(242, 0, 14, 512);

  const grad = pCtx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#ef4444');
  grad.addColorStop(0.5, '#f59e0b');
  grad.addColorStop(1, '#facc15');
  pCtx.strokeStyle = grad;
  pCtx.lineWidth = 26;
  pCtx.lineCap = 'square';
  pCtx.lineJoin = 'miter';
  for (let y = 70; y < 512; y += 110) {
    pCtx.beginPath();
    pCtx.moveTo(38, y + 48);
    pCtx.lineTo(128, y - 16);
    pCtx.lineTo(218, y + 48);
    pCtx.stroke();
  }
  const boostPadMap = new THREE.CanvasTexture(padCanvas);
  boostPadMap.colorSpace = THREE.SRGBColorSpace;
  boostPadMap.anisotropy = maxAnisotropy;

  // 5. Start/Finish Gantry Banner (Authentic Mexican Vialidad Highway Sign)
  const [banCanvas, gCtx] = makeCanvas(1024, 256);
  gCtx.fillStyle = '#090b10';
  gCtx.fillRect(0, 0, 1024, 256);
  const sq = 32;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 32; c++) {
      gCtx.fillStyle = (r + c) % 2 === 0 ? '#e2e8f0' : '#0f172a';
      gCtx.fillRect(c * sq, r * sq, sq, sq);
    }
  }
  gCtx.fillStyle = '#065f46';
  gCtx.fillRect(0, 96, 1024, 160);
  gCtx.strokeStyle = '#f8fafc';
  gCtx.lineWidth = 8;
  gCtx.strokeRect(10, 104, 1004, 142);

  gCtx.fillStyle = '#ffffff';
  gCtx.font = 'bold 44px "Chakra Petch", sans-serif';
  gCtx.textAlign = 'center';
  gCtx.textBaseline = 'middle';
  const signLabel = isPeriferico
    ? 'PERIFÉRICO SUR · PENAL PUENTE GRANDE'
    : isNight
      ? 'AV. LÓPEZ MATEOS · LA MINERVA · GDL'
      : 'CALZADA OLÍMPICA · GUADALAJARA, JAL.';
  gCtx.fillText(signLabel, 512, 156);

  gCtx.fillStyle = '#fde047';
  gCtx.font = 'bold 26px "JetBrains Mono", monospace';
  const subSign = isPeriferico
    ? '← ZAPOPAN     ↑ TONALÁ / PENAL     PERIFÉRICO SUR →'
    : isNight
      ? '← AV. VALLARTA   ↑ LA MINERVA / ARCOS   MATUTE REMUS →'
      : '← CENTRO GDL    ↑ CUCEI / LÍNEA 3    ESTADIO OLÍMPICO →';
  gCtx.fillText(subSign, 512, 214);

  const gantryBannerMap = new THREE.CanvasTexture(banCanvas);
  gantryBannerMap.colorSpace = THREE.SRGBColorSpace;
  gantryBannerMap.anisotropy = maxAnisotropy;

  // 6. Mid-Track Overhead Vialidad Sign
  const vialidadSignMap = isPeriferico
    ? createVialidadSignTexture('PUENTE GRANDE · PENAL', 'CARRETERA LIBRE A ZAPOTLANEJO', '← PERIFÉRICO     ↑ FUGA     TONALÁ ↗', maxAnisotropy)
    : isNight
      ? createVialidadSignTexture('GLORIETA LA MINERVA', 'PUENTE MATUTE REMUS · ARCOS GDL', '← AV. VALLARTA     ↑ CENTRO     ZAPOPAN ↗', maxAnisotropy)
      : createVialidadSignTexture('BLVD. MARCELINO G. BARRAGÁN', 'ESTADIO TECNOLÓGICO · MI TREN L3', '← CUCEI UdeG     ↑ OLÍMPICA     REVOLUCIÓN ↗', maxAnisotropy);

  // 7. Building Facades & Glass Skyscraper Textures
  const { albedo: buildingFacadeMap, emissive: buildingEmissiveMap, skyscraper: skyscraperMap } =
    createBuildingFacadeTextures(trackId, maxAnisotropy);

  // 8. Authentic Guadalajara Espectaculares / Billboards
  const billboardMaps: THREE.CanvasTexture[] = [
    createBillboardTexture('#7c2d12', '#1c1917', '#ef4444', 'GUADALAJARA · JALISCO', 'TORTAS AHOGADAS', 'BIROTE SALADO · SALSA BRAVA 24H', maxAnisotropy),
    createBillboardTexture('#0f172a', '#020617', '#f59e0b', 'LEGEND OF PRESOS', 'FUGA EN GDL', 'SIN LEY EN CALZADA Y PERIFÉRICO', maxAnisotropy),
    createBillboardTexture('#064e3b', '#022c22', '#10b981', 'SITREN · MI TREN', 'LÍNEA 3 · GDL', 'ZAPOPAN · CENTRO · TLAQUEPAQUE', maxAnisotropy),
    createBillboardTexture('#450a0a', '#18181b', '#eab308', 'ZONA METROPOLITANA', 'BIRRIA Y TEQUILA', 'EL CORAZÓN DE JALISCO · MÉXICO', maxAnisotropy),
    createBillboardTexture('#1e1b4b', '#090d16', '#38bdf8', 'AV. LÓPEZ MATEOS', 'LA MINERVA · GDL', 'ZONA FINANCIERA · MATUTE REMUS', maxAnisotropy),
    createBillboardTexture('#3f3f46', '#18181b', '#f97316', 'TALLER CLANDESTINO', 'EL MECÁNICO V8', 'TURBOS · NITRO · BLINDAJE ACERO', maxAnisotropy),
  ];

  // 9. Atmospheric Gradient SkyDome Texture
  const skyDomeMap = createSkyDomeTexture(trackId);

  // 10. Soft Radial Contact Shadow Disc
  const [shCanvas, sCtx] = makeCanvas(128, 128);
  const rad = sCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
  rad.addColorStop(0, 'rgba(0,0,0,0.88)');
  rad.addColorStop(0.58, 'rgba(0,0,0,0.48)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = rad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shCanvas);

  return {
    roadAlbedo,
    roadBump,
    roadRoughness,
    boostPadMap,
    gantryBannerMap,
    vialidadSignMap,
    buildingFacadeMap,
    buildingEmissiveMap,
    skyscraperMap,
    billboardMaps,
    skyDomeMap,
    contactShadowMap,
  };
}
