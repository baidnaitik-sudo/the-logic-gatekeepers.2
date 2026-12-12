import React from 'react';
import { ClassBadge } from '../components/Badge';
import type { DefectClass } from '../lib/detector';

interface DefectDoc {
  cls: DefectClass;
  title: string;
  appearance: string;
  rules: string[];
  svg: React.ReactNode;
}

const DEFECT_DOCS: DefectDoc[] = [
  {
    cls: 'scratch',
    title: 'Scratch',
    appearance:
      'A continuous, narrow linear or gently curved track cutting across die features or passivation, usually uniformly brighter or darker than the surrounding silicon.',
    rules: [
      'elongation ≥ 3.0 (major-to-minor moment ratio)',
      'linearity > 0.82 (1 − λ₂ / λ₁)',
      'bbox fill < 0.62',
      '|polarity| > 0.40 (consistent bright or dark residual sign)',
    ],
    svg: (
      <svg viewBox="0 0 180 110" className="w-full h-28 rounded-lg bg-[#070B14] border border-white/10">
        <path d="M18 18 H162 M18 55 H162 M18 92 H162 M60 12 V98 M120 12 V98" stroke="rgba(255,255,255,0.08)" />
        <path d="M28 84 Q88 52 152 24" stroke="#00D9FF" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    cls: 'crack',
    title: 'Crack',
    appearance:
      'A jagged, branching, or high-aspect fracture with low bounding-box density, frequently propagating inward from the wafer bevel or die corner.',
    rules: [
      'Not matched by Scratch rule',
      'elongation ≥ 1.9',
      'bbox fill < 0.55',
      'aspect ≥ 2.2 or elongation ≥ 2.6',
    ],
    svg: (
      <svg viewBox="0 0 180 110" className="w-full h-28 rounded-lg bg-[#070B14] border border-white/10">
        <path d="M18 18 H162 M18 55 H162 M18 92 H162 M60 12 V98 M120 12 V98" stroke="rgba(255,255,255,0.08)" />
        <path
          d="M156 82 L118 66 L82 60 L54 44 M118 66 L96 34 L78 24"
          stroke="#EF4444"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    cls: 'contamination',
    title: 'Contamination',
    appearance:
      'A compact droplet, particle, or dense surface cluster whose bounding box is largely filled rather than linear or skeletal.',
    rules: [
      'Not matched by Scratch or Crack rules',
      'elongation < 2.2 (roughly isotropic)',
      'bbox fill ≥ 0.42',
    ],
    svg: (
      <svg viewBox="0 0 180 110" className="w-full h-28 rounded-lg bg-[#070B14] border border-white/10">
        <path d="M18 18 H162 M18 55 H162 M18 92 H162 M60 12 V98 M120 12 V98" stroke="rgba(255,255,255,0.08)" />
        <circle cx="84" cy="54" r="14" fill="#F59E0B" fillOpacity="0.85" />
        <circle cx="104" cy="48" r="7" fill="#F59E0B" fillOpacity="0.65" />
      </svg>
    ),
  },
  {
    cls: 'irregular',
    title: 'Irregular pattern',
    appearance:
      'A textured, alternating-polarity, or oddly shaped patch—such as a misregistered lithography block or local film anomaly—that is neither compact nor cleanly linear.',
    rules: [
      'Passes noise, size, and structural lattice rejection',
      'Fallback when Scratch, Crack, and Contamination rules do not match',
      'Commonly triggers on alternating residual polarity (|polarity| ≤ 0.4) or intermediate fill',
    ],
    svg: (
      <svg viewBox="0 0 180 110" className="w-full h-28 rounded-lg bg-[#070B14] border border-white/10">
        <path d="M18 18 H162 M18 55 H162 M18 92 H162 M60 12 V98 M120 12 V98" stroke="rgba(255,255,255,0.08)" />
        <rect x="64" y="34" width="12" height="12" fill="#8B5CF6" />
        <rect x="88" y="34" width="12" height="12" fill="#8B5CF6" />
        <rect x="76" y="46" width="12" height="12" fill="#8B5CF6" />
        <rect x="100" y="46" width="12" height="12" fill="#8B5CF6" />
        <rect x="64" y="58" width="12" height="12" fill="#8B5CF6" />
        <rect x="88" y="58" width="12" height="12" fill="#8B5CF6" />
      </svg>
    ),
  },
];

export const DefectLibrary: React.FC = () => {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 space-y-6">
      <div>
        <div className="eyebrow">Classification Reference</div>
        <h1 className="text-2xl font-semibold text-[#EAF2FF]">Defect Library</h1>
        <p className="mt-1 text-sm text-[#9FB0C9]">
          Exact morphological signatures and decision thresholds evaluated by the WAFERIQ CV detector.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {DEFECT_DOCS.map((doc) => (
          <div key={doc.cls} className="panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#EAF2FF]">{doc.title}</h2>
              <ClassBadge cls={doc.cls} />
            </div>

            {doc.svg}

            <div className="space-y-1.5">
              <div className="eyebrow">Visual Appearance</div>
              <p className="text-sm text-[#9FB0C9] leading-relaxed">{doc.appearance}</p>
            </div>

            <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#0D1422] p-3.5">
              <div className="eyebrow">How the Detector Decides</div>
              <ul className="list-disc pl-4 space-y-1 font-mono text-xs text-[#EAF2FF]">
                {doc.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      <div className="panel-surface p-5 border-[#F59E0B]/30 space-y-2">
        <div className="eyebrow text-[#F59E0B]">What a Class Does Not Tell You</div>
        <p className="text-sm text-[#9FB0C9] leading-relaxed">
          A surface class describes 2D image geometry only. It does not measure defect depth, identify which
          metallisation or dielectric layer is affected, or establish the electrical or functional condition of a
          chip. A clean inspection result is not a certified pass.
        </p>
      </div>
    </div>
  );
};
