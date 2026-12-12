import { colourRamp } from './detector';
import type { DatasetImageRecord, TrainingEpochLog } from './mlDb';
import { loadImageElement } from './record';

export interface AutoencoderWeights {
  inputDim: number; // 64 (8x8 patch)
  hiddenDim: number; // 16
  w1: number[]; // [hiddenDim * inputDim]
  b1: number[]; // [hiddenDim]
  w2: number[]; // [inputDim * hiddenDim]
  b2: number[]; // [inputDim]
}

export interface AnomalyInferenceResult {
  width: number;
  height: number;
  meanError: number;
  maxError: number;
  flaggedPct: number;
  heatmap: {
    width: number;
    height: number;
    data: Uint8ClampedArray;
  };
}

function extractNormalizedPatches(
  img: HTMLImageElement,
  workSize = 128,
  patchSize = 8,
  stride = 8
): Float32Array[] {
  const c = document.createElement('canvas');
  c.width = workSize;
  c.height = workSize;
  const ctx = c.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, workSize, workSize);
  const rgba = ctx.getImageData(0, 0, workSize, workSize).data;

  const gray = new Float32Array(workSize * workSize);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = (0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2]) / 255;
  }

  const patches: Float32Array[] = [];
  for (let y = 0; y <= workSize - patchSize; y += stride) {
    for (let x = 0; x <= workSize - patchSize; x += stride) {
      const patch = new Float32Array(patchSize * patchSize);
      let k = 0;
      for (let py = 0; py < patchSize; py++) {
        const row = (y + py) * workSize + x;
        for (let px = 0; px < patchSize; px++) {
          patch[k++] = gray[row + px];
        }
      }
      patches.push(patch);
    }
  }
  return patches;
}

function forwardPatch(
  x: Float32Array,
  w1: Float32Array,
  b1: Float32Array,
  w2: Float32Array,
  b2: Float32Array,
  inDim: number,
  hidDim: number,
  hOut: Float32Array,
  yOut: Float32Array
): number {
  for (let j = 0; j < hidDim; j++) {
    let s = b1[j];
    const off = j * inDim;
    for (let i = 0; i < inDim; i++) s += w1[off + i] * x[i];
    hOut[j] = s > 0 ? s : 0;
  }
  let mse = 0;
  for (let i = 0; i < inDim; i++) {
    let s = b2[i];
    const off = i * hidDim;
    for (let j = 0; j < hidDim; j++) s += w2[off + j] * hOut[j];
    yOut[i] = s;
    const diff = s - x[i];
    mse += diff * diff;
  }
  return mse / inDim;
}

export async function trainNormalAnomalyAutoencoder(params: {
  images: DatasetImageRecord[];
  epochs: number;
  learningRate: number;
  onEpoch: (log: TrainingEpochLog) => void;
}): Promise<{
  weights: AutoencoderWeights;
  trainSize: number;
  valSize: number;
  testSize: number;
  meanNormalError: number;
  meanDefectError: number | null;
  threshold95: number;
}> {
  const trainImgs = params.images.filter((i) => i.split === 'train' && i.label === 'normal');
  const valImgs = params.images.filter((i) => i.split === 'val' && i.label === 'normal');
  const testImgs = params.images.filter((i) => i.split === 'test');

  if (trainImgs.length === 0) {
    throw new Error('At least one normal image in the train split is required to train the anomaly model.');
  }

  const trainPatches: Float32Array[] = [];
  for (const rec of trainImgs) {
    const el = await loadImageElement(rec.dataUrl);
    trainPatches.push(...extractNormalizedPatches(el, 128, 8, 8));
  }

  const valPatches: Float32Array[] = [];
  for (const rec of valImgs) {
    const el = await loadImageElement(rec.dataUrl);
    valPatches.push(...extractNormalizedPatches(el, 128, 8, 8));
  }

  const inDim = 64;
  const hidDim = 16;
  const w1 = new Float32Array(hidDim * inDim);
  const b1 = new Float32Array(hidDim);
  const w2 = new Float32Array(inDim * hidDim);
  const b2 = new Float32Array(inDim);

  // Xavier-style deterministic initialization
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296 - 0.5) * 0.2;
  };
  for (let i = 0; i < w1.length; i++) w1[i] = rand();
  for (let i = 0; i < w2.length; i++) w2[i] = rand();

  const hOut = new Float32Array(hidDim);
  const yOut = new Float32Array(inDim);
  const dOut = new Float32Array(inDim);
  const dHid = new Float32Array(hidDim);
  const lr = params.learningRate;

  for (let epoch = 1; epoch <= params.epochs; epoch++) {
    let trainSum = 0;
    for (let pIdx = 0; pIdx < trainPatches.length; pIdx++) {
      const x = trainPatches[pIdx];
      trainSum += forwardPatch(x, w1, b1, w2, b2, inDim, hidDim, hOut, yOut);

      // Backward pass (MSE)
      for (let i = 0; i < inDim; i++) {
        dOut[i] = (2 * (yOut[i] - x[i])) / inDim;
      }
      for (let j = 0; j < hidDim; j++) {
        let g = 0;
        for (let i = 0; i < inDim; i++) {
          g += dOut[i] * w2[i * hidDim + j];
        }
        dHid[j] = hOut[j] > 0 ? g : 0;
      }

      // SGD updates
      for (let i = 0; i < inDim; i++) {
        b2[i] -= lr * dOut[i];
        const off = i * hidDim;
        for (let j = 0; j < hidDim; j++) {
          w2[off + j] -= lr * dOut[i] * hOut[j];
        }
      }
      for (let j = 0; j < hidDim; j++) {
        b1[j] -= lr * dHid[j];
        const off = j * inDim;
        for (let i = 0; i < inDim; i++) {
          w1[off + i] -= lr * dHid[j] * x[i];
        }
      }
    }

    const trainLoss = Number((trainSum / Math.max(1, trainPatches.length)).toFixed(6));
    let valLoss = trainLoss;
    if (valPatches.length > 0) {
      let valSum = 0;
      for (const x of valPatches) {
        valSum += forwardPatch(x, w1, b1, w2, b2, inDim, hidDim, hOut, yOut);
      }
      valLoss = Number((valSum / valPatches.length).toFixed(6));
    }

    params.onEpoch({ epoch, trainLoss, valLoss });
    await new Promise((r) => setTimeout(r, 10));
  }

  // Evaluate on normal patches for 95th percentile threshold
  const normalErrors: number[] = [];
  const evalNormalSource = valPatches.length > 0 ? valPatches : trainPatches;
  for (const x of evalNormalSource) {
    normalErrors.push(forwardPatch(x, w1, b1, w2, b2, inDim, hidDim, hOut, yOut));
  }
  normalErrors.sort((a, b) => a - b);
  const meanNormalError = Number(
    (normalErrors.reduce((a, b) => a + b, 0) / Math.max(1, normalErrors.length)).toFixed(6)
  );
  const threshold95 = Number(
    (normalErrors[Math.min(normalErrors.length - 1, Math.floor(normalErrors.length * 0.95))] ?? 0.01).toFixed(
      6
    )
  );

  // Evaluate on test split if available
  let meanDefectError: number | null = null;
  if (testImgs.length > 0) {
    const testErrors: number[] = [];
    for (const rec of testImgs) {
      const el = await loadImageElement(rec.dataUrl);
      const patches = extractNormalizedPatches(el, 128, 8, 8);
      for (const x of patches) {
        testErrors.push(forwardPatch(x, w1, b1, w2, b2, inDim, hidDim, hOut, yOut));
      }
    }
    if (testErrors.length > 0) {
      meanDefectError = Number(
        (testErrors.reduce((a, b) => a + b, 0) / testErrors.length).toFixed(6)
      );
    }
  }

  return {
    weights: {
      inputDim: inDim,
      hiddenDim: hidDim,
      w1: Array.from(w1),
      b1: Array.from(b1),
      w2: Array.from(w2),
      b2: Array.from(b2),
    },
    trainSize: trainImgs.length,
    valSize: valImgs.length,
    testSize: testImgs.length,
    meanNormalError,
    meanDefectError,
    threshold95,
  };
}

export async function inferAnomalyHeatmap(
  sourceUrl: string,
  weightsJson: string,
  threshold95: number
): Promise<AnomalyInferenceResult> {
  const weights = JSON.parse(weightsJson) as AutoencoderWeights;
  const img = await loadImageElement(sourceUrl);
  const workSize = 128;
  const patchSize = 8;
  const stride = 4;

  const w1 = new Float32Array(weights.w1);
  const b1 = new Float32Array(weights.b1);
  const w2 = new Float32Array(weights.w2);
  const b2 = new Float32Array(weights.b2);
  const hOut = new Float32Array(weights.hiddenDim);
  const yOut = new Float32Array(weights.inputDim);

  const c = document.createElement('canvas');
  c.width = workSize;
  c.height = workSize;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.drawImage(img, 0, 0, workSize, workSize);
  const rgba = ctx.getImageData(0, 0, workSize, workSize).data;

  const gray = new Float32Array(workSize * workSize);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = (0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2]) / 255;
  }

  const gridW = Math.floor((workSize - patchSize) / stride) + 1;
  const gridH = gridW;
  const errors = new Float32Array(gridW * gridH);
  const patch = new Float32Array(patchSize * patchSize);

  let sumErr = 0;
  let maxErr = 0;
  let flagged = 0;

  for (let gy = 0; gy < gridH; gy++) {
    const y = gy * stride;
    for (let gx = 0; gx < gridW; gx++) {
      const x = gx * stride;
      let k = 0;
      for (let py = 0; py < patchSize; py++) {
        const row = (y + py) * workSize + x;
        for (let px = 0; px < patchSize; px++) {
          patch[k++] = gray[row + px];
        }
      }
      const err = forwardPatch(
        patch,
        w1,
        b1,
        w2,
        b2,
        weights.inputDim,
        weights.hiddenDim,
        hOut,
        yOut
      );
      errors[gy * gridW + gx] = err;
      sumErr += err;
      if (err > maxErr) maxErr = err;
      if (err > threshold95) flagged++;
    }
  }

  const hmData = new Uint8ClampedArray(gridW * gridH * 4);
  const denom = Math.max(threshold95 * 2, maxErr, 1e-4);
  for (let i = 0; i < errors.length; i++) {
    const norm = Math.min(1, Math.max(0, errors[i] / denom));
    const [r, g, b, a] = colourRamp(Math.pow(norm, 0.75));
    const p = i * 4;
    hmData[p] = r;
    hmData[p + 1] = g;
    hmData[p + 2] = b;
    hmData[p + 3] = a;
  }

  return {
    width: img.naturalWidth || workSize,
    height: img.naturalHeight || workSize,
    meanError: Number((sumErr / Math.max(1, errors.length)).toFixed(6)),
    maxError: Number(maxErr.toFixed(6)),
    flaggedPct: Number(((flagged / Math.max(1, errors.length)) * 100).toFixed(2)),
    heatmap: {
      width: gridW,
      height: gridH,
      data: hmData,
    },
  };
}
