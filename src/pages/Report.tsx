import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Copy, Printer } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { classLabel, formatBytes, formatDateTime, formatMs, formatPercent, statusLabel } from '../lib/format';
import { useRecord } from '../lib/record';

export const Report: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { current, sessionRecords, history } = useRecord();
  const [copied, setCopied] = useState(false);

  const fullRec = useMemo(() => {
    if (current && current.id === id) return current;
    return sessionRecords.find((r) => r.id === id) ?? null;
  }, [current, sessionRecords, id]);

  const compactRec = useMemo(() => {
    if (fullRec) return null;
    return history.find((r) => r.id === id) ?? null;
  }, [fullRec, history, id]);

  if (!fullRec && !compactRec) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-8">
        <EmptyState
          title={`Report "${id ?? ''}" not found`}
          description="This inspection ID is not in the current session or stored history. Open Reports or run a new inspection."
          actionLabel="View all reports"
          actionTo="/reports"
        />
      </div>
    );
  }

  const recId = fullRec ? fullRec.id : compactRec!.id;
  const recName = fullRec ? fullRec.name : compactRec!.name;
  const recTs = fullRec ? fullRec.ts : compactRec!.ts;
  const recType = fullRec ? fullRec.type : compactRec!.type;
  const recSample = fullRec ? fullRec.sample : compactRec!.sample;
  const recWidth = fullRec ? fullRec.width : compactRec!.width;
  const recHeight = fullRec ? fullRec.height : compactRec!.height;
  const recSize = fullRec ? fullRec.size : compactRec!.size;
  const recTotal = fullRec ? fullRec.result.total : compactRec!.total;
  const recStatus = fullRec ? fullRec.result.status : compactRec!.status;
  const recSeverity = fullRec ? fullRec.result.severity : compactRec!.severity;
  const recCoverage = fullRec ? fullRec.result.totalCoverage : compactRec!.coverage;
  const recMs = fullRec ? fullRec.result.timing.total : compactRec!.ms;

  const defects = fullRec
    ? fullRec.result.defects.map((d) => ({
        cls: d.cls,
        score: d.score,
        sev: d.severity,
        x: Math.round(d.centroid.x),
        y: Math.round(d.centroid.y),
        w: d.bbox.w,
        h: d.bbox.h,
      }))
    : compactRec!.defects.map((d) => ({
        cls: d.cls,
        score: d.score,
        sev: d.sev,
        x: Math.round(d.x + d.w / 2),
        y: Math.round(d.y + d.h / 2),
        w: d.w,
        h: d.h,
      }));

  const summaryParagraph =
    recTotal === 0
      ? `Automated surface inspection of "${recName}" (${recWidth}x${recHeight} px) flagged zero surface anomalies above the active detector threshold. Image classification does not establish electrical or functional behaviour, and a clear result is not a certified pass.`
      : `Automated surface inspection of "${recName}" (${recWidth}x${recHeight} px) flagged ${recTotal} finding${
          recTotal === 1 ? '' : 's'
        } covering ${formatPercent(recCoverage, 3)} of the analysed region, with overall status "${statusLabel(
          recStatus
        )}" and peak severity "${recSeverity}".`;

  const nextSteps =
    recTotal === 0
      ? [
          'Retain this capture with the lot record.',
          'Continue standard metrology and electrical test gates; optical surface clarity is not a functional pass.',
        ]
      : recSeverity === 'high'
      ? [
          'Hold the wafer or unit for engineering evaluation and high-magnification microscopy.',
          'Review RepairIQ guidance and compare against a known-good golden reference under matching optics.',
        ]
      : [
          'Inspect flagged coordinates under optical microscopy to verify surface vs. subsurface extent.',
          'Record disposition in the lot traveller before downstream packaging.',
        ];

  const plainReportText = [
    `WAFERIQ INSPECTION REPORT`,
    `Inspection ID: ${recId}`,
    `Image: ${recName}`,
    `Source: ${recSample ? 'Demo sample' : 'User upload'}`,
    `Date: ${formatDateTime(recTs)}`,
    `Type: ${recType}`,
    `Image Size: ${recWidth}x${recHeight} px (${formatBytes(recSize)})`,
    `Findings: ${recTotal}`,
    `Status: ${statusLabel(recStatus)} | Severity: ${recSeverity}`,
    `Area Flagged: ${formatPercent(recCoverage, 3)}`,
    `Analysis Time: ${formatMs(recMs)}`,
    ``,
    `SUMMARY`,
    summaryParagraph,
    ``,
    `PER-DEFECT FINDINGS`,
    ...(defects.length === 0
      ? ['None flagged.']
      : defects.map(
          (d, idx) =>
            `#${idx + 1} ${classLabel(d.cls)} | Relative Strength: ${d.score}/96 | Severity: ${d.sev} | Loc: (${d.x}, ${d.y}) | Size: ${d.w}x${d.h} px`
        )),
    ``,
    `SUGGESTED NEXT STEPS`,
    ...nextSteps.map((s) => `- ${s}`),
    ``,
    `NOTE: Findings are classical computer-vision detector predictions, not verified manufacturing defects. No accuracy figure is claimed.`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainReportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy unavailable
    }
  };

  return (
    <div className="mx-auto max-w-[960px] px-4 py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link to="/reports" className="btn-secondary text-xs">
          ← All reports
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void handleCopy()} className="btn-secondary text-xs">
            {copied ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied report text' : 'Copy report text'}</span>
          </button>
          <button type="button" onClick={() => window.print()} className="btn-primary text-xs">
            <Printer className="h-3.5 w-3.5" />
            <span>Print report</span>
          </button>
        </div>
      </div>

      {/* Print-friendly white document */}
      <article className="print-sheet rounded-2xl border border-slate-200 bg-white text-slate-900 p-6 sm:p-8 space-y-6 shadow-lg">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-slate-500">
              WAFERIQ Surface Inspection Record
            </div>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900">Inspection Report {recId}</h1>
            <p className="mt-0.5 text-sm text-slate-600">{recName}</p>
          </div>
          <div className="text-right font-mono text-xs text-slate-600 space-y-1">
            <div>
              Source:{' '}
              <span className="font-semibold text-slate-900">
                {recSample ? 'Demo sample' : 'User upload'}
              </span>
            </div>
            <div>{formatDateTime(recTs)}</div>
          </div>
        </header>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="text-[10px] uppercase text-slate-500">Type</div>
            <div className="mt-1 font-semibold capitalize text-slate-900">{recType}</div>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="text-[10px] uppercase text-slate-500">Status / Severity</div>
            <div className="mt-1 font-semibold text-slate-900">
              {statusLabel(recStatus)} / {recSeverity}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="text-[10px] uppercase text-slate-500">Findings / Area</div>
            <div className="mt-1 font-semibold text-slate-900">
              {recTotal} / {formatPercent(recCoverage, 3)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="text-[10px] uppercase text-slate-500">Timing / Size</div>
            <div className="mt-1 font-semibold text-slate-900">
              {formatMs(recMs)} · {recWidth}×{recHeight}
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="font-mono text-xs uppercase tracking-wider text-slate-500">Annotated Capture</h2>
          {fullRec?.annotated ? (
            <div className="rounded-xl border border-slate-200 bg-slate-950 p-2">
              <img
                src={fullRec.annotated}
                alt={`Annotated capture for ${recId}`}
                className="max-h-[420px] w-auto mx-auto rounded"
              />
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              Image preview is not retained in localStorage across page reloads. Numeric findings below were
              persisted from the original run ({formatBytes(recSize)} input).
            </div>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="font-mono text-xs uppercase tracking-wider text-slate-500">Summary</h2>
          <p className="text-sm text-slate-700 leading-relaxed">{summaryParagraph}</p>
        </section>

        <section className="space-y-2">
          <h2 className="font-mono text-xs uppercase tracking-wider text-slate-500">Per-Defect Findings</h2>
          {defects.length === 0 ? (
            <p className="text-sm text-slate-600">No findings flagged above detector threshold.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-300 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3">Relative Strength</th>
                    <th className="py-2 pr-3">Severity</th>
                    <th className="py-2 pr-3">Location</th>
                    <th className="py-2">Size</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {defects.map((d, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-3 text-slate-600">{idx + 1}</td>
                      <td className="py-2 pr-3 font-semibold text-slate-900">{classLabel(d.cls)}</td>
                      <td className="py-2 pr-3 text-slate-800">{d.score}/96</td>
                      <td className="py-2 pr-3 uppercase text-slate-800">{d.sev}</td>
                      <td className="py-2 pr-3 text-slate-700">
                        ({d.x}, {d.y}) px
                      </td>
                      <td className="py-2 text-slate-700">
                        {d.w}×{d.h} px
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="space-y-2">
          <h2 className="font-mono text-xs uppercase tracking-wider text-slate-500">Suggested Next Steps</h2>
          <ul className="list-disc pl-5 space-y-1 text-sm text-slate-700">
            {nextSteps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>

        <footer className="border-t border-slate-200 pt-4 text-xs text-slate-600 leading-relaxed">
          Findings are detector predictions, not verified manufacturing defects, and no accuracy figure is
          claimed. Image classification does not establish electrical or functional chip condition.
        </footer>
      </article>
    </div>
  );
};
