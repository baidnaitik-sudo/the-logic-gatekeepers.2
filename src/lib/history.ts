import type { DefectClass, InspectionStatus, SensitivityMode, SeverityLevel } from './detector';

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
  userExcluded?: number;
  defects: CompactDefect[];
}

export interface NuisanceRule {
  id: string;
  cls: DefectClass;
  xPct: number;
  yPct: number;
  areaBucket: number;
  elongBucket: number;
}

const HISTORY_KEY = 'waferiq_history_v1';
const GOLDEN_REF_KEY = 'waferiq_golden_ref_v1';
const SENSITIVITY_KEY = 'waferiq_sensitivity_v1';
const NUISANCE_KEY = 'waferiq_nuisance_rules_v1';
const MAX_RECORDS = 8;
const MAX_RULES = 200;

let memoryHistory: CompactRecord[] = [];
let memoryGoldenRef: string | null = null;
let memorySensitivity: SensitivityMode = 'balanced';
let memoryRules: NuisanceRule[] = [];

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
      // Fall back silently to memory store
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

export function loadSensitivity(): SensitivityMode {
  if (!isStorageAvailable()) return memorySensitivity;
  try {
    const val = window.localStorage.getItem(SENSITIVITY_KEY);
    if (val === 'strict' || val === 'balanced' || val === 'sensitive') return val;
    return 'balanced';
  } catch {
    return memorySensitivity;
  }
}

export function saveSensitivity(mode: SensitivityMode): void {
  memorySensitivity = mode;
  if (!isStorageAvailable()) return;
  try {
    window.localStorage.setItem(SENSITIVITY_KEY, mode);
  } catch {
    // ignore
  }
}

export function loadNuisanceRules(): NuisanceRule[] {
  if (!isStorageAvailable()) return [...memoryRules];
  try {
    const raw = window.localStorage.getItem(NUISANCE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(-MAX_RULES);
  } catch {
    return [...memoryRules];
  }
}

export function saveNuisanceRules(rules: NuisanceRule[]): NuisanceRule[] {
  const capped = rules.slice(-MAX_RULES);
  memoryRules = capped;
  if (isStorageAvailable()) {
    try {
      window.localStorage.setItem(NUISANCE_KEY, JSON.stringify(capped));
    } catch {
      // ignore
    }
  }
  return capped;
}

export function addNuisanceRule(rule: NuisanceRule): NuisanceRule[] {
  const current = loadNuisanceRules().filter((r) => r.id !== rule.id);
  return saveNuisanceRules([...current, rule]);
}

export function removeNuisanceRule(ruleId: string): NuisanceRule[] {
  const current = loadNuisanceRules().filter((r) => r.id !== ruleId);
  return saveNuisanceRules(current);
}

export function clearNuisanceRules(): NuisanceRule[] {
  memoryRules = [];
  if (isStorageAvailable()) {
    try {
      window.localStorage.removeItem(NUISANCE_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}
