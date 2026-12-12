import React from 'react';
import type { DefectItem } from '../lib/detector';
import { formatPercent } from '../lib/format';
import { ClassBadge, SeverityBadge } from './Badge';
import { EmptyState } from './EmptyState';

interface DefectListProps {
  defects: DefectItem[];
  selectedIdx: number | null;
  onSelect: (idx: number) => void;
}

export const DefectList: React.FC<DefectListProps> = ({ defects, selectedIdx, onSelect }) => {
  if (defects.length === 0) {
    return (
      <EmptyState
        title="No surface findings flagged"
        description="The detector found no anomalies above the active threshold. Image inspection does not verify electrical or functional behaviour; lower the Z-threshold in detector options or upload another capture to inspect."
      />
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <span className="eyebrow">Detected findings ({defects.length})</span>
        <span className="font-mono text-[11px] text-[#6B7D99]">Score = relative detector strength</span>
      </div>
      {defects.map((d, idx) => {
        const active = selectedIdx === idx;
        return (
          <button
            key={`${d.cls}-${idx}-${d.bbox.x}-${d.bbox.y}`}
            type="button"
            onClick={() => onSelect(idx)}
            className={`w-full rounded-xl border p-3 text-left transition ${
              active
                ? 'border-[#00D9FF]/60 bg-[#00D9FF]/10'
                : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-[#9FB0C9]">#{idx + 1}</span>
                <ClassBadge cls={d.cls} />
                <SeverityBadge severity={d.severity} />
              </div>
              <div className="font-mono text-xs text-[#EAF2FF]">
                Strength <span className="text-[#00D9FF]">{d.score}</span>/96
              </div>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-[11px] text-[#9FB0C9]">
              <div>
                Loc: ({Math.round(d.centroid.x)}, {Math.round(d.centroid.y)})
              </div>
              <div>
                Size: {d.bbox.w}×{d.bbox.h} px
              </div>
              <div className="text-right">Area: {formatPercent(d.coverage, 3)}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
