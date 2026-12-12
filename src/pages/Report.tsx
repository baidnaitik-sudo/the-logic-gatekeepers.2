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
      <div className="page-shell">
        <EmptyState
          title={`Report "${id ?? ''}" not found`}
          description="This inspection ID is not in the current session or stored history."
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
  const recTruncated = fullRec ? Boolean(fullRec.result.truncated) : false;
  const recExcluded = fullRec ? fullRec.excludedDefects.length : compactRec!.userExcluded ?? 0;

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
      : `Automated surface inspection of "${recName}" (${recWidth}x${recHeight} px) flagged ${
          recTruncated ? '6+ findings (showing 6)' : recTotal === 1 ? '1 finding' : `${recTotal} findings`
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
    <div className="page-shell !max-w-[960px]">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link to="/reports" className="btn-secondary">
          All reports
        </Link>
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
          <button type="button" onClick={() => void handleCopy()} className="btn-secondary">
            <span className="icon-box" aria-hidden="true">
              {copied ? <Check className="h-4 w-4 text-[#34D399]" /> : <Copy className="h-4 w-4" />}
            </span>
            <span>{copied ? 'Copied report text' : 'Copy report text'}</span>
          </button>
          <button type="button" onClick={() => window.print()} className="btn-primary">
            <span className="icon-box" aria-hidden="true">
              <Printer className="h-4 w-4" />
            </span>
            <span>Print report</span>
          </button>
        </div>
      </div>

      <article className="print-sheet rounded-[16px] border border-slate-200 bg-white text-slate-900 p-4 md:p-8 flex flex-col gap-6 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex flex-col gap-1">
            <span className="type-label !text-slate-500">WAFERIQ Surface Inspection Record</span>
            <h1 className="type-page !text-slate-900 break-anywhere">Inspection Report {recId}</h1>
            <p className="type-body !text-slate-600 break-anywhere">{recName}</p>
          </div>
          <div className="flex flex-col gap-1 font-mono type-meta !text-slate-600">
            <div>
              Source:{' '}
              <span className="font-semibold text-slate-900">
                {recSample ? 'Demo sample' : 'User upload'}
              </span>
            </div>
            <div>{formatDateTime(recTs)}</div>
          </div>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 font-mono tabular">
          <div className="rounded-[12px] border border-slate-200 p-4 flex flex-col gap-1">
            <span className="type-label !text-slate-500">Type</span>
            <span className="type-dense font-semibold capitalize text-slate-900">{recType}</span>
          </div>
          <div className="rounded-[12px] border border-slate-200 p-4 flex flex-col gap-1">
            <span className="type-label !text-slate-500">Status / Severity</span>
            <span className="type-dense font-semibold text-slate-900">
              {statusLabel(recStatus)} / {recSeverity}
            </span>
          </div>
          <div className="rounded-[12px] border border-slate-200 p-4 flex flex-col gap-1">
            <span className="type-label !text-slate-500">Findings / Area</span>
            <span className="type-dense font-semibold text-slate-900">
              {recTotal} / {formatPercent(recCoverage, 3)}
            </span>
          </div>
          <div className="rounded-[12px] border border-slate-200 p-4 flex flex-col gap-1">
            <span className="type-label !text-slate-500">Timing / Size</span>
            <span className="type-dense font-semibold text-slate-900">
              {formatMs(recMs)} · {recWidth}×{recHeight}
            </span>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="type-label !text-slate-500">Annotated Capture</h2>
          {fullRec?.annotated ? (
            <div className="rounded-[12px] border border-slate-200 bg-slate-950 p-2">
              <img
                src={fullRec.annotated}
                alt={`Annotated capture for ${recId}`}
                className="max-h-[420px] w-auto mx-auto rounded-[6px]"
              />
            </div>
          ) : (
            <p className="type-meta !text-slate-600 rounded-[12px] border border-slate-200 bg-slate-50 p-4">
              Image preview is not retained in localStorage across page reloads. Numeric findings below were
              persisted from the original run ({formatBytes(recSize)} input).
            </p>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="type-label !text-slate-500">Summary</h2>
          <p className="type-body !text-slate-700">{summaryParagraph}</p>
          {recExcluded > 0 && (
            <p className="type-meta font-mono !text-slate-600">
              {recExcluded} {recExcluded === 1 ? 'finding' : 'findings'} excluded by the operator.
            </p>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="type-label !text-slate-500">Per-Defect Findings</h2>
          {defects.length === 0 ? (
            <p className="type-body !text-slate-600">No findings flagged above detector threshold.</p>
          ) : (
            <>
              <div className="hidden min-[860px]:block">
                <table className="w-full border-collapse text-left font-mono">
                  <thead>
                    <tr className="h-9 border-b border-slate-300 type-label !text-slate-500">
                      <th className="px-4">#</th>
                      <th className="px-4">Class</th>
                      <th className="px-4 text-right">Relative Strength</th>
                      <th className="px-4">Severity</th>
                      <th className="px-4">Location</th>
                      <th className="px-4 text-right">Size</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 type-dense tabular">
                    {defects.map((d, idx) => (
                      <tr key={idx} className="h-11">
                        <td className="px-4 text-slate-600">{idx + 1}</td>
                        <td className="px-4 font-semibold text-slate-900">{classLabel(d.cls)}</td>
                        <td className="px-4 text-right text-slate-800">{d.score}/96</td>
                        <td className="px-4 uppercase text-slate-800">{d.sev}</td>
                        <td className="px-4 text-slate-700">
                          ({d.x}, {d.y}) px
                        </td>
                        <td className="px-4 text-right text-slate-700">
                          {d.w}×{d.h} px
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="min-[860px]:hidden flex flex-col gap-2">
                {defects.map((d, idx) => (
                  <div key={idx} className="rounded-[10px] border border-slate-200 p-3 font-mono type-dense">
                    <div className="flex justify-between font-semibold text-slate-900">
                      <span>
                        #{idx + 1} {classLabel(d.cls)}
                      </span>
                      <span className="uppercase">{d.sev}</span>
                    </div>
                    <div className="text-slate-600 tabular">
                      Strength {d.score}/96 · ({d.x}, {d.y}) px · {d.w}×{d.h} px
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="type-label !text-slate-500">Suggested Next Steps</h2>
          <ul className="list-disc pl-5 flex flex-col gap-1 type-body !text-slate-700">
            {nextSteps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>

        <footer className="border-t border-slate-200 pt-4 type-meta !text-slate-600 max-w-[65ch]">
          Findings are detector predictions, not verified manufacturing defects, and no accuracy figure is
          claimed. Image classification does not establish electrical or functional chip condition.
        </footer>
      </article>
    </div>
  );
};
