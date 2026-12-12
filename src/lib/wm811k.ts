export type MapPrediction = {
  label: string;
  probability: number;
  distribution: { label: string; p: number }[];
  model: {
    name: string;
    version: string;
    testMacroF1: number;
    testSize: number;
    trainedOn: number;
  };
};

interface LayerWeights {
  convWeight: Float32Array; // [outC, inC, kH, kW]
  convBias: Float32Array;   // [outC]
  bnGamma: Float32Array;    // [outC]
  bnBeta: Float32Array;     // [outC]
  bnMean: Float32Array;     // [outC]
  bnVar: Float32Array;      // [outC]
  outC: number;
  inC: number;
  kH: number;
  kW: number;
}

interface LoadedModel {
  meta: {
    name: string;
    version: string;
    classes: string[];
    inputSize: number;
    testMacroF1: number;
    testSize: number;
    trainedOn: number;
    dataset?: string;
    confusionMatrixPath?: string;
  };
  blocks: LayerWeights[];
  fcWeight: Float32Array; // [numClasses, featDim]
  fcBias: Float32Array;   // [numClasses]
}

export type ModelStatus =
  | { state: 'loading' }
  | { state: 'unavailable'; reason: string }
  | { state: 'ready'; meta: LoadedModel['meta'] };

let cachedModel: LoadedModel | null = null;
let loadPromise: Promise<ModelStatus> | null = null;
let lastStatus: ModelStatus = { state: 'loading' };

function decodeBase64Float32(b64: string): Float32Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Float32Array(bytes.buffer);
}

export function encodeDieGrid(dieGrid: Uint8Array, n: number, targetSize = 64): Float32Array {
  const out = new Float32Array(targetSize * targetSize);
  for (let y = 0; y < targetSize; y++) {
    const sy = Math.min(n - 1, Math.floor((y * n) / targetSize));
    for (let x = 0; x < targetSize; x++) {
      const sx = Math.min(n - 1, Math.floor((x * n) / targetSize));
      const code = dieGrid[sy * n + sx];
      // Training encoding: 0 blank, 0.5 pass, 1.0 anything else (review/fail)
      let val = 0;
      if (code === 1) val = 0.5;
      else if (code >= 2) val = 1.0;
      out[y * targetSize + x] = val;
    }
  }
  return out;
}

function convBnReluPool(
  input: Float32Array,
  inC: number,
  h: number,
  w: number,
  layer: LayerWeights
): { out: Float32Array; outH: number; outW: number } {
  const { convWeight, convBias, bnGamma, bnBeta, bnMean, bnVar, outC } = layer;
  const eps = 1e-5;
  const convOut = new Float32Array(outC * h * w);

  for (let oc = 0; oc < outC; oc++) {
    const invStd = 1 / Math.sqrt(bnVar[oc] + eps);
    const scale = bnGamma[oc] * invStd;
    const shift = bnBeta[oc] - bnMean[oc] * scale;
    const bias = convBias[oc];
    const ocOffset = oc * h * w;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = bias;
        for (let ic = 0; ic < inC; ic++) {
          const icOffset = ic * h * w;
          const wBase = (oc * inC + ic) * 9;
          for (let ky = -1; ky <= 1; ky++) {
            const iy = y + ky;
            if (iy < 0 || iy >= h) continue;
            const rowOff = icOffset + iy * w;
            const wkRow = wBase + (ky + 1) * 3;
            for (let kx = -1; kx <= 1; kx++) {
              const ix = x + kx;
              if (ix < 0 || ix >= w) continue;
              sum += input[rowOff + ix] * convWeight[wkRow + (kx + 1)];
            }
          }
        }
        const bn = sum * scale + shift;
        convOut[ocOffset + y * w + x] = bn > 0 ? bn : 0;
      }
    }
  }

  // Max pool 2x2 stride 2
  const outH = Math.floor(h / 2);
  const outW = Math.floor(w / 2);
  const pooled = new Float32Array(outC * outH * outW);
  for (let oc = 0; oc < outC; oc++) {
    const srcBase = oc * h * w;
    const dstBase = oc * outH * outW;
    for (let y = 0; y < outH; y++) {
      const sy = y * 2;
      for (let x = 0; x < outW; x++) {
        const sx = x * 2;
        const v0 = convOut[srcBase + sy * w + sx];
        const v1 = convOut[srcBase + sy * w + sx + 1];
        const v2 = convOut[srcBase + (sy + 1) * w + sx];
        const v3 = convOut[srcBase + (sy + 1) * w + sx + 1];
        pooled[dstBase + y * outW + x] = Math.max(v0, v1, v2, v3);
      }
    }
  }

  return { out: pooled, outH, outW };
}

export async function initWm811kModel(): Promise<ModelStatus> {
  if (cachedModel) return lastStatus;
  if (loadPromise) return loadPromise;

  loadPromise = (async (): Promise<ModelStatus> => {
    try {
      const [metaRes, weightsRes, cmRes] = await Promise.all([
        fetch('./model/meta.json'),
        fetch('./model/waferiq-wm811k-weights.json'),
        fetch('./model/confusion_matrix.png', { method: 'HEAD' }).catch(() => fetch('./model/confusion_matrix.png')),
      ]);

      if (!metaRes.ok || !weightsRes.ok || !cmRes.ok) {
        lastStatus = { state: 'unavailable', reason: 'Model artifact files not present in public/model/.' };
        return lastStatus;
      }

      const meta = await metaRes.json();
      const weights = await weightsRes.json();

      if (!meta || !Array.isArray(meta.classes) || !weights || !Array.isArray(weights.blocks)) {
        lastStatus = { state: 'unavailable', reason: 'Invalid model metadata or weights format.' };
        return lastStatus;
      }

      const blocks: LayerWeights[] = weights.blocks.map((b: Record<string, unknown>) => ({
        convWeight: decodeBase64Float32(String(b.convWeight)),
        convBias: decodeBase64Float32(String(b.convBias)),
        bnGamma: decodeBase64Float32(String(b.bnGamma)),
        bnBeta: decodeBase64Float32(String(b.bnBeta)),
        bnMean: decodeBase64Float32(String(b.bnMean)),
        bnVar: decodeBase64Float32(String(b.bnVar)),
        outC: Number(b.outC),
        inC: Number(b.inC),
        kH: Number(b.kH ?? 3),
        kW: Number(b.kW ?? 3),
      }));

      cachedModel = {
        meta: {
          name: String(meta.name ?? 'WAFERIQ-WM811K-CNN'),
          version: String(meta.version ?? '1.0'),
          classes: meta.classes.map(String),
          inputSize: Number(meta.inputSize ?? 64),
          testMacroF1: Number(meta.testMacroF1),
          testSize: Number(meta.testSize),
          trainedOn: Number(meta.trainedOn),
          dataset: meta.dataset ? String(meta.dataset) : 'WM-811K',
          confusionMatrixPath: './model/confusion_matrix.png',
        },
        blocks,
        fcWeight: decodeBase64Float32(String(weights.fcWeight)),
        fcBias: decodeBase64Float32(String(weights.fcBias)),
      };

      lastStatus = { state: 'ready', meta: cachedModel.meta };
      return lastStatus;
    } catch {
      lastStatus = { state: 'unavailable', reason: 'Model artifacts are unavailable in this build.' };
      return lastStatus;
    }
  })();

  return loadPromise;
}

export async function classifyWaferMap(dieGrid: Uint8Array, n: number): Promise<MapPrediction | null> {
  try {
    const status = await initWm811kModel();
    if (status.state !== 'ready' || !cachedModel) return null;

    const model = cachedModel;
    const size = model.meta.inputSize || 64;
    let feat = encodeDieGrid(dieGrid, n, size);
    let h = size;
    let w = size;

    for (const block of model.blocks) {
      const next = convBnReluPool(feat, block.inC, h, w, block);
      feat = next.out;
      h = next.outH;
      w = next.outW;
    }

    // Global average pool
    const lastC = model.blocks[model.blocks.length - 1].outC;
    const spatial = h * w;
    const gap = new Float32Array(lastC);
    for (let c = 0; c < lastC; c++) {
      let s = 0;
      const off = c * spatial;
      for (let i = 0; i < spatial; i++) s += feat[off + i];
      gap[c] = s / Math.max(1, spatial);
    }

    // Linear head + softmax
    const numClasses = model.meta.classes.length;
    const logits = new Float32Array(numClasses);
    let maxLogit = -Infinity;
    for (let k = 0; k < numClasses; k++) {
      let sum = model.fcBias[k];
      const wOff = k * lastC;
      for (let c = 0; c < lastC; c++) {
        sum += gap[c] * model.fcWeight[wOff + c];
      }
      logits[k] = sum;
      if (sum > maxLogit) maxLogit = sum;
    }

    const exps = new Float32Array(numClasses);
    let sumExp = 0;
    for (let k = 0; k < numClasses; k++) {
      const e = Math.exp(logits[k] - maxLogit);
      exps[k] = e;
      sumExp += e;
    }

    const distribution = model.meta.classes.map((label, k) => ({
      label,
      p: exps[k] / Math.max(1e-9, sumExp),
    }));

    distribution.sort((a, b) => b.p - a.p);

    return {
      label: distribution[0].label,
      probability: distribution[0].p,
      distribution,
      model: {
        name: model.meta.name,
        version: model.meta.version,
        testMacroF1: model.meta.testMacroF1,
        testSize: model.meta.testSize,
        trainedOn: model.meta.trainedOn,
      },
    };
  } catch {
    return null;
  }
}
