import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Crosshair, FileText, Layers, ScanSearch } from 'lucide-react';
import { DemoBadge } from '../components/Badge';
import { Kpi } from '../components/Kpi';
import { formatMs } from '../lib/format';
import { useRecord } from '../lib/record';
import { getSampleDataUrl } from '../lib/samples';

export const Home: React.FC = () => {
  const { history } = useRecord();
  const waferHeroUrl = useMemo(() => getSampleDataUrl('processed-wafer'), []);

  const totalInspections = history.length;
  const totalFindings = history.reduce((acc, r) => acc + r.total, 0);
  const lastAnalysisMs = history.length > 0 ? formatMs(history[0].ms) : '—';
  const allDemo = history.length > 0 && history.every((r) => r.sample);

  const capabilities = [
    {
      icon: ScanSearch,
      title: 'Detect',
      body: 'High-pass local residual thresholding separates surface marks from wafer lighting gradients and die-grid hairlines.',
    },
    {
      icon: Layers,
      title: 'Classify',
      body: 'Geometric moment rules group each component into scratch, crack, contamination, or irregular pattern.',
    },
    {
      icon: Crosshair,
      title: 'Localise',
      body: 'Inspect findings in 2D overlays, heatmaps, die-level wafer maps, golden comparisons, and 3D die coordinates.',
    },
    {
      icon: FileText,
      title: 'Report',
      body: 'Generate print-ready lot records with RepairIQ engineering triage and persistent numeric history.',
    },
  ];

  const classes = [
    {
      name: 'Scratch',
      color: 'text-[#00D9FF] border-[#00D9FF]/30',
      summary: 'High-elongation linear abrasion with consistent polarity across silicon or passivation.',
    },
    {
      name: 'Crack',
      color: 'text-[#EF4444] border-[#EF4444]/30',
      summary: 'Low-fill, branching or high-aspect fracture signature that risks propagation under stress.',
    },
    {
      name: 'Contamination',
      color: 'text-[#F59E0B] border-[#F59E0B]/30',
      summary: 'Compact particulate, residue spot, or cluster sitting on the inspected surface.',
    },
    {
      name: 'Irregular pattern',
      color: 'text-[#8B5CF6] border-[#8B5CF6]/30',
      summary: 'Local pattern distortion, misregistration, or contrast deviation that does not fit compact spots.',
    },
  ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 space-y-10">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">WAFERIQ · PS-01 Semiconductor Inspection</span>
            {allDemo && <DemoBadge label="Demo data seeded" />}
          </div>

          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#EAF2FF] leading-tight">
            Every microscopic defect matters.
          </h1>

          <p className="text-sm sm:text-base text-[#9FB0C9] max-w-2xl leading-relaxed">
            AI-powered semiconductor inspection that detects, classifies and visualises defects in wafer and
            component images, with the overlay drawn from the pixels you give it.
          </p>

          <p className="font-mono text-xs text-[#00D9FF]">
            See Beyond the Visible. Detect What Others Miss.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/inspect" className="btn-primary">
              <span>Get started</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/how" className="btn-secondary">
              Explore the technology
            </Link>
          </div>

          <p className="text-xs text-[#6B7D99] max-w-xl">
            No accuracy figure is claimed for the classical computer-vision detector. Surface image
            classification does not verify electrical or functional chip operation.
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="panel-surface relative overflow-hidden p-3">
            <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#070B14]">
              <img
                src={waferHeroUrl}
                alt="Processed silicon wafer surface capture"
                className="w-full h-auto block object-cover"
              />
              <div
                aria-hidden="true"
                className="scan-line pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-[#00D9FF] shadow-[0_0_12px_#00D9FF]"
              />
              <div className="absolute bottom-2.5 left-2.5 rounded-md border border-white/15 bg-[#070B14]/85 px-2.5 py-1 font-mono text-[11px] text-[#EAF2FF]">
                BUNDLED WAFER CAPTURE · 1000×1000
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi label="Inspections run" value={totalInspections} accent="cyan" />
          <Kpi label="Findings" value={totalFindings} accent="warning" />
          <Kpi label="Defect classes" value={4} accent="violet" />
          <Kpi label="Last analysis time" value={lastAnalysisMs} accent="success" />
        </div>
        <p className="font-mono text-[11px] text-[#6B7D99]">
          Inspections run, total findings, and last analysis time are read directly from the active session and
          local history records (currently {allDemo ? 'seeded demo records' : `${totalInspections} stored records`}).
        </p>
      </section>

      <section className="space-y-4">
        <div className="eyebrow">Inspection Pipeline Capabilities</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {capabilities.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="panel p-5 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="rounded-lg border border-[#00D9FF]/25 bg-[#00D9FF]/10 p-2 text-[#00D9FF]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-semibold text-[#EAF2FF]">{c.title}</h2>
                </div>
                <p className="text-xs sm:text-sm text-[#9FB0C9] leading-relaxed">{c.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="eyebrow">Four Surface Defect Classes</div>
          <Link to="/library" className="font-mono text-xs text-[#00D9FF] hover:underline">
            View rule thresholds in Defect Library →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {classes.map((cls) => (
            <div key={cls.name} className={`panel border p-5 space-y-2 ${cls.color}`}>
              <h3 className="font-mono text-sm font-semibold">{cls.name}</h3>
              <p className="text-xs sm:text-sm text-[#9FB0C9] leading-relaxed">{cls.summary}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel-surface p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="eyebrow">Workstation Ready</div>
          <h2 className="mt-1 text-lg font-semibold text-[#EAF2FF]">
            Upload a wafer or component capture to run pixel-level inspection.
          </h2>
          <p className="mt-1 text-sm text-[#9FB0C9]">
            Runs entirely in your browser on HTML5 Canvas with bundled test wafers available offline.
          </p>
        </div>
        <Link to="/inspect" className="btn-primary shrink-0">
          Open AI Inspection Studio
        </Link>
      </section>
    </div>
  );
};
