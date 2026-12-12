import React from 'react';
import { Link } from 'react-router-dom';
import { Box, FileText, Wrench } from 'lucide-react';
import { DemoBadge, StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { formatDateTime, formatMs, formatPercent } from '../lib/format';
import { useRecord } from '../lib/record';

export const Reports: React.FC = () => {
  const { current, history, setCurrentById, sessionRecords } = useRecord();
  const list = history.filter((r) => !current || r.id !== current.id);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-6">
      <div>
        <div className="eyebrow">Lot Documentation</div>
        <h1 className="text-2xl font-semibold text-[#EAF2FF]">Reports</h1>
      </div>

      {!current && history.length === 0 ? (
        <EmptyState
          title="No reports available"
          description="Run an inspection in AI Inspection or click Reset demo in the header to restore seeded reports."
          actionLabel="Open AI Inspection"
          actionTo="/inspect"
        />
      ) : (
        <>
          {current && (
            <div className="panel-surface border-[#00D9FF]/35 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="eyebrow text-[#00D9FF]">Pinned Current Inspection</span>
                  {current.sample && <DemoBadge label="Demo sample" />}
                </div>
                <StatusBadge status={current.result.status} />
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-mono text-sm text-[#00D9FF]">{current.id}</div>
                  <h2 className="text-lg font-semibold text-[#EAF2FF]">{current.name}</h2>
                  <p className="font-mono text-xs text-[#9FB0C9]">
                    {formatDateTime(current.ts)} · {current.type} · {current.result.total} findings ·{' '}
                    {formatPercent(current.result.totalCoverage, 3)} area ·{' '}
                    {formatMs(current.result.timing.total)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link to={`/report/${current.id}`} className="btn-primary text-xs">
                    <FileText className="h-3.5 w-3.5" />
                    <span>Open report</span>
                  </Link>
                  <Link to="/chip3d" className="btn-secondary text-xs">
                    <Box className="h-3.5 w-3.5" />
                    <span>3D Chip</span>
                  </Link>
                  <Link to="/repair" className="btn-secondary text-xs">
                    <Wrench className="h-3.5 w-3.5" />
                    <span>RepairIQ</span>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {list.length > 0 && (
            <div className="space-y-3">
              <div className="eyebrow">Stored Reports ({list.length})</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {list.map((r) => {
                  const inSession = sessionRecords.some((s) => s.id === r.id);
                  return (
                    <div key={r.id} className="panel p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#00D9FF]">{r.id}</span>
                        <StatusBadge status={r.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[#EAF2FF]">{r.name}</span>
                        {r.sample && <DemoBadge label="Demo sample" />}
                      </div>
                      <div className="font-mono text-xs text-[#9FB0C9]">
                        {formatDateTime(r.ts)} · {r.total} findings · {formatPercent(r.coverage, 3)} area ·{' '}
                        {formatMs(r.ms)}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Link
                          to={`/report/${r.id}`}
                          onClick={() => {
                            if (inSession) setCurrentById(r.id);
                          }}
                          className="btn-secondary text-xs"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>View document</span>
                        </Link>
                        {inSession && (
                          <>
                            <Link
                              to="/chip3d"
                              onClick={() => setCurrentById(r.id)}
                              className="btn-secondary text-xs"
                            >
                              3D Chip
                            </Link>
                            <Link
                              to="/repair"
                              onClick={() => setCurrentById(r.id)}
                              className="btn-secondary text-xs"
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
        </>
      )}
    </div>
  );
};
