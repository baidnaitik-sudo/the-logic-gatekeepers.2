import { getSampleDataUrl, getSampleSpec, type SampleId } from './samples';

export type DatasetModality = 'surface_photo' | 'wafer_map';
export type DatasetSplit = 'train' | 'val' | 'test';

export interface DatasetRecord {
  id: string;
  name: string;
  source: string;
  license: string;
  modality: DatasetModality;
  description: string;
  createdAt: string;
}

export interface DatasetImageRecord {
  id: string;
  datasetId: string;
  filename: string;
  sha256: string;
  split: DatasetSplit;
  label: string;
  width: number;
  height: number;
  dataUrl: string;
  addedAt: string;
}

export interface TrainingEpochLog {
  epoch: number;
  trainLoss: number;
  valLoss: number;
}

export interface TrainingRunRecord {
  id: string;
  modelName: string;
  datasetId: string;
  modality: DatasetModality;
  epochs: number;
  status: 'running' | 'completed' | 'failed';
  startedAt: string;
  finishedAt?: string;
  history: TrainingEpochLog[];
}

export interface ModelVersionRecord {
  id: string;
  name: string;
  version: string;
  modality: DatasetModality;
  architecture: string;
  datasetId: string;
  trainSize: number;
  valSize: number;
  testSize: number;
  testMetrics: {
    meanNormalError: number;
    meanDefectError: number | null;
    threshold95: number;
  };
  weightsJson: string;
  createdAt: string;
}

export interface MlInspectionRecord {
  id: string;
  imageName: string;
  modelVersionId: string;
  classicalFindings: number;
  aiMeanError: number;
  aiMaxError: number;
  aiFlaggedPct: number;
  createdAt: string;
}

const DB_NAME = 'waferiq_ml_db_v1';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('datasets')) {
        db.createObjectStore('datasets', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('images')) {
        const imgStore = db.createObjectStore('images', { keyPath: 'id' });
        imgStore.createIndex('by_dataset', 'datasetId', { unique: false });
        imgStore.createIndex('by_sha256', 'sha256', { unique: false });
      }
      if (!db.objectStoreNames.contains('trainingRuns')) {
        db.createObjectStore('trainingRuns', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('modelVersions')) {
        db.createObjectStore('modelVersions', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('inspectionResults')) {
        db.createObjectStore('inspectionResults', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDb();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function putInStore<T>(storeName: string, item: T): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(item);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function computeSha256(text: string): Promise<string> {
  const enc = new TextEncoder().encode(text);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback hash if crypto.subtle is unavailable
  let h = 2166136261;
  for (let i = 0; i < enc.length; i++) {
    h ^= enc[i];
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

export async function seedInitialDatasets(): Promise<void> {
  const existing = await getAllFromStore<DatasetRecord>('datasets');
  if (existing.length > 0) return;

  const now = new Date().toISOString();
  const starterDatasets: DatasetRecord[] = [
    {
      id: 'ds-bundled-wafer-surface',
      name: 'WAFERIQ Bundled Optical Wafers',
      source: 'Bundled synthetic & optical wafer captures (WAFERIQ)',
      license: 'CC0 / Bundled',
      modality: 'surface_photo',
      description:
        'Bundled silicon wafer surface captures separated from wafer-map grids. Used for local anomaly-detector training and verification.',
      createdAt: now,
    },
    {
      id: 'ds-wm811k-catalog',
      name: 'WM-811K Wafer Map Patterns (External Catalog)',
      source: 'MIR Lab / Kaggle WM-811K',
      license: 'Academic / Non-Commercial Research',
      modality: 'wafer_map',
      description:
        'Discrete n×n wafer die-grid patterns (9 classes). Strictly separated from optical surface photographs.',
      createdAt: now,
    },
    {
      id: 'ds-mvtec-catalog',
      name: 'MVTec AD (Supplementary Catalog)',
      source: 'MVTec Software GmbH',
      license: 'CC BY-NC-SA 4.0',
      modality: 'surface_photo',
      description:
        'Supplementary industrial anomaly detection benchmark. Import local images to experiment; not domain-matched to silicon wafers.',
      createdAt: now,
    },
    {
      id: 'ds-neu-catalog',
      name: 'NEU Surface Defect (Supplementary Catalog)',
      source: 'Northeastern University',
      license: 'Academic Research',
      modality: 'surface_photo',
      description:
        'Supplementary grayscale steel surface defect dataset (6 classes) for transfer-learning experiments.',
      createdAt: now,
    },
  ];

  for (const ds of starterDatasets) {
    await putInStore('datasets', ds);
  }

  // Seed bundled surface images into ds-bundled-wafer-surface with strict split separation
  const bundledSamples: { id: SampleId; split: DatasetSplit; label: string }[] = [
    { id: 'golden-ref', split: 'train', label: 'normal' },
    { id: 'processed-wafer', split: 'val', label: 'normal' },
    { id: 'test-wafer-01', split: 'test', label: 'scratch' },
    { id: 'test-wafer-02', split: 'test', label: 'crack' },
    { id: 'test-wafer-03', split: 'test', label: 'irregular' },
  ];

  for (const item of bundledSamples) {
    const spec = getSampleSpec(item.id);
    const dataUrl = getSampleDataUrl(item.id);
    const sha256 = await computeSha256(dataUrl);
    await putInStore<DatasetImageRecord>('images', {
      id: `img-${item.id}`,
      datasetId: 'ds-bundled-wafer-surface',
      filename: `${item.id}.jpg`,
      sha256,
      split: item.split,
      label: item.label,
      width: spec.width,
      height: spec.height,
      dataUrl,
      addedAt: now,
    });
  }
}

export async function listDatasets(): Promise<DatasetRecord[]> {
  await seedInitialDatasets();
  return getAllFromStore<DatasetRecord>('datasets');
}

export async function listDatasetImages(datasetId?: string): Promise<DatasetImageRecord[]> {
  const all = await getAllFromStore<DatasetImageRecord>('images');
  return datasetId ? all.filter((i) => i.datasetId === datasetId) : all;
}

export async function addImageToDataset(params: {
  datasetId: string;
  filename: string;
  split: DatasetSplit;
  label: string;
  width: number;
  height: number;
  dataUrl: string;
}): Promise<{ ok: true; record: DatasetImageRecord } | { ok: false; reason: string }> {
  const sha256 = await computeSha256(params.dataUrl);
  const existing = await getAllFromStore<DatasetImageRecord>('images');
  const dup = existing.find((img) => img.sha256 === sha256);
  if (dup) {
    return {
      ok: false,
      reason: `Duplicate image rejected (SHA-256 matches "${dup.filename}" in ${dup.split} split) to prevent data leakage.`,
    };
  }
  const record: DatasetImageRecord = {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    datasetId: params.datasetId,
    filename: params.filename,
    sha256,
    split: params.split,
    label: params.label,
    width: params.width,
    height: params.height,
    dataUrl: params.dataUrl,
    addedAt: new Date().toISOString(),
  };
  await putInStore('images', record);
  return { ok: true, record };
}

export async function saveTrainingRun(run: TrainingRunRecord): Promise<void> {
  await putInStore('trainingRuns', run);
}

export async function listTrainingRuns(): Promise<TrainingRunRecord[]> {
  const list = await getAllFromStore<TrainingRunRecord>('trainingRuns');
  return list.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
}

export async function saveModelVersion(model: ModelVersionRecord): Promise<void> {
  await putInStore('modelVersions', model);
}

export async function listModelVersions(): Promise<ModelVersionRecord[]> {
  const list = await getAllFromStore<ModelVersionRecord>('modelVersions');
  return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function saveMlInspectionResult(res: MlInspectionRecord): Promise<void> {
  await putInStore('inspectionResults', res);
}

export async function listMlInspectionResults(): Promise<MlInspectionRecord[]> {
  const list = await getAllFromStore<MlInspectionRecord>('inspectionResults');
  return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
