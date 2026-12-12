import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatFindingCount } from '../lib/format';
import { X } from 'lucide-react';
import { DemoBadge, StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { Kpi } from '../components/Kpi';
import { useRecord } from '../lib/record';
import { buildWaferMap, type ClusterPattern, type DieStatus } from '../lib/wafermap';
import { classifyWaferMap, initWm811kModel, type MapPrediction, type ModelStatus } from '../lib/wm811k';

const PATTERN_DESCRIPTIONS: Record<ClusterPattern, string> = {
  none: 'Fewer than three failing dies are present, so no spatial pattern is assigned.',
  'scratch-line': 'Failing dies lie along a narrow straight path typical of a mechanical scratch.',
  edge: 'Failing dies concentrate in the outer 25% of the wafer radius near the bevel.',
  ring: 'Failing dies form an annular band at an intermediate radius.',
  centre: 'Failing dies cluster near the wafer centre.',
  random: 'Failing dies are dispersed across the wafer without a geometric signature.',
};

function normalizeRuleVsModel(rule: ClusterPattern, modelLabel: string): boolean {
  const m = modelLabel.toLowerCase();
  if (rule === 'none' && m === 'none') return true;
  if (rule === 'random' && m === 'random') return true;
  if (rule === 'scratch-line' && m === 'scratch') return true;
  if (rule === 'centre' && m === 'center') return true;
  if (rule === 'edge' && m === 'edge-loc') return true;
  if (rule === 'ring' && (m === 'edge-ring' || m === 'donut')) return true;
  return false;
}

export const WaferMap: React.FC = () => {
  const { current } = useRecord();
  const [gridSize, setGridSize] = useState(24);
  const [statusFilter, setStatusFilter] = useState<'all' | 'fail' | 'review' | 'pass'>('all');
  const [modelStatus, setModelStatus] = useState<ModelStatus>({ state: 'loading' });
  const [prediction, setPrediction] = useState<MapPrediction | null>(null);
  const [showCmModal, setShowCmModal] = useState(false);

  const waferMap = useMemo(() => {
    if (!current) return null;
    return buildWaferMap(current.result, gridSize);
  }, [current, gridSize]);

  useEffect(() => {
    let cancelled = false;
    void initWm811kModel().then((st) => {
      if (!cancelled) setModelStatus(st);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!waferMap || !waferMap.hasWafer) {
      setPrediction(null);
      return;
    }
    void classifyWaferMap(new Uint8Array(waferMap.gridCodes), waferMap.gridSize).then((pred) => {
      if (!cancelled) setPrediction(pred);
    });
    return () => {
      cancelled = true;
    };
  }, [waferMap]);

  if (!current) {
    return (
      <div className="page-shell">
        <EmptyState
          title="No inspection available for wafer mapping"
          description="Run an inspection on a wafer image in AI Inspection to generate a die grid, yield estimate, and cluster classification."
          actionLabel="Open AI Inspection"
          actionTo="/inspect"
        />
      </div>
    );
  }

  const dieCellColor = (code: number): string => {
    switch (code) {
      case 1:
        return '#34D399';
      case 2:
        return '#F59E0B';
      case 3:
        return '#EF4444';
      default:
        return '#111927';
    }
  };

  const filteredDies = waferMap
    ? waferMap.dies.filter((d) => (statusFilter === 'all' ? true : d.status === statusFilter))
    : [];

  const statusBadgeClass = (st: DieStatus) => {
    if (st === 'fail') return 'text-[#EF4444]';
    if (st === 'review') return 'text-[#F59E0B]';
    return 'text-[#34D399]';
  };

  const disagrees =
    waferMap?.hasWafer &&
    prediction &&
    !normalizeRuleVsModel(waferMap.cluster.pattern, prediction.label);

  return (
    <div className="page-shell">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <span className="type-label">Die-Level Spatial Analysis</span>
          <h1 className="type-page">Wafer Map &amp; Yield</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="type-meta font-mono tabular text-[#9FB0C9]">{current.id}</span>
          {current.sample && <DemoBadge label="Demo sample" />}
          <StatusBadge status={current.result.status} />
        </div>
      </div>

      {!waferMap || !waferMap.hasWafer ? (
        <div className="section-stack">
          <div className="panel-raised flex flex-col gap-2">
            <span className="type-label">Component Fallback</span>
            <h2 className="type-section">No circular wafer disc detected</h2>
            <p className="type-body">
              A wafer map needs a circular wafer region in the image. &quot;{current.name}&quot; was analysed as a
              full component frame ({current.width}×{current.height} px), so no die grid or wafer yield is invented.
            </p>
          </div>

          <div className="card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Total findings" value={current.result.total} />
            <Kpi label="Status" value={current.result.status.toUpperCase()} />
            <Kpi label="Area flagged" value={`${current.result.totalCoverage.toFixed(3)}%`} />
            <Kpi label="Inspection type" value={current.type} />
          </div>

          <div className="panel flex flex-col gap-3">
            <h2 className="type-card">Findings Summary</h2>
            {current.result.defects.length === 0 ? (
              <p className="type-body">No surface defects were flagged on this component capture.</p>
            ) : (
              <div className="flex flex-col">
                {current.result.defects.map((d, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap justify-between gap-2 border-b border-white/[0.07] py-3 type-dense font-mono tabular"
                  >
                    <span className="text-[#EAF2FF]">
                      #{idx + 1} {d.cls} ({d.severity})
                    </span>
                    <span className="text-[#9FB0C9]">
                      ({Math.round(d.centroid.x)}, {Math.round(d.centroid.y)}) · {d.bbox.w}×{d.bbox.h} px
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="section-stack">
          <div className="card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
            <Kpi
              label="Estimated die yield"
              value={`${waferMap.yieldPct.toFixed(1)}%`}
              sub={`${waferMap.counts.pass} / ${waferMap.counts.total} dies pass`}
              accent="success"
            />
            <Kpi label="Pass dies" value={waferMap.counts.pass} accent="success" />
            <Kpi label="Review dies" value={waferMap.counts.review} accent="warning" />
            <Kpi label="Fail dies" value={waferMap.counts.fail} accent="critical" />
            <Kpi
              label="Cluster pattern"
              value={waferMap.cluster.pattern}
              sub={`${waferMap.cluster.metrics.failCount} fail dies`}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            <div className="lg:col-span-6 panel-raised flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="type-label">Die Grid ({waferMap.gridSize}×{waferMap.gridSize})</span>
                <div className="flex items-center gap-3">
                  <label htmlFor="wafer-grid-range" className="type-meta font-mono text-[#9FB0C9]">
                    Grid
                  </label>
                  <input
                    id="wafer-grid-range"
                    type="range"
                    min={8}
                    max={40}
                    step={2}
                    value={gridSize}
                    onChange={(e) => setGridSize(Number(e.target.value))}
                    className="w-28 accent-[#00D9FF]"
                    aria-label="Die grid resolution"
                  />
                  <span className="type-meta font-mono tabular text-[#EAF2FF]">
                    {gridSize}×{gridSize}
                  </span>
                </div>
              </div>

              <div className="flex justify-center rounded-[10px] bg-[#070B14] p-4 border border-white/10">
                <svg viewBox="0 0 400 400" className="w-full max-w-[380px] aspect-square" aria-label="Wafer die grid">
                  <circle cx="200" cy="200" r="194" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
                  {waferMap.gridCodes.map((code, i) => {
                    const r = Math.floor(i / waferMap.gridSize);
                    const c = i % waferMap.gridSize;
                    const cell = 380 / waferMap.gridSize;
                    const x = 10 + c * cell;
                    const y = 10 + r * cell;
                    if (code === 0) return null;
                    return (
                      <rect
                        key={i}
                        x={x + 0.6}
                        y={y + 0.6}
                        width={Math.max(1, cell - 1.2)}
                        height={Math.max(1, cell - 1.2)}
                        rx={1.5}
                        fill={dieCellColor(code)}
                        fillOpacity={code === 1 ? 0.65 : 0.92}
                      />
                    );
                  })}
                </svg>
              </div>

              <div className="hairline flex flex-wrap items-center justify-between gap-2 type-meta font-mono text-[#9FB0C9]">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" /> Pass
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-[2px] bg-[#F59E0B]" /> Review
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rotate-45 bg-[#EF4444]" /> Fail
                  </span>
                </div>
                <span className="text-[#7C8DA6]">Yield = pass / (pass + review + fail)</span>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-3">
              <div className="panel flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-label">Rule-Based Cluster Classification</span>
                  <span className="type-label text-[#EAF2FF]">{waferMap.cluster.pattern}</span>
                </div>
                <p className="type-body text-[#EAF2FF]">{waferMap.cluster.explanation}</p>
                <div className="hairline flex flex-col gap-1 type-meta font-mono tabular text-[#9FB0C9]">
                  <div>
                    <span className="text-[#7C8DA6]">Rule fired:</span> {waferMap.cluster.ruleFired}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>Fail dies: {waferMap.cluster.metrics.failCount}</span>
                    {waferMap.cluster.metrics.rSquared !== undefined && (
                      <span>R²: {waferMap.cluster.metrics.rSquared}</span>
                    )}
                    {waferMap.cluster.metrics.elongation !== undefined && (
                      <span>Elongation: {waferMap.cluster.metrics.elongation}</span>
                    )}
                    {waferMap.cluster.metrics.outerShare !== undefined && (
                      <span>Outer 25% share: {waferMap.cluster.metrics.outerShare}%</span>
                    )}
                    {waferMap.cluster.metrics.radiusStdRatio !== undefined && (
                      <span>Radius std/R: {waferMap.cluster.metrics.radiusStdRatio}</span>
                    )}
                    {waferMap.cluster.metrics.meanRadiusRatio !== undefined && (
                      <span>Mean r/R: {waferMap.cluster.metrics.meanRadiusRatio}</span>
                    )}
                  </div>
                </div>
                <div className="hairline grid grid-cols-1 sm:grid-cols-2 gap-2 type-meta text-[#7C8DA6]">
                  {(Object.keys(PATTERN_DESCRIPTIONS) as ClusterPattern[]).map((p) => (
                    <div key={p}>
                      <span className="font-mono text-[#9FB0C9]">{p}:</span> {PATTERN_DESCRIPTIONS[p]}
                    </div>
                  ))}
                </div>
              </div>

              <div className="panel flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="type-label">WM-811K Wafer-Map Classifier (Optional)</span>
                  {prediction ? (
                    <span className="type-label text-[#34D399]">{prediction.model.name}</span>
                  ) : (
                    <span className="type-label">Rule-based only</span>
                  )}
                </div>

                {modelStatus.state !== 'ready' || !prediction ? (
                  <p className="type-body">
                    No trained model loaded. The rule-based classifier is running alone. Add{' '}
                    <code className="text-[#EAF2FF]">waferiq-wm811k-weights.json</code> and{' '}
                    <code className="text-[#EAF2FF]">meta.json</code> to{' '}
                    <code className="text-[#EAF2FF]">public/model/</code> to enable the trained model.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="type-section">
                        {prediction.label}{' '}
                        <span className="font-mono tabular text-[#00D9FF]">
                          ({(prediction.probability * 100).toFixed(1)}%)
                        </span>
                      </div>
                      <span className="type-label">
                        {prediction.model.name} v{prediction.model.version}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2">
                      {prediction.distribution.map((item) => (
                        <div key={item.label} className="flex items-center gap-2 type-dense">
                          <span className="w-24 font-mono text-[#9FB0C9] truncate">{item.label}</span>
                          <div className="flex-1 h-2 rounded-[2px] bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full bg-[#8B5CF6]"
                              style={{ width: `${Math.min(100, item.p * 100)}%` }}
                            />
                          </div>
                          <span className="w-12 text-right font-mono tabular text-[#EAF2FF]">
                            {(item.p * 100).toFixed(1)}%
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="hairline flex flex-col gap-2 type-meta font-mono tabular text-[#9FB0C9]">
                      <div className="grid grid-cols-2 gap-2">
                        <div>Dataset: WM-811K</div>
                        <div>Input size: 64×64</div>
                        <div>Test macro F1: {prediction.model.testMacroF1}</div>
                        <div>Test set: {prediction.model.testSize.toLocaleString()} maps</div>
                        <div>Trained on: {prediction.model.trainedOn.toLocaleString()} maps</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowCmModal(true)}
                        className="btn-secondary self-start"
                      >
                        View confusion matrix
                      </button>
                    </div>

                    <p className="type-body">
                      Trained on WM-811K wafer maps. It classifies die maps, not photographs. Macro F1{' '}
                      {prediction.model.testMacroF1} on {prediction.model.testSize.toLocaleString()} held-out maps.
                    </p>

                    {disagrees && (
                      <p className="hairline type-body text-[#F59E0B]">
                        The rule-based classifier reads this as {waferMap.cluster.pattern}; the model reads it as{' '}
                        {prediction.label}.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Per-die table (collapses to cards <860px) */}
          <div className="panel flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="type-label">Per-Die Table ({filteredDies.length} active dies)</span>
              <div className="flex flex-wrap items-center gap-1">
                {(['all', 'fail', 'review', 'pass'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStatusFilter(f)}
                    className={`seg-btn uppercase ${statusFilter === f ? 'seg-btn-active' : ''}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="hidden min-[860px]:block max-h-72 overflow-y-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Die ID</th>
                    <th className="text-right">Row</th>
                    <th className="text-right">Col</th>
                    <th>Status</th>
                    <th className="text-right">Findings</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDies.slice(0, 120).map((d) => (
                    <tr key={d.id}>
                      <td className="font-mono type-meta text-[#00D9FF]">{d.id}</td>
                      <td className="text-right font-mono tabular text-[#9FB0C9]">{d.row}</td>
                      <td className="text-right font-mono tabular text-[#9FB0C9]">{d.col}</td>
                      <td className={`uppercase font-mono ${statusBadgeClass(d.status)}`}>{d.status}</td>
                      <td className="text-right font-mono tabular text-[#EAF2FF]">{d.findingCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="min-[860px]:hidden flex flex-col gap-2 max-h-80 overflow-y-auto">
              {filteredDies.slice(0, 60).map((d) => (
                <div key={d.id} className="hairline flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono type-meta text-[#00D9FF]">{d.id}</span>
                    <span className={`type-label ${statusBadgeClass(d.status)}`}>{d.status}</span>
                  </div>
                  <div className="type-dense font-mono tabular text-[#9FB0C9]">
                    Row {d.row} · Col {d.col} · {formatFindingCount(d.findingCount)}
                  </div>
                </div>
              ))}
            </div>

            {filteredDies.length > 120 && (
              <p className="type-meta font-mono text-[#7C8DA6]">
                Showing first 120 of {filteredDies.length} dies. Filter by Fail or Review to inspect defects.
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3">
            <Link to="/chip3d" className="btn-secondary">
              Open 3D Chip View
            </Link>
            <Link to="/repair" className="btn-secondary">
              Open RepairIQ
            </Link>
          </div>
        </div>
      )}

      {showCmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="panel-raised max-w-2xl w-full flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="type-label">Held-Out Test Confusion Matrix</span>
              <button
                type="button"
                onClick={() => setShowCmModal(false)}
                className="btn-icon"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src="./model/confusion_matrix.png"
              alt="WM-811K test set confusion matrix"
              className="w-full rounded-[10px] border border-white/10"
            />
          </div>
        </div>
      )}
    </div>
  );
};
