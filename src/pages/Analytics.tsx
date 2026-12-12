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
    const countsByDay = new Map<string, number>();
    for (const r of filtered) {
      const dayKey = r.ts.slice(0, 10);
      countsByDay.set(dayKey, (countsByDay.get(dayKey) ?? 0) + 1);
    }
    return Array.from(countsByDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dayKey, value]) => {
        const [, mm, dd] = dayKey.split('-');
        return { label: `${Number(mm)}/${Number(dd)}`, value };
      });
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
    <div className="page-shell">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <span className="type-label">Lot Telemetry &amp; Process Control</span>
          <h1 className="type-page">Analytics &amp; SPC Trend</h1>
        </div>
        {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
      </div>

      <div className="panel flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <span className="type-label">Dataset</span>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setDatasetFilter('demo')}
              className={`seg-btn ${datasetFilter === 'demo' ? 'seg-btn-active' : ''}`}
            >
              Demo dataset ({demoDataset.length})
            </button>
            <button
              type="button"
              onClick={() => setDatasetFilter('mine')}
              className={`seg-btn ${datasetFilter === 'mine' ? 'seg-btn-active' : ''}`}
            >
              My uploads ({realRecords.length})
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="type-label" htmlFor="filter-type">
            Inspection Type
          </label>
          <select
            id="filter-type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            className="ctrl-input"
          >
            <option value="all">All types</option>
            <option value="wafer">Wafer</option>
            <option value="component">Component</option>
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label className="type-label" htmlFor="filter-status">
            Status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="ctrl-input"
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
          description="Your own uploads are kept strictly separate from the synthetic demo dataset; upload an image in AI Inspection to populate personal metrics."
          actionLabel="Upload in AI Inspection"
          actionTo="/inspect"
        />
      ) : (
        <div className="section-stack">
          <div className="card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Inspections" value={totalInspections} />
            <Kpi label="Findings" value={totalFindings} accent="warning" />
            <Kpi label="Findings / inspection" value={findingsPerInsp} />
            <Kpi label="Mean analysis time" value={meanMs} />
          </div>

          <div className="card-grid grid-cols-1 lg:grid-cols-2">
            <div className="panel flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="type-label">Defect Distribution</span>
                {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
              </div>
              <DonutChart
                slices={[
                  { label: 'Scratch', value: classTotals.scratch, color: '#00D9FF' },
                  { label: 'Crack', value: classTotals.crack, color: '#9FB0C9' },
                  { label: 'Contamination', value: classTotals.contamination, color: '#7C8DA6' },
                  { label: 'Irregular pattern', value: classTotals.irregular, color: '#5A6A80' },
                ]}
              />
              <p className="type-meta text-[#7C8DA6]">Unit: finding count · Range: filtered inspections</p>
            </div>

            <div className="panel flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="type-label">Findings by Class</span>
                {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
              </div>
              <HorizontalBarChart
                items={[
                  { label: 'Scratch', value: classTotals.scratch, color: '#00D9FF' },
                  { label: 'Crack', value: classTotals.crack, color: '#9FB0C9' },
                  { label: 'Contamination', value: classTotals.contamination, color: '#7C8DA6' },
                  { label: 'Irregular pattern', value: classTotals.irregular, color: '#5A6A80' },
                ]}
              />
              <p className="type-meta text-[#7C8DA6]">Unit: finding count · Range: filtered inspections</p>
            </div>

            <div className="panel flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="type-label">Inspections per Day</span>
                {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
              </div>
              <ColumnChart bars={dailyColumns} color="#9FB0C9" />
              <p className="type-meta text-[#7C8DA6]">Unit: inspections/day · Range: last 14 days</p>
            </div>

            <div className="panel flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="type-label">Findings per Inspection</span>
                {datasetFilter === 'demo' && <DemoBadge label="Demo data" />}
              </div>
              <LineTrendChart points={linePoints} color="#9FB0C9" />
              <p className="type-meta text-[#7C8DA6]">Unit: findings/run · Range: ordered inspections</p>
            </div>
          </div>
        </div>
      )}

      <section className="panel-raised flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span className="type-label">Statistical Process Control</span>
            <h2 className="type-section">3-Sigma Individuals Chart</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {spcSummary.source === 'demo' && <DemoBadge label="Demo dataset — needs 5 real inspections" />}
            <span className="type-meta font-mono tabular text-[#7C8DA6]">
              {spcSummary.source === 'real'
                ? `${realRecords.length} user inspections`
                : `Demo fallback (${realRecords.length}/5 real)`}
            </span>
          </div>
        </div>

        {spcSummary.source !== 'real' ? (
          <p className="type-body text-[#9FB0C9]">
            Not enough real inspections for SPC control limits (need 5 real inspections; currently{' '}
            {realRecords.length}/5).
          </p>
        ) : (
          <div className="card-grid grid-cols-1 lg:grid-cols-2">
            <div className="hairline flex flex-col gap-2">
              <SpcChart series={spcSummary.defectRate} title="Defect Rate (Findings / Inspection)" />
              <p className="type-meta text-[#7C8DA6]">Unit: findings/inspection · 3-sigma individuals chart</p>
            </div>

            <div className="hairline flex flex-col gap-2">
              {spcSummary.yieldSeries ? (
                <>
                  <SpcChart series={spcSummary.yieldSeries} title="Estimated Wafer Yield (%)" unit="%" />
                  <p className="type-meta text-[#7C8DA6]">Unit: die yield (%) · p-chart (UCL capped at 100%)</p>
                </>
              ) : (
                <p className="type-body py-8 text-center text-[#7C8DA6]">
                  Yield series omitted because fewer than 2 wafer-map yield measurements exist in the active set.
                </p>
              )}
            </div>
          </div>
        )}

        <p className="type-body">
          A point above the upper limit means this inspection found more than the process&apos;s own recent
          history explains. It is a signal to look, not a diagnosis.
        </p>

        {spcSummary.defectRate.flagged.length > 0 && (
          <div className="error-banner flex flex-col gap-1">
            <span className="type-label text-[#FCA5A5]">Out-of-Control Signals</span>
            {spcSummary.defectRate.flagged.map((p) => (
              <div key={p.id} className="type-dense font-mono tabular text-[#EAF2FF]">
                {p.id} · {formatDate(p.ts)} · {p.value} findings (exceeds 3σ limit)
              </div>
            ))}
          </div>
        )}

        <div className="hairline flex flex-wrap items-center justify-between gap-2 type-meta text-[#7C8DA6]">
          <span>
            3-sigma individuals chart caption:{' '}
            {spcSummary.source === 'demo'
              ? 'Demo dataset — needs 5 real inspections before switching from demo fallback.'
              : 'Computed from your real uploaded inspections.'}
          </span>
          <Link to="/inspect" className="btn-secondary">
            Run an inspection
          </Link>
        </div>
      </section>
    </div>
  );
};
