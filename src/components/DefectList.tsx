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
        description="No anomalies exceeded the active detector threshold; adjust Z-threshold or inspect another capture."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-label">Detected findings ({defects.length})</span>
        <span className="type-meta font-mono text-[#7C8DA6]">Score = relative detector strength</span>
      </div>
      <div className="flex flex-col gap-2">
        {defects.map((d, idx) => {
          const active = selectedIdx === idx;
          return (
            <button
              key={`${d.cls}-${idx}-${d.bbox.x}-${d.bbox.y}`}
              type="button"
              onClick={() => onSelect(idx)}
              className={`card-clickable flex w-full flex-col gap-2 text-left ${
                active ? 'card-clickable-active' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="type-dense font-mono tabular text-[#9FB0C9]">#{idx + 1}</span>
                  <ClassBadge cls={d.cls} />
                  <SeverityBadge severity={d.severity} />
                </div>
                <div className="type-dense font-mono tabular text-[#EAF2FF]">
                  Strength {d.score}/96
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 type-dense font-mono tabular text-[#9FB0C9]">
                <div>
                  ({Math.round(d.centroid.x)}, {Math.round(d.centroid.y)})
                </div>
                <div>
                  {d.bbox.w}×{d.bbox.h} px
                </div>
                <div className="text-right">{formatPercent(d.coverage, 3)}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
