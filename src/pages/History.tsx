import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { DemoBadge, StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { formatDateTime, formatFindingCount } from '../lib/format';
import { useRecord } from '../lib/record';

export const History: React.FC = () => {
  const { history, storageAvailable, clearHistory } = useRecord();
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'findings'>('date');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = history.filter(
      (r) => !q || r.id.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      if (sortBy === 'findings') return b.total - a.total;
      return new Date(b.ts).getTime() - new Date(a.ts).getTime();
    });
  }, [history, search, sortBy]);

  return (
    <div className="page-shell">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <span className="type-label">Inspection Log</span>
          <h1 className="type-page">History</h1>
        </div>

        <button
          type="button"
          onClick={clearHistory}
          disabled={history.length === 0}
          className="btn-secondary"
          title={history.length === 0 ? 'History is already empty' : 'Clear stored inspection records'}
        >
          <span className="icon-box" aria-hidden="true">
            <Trash2 className="h-4 w-4" />
          </span>
          <span>Clear history</span>
        </button>
      </div>

      {!storageAvailable && (
        <div role="alert" className="error-banner">
          Browser local storage is unavailable in this environment; history is running in session memory only and
          will not persist across reloads.
        </div>
      )}

      <p className="type-body">
        Persistence keeps up to 8 most recent inspection records (numbers, IDs, and bounding coordinates only).
        Uploaded images are never written to localStorage.
      </p>

      <div className="panel flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by inspection ID or filename..."
          aria-label="Search history by ID or filename"
          className="ctrl-input w-full sm:w-72 placeholder:text-[#7C8DA6]"
        />
        <div className="flex items-center gap-2">
          <label htmlFor="history-sort" className="type-label">
            Sort
          </label>
          <select
            id="history-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date' | 'findings')}
            className="ctrl-input"
          >
            <option value="date">Date (newest first)</option>
            <option value="findings">Findings (highest first)</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No history records match"
          description={
            history.length === 0
              ? 'History has been cleared; run a new inspection or reset demo data to restore seeded records.'
              : 'Clear the search filter to view stored records.'
          }
          actionLabel="Go to AI Inspection"
          actionTo="/inspect"
        />
      ) : (
        <>
          <div className="hidden min-[860px]:block panel !p-0 overflow-hidden">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Inspection ID</th>
                  <th>Image</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th className="text-right">Findings</th>
                  <th>Status</th>
                  <th className="text-right">Report</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="row-clickable">
                    <td className="font-mono type-meta text-[#00D9FF] whitespace-nowrap">{r.id}</td>
                    <td>
                      <div className="flex items-center gap-2 max-w-[280px]">
                        <span className="truncate text-[#EAF2FF]" title={r.name}>
                          {r.name}
                        </span>
                        {r.sample && <DemoBadge label="Demo sample" />}
                      </div>
                    </td>
                    <td className="font-mono tabular text-[#9FB0C9] whitespace-nowrap">
                      {formatDateTime(r.ts)}
                    </td>
                    <td className="font-mono text-[#9FB0C9] capitalize">{r.type}</td>
                    <td className="text-right font-mono tabular text-[#EAF2FF]">{r.total}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <Link to={`/report/${r.id}`} className="btn-secondary">
                        Open report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="min-[860px]:hidden flex flex-col gap-3">
            {filtered.map((r) => (
              <div key={r.id} className="panel flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono type-meta text-[#00D9FF]">{r.id}</span>
                  <StatusBadge status={r.status} />
                </div>
                <div className="type-card break-anywhere">{r.name}</div>
                <div className="flex flex-wrap items-center gap-2 type-dense font-mono tabular text-[#9FB0C9]">
                  {r.sample && <DemoBadge label="Demo sample" />}
                  <span className="capitalize">{r.type}</span>
                  <span>·</span>
                  <span>{formatDateTime(r.ts)}</span>
                  <span>·</span>
                  <span>{formatFindingCount(r.total)}</span>
                </div>
                <Link to={`/report/${r.id}`} className="btn-secondary w-full">
                  Open report
                </Link>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
