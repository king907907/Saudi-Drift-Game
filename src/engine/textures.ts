import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8,
  isColor = true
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

// Convert a height buffer (0..1) into a tangent-space Normal Map DataTexture
function heightFieldToNormalTexture(
  heights: Float32Array,
  size: number,
  strength: number,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;

      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltTextures(anisotropy = 8): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  wetRoughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.fillStyle = '#262930';
  ctx.fillRect(0, 0, size, size);

  const heights = new Float32Array(256 * 256);

  // Fine mineral aggregate + bitumen texture
  for (let i = 0; i < 26000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const lum = 26 + Math.floor(Math.random() * 34);
    const warm = Math.random() > 0.7 ? 3 : 0;
    ctx.fillStyle = `rgb(${lum + warm},${lum + 1},${lum + 3})`;
    ctx.fillRect(x, y, 1.8, 1.8);
  }

  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const n =
        Math.sin(x * 0.45) * Math.cos(y * 0.45) * 0.25 +
        Math.random() * 0.75;
      heights[y * 256 + x] = n;
    }
  }

  // Subtle dual tire wear polish tracks + hairline cracks
  const gradL = ctx.createLinearGradient(64, 0, 174, 0);
  gradL.addColorStop(0, 'rgba(12,14,18,0)');
  gradL.addColorStop(0.5, 'rgba(12,14,18,0.28)');
  gradL.addColorStop(1, 'rgba(12,14,18,0)');
  ctx.fillStyle = gradL;
  ctx.fillRect(64, 0, 110, size);

  const gradR = ctx.createLinearGradient(338, 0, 448, 0);
  gradR.addColorStop(0, 'rgba(12,14,18,0)');
  gradR.addColorStop(0.5, 'rgba(12,14,18,0.28)');
  gradR.addColorStop(1, 'rgba(12,14,18,0)');
  ctx.fillStyle = gradR;
  ctx.fillRect(338, 0, 110, size);

  // Subtle asphalt crack lines
  ctx.strokeStyle = 'rgba(10,12,15,0.45)';
  ctx.lineWidth = 1.2;
  for (let c = 0; c < 4; c++) {
    let cx = Math.random() * size;
    let cy = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 12; s++) {
      cx += (Math.random() - 0.5) * 28;
      cy += Math.random() * 24;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Wet Puddle Roughness Map (dark = mirror puddle, medium grey = damp asphalt)
  const [rCanvas, rCtx] = createCanvas(256, 256);
  rCtx.fillStyle = '#5a5a5a'; // damp asphalt roughness ~0.35
  rCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const px = 30 + Math.random() * 196;
    const py = 30 + Math.random() * 196;
    const pr = 18 + Math.random() * 34;
    const pg = rCtx.createRadialGradient(px, py, 2, px, py, pr);
    pg.addColorStop(0, '#0c0c0c'); // glossy standing water puddle!
    pg.addColorStop(0.65, '#1e1e1e');
    pg.addColorStop(1, 'rgba(90,90,90,0)');
    rCtx.fillStyle = pg;
    rCtx.beginPath();
    rCtx.arc(px, py, pr, 0, Math.PI * 2);
    rCtx.fill();
  }

  return {
    map: finalizeTexture(canvas, 8, 8, anisotropy, true),
    normalMap: heightFieldToNormalTexture(heights, 256, 1.8, 8, 8, anisotropy),
    wetRoughnessMap: finalizeTexture(rCanvas, 8, 8, anisotropy, false),
  };
}

export function createConcreteTextures(anisotropy = 8): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
} {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#75797f';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 100 + Math.floor(Math.random() * 38);
    ctx.fillStyle = `rgb(${v},${v},${v - 3})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle oil stains & expansion joints
  ctx.fillStyle = 'rgba(28, 30, 34, 0.16)';
  ctx.beginPath();
  ctx.arc(140, 140, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(380, 340, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(34, 36, 40, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.strokeRect(258, 2, 252, 252);
  ctx.strokeRect(2, 258, 252, 252);
  ctx.strokeRect(258, 258, 252, 252);

  const heights = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const seam = x % 128 < 2 || y % 128 < 2 ? -0.5 : 0;
      heights[y * 256 + x] = Math.random() * 0.35 + seam;
    }
  }

  return {
    map: finalizeTexture(canvas, 6, 6, anisotropy, true),
    normalMap: heightFieldToNormalTexture(heights, 256, 2.0, 6, 6, anisotropy),
  };
}

export function createSandTextures(anisotropy = 8): {
  map: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
} {
  const [canvas, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#d3ac79';
  ctx.fillRect(0, 0, 512, 512);

  const heights = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const ripple = Math.sin(y * 0.25 + Math.sin(x * 0.08) * 1.4) * 0.5 + 0.5;
      heights[y * 256 + x] = ripple * 0.8 + Math.random() * 0.2;
    }
  }

  for (let y = 0; y < 512; y += 4) {
    const shade = Math.sin(y * 0.12) * 12;
    ctx.fillStyle = `rgba(${208 + shade}, ${164 + shade}, ${112 + shade}, 0.28)`;
    ctx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const d = Math.random() > 0.5 ? 230 : 178;
    ctx.fillStyle = `rgba(${d},${d - 38},${d - 80},0.32)`;
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(canvas, 48, 48, anisotropy, true),
    normalMap: heightFieldToNormalTexture(heights, 256, 2.2, 48, 48, anisotropy),
  };
}

export function createSidewalkTexture(anisotropy = 8): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#c4baa8';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 178 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v - 8},${v - 20})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = '#9a9080';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  return finalizeTexture(canvas, 6, 6, anisotropy, true);
}

export function createSaudiPlateTexture(plateText = 'ح د س 2019'): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 128);

  // Raised black border
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);

  // Right Saudi green vertical stripe
  ctx.fillStyle = '#15803d';
  ctx.fillRect(434, 8, 70, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('السعودية', 469, 40);
  ctx.beginPath();
  ctx.arc(469, 64, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('KSA', 469, 102);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(10, 64);
  ctx.lineTo(432, 64);
  ctx.moveTo(220, 8);
  ctx.lineTo(220, 120);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 38px Cairo, sans-serif';
  ctx.fillText('٢٠١٩', 115, 48);
  ctx.fillText('ح د س', 325, 48);

  ctx.font = 'bold 38px monospace';
  ctx.fillText('2019', 115, 108);
  ctx.fillText(plateText.includes('H') ? 'H D S' : 'H D S', 325, 108);

  return finalizeTexture(canvas, 1, 1, 4, true);
}

export function createArabicShopSignTexture(
  titleAr: string,
  subtitleEn: string,
  bgColor: string,
  accentColor: string,
  textColor = '#ffffff'
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 160);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 148, 512, 12);

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 18, 492, 124);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 50px Cairo, Tahoma, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(titleAr, 256, 66);

  ctx.fillStyle = accentColor === bgColor ? textColor : accentColor;
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(subtitleEn.toUpperCase(), 256, 118);

  return finalizeTexture(canvas, 1, 1, 4, true);
}

export function createRoadSignTexture(
  lineAr: string,
  lineEn: string,
  type: 'highway' | 'street' | 'warning' = 'highway'
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  ctx.fillStyle =
    type === 'highway' ? '#0f5c3a' : type === 'street' ? '#144272' : '#eab308';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = type === 'warning' ? '#111827' : '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.fillStyle = type === 'warning' ? '#111827' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px Cairo, Tahoma, sans-serif';
  ctx.fillText(lineAr, 256, 108);

  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(lineEn, 256, 182);

  return finalizeTexture(canvas, 1, 1, 4, true);
}

export function createLaneArrowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 256);
  ctx.clearRect(0, 0, 128, 256);
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(106, 98);
  ctx.lineTo(80, 98);
  ctx.lineTo(80, 232);
  ctx.lineTo(48, 232);
  ctx.lineTo(48, 98);
  ctx.lineTo(22, 98);
  ctx.closePath();
  ctx.fill();
  return finalizeTexture(canvas, 1, 1, 4, true);
}

export function createDashboardClusterTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 192);
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, 512, 192);

  const drawGauge = (cx: number, cy: number, r: number, maxLabel: string, unit: string) => {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 2.22);
    ctx.stroke();

    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.78 + (i / 10) * Math.PI * 1.44;
      const x1 = cx + Math.cos(a) * (r - 12);
      const y1 = cy + Math.sin(a) * (r - 12);
      const x2 = cx + Math.cos(a) * (r - 2);
      const y2 = cy + Math.sin(a) * (r - 2);
      ctx.strokeStyle = i >= 8 ? '#ef4444' : '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit, cx, cy + 28);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(maxLabel, cx + 28, cy + 44);
  };

  drawGauge(115, 98, 72, '8', 'x1000 RPM');
  drawGauge(397, 98, 72, '240', 'KM/H');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(205, 42, 102, 110);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(205, 42, 102, 110);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAMRY', 256, 74);
  ctx.fillStyle = '#f97316';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('KSA 19', 256, 108);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px sans-serif';
  ctx.fillText('GCC SPEC', 256, 134);

  return finalizeTexture(canvas, 1, 1, 4, true);
}

export function createBuildingFacadeTextures(
  baseHex: string,
  windowHex: string,
  floors: number,
  cols: number,
  anisotropy = 4
): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = createCanvas(512, 512);
  const [eCanvas, eCtx] = createCanvas(512, 512);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);

  // Limestone cladding / stone courses
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(0, y, 512, 3);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 0; x < 512; x += 64) {
    ctx.fillRect(x, 0, 2, 512);
  }

  const padX = 28;
  const padY = 24;
  const cellW = (512 - padX * 2) / cols;
  const cellH = (512 - padY * 2) / floors;

  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * cellW + cellW * 0.16;
      const wy = padY + f * cellH + cellH * 0.16;
      const ww = cellW * 0.68;
      const wh = cellH * 0.64;

      // Recessed stone sill & shadow frame
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx - 4, wy + wh + 2, ww + 8, 4);

      ctx.fillStyle = windowHex;
      ctx.fillRect(wx, wy, ww, wh);

      // Mullion crossbars
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
      ctx.fillRect(wx, wy + wh * 0.45, ww, 2);

      // Night window illumination mask (only ~45% rooms lit warmly)
      if (Math.random() > 0.48) {
        eCtx.fillStyle = Math.random() > 0.35 ? '#ffd27d' : '#bae6fd';
        eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      }
    }
  }

  return {
    map: finalizeTexture(canvas, 1, 1, anisotropy, true),
    emissiveMap: finalizeTexture(eCanvas, 1, 1, anisotropy, true),
  };
}

export function createTireTreadTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 256);
  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, 128, 256);

  ctx.fillStyle = '#090a0d';
  ctx.fillRect(28, 0, 8, 256);
  ctx.fillRect(60, 0, 8, 256);
  ctx.fillRect(92, 0, 8, 256);

  for (let y = 0; y < 256; y += 18) {
    ctx.fillRect(4, y, 18, 6);
    ctx.fillRect(106, y + 8, 18, 6);
  }
  return finalizeTexture(canvas, 1, 4, 4, true);
}

export function createSmokeTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255,255,255,0.88)');
  grad.addColorStop(0.45, 'rgba(240,242,245,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
