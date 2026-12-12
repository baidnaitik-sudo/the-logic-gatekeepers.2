import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Printer } from 'lucide-react';
import { ClassBadge, DemoBadge, SeverityBadge, StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { Kpi } from '../components/Kpi';
import { formatPercent } from '../lib/format';
import { useRecord } from '../lib/record';
import { buildRepairAssessment, type RecoveryCategory } from '../lib/repair';

function categoryStyle(cat: RecoveryCategory | 'none'): string {
  switch (cat) {
    case 'recoverable':
      return 'border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]';
    case 'expert':
      return 'border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#F59E0B]';
    case 'replacement':
      return 'border-[#EF4444]/35 bg-[#EF4444]/10 text-[#EF4444]';
    default:
      return 'border-[#00D9FF]/35 bg-[#00D9FF]/10 text-[#00D9FF]';
  }
}

export const RepairIQ: React.FC = () => {
  const { current } = useRecord();

  const assessment = useMemo(() => {
    if (!current) return null;
    return buildRepairAssessment(current.result);
  }, [current]);

  if (!current || !assessment) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8">
        <EmptyState
          title="No current inspection for RepairIQ"
          description="Load a sample or upload an image in AI Inspection to generate preliminary triage and evaluation guidance."
          actionLabel="Open AI Inspection"
          actionTo="/inspect"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <div className="eyebrow">RepairIQ Engineering Triage</div>
          <h1 className="text-2xl font-semibold text-[#EAF2FF]">Detect the Damage. Understand the Solution.</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-[#9FB0C9]">{current.id}</span>
          {current.sample && <DemoBadge label="Demo sample" />}
          <StatusBadge status={current.result.status} />
          <button type="button" onClick={() => window.print()} className="btn-secondary text-xs">
            <Printer className="h-3.5 w-3.5" />
            <span>Print guidance</span>
          </button>
          <Link to={`/report/${current.id}`} className="btn-primary text-xs">
            <FileText className="h-3.5 w-3.5" />
            <span>Full report</span>
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#0D1422] p-4 text-xs text-[#9FB0C9] leading-relaxed">
        RepairIQ provides preliminary engineering guidance requiring qualified verification. It does not promise
        recoverability, prescribe physical or chemical procedures, or certify electrical function.
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Kpi label="Overall category" value={assessment.overallLabel} accent="warning" />
        <Kpi label="Findings assessed" value={assessment.findings.length} accent="cyan" />
        <Kpi
          label="Flagged surface area"
          value={formatPercent(current.result.totalCoverage, 3)}
          accent="violet"
        />
      </div>

      <div className="panel-surface p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="eyebrow">Suggested Disposition</span>
          <span
            className={`rounded-md border px-2.5 py-0.5 font-mono text-xs ${categoryStyle(
              assessment.overallCategory
            )}`}
          >
            {assessment.overallLabel}
          </span>
        </div>
        <p className="text-sm text-[#EAF2FF] leading-relaxed">{assessment.disposition}</p>
      </div>

      {assessment.findings.length === 0 ? (
        <div className="panel p-5 text-sm text-[#9FB0C9]">
          No surface anomalies were flagged in this inspection. Keep the capture with the lot record; optical
          inspection does not verify electrical continuity or functional yield.
        </div>
      ) : (
        <div className="space-y-4">
          {assessment.findings.map((f) => {
            const defect = current.result.defects[f.index - 1];
            return (
              <div key={f.index} className="panel p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-[#9FB0C9]">Finding #{f.index}</span>
                    <ClassBadge cls={f.cls} />
                    {defect && <SeverityBadge severity={defect.severity} />}
                    {defect && (
                      <span className="font-mono text-xs text-[#6B7D99]">
                        Strength {defect.score}/96 · ({Math.round(defect.centroid.x)},{' '}
                        {Math.round(defect.centroid.y)}) px
                      </span>
                    )}
                  </div>
                  <span className={`rounded-md border px-2.5 py-0.5 font-mono text-xs ${categoryStyle(f.category)}`}>
                    {f.categoryLabel}
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-4 space-y-2">
                    <div className="eyebrow">Possible Effect on Chip</div>
                    <p className="text-xs sm:text-sm text-[#9FB0C9] leading-relaxed">{f.possibleEffect}</p>
                    <div className="pt-1 font-mono text-[11px] text-[#00D9FF]">{f.rationale}</div>
                  </div>

                  <div className="lg:col-span-4 space-y-2">
                    <div className="eyebrow">Plausible Manufacturing Causes</div>
                    <ul className="list-disc pl-4 space-y-1 text-xs sm:text-sm text-[#9FB0C9]">
                      {f.causes.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="lg:col-span-4 space-y-2">
                    <div className="eyebrow">Recommended Evaluation Steps</div>
                    <ul className="list-disc pl-4 space-y-1 text-xs sm:text-sm text-[#9FB0C9]">
                      {f.evaluationSteps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                    <p className="pt-1 text-xs text-[#6B7D99]">{f.feasibility}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
