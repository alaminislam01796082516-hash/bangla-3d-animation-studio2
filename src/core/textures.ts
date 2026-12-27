import * as THREE from 'three';

export interface TextureBundle {
  map: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
}

const textureCache = new Map<string, TextureBundle>();
const singleTextureCache = new Map<string, THREE.CanvasTexture>();
let maxAniso = 4;

export function setTextureMaxAnisotropy(value: number): void {
  maxAniso = Math.max(1, Math.min(value || 4, 16));
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable for procedural textures');
  }
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isSRGB: boolean,
  repeatX = 1,
  repeatY = 1,
  wrap = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function getBrickWallTextures(baseHex = '#a85a42', plasterTint = '#d5c7b2', repeatX = 2, repeatY = 2): TextureBundle {
  const key = `brick_${baseHex}_${plasterTint}_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  const [cRough, ctxR] = makeCanvas(size, size);
  const rand = seededRand(baseHex.length * 917 + plasterTint.length * 31);

  ctxC.fillStyle = plasterTint;
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#555555';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#dedede';
  ctxR.fillRect(0, 0, size, size);

  const brickH = 16;
  const brickW = 32;
  const baseColor = new THREE.Color(baseHex);

  for (let row = 0; row < size / brickH; row++) {
    const offset = (row % 2) * (brickW * 0.5);
    for (let col = -1; col <= size / brickW; col++) {
      const x = col * brickW + offset;
      const y = row * brickH;
      const shade = 0.85 + rand() * 0.28;
      const r = Math.min(255, Math.round(baseColor.r * 255 * shade));
      const g = Math.min(255, Math.round(baseColor.g * 255 * shade));
      const b = Math.min(255, Math.round(baseColor.b * 255 * shade));
      ctxC.fillStyle = `rgb(${r},${g},${b})`;
      ctxC.fillRect(x + 1.5, y + 1.5, brickW - 3, brickH - 3);

      const bv = Math.round(160 + rand() * 75);
      ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
      ctxB.fillRect(x + 1.5, y + 1.5, brickW - 3, brickH - 3);

      const rv = Math.round(190 + rand() * 50);
      ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
      ctxR.fillRect(x + 1.5, y + 1.5, brickW - 3, brickH - 3);
    }
  }

  // Subtle plaster weathering streaks (common in humid Bengal climate)
  for (let i = 0; i < 18; i++) {
    const x = rand() * size;
    const w = 8 + rand() * 26;
    const grad = ctxC.createLinearGradient(x, 0, x, size * 0.45);
    grad.addColorStop(0, 'rgba(35, 38, 30, 0.22)');
    grad.addColorStop(1, 'rgba(35, 38, 30, 0)');
    ctxC.fillStyle = grad;
    ctxC.fillRect(x, 0, w, size * 0.45);
  }

  const bundle: TextureBundle = {
    map: configureTexture(cCol, true, repeatX, repeatY),
    bumpMap: configureTexture(cBump, false, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, repeatX, repeatY),
  };
  textureCache.set(key, bundle);
  return bundle;
}

export function getPlasterWallTextures(baseHex = '#dfd7c5', weathered = true, repeatX = 1, repeatY = 1): TextureBundle {
  const key = `plaster_${baseHex}_${weathered}_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  const [cRough, ctxR] = makeCanvas(size, size);
  const rand = seededRand(baseHex.charCodeAt(1) * 113 + (weathered ? 55 : 9));

  ctxC.fillStyle = baseHex;
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#cccccc';
  ctxR.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 5;
    const alpha = 0.03 + rand() * 0.06;
    ctxC.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(40,35,28,${alpha})`;
    ctxC.beginPath();
    ctxC.arc(x, y, r, 0, Math.PI * 2);
    ctxC.fill();

    const bv = Math.round(115 + rand() * 35);
    ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.fillRect(x, y, r, r);

    const rv = Math.round(170 + rand() * 75);
    ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
    ctxR.fillRect(x, y, r * 1.4, r * 1.4);
  }

  if (weathered) {
    // Damp moss/rain base near bottom of walls
    const bottomGrad = ctxC.createLinearGradient(0, size * 0.72, 0, size);
    bottomGrad.addColorStop(0, 'rgba(55, 62, 48, 0)');
    bottomGrad.addColorStop(1, 'rgba(48, 52, 40, 0.34)');
    ctxC.fillStyle = bottomGrad;
    ctxC.fillRect(0, size * 0.72, size, size * 0.28);
  }

  const bundle: TextureBundle = {
    map: configureTexture(cCol, true, repeatX, repeatY),
    bumpMap: configureTexture(cBump, false, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, repeatX, repeatY),
  };
  textureCache.set(key, bundle);
  return bundle;
}

export function getCorrugatedTinTextures(tintHex = '#7c8b96', rusted = false, repeatX = 2, repeatY = 1): TextureBundle {
  const key = `tin_${tintHex}_${rusted}_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  const [cRough, ctxR] = makeCanvas(size, size);
  const base = new THREE.Color(tintHex);
  const rand = seededRand(tintHex.charCodeAt(2) * 33 + (rusted ? 77 : 3));

  for (let x = 0; x < size; x++) {
    const wave = Math.sin((x / size) * Math.PI * 2 * 14);
    const shade = 0.8 + wave * 0.18;
    const r = Math.min(255, Math.round(base.r * 255 * shade));
    const g = Math.min(255, Math.round(base.g * 255 * shade));
    const b = Math.min(255, Math.round(base.b * 255 * shade));
    ctxC.fillStyle = `rgb(${r},${g},${b})`;
    ctxC.fillRect(x, 0, 1, size);

    const bv = Math.round(128 + wave * 110);
    ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.fillRect(x, 0, 1, size);

    const rv = Math.round(115 - wave * 35);
    ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
    ctxR.fillRect(x, 0, 1, size);
  }

  // Sheet overlap seams
  for (let y = 64; y < size; y += 64) {
    ctxC.fillStyle = 'rgba(0,0,0,0.22)';
    ctxC.fillRect(0, y, size, 2);
    ctxB.fillStyle = '#202020';
    ctxB.fillRect(0, y, size, 2);
  }

  if (rusted) {
    for (let i = 0; i < 48; i++) {
      const rx = rand() * size;
      const ry = rand() * size;
      const rw = 6 + rand() * 20;
      const rh = 10 + rand() * 34;
      ctxC.fillStyle = `rgba(122, 61, 30, ${0.2 + rand() * 0.35})`;
      ctxC.fillRect(rx, ry, rw, rh);
      ctxR.fillStyle = 'rgba(235, 235, 235, 0.8)';
      ctxR.fillRect(rx, ry, rw, rh);
    }
  }

  const bundle: TextureBundle = {
    map: configureTexture(cCol, true, repeatX, repeatY),
    bumpMap: configureTexture(cBump, false, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, repeatX, repeatY),
  };
  textureCache.set(key, bundle);
  return bundle;
}

export function getWindowGridTextures(cols = 4, rows = 5, nightGlow = 0.7): TextureBundle {
  const key = `win_${cols}_${rows}_${nightGlow.toFixed(1)}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cEmi, ctxE] = makeCanvas(size, size);
  const [cRough, ctxR] = makeCanvas(size, size);
  const rand = seededRand(cols * 97 + rows * 53);

  ctxC.fillStyle = '#c9c2b4';
  ctxC.fillRect(0, 0, size, size);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#d4d4d4';
  ctxR.fillRect(0, 0, size, size);

  const cellW = size / cols;
  const cellH = size / rows;
  const padX = cellW * 0.18;
  const padY = cellH * 0.2;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + padX;
      const y = r * cellH + padY;
      const w = cellW - padX * 2;
      const h = cellH - padY * 2;

      // Dark window frame
      ctxC.fillStyle = '#2c3540';
      ctxC.fillRect(x - 2, y - 2, w + 4, h + 4);

      const lit = rand() < nightGlow;
      const grad = ctxC.createLinearGradient(x, y, x, y + h);
      if (lit) {
        grad.addColorStop(0, '#4f6d82');
        grad.addColorStop(1, '#263847');
      } else {
        grad.addColorStop(0, '#2b3e50');
        grad.addColorStop(1, '#182430');
      }
      ctxC.fillStyle = grad;
      ctxC.fillRect(x, y, w, h);

      // Mullions
      ctxC.fillStyle = '#1e2730';
      ctxC.fillRect(x + w * 0.5 - 1, y, 2, h);
      ctxC.fillRect(x, y + h * 0.5 - 1, w, 2);

      // Smooth glass roughness
      ctxR.fillStyle = '#262626';
      ctxR.fillRect(x, y, w, h);

      if (lit) {
        ctxE.fillStyle = rand() > 0.35 ? '#f5b963' : '#e0f2fe';
        ctxE.fillRect(x + 1, y + 1, w - 2, h - 2);
        ctxE.fillStyle = '#000000';
        ctxE.fillRect(x + w * 0.5 - 1, y, 2, h);
      }
    }
  }

  const bundle: TextureBundle = {
    map: configureTexture(cCol, true, 1, 1),
    emissiveMap: configureTexture(cEmi, true, 1, 1),
    roughnessMap: configureTexture(cRough, false, 1, 1),
  };
  textureCache.set(key, bundle);
  return bundle;
}

export function getAsphaltTextures(repeatX = 1, repeatY = 12): TextureBundle {
  const key = `asphalt_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  const [cRough, ctxR] = makeCanvas(size, size);
  const rand = seededRand(4049);

  ctxC.fillStyle = '#33363b';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#7f7f7f';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#c8c8c8';
  ctxR.fillRect(0, 0, size, size);

  // Aggregate grit
  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 35 + Math.round(rand() * 44);
    ctxC.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctxC.fillRect(x, y, 2, 2);

    const bv = 90 + Math.round(rand() * 80);
    ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.fillRect(x, y, 2, 2);

    const rv = 155 + Math.round(rand() * 85);
    ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
    ctxR.fillRect(x, y, 2, 2);
  }

  // Asphalt cracks
  ctxC.strokeStyle = 'rgba(18, 20, 22, 0.75)';
  ctxB.strokeStyle = '#202020';
  for (let i = 0; i < 5; i++) {
    ctxC.beginPath();
    ctxB.beginPath();
    let x = rand() * size;
    let y = rand() * size;
    ctxC.moveTo(x, y);
    ctxB.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += (rand() - 0.5) * 32;
      y += rand() * 24;
      ctxC.lineTo(x, y);
      ctxB.lineTo(x, y);
    }
    ctxC.lineWidth = 1.2;
    ctxB.lineWidth = 1.8;
    ctxC.stroke();
    ctxB.stroke();
  }

  // Edge white lines
  ctxC.fillStyle = '#d4d4d0';
  ctxC.fillRect(8, 0, 5, size);
  ctxC.fillRect(size - 13, 0, 5, size);

  // Dashed center line (yellowish Bangladesh highway)
  ctxC.fillStyle = '#eab308';
  for (let y = 10; y < size; y += 64) {
    ctxC.fillRect(size / 2 - 4, y, 8, 36);
  }

  const bundle: TextureBundle = {
    map: configureTexture(cCol, true, repeatX, repeatY),
    bumpMap: configureTexture(cBump, false, repeatX, repeatY),
    roughnessMap: configureTexture(cRough, false, repeatX, repeatY),
  };
  textureCache.set(key, bundle);
  return bundle;
}

export function getWoodPlankTextures(tintHex = '#6c4427', repeatX = 1, repeatY = 1): TextureBundle {
  const key = `wood_${tintHex}_${repeatX}_${repeatY}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBump, ctxB] = makeCanvas(size, size);
  const rand = seededRand(tintHex.charCodeAt(1) * 211);
  const base = new THREE.Color(tintHex);

  const planks = 8;
  const ph = size / planks;

  for (let p = 0; p < planks; p++) {
    const shade = 0.8 + rand() * 0.35;
    const r = Math.min(255, Math.round(base.r * 255 * shade));
    const g = Math.min(255, Math.round(base.g * 255 * shade));
    const b = Math.min(255, Math.round(base.b * 255 * shade));
    ctxC.fillStyle = `rgb(${r},${g},${b})`;
    ctxC.fillRect(0, p * ph, size, ph - 1.5);
    ctxC.fillStyle = '#24150a';
    ctxC.fillRect(0, (p + 1) * ph - 1.5, size, 1.5);

    ctxB.fillStyle = '#999999';
    ctxB.fillRect(0, p * ph, size, ph - 1.5);
    ctxB.fillStyle = '#222222';
    ctxB.fillRect(0, (p + 1) * ph - 1.5, size, 1.5);

    // Grain lines
    for (let gIdx = 0; gIdx < 16; gIdx++) {
      const gy = p * ph + rand() * (ph - 3);
      ctxC.fillStyle = `rgba(30, 16, 6, ${0.12 + rand() * 0.16})`;
      ctxC.fillRect(0, gy, size, 1);
    }
  }

  const bundle: TextureBundle = {
    map: configureTexture(cCol, true, repeatX, repeatY),
    bumpMap: configureTexture(cBump, false, repeatX, repeatY),
  };
  textureCache.set(key, bundle);
  return bundle;
}

export function getFabricWeaveTexture(baseHex = '#e8e2d5'): THREE.CanvasTexture {
  const key = `fabric_${baseHex}`;
  const cached = singleTextureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const base = new THREE.Color(baseHex);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const light = ((x + y) / 4) % 2 === 0;
      const factor = light ? 1.08 : 0.92;
      const r = Math.min(255, Math.round(base.r * 255 * factor));
      const g = Math.min(255, Math.round(base.g * 255 * factor));
      const b = Math.min(255, Math.round(base.b * 255 * factor));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = configureTexture(canvas, true, 3, 3);
  singleTextureCache.set(key, tex);
  return tex;
}

export function getCurrencyBundleTexture(): THREE.CanvasTexture {
  const key = 'currency_taka';
  const cached = singleTextureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#c84b6a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#f8e5d0';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 108);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(108, 0, 40, 128);
  ctx.fillStyle = '#4a1d28';
  ctx.font = 'bold 34px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('১০০০', 60, 74);
  ctx.fillText('৳', 128, 76);
  ctx.fillText('১০০০', 196, 74);

  const tex = configureTexture(canvas, true, 1, 1, false);
  singleTextureCache.set(key, tex);
  return tex;
}

export function getBengaliSignTexture(
  bnText: string,
  enText: string,
  bgHex: string,
  fgHex = '#ffffff',
  accentHex = '#f59e0b'
): TextureBundle {
  const key = `sign_${bnText}_${enText}_${bgHex}_${fgHex}_${accentHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [cCol, ctxC] = makeCanvas(512, 160);
  const [cEmi, ctxE] = makeCanvas(512, 160);

  ctxC.fillStyle = bgHex;
  ctxC.fillRect(0, 0, 512, 160);
  ctxC.strokeStyle = accentHex;
  ctxC.lineWidth = 10;
  ctxC.strokeRect(8, 8, 496, 144);

  ctxC.fillStyle = fgHex;
  ctxC.textAlign = 'center';
  ctxC.textBaseline = 'middle';
  ctxC.font = '700 54px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctxC.fillText(bnText, 256, 66);

  ctxC.fillStyle = accentHex;
  ctxC.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctxC.fillText(enText.toUpperCase(), 256, 122);

  // Emissive map keeps signboard legible at night
  ctxE.fillStyle = bgHex;
  ctxE.fillRect(0, 0, 512, 160);
  ctxE.globalAlpha = 0.25;
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, 512, 160);
  ctxE.globalAlpha = 1;
  ctxE.strokeStyle = accentHex;
  ctxE.lineWidth = 8;
  ctxE.strokeRect(8, 8, 496, 144);
  ctxE.fillStyle = fgHex;
  ctxE.textAlign = 'center';
  ctxE.textBaseline = 'middle';
  ctxE.font = '700 54px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctxE.fillText(bnText, 256, 66);
  ctxE.fillStyle = accentHex;
  ctxE.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctxE.fillText(enText.toUpperCase(), 256, 122);

  const bundle: TextureBundle = {
    map: configureTexture(cCol, true, 1, 1, false),
    emissiveMap: configureTexture(cEmi, true, 1, 1, false),
  };
  textureCache.set(key, bundle);
  return bundle;
}

export function getWaterNormalMap(): THREE.CanvasTexture {
  const key = 'water_normal';
  const cached = singleTextureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Seamless periodic multi-octave height field -> tangent normal map
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const h =
        Math.sin(u * 2 + v * 1) * 0.35 +
        Math.cos(u * 3 - v * 2) * 0.25 +
        Math.sin(u * 5 + v * 4) * 0.18 +
        Math.cos(u * 7 - v * 6) * 0.12 +
        Math.sin(u * 11 + v * 9) * 0.1;
      height[y * size + x] = h;
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xp = (x + 1) % size;
      const xm = (x - 1 + size) % size;
      const yp = (y + 1) % size;
      const ym = (y - 1 + size) % size;

      const dx = (height[y * size + xp] - height[y * size + xm]) * 1.4;
      const dy = (height[yp * size + x] - height[ym * size + x]) * 1.4;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = configureTexture(canvas, false, 6, 6);
  singleTextureCache.set(key, tex);
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact_shadow';
  const cached = singleTextureCache.get(key);
  if (cached) return cached;

  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = configureTexture(canvas, true, 1, 1, false);
  singleTextureCache.set(key, tex);
  return tex;
}

export function createContactShadowPlane(radiusX: number, radiusZ: number, opacity = 0.45): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  return mesh;
}
