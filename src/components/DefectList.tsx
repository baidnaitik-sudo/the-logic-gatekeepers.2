import React from 'react';
import type { DefectItem } from '../lib/detector';
import { classLabel, formatPercent } from '../lib/format';
import type { ExcludedEntry } from '../lib/record';
import { ClassBadge, SeverityBadge } from './Badge';
import { EmptyState } from './EmptyState';

interface DefectListProps {
  defects: DefectItem[];
  excludedDefects?: ExcludedEntry[];
  umPerPixel?: number;
  selectedIdx: number | null;
  onSelect: (idx: number) => void;
  onMarkNotDefect?: (idx: number) => void;
  onRestoreExcluded?: (ruleId: string) => void;
}

export const DefectList: React.FC<DefectListProps> = ({
  defects,
  excludedDefects = [],
  umPerPixel,
  selectedIdx,
  onSelect,
  onMarkNotDefect,
  onRestoreExcluded,
}) => {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="type-label">Detected findings ({defects.length})</span>
          <span className="type-meta font-mono text-[#7C8DA6]">Score = relative detector strength</span>
        </div>

        {defects.length === 0 ? (
          <EmptyState
            title="No surface findings flagged"
            description="No anomalies exceeded the active detector threshold; switch sensitivity or inspect another capture."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {defects.map((d, idx) => {
              const active = selectedIdx === idx;
              const isLumOnly = d.flags?.includes('luminance-only');
              return (
                <div
                  key={`${d.cls}-${idx}-${d.bbox.x}-${d.bbox.y}`}
                  className={`card-clickable flex w-full flex-col gap-2 ${
                    active ? 'card-clickable-active' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(idx)}
                    className="flex w-full flex-col gap-2 text-left"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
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
                        {umPerPixel && umPerPixel > 0
                          ? ` (${(d.bbox.w * umPerPixel).toFixed(1)}×${(d.bbox.h * umPerPixel).toFixed(1)} µm)`
                          : ' (not calibrated)'}
                      </div>
                      <div className="text-right">{formatPercent(d.coverage, 3)}</div>
                    </div>
                    {isLumOnly && (
                      <div className="type-meta font-mono text-[#F59E0B]">
                        brightness edge only, no colour signature
                      </div>
                    )}
                  </button>

                  {onMarkNotDefect && (
                    <div className="hairline flex justify-end">
                      <button
                        type="button"
                        onClick={() => onMarkNotDefect(idx)}
                        className="btn-secondary"
                        title="Suppress this finding on this device and store a local nuisance rule"
                      >
                        Not a defect
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {excludedDefects.length > 0 && (
        <div className="hairline flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="type-label">Excluded by your marks ({excludedDefects.length})</span>
          </div>
          <div className="flex flex-col gap-2">
            {excludedDefects.map((entry, idx) => (
              <div
                key={`${entry.ruleId}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] py-2"
              >
                <div className="flex flex-col gap-1">
                  <span className="type-dense font-mono text-[#9FB0C9]">
                    {classLabel(entry.defect.cls)} · ({Math.round(entry.defect.centroid.x)},{' '}
                    {Math.round(entry.defect.centroid.y)}) px · {entry.defect.bbox.w}×
                    {entry.defect.bbox.h} px
                  </span>
                </div>
                {onRestoreExcluded && (
                  <button
                    type="button"
                    onClick={() => onRestoreExcluded(entry.ruleId)}
                    className="btn-secondary"
                  >
                    Restore
                  </button>
                )}
              </div>
            ))}
          </div>
          <p className="type-meta text-[#7C8DA6]">
            These are rules you set on this device. Nothing is learned, nothing is trained, and nothing
            leaves the browser.
          </p>
        </div>
      )}
    </div>
  );
};
