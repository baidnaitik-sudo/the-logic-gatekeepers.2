import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, Upload } from 'lucide-react';
import { DemoBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { Kpi } from '../components/Kpi';
import { formatPercent } from '../lib/format';
import { useRecord } from '../lib/record';

export const GoldenReference: React.FC = () => {
  const {
    current,
    customGoldenRefUrl,
    activeGoldenRefUrl,
    setGoldenReference,
    rerunGoldenOnCurrent,
  } = useRecord();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const diffCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sigmaFactor, setSigmaFactor] = useState<number>(current?.golden?.sigmaFactor ?? 4.0);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const golden = current?.golden ?? null;

  useEffect(() => {
    const canvas = diffCanvasRef.current;
    if (!canvas || !current || !golden) return;
    const img = new Image();
    img.onload = () => {
      canvas.width = golden.width;
      canvas.height = golden.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, golden.width, golden.height);

      const hm = golden.heatmap;
      const hmCanvas = document.createElement('canvas');
      hmCanvas.width = hm.width;
      hmCanvas.height = hm.height;
      const hctx = hmCanvas.getContext('2d');
      if (hctx) {
        hctx.putImageData(new ImageData(new Uint8ClampedArray(hm.data), hm.width, hm.height), 0, 0);
        ctx.drawImage(hmCanvas, 0, 0, golden.width, golden.height);
      }

      golden.deviations.forEach((d) => {
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 2;
        ctx.strokeRect(d.bbox.x - 3, d.bbox.y - 3, d.bbox.w + 6, d.bbox.h + 6);
        ctx.fillStyle = 'rgba(7,11,20,0.9)';
        ctx.fillRect(d.bbox.x - 3, Math.max(0, d.bbox.y - 21), 42, 16);
        ctx.fillStyle = '#F59E0B';
        ctx.font = '600 11px ui-monospace, monospace';
        ctx.fillText(`D${d.id}`, d.bbox.x + 2, Math.max(12, d.bbox.y - 9));
      });
    };
    img.src = current.sourceUrl;
  }, [current, golden]);

  const handleUploadReference = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!/\.(jpe?g|png)$/i.test(file.name) && !['image/jpeg', 'image/png'].includes(file.type)) {
      setStatusNote(`File "${file.name}" is not JPG or PNG.`);
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setStatusNote(`File "${file.name}" exceeds 12 MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setBusy(true);
      setStatusNote(null);
      try {
        await setGoldenReference(reader.result);
        setStatusNote(`Reference updated to "${file.name}" and saved in local storage.`);
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseCurrentAsRef = async () => {
    if (!current) return;
    setBusy(true);
    try {
      await setGoldenReference(current.sourceUrl);
      setStatusNote(`Set "${current.name}" as the golden reference.`);
    } finally {
      setBusy(false);
    }
  };

  const handleRevertBundled = async () => {
    setBusy(true);
    try {
      await setGoldenReference(null);
      setStatusNote('Reverted to the bundled known-good reference wafer.');
    } finally {
      setBusy(false);
    }
  };

  const handleThresholdChange = async (val: number) => {
    setSigmaFactor(val);
    setBusy(true);
    try {
      await rerunGoldenOnCurrent(val);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">Die-to-Golden Comparison</div>
          <h1 className="text-2xl font-semibold text-[#EAF2FF]">Golden Reference</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!customGoldenRefUrl && <DemoBadge label="Bundled reference active" />}
          {current && <span className="font-mono text-xs text-[#9FB0C9]">Inspection: {current.id}</span>}
        </div>
      </div>

      <div className="panel-surface p-4 text-sm text-[#9FB0C9] leading-relaxed">
        <strong className="text-[#EAF2FF]">Die-to-golden comparison.</strong> A production method: compare
        this die against a known-good reference and look at what differs. It is only valid when the reference
        is the same design, from the same process and captured with the same optics. Registration error,
        lighting drift and focus differences all show up as false deviations.
      </div>

      {statusNote && (
        <div className="rounded-xl border border-[#00D9FF]/35 bg-[#00D9FF]/10 px-4 py-2.5 text-xs text-[#EAF2FF]">
          {statusNote}
        </div>
      )}

      <div className="panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => {
              handleUploadReference(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="btn-secondary text-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload reference image</span>
          </button>
          {current && (
            <button
              type="button"
              onClick={() => void handleUseCurrentAsRef()}
              disabled={busy}
              className="btn-secondary text-xs"
            >
              Set current image as reference
            </button>
          )}
          {customGoldenRefUrl && (
            <button
              type="button"
              onClick={() => void handleRevertBundled()}
              disabled={busy}
              className="btn-secondary text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Use bundled reference</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 min-w-[230px]">
          <span className="eyebrow shrink-0">MAD Threshold</span>
          <input
            type="range"
            min={2.5}
            max={6.5}
            step={0.5}
            value={sigmaFactor}
            onChange={(e) => void handleThresholdChange(Number(e.target.value))}
            className="w-28 accent-[#00D9FF]"
            aria-label="Golden deviation sigma multiplier"
          />
          <span className="font-mono text-xs text-[#00D9FF] w-10">{sigmaFactor.toFixed(1)}σ</span>
        </div>
      </div>

      {!current ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 panel p-4 space-y-2">
            <div className="eyebrow">Known-Good Reference</div>
            <img src={activeGoldenRefUrl} alt="Golden reference wafer" className="w-full rounded-lg border border-white/10" />
          </div>
          <div className="lg:col-span-7">
            <EmptyState
              title="No active inspection to compare"
              description="The bundled golden reference is loaded, but no inspection capture is active. Open AI Inspection to run an image first."
              actionLabel="Go to AI Inspection"
              actionTo="/inspect"
            />
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Deviations found" value={golden?.count ?? 0} accent="warning" />
            <Kpi
              label="Area deviating"
              value={golden ? formatPercent(golden.deviationAreaPct, 3) : '0.000%'}
              accent="cyan"
            />
            <Kpi
              label="Adaptive threshold"
              value={golden ? `${golden.threshold} DN` : '—'}
              sub={golden ? `MAD σ = ${golden.sigma} × ${golden.sigmaFactor}` : undefined}
            />
            <Kpi
              label="Detector findings (separate)"
              value={current.result.total}
              sub="Not merged with golden diff"
              accent="violet"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="panel p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="eyebrow">Known-good reference</span>
                <span className="font-mono text-[11px] text-[#6B7D99]">
                  {customGoldenRefUrl ? 'Custom saved reference' : 'Bundled golden wafer'}
                </span>
              </div>
              <div className="rounded-xl overflow-hidden border border-white/10 bg-[#050810]">
                <img
                  src={activeGoldenRefUrl}
                  alt="Known-good reference"
                  className="w-full max-h-[420px] object-contain mx-auto"
                />
              </div>
            </div>

            <div className="panel p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="eyebrow">Diff heatmap &amp; deviation boxes</span>
                <span className="font-mono text-[11px] text-[#6B7D99]">
                  {golden ? `${golden.width}×${golden.height} px` : ''}
                </span>
              </div>
              <div className="rounded-xl overflow-hidden border border-white/10 bg-[#050810] flex items-center justify-center">
                <canvas ref={diffCanvasRef} className="max-h-[420px] max-w-full" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 panel p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="eyebrow">Golden Deviations ({golden?.deviations.length ?? 0} shown)</span>
                <span className="font-mono text-[11px] text-[#6B7D99]">
                  Kept separate from CV detector findings
                </span>
              </div>
              {!golden || golden.deviations.length === 0 ? (
                <p className="text-sm text-[#9FB0C9]">
                  No pixel deviations exceeded the adaptive MAD threshold ({golden?.threshold ?? '—'} DN) inside
                  the shared masked region.
                </p>
              ) : (
                <div className="space-y-2">
                  {golden.deviations.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-[#F59E0B]/25 bg-white/[0.02] p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="font-mono text-xs text-[#F59E0B]">Deviation D{d.id}</div>
                      <div className="font-mono text-xs text-[#9FB0C9]">
                        Loc ({Math.round(d.centroid.x)}, {Math.round(d.centroid.y)}) · {d.bbox.w}×{d.bbox.h} px
                      </div>
                      <div className="font-mono text-xs text-[#EAF2FF]">
                        Area {d.area} px ({formatPercent(d.areaShare, 3)}) · Mean diff {d.meanDiff.toFixed(1)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 panel p-4 space-y-2.5">
              <div className="eyebrow">Known Limits of Die-to-Golden</div>
              <ul className="space-y-1.5 text-xs text-[#9FB0C9] list-disc pl-4">
                <li>Registration or rotation offset between the two captures creates false edge differences.</li>
                <li>Lighting and focus drift alter local contrast even after gain/offset normalisation.</li>
                <li>Comparing a different die revision or product design invalidates pixel subtraction.</li>
                <li>Intentional process changes (different film thickness or reticle layer) register as deviations.</li>
              </ul>
              <div className="pt-2">
                <Link to="/inspect" className="font-mono text-xs text-[#00D9FF] hover:underline">
                  Return to AI Inspection Studio →
                </Link>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
