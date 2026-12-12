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

const SPECS = [
  {
    label: 'Detector & Version',
    value: 'WAFERIQ Surface Detector v1.0',
  },
  {
    label: 'Type',
    value: 'Classical computer vision (no trained weights; no accuracy figure is claimed)',
  },
  {
    label: 'Method',
    value:
      'Separable double-box high-pass residual, Otsu wafer disc segmentation, 32 px adaptive MAD/mean tile sigma thresholding, morphological closing, and PCA second-moment classification',
  },
  {
    label: 'Where It Runs',
    value: '100% client-side in browser memory on HTML5 Canvas (zero network dependency)',
  },
  {
    label: 'What Is Measured',
    value:
      '2D pixel residual strength, connected-component bounding boxes, area coverage, elongation, fill, polarity, brightness, contrast, focus Laplacian, and stage latency',
  },
  {
    label: 'What Is Not Measured',
    value:
      'Defect depth, subsurface layer index, wirebond/package defects, electrical continuity, or calibrated detection probability',
  },
  {
    label: 'Known Limits',
    value:
      'Strong specular glare, oblique perspective distortion, or severe out-of-focus captures can trigger false irregular-pattern findings or mask fine scratches',
  },
];

export const HowItWorks: React.FC = () => {
  return (
    <div className="page-shell">
      <div className="flex flex-col gap-2">
        <span className="type-label">Architecture &amp; Verification</span>
        <h1 className="type-page">How It Works</h1>
        <p className="type-lead">
          Deterministic classical computer vision running entirely in the browser, paired with die-to-golden
          subtraction, wafer-map yield rules, and optional WM-811K map classification.
        </p>
      </div>

      <section className="section-stack">
        <h2 className="type-section">Six-Stage Inspection Pipeline</h2>
        <div className="card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {PIPELINE_STAGES.map((s) => (
            <div key={s.step} className="panel flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="chip border-white/15 bg-white/[0.04] text-[#EAF2FF] tabular">
                  {s.step}
                </span>
                <h3 className="type-card">{s.title}</h3>
              </div>
              <p className="type-body">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel flex flex-col gap-3">
        <h2 className="type-section">Detector Specification</h2>
        <div className="flex flex-col">
          {SPECS.map((row) => (
            <div
              key={row.label}
              className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 border-b border-white/[0.07] py-3"
            >
              <span className="type-label w-full sm:w-[160px] shrink-0">{row.label}</span>
              <span className="type-body">{row.value}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel-raised flex flex-col gap-3">
        <h2 className="type-section">False-Positive Control &amp; Local Rules</h2>
        <p className="type-body">
          The detector target is no findings on a clean image and no real defect lost on a defective one. Four
          gates suppress non-defect noise: two-scale blur confirmation, spatial cluster texture suppression,
          small blobby edge-artefact rejection, and a colour-consistency check that flags luminance-only steps.
        </p>
        <p className="type-body">
          Marking any finding &quot;Not a defect&quot; creates a local suppression rule in browser storage.
          These are rules you set on this device. Nothing is learned, nothing is trained, and nothing leaves
          the browser.
        </p>
      </section>

      <section className="panel-raised flex flex-col gap-3">
        <h2 className="type-section">Public Datasets &amp; Model Integration</h2>
        <p className="type-body">
          Public wafer-map datasets such as <strong className="text-[#EAF2FF]">WM-811K</strong> contain discrete
          pass/fail die grids rather than optical wafer photographs, and industrial benchmarks like{' '}
          <strong className="text-[#EAF2FF]">MVTec AD</strong> cover macro objects under fixed studio lighting.
          Neither can be applied to arbitrary wafer photographs without training on matching optical captures.
        </p>
        <p className="type-body">
          To plug in a trained surface detector, implement the same{' '}
          <code className="text-[#EAF2FF]">analyse(image, options)</code> contract in{' '}
          <code className="text-[#EAF2FF]">src/lib/detector.ts</code> and measure held-out per-class metrics before
          exposing any score. Separately, the optional WM-811K die-map classifier in{' '}
          <code className="text-[#EAF2FF]">src/lib/wm811k.ts</code> operates strictly on the generated die grid on
          the Wafer Map page.
        </p>
      </section>

      <section className="panel flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="type-section">Two-Minute Live Demo Script</h2>
          <Link to="/inspect" className="btn-secondary">
            Jump to Step 2 (AI Inspection)
          </Link>
        </div>

        <div className="hidden min-[860px]:block">
          <table className="data-table">
            <thead>
              <tr>
                <th>Step</th>
                <th>Do</th>
                <th>If it misbehaves</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_SCRIPT.map((row) => (
                <tr key={row.step}>
                  <td className="font-mono type-meta tabular text-[#00D9FF]">{row.step}</td>
                  <td className="text-[#EAF2FF]">{row.doText}</td>
                  <td className="text-[#9FB0C9]">{row.fallback}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="min-[860px]:hidden flex flex-col gap-2">
          {DEMO_SCRIPT.map((row) => (
            <div key={row.step} className="hairline flex flex-col gap-1">
              <span className="font-mono type-meta tabular text-[#00D9FF]">Step {row.step}</span>
              <p className="type-body text-[#EAF2FF]">{row.doText}</p>
              <p className="type-meta text-[#7C8DA6]">{row.fallback}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel flex flex-col gap-3">
        <h2 className="type-section">Pre-Demo Verification Checklist</h2>
        <ol className="list-decimal pl-5 flex flex-col gap-2 type-body">
          <li>Open the built application once with the network disabled (or directly from file://).</li>
          <li>Run the full two-minute demo script from Step 1 through Step 8.</li>
          <li>Press Reset demo in the header and confirm a clean reseed returns to Home with zero errors.</li>
          <li>Run the two-minute script once more to confirm repeatability.</li>
        </ol>
      </section>
    </div>
  );
};
