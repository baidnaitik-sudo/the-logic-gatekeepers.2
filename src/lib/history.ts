import type { DefectClass, InspectionStatus, SeverityLevel } from './detector';

export interface CompactDefect {
  cls: DefectClass;
  score: number;
  sev: SeverityLevel;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CompactRecord {
  id: string;
  name: string;
  ts: string;
  type: 'wafer' | 'component';
  width: number;
  height: number;
  size: number;
  sample: boolean;
  total: number;
  counts: Record<DefectClass, number>;
  severity: SeverityLevel;
  status: InspectionStatus;
  coverage: number;
  ms: number;
  yieldPct?: number;
  defects: CompactDefect[];
}

const HISTORY_KEY = 'waferiq_history_v1';
const GOLDEN_REF_KEY = 'waferiq_golden_ref_v1';
const MAX_RECORDS = 8;

let memoryHistory: CompactRecord[] = [];
let memoryGoldenRef: string | null = null;

export function isStorageAvailable(): boolean {
  try {
    const probe = '__waferiq_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function loadHistory(): CompactRecord[] {
  if (!isStorageAvailable()) return [...memoryHistory];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_RECORDS);
  } catch {
    return [...memoryHistory];
  }
}

export function saveHistory(records: CompactRecord[]): CompactRecord[] {
  const trimmed = records.slice(0, MAX_RECORDS);
  memoryHistory = trimmed;
  if (isStorageAvailable()) {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    } catch {
      // Fall back silently to memory store if quota exceeded or blocked
    }
  }
  return trimmed;
}

export function appendHistoryRecord(record: CompactRecord): CompactRecord[] {
  const existing = loadHistory().filter((r) => r.id !== record.id);
  return saveHistory([record, ...existing]);
}

export function clearHistoryStore(): CompactRecord[] {
  memoryHistory = [];
  if (isStorageAvailable()) {
    try {
      window.localStorage.removeItem(HISTORY_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}

export function loadCustomGoldenRef(): string | null {
  if (!isStorageAvailable()) return memoryGoldenRef;
  try {
    return window.localStorage.getItem(GOLDEN_REF_KEY);
  } catch {
    return memoryGoldenRef;
  }
}

export function saveCustomGoldenRef(dataUrl: string | null): boolean {
  memoryGoldenRef = dataUrl;
  if (!isStorageAvailable()) return false;
  try {
    if (dataUrl === null) {
      window.localStorage.removeItem(GOLDEN_REF_KEY);
    } else {
      window.localStorage.setItem(GOLDEN_REF_KEY, dataUrl);
    }
    return true;
  } catch {
    return false;
  }
}
