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
      return 'border-white/15 bg-white/[0.04] text-[#9FB0C9]';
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
      <div className="page-shell">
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
    <div className="page-shell">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-col gap-2">
          <span className="type-label">RepairIQ Engineering Triage</span>
          <h1 className="type-page">Detect the Damage. Understand the Solution.</h1>
        </div>
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <div className="flex flex-wrap items-center gap-2">
            <span className="type-meta font-mono tabular text-[#9FB0C9]">{current.id}</span>
            {current.sample && <DemoBadge label="Demo sample" />}
            <StatusBadge status={current.result.status} />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button type="button" onClick={() => window.print()} className="btn-secondary">
              <span className="icon-box" aria-hidden="true">
                <Printer className="h-4 w-4" />
              </span>
              <span>Print guidance</span>
            </button>
            <Link to={`/report/${current.id}`} className="btn-primary">
              <span className="icon-box" aria-hidden="true">
                <FileText className="h-4 w-4" />
              </span>
              <span>Full report</span>
            </Link>
          </div>
        </div>
      </div>

      <p className="type-body">
        RepairIQ provides preliminary engineering guidance requiring qualified verification. It does not promise
        recoverability, prescribe physical or chemical procedures, or certify electrical function.
      </p>

      <div className="card-grid grid-cols-1 sm:grid-cols-3">
        <Kpi label="Overall category" value={assessment.overallLabel} accent="warning" />
        <Kpi label="Findings assessed" value={assessment.findings.length} />
        <Kpi label="Flagged surface area" value={formatPercent(current.result.totalCoverage, 3)} />
      </div>

      <div className="panel-raised flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="type-label">Suggested Disposition</span>
          <span className={`chip ${categoryStyle(assessment.overallCategory)}`}>
            {assessment.overallLabel}
          </span>
        </div>
        <p className="type-body text-[#EAF2FF]">{assessment.disposition}</p>
      </div>

      {assessment.findings.length === 0 ? (
        <div className="panel">
          <p className="type-body">
            No surface anomalies were flagged in this inspection. Keep the capture with the lot record; optical
            inspection does not verify electrical continuity or functional yield.
          </p>
        </div>
      ) : (
        <div className="section-stack">
          {assessment.findings.map((f) => {
            const defect = current.result.defects[f.index - 1];
            return (
              <div key={f.index} className="panel flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="type-dense font-mono text-[#9FB0C9]">Finding #{f.index}</span>
                    <ClassBadge cls={f.cls} />
                    {defect && <SeverityBadge severity={defect.severity} />}
                    {defect && (
                      <span className="type-meta font-mono tabular text-[#7C8DA6]">
                        Strength {defect.score}/96 · ({Math.round(defect.centroid.x)},{' '}
                        {Math.round(defect.centroid.y)}) px
                      </span>
                    )}
                  </div>
                  <span className={`chip ${categoryStyle(f.category)}`}>{f.categoryLabel}</span>
                </div>

                <div className="hairline grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-4 flex flex-col gap-2">
                    <span className="type-label">Possible Effect on Chip</span>
                    <p className="type-body">{f.possibleEffect}</p>
                    <p className="type-meta font-mono text-[#9FB0C9]">{f.rationale}</p>
                  </div>

                  <div className="lg:col-span-4 flex flex-col gap-2">
                    <span className="type-label">Plausible Manufacturing Causes</span>
                    <ul className="flex flex-col gap-1 list-disc pl-4 type-body">
                      {f.causes.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="lg:col-span-4 flex flex-col gap-2">
                    <span className="type-label">Recommended Evaluation Steps</span>
                    <ul className="flex flex-col gap-1 list-disc pl-4 type-body">
                      {f.evaluationSteps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                    <p className="type-meta text-[#7C8DA6]">{f.feasibility}</p>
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
