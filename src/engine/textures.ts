import * as THREE from 'three';
import { TrackId } from './types';

export interface TrackTextureBundle {
  roadAlbedo: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  boostPadMap: THREE.CanvasTexture;
  gantryBannerMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
}

export function createTrackTextures(
  trackId: TrackId,
  maxAnisotropy: number,
): TrackTextureBundle {
  const isNight = trackId === 'volcanic-overpass';
  const isPeriferico = trackId === 'coastal-solar';

  // 1. Gritty Weathered Guadalajara Asphalt Albedo Texture
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 512;
  roadCanvas.height = 512;
  const ctx = roadCanvas.getContext('2d')!;

  ctx.fillStyle = isNight ? '#151820' : isPeriferico ? '#2b2c2e' : '#20232a';
  ctx.fillRect(0, 0, 512, 512);

  // Coarse gritty aggregate + concrete dust speckles
  for (let i = 0; i < 8200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 7) * 13) % 512;
    const lum = isNight ? 18 + (i % 18) : isPeriferico ? 36 + (i % 26) : 26 + (i % 24);
    ctx.fillStyle = `rgb(${lum},${lum + 1},${lum + 3})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Raw tar repair patches & weathered asphalt cracks (crudo y real)
  ctx.strokeStyle = isNight ? 'rgba(6, 8, 12, 0.75)' : 'rgba(12, 13, 16, 0.62)';
  ctx.lineWidth = 3;
  for (let c = 0; c < 6; c++) {
    ctx.beginPath();
    let cx = 55 + ((c * 89) % 380);
    let cy = (c * 97) % 512;
    ctx.moveTo(cx, cy);
    for (let seg = 0; seg < 5; seg++) {
      cx += ((c + seg) % 2 === 0 ? 1 : -1) * (10 + (seg * 7) % 18);
      cy += 18 + (seg * 11) % 24;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Oil stains & heavy rubber tire wear grooves along the 4 lanes
  ctx.fillStyle = isNight ? 'rgba(4, 6, 10, 0.42)' : 'rgba(8, 10, 14, 0.34)';
  ctx.fillRect(60, 0, 58, 512);
  ctx.fillRect(164, 0, 58, 512);
  ctx.fillRect(290, 0, 58, 512);
  ctx.fillRect(394, 0, 58, 512);

  // Wet puddle reflections on López Mateos night circuit
  if (isNight) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(72, 48, 38, 140);
    ctx.fillRect(310, 220, 44, 165);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.07)';
    ctx.fillRect(180, 310, 34, 120);
  }

  // Authentic Mexican boulevard curbs (weathered traffic yellow + concrete / hazard black)
  const stripeCount = 8;
  const stripeH = 512 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const colorA = isPeriferico ? '#eab308' : isNight ? '#f59e0b' : '#eab308';
    const colorB = isPeriferico ? '#1f2937' : isNight ? '#1e293b' : '#94a3b8';
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, i * stripeH, 24, stripeH);
    ctx.fillRect(488, i * stripeH, 24, stripeH);
  }

  // Worn outer white boulevard shoulder lines
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.fillRect(28, 0, 6, 512);
  ctx.fillRect(478, 0, 6, 512);

  // Double-yellow Mexican avenue median lines + reflective vialetas
  ctx.fillStyle = isNight ? '#f59e0b' : '#eab308';
  ctx.fillRect(246, 0, 7, 512);
  ctx.fillRect(259, 0, 7, 512);
  ctx.fillStyle = '#fef08a';
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(253, y, 6, 12);
  }

  // Dashed lane dividers for 4-lane Guadalajara boulevard feel
  ctx.fillStyle = 'rgba(241, 245, 249, 0.82)';
  for (let y = 18; y < 512; y += 84) {
    ctx.fillRect(138, y, 6, 40);
    ctx.fillRect(368, y, 6, 40);
  }

  const roadAlbedo = new THREE.CanvasTexture(roadCanvas);
  roadAlbedo.colorSpace = THREE.SRGBColorSpace;
  roadAlbedo.wrapS = THREE.RepeatWrapping;
  roadAlbedo.wrapT = THREE.RepeatWrapping;
  roadAlbedo.repeat.set(1, 60);
  roadAlbedo.anisotropy = maxAnisotropy;

  // 2. Grayscale Asphalt Bump Map (coarser grit)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7500; i++) {
    const x = (i * 53) % 256;
    const y = (i * 113 + Math.floor(i / 5) * 19) % 256;
    const v = 80 + (i % 95);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  const roadBump = new THREE.CanvasTexture(bumpCanvas);
  roadBump.wrapS = THREE.RepeatWrapping;
  roadBump.wrapT = THREE.RepeatWrapping;
  roadBump.repeat.set(2, 120);
  roadBump.anisotropy = maxAnisotropy;

  // 3. Gritty Burnout Industrial Boost Pad Texture
  const padCanvas = document.createElement('canvas');
  padCanvas.width = 256;
  padCanvas.height = 512;
  const pCtx = padCanvas.getContext('2d')!;
  pCtx.fillStyle = '#111318';
  pCtx.fillRect(0, 0, 256, 512);

  // Hazard border stripes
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

  // 4. Authentic Mexican Vialidad Highway Gantry Sign for ALL 3 Guadalajara Circuits
  const banCanvas = document.createElement('canvas');
  banCanvas.width = 512;
  banCanvas.height = 128;
  const gCtx = banCanvas.getContext('2d')!;
  gCtx.fillStyle = '#090b10';
  gCtx.fillRect(0, 0, 512, 128);
  const sq = 32;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 16; c++) {
      gCtx.fillStyle = (r + c) % 2 === 0 ? '#e2e8f0' : '#0f172a';
      gCtx.fillRect(c * sq, r * sq, sq, sq);
    }
  }

  gCtx.fillStyle = isPeriferico ? '#14532d' : isNight ? '#064e3b' : '#065f46';
  gCtx.fillRect(0, 64, 512, 64);
  gCtx.strokeStyle = '#f8fafc';
  gCtx.lineWidth = 4;
  gCtx.strokeRect(4, 67, 504, 58);
  gCtx.fillStyle = '#ffffff';
  gCtx.font = 'bold 24px "Chakra Petch", sans-serif';
  gCtx.textAlign = 'center';
  gCtx.textBaseline = 'middle';
  const signLabel = isPeriferico
    ? 'PERIFÉRICO SUR · PUENTE GRANDE'
    : isNight
      ? 'AV. LÓPEZ MATEOS · LA MINERVA'
      : 'CALZADA OLÍMPICA · GUADALAJARA';
  gCtx.fillText(signLabel, 256, 97);

  const gantryBannerMap = new THREE.CanvasTexture(banCanvas);
  gantryBannerMap.colorSpace = THREE.SRGBColorSpace;
  gantryBannerMap.anisotropy = maxAnisotropy;

  // 5. Soft Radial Contact Shadow Disc
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sCtx = shCanvas.getContext('2d')!;
  const rad = sCtx.createRadialGradient(64, 64, 12, 64, 64, 62);
  rad.addColorStop(0, 'rgba(0,0,0,0.85)');
  rad.addColorStop(0.58, 'rgba(0,0,0,0.45)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = rad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shCanvas);

  return {
    roadAlbedo,
    roadBump,
    boostPadMap,
    gantryBannerMap,
    contactShadowMap,
  };
}
