import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { DemoBadge, StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { formatDateTime } from '../lib/format';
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
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">Inspection Log</div>
          <h1 className="text-2xl font-semibold text-[#EAF2FF]">History</h1>
        </div>

        <button
          type="button"
          onClick={clearHistory}
          disabled={history.length === 0}
          className="btn-secondary text-xs"
          title={history.length === 0 ? 'History is already empty' : 'Clear stored inspection records'}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Clear history</span>
        </button>
      </div>

      {!storageAvailable && (
        <div
          role="alert"
          className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3.5 text-xs text-[#FDE68A]"
        >
          Browser local storage is unavailable in this environment. History is running in session memory only and
          will not persist across reloads.
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-2.5 text-xs text-[#9FB0C9]">
        Persistence keeps up to 8 most recent inspection records (numbers, IDs, and bounding coordinates only).
        Uploaded images are never written to localStorage.
      </div>

      <div className="panel p-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by inspection ID or filename..."
          className="w-full sm:w-72 rounded-lg border border-white/15 bg-[#0D1422] px-3 py-1.5 text-xs text-[#EAF2FF] placeholder:text-[#6B7D99]"
        />
        <div className="flex items-center gap-2">
          <span className="eyebrow">Sort</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date' | 'findings')}
            className="rounded-lg border border-white/15 bg-[#0D1422] px-3 py-1.5 text-xs text-[#EAF2FF]"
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
              ? 'History has been cleared. Run a new inspection in AI Inspection or click Reset demo in the header to restore seeded records.'
              : 'Clear the search filter to view stored records.'
          }
          actionLabel="Go to AI Inspection"
          actionTo="/inspect"
        />
      ) : (
        <>
          {/* Table for >= 860px */}
          <div className="hidden min-[860px]:block panel overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-[#0D1422] font-mono text-[11px] uppercase text-[#6B7D99]">
                <tr>
                  <th className="px-4 py-3">Inspection ID</th>
                  <th className="px-4 py-3">Image</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Findings</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-[#EAF2FF] whitespace-nowrap">{r.id}</td>
                    <td className="px-4 py-3 text-[#EAF2FF]">
                      <div className="flex items-center gap-2">
                        <span className="truncate max-w-[260px]">{r.name}</span>
                        {r.sample && <DemoBadge label="Demo sample" />}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#9FB0C9] whitespace-nowrap">
                      {formatDateTime(r.ts)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#9FB0C9] capitalize">{r.type}</td>
                    <td className="px-4 py-3 font-mono text-[#EAF2FF]">{r.total}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/report/${r.id}`}
                        className="font-mono text-xs text-[#00D9FF] hover:underline"
                      >
                        Open report →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards for < 860px */}
          <div className="min-[860px]:hidden space-y-3">
            {filtered.map((r) => (
              <div key={r.id} className="panel p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#00D9FF]">{r.id}</span>
                  <StatusBadge status={r.status} />
                </div>
                <div className="text-sm font-medium text-[#EAF2FF] break-words">{r.name}</div>
                <div className="flex flex-wrap items-center gap-2">
                  {r.sample && <DemoBadge label="Demo sample" />}
                  <span className="font-mono text-[11px] text-[#6B7D99] capitalize">{r.type}</span>
                </div>
                <div className="flex items-center justify-between pt-1 font-mono text-xs text-[#9FB0C9]">
                  <span>{formatDateTime(r.ts)}</span>
                  <span>{r.total} findings</span>
                </div>
                <div className="pt-1">
                  <Link to={`/report/${r.id}`} className="btn-secondary w-full text-xs">
                    Open report
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
