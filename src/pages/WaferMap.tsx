import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
      <div className="mx-auto max-w-[1440px] px-4 py-8">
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
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">Die-Level Spatial Analysis</div>
          <h1 className="text-2xl font-semibold text-[#EAF2FF]">Wafer Map &amp; Yield</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-[#9FB0C9]">{current.id}</span>
          {current.sample && <DemoBadge label="Demo sample" />}
          <StatusBadge status={current.result.status} />
        </div>
      </div>

      {!waferMap || !waferMap.hasWafer ? (
        <div className="space-y-4">
          <div className="panel-surface p-5 space-y-2">
            <div className="eyebrow">Component Fallback</div>
            <h2 className="text-base font-semibold text-[#EAF2FF]">No circular wafer disc detected</h2>
            <p className="text-sm text-[#9FB0C9]">
              A wafer map needs a circular wafer region in the image. "{current.name}" was analysed as a full
              component frame ({current.width}×{current.height} px), so no die grid or wafer yield is invented.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Kpi label="Total findings" value={current.result.total} accent="cyan" />
            <Kpi label="Status" value={current.result.status.toUpperCase()} />
            <Kpi label="Area flagged" value={`${current.result.totalCoverage.toFixed(3)}%`} />
            <Kpi label="Inspection type" value={current.type} />
          </div>

          <div className="panel p-4">
            <div className="eyebrow mb-3">Findings Summary</div>
            {current.result.defects.length === 0 ? (
              <p className="text-sm text-[#9FB0C9]">No surface defects were flagged on this component capture.</p>
            ) : (
              <div className="space-y-2">
                {current.result.defects.map((d, idx) => (
                  <div key={idx} className="flex justify-between border-b border-white/5 pb-2 text-xs font-mono">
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
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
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
              accent="cyan"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Wafer Grid */}
            <div className="lg:col-span-6 panel p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="eyebrow">Die Grid ({waferMap.gridSize}×{waferMap.gridSize})</div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-[#9FB0C9]">Grid</span>
                  <input
                    type="range"
                    min={8}
                    max={40}
                    step={2}
                    value={gridSize}
                    onChange={(e) => setGridSize(Number(e.target.value))}
                    className="w-28 accent-[#00D9FF]"
                    aria-label="Die grid resolution"
                  />
                  <span className="font-mono text-xs text-[#00D9FF]">{gridSize}×{gridSize}</span>
                </div>
              </div>

              <div className="flex justify-center rounded-xl bg-[#050810] p-4 border border-white/10">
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

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#9FB0C9]">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#34D399]" /> Pass
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B]" /> Review
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#EF4444]" /> Fail
                  </span>
                </div>
                <span>Yield = pass / (pass + review + fail)</span>
              </div>
            </div>

            {/* Right: Rule-based cluster + Optional WM-811K card */}
            <div className="lg:col-span-6 space-y-4">
              <div className="panel p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="eyebrow">Rule-Based Cluster Classification</span>
                  <span className="font-mono text-xs text-[#00D9FF] uppercase">{waferMap.cluster.pattern}</span>
                </div>
                <p className="text-sm text-[#EAF2FF]">{waferMap.cluster.explanation}</p>
                <div className="rounded-lg bg-[#0D1422] border border-white/10 p-3 font-mono text-xs space-y-1 text-[#9FB0C9]">
                  <div>
                    <span className="text-[#6B7D99]">Rule fired:</span> {waferMap.cluster.ruleFired}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1 text-[11px] text-[#6B7D99]">
                  {(Object.keys(PATTERN_DESCRIPTIONS) as ClusterPattern[]).map((p) => (
                    <div key={p}>
                      <span className="font-mono text-[#9FB0C9]">{p}:</span> {PATTERN_DESCRIPTIONS[p]}
                    </div>
                  ))}
                </div>
              </div>

              {/* Optional WM-811K Trained Model Card */}
              <div className="panel p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="eyebrow">WM-811K Wafer-Map Classifier (Optional)</span>
                  {prediction ? (
                    <span className="font-mono text-xs text-[#34D399]">{prediction.model.name}</span>
                  ) : (
                    <span className="font-mono text-[11px] text-[#6B7D99]">Rule-based only</span>
                  )}
                </div>

                {modelStatus.state !== 'ready' || !prediction ? (
                  <p className="text-xs text-[#9FB0C9] leading-relaxed">
                    No trained model loaded. The rule-based classifier is running alone. Add{' '}
                    <code className="text-[#EAF2FF]">waferiq-wm811k-weights.json</code> and{' '}
                    <code className="text-[#EAF2FF]">meta.json</code> to{' '}
                    <code className="text-[#EAF2FF]">public/model/</code> to enable the trained model.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-lg font-semibold text-[#EAF2FF]">
                        {prediction.label}{' '}
                        <span className="font-mono text-sm text-[#00D9FF]">
                          ({(prediction.probability * 100).toFixed(1)}%)
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6B7D99]">
                        {prediction.model.name} v{prediction.model.version}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {prediction.distribution.map((item) => (
                        <div key={item.label} className="flex items-center gap-2 text-xs">
                          <span className="w-24 font-mono text-[#9FB0C9] truncate">{item.label}</span>
                          <div className="flex-1 h-2 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full bg-[#8B5CF6]"
                              style={{ width: `${Math.min(100, item.p * 100)}%` }}
                            />
                          </div>
                          <span className="w-12 text-right font-mono text-[#EAF2FF]">
                            {(item.p * 100).toFixed(1)}%
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg border border-white/10 bg-[#0D1422] p-3 text-xs space-y-1.5">
                      <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                        <div>Dataset: WM-811K</div>
                        <div>Input size: 64×64</div>
                        <div>
                          Test macro F1: <span className="text-[#00D9FF]">{prediction.model.testMacroF1}</span>
                        </div>
                        <div>Test set: {prediction.model.testSize.toLocaleString()} maps</div>
                        <div>Trained on: {prediction.model.trainedOn.toLocaleString()} maps</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowCmModal(true)}
                        className="btn-secondary !py-1 !px-2.5 text-[11px] mt-1"
                      >
                        View confusion matrix
                      </button>
                    </div>

                    <p className="text-xs text-[#9FB0C9]">
                      Trained on WM-811K wafer maps. It classifies die maps, not photographs. Macro F1{' '}
                      {prediction.model.testMacroF1} on {prediction.model.testSize.toLocaleString()} held-out maps.
                    </p>

                    {disagrees && (
                      <div className="rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-2.5 text-xs text-[#FDE68A]">
                        The rule-based classifier reads this as {waferMap.cluster.pattern}; the model reads it as{' '}
                        {prediction.label}.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Per-die table */}
          <div className="panel p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="eyebrow">Per-Die Table ({filteredDies.length} active dies)</div>
              <div className="flex flex-wrap items-center gap-1">
                {(['all', 'fail', 'review', 'pass'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStatusFilter(f)}
                    className={`rounded-md px-2.5 py-1 font-mono text-[11px] uppercase ${
                      statusFilter === f
                        ? 'bg-[#00D9FF] text-[#050911]'
                        : 'bg-white/[0.04] text-[#9FB0C9]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead className="border-b border-white/10 text-[11px] text-[#6B7D99] uppercase">
                  <tr>
                    <th className="py-2 pr-3">Die ID</th>
                    <th className="py-2 pr-3">Row</th>
                    <th className="py-2 pr-3">Col</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Findings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredDies.slice(0, 120).map((d) => (
                    <tr key={d.id}>
                      <td className="py-1.5 pr-3 text-[#EAF2FF]">{d.id}</td>
                      <td className="py-1.5 pr-3 text-[#9FB0C9]">{d.row}</td>
                      <td className="py-1.5 pr-3 text-[#9FB0C9]">{d.col}</td>
                      <td className={`py-1.5 pr-3 uppercase ${statusBadgeClass(d.status)}`}>{d.status}</td>
                      <td className="py-1.5 text-right text-[#EAF2FF]">{d.findingCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredDies.length > 120 && (
                <div className="pt-2 font-mono text-[11px] text-[#6B7D99]">
                  Showing first 120 of {filteredDies.length} dies. Filter by Fail or Review to inspect defects.
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link to="/chip3d" className="btn-secondary text-xs">
              Open 3D Chip View
            </Link>
            <Link to="/repair" className="btn-secondary text-xs">
              Open RepairIQ
            </Link>
          </div>
        </>
      )}

      {showCmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="panel-surface max-w-2xl w-full p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="eyebrow">Held-Out Test Confusion Matrix</div>
              <button
                type="button"
                onClick={() => setShowCmModal(false)}
                className="rounded-lg border border-white/10 p-1.5 text-[#EAF2FF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src="./model/confusion_matrix.png"
              alt="WM-811K test set confusion matrix"
              className="w-full rounded-lg border border-white/10"
            />
          </div>
        </div>
      )}
    </div>
  );
};
