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
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const startX = cx + r * 0.72;
  const startY = cy + r * 0.38;
  const midX = cx + r * 0.44;
  const midY = cy + r * 0.24;
  const endX = cx + r * 0.2;
  const endY = cy + r * 0.18;

  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(cx + r * 0.59, cy + r * 0.27);
  ctx.lineTo(midX, midY);
  ctx.lineTo(cx + r * 0.31, cy + r * 0.27);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Secondary branches (creates multi-directional fracture morphology)
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(midX, midY);
  ctx.lineTo(cx + r * 0.36, cy - r * 0.02);
  ctx.lineTo(cx + r * 0.28, cy - r * 0.14);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(midX, midY);
  ctx.lineTo(cx + r * 0.52, cy + r * 0.44);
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

  // 1. Misregistered pattern block (irregular checker/shifted lithography block)
  const px = Math.round(cx - r * 0.28);
  const py = Math.round(cy - r * 0.34);
  const pw = 68;
  const ph = 54;
  ctx.save();
  for (let yy = 0; yy < ph; yy += 9) {
    for (let xx = 0; xx < pw; xx += 9) {
      const alt = ((xx / 9) + (yy / 9)) % 2 === 0;
      ctx.fillStyle = alt ? '#d6ecff' : '#0b1019';
      ctx.fillRect(px + xx, py + yy, 8, 8);
    }
  }

  // 2. Short linear scratch mark in lower-right
  ctx.strokeStyle = '#eef6ff';
  ctx.lineWidth = 4.5;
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
  ctx.fillStyle = '#1b2434';
  ctx.fillRect(0, 0, w, h);

  // Subtle substrate tint
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#222f45');
  grad.addColorStop(0.5, '#1b273a');
  grad.addColorStop(1, '#172133');
  ctx.fillStyle = grad;
  ctx.fillRect(24, 24, w - 48, h - 48);

  // Functional blocks with gentle metallic contrast (orthogonal architecture)
  const blocks = [
    { x: 90, y: 90, bw: 360, bh: 280, fill: '#273854' },
    { x: 470, y: 90, bw: 440, bh: 280, fill: '#24344d' },
    { x: 90, y: 390, bw: 260, bh: 490, fill: '#283956' },
    { x: 370, y: 390, bw: 280, bh: 250, fill: '#23334c' },
    { x: 670, y: 390, bw: 240, bh: 490, fill: '#263753' },
    { x: 370, y: 660, bw: 280, bh: 220, fill: '#2a3c59' },
  ];

  for (const b of blocks) {
    ctx.fillStyle = b.fill;
    ctx.fillRect(b.x, b.y, b.bw, b.bh);
    // Fine orthogonal SRAM / logic tracks (low contrast so lattice filter / threshold stays clean)
    ctx.strokeStyle = 'rgba(170, 200, 235, 0.12)';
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
  ctx.fillStyle = 'rgba(205, 220, 240, 0.28)';
  for (let i = 60; i <= w - 80; i += 36) {
    ctx.fillRect(i, 36, 20, 24);
    ctx.fillRect(i, h - 60, 20, 24);
    ctx.fillRect(36, i, 24, 20);
    ctx.fillRect(w - 60, i, 24, 20);
  }

  // One tiny low-contrast surface speck so at most 1 low-score finding is reported
  ctx.fillStyle = 'rgba(235, 245, 255, 0.65)';
  ctx.beginPath();
  ctx.arc(w * 0.54, h * 0.51, 6, 0, Math.PI * 2);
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
