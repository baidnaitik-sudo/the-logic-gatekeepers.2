export type DefectClass = 'scratch' | 'crack' | 'contamination' | 'irregular';
export type SeverityLevel = 'low' | 'medium' | 'high';
export type InspectionStatus = 'clear' | 'pass' | 'review' | 'critical';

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

export interface DetectorOutput {
  width: number;
  height: number;
  region: DetectorRegion;
  defects: DefectItem[];
  counts: Record<DefectClass, number>;
  total: number;
  totalCoverage: number;
  severity: SeverityLevel;
  status: InspectionStatus;
  quality: CaptureQuality;
  heatmap: HeatmapData;
  skippedStructural: number;
  timing: DetectorTiming;
}

export interface DetectorOptions {
  zThreshold?: number;
  closeRadius?: number;
  minAreaFactor?: number;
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

function boxBlurOnce(src: Float32Array, tmp: Float32Array, dst: Float32Array, w: number, h: number, radius: number): void {
  const win = radius * 2 + 1;
  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      const x = clamp(k, 0, w - 1);
      sum += src[row + x];
    }
    tmp[row] = sum / win;
    for (let x = 1; x < w; x++) {
      const addX = Math.min(w - 1, x + radius);
      const remX = Math.max(0, x - radius - 1);
      sum += src[row + addX] - src[row + remX];
      tmp[row + x] = sum / win;
    }
  }
  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      const y = clamp(k, 0, h - 1);
      sum += tmp[y * w + x];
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

function otsuThreshold(gray: Float32Array): number {
  const hist = new Uint32Array(256);
  const n = gray.length;
  for (let i = 0; i < n; i++) {
    const bin = clamp(Math.round(gray[i]), 0, 255);
    hist[bin]++;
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

export function toGrayscale(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
  const n = w * h;
  const gray = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    gray[i] = 0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2];
  }
  return gray;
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

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += src[row + clamp(k, 0, w - 1)];
    }
    tmp[row] = dilate ? (sum > 0 ? 1 : 0) : (sum === win ? 1 : 0);
    for (let x = 1; x < w; x++) {
      sum += src[row + Math.min(w - 1, x + radius)] - src[row + Math.max(0, x - radius - 1)];
      tmp[row + x] = dilate ? (sum > 0 ? 1 : 0) : (sum === win ? 1 : 0);
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += tmp[clamp(k, 0, h - 1) * w + x];
    }
    dst[x] = dilate ? (sum > 0 ? 1 : 0) : (sum === win ? 1 : 0);
    for (let y = 1; y < h; y++) {
      sum += tmp[Math.min(h - 1, y + radius) * w + x] - tmp[Math.max(0, y - radius - 1) * w + x];
      dst[y * w + x] = dilate ? (sum > 0 ? 1 : 0) : (sum === win ? 1 : 0);
    }
  }
  return dst;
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

export function analyse(rawInput: ImageInput, options: DetectorOptions = {}): DetectorOutput {
  const tStart = performance.now();
  const zThreshold = options.zThreshold ?? 4.2;
  const closeRadius = options.closeRadius ?? 3;
  const minAreaFactor = options.minAreaFactor ?? 0.00004;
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
  const tmpBlur = new Float32Array(n);
  const blur1 = new Float32Array(n);
  const blur2 = new Float32Array(n);
  boxBlurOnce(gray, tmpBlur, blur1, w, h, radius);
  boxBlurOnce(blur1, tmpBlur, blur2, w, h, radius);

  const residual = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    residual[i] = gray[i] - blur2[i];
  }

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

  // Stage 2: Local noise estimate + adaptive threshold + closing
  const tDet0 = performance.now();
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
      const tx = Math.floor(x / tileSize);
      const tIdx = ty * tilesX + tx;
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

  const dilated = morphBinary(candidates, w, h, closeRadius + 1, true);
  const closed = morphBinary(dilated, w, h, closeRadius, false);
  for (let i = 0; i < n; i++) {
    if (!inRegion[i]) closed[i] = 0;
  }

  const detectMs = performance.now() - tDet0;

  // Stage 3: Connected components + filtering + classification + scoring
  const tCls0 = performance.now();
  const visited = new Uint8Array(n);
  const stack = new Int32Array(n);

  interface RawComp {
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
  }

  const keptComps: RawComp[] = [];
  let skippedStructural = 0;
  const minArea = Math.max(24, minAreaFactor * regionArea);
  const maxArea = 0.22 * regionArea;
  const regionDim = region.type === 'wafer' ? activeRadius * 2 : Math.max(w, h);

  const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
  const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];

  for (let idx = 0; idx < n; idx++) {
    if (!closed[idx] || visited[idx]) continue;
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
    let sumZ = 0;
    let peakZ = 0;
    let maxAbsRes = 0;
    const compIndices: number[] = [];

    let allSumZ = 0;
    let allPeakZ = 0;

    while (sp > 0) {
      const cur = stack[--sp];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      compIndices.push(cur);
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

    if (area < minArea || area > maxArea) continue;

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const fill = area / (bw * bh);

    // Reject ring-shaped edge artefacts
    if (fill < 0.06 && bw > 0.5 * regionDim) continue;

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

    // Reject die-grid lattice hairlines
    if (elongation > 7 && axisAligned && longestSide > 26 && fill < 0.4) {
      skippedStructural++;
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
    });
  }

  let maxPeakZ = zThreshold + 4;
  for (const c of keptComps) {
    if (c.peakZ > maxPeakZ) maxPeakZ = c.peakZ;
  }

  const scoredDefects: DefectItem[] = keptComps.map((c) => {
    const zTerm = clamp((c.peakZ - zThreshold) / Math.max(2, maxPeakZ - zThreshold), 0, 1);
    const areaTerm = clamp(c.area / (0.0018 * regionArea), 0, 1);
    const rawScore = 100 * (0.6 * zTerm + 0.25 * areaTerm + 0.15 * c.shapeFit);
    const score = Math.round(clamp(rawScore, 48, 96));
    const coverage = (c.area / regionArea) * 100;

    let severity: SeverityLevel = 'low';
    if (coverage > 0.35 || (c.cls === 'crack' && coverage > 0.06)) {
      severity = 'high';
    } else if (coverage > 0.09 || score >= 80) {
      severity = 'medium';
    }

    return {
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
    };
  });

  const sevRank: Record<SeverityLevel, number> = { high: 3, medium: 2, low: 1 };
  scoredDefects.sort((a, b) => {
    if (sevRank[b.severity] !== sevRank[a.severity]) return sevRank[b.severity] - sevRank[a.severity];
    return b.score - a.score;
  });

  const defects = scoredDefects.slice(0, maxDefects);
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
  if (total === 0) {
    status = 'clear';
  } else if (overallSeverity === 'high' || total >= 4 || totalCoverage > 0.6) {
    status = 'critical';
  } else if (overallSeverity === 'medium' || total >= 2) {
    status = 'review';
  } else {
    status = 'pass';
  }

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
    counts,
    total,
    totalCoverage,
    severity: overallSeverity,
    status,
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
    skippedStructural,
    timing: {
      preprocess: Number(preprocessMs.toFixed(1)),
      detect: Number(detectMs.toFixed(1)),
      classify: Number(classifyMs.toFixed(1)),
      heatmap: Number(heatmapMs.toFixed(1)),
      total: Number(totalMs.toFixed(1)),
    },
  };
}
