import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DemoBadge } from '../components/Badge';
import {
  ColumnChart,
  DonutChart,
  HorizontalBarChart,
  LineTrendChart,
  SpcChart,
} from '../components/Charts';
import { EmptyState } from '../components/EmptyState';
import { Kpi } from '../components/Kpi';
import { formatDate, formatMs } from '../lib/format';
import { useRecord } from '../lib/record';
import { generateDemoAnalyticsDataset } from '../lib/samples';
import { computeSpcTrend } from '../lib/spc';

export const Analytics: React.FC = () => {
  const { history } = useRecord();
  const demoDataset = useMemo(() => generateDemoAnalyticsDataset(), []);
  const realRecords = useMemo(() => history.filter((r) => !r.sample), [history]);

  const [datasetFilter, setDatasetFilter] = useState<'demo' | 'mine'>(() =>
    realRecords.length > 0 ? 'mine' : 'demo'
  );
  const [typeFilter, setTypeFilter] = useState<'all' | 'wafer' | 'component'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'clear' | 'pass' | 'review' | 'critical'>('all');

  const baseRecords = datasetFilter === 'demo' ? demoDataset : realRecords;

  const filtered = useMemo(
    () =>
      baseRecords.filter((r) => {
        if (typeFilter !== 'all' && r.type !== typeFilter) return false;
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        return true;
      }),
    [baseRecords, typeFilter, statusFilter]
  );

  const totalInspections = filtered.length;
  const totalFindings = filtered.reduce((acc, r) => acc + r.total, 0);
  const findingsPerInsp = totalInspections > 0 ? (totalFindings / totalInspections).toFixed(2) : '0.00';
  const meanMs =
    totalInspections > 0
      ? formatMs(filtered.reduce((acc, r) => acc + r.ms, 0) / totalInspections)
      : '0 ms';

  const classTotals = useMemo(() => {
    const sums = { scratch: 0, crack: 0, contamination: 0, irregular: 0 };
    for (const r of filtered) {
      sums.scratch += r.counts.scratch;
      sums.crack += r.counts.crack;
      sums.contamination += r.counts.contamination;
      sums.irregular += r.counts.irregular;
    }
    return sums;
  }, [filtered]);

  const dailyColumns = useMemo(() => {
    const today = new Date('2026-12-12T12:00:00Z');
    const days: { key: string; label: string; value: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400_000);
      const key = d.toISOString().slice(0, 10);
      const label = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
      days.push({ key, label, value: 0 });
    }
    for (const r of filtered) {
      const dayKey = r.ts.slice(0, 10);
      const slot = days.find((d) => d.key === dayKey);
      if (slot) slot.value += 1;
    }
    return days.map((d) => ({ label: d.label, value: d.value }));
  }, [filtered]);

  const linePoints = useMemo(
    () =>
      [...filtered]
        .sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime())
        .map((r) => ({ label: r.id, value: r.total })),
    [filtered]
  );

  const spcSummary = useMemo(
    () =>
      computeSpcTrend(
        realRecords.map((r) => ({
          id: r.id,
          ts: r.ts,
          totalFindings: r.total,
          yieldPct: r.yieldPct,
        })),
        demoDataset.map((r) => ({
          id: r.id,
          ts: r.ts,
          totalFindings: r.total,
          yieldPct: r.yieldPct,
        }))
      ),
    [realRecords, demoDataset]
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">Lot Telemetry &amp; Process Control</div>
          <h1 className="text-2xl font-semibold text-[#EAF2FF]">Analytics &amp; SPC Trend</h1>
        </div>
        {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
      </div>

      {/* Filters */}
      <div className="panel p-4 flex flex-wrap items-center gap-4">
        <div className="space-y-1">
          <div className="eyebrow">Dataset</div>
          <div className="flex rounded-lg border border-white/10 p-0.5 bg-[#0D1422]">
            <button
              type="button"
              onClick={() => setDatasetFilter('demo')}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                datasetFilter === 'demo' ? 'bg-[#8B5CF6] text-white' : 'text-[#9FB0C9]'
              }`}
            >
              Demo dataset ({demoDataset.length})
            </button>
            <button
              type="button"
              onClick={() => setDatasetFilter('mine')}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                datasetFilter === 'mine' ? 'bg-[#00D9FF] text-[#050911]' : 'text-[#9FB0C9]'
              }`}
            >
              My uploads ({realRecords.length})
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <label className="eyebrow block" htmlFor="filter-type">
            Inspection Type
          </label>
          <select
            id="filter-type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="rounded-lg border border-white/15 bg-[#0D1422] px-3 py-1.5 text-xs text-[#EAF2FF]"
          >
            <option value="all">All types</option>
            <option value="wafer">Wafer</option>
            <option value="component">Component</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="eyebrow block" htmlFor="filter-status">
            Status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="rounded-lg border border-white/15 bg-[#0D1422] px-3 py-1.5 text-xs text-[#EAF2FF]"
          >
            <option value="all">All statuses</option>
            <option value="clear">Clear</option>
            <option value="pass">Pass</option>
            <option value="review">Review</option>
            <option value="critical">Critical</option>
          </select>
        </div>
      </div>

      {datasetFilter === 'mine' && realRecords.length === 0 ? (
        <EmptyState
          title="No user-uploaded inspections yet"
          description="Your own uploads are kept strictly separate from the synthetic demo dataset. Upload and inspect an image in AI Inspection to populate your personal metrics, or switch the filter back to Demo dataset."
          actionLabel="Upload in AI Inspection"
          actionTo="/inspect"
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Inspections" value={totalInspections} accent="cyan" />
            <Kpi label="Findings" value={totalFindings} accent="warning" />
            <Kpi label="Findings / inspection" value={findingsPerInsp} accent="violet" />
            <Kpi label="Mean analysis time" value={meanMs} accent="success" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="eyebrow">Defect Distribution</span>
                {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
              </div>
              <DonutChart
                slices={[
                  { label: 'Scratch', value: classTotals.scratch, color: '#00D9FF' },
                  { label: 'Crack', value: classTotals.crack, color: '#EF4444' },
                  { label: 'Contamination', value: classTotals.contamination, color: '#F59E0B' },
                  { label: 'Irregular pattern', value: classTotals.irregular, color: '#8B5CF6' },
                ]}
              />
            </div>

            <div className="panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="eyebrow">Findings by Class</span>
                {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
              </div>
              <HorizontalBarChart
                items={[
                  { label: 'Scratch', value: classTotals.scratch, color: '#00D9FF' },
                  { label: 'Crack', value: classTotals.crack, color: '#EF4444' },
                  { label: 'Contamination', value: classTotals.contamination, color: '#F59E0B' },
                  { label: 'Irregular pattern', value: classTotals.irregular, color: '#8B5CF6' },
                ]}
              />
            </div>

            <div className="panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="eyebrow">Inspections per Day (14 Days)</span>
                {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
              </div>
              <ColumnChart bars={dailyColumns} />
            </div>

            <div className="panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="eyebrow">Findings per Inspection</span>
                {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
              </div>
              <LineTrendChart points={linePoints} />
            </div>
          </div>
        </>
      )}

      {/* SPC Section */}
      <section className="panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="eyebrow">Statistical Process Control</div>
            <h2 className="text-lg font-semibold text-[#EAF2FF]">3-Sigma Individuals Chart</h2>
          </div>
          <div className="flex items-center gap-2">
            {spcSummary.source === 'demo' && <DemoBadge label="Demo dataset — needs 5 real inspections" />}
            <span className="font-mono text-xs text-[#6B7D99]">
              {spcSummary.source === 'real'
                ? `${realRecords.length} user inspections`
                : `Demo fallback (${realRecords.length}/5 real)`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-white/10 bg-[#0D1422] p-4">
            <SpcChart series={spcSummary.defectRate} title="Defect Rate (Findings / Inspection)" />
          </div>

          <div className="rounded-xl border border-white/10 bg-[#0D1422] p-4">
            {spcSummary.yieldSeries ? (
              <SpcChart series={spcSummary.yieldSeries} title="Estimated Wafer Yield (%)" unit="%" />
            ) : (
              <div className="py-12 text-center text-xs text-[#6B7D99]">
                Yield series omitted because fewer than 2 wafer-map yield measurements exist in the active set.
              </div>
            )}
          </div>
        </div>

        <p className="text-xs text-[#9FB0C9]">
          A point above the upper limit means this inspection found more than the process&apos;s own recent
          history explains. It is a signal to look, not a diagnosis.
        </p>

        {spcSummary.defectRate.flagged.length > 0 && (
          <div className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-3 space-y-1">
            <div className="eyebrow text-[#FCA5A5]">Out-of-Control Signals</div>
            {spcSummary.defectRate.flagged.map((p) => (
              <div key={p.id} className="font-mono text-xs text-[#EAF2FF]">
                {p.id} · {formatDate(p.ts)} · {p.value} findings (exceeds 3σ limit)
              </div>
            ))}
          </div>
        )}

        <div className="text-xs text-[#6B7D99]">
          3-sigma individuals chart caption:{' '}
          {spcSummary.source === 'demo'
            ? 'Demo dataset — needs 5 real inspections before switching from demo fallback.'
            : 'Computed from your real uploaded inspections.'}{' '}
          <Link to="/inspect" className="text-[#00D9FF] hover:underline">
            Run an inspection →
          </Link>
        </div>
      </section>
    </div>
  );
};
