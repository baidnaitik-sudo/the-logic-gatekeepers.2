import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, CheckCircle2, ChevronDown, ChevronUp, FileText, Play, RefreshCw, Upload, Wrench } from 'lucide-react';
import { DemoBadge, StatusBadge } from '../components/Badge';
import { DefectList } from '../components/DefectList';
import { Kpi } from '../components/Kpi';
import { Viewer, type ViewerMode } from '../components/Viewer';
import { SENSITIVITY_PRESETS, type SensitivityMode } from '../lib/detector';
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
  const {
    current,
    sensitivity,
    setSensitivityMode,
    markNotADefect,
    restoreExcludedDefect,
    inspectImageSource,
  } = useRecord();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [queue, setQueue] = useState<SessionQueueItem[]>([]);
  const [activeItem, setActiveItem] = useState<SessionQueueItem | null>(null);
  const [inspectionType, setInspectionType] = useState<'wafer' | 'component'>('wafer');
  const [detectorMode] = useState<'cv-v1'>('cv-v1');

  const [zThreshold, setZThreshold] = useState<number>(() => SENSITIVITY_PRESETS[sensitivity].zThreshold);
  const [closeRadius, setCloseRadius] = useState<number>(3);
  const [minAreaFactor, setMinAreaFactor] = useState<number>(
    () => SENSITIVITY_PRESETS[sensitivity].minAreaFactor
  );

  const [viewerMode, setViewerMode] = useState<ViewerMode>('detection');
  const [selectedDefectIdx, setSelectedDefectIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const [running, setRunning] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [slowRun, setSlowRun] = useState(false);

  const [filterOpen, setFilterOpen] = useState(false);
  const [undoToast, setUndoToast] = useState<{ ruleId: string; label: string } | null>(null);

  useEffect(() => {
    const preset = SENSITIVITY_PRESETS[sensitivity];
    setZThreshold(preset.zThreshold);
    setMinAreaFactor(preset.minAreaFactor);
  }, [sensitivity]);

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

  const runInspection = async (overrideZ?: number, overrideMode?: SensitivityMode) => {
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

    const activeMode = overrideMode ?? sensitivity;
    const preset = SENSITIVITY_PRESETS[activeMode];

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
          sensitivity: activeMode,
          zThreshold: zVal,
          closeRadius,
          minAreaFactor: overrideMode ? preset.minAreaFactor : minAreaFactor,
          twoScaleKeep: preset.twoScaleKeep,
          clusterWindow: preset.clusterWindow,
          clusterMax: preset.clusterMax,
          scoreFloor: preset.scoreFloor,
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

  const handleSensitivitySelect = async (mode: SensitivityMode) => {
    const preset = SENSITIVITY_PRESETS[mode];
    setZThreshold(preset.zThreshold);
    setMinAreaFactor(preset.minAreaFactor);
    await setSensitivityMode(mode);
    if (activeItem && (!current || current.sourceUrl !== activeItem.sourceUrl)) {
      await runInspection(preset.zThreshold, mode);
    }
  };

  const handleMarkNotDefect = async (idx: number) => {
    const target = current?.result.defects[idx];
    const ruleId = await markNotADefect(idx);
    if (ruleId && target) {
      setSelectedDefectIdx(null);
      setUndoToast({ ruleId, label: `Marked finding #${idx + 1} (${target.cls}) as not a defect.` });
    }
  };

  const handleUndoToast = async () => {
    if (!undoToast) return;
    const id = undoToast.ruleId;
    setUndoToast(null);
    await restoreExcludedDefect(id);
  };

  const matchesCurrent = current && activeItem && current.sourceUrl === activeItem.sourceUrl;
  const activeResult = matchesCurrent ? current.result : null;
  const sup = activeResult?.suppression;

  return (
    <div className="page-shell">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <span className="type-label">AI Inspection Studio</span>
          <h1 className="type-page">Surface Defect Workstation</h1>
        </div>
        {current && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="type-meta font-mono tabular text-[#9FB0C9]">Active ID: {current.id}</span>
            {current.sample && <DemoBadge label="Demo sample" />}
            <StatusBadge status={current.result.status} />
          </div>
        )}
      </div>

      {errorMsg && (
        <div role="alert" className="error-banner break-anywhere">
          {errorMsg}
        </div>
      )}

      {undoToast && (
        <div className="panel-raised flex flex-wrap items-center justify-between gap-3">
          <span className="type-body text-[#EAF2FF]">{undoToast.label}</span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void handleUndoToast()} className="btn-secondary">
              Undo
            </button>
            <button type="button" onClick={() => setUndoToast(null)} className="btn-secondary">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          <div className="panel flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <span className="type-label">1. Capture Input</span>
              <span className="type-label">JPG / PNG ≤ 12 MB</span>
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
              className={`rounded-[10px] border border-dashed p-4 flex flex-col items-start gap-2 transition ${
                dragOver ? 'border-[#00D9FF] bg-[#00D9FF]/10' : 'border-white/15 bg-white/[0.02]'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="icon-box text-[#9FB0C9]" aria-hidden="true">
                  <Upload className="h-4 w-4" />
                </span>
                <span className="type-body text-[#EAF2FF]">Drag and drop wafer or chip capture</span>
              </div>
              <p className="type-meta text-[#7C8DA6]">Downscaled to max 1000 px on inspection.</p>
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
                className="btn-secondary"
              >
                {activeItem ? 'Replace image' : 'Browse file'}
              </button>
            </div>

            <div className="hairline flex flex-col gap-2">
              <span className="type-label">Bundled Samples (Offline)</span>
              <div className="grid grid-cols-2 gap-2">
                {SAMPLE_SPECS.map((s) => {
                  const selected = activeItem?.key === `sample-${s.id}`;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => loadSample(s.id)}
                      className={`card-clickable flex flex-col gap-1 text-left ${
                        selected ? 'card-clickable-active' : ''
                      }`}
                    >
                      <span className="type-dense font-medium text-[#EAF2FF] truncate w-full">
                        {s.shortLabel}
                      </span>
                      <span className="type-label">{s.type}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {queue.length > 0 && (
              <div className="hairline flex flex-col gap-2">
                <span className="type-label">Session Queue ({queue.length}/6)</span>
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
                        className={`card-clickable flex items-center gap-2 text-left !p-2 ${
                          selected ? 'card-clickable-active' : ''
                        }`}
                        title={item.name}
                      >
                        <img
                          src={item.sourceUrl}
                          alt={item.name}
                          className="h-9 w-9 rounded-[6px] object-cover border border-white/10 shrink-0"
                        />
                        <div className="flex flex-col gap-1 max-w-[110px]">
                          <span className="type-meta font-medium text-[#EAF2FF] truncate">{item.name}</span>
                          <span className="type-label tabular">{formatBytes(item.size)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="panel flex flex-col gap-4">
            <span className="type-label">2. Inspection Parameters</span>

            <div className="flex flex-col gap-2">
              <span className="type-body text-[#9FB0C9]">Sensitivity</span>
              <div className="grid grid-cols-3 gap-1" role="group" aria-label="Detector sensitivity">
                {(['strict', 'balanced', 'sensitive'] as SensitivityMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => void handleSensitivitySelect(m)}
                    disabled={running}
                    className={`seg-btn ${sensitivity === m ? 'seg-btn-active' : ''}`}
                  >
                    {SENSITIVITY_PRESETS[m].label}
                  </button>
                ))}
              </div>
              <p className="type-meta text-[#9FB0C9]">{SENSITIVITY_PRESETS[sensitivity].description}</p>
            </div>

            <div className="flex flex-col gap-1">
              <label className="type-body text-[#9FB0C9]" htmlFor="insp-type">
                Inspection type
              </label>
              <select
                id="insp-type"
                value={inspectionType}
                onChange={(e) => setInspectionType(e.target.value as 'wafer' | 'component')}
                className="ctrl-input w-full"
              >
                <option value="wafer">Semiconductor wafer</option>
                <option value="component">Electronic component</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="type-body text-[#9FB0C9]" htmlFor="det-mode">
                Detection mode
              </label>
              <select
                id="det-mode"
                value={detectorMode}
                disabled
                title="Only the classical CV surface detector is active in this build; a trained surface model can be plugged behind the same analyse() contract."
                className="ctrl-input w-full"
              >
                <option value="cv-v1">Classical CV v1.0 (Adaptive residual)</option>
              </select>
              <p className="type-meta text-[#7C8DA6]">
                Single classical CV detector in this build (no trained surface weights).
              </p>
            </div>

            <div className="hairline flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex justify-between type-body">
                  <label htmlFor="z-thresh-slider" className="text-[#9FB0C9]">
                    Z-threshold
                  </label>
                  <span className="font-mono tabular text-[#EAF2FF]">{zThreshold.toFixed(1)}σ</span>
                </div>
                <input
                  id="z-thresh-slider"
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
                <div className="flex flex-col gap-1">
                  <label className="type-meta text-[#9FB0C9]" htmlFor="close-rad">
                    Close radius (px)
                  </label>
                  <input
                    id="close-rad"
                    type="number"
                    min={1}
                    max={6}
                    value={closeRadius}
                    onChange={(e) => setCloseRadius(Math.max(1, Math.min(6, Number(e.target.value) || 3)))}
                    className="ctrl-input w-full font-mono tabular"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="type-meta text-[#9FB0C9]" htmlFor="min-area">
                    Min area factor
                  </label>
                  <select
                    id="min-area"
                    value={minAreaFactor}
                    onChange={(e) => setMinAreaFactor(Number(e.target.value))}
                    className="ctrl-input w-full font-mono tabular"
                  >
                    <option value={0.00002}>0.00002</option>
                    <option value={0.00004}>0.00004</option>
                    <option value={0.00009}>0.00009</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void runInspection()}
              disabled={!activeItem || running}
              title={!activeItem ? 'Load a sample or upload an image first' : 'Run surface defect pipeline'}
              className="btn-primary w-full"
            >
              <span className="icon-box" aria-hidden="true">
                {running ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              </span>
              <span>{running ? 'Running inspection...' : 'Start inspection'}</span>
            </button>

            {(running || slowRun) && (
              <div className="hairline flex flex-col gap-2">
                <div className="flex justify-between type-meta font-mono tabular">
                  <span className="text-[#00D9FF]">{STAGES[stageIdx]}</span>
                  <span className="text-[#9FB0C9]">{progressPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-[6px] bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#00D9FF]" style={{ width: `${progressPct}%` }} />
                </div>
                <ul className="flex flex-col gap-1">
                  {STAGES.map((s, idx) => (
                    <li
                      key={s}
                      className={`flex items-center gap-2 type-meta font-mono ${
                        idx < stageIdx
                          ? 'text-[#34D399]'
                          : idx === stageIdx
                          ? 'text-[#EAF2FF]'
                          : 'text-[#7C8DA6]'
                      }`}
                    >
                      <span className="icon-box" aria-hidden="true">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Center + Right: Viewer & Results */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {running && !activeResult ? (
            <div className="panel flex min-h-[420px] flex-col gap-3">
              <div className="skeleton-fill h-9 w-64" />
              <div className="skeleton-fill flex-1 w-full" />
            </div>
          ) : (
            <Viewer
              sourceUrl={activeItem?.sourceUrl ?? null}
              result={activeResult}
              mode={viewerMode}
              onModeChange={setViewerMode}
              selectedDefectIdx={selectedDefectIdx}
            />
          )}

          {activeResult ? (
            <div className="flex flex-col gap-4">
              <div className="card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                <Kpi label="Total findings" value={activeResult.total} />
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
                <Kpi label="Area flagged" value={formatPercent(activeResult.totalCoverage, 3)} />
                <Kpi
                  label="Analysis time"
                  value={formatMs(activeResult.timing.total)}
                  sub={`Lattice skipped: ${activeResult.skippedStructural}`}
                />
              </div>

              {/* Collapsible Filter Report (5e.2) */}
              {sup && (
                <div className="panel flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setFilterOpen((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 text-left"
                  >
                    <span className="type-dense font-mono tabular text-[#9FB0C9]">
                      Filter report — rejected:{' '}
                      {sup.scale + sup.cluster + sup.edge + sup.lattice + sup.area} candidates · user
                      excluded: {sup.userExcluded}
                    </span>
                    <span className="icon-box text-[#7C8DA6]" aria-hidden="true">
                      {filterOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </span>
                  </button>
                  {filterOpen && (
                    <div className="hairline flex flex-col gap-2">
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 font-mono type-meta tabular">
                        <div className="flex flex-col gap-1">
                          <span className="type-label">Scale</span>
                          <span className="text-[#EAF2FF]">{sup.scale}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="type-label">Cluster</span>
                          <span className="text-[#EAF2FF]">{sup.cluster}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="type-label">Edge</span>
                          <span className="text-[#EAF2FF]">{sup.edge}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="type-label">Lattice</span>
                          <span className="text-[#EAF2FF]">{sup.lattice}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="type-label">Area</span>
                          <span className="text-[#EAF2FF]">{sup.area}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="type-label">Excluded</span>
                          <span className="text-[#EAF2FF]">{sup.userExcluded}</span>
                        </div>
                      </div>
                      {activeResult.centerClusterLogged && (
                        <p className="type-meta text-[#F59E0B]">
                          Dense small-feature cluster near wafer centre was logged and retained as a potential
                          process signature.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <p className="type-meta text-[#7C8DA6] max-w-[65ch]">
                Target: no findings on a clean image and no real defect lost on a defective one. Image
                classification does not establish the electrical or functional condition of a chip, and a clean
                result is not a certified pass. No accuracy figure is claimed.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                <div className="md:col-span-7 panel">
                  <DefectList
                    defects={activeResult.defects}
                    excludedDefects={current?.excludedDefects ?? []}
                    selectedIdx={selectedDefectIdx}
                    onSelect={(idx) => {
                      setSelectedDefectIdx(idx);
                      setViewerMode('detection');
                    }}
                    onMarkNotDefect={(idx) => void handleMarkNotDefect(idx)}
                    onRestoreExcluded={(ruleId) => void restoreExcludedDefect(ruleId)}
                  />
                </div>

                <div className="md:col-span-5 flex flex-col gap-3">
                  <div className="panel flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-label">Capture Quality</span>
                      <span className="type-meta font-mono text-[#EAF2FF]">{activeResult.quality.verdict}</span>
                    </div>
                    <div className="hairline grid grid-cols-3 gap-2 font-mono tabular">
                      <div className="flex flex-col gap-1">
                        <span className="type-label">Brightness</span>
                        <span className="type-dense text-[#EAF2FF]">{activeResult.quality.brightness}</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="type-label">Contrast</span>
                        <span className="type-dense text-[#EAF2FF]">{activeResult.quality.contrast}</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="type-label">Focus</span>
                        <span className="type-dense text-[#EAF2FF]">{activeResult.quality.sharpness}</span>
                      </div>
                    </div>
                    <div className="hairline type-meta font-mono tabular text-[#7C8DA6]">
                      Stages: pre {activeResult.timing.preprocess}ms · det {activeResult.timing.detect}ms · cls{' '}
                      {activeResult.timing.classify}ms · hm {activeResult.timing.heatmap}ms
                    </div>
                  </div>

                  {current && (
                    <div className="panel flex flex-col gap-3">
                      <span className="type-label">Follow This Inspection</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Link to={`/report/${current.id}`} className="btn-secondary">
                          <span className="icon-box" aria-hidden="true">
                            <FileText className="h-4 w-4" />
                          </span>
                          <span>Inspection report</span>
                        </Link>
                        <Link to="/chip3d" className="btn-secondary">
                          <span className="icon-box" aria-hidden="true">
                            <Box className="h-4 w-4" />
                          </span>
                          <span>3D chip view</span>
                        </Link>
                        <Link to="/repair" className="btn-secondary">
                          <span className="icon-box" aria-hidden="true">
                            <Wrench className="h-4 w-4" />
                          </span>
                          <span>RepairIQ assessment</span>
                        </Link>
                        <Link to="/reports" className="btn-secondary">
                          <span>All reports</span>
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="panel flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="type-label">Ready to Analyse</span>
                <p className="type-body">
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
