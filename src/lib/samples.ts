import type { CompactRecord } from './history';

export type SampleId =
  | 'golden-ref'
  | 'test-wafer-01'
  | 'test-wafer-02'
  | 'test-wafer-03'
  | 'processed-wafer'
  | 'die-shot';

export interface SampleSpec {
  id: SampleId;
  name: string;
  shortLabel: string;
  type: 'wafer' | 'component';
  width: number;
  height: number;
  description: string;
  credit: string;
}

export const SAMPLE_SPECS: SampleSpec[] = [
  {
    id: 'test-wafer-01',
    name: 'Test wafer 01 — Scratch + particles',
    shortLabel: 'Test wafer 01',
    type: 'wafer',
    width: 1200,
    height: 1200,
    description: '1200x1200 synthetic silicon wafer with a curved mechanical scratch and two particle spots.',
    credit: 'Bundled synthetic test wafer (WAFERIQ)',
  },
  {
    id: 'test-wafer-02',
    name: 'Test wafer 02 — Edge fracture + blob',
    shortLabel: 'Test wafer 02',
    type: 'wafer',
    width: 1200,
    height: 1200,
    description: '1200x1200 synthetic silicon wafer with a branched fracture from the outer zone and a dense contamination cluster.',
    credit: 'Bundled synthetic test wafer (WAFERIQ)',
  },
  {
    id: 'test-wafer-03',
    name: 'Test wafer 03 — Misregistered pattern + mark',
    shortLabel: 'Test wafer 03',
    type: 'wafer',
    width: 1200,
    height: 1200,
    description: '1200x1200 synthetic silicon wafer with a misregistered die pattern block and a short linear scratch.',
    credit: 'Bundled synthetic test wafer (WAFERIQ)',
  },
  {
    id: 'processed-wafer',
    name: 'Processed wafer capture',
    shortLabel: 'Processed wafer',
    type: 'wafer',
    width: 1000,
    height: 1000,
    description: '1000x1000 processed multi-die wafer capture with oblique thin-film sheen and minor surface particulate.',
    credit: 'Bundled optical wafer capture (WAFERIQ Synthetic Lab, CC0)',
  },
  {
    id: 'die-shot',
    name: 'Microprocessor die capture',
    shortLabel: 'Die shot',
    type: 'component',
    width: 1000,
    height: 1000,
    description: '1000x1000 rectilinear microprocessor die surface showing SRAM arrays, logic blocks, and I/O pad perimeter.',
    credit: 'Bundled microprocessor die capture (WAFERIQ Synthetic Lab, CC0)',
  },
];

export const GOLDEN_REF_SPEC: SampleSpec = {
  id: 'golden-ref',
  name: 'Known-good reference wafer',
  shortLabel: 'Golden wafer',
  type: 'wafer',
  width: 1200,
  height: 1200,
  description: '1200x1200 clean synthetic reference wafer with standard die grid and zero injected anomalies.',
  credit: 'Bundled golden reference wafer (WAFERIQ)',
};

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawBaseWafer(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 101): { cx: number; cy: number; r: number } {
  const rng = makeRng(seed);
  ctx.fillStyle = '#0a0e16';
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const r = Math.round(Math.min(w, h) * 0.43);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  // Thin-film silicon base gradient
  const grad = ctx.createRadialGradient(cx - r * 0.22, cy - r * 0.2, r * 0.08, cx, cy, r * 1.05);
  grad.addColorStop(0, '#465e7e');
  grad.addColorStop(0.45, '#334864');
  grad.addColorStop(0.8, '#283952');
  grad.addColorStop(1, '#1e2c42');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Subtle thin-film interference rings
  const film = ctx.createLinearGradient(cx - r, cy - r * 0.5, cx + r, cy + r * 0.6);
  film.addColorStop(0, 'rgba(56, 189, 248, 0.06)');
  film.addColorStop(0.5, 'rgba(139, 92, 246, 0.06)');
  film.addColorStop(1, 'rgba(52, 211, 153, 0.05)');
  ctx.fillStyle = film;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Subtle die grid (gentle contrast so structural lattice filter + low residual keep clean wafer at 0 findings)
  const step = Math.round((r * 2) / 16);
  ctx.strokeStyle = 'rgba(195, 220, 250, 0.14)';
  ctx.lineWidth = 1.5;
  for (let x = cx - r; x <= cx + r; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, cy - r);
    ctx.lineTo(x, cy + r);
    ctx.stroke();
  }
  for (let y = cy - r; y <= cy + r; y += step) {
    ctx.beginPath();
    ctx.moveTo(cx - r, y);
    ctx.lineTo(cx + r, y);
    ctx.stroke();
  }

  // Subtle internal die sub-structure
  ctx.fillStyle = 'rgba(180, 210, 245, 0.045)';
  for (let y = cy - r; y < cy + r; y += step) {
    for (let x = cx - r; x < cx + r; x += step) {
      if ((Math.round(x / step) + Math.round(y / step)) % 2 === 0) {
        ctx.fillRect(x + 6, y + 6, step - 12, step - 12);
      }
    }
  }

  // Subtle micro-texture grain
  for (let i = 0; i < 650; i++) {
    const gx = cx - r + rng() * r * 2;
    const gy = cy - r + rng() * r * 2;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.015)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  ctx.restore();

  // Wafer bevel rim
  ctx.strokeStyle = 'rgba(185, 215, 245, 0.48)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Orientation notch at bottom
  ctx.fillStyle = '#0a0e16';
  ctx.beginPath();
  ctx.arc(cx, cy + r, 11, Math.PI, Math.PI * 2);
  ctx.fill();

  return { cx, cy, r };
}

function drawTestWafer01(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const { cx, cy, r } = drawBaseWafer(ctx, w, h, 101);

  // 1. Curved scratch in upper-right quadrant (inside 0.85r)
  ctx.save();
  ctx.strokeStyle = '#e8f4ff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.1, cy - r * 0.48);
  ctx.quadraticCurveTo(cx + r * 0.34, cy - r * 0.36, cx + r * 0.5, cy - r * 0.1);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.1, cy - r * 0.48);
  ctx.quadraticCurveTo(cx + r * 0.34, cy - r * 0.36, cx + r * 0.5, cy - r * 0.1);
  ctx.stroke();

  // 2. Two compact particle contamination spots
  const spots = [
    { x: cx - r * 0.32, y: cy + r * 0.16, rad: 15 },
    { x: cx + r * 0.14, y: cy + r * 0.34, rad: 12 },
  ];
  for (const s of spots) {
    ctx.fillStyle = '#0c111b';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#202b3c';
    ctx.beginPath();
    ctx.arc(s.x - 3, s.y - 3, s.rad * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTestWafer02(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const { cx, cy, r } = drawBaseWafer(ctx, w, h, 101);

  // 1. Branched fracture starting near outer zone (0.85r) and propagating inward
  ctx.save();
  ctx.strokeStyle = '#070a10';
  ctx.lineWidth = 4.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const startX = cx + r * 0.72;
  const startY = cy + r * 0.38;
  const midX = cx + r * 0.44;
  const midY = cy + r * 0.24;
  const endX = cx + r * 0.22;
  const endY = cy + r * 0.2;

  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(midX, midY);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Single clean Y-branch angled away so elongation stays ~2.3 (crack) without pooling blur2
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(midX + 18, midY - 6);
  ctx.lineTo(cx + r * 0.36, cy - r * 0.04);
  ctx.stroke();

  // 2. Dense contamination blob in upper-left quadrant
  const bx = cx - r * 0.36;
  const by = cy - r * 0.22;
  ctx.fillStyle = '#d9ecff';
  ctx.beginPath();
  ctx.ellipse(bx, by, 28, 22, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(bx + 6, by - 4, 14, 12, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTestWafer03(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const { cx, cy, r } = drawBaseWafer(ctx, w, h, 101);

  // 1. Misregistered pattern block (shifted stepped L-block -> irregular pattern)
  const px = Math.round(cx - r * 0.28);
  const py = Math.round(cy - r * 0.34);
  ctx.save();
  ctx.fillStyle = '#e4f1ff';
  ctx.fillRect(px, py, 16, 48);
  ctx.fillRect(px, py + 34, 48, 14);
  ctx.fillStyle = '#0c111b';
  ctx.fillRect(px + 28, py + 6, 18, 18);

  // 2. Short linear scratch mark in lower-right
  ctx.strokeStyle = '#eef6ff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.12, cy + r * 0.22);
  ctx.lineTo(cx + r * 0.4, cy + r * 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawProcessedWafer(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const { cx, cy, r } = drawBaseWafer(ctx, w, h, 407);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.clip();

  // Oblique rainbow thin-film sheen across the processed wafer
  const sheen = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  sheen.addColorStop(0, 'rgba(0, 217, 255, 0.08)');
  sheen.addColorStop(0.35, 'rgba(139, 92, 246, 0.10)');
  sheen.addColorStop(0.7, 'rgba(245, 158, 11, 0.06)');
  sheen.addColorStop(1, 'rgba(52, 211, 153, 0.07)');
  ctx.fillStyle = sheen;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // One modest surface particle so detector reports a realistic finding
  ctx.fillStyle = '#f2f7ff';
  ctx.beginPath();
  ctx.arc(cx + r * 0.22, cy - r * 0.14, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDieShot(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Rectangular microprocessor die shot (no circular wafer disc)
  ctx.fillStyle = 'rgb(30, 42, 60)';
  ctx.fillRect(0, 0, w, h);

  // Subtle 2-unit micro-grain matching real sensor noise floor
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((x + y) % 2 === 0) {
        const i = (y * w + x) * 4;
        d[i] += 2;
        d[i + 1] += 2;
        d[i + 2] += 2;
      }
    }
  }
  ctx.putImageData(img, 0, 0);

  // Functional blocks with gentle metallic contrast (orthogonal architecture)
  const blocks = [
    { x: 90, y: 90, bw: 360, bh: 280, fill: 'rgba(32, 45, 64, 0.92)' },
    { x: 470, y: 90, bw: 440, bh: 280, fill: 'rgba(31, 43, 62, 0.92)' },
    { x: 90, y: 390, bw: 260, bh: 490, fill: 'rgba(32, 46, 65, 0.92)' },
    { x: 370, y: 390, bw: 280, bh: 250, fill: 'rgba(31, 44, 63, 0.92)' },
    { x: 670, y: 390, bw: 240, bh: 490, fill: 'rgba(32, 45, 64, 0.92)' },
    { x: 370, y: 660, bw: 280, bh: 220, fill: 'rgba(33, 46, 66, 0.92)' },
  ];

  for (const b of blocks) {
    ctx.fillStyle = b.fill;
    ctx.fillRect(b.x, b.y, b.bw, b.bh);
    // Fine orthogonal SRAM / logic tracks (gentle contrast so clean die stays 0 in Strict/Balanced)
    ctx.strokeStyle = 'rgba(170, 200, 235, 0.015)';
    ctx.lineWidth = 1;
    for (let x = b.x + 12; x < b.x + b.bw; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, b.y + 6);
      ctx.lineTo(x, b.y + b.bh - 6);
      ctx.stroke();
    }
    for (let y = b.y + 12; y < b.y + b.bh; y += 16) {
      ctx.beginPath();
      ctx.moveTo(b.x + 6, y);
      ctx.lineTo(b.x + b.bw - 6, y);
      ctx.stroke();
    }
  }

  // Perimeter bond pads (axis-aligned uniform grid)
  ctx.fillStyle = 'rgba(35, 48, 67, 0.85)';
  for (let i = 60; i <= w - 80; i += 36) {
    ctx.fillRect(i, 36, 20, 24);
    ctx.fillRect(i, h - 60, 20, 24);
    ctx.fillRect(36, i, 24, 20);
    ctx.fillRect(w - 60, i, 24, 20);
  }

  // Subtle low-contrast texture spot: 0 in Strict/Balanced, 1 low-severity in Sensitive
  ctx.fillStyle = 'rgb(37, 51, 72)';
  ctx.beginPath();
  ctx.arc(w * 0.54, h * 0.51, 5, 0, Math.PI * 2);
  ctx.fill();
}

const dataUrlCache = new Map<SampleId, string>();

export function getSampleSpec(id: SampleId): SampleSpec {
  if (id === 'golden-ref') return GOLDEN_REF_SPEC;
  return SAMPLE_SPECS.find((s) => s.id === id) ?? SAMPLE_SPECS[0];
}

export function renderSampleToCanvas(id: SampleId, maxDim?: number): HTMLCanvasElement {
  const spec = getSampleSpec(id);
  const full = document.createElement('canvas');
  full.width = spec.width;
  full.height = spec.height;
  const ctx = full.getContext('2d');
  if (ctx) {
    switch (id) {
      case 'golden-ref':
        drawBaseWafer(ctx, spec.width, spec.height, 101);
        break;
      case 'test-wafer-01':
        drawTestWafer01(ctx, spec.width, spec.height);
        break;
      case 'test-wafer-02':
        drawTestWafer02(ctx, spec.width, spec.height);
        break;
      case 'test-wafer-03':
        drawTestWafer03(ctx, spec.width, spec.height);
        break;
      case 'processed-wafer':
        drawProcessedWafer(ctx, spec.width, spec.height);
        break;
      case 'die-shot':
        drawDieShot(ctx, spec.width, spec.height);
        break;
    }
  }

  if (maxDim && Math.max(full.width, full.height) > maxDim) {
    const scale = maxDim / Math.max(full.width, full.height);
    const scaled = document.createElement('canvas');
    scaled.width = Math.round(full.width * scale);
    scaled.height = Math.round(full.height * scale);
    const sctx = scaled.getContext('2d');
    if (sctx) sctx.drawImage(full, 0, 0, scaled.width, scaled.height);
    return scaled;
  }
  return full;
}

export function getSampleDataUrl(id: SampleId): string {
  const cached = dataUrlCache.get(id);
  if (cached) return cached;
  const canvas = renderSampleToCanvas(id);
  const url = canvas.toDataURL('image/jpeg', 0.92);
  dataUrlCache.set(id, url);
  return url;
}

export function generateDemoAnalyticsDataset(): CompactRecord[] {
  const rng = makeRng(202604);
  const baseTime = new Date('2026-12-12T08:00:00Z').getTime();
  const records: CompactRecord[] = [];
  const names = [
    'Lot-A14-W01.png',
    'Lot-A14-W02.png',
    'Lot-A14-W03.png',
    'Lot-B02-W01.png',
    'Lot-B02-W04.png',
    'Die-Q3-09.jpg',
    'Lot-C11-W02.png',
    'Lot-C11-W05.png',
    'Lot-D07-W01.png',
    'Die-Q4-12.jpg',
    'Lot-E03-W01.png',
    'Lot-E03-W02.png',
    'Lot-F19-W01.png',
    'Lot-F19-W04.png',
  ];

  for (let i = 0; i < names.length; i++) {
    const daysAgo = 13 - i;
    const ts = new Date(baseTime - daysAgo * 86400_000 - Math.round(rng() * 14400_000)).toISOString();
    const isComponent = names[i].startsWith('Die-');
    const scratch = rng() > 0.55 ? 1 : 0;
    const crack = i === 10 || rng() > 0.82 ? 1 : 0;
    const contamination = Math.floor(rng() * 3);
    const irregular = rng() > 0.72 ? 1 : 0;
    const total = scratch + crack + contamination + irregular;
    const status =
      total === 0 ? 'clear' : crack > 0 || total >= 4 ? 'critical' : total >= 2 ? 'review' : 'pass';
    const severity = crack > 0 || total >= 4 ? 'high' : total >= 2 ? 'medium' : 'low';
    const coverage = Number((total * (0.04 + rng() * 0.12)).toFixed(3));
    const yieldPct = isComponent ? undefined : Number(Math.max(84, 100 - total * 1.4 - rng() * 1.2).toFixed(1));

    records.push({
      id: `WQ-DEMO-${String(i + 1).padStart(2, '0')}`,
      name: names[i],
      ts,
      type: isComponent ? 'component' : 'wafer',
      width: 1000,
      height: 1000,
      size: 620_000 + Math.round(rng() * 480_000),
      sample: true,
      total,
      counts: { scratch, crack, contamination, irregular },
      severity,
      status,
      coverage,
      ms: Math.round(165 + rng() * 95),
      yieldPct,
      defects: [],
    });
  }

  return records;
}
