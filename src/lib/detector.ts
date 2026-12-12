export type DefectClass = 'scratch' | 'crack' | 'contamination' | 'irregular';
export type SeverityLevel = 'low' | 'medium' | 'high';
export type InspectionStatus = 'clear' | 'pass' | 'review' | 'critical';
export type SensitivityMode = 'strict' | 'balanced' | 'sensitive';
export type DefectFlag = 'luminance-only' | 'user-excluded';

export interface SensitivityPreset {
  mode: SensitivityMode;
  label: string;
  zThreshold: number;
  minAreaFactor: number;
  twoScaleKeep: number;
  clusterWindow: number;
  clusterMax: number;
  scoreFloor: number;
  minScore: number;
  description: string;
}

export const SENSITIVITY_PRESETS: Record<SensitivityMode, SensitivityPreset> = {
  strict: {
    mode: 'strict',
    label: 'Strict',
    zThreshold: 5.4,
    minAreaFactor: 0.0002,
    twoScaleKeep: 0.55,
    clusterWindow: 48,
    clusterMax: 10,
    scoreFloor: 58,
    minScore: 65,
    description: 'Strict shows only findings the detector is most sure of. It may miss faint marks.',
  },
  balanced: {
    mode: 'balanced',
    label: 'Balanced',
    zThreshold: 4.2,
    minAreaFactor: 0.0001,
    twoScaleKeep: 0.45,
    clusterWindow: 72,
    clusterMax: 14,
    scoreFloor: 48,
    minScore: 55,
    description: 'Balanced catches faint marks without flagging normal texture. This is the default.',
  },
  sensitive: {
    mode: 'sensitive',
    label: 'Sensitive',
    zThreshold: 3.4,
    minAreaFactor: 0.00005,
    twoScaleKeep: 0.35,
    clusterWindow: 96,
    clusterMax: 18,
    scoreFloor: 40,
    minScore: 45,
    description: 'Sensitive shows every faint mark, including some that are only texture.',
  },
};

export interface DefectItem {
  cls: DefectClass;
  score: number;
  severity: SeverityLevel;
  coverage: number;
  area: number;
  bbox: { x: number; y: number; w: number; h: number };
  centroid: { x: number; y: number };
  elongation: number;
  fill: number;
  meanZ: number;
  peakZ: number;
  polarity: number;
  flags?: DefectFlag[];
  excluded?: boolean;
}

export interface DetectorRegion {
  type: 'wafer' | 'full';
  cx?: number;
  cy?: number;
  r?: number;
}

export interface CaptureQuality {
  brightness: number;
  contrast: number;
  sharpness: number;
  verdict: string;
}

export interface HeatmapData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  cell: number;
}

export interface DetectorTiming {
  preprocess: number;
  detect: number;
  classify: number;
  heatmap: number;
  total: number;
}

export interface SuppressionCounts {
  scale: number;
  cluster: number;
  edge: number;
  lattice: number;
  texture: number;
  chroma: number;
  weak: number;
  area: number;
  userExcluded: number;
}

export interface DetectorOutput {
  width: number;
  height: number;
  region: DetectorRegion;
  defects: DefectItem[];
  counts: Record<DefectClass, number>;
  total: number;
  trueTotal?: number;
  truncated?: boolean;
  totalCoverage: number;
  severity: SeverityLevel;
  status: InspectionStatus;
  quality: CaptureQuality;
  heatmap: HeatmapData;
  skippedStructural: number;
  suppression: SuppressionCounts;
  centerClusterLogged?: boolean;
  sensitivity?: SensitivityMode;
  timing: DetectorTiming;
}

export interface DetectorOptions {
  sensitivity?: SensitivityMode;
  zThreshold?: number;
  closeRadius?: number;
  minAreaFactor?: number;
  twoScaleKeep?: number;
  clusterWindow?: number;
  clusterMax?: number;
  scoreFloor?: number;
  minScore?: number;
  maxDefects?: number;
}

export interface ImageInput {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function downscaleImageData(input: ImageInput, maxDim = 1000): ImageInput {
  const { width, height, data } = input;
  const largest = Math.max(width, height);
  if (largest <= maxDim) return input;
  const scale = maxDim / largest;
  const nw = Math.max(1, Math.round(width * scale));
  const nh = Math.max(1, Math.round(height * scale));
  const out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    const sy = Math.min(height - 1, Math.floor((y + 0.5) / scale));
    for (let x = 0; x < nw; x++) {
      const sx = Math.min(width - 1, Math.floor((x + 0.5) / scale));
      const si = (sy * width + sx) * 4;
      const di = (y * nw + x) * 4;
      out[di] = data[si];
      out[di + 1] = data[si + 1];
      out[di + 2] = data[si + 2];
      out[di + 3] = data[si + 3];
    }
  }
  return { data: out, width: nw, height: nh };
}

export function toGrayscale(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
  const n = w * h;
  const gray = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    gray[i] = 0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2];
  }
  return gray;
}

function boxBlurOnce(
  src: Float32Array,
  tmp: Float32Array,
  dst: Float32Array,
  w: number,
  h: number,
  radius: number
): void {
  const win = radius * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += src[row + clamp(k, 0, w - 1)];
    }
    tmp[row] = sum / win;
    for (let x = 1; x < w; x++) {
      const addX = Math.min(w - 1, x + radius);
      const remX = Math.max(0, x - radius - 1);
      sum += src[row + addX] - src[row + remX];
      tmp[row + x] = sum / win;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += tmp[clamp(k, 0, h - 1) * w + x];
    }
    dst[x] = sum / win;
    for (let y = 1; y < h; y++) {
      const addY = Math.min(h - 1, y + radius);
      const remY = Math.max(0, y - radius - 1);
      sum += tmp[addY * w + x] - tmp[remY * w + x];
      dst[y * w + x] = sum / win;
    }
  }
}

function computeResidualAndCandidates(
  gray: Float32Array,
  w: number,
  h: number,
  inRegion: Uint8Array,
  blurRadius: number,
  zThreshold: number
): { residual: Float32Array; zMap: Float32Array; candidates: Uint8Array } {
  const n = w * h;
  const tmp = new Float32Array(n);
  const blur1 = new Float32Array(n);
  const blur2 = new Float32Array(n);
  boxBlurOnce(gray, tmp, blur1, w, h, blurRadius);
  boxBlurOnce(blur1, tmp, blur2, w, h, blurRadius);

  const residual = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    residual[i] = gray[i] - blur2[i];
  }

  const tileSize = 32;
  const tilesX = Math.ceil(w / tileSize);
  const tilesY = Math.ceil(h / tileSize);
  const tileSum = new Float32Array(tilesX * tilesY);
  const tileCnt = new Uint32Array(tilesX * tilesY);

  for (let y = 0; y < h; y++) {
    const ty = Math.floor(y / tileSize);
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (!inRegion[idx]) continue;
      const tIdx = ty * tilesX + Math.floor(x / tileSize);
      tileSum[tIdx] += Math.abs(residual[idx]);
      tileCnt[tIdx]++;
    }
  }

  const tileRaw = new Float32Array(tilesX * tilesY);
  for (let i = 0; i < tileRaw.length; i++) {
    tileRaw[i] = tileCnt[i] > 0 ? tileSum[i] / tileCnt[i] : 0;
  }

  const tileSigma = new Float32Array(tilesX * tilesY);
  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      let s = 0;
      let c = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = ty + dy;
        if (ny < 0 || ny >= tilesY) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = tx + dx;
          if (nx < 0 || nx >= tilesX) continue;
          const nIdx = ny * tilesX + nx;
          if (tileCnt[nIdx] > 0) {
            s += tileRaw[nIdx];
            c++;
          }
        }
      }
      tileSigma[ty * tilesX + tx] = Math.max(0.6, c > 0 ? s / c : 0.6);
    }
  }

  const zMap = new Float32Array(n);
  const candidates = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    const ty = Math.floor(y / tileSize);
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (!inRegion[idx]) continue;
      const sigma = tileSigma[ty * tilesX + Math.floor(x / tileSize)];
      const absRes = Math.abs(residual[idx]);
      const z = absRes / sigma;
      zMap[idx] = z;
      if (z > zThreshold && absRes > 2.5) {
        candidates[idx] = 1;
      }
    }
  }

  return { residual, zMap, candidates };
}

function otsuThreshold(gray: Float32Array): number {
  const hist = new Uint32Array(256);
  const n = gray.length;
  for (let i = 0; i < n; i++) {
    hist[clamp(Math.round(gray[i]), 0, 255)]++;
  }
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = n - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) {
      maxVar = between;
      threshold = t;
    }
  }
  return threshold;
}

export function detectWaferRegion(gray: Float32Array, w: number, h: number): DetectorRegion {
  const n = w * h;
  const thresh = otsuThreshold(gray);
  const visited = new Uint8Array(n);
  const stack = new Int32Array(n);

  let bestArea = 0;
  let bestMinX = 0;
  let bestMaxX = 0;
  let bestMinY = 0;
  let bestMaxY = 0;

  for (let idx = 0; idx < n; idx++) {
    if (visited[idx] || gray[idx] < thresh) continue;
    let sp = 0;
    stack[sp++] = idx;
    visited[idx] = 1;

    let area = 0;
    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;

    while (sp > 0) {
      const cur = stack[--sp];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      area++;
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      if (cx > 0) {
        const nb = cur - 1;
        if (!visited[nb] && gray[nb] >= thresh) {
          visited[nb] = 1;
          stack[sp++] = nb;
        }
      }
      if (cx + 1 < w) {
        const nb = cur + 1;
        if (!visited[nb] && gray[nb] >= thresh) {
          visited[nb] = 1;
          stack[sp++] = nb;
        }
      }
      if (cy > 0) {
        const nb = cur - w;
        if (!visited[nb] && gray[nb] >= thresh) {
          visited[nb] = 1;
          stack[sp++] = nb;
        }
      }
      if (cy + 1 < h) {
        const nb = cur + w;
        if (!visited[nb] && gray[nb] >= thresh) {
          visited[nb] = 1;
          stack[sp++] = nb;
        }
      }
    }

    if (area > bestArea) {
      bestArea = area;
      bestMinX = minX;
      bestMaxX = maxX;
      bestMinY = minY;
      bestMaxY = maxY;
    }
  }

  const areaRatio = bestArea / n;
  const bw = bestMaxX - bestMinX + 1;
  const bh = bestMaxY - bestMinY + 1;
  const aspect = bw / Math.max(1, bh);
  const ellipseArea = Math.PI * (bw / 2) * (bh / 2);
  const ellipseFill = bestArea / Math.max(1, ellipseArea);

  if (areaRatio >= 0.18 && areaRatio <= 0.92 && aspect >= 0.72 && aspect <= 1.38 && ellipseFill >= 0.72) {
    const cx = (bestMinX + bestMaxX) / 2;
    const cy = (bestMinY + bestMaxY) / 2;
    const r = (bw + bh) / 4;
    return { type: 'wafer', cx, cy, r };
  }
  return { type: 'full' };
}

function morphBinary(src: Uint8Array, w: number, h: number, radius: number, dilate: boolean): Uint8Array {
  if (radius <= 0) return new Uint8Array(src);
  const tmp = new Uint8Array(w * h);
  const dst = new Uint8Array(w * h);
  const win = radius * 2 + 1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += src[row + clamp(k, 0, w - 1)];
    }
    tmp[row] = dilate ? (sum > 0 ? 1 : 0) : sum === win ? 1 : 0;
    for (let x = 1; x < w; x++) {
      sum += src[row + Math.min(w - 1, x + radius)] - src[row + Math.max(0, x - radius - 1)];
      tmp[row + x] = dilate ? (sum > 0 ? 1 : 0) : sum === win ? 1 : 0;
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += tmp[clamp(k, 0, h - 1) * w + x];
    }
    dst[x] = dilate ? (sum > 0 ? 1 : 0) : sum === win ? 1 : 0;
    for (let y = 1; y < h; y++) {
      sum += tmp[Math.min(h - 1, y + radius) * w + x] - tmp[Math.max(0, y - radius - 1) * w + x];
      dst[y * w + x] = dilate ? (sum > 0 ? 1 : 0) : sum === win ? 1 : 0;
    }
  }
  return dst;
}

function medianUint8(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function colourRamp(t: number): [number, number, number, number] {
  const v = clamp(t, 0, 1);
  if (v <= 0.01) return [0, 0, 0, 0];
  let r = 0;
  let g = 0;
  let b = 0;
  if (v < 0.45) {
    const u = v / 0.45;
    r = Math.round(0 + u * 245);
    g = Math.round(217 + u * (158 - 217));
    b = Math.round(255 + u * (11 - 255));
  } else {
    const u = (v - 0.45) / 0.55;
    r = Math.round(245 + u * (239 - 245));
    g = Math.round(158 + u * (68 - 158));
    b = Math.round(11 + u * (68 - 11));
  }
  const alpha = Math.round(clamp(v * 210, 0, 210));
  return [r, g, b, alpha];
}

export function computeOverallStatus(
  defects: DefectItem[]
): { counts: Record<DefectClass, number>; total: number; totalCoverage: number; severity: SeverityLevel; status: InspectionStatus } {
  const sevRank: Record<SeverityLevel, number> = { high: 3, medium: 2, low: 1 };
  const counts: Record<DefectClass, number> = {
    scratch: 0,
    crack: 0,
    contamination: 0,
    irregular: 0,
  };
  let totalCoverage = 0;
  let overallSeverity: SeverityLevel = 'low';
  for (const d of defects) {
    counts[d.cls]++;
    totalCoverage += d.coverage;
    if (sevRank[d.severity] > sevRank[overallSeverity]) overallSeverity = d.severity;
  }
  const total = defects.length;
  let status: InspectionStatus = 'clear';
  if (total === 0) status = 'clear';
  else if (overallSeverity === 'high') status = 'critical';
  else if (overallSeverity === 'medium') status = 'review';
  else status = 'pass';

  return { counts, total, totalCoverage, severity: overallSeverity, status };
}

export function analyse(rawInput: ImageInput, options: DetectorOptions = {}): DetectorOutput {
  const tStart = performance.now();
  const mode: SensitivityMode = options.sensitivity ?? 'balanced';
  const preset = SENSITIVITY_PRESETS[mode];

  const zThreshold = options.zThreshold ?? preset.zThreshold;
  const closeRadius = options.closeRadius ?? 3;
  const minAreaFactor = options.minAreaFactor ?? preset.minAreaFactor;
  const twoScaleKeep = options.twoScaleKeep ?? preset.twoScaleKeep;
  const clusterWindow = options.clusterWindow ?? preset.clusterWindow;
  const clusterMax = options.clusterMax ?? preset.clusterMax;
  const scoreFloor = options.scoreFloor ?? preset.scoreFloor;
  const minScore = options.minScore ?? preset.minScore;
  const maxDefects = Math.min(6, Math.max(1, options.maxDefects ?? 6));

  const img = downscaleImageData(rawInput, 1000);
  const w = img.width;
  const h = img.height;
  const n = w * h;
  const rgba = img.data;

  // Stage 1: Grayscale + High-pass + Wafer detection + Capture quality
  const tPre0 = performance.now();
  const gray = toGrayscale(rgba, w, h);
  const radius = Math.max(2, Math.round(Math.min(w, h) / 240));

  const region = detectWaferRegion(gray, w, h);
  const inRegion = new Uint8Array(n);
  let regionArea = 0;
  let activeRadius = 0;
  if (region.type === 'wafer' && region.cx !== undefined && region.cy !== undefined && region.r !== undefined) {
    activeRadius = 0.9 * region.r;
    const r2 = activeRadius * activeRadius;
    const cx = region.cx;
    const cy = region.cy;
    for (let y = 0; y < h; y++) {
      const dy = y - cy;
      const dy2 = dy * dy;
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        if (dx * dx + dy2 <= r2) {
          inRegion[row + x] = 1;
          regionArea++;
        }
      }
    }
  } else {
    inRegion.fill(1);
    regionArea = n;
  }
  if (regionArea < 1) {
    inRegion.fill(1);
    regionArea = n;
  }

  const { residual, zMap, candidates } = computeResidualAndCandidates(
    gray,
    w,
    h,
    inRegion,
    radius,
    zThreshold
  );

  // Capture quality over inRegion pixels
  let sumG = 0;
  let sumG2 = 0;
  let lapSum = 0;
  let lapCount = 0;
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      if (!inRegion[idx]) continue;
      const g = gray[idx];
      sumG += g;
      sumG2 += g * g;
      const lap = 4 * g - gray[idx - 1] - gray[idx + 1] - gray[idx - w] - gray[idx + w];
      lapSum += Math.abs(lap);
      lapCount++;
    }
  }
  const qCount = Math.max(1, lapCount);
  const brightness = sumG / qCount;
  const variance = Math.max(0, sumG2 / qCount - brightness * brightness);
  const contrast = Math.sqrt(variance);
  const rawLap = lapSum / qCount;
  const sharpness = clamp((rawLap / 18) * 100, 0, 100);

  let verdict = 'Good';
  if (brightness < 45) verdict = 'Underexposed';
  else if (brightness > 220) verdict = 'Overexposed';
  else if (sharpness < 20) verdict = 'Soft focus';
  else if (contrast < 16) verdict = 'Low contrast';

  const preprocessMs = performance.now() - tPre0;

  // Stage 2: Morphological closing + Two-scale blurred map for confirmation
  const tDet0 = performance.now();
  const dilated = morphBinary(candidates, w, h, closeRadius + 1, true);
  const closed = morphBinary(dilated, w, h, closeRadius, false);
  for (let i = 0; i < n; i++) {
    if (!inRegion[i]) closed[i] = 0;
  }

  const scaleBlurRadius = Math.max(1, Math.round(Math.min(w, h) / 700));
  const scaleTmp = new Float32Array(n);
  const scaleGray = new Float32Array(n);
  boxBlurOnce(gray, scaleTmp, scaleGray, w, h, scaleBlurRadius);
  const { candidates: scaleCandidates } = computeResidualAndCandidates(
    scaleGray,
    w,
    h,
    inRegion,
    radius,
    zThreshold
  );

  const detectMs = performance.now() - tDet0;

  // Stage 3: Connected components + 5e gates + classification + scoring
  const tCls0 = performance.now();
  const visited = new Uint8Array(n);
  const stack = new Int32Array(n);
  const compLabel = new Int32Array(n);

  interface RawComp {
    compId: number;
    area: number;
    bbox: { x: number; y: number; w: number; h: number };
    centroid: { x: number; y: number };
    fill: number;
    elongation: number;
    linearity: number;
    orientation: number;
    meanZ: number;
    peakZ: number;
    polarity: number;
    cls: DefectClass;
    shapeFit: number;
    touchesEdge: boolean;
    indices: number[];
  }

  const suppression: SuppressionCounts = {
    scale: 0,
    cluster: 0,
    edge: 0,
    lattice: 0,
    texture: 0,
    chroma: 0,
    weak: 0,
    area: 0,
    userExcluded: 0,
  };

  let keptComps: RawComp[] = [];
  const minArea = Math.max(120, minAreaFactor * regionArea);
  const maxArea = 0.22 * regionArea;
  const regionDim = region.type === 'wafer' ? activeRadius * 2 : Math.max(w, h);
  const regionExtent =
    region.type === 'wafer' && region.r !== undefined ? 2 * 0.9 * region.r : Math.max(w, h);

  const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
  const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];
  let nextCompId = 1;

  for (let idx = 0; idx < n; idx++) {
    if (!closed[idx] || visited[idx]) continue;
    const compId = nextCompId++;
    let sp = 0;
    stack[sp++] = idx;
    visited[idx] = 1;

    let area = 0;
    let sumX = 0;
    let sumY = 0;
    let sumXX = 0;
    let sumYY = 0;
    let sumXY = 0;
    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;

    let candCount = 0;
    let scalePassCount = 0;
    let sumZ = 0;
    let peakZ = 0;
    let maxAbsRes = 0;
    let touchesEdge = false;
    const compIndices: number[] = [];

    let allSumZ = 0;
    let allPeakZ = 0;

    while (sp > 0) {
      const cur = stack[--sp];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      compIndices.push(cur);
      compLabel[cur] = compId;
      area++;
      sumX += cx;
      sumY += cy;
      sumXX += cx * cx;
      sumYY += cy * cy;
      sumXY += cx * cy;
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      if (cx <= 2 || cy <= 2 || cx >= w - 3 || cy >= h - 3) {
        touchesEdge = true;
      } else if (
        region.type === 'wafer' &&
        region.cx !== undefined &&
        region.cy !== undefined &&
        Math.hypot(cx - region.cx, cy - region.cy) >= activeRadius - 2
      ) {
        touchesEdge = true;
      }

      if (scaleCandidates[cur]) scalePassCount++;

      const z = zMap[cur];
      const absRes = Math.abs(residual[cur]);
      if (absRes > maxAbsRes) maxAbsRes = absRes;
      allSumZ += z;
      if (z > allPeakZ) allPeakZ = z;

      if (candidates[cur]) {
        candCount++;
        sumZ += z;
        if (z > peakZ) peakZ = z;
      }

      for (let k = 0; k < 8; k++) {
        const nx = cx + dx8[k];
        const ny = cy + dy8[k];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const nb = ny * w + nx;
        if (closed[nb] && !visited[nb]) {
          visited[nb] = 1;
          stack[sp++] = nb;
        }
      }
    }

    // Gate 1 (5e.1.1): Two-scale confirmation
    if (scalePassCount / area < twoScaleKeep) {
      suppression.scale++;
      continue;
    }

    // Step 8: Area bounds
    if (area < minArea || area > maxArea) {
      suppression.area++;
      continue;
    }

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const fill = area / (bw * bh);

    // Reject ring-shaped edge artefacts
    if (fill < 0.06 && bw > 0.5 * regionDim) {
      suppression.area++;
      continue;
    }

    const meanX = sumX / area;
    const meanY = sumY / area;
    const mu20 = Math.max(0, sumXX / area - meanX * meanX);
    const mu02 = Math.max(0, sumYY / area - meanY * meanY);
    const mu11 = sumXY / area - meanX * meanY;

    const trace = mu20 + mu02;
    const diff = mu20 - mu02;
    const disc = Math.sqrt(diff * diff + 4 * mu11 * mu11);
    const l1 = Math.max(1e-6, (trace + disc) / 2);
    const l2 = Math.max(1e-6, (trace - disc) / 2);
    const elongation = Math.sqrt(l1 / l2);
    const linearity = clamp(1 - l2 / l1, 0, 1);
    const orientation = 0.5 * Math.atan2(2 * mu11, mu20 - mu02);

    const deg = Math.abs((orientation * 180) / Math.PI) % 90;
    const axisAligned = deg < 8 || deg > 82;
    const longestSide = Math.max(bw, bh);

    // Reject die-grid lattice hairlines and sparse periodic patches (Task 4)
    if (
      (elongation > 7 && axisAligned && longestSide > 26 && fill < 0.4) ||
      (fill < 0.25 && bw * bh > 2500 && elongation < 3.5)
    ) {
      suppression.lattice++;
      continue;
    }

    // Reject large isotropic texture (Task 1)
    if (Math.max(bw, bh) > 0.35 * regionExtent && elongation < 2.5 && fill < 0.3) {
      suppression.texture++;
      continue;
    }

    const useCand = candCount > 0;
    const finalMeanZ = useCand ? sumZ / candCount : allSumZ / area;
    const finalPeakZ = useCand ? peakZ : allPeakZ;

    let coreSumRes = 0;
    let coreSumAbsRes = 0;
    const coreThresh = 0.55 * maxAbsRes;
    for (let i = 0; i < compIndices.length; i++) {
      const r = residual[compIndices[i]];
      const ar = Math.abs(r);
      if (ar >= coreThresh) {
        coreSumRes += r;
        coreSumAbsRes += ar;
      }
    }
    const polarity = coreSumRes / Math.max(1e-6, coreSumAbsRes);
    const aspect = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));

    let cls: DefectClass;
    let shapeFit = 0.6;
    if (elongation >= 3.0 && linearity > 0.82 && fill < 0.62 && Math.abs(polarity) > 0.4) {
      cls = 'scratch';
      shapeFit = clamp((elongation - 2.5) / 4, 0.35, 1) * clamp(Math.abs(polarity), 0.4, 1);
    } else if (elongation >= 1.9 && fill < 0.55 && (aspect >= 2.2 || elongation >= 2.6)) {
      cls = 'crack';
      shapeFit = clamp((0.65 - fill) * 1.8, 0.35, 1) * clamp(elongation / 4, 0.4, 1);
    } else if (elongation < 2.2 && fill >= 0.42) {
      cls = 'contamination';
      shapeFit = clamp(fill, 0.4, 1) * clamp((2.4 - elongation) / 1.4, 0.4, 1);
    } else {
      cls = 'irregular';
      shapeFit = 0.55;
    }

    keptComps.push({
      compId,
      area,
      bbox: { x: minX, y: minY, w: bw, h: bh },
      centroid: { x: meanX, y: meanY },
      fill,
      elongation,
      linearity,
      orientation,
      meanZ: finalMeanZ,
      peakZ: finalPeakZ,
      polarity,
      cls,
      shapeFit,
      touchesEdge,
      indices: compIndices,
    });
  }

  // Gate 2 (5e.1.2): Cluster suppression
  const smallLimit = 0.0003 * regionArea;
  const neverDropLimit = 0.0008 * regionArea;
  const halfWin = clusterWindow / 2;
  const centerX = region.type === 'wafer' && region.cx !== undefined ? region.cx : w / 2;
  const centerY = region.type === 'wafer' && region.cy !== undefined ? region.cy : h / 2;
  const centerZoneR = region.type === 'wafer' ? 0.25 * activeRadius : 0.2 * Math.min(w, h);

  const smallComps = keptComps.filter((c) => c.area < smallLimit && c.area <= neverDropLimit);
  const droppedClusterIds = new Set<number>();
  let centerClusterLogged = false;

  for (const c of smallComps) {
    const members = smallComps.filter(
      (other) =>
        Math.abs(other.centroid.x - c.centroid.x) <= halfWin &&
        Math.abs(other.centroid.y - c.centroid.y) <= halfWin
    );
    if (members.length > clusterMax) {
      const distFromCenter = Math.hypot(c.centroid.x - centerX, c.centroid.y - centerY);
      if (distFromCenter <= centerZoneR) {
        centerClusterLogged = true;
      } else {
        for (const m of members) {
          droppedClusterIds.add(m.compId);
        }
      }
    }
  }

  if (droppedClusterIds.size > 0) {
    suppression.cluster = droppedClusterIds.size;
    keptComps = keptComps.filter((c) => !droppedClusterIds.has(c.compId));
  }

  // Gate 3 (5e.1.3): Edge rejection
  const smallEdgeLimit = 0.0006 * regionArea;
  const afterEdge: RawComp[] = [];
  for (const c of keptComps) {
    if (c.touchesEdge && c.area < smallEdgeLimit && (c.fill > 0.35 || c.elongation < 1.6)) {
      suppression.edge++;
      continue;
    }
    afterEdge.push(c);
  }
  keptComps = afterEdge;

  let maxPeakZ = zThreshold + 4;
  for (const c of keptComps) {
    if (c.peakZ > maxPeakZ) maxPeakZ = c.peakZ;
  }

  // Check if entire frame is genuinely greyscale (Task 7)
  let isGreyscaleFrame = true;
  const frameStride = Math.max(4, Math.floor(n / 10000) * 4);
  for (let p = 0; p < rgba.length; p += frameStride) {
    const mx = Math.max(rgba[p], rgba[p + 1], rgba[p + 2]);
    const mn = Math.min(rgba[p], rgba[p + 1], rgba[p + 2]);
    if (mx - mn >= 2) {
      isGreyscaleFrame = false;
      break;
    }
  }

    // Task 7 (Chroma rejection before scoring) + Step 10 (Scoring) + Task 2 (Weak score gate) + Task 5 (Severity)
  const scoredDefects: DefectItem[] = [];
  for (const c of keptComps) {
    if (!isGreyscaleFrame) {
      let compMaxAbsRes = 0;
      for (let i = 0; i < c.indices.length; i++) {
        const ar = Math.abs(residual[c.indices[i]]);
        if (ar > compMaxAbsRes) compMaxAbsRes = ar;
      }
      const coreChromaThresh = 0.35 * compMaxAbsRes;
      const insideChroma: number[] = [];
      const stride = Math.max(1, Math.floor(c.indices.length / 2000));
      for (let i = 0; i < c.indices.length; i += stride) {
        const idx = c.indices[i];
        if (Math.abs(residual[idx]) < coreChromaThresh) continue;
        const p = idx * 4;
        const mx = Math.max(rgba[p], rgba[p + 1], rgba[p + 2]);
        const mn = Math.min(rgba[p], rgba[p + 1], rgba[p + 2]);
        insideChroma.push(mx - mn);
      }
      if (insideChroma.length === 0) {
        for (let i = 0; i < c.indices.length; i += stride) {
          const p = c.indices[i] * 4;
          const mx = Math.max(rgba[p], rgba[p + 1], rgba[p + 2]);
          const mn = Math.min(rgba[p], rgba[p + 1], rgba[p + 2]);
          insideChroma.push(mx - mn);
        }
      }

      const annulusChroma: number[] = [];
      const ax0 = Math.max(0, c.bbox.x - 6);
      const ay0 = Math.max(0, c.bbox.y - 6);
      const ax1 = Math.min(w - 1, c.bbox.x + c.bbox.w + 5);
      const ay1 = Math.min(h - 1, c.bbox.y + c.bbox.h + 5);
      const stepAnn = Math.max(1, Math.floor(((ax1 - ax0 + 1) * (ay1 - ay0 + 1)) / 600));
      let seen = 0;
      for (let yy = ay0; yy <= ay1; yy++) {
        const row = yy * w;
        for (let xx = ax0; xx <= ax1; xx++) {
          const idx = row + xx;
          if (!inRegion[idx] || compLabel[idx] === c.compId) continue;
          if (seen++ % stepAnn !== 0) continue;
          const p = idx * 4;
          const mx = Math.max(rgba[p], rgba[p + 1], rgba[p + 2]);
          const mn = Math.min(rgba[p], rgba[p + 1], rgba[p + 2]);
          annulusChroma.push(mx - mn);
        }
      }

      if (insideChroma.length > 0 && annulusChroma.length > 0) {
        const deltaChroma = Math.abs(medianUint8(insideChroma) - medianUint8(annulusChroma));
        if (deltaChroma < 6) {
          suppression.chroma++;
          continue;
        }
      }
    }

    const zTerm = clamp((c.peakZ - zThreshold) / Math.max(2, maxPeakZ - zThreshold), 0, 1);
    const areaTerm = clamp(c.area / (0.0018 * regionArea), 0, 1);
    const rawScore = 100 * (0.6 * zTerm + 0.25 * areaTerm + 0.15 * c.shapeFit);
    const score = Math.round(clamp(rawScore, scoreFloor, 96));

    // Task 2: Reject weak findings below preset minScore
    if (score < minScore) {
      suppression.weak++;
      continue;
    }

    const coverage = (c.area / regionArea) * 100;

    // Task 5: Severity rule
    let severity: SeverityLevel = 'low';
    if ((coverage >= 0.3 && score >= 80) || (c.cls === 'crack' && coverage >= 0.05)) {
      severity = 'high';
    } else if (coverage >= 0.08 && score >= 55) {
      severity = 'medium';
    }

    scoredDefects.push({
      cls: c.cls,
      score,
      severity,
      coverage,
      area: c.area,
      bbox: c.bbox,
      centroid: c.centroid,
      elongation: c.elongation,
      fill: c.fill,
      meanZ: c.meanZ,
      peakZ: c.peakZ,
      polarity: c.polarity,
    });
  }

  const sevRank: Record<SeverityLevel, number> = { high: 3, medium: 2, low: 1 };
  scoredDefects.sort((a, b) => {
    if (sevRank[b.severity] !== sevRank[a.severity]) return sevRank[b.severity] - sevRank[a.severity];
    return b.score - a.score;
  });

  const defects = scoredDefects.slice(0, maxDefects);
  const summary = computeOverallStatus(defects);
  const classifyMs = performance.now() - tCls0;

  // Stage 4: Heatmap
  const tHm0 = performance.now();
  const cell = Math.max(2, Math.round(w / 90));
  const hmW = Math.ceil(w / cell);
  const hmH = Math.ceil(h / cell);
  const hmAccum = new Float32Array(hmW * hmH);
  const hmCnt = new Uint32Array(hmW * hmH);

  for (let y = 0; y < h; y++) {
    const gy = Math.floor(y / cell);
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (!inRegion[idx]) continue;
      const gx = Math.floor(x / cell);
      const gIdx = gy * hmW + gx;
      hmCnt[gIdx]++;
      const z = zMap[idx];
      if (z > 1.5) {
        const d = z - 1.5;
        hmAccum[gIdx] += d * d;
      }
    }
  }

  const hmMean = new Float32Array(hmW * hmH);
  let maxHm = 0;
  for (let i = 0; i < hmMean.length; i++) {
    if (hmCnt[i] > 0) {
      hmMean[i] = hmAccum[i] / hmCnt[i];
      if (hmMean[i] > maxHm) maxHm = hmMean[i];
    }
  }
  const hmDenom = Math.max(12, maxHm);
  const hmData = new Uint8ClampedArray(hmW * hmH * 4);
  for (let i = 0; i < hmMean.length; i++) {
    const norm = hmMean[i] / hmDenom;
    const gamma = Math.pow(clamp(norm, 0, 1), 0.55);
    const [r, g, b, a] = colourRamp(gamma);
    const p = i * 4;
    hmData[p] = r;
    hmData[p + 1] = g;
    hmData[p + 2] = b;
    hmData[p + 3] = a;
  }
  const heatmapMs = performance.now() - tHm0;
  const totalMs = performance.now() - tStart;

  return {
    width: w,
    height: h,
    region,
    defects,
    counts: summary.counts,
    total: summary.total,
    trueTotal: scoredDefects.length,
    truncated: scoredDefects.length > defects.length,
    totalCoverage: summary.totalCoverage,
    severity: summary.severity,
    status: summary.status,
    quality: {
      brightness: Number(brightness.toFixed(1)),
      contrast: Number(contrast.toFixed(1)),
      sharpness: Number(sharpness.toFixed(1)),
      verdict,
    },
    heatmap: {
      width: hmW,
      height: hmH,
      data: hmData,
      cell,
    },
    skippedStructural: suppression.lattice,
    suppression,
    ...(centerClusterLogged ? { centerClusterLogged: true } : {}),
    sensitivity: mode,
    timing: {
      preprocess: Number(preprocessMs.toFixed(1)),
      detect: Number(detectMs.toFixed(1)),
      classify: Number(classifyMs.toFixed(1)),
      heatmap: Number(heatmapMs.toFixed(1)),
      total: Number(totalMs.toFixed(1)),
    },
  };
}
