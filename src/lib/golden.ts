import { colourRamp, detectWaferRegion, downscaleImageData, toGrayscale, type ImageInput } from './detector';

export interface GoldenDeviation {
  id: number;
  bbox: { x: number; y: number; w: number; h: number };
  centroid: { x: number; y: number };
  area: number;
  areaShare: number;
  meanDiff: number;
}

export interface GoldenResult {
  width: number;
  height: number;
  deviations: GoldenDeviation[];
  count: number;
  deviationAreaPct: number;
  sigma: number;
  threshold: number;
  sigmaFactor: number;
  heatmap: {
    width: number;
    height: number;
    data: Uint8ClampedArray;
    cell: number;
  };
}

function scaleImageNearestOrBilinear(src: ImageInput, targetW: number, targetH: number): ImageInput {
  if (src.width === targetW && src.height === targetH) return src;
  const out = new Uint8ClampedArray(targetW * targetH * 4);
  const scaleX = src.width / targetW;
  const scaleY = src.height / targetH;
  for (let y = 0; y < targetH; y++) {
    const sy = Math.min(src.height - 1, Math.floor((y + 0.5) * scaleY));
    for (let x = 0; x < targetW; x++) {
      const sx = Math.min(src.width - 1, Math.floor((x + 0.5) * scaleX));
      const si = (sy * src.width + sx) * 4;
      const di = (y * targetW + x) * 4;
      out[di] = src.data[si];
      out[di + 1] = src.data[si + 1];
      out[di + 2] = src.data[si + 2];
      out[di + 3] = src.data[si + 3];
    }
  }
  return { data: out, width: targetW, height: targetH };
}

function medianSorted(arr: Float32Array, len: number): number {
  if (len === 0) return 0;
  const copy = arr.subarray(0, len).slice().sort();
  const mid = len >> 1;
  return len % 2 === 0 ? (copy[mid - 1] + copy[mid]) / 2 : copy[mid];
}

export function compareToGolden(
  rawInspection: ImageInput,
  rawReference: ImageInput,
  sigmaFactor = 6.0
): GoldenResult {
  const insp = downscaleImageData(rawInspection, 1000);
  const ref = scaleImageNearestOrBilinear(rawReference, insp.width, insp.height);

  const w = insp.width;
  const h = insp.height;
  const n = w * h;

  const grayInsp = toGrayscale(insp.data, w, h);
  const grayRef = toGrayscale(ref.data, w, h);

  const regInsp = detectWaferRegion(grayInsp, w, h);
  const regRef = detectWaferRegion(grayRef, w, h);

  // Build shared mask
  const rawMask = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let ok = true;
      if (regInsp.type === 'wafer' && regInsp.cx !== undefined && regInsp.cy !== undefined && regInsp.r !== undefined) {
        const dx = x - regInsp.cx;
        const dy = y - regInsp.cy;
        if (dx * dx + dy * dy > (0.9 * regInsp.r) ** 2) ok = false;
      }
      if (ok && regRef.type === 'wafer' && regRef.cx !== undefined && regRef.cy !== undefined && regRef.r !== undefined) {
        const dx = x - regRef.cx;
        const dy = y - regRef.cy;
        if (dx * dx + dy * dy > (0.9 * regRef.r) ** 2) ok = false;
      }
      if (ok) rawMask[row + x] = 1;
    }
  }

  // Erode mask by 2 px so rim never counts
  const mask = new Uint8Array(n);
  let regionArea = 0;
  for (let y = 2; y < h - 2; y++) {
    const row = y * w;
    for (let x = 2; x < w - 2; x++) {
      let all = 1;
      for (let dy = -2; dy <= 2 && all; dy++) {
        const r = (y + dy) * w;
        for (let dx = -2; dx <= 2; dx++) {
          if (!rawMask[r + x + dx]) {
            all = 0;
            break;
          }
        }
      }
      if (all) {
        mask[row + x] = 1;
        regionArea++;
      }
    }
  }

  if (regionArea === 0) {
    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        mask[y * w + x] = 1;
        regionArea++;
      }
    }
  }

  // Normalise brightness and contrast over masked pixels
  let sumI = 0;
  let sumI2 = 0;
  let sumR = 0;
  let sumR2 = 0;
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    const vi = grayInsp[i];
    const vr = grayRef[i];
    sumI += vi;
    sumI2 += vi * vi;
    sumR += vr;
    sumR2 += vr * vr;
  }
  const denom = Math.max(1, regionArea);
  const meanI = sumI / denom;
  const meanR = sumR / denom;
  const stdI = Math.sqrt(Math.max(1e-3, sumI2 / denom - meanI * meanI));
  const stdR = Math.sqrt(Math.max(1e-3, sumR2 / denom - meanR * meanR));
  const gain = stdI > 2 && stdR > 2 ? Math.min(2.5, Math.max(0.4, stdR / stdI)) : 1;

  const diff = new Float32Array(n);
  const maskedDiffs = new Float32Array(regionArea);
  let mIdx = 0;
  let maxDiff = 0;
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    const normI = (grayInsp[i] - meanI) * gain + meanR;
    const d = Math.abs(normI - grayRef[i]);
    diff[i] = d;
    maskedDiffs[mIdx++] = d;
    if (d > maxDiff) maxDiff = d;
  }

  // Robust MAD threshold
  const med = medianSorted(maskedDiffs, mIdx);
  const absDev = new Float32Array(mIdx);
  for (let i = 0; i < mIdx; i++) {
    absDev[i] = Math.abs(maskedDiffs[i] - med);
  }
  const mad = medianSorted(absDev, mIdx);
  const sigma = 1.4826 * mad;
  const threshold = Math.max(6, sigmaFactor * sigma);

  const binary = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (mask[i] && diff[i] > threshold) binary[i] = 1;
  }

  // Connected components (8-connectivity)
  const visited = new Uint8Array(n);
  const stack = new Int32Array(n);
  const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
  const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];

  const minArea = Math.max(12, 0.00005 * regionArea);
  const maxArea = 0.2 * regionArea;
  const regions: Omit<GoldenDeviation, 'id'>[] = [];

  for (let idx = 0; idx < n; idx++) {
    if (!binary[idx] || visited[idx]) continue;
    let sp = 0;
    stack[sp++] = idx;
    visited[idx] = 1;

    let area = 0;
    let sumX = 0;
    let sumY = 0;
    let sumD = 0;
    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;

    while (sp > 0) {
      const cur = stack[--sp];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      area++;
      sumX += cx;
      sumY += cy;
      sumD += diff[cur];
      if (cx < minX) minX = cx;
      if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy;
      if (cy > maxY) maxY = cy;

      for (let k = 0; k < 8; k++) {
        const nx = cx + dx8[k];
        const ny = cy + dy8[k];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const nb = ny * w + nx;
        if (binary[nb] && !visited[nb]) {
          visited[nb] = 1;
          stack[sp++] = nb;
        }
      }
    }

    if (area < minArea || area > maxArea) continue;
    const areaShare = (area / regionArea) * 100;
    const meanDiff = sumD / area;
    if (areaShare < 0.05 || meanDiff < 12) continue;
    regions.push({
      bbox: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 },
      centroid: { x: sumX / area, y: sumY / area },
      area,
      areaShare,
      meanDiff,
    });
  }

  regions.sort((a, b) => b.area - a.area);
  const top = regions.slice(0, 8).map((r, i) => ({ id: i + 1, ...r }));
  const totalDevArea = regions.reduce((acc, r) => acc + r.area, 0);
  const deviationAreaPct = (totalDevArea / regionArea) * 100;

  // Diff heatmap
  const cell = Math.max(2, Math.round(w / 90));
  const hmW = Math.ceil(w / cell);
  const hmH = Math.ceil(h / cell);
  const hmSum = new Float32Array(hmW * hmH);
  const hmCnt = new Uint32Array(hmW * hmH);

  for (let y = 0; y < h; y++) {
    const gy = Math.floor(y / cell);
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (!mask[idx]) continue;
      const gIdx = gy * hmW + Math.floor(x / cell);
      hmSum[gIdx] += diff[idx];
      hmCnt[gIdx]++;
    }
  }

  const hmDenom = Math.max(12, maxDiff);
  const hmData = new Uint8ClampedArray(hmW * hmH * 4);
  for (let i = 0; i < hmSum.length; i++) {
    const avg = hmCnt[i] > 0 ? hmSum[i] / hmCnt[i] : 0;
    const norm = Math.min(1, Math.max(0, avg / hmDenom));
    const [r, g, b, a] = colourRamp(Math.pow(norm, 0.7));
    const p = i * 4;
    hmData[p] = r;
    hmData[p + 1] = g;
    hmData[p + 2] = b;
    hmData[p + 3] = a;
  }

  return {
    width: w,
    height: h,
    deviations: top,
    count: regions.length,
    deviationAreaPct: Number(deviationAreaPct.toFixed(3)),
    sigma: Number(sigma.toFixed(2)),
    threshold: Number(threshold.toFixed(2)),
    sigmaFactor,
    heatmap: {
      width: hmW,
      height: hmH,
      data: hmData,
      cell,
    },
  };
}
