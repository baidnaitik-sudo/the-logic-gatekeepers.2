import React from 'react';
import { Link } from 'react-router-dom';

const PIPELINE_STAGES = [
  {
    step: '01',
    title: 'Downscale & Grayscale',
    body: 'Inputs are downscaled to at most 1000 px on the longest side and converted to luminance via ITU-R BT.709 weights.',
  },
  {
    step: '02',
    title: 'High-Pass Residual',
    body: 'A two-pass separable box blur estimates smooth illumination gradients; subtracting it isolates local surface marks.',
  },
  {
    step: '03',
    title: 'Wafer Disc Masking',
    body: 'Otsu thresholding extracts the largest bright circular component and restricts inspection to 0.90× radius to skip bevel glare.',
  },
  {
    step: '04',
    title: 'Adaptive Tile Noise',
    body: '32 px tiles estimate local mean absolute residual smoothed over 3×3 neighbours, flagging pixels where Z > 4.2 and |residual| > 2.5.',
  },
  {
    step: '05',
    title: 'Closing & Lattice Rejection',
    body: 'Morphological closing bridges fragmented scratches, while 8-connected components filter out die-grid hairlines and rim rings.',
  },
  {
    step: '06',
    title: 'Moment Classification & Outputs',
    body: 'Second-moment eigenvalues, fill, and polarity assign each finding to one of four classes and compute heatmaps and wafer maps.',
  },
];

const DEMO_SCRIPT = [
  {
    step: '1',
    doText: 'Home. Point at the stat strip and the defect classes.',
    fallback: 'Nothing to fail.',
  },
  {
    step: '2',
    doText: 'AI Inspection → load "Test wafer 01" → Start inspection.',
    fallback: 'If an upload fails, the sample is bundled; never rely on a file from disk.',
  },
  {
    step: '3',
    doText: 'Switch Original / Detection / Heatmap / Compare; zoom in on the scratch.',
    fallback: 'If the canvas is blank, press Reset demo and repeat step 2.',
  },
  {
    step: '4',
    doText: 'Wafer Map. Read the yield number and the cluster pattern.',
    fallback: 'If there is no wafer region, the page falls back to a findings summary and says so.',
  },
  {
    step: '5',
    doText: 'Golden Reference. Show the deviation list, then say what it does not prove.',
    fallback: 'If no reference is set, the bundled one loads automatically.',
  },
  {
    step: '6',
    doText: '3D Chip. Rotate, click a marker, show the crop.',
    fallback: 'If WebGL is unavailable, fall back to the annotated 2D image with the same marker list.',
  },
  {
    step: '7',
    doText: 'RepairIQ. Show one category and the disposition.',
    fallback: 'If no current record, the seeded demo record is used.',
  },
  {
    step: '8',
    doText: 'Report. Show the print-ready document.',
    fallback: 'If print is blocked, use the copy button.',
  },
];

export const HowItWorks: React.FC = () => {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-8">
      <div>
        <div className="eyebrow">Architecture &amp; Verification</div>
        <h1 className="text-2xl font-semibold text-[#EAF2FF]">How It Works</h1>
        <p className="mt-1 text-sm text-[#9FB0C9] max-w-3xl">
          Deterministic classical computer vision running entirely in the browser, paired with die-to-golden
          subtraction, wafer-map yield rules, and optional WM-811K map classification.
        </p>
      </div>

      {/* Six-stage pipeline diagram */}
      <section className="space-y-4">
        <div className="eyebrow">Six-Stage Inspection Pipeline</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PIPELINE_STAGES.map((s) => (
            <div key={s.step} className="panel p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#00D9FF]/15 px-2 py-0.5 font-mono text-xs text-[#00D9FF]">
                  {s.step}
                </span>
                <h2 className="text-sm font-semibold text-[#EAF2FF]">{s.title}</h2>
              </div>
              <p className="text-xs sm:text-sm text-[#9FB0C9] leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Model information table */}
      <section className="panel p-5 space-y-3">
        <div className="eyebrow">Detector Specification</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <tbody className="divide-y divide-white/10">
              <tr>
                <th className="py-2.5 pr-4 font-mono text-[#6B7D99] w-48">Detector &amp; Version</th>
                <td className="py-2.5 text-[#EAF2FF]">WAFERIQ Surface Detector v1.0</td>
              </tr>
              <tr>
                <th className="py-2.5 pr-4 font-mono text-[#6B7D99]">Type</th>
                <td className="py-2.5 text-[#EAF2FF]">Classical computer vision (no trained weights; no accuracy figure is claimed)</td>
              </tr>
              <tr>
                <th className="py-2.5 pr-4 font-mono text-[#6B7D99]">Method</th>
                <td className="py-2.5 text-[#9FB0C9]">
                  Separable double-box high-pass residual, Otsu wafer disc segmentation, 32 px adaptive MAD/mean
                  tile sigma thresholding, morphological closing, and PCA second-moment classification
                </td>
              </tr>
              <tr>
                <th className="py-2.5 pr-4 font-mono text-[#6B7D99]">Where It Runs</th>
                <td className="py-2.5 text-[#9FB0C9]">100% client-side in browser memory on HTML5 Canvas (zero network dependency)</td>
              </tr>
              <tr>
                <th className="py-2.5 pr-4 font-mono text-[#6B7D99]">What Is Measured</th>
                <td className="py-2.5 text-[#9FB0C9]">
                  2D pixel residual strength, connected-component bounding boxes, area coverage, elongation, fill,
                  polarity, brightness, contrast, focus Laplacian, and stage latency
                </td>
              </tr>
              <tr>
                <th className="py-2.5 pr-4 font-mono text-[#6B7D99]">What Is Not Measured</th>
                <td className="py-2.5 text-[#9FB0C9]">
                  Defect depth, subsurface layer index, wirebond/package defects, electrical continuity, or calibrated
                  detection probability
                </td>
              </tr>
              <tr>
                <th className="py-2.5 pr-4 font-mono text-[#6B7D99]">Known Limits</th>
                <td className="py-2.5 text-[#9FB0C9]">
                  Strong specular glare, oblique perspective distortion, or severe out-of-focus captures can trigger
                  false irregular-pattern findings or mask fine scratches
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Dataset & Plug-in note */}
      <section className="panel-surface p-5 space-y-3">
        <div className="eyebrow">Public Datasets &amp; Model Integration</div>
        <p className="text-sm text-[#9FB0C9] leading-relaxed">
          Public wafer-map datasets such as <strong className="text-[#EAF2FF]">WM-811K</strong> contain discrete
          pass/fail die grids rather than optical wafer photographs, and industrial benchmarks like{' '}
          <strong className="text-[#EAF2FF]">MVTec AD</strong> cover macro objects under fixed studio lighting.
          Neither can be applied to arbitrary wafer photographs without training on matching optical captures.
        </p>
        <p className="text-sm text-[#9FB0C9] leading-relaxed">
          To plug in a trained surface detector, implement the same <code className="text-[#00D9FF]">analyse(image, options)</code>{' '}
          contract in <code className="text-[#00D9FF]">src/lib/detector.ts</code> and measure held-out per-class metrics before
          exposing any score. Separately, the optional WM-811K die-map classifier in{' '}
          <code className="text-[#00D9FF]">src/lib/wm811k.ts</code> operates strictly on the generated die grid on the Wafer Map page.
        </p>
      </section>

      {/* Two-minute demo script */}
      <section className="panel p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="eyebrow">Two-Minute Live Demo Script</div>
          <Link to="/inspect" className="font-mono text-xs text-[#00D9FF] hover:underline">
            Jump to Step 2 (AI Inspection) →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 font-mono text-[11px] uppercase text-[#6B7D99]">
              <tr>
                <th className="py-2 pr-3">Step</th>
                <th className="py-2 pr-4">Do</th>
                <th className="py-2">If it misbehaves</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {DEMO_SCRIPT.map((row) => (
                <tr key={row.step}>
                  <td className="py-2.5 pr-3 font-mono text-[#00D9FF]">{row.step}</td>
                  <td className="py-2.5 pr-4 text-[#EAF2FF]">{row.doText}</td>
                  <td className="py-2.5 text-[#9FB0C9]">{row.fallback}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Pre-demo checklist */}
      <section className="panel p-5 space-y-2">
        <div className="eyebrow">Pre-Demo Verification Checklist</div>
        <ol className="list-decimal pl-5 space-y-1 text-sm text-[#9FB0C9]">
          <li>Open the built application once with the network disabled (or directly from file://).</li>
          <li>Run the full two-minute demo script from Step 1 through Step 8.</li>
          <li>Press Reset demo in the header and confirm a clean reseed returns to Home with zero errors.</li>
          <li>Run the two-minute script once more to confirm repeatability.</li>
        </ol>
      </section>
    </div>
  );
};
