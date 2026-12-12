import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Box, CheckCircle2, FileText, Play, RefreshCw, Upload, Wrench } from 'lucide-react';
import { DemoBadge, StatusBadge } from '../components/Badge';
import { DefectList } from '../components/DefectList';
import { Kpi } from '../components/Kpi';
import { Viewer, type ViewerMode } from '../components/Viewer';
import { formatBytes, formatMs, formatPercent } from '../lib/format';
import { useRecord } from '../lib/record';
import { getSampleDataUrl, getSampleSpec, SAMPLE_SPECS, type SampleId } from '../lib/samples';

interface SessionQueueItem {
  key: string;
  name: string;
  size: number;
  type: 'wafer' | 'component';
  sourceUrl: string;
  sample: boolean;
}

const STAGES = [
  'Preprocessing',
  'Feature extraction',
  'Defect detection',
  'Classification',
  'Results generation',
];

const MAX_BYTES = 12 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png']);

export const Studio: React.FC = () => {
  const { current, inspectImageSource } = useRecord();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [queue, setQueue] = useState<SessionQueueItem[]>([]);
  const [activeItem, setActiveItem] = useState<SessionQueueItem | null>(null);
  const [inspectionType, setInspectionType] = useState<'wafer' | 'component'>('wafer');
  const [detectorMode] = useState<'cv-v1'>('cv-v1');

  const [zThreshold, setZThreshold] = useState<number>(4.2);
  const [closeRadius, setCloseRadius] = useState<number>(3);
  const [minAreaFactor, setMinAreaFactor] = useState<number>(0.00004);

  const [viewerMode, setViewerMode] = useState<ViewerMode>('detection');
  const [selectedDefectIdx, setSelectedDefectIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [running, setRunning] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [slowRun, setSlowRun] = useState(false);

  // Sync initial active item from seeded/current record
  useEffect(() => {
    if (!activeItem && current) {
      const item: SessionQueueItem = {
        key: `${current.id}-${current.name}`,
        name: current.name,
        size: current.size,
        type: current.type,
        sourceUrl: current.sourceUrl,
        sample: current.sample,
      };
      setActiveItem(item);
      setInspectionType(current.type);
      setQueue((prev) => (prev.length === 0 ? [item] : prev));
    }
  }, [activeItem, current]);

  const pushToQueue = useCallback((item: SessionQueueItem) => {
    setQueue((prev) => {
      const filtered = prev.filter((q) => q.key !== item.key);
      return [item, ...filtered].slice(0, 6);
    });
    setActiveItem(item);
    setInspectionType(item.type);
    setSelectedDefectIdx(null);
    setErrorMsg(null);
  }, []);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const file = files[0];
      const extOk = /\.(jpe?g|png)$/i.test(file.name);
      if (!ALLOWED_MIME.has(file.type) && !extOk) {
        setErrorMsg(
          `File "${file.name}" cannot be inspected because its type (${file.type || 'unknown'}) is not supported. Upload a JPG, JPEG, or PNG image.`
        );
        return;
      }
      if (file.size > MAX_BYTES) {
        setErrorMsg(
          `File "${file.name}" (${formatBytes(file.size)}) exceeds the 12 MB limit. Compress or downscale the capture below 12 MB and try again.`
        );
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        if (!result) {
          setErrorMsg(`Could not read "${file.name}". Verify the file is a valid image and retry.`);
          return;
        }
        pushToQueue({
          key: `${file.name}-${file.size}-${Date.now()}`,
          name: file.name,
          size: file.size,
          type: inspectionType,
          sourceUrl: result,
          sample: false,
        });
      };
      reader.onerror = () => {
        setErrorMsg(`Failed to read "${file.name}" from disk. Try selecting the file again.`);
      };
      reader.readAsDataURL(file);
    },
    [inspectionType, pushToQueue]
  );

  const loadSample = (sampleId: SampleId) => {
    const spec = getSampleSpec(sampleId);
    const dataUrl = getSampleDataUrl(sampleId);
    pushToQueue({
      key: `sample-${sampleId}`,
      name: spec.name,
      size: Math.round(dataUrl.length * 0.75),
      type: spec.type,
      sourceUrl: dataUrl,
      sample: true,
    });
  };

  const runInspection = async (overrideZ?: number) => {
    if (!activeItem) {
      setErrorMsg('No image selected. Upload a JPG/PNG capture or load a bundled sample first.');
      return;
    }
    setErrorMsg(null);
    setRunning(true);
    setSlowRun(false);
    setStageIdx(0);
    setProgressPct(18);
    setSelectedDefectIdx(null);

    const slowTimer = window.setTimeout(() => setSlowRun(true), 1500);
    try {
      const zVal = overrideZ ?? zThreshold;
      for (let i = 0; i < STAGES.length - 1; i++) {
        setStageIdx(i);
        setProgressPct(20 + i * 18);
        await new Promise((r) => setTimeout(r, 45));
      }
      setStageIdx(4);
      setProgressPct(92);

      await inspectImageSource({
        sourceUrl: activeItem.sourceUrl,
        name: activeItem.name,
        size: activeItem.size,
        type: inspectionType,
        sample: activeItem.sample,
        options: {
          zThreshold: zVal,
          closeRadius,
          minAreaFactor,
          maxDefects: 6,
        },
      });
      setProgressPct(100);
      setViewerMode('detection');
    } catch {
      setErrorMsg(
        'This image cannot be analysed here. Ensure the file is an uncorrupted JPG/PNG and that 2D canvas pixel readback is permitted by the browser.'
      );
    } finally {
      window.clearTimeout(slowTimer);
      setTimeout(() => setRunning(false), 120);
    }
  };

  const matchesCurrent = current && activeItem && current.sourceUrl === activeItem.sourceUrl;
  const activeResult = matchesCurrent ? current.result : null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">AI Inspection Studio</div>
          <h1 className="text-2xl font-semibold text-[#EAF2FF]">Surface Defect Workstation</h1>
        </div>
        {current && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-[#9FB0C9]">Active ID: {current.id}</span>
            {current.sample && <DemoBadge label="Demo sample" />}
            <StatusBadge status={current.result.status} />
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 flex items-start gap-3 text-sm text-[#FCA5A5]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#EF4444]" />
          <div>{errorMsg}</div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Controls */}
        <div className="lg:col-span-4 space-y-4">
          <div className="panel p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="eyebrow">1. Capture Input</span>
              <span className="font-mono text-[11px] text-[#6B7D99]">JPG / PNG ≤ 12 MB</span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFiles(e.dataTransfer.files);
              }}
              className={`rounded-xl border border-dashed p-5 text-center transition ${
                dragOver
                  ? 'border-[#00D9FF] bg-[#00D9FF]/10'
                  : 'border-white/15 bg-white/[0.02] hover:border-white/25'
              }`}
            >
              <Upload className="mx-auto h-6 w-6 text-[#00D9FF]" />
              <p className="mt-2 text-xs text-[#EAF2FF]">Drag and drop wafer or chip capture</p>
              <p className="mt-0.5 text-[11px] text-[#6B7D99]">Downscaled to max 1000 px on inspection</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                className="hidden"
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary mt-3 text-xs"
              >
                {activeItem ? 'Replace image' : 'Browse file'}
              </button>
            </div>

            <div>
              <div className="eyebrow mb-2">Bundled Samples (Offline)</div>
              <div className="grid grid-cols-2 gap-1.5">
                {SAMPLE_SPECS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => loadSample(s.id)}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                      activeItem?.key === `sample-${s.id}`
                        ? 'border-[#00D9FF]/60 bg-[#00D9FF]/12 text-[#EAF2FF]'
                        : 'border-white/10 bg-white/[0.03] text-[#9FB0C9] hover:text-[#EAF2FF]'
                    }`}
                  >
                    <div className="font-medium truncate">{s.shortLabel}</div>
                    <div className="font-mono text-[10px] text-[#6B7D99]">{s.type}</div>
                  </button>
                ))}
              </div>
            </div>

            {queue.length > 0 && (
              <div>
                <div className="eyebrow mb-2">Session Queue ({queue.length}/6)</div>
                <div className="flex flex-wrap gap-2">
                  {queue.map((item) => {
                    const selected = activeItem?.key === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveItem(item);
                          setInspectionType(item.type);
                          setSelectedDefectIdx(null);
                        }}
                        className={`flex items-center gap-2 rounded-lg border p-1.5 text-left transition ${
                          selected
                            ? 'border-[#00D9FF] bg-[#00D9FF]/10'
                            : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                        }`}
                        title={item.name}
                      >
                        <img
                          src={item.sourceUrl}
                          alt={item.name}
                          className="h-9 w-9 rounded object-cover border border-white/10"
                        />
                        <div className="max-w-[100px]">
                          <div className="truncate text-[11px] font-medium text-[#EAF2FF]">{item.name}</div>
                          <div className="font-mono text-[10px] text-[#6B7D99]">{formatBytes(item.size)}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="panel p-4 space-y-4">
            <div className="eyebrow">2. Inspection Parameters</div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#9FB0C9]" htmlFor="insp-type">
                Inspection type
              </label>
              <select
                id="insp-type"
                value={inspectionType}
                onChange={(e) => setInspectionType(e.target.value as 'wafer' | 'component')}
                className="w-full rounded-lg border border-white/15 bg-[#0D1422] px-3 py-2 text-xs text-[#EAF2FF]"
              >
                <option value="wafer">Semiconductor wafer</option>
                <option value="component">Electronic component</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-[#9FB0C9]" htmlFor="det-mode">
                Detection mode
              </label>
              <select
                id="det-mode"
                value={detectorMode}
                disabled
                title="Only the classical CV surface detector is active in this build; a trained surface model can be plugged behind the same analyse() contract."
                className="w-full rounded-lg border border-white/10 bg-[#0D1422] px-3 py-2 text-xs text-[#9FB0C9] opacity-80"
              >
                <option value="cv-v1">Classical CV v1.0 (Adaptive residual)</option>
              </select>
              <p className="text-[11px] text-[#6B7D99]">
                Single classical CV detector in this build (no trained surface weights).
              </p>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#9FB0C9]">Z-threshold</span>
                  <span className="font-mono text-[#00D9FF]">{zThreshold.toFixed(1)}σ</span>
                </div>
                <input
                  type="range"
                  min={2.6}
                  max={6.5}
                  step={0.1}
                  value={zThreshold}
                  onChange={(e) => setZThreshold(Number(e.target.value))}
                  className="w-full accent-[#00D9FF]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#9FB0C9] mb-1" htmlFor="close-rad">
                    Close radius (px)
                  </label>
                  <input
                    id="close-rad"
                    type="number"
                    min={1}
                    max={6}
                    value={closeRadius}
                    onChange={(e) => setCloseRadius(Math.max(1, Math.min(6, Number(e.target.value) || 3)))}
                    className="w-full rounded-lg border border-white/15 bg-[#0D1422] px-2.5 py-1.5 font-mono text-xs text-[#EAF2FF]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#9FB0C9] mb-1" htmlFor="min-area">
                    Min area factor
                  </label>
                  <select
                    id="min-area"
                    value={minAreaFactor}
                    onChange={(e) => setMinAreaFactor(Number(e.target.value))}
                    className="w-full rounded-lg border border-white/15 bg-[#0D1422] px-2 py-1.5 font-mono text-xs text-[#EAF2FF]"
                  >
                    <option value={0.00002}>0.00002</option>
                    <option value={0.00004}>0.00004 (default)</option>
                    <option value={0.0001}>0.00010</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void runInspection()}
              disabled={!activeItem || running}
              className="btn-primary w-full"
            >
              {running ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              <span>{running ? 'Running inspection...' : 'Start inspection'}</span>
            </button>

            {(running || slowRun) && (
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#0D1422] p-3">
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-[#00D9FF]">{STAGES[stageIdx]}</span>
                  <span className="text-[#9FB0C9]">{progressPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#00D9FF] transition-all"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <ul className="space-y-1 pt-1">
                  {STAGES.map((s, idx) => (
                    <li
                      key={s}
                      className={`flex items-center gap-2 font-mono text-[11px] ${
                        idx < stageIdx
                          ? 'text-[#34D399]'
                          : idx === stageIdx
                          ? 'text-[#EAF2FF]'
                          : 'text-[#6B7D99]'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Center + Right: Viewer & Results */}
        <div className="lg:col-span-8 space-y-4">
          <Viewer
            sourceUrl={activeItem?.sourceUrl ?? null}
            result={activeResult}
            mode={viewerMode}
            onModeChange={setViewerMode}
            selectedDefectIdx={selectedDefectIdx}
          />

          {activeResult ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Kpi label="Total findings" value={activeResult.total} accent="cyan" />
                <Kpi
                  label="Status"
                  value={activeResult.status.toUpperCase()}
                  accent={
                    activeResult.status === 'critical'
                      ? 'critical'
                      : activeResult.status === 'review'
                      ? 'warning'
                      : 'success'
                  }
                />
                <Kpi
                  label="Area flagged"
                  value={formatPercent(activeResult.totalCoverage, 3)}
                  accent="violet"
                />
                <Kpi
                  label="Analysis time"
                  value={formatMs(activeResult.timing.total)}
                  sub={`Lattice skipped: ${activeResult.skippedStructural}`}
                />
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5 text-xs text-[#9FB0C9]">
                Image classification does not establish the electrical or functional condition of a chip, and a
                clean result is not a certified pass. No accuracy figure is claimed.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-7 panel p-4">
                  <DefectList
                    defects={activeResult.defects}
                    selectedIdx={selectedDefectIdx}
                    onSelect={(idx) => {
                      setSelectedDefectIdx(idx);
                      setViewerMode('detection');
                    }}
                  />
                </div>

                <div className="md:col-span-5 space-y-4">
                  <div className="panel p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="eyebrow">Capture Quality</span>
                      <span className="font-mono text-xs text-[#00D9FF]">{activeResult.quality.verdict}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                      <div className="rounded-lg bg-white/[0.03] p-2.5">
                        <div className="text-[10px] text-[#6B7D99]">BRIGHTNESS</div>
                        <div className="mt-1 text-[#EAF2FF]">{activeResult.quality.brightness}</div>
                      </div>
                      <div className="rounded-lg bg-white/[0.03] p-2.5">
                        <div className="text-[10px] text-[#6B7D99]">CONTRAST</div>
                        <div className="mt-1 text-[#EAF2FF]">{activeResult.quality.contrast}</div>
                      </div>
                      <div className="rounded-lg bg-white/[0.03] p-2.5">
                        <div className="text-[10px] text-[#6B7D99]">FOCUS</div>
                        <div className="mt-1 text-[#EAF2FF]">{activeResult.quality.sharpness}</div>
                      </div>
                    </div>
                    <div className="font-mono text-[11px] text-[#6B7D99]">
                      Stages: pre {activeResult.timing.preprocess}ms · det {activeResult.timing.detect}ms · cls{' '}
                      {activeResult.timing.classify}ms · hm {activeResult.timing.heatmap}ms
                    </div>
                  </div>

                  {current && (
                    <div className="panel p-4 space-y-2.5">
                      <div className="eyebrow">Follow This Inspection</div>
                      <div className="grid grid-cols-2 gap-2">
                        <Link to={`/report/${current.id}`} className="btn-secondary text-xs">
                          <FileText className="h-3.5 w-3.5" />
                          <span>Inspection report</span>
                        </Link>
                        <Link to="/chip3d" className="btn-secondary text-xs">
                          <Box className="h-3.5 w-3.5" />
                          <span>3D chip view</span>
                        </Link>
                        <Link to="/repair" className="btn-secondary text-xs">
                          <Wrench className="h-3.5 w-3.5" />
                          <span>RepairIQ assessment</span>
                        </Link>
                        <Link to="/reports" className="btn-secondary text-xs">
                          <span>All reports</span>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="panel p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <div className="eyebrow">Ready to Analyse</div>
                <p className="mt-1 text-sm text-[#9FB0C9]">
                  {activeItem
                    ? `"${activeItem.name}" is loaded in the viewer. Press Start inspection to compute overlays and metrics.`
                    : 'Upload an image or pick a bundled sample to begin.'}
                </p>
              </div>
              {activeItem && (
                <button type="button" onClick={() => void runInspection()} className="btn-primary shrink-0">
                  Start inspection
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
