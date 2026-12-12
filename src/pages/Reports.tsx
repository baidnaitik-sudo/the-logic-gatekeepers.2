import React from 'react';
import { Link } from 'react-router-dom';
import { Box, FileText, Wrench } from 'lucide-react';
import { DemoBadge, StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { formatDateTime, formatFindingCount, formatMs, formatPercent } from '../lib/format';
import { useRecord } from '../lib/record';

export const Reports: React.FC = () => {
  const { current, history, setCurrentById, sessionRecords } = useRecord();
  const list = history.filter((r) => !current || r.id !== current.id);

  return (
    <div className="page-shell">
      <div className="flex flex-col gap-2">
        <span className="type-label">Lot Documentation</span>
        <h1 className="type-page">Reports</h1>
      </div>

      {!current && history.length === 0 ? (
        <EmptyState
          title="No reports available"
          description="Run an inspection in AI Inspection or reset demo data in the header to restore seeded reports."
          actionLabel="Open AI Inspection"
          actionTo="/inspect"
        />
      ) : (
        <div className="section-stack">
          {current && (
            <div className="panel-raised flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="type-label">Pinned Current Inspection</span>
                  {current.sample && <DemoBadge label="Demo sample" />}
                </div>
                <StatusBadge status={current.result.status} />
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="type-meta font-mono tabular text-[#9FB0C9]">{current.id}</span>
                  <h2 className="type-section break-anywhere">{current.name}</h2>
                  <p className="type-dense font-mono tabular text-[#9FB0C9]">
                    {formatDateTime(current.ts)} · {current.type} · {formatFindingCount(current.result.total)} ·{' '}
                    {formatPercent(current.result.totalCoverage, 3)} area ·{' '}
                    {formatMs(current.result.timing.total)}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                  <Link to={`/report/${current.id}`} className="btn-primary">
                    <span className="icon-box" aria-hidden="true">
                      <FileText className="h-4 w-4" />
                    </span>
                    <span>Open report</span>
                  </Link>
                  <Link to="/chip3d" className="btn-secondary">
                    <span className="icon-box" aria-hidden="true">
                      <Box className="h-4 w-4" />
                    </span>
                    <span>3D Chip</span>
                  </Link>
                  <Link to="/repair" className="btn-secondary">
                    <span className="icon-box" aria-hidden="true">
                      <Wrench className="h-4 w-4" />
                    </span>
                    <span>RepairIQ</span>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {list.length > 0 && (
            <div className="section-stack">
              <h2 className="type-section">Stored Reports ({list.length})</h2>
              <div className="card-grid grid-cols-1 md:grid-cols-2">
                {list.map((r) => {
                  const inSession = sessionRecords.some((s) => s.id === r.id);
                  return (
                    <div key={r.id} className="panel flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="type-meta font-mono tabular text-[#9FB0C9]">{r.id}</span>
                        <StatusBadge status={r.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="type-card break-anywhere">{r.name}</span>
                        {r.sample && <DemoBadge label="Demo sample" />}
                      </div>
                      <div className="type-dense font-mono tabular text-[#9FB0C9]">
                        {formatDateTime(r.ts)} · {formatFindingCount(r.total)} · {formatPercent(r.coverage, 3)} area ·{' '}
                        {formatMs(r.ms)}
                      </div>
                      <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                        <Link
                          to={`/report/${r.id}`}
                          onClick={() => {
                            if (inSession) setCurrentById(r.id);
                          }}
                          className="btn-secondary"
                        >
                          <span className="icon-box" aria-hidden="true">
                            <FileText className="h-4 w-4" />
                          </span>
                          <span>View document</span>
                        </Link>
                        {inSession && (
                          <>
                            <Link
                              to="/chip3d"
                              onClick={() => setCurrentById(r.id)}
                              className="btn-secondary"
                            >
                              3D Chip
                            </Link>
                            <Link
                              to="/repair"
                              onClick={() => setCurrentById(r.id)}
                              className="btn-secondary"
                            >
                              RepairIQ
                            </Link>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
