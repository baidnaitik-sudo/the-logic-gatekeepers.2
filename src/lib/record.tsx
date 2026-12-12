import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  analyse,
  computeOverallStatus,
  type DefectItem,
  type DetectorOptions,
  type DetectorOutput,
  type SensitivityMode,
  type SeverityLevel,
} from './detector';
import { compareToGolden, type GoldenResult } from './golden';
import {
  addNuisanceRule,
  appendHistoryRecord,
  clearHistoryStore,
  clearNuisanceRules,
  isStorageAvailable,
  loadCustomGoldenRef,
  loadHistory,
  loadNuisanceRules,
  loadSensitivity,
  removeNuisanceRule,
  saveCustomGoldenRef,
  saveHistory,
  saveSensitivity,
  type CompactRecord,
  type NuisanceRule,
} from './history';
import { classLabel, makeInspectionId } from './format';
import { getSampleDataUrl, getSampleSpec, renderSampleToCanvas, type SampleId } from './samples';
import { buildWaferMap, type WaferMapResult } from './wafermap';

export interface ExcludedEntry {
  defect: DefectItem;
  ruleId: string;
}

export interface InspectionRecord {
  id: string;
  name: string;
  ts: string;
  type: 'wafer' | 'component';
  width: number;
  height: number;
  size: number;
  sample: boolean;
  umPerPixel?: number;
  sourceUrl: string;
  result: DetectorOutput;
  excludedDefects: ExcludedEntry[];
  annotated: string;
  crops: Record<number, string>;
  map?: WaferMapResult;
  golden?: GoldenResult;
}

export function severityColor(sev: SeverityLevel): string {
  switch (sev) {
    case 'high':
      return '#EF4444';
    case 'medium':
      return '#F59E0B';
    default:
      return '#00D9FF';
  }
}

export function computeDefectRegionCoords(
  d: DefectItem,
  result: Pick<DetectorOutput, 'width' | 'height' | 'region'>
): { xPct: number; yPct: number; areaBucket: number; elongBucket: number } {
  let xPct = d.centroid.x / Math.max(1, result.width);
  let yPct = d.centroid.y / Math.max(1, result.height);
  if (
    result.region.type === 'wafer' &&
    result.region.cx !== undefined &&
    result.region.cy !== undefined &&
    result.region.r !== undefined &&
    result.region.r > 0
  ) {
    const dim = result.region.r * 2;
    xPct = (d.centroid.x - (result.region.cx - result.region.r)) / dim;
    yPct = (d.centroid.y - (result.region.cy - result.region.r)) / dim;
  }
  return {
    xPct,
    yPct,
    areaBucket: Math.floor(Math.log2(Math.max(1, d.area))),
    elongBucket: Math.floor(d.elongation),
  };
}

export function findMatchingNuisanceRule(
  d: DefectItem,
  result: Pick<DetectorOutput, 'width' | 'height' | 'region'>,
  rules: NuisanceRule[]
): NuisanceRule | null {
  const { xPct, yPct, areaBucket } = computeDefectRegionCoords(d, result);
  for (const r of rules) {
    if (r.cls !== d.cls) continue;
    if (r.areaBucket !== areaBucket) continue;
    if (Math.hypot(xPct - r.xPct, yPct - r.yPct) <= 0.015) {
      return r;
    }
  }
  return null;
}

export function applyNuisanceRules(
  rawResult: DetectorOutput,
  rules: NuisanceRule[]
): { result: DetectorOutput; excludedDefects: ExcludedEntry[] } {
  if (rules.length === 0 || rawResult.defects.length === 0) {
    return { result: rawResult, excludedDefects: [] };
  }
  const active: DefectItem[] = [];
  const excludedDefects: ExcludedEntry[] = [];

  for (const d of rawResult.defects) {
    const matched = findMatchingNuisanceRule(d, rawResult, rules);
    if (matched) {
      const nextFlags = Array.from(new Set([...(d.flags ?? []), 'user-excluded' as const]));
      excludedDefects.push({
        defect: { ...d, excluded: true, flags: nextFlags },
        ruleId: matched.id,
      });
    } else {
      active.push(d);
    }
  }

  if (excludedDefects.length === 0) {
    return { result: rawResult, excludedDefects: [] };
  }

  const summary = computeOverallStatus(active);
  return {
    result: {
      ...rawResult,
      defects: active,
      counts: summary.counts,
      total: summary.total,
      totalCoverage: summary.totalCoverage,
      severity: summary.severity,
      status: summary.status,
      suppression: {
        ...rawResult.suppression,
        userExcluded: excludedDefects.length,
      },
    },
    excludedDefects,
  };
}

export function renderAnnotatedDataUrl(
  workingCanvas: HTMLCanvasElement,
  result: DetectorOutput
): string {
  const out = document.createElement('canvas');
  out.width = result.width;
  out.height = result.height;
  const ctx = out.getContext('2d');
  if (!ctx) return '';

  ctx.drawImage(workingCanvas, 0, 0, result.width, result.height);

  if (
    result.region.type === 'wafer' &&
    result.region.cx !== undefined &&
    result.region.cy !== undefined &&
    result.region.r !== undefined
  ) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(result.region.cx, result.region.cy, 0.9 * result.region.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  result.defects.forEach((d: DefectItem, idx: number) => {
    const color = severityColor(d.severity);
    const pad = 4;
    const x = Math.max(0, d.bbox.x - pad);
    const y = Math.max(0, d.bbox.y - pad);
    const w = Math.min(result.width - x, d.bbox.w + pad * 2);
    const h = Math.min(result.height - y, d.bbox.h + pad * 2);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    const label = `#${idx + 1} ${classLabel(d.cls)} ${d.score}`;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
    const textW = ctx.measureText(label).width;
    const tagH = 18;
    const tagY = y >= tagH + 2 ? y - tagH - 2 : y + h + 2;
    ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
    ctx.fillRect(x, tagY, textW + 10, tagH);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, tagY, textW + 10, tagH);
    ctx.fillStyle = '#EAF2FF';
    ctx.fillText(label, x + 5, tagY + 13);
    ctx.restore();
  });

  return out.toDataURL('image/jpeg', 0.9);
}

export function extractFindingCrops(
  workingCanvas: HTMLCanvasElement,
  result: DetectorOutput
): Record<number, string> {
  const crops: Record<number, string> = {};
  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = 160;
  cropCanvas.height = 160;
  const cctx = cropCanvas.getContext('2d');
  if (!cctx) return crops;

  result.defects.forEach((d, idx) => {
    const pad = Math.max(18, Math.round(Math.max(d.bbox.w, d.bbox.h) * 0.45));
    const sx = Math.max(0, d.bbox.x - pad);
    const sy = Math.max(0, d.bbox.y - pad);
    const ex = Math.min(result.width, d.bbox.x + d.bbox.w + pad);
    const ey = Math.min(result.height, d.bbox.y + d.bbox.h + pad);
    const sw = Math.max(8, ex - sx);
    const sh = Math.max(8, ey - sy);

    cctx.fillStyle = '#070B14';
    cctx.fillRect(0, 0, 160, 160);
    cctx.drawImage(workingCanvas, sx, sy, sw, sh, 0, 0, 160, 160);
    crops[idx] = cropCanvas.toDataURL('image/jpeg', 0.88);
  });

  return crops;
}

export function toCompactRecord(rec: InspectionRecord): CompactRecord {
  return {
    id: rec.id,
    name: rec.name,
    ts: rec.ts,
    type: rec.type,
    width: rec.width,
    height: rec.height,
    size: rec.size,
    sample: rec.sample,
    total: rec.result.total,
    counts: { ...rec.result.counts },
    severity: rec.result.severity,
    status: rec.result.status,
    coverage: Number(rec.result.totalCoverage.toFixed(3)),
    ms: Math.round(rec.result.timing.total),
    yieldPct: rec.map?.hasWafer ? rec.map.yieldPct : undefined,
    userExcluded: rec.excludedDefects.length,
    defects: rec.result.defects.map((d) => ({
      cls: d.cls,
      score: d.score,
      sev: d.severity,
      x: d.bbox.x,
      y: d.bbox.y,
      w: d.bbox.w,
      h: d.bbox.h,
    })),
  };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode image'));
    img.src = src;
  });
}

export function canvasToWorkingCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  maxDim = 1000
): { canvas: HTMLCanvasElement; imageData: ImageData; origW: number; origH: number } {
  const origW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const origH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const largest = Math.max(origW, origH);
  const scale = largest > maxDim ? maxDim / largest : 1;
  const w = Math.max(1, Math.round(origW * scale));
  const h = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  ctx.drawImage(source, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  return { canvas, imageData, origW, origH };
}

interface RecordContextValue {
  current: InspectionRecord | null;
  sessionRecords: InspectionRecord[];
  history: CompactRecord[];
  storageAvailable: boolean;
  customGoldenRefUrl: string | null;
  activeGoldenRefUrl: string;
  sensitivity: SensitivityMode;
  nuisanceRules: NuisanceRule[];
  setSensitivityMode: (mode: SensitivityMode) => Promise<void>;
  markNotADefect: (defectIdx: number) => Promise<string | null>;
  restoreExcludedDefect: (ruleId: string) => Promise<void>;
  setCurrentById: (id: string) => void;
  inspectImageSource: (params: {
    sourceUrl: string;
    name: string;
    size: number;
    type: 'wafer' | 'component';
    sample: boolean;
    umPerPixel?: number;
    options?: DetectorOptions;
    customId?: string;
    customTs?: string;
  }) => Promise<InspectionRecord>;
  reanalyseCurrent: (options: DetectorOptions) => Promise<InspectionRecord | null>;
  rerunGoldenOnCurrent: (sigmaFactor?: number) => Promise<GoldenResult | null>;
  setGoldenReference: (dataUrl: string | null) => Promise<void>;
  clearHistory: () => void;
  resetDemo: () => Promise<void>;
}

const RecordContext = createContext<RecordContextValue | null>(null);

async function buildSeededDemoRecords(
  mode: SensitivityMode,
  rules: NuisanceRule[]
): Promise<InspectionRecord[]> {
  const specs: { sampleId: SampleId; daysAgo: number; idSuffix: string }[] = [
    { sampleId: 'golden-ref', daysAgo: 9, idSuffix: 'DM01' },
    { sampleId: 'test-wafer-02', daysAgo: 4, idSuffix: 'DM02' },
    { sampleId: 'test-wafer-01', daysAgo: 1, idSuffix: 'DM03' },
  ];

  const refCanvas = renderSampleToCanvas('golden-ref', 1000);
  const refCtx = refCanvas.getContext('2d');
  const refData = refCtx ? refCtx.getImageData(0, 0, refCanvas.width, refCanvas.height) : null;

  const out: InspectionRecord[] = [];
  const now = Date.now();

  for (const item of specs) {
    const spec = getSampleSpec(item.sampleId);
    const sourceUrl = getSampleDataUrl(item.sampleId);
    const working = renderSampleToCanvas(item.sampleId, 1000);
    const ctx = working.getContext('2d');
    if (!ctx) continue;
    const imgData = ctx.getImageData(0, 0, working.width, working.height);
    const rawResult = analyse(
      { data: imgData.data, width: working.width, height: working.height },
      { sensitivity: mode }
    );
    const { result, excludedDefects } = applyNuisanceRules(rawResult, rules);
    const annotated = renderAnnotatedDataUrl(working, result);
    const crops = extractFindingCrops(working, result);
    const map = buildWaferMap(result, 24);
    const golden = refData
      ? compareToGolden(
          { data: imgData.data, width: working.width, height: working.height },
          { data: refData.data, width: refCanvas.width, height: refCanvas.height }
        )
      : undefined;

    const ts = new Date(now - item.daysAgo * 86400_000).toISOString();
    const d = new Date(ts);
    const yy = String(d.getUTCFullYear()).slice(-2);
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');

    out.push({
      id: `WQ-${yy}${mm}${dd}-${item.idSuffix}`,
      name: spec.name,
      ts,
      type: spec.type,
      width: result.width,
      height: result.height,
      size: Math.round(sourceUrl.length * 0.75),
      sample: true,
      sourceUrl,
      result,
      excludedDefects,
      annotated,
      crops,
      map,
      golden,
    });
  }

  return out.reverse();
}

export const RecordProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [storageAvailable] = useState<boolean>(() => isStorageAvailable());
  const [history, setHistory] = useState<CompactRecord[]>(() => loadHistory());
  const [sessionRecords, setSessionRecords] = useState<InspectionRecord[]>([]);
  const [current, setCurrent] = useState<InspectionRecord | null>(null);
  const [customGoldenRefUrl, setCustomGoldenRefUrl] = useState<string | null>(() => loadCustomGoldenRef());
  const [sensitivity, setSensitivityState] = useState<SensitivityMode>(() => loadSensitivity());
  const [nuisanceRules, setNuisanceRules] = useState<NuisanceRule[]>(() => loadNuisanceRules());

  const activeGoldenRefUrl = customGoldenRefUrl ?? getSampleDataUrl('golden-ref');

  const seedInitial = useCallback(
    async (forceReset: boolean, modeOverride?: SensitivityMode, rulesOverride?: NuisanceRule[]) => {
      const existing = forceReset ? [] : loadHistory();
      const activeMode = modeOverride ?? loadSensitivity();
      const activeRules = rulesOverride ?? loadNuisanceRules();
      const seeded = await buildSeededDemoRecords(activeMode, activeRules);
      setSessionRecords(seeded);
      setCurrent(seeded[0] ?? null);

      if (forceReset || existing.length === 0) {
        const compact = seeded.map(toCompactRecord);
        setHistory(saveHistory(compact));
      }
    },
    []
  );

  useEffect(() => {
    void seedInitial(false);
  }, [seedInitial]);

  const computeGoldenAgainstUrl = useCallback(
    async (
      imgData: { data: Uint8ClampedArray; width: number; height: number },
      refUrl: string,
      sigmaFactor = 4.0
    ): Promise<GoldenResult | undefined> => {
      try {
        const refImg = await loadImageElement(refUrl);
        const refWorking = canvasToWorkingCanvas(refImg, 1000);
        return compareToGolden(
          imgData,
          {
            data: refWorking.imageData.data,
            width: refWorking.imageData.width,
            height: refWorking.imageData.height,
          },
          sigmaFactor
        );
      } catch {
        return undefined;
      }
    },
    []
  );

  const inspectImageSource = useCallback(
    async (params: {
      sourceUrl: string;
      name: string;
      size: number;
      type: 'wafer' | 'component';
      sample: boolean;
      umPerPixel?: number;
      options?: DetectorOptions;
      customId?: string;
      customTs?: string;
    }): Promise<InspectionRecord> => {
      const img = await loadImageElement(params.sourceUrl);
      const { canvas, imageData } = canvasToWorkingCanvas(img, 1000);
      const input = { data: imageData.data, width: imageData.width, height: imageData.height };
      const rawResult = analyse(input, { sensitivity, ...params.options });
      const activeRules = loadNuisanceRules();
      const { result, excludedDefects } = applyNuisanceRules(rawResult, activeRules);
      const annotated = renderAnnotatedDataUrl(canvas, result);
      const crops = extractFindingCrops(canvas, result);
      const map = buildWaferMap(result, 24);
      const golden = await computeGoldenAgainstUrl(input, activeGoldenRefUrl);

      const rec: InspectionRecord = {
        id: params.customId ?? makeInspectionId(),
        name: params.name,
        ts: params.customTs ?? new Date().toISOString(),
        type: params.type,
        width: result.width,
        height: result.height,
        size: params.size,
        sample: params.sample,
        umPerPixel: params.umPerPixel,
        sourceUrl: params.sourceUrl,
        result,
        excludedDefects,
        annotated,
        crops,
        map,
        golden,
      };

      setCurrent(rec);
      setSessionRecords((prev) => [rec, ...prev.filter((r) => r.id !== rec.id)]);
      setHistory(appendHistoryRecord(toCompactRecord(rec)));
      return rec;
    },
    [activeGoldenRefUrl, computeGoldenAgainstUrl, sensitivity]
  );

  const reanalyseCurrent = useCallback(
    async (options: DetectorOptions): Promise<InspectionRecord | null> => {
      if (!current) return null;
      return inspectImageSource({
        sourceUrl: current.sourceUrl,
        name: current.name,
        size: current.size,
        type: current.type,
        sample: current.sample,
        options,
        customId: current.id,
        customTs: current.ts,
      });
    },
    [current, inspectImageSource]
  );

  const setSensitivityMode = useCallback(
    async (mode: SensitivityMode): Promise<void> => {
      saveSensitivity(mode);
      setSensitivityState(mode);
      if (current) {
        await inspectImageSource({
          sourceUrl: current.sourceUrl,
          name: current.name,
          size: current.size,
          type: current.type,
          sample: current.sample,
          options: { sensitivity: mode },
          customId: current.id,
          customTs: current.ts,
        });
      }
    },
    [current, inspectImageSource]
  );

  const rebuildRecordAfterExclusionChange = useCallback(
    async (baseRec: InspectionRecord, nextRules: NuisanceRule[]) => {
      const img = await loadImageElement(baseRec.sourceUrl);
      const { canvas, imageData } = canvasToWorkingCanvas(img, 1000);
      const rawResult = analyse(
        { data: imageData.data, width: imageData.width, height: imageData.height },
        { sensitivity: baseRec.result.sensitivity ?? sensitivity }
      );
      const { result, excludedDefects } = applyNuisanceRules(rawResult, nextRules);
      const annotated = renderAnnotatedDataUrl(canvas, result);
      const crops = extractFindingCrops(canvas, result);
      const map = buildWaferMap(result, 24);

      const updated: InspectionRecord = {
        ...baseRec,
        result,
        excludedDefects,
        annotated,
        crops,
        map,
      };
      setCurrent(updated);
      setSessionRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setHistory(appendHistoryRecord(toCompactRecord(updated)));
    },
    [sensitivity]
  );

  const markNotADefect = useCallback(
    async (defectIdx: number): Promise<string | null> => {
      if (!current) return null;
      const target = current.result.defects[defectIdx];
      if (!target) return null;

      const coords = computeDefectRegionCoords(target, current.result);
      const ruleId = `NR-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const rule: NuisanceRule = {
        id: ruleId,
        cls: target.cls,
        ...coords,
      };

      const nextRules = addNuisanceRule(rule);
      setNuisanceRules(nextRules);
      await rebuildRecordAfterExclusionChange(current, nextRules);
      return ruleId;
    },
    [current, rebuildRecordAfterExclusionChange]
  );

  const restoreExcludedDefect = useCallback(
    async (ruleId: string): Promise<void> => {
      const nextRules = removeNuisanceRule(ruleId);
      setNuisanceRules(nextRules);
      if (current) {
        await rebuildRecordAfterExclusionChange(current, nextRules);
      }
    },
    [current, rebuildRecordAfterExclusionChange]
  );

  const rerunGoldenOnCurrent = useCallback(
    async (sigmaFactor = 4.0): Promise<GoldenResult | null> => {
      if (!current) return null;
      const img = await loadImageElement(current.sourceUrl);
      const { imageData } = canvasToWorkingCanvas(img, 1000);
      const golden = await computeGoldenAgainstUrl(
        { data: imageData.data, width: imageData.width, height: imageData.height },
        activeGoldenRefUrl,
        sigmaFactor
      );
      if (!golden) return null;
      const updated = { ...current, golden };
      setCurrent(updated);
      setSessionRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      return golden;
    },
    [activeGoldenRefUrl, computeGoldenAgainstUrl, current]
  );

  const setGoldenReference = useCallback(
    async (dataUrl: string | null): Promise<void> => {
      saveCustomGoldenRef(dataUrl);
      setCustomGoldenRefUrl(dataUrl);
      const nextUrl = dataUrl ?? getSampleDataUrl('golden-ref');
      if (current) {
        const img = await loadImageElement(current.sourceUrl);
        const { imageData } = canvasToWorkingCanvas(img, 1000);
        const golden = await computeGoldenAgainstUrl(
          { data: imageData.data, width: imageData.width, height: imageData.height },
          nextUrl
        );
        if (golden) {
          const updated = { ...current, golden };
          setCurrent(updated);
          setSessionRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        }
      }
    },
    [computeGoldenAgainstUrl, current]
  );

  const setCurrentById = useCallback(
    (id: string) => {
      const found = sessionRecords.find((r) => r.id === id);
      if (found) setCurrent(found);
    },
    [sessionRecords]
  );

  const clearHistory = useCallback(() => {
    setHistory(clearHistoryStore());
    setSessionRecords([]);
    setCurrent(null);
  }, []);

  const resetDemo = useCallback(async () => {
    clearHistoryStore();
    saveCustomGoldenRef(null);
    setCustomGoldenRefUrl(null);
    saveSensitivity('balanced');
    setSensitivityState('balanced');
    const clearedRules = clearNuisanceRules();
    setNuisanceRules(clearedRules);
    setCurrent(null);
    setSessionRecords([]);
    await seedInitial(true, 'balanced', clearedRules);
  }, [seedInitial]);

  return (
    <RecordContext.Provider
      value={{
        current,
        sessionRecords,
        history,
        storageAvailable,
        customGoldenRefUrl,
        activeGoldenRefUrl,
        sensitivity,
        nuisanceRules,
        setSensitivityMode,
        markNotADefect,
        restoreExcludedDefect,
        setCurrentById,
        inspectImageSource,
        reanalyseCurrent,
        rerunGoldenOnCurrent,
        setGoldenReference,
        clearHistory,
        resetDemo,
      }}
    >
      {children}
    </RecordContext.Provider>
  );
};

export function useRecord(): RecordContextValue {
  const ctx = useContext(RecordContext);
  if (!ctx) throw new Error('useRecord must be used within RecordProvider');
  return ctx;
}
