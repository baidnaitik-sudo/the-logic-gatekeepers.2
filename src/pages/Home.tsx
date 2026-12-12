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
      summary: 'High-elongation linear abrasion with consistent polarity across silicon or passivation.',
    },
    {
      name: 'Crack',
      summary: 'Low-fill, branching or high-aspect fracture signature that risks propagation under stress.',
    },
    {
      name: 'Contamination',
      summary: 'Compact particulate, residue spot, or cluster sitting on the inspected surface.',
    },
    {
      name: 'Irregular pattern',
      summary: 'Local pattern distortion, misregistration, or contrast deviation that does not fit compact spots.',
    },
  ];

  return (
    <div className="page-shell">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="type-label">WAFERIQ · PS-01 Semiconductor Inspection</span>
            {allDemo && <DemoBadge label="Demo data seeded" />}
          </div>

          <h1 className="type-hero">Every microscopic defect matters.</h1>

          <p className="type-lead">
            AI-powered semiconductor inspection that detects, classifies and visualises defects in wafer and
            component images, with the overlay drawn from the pixels you give it.
          </p>

          <p className="type-meta font-mono text-[#9FB0C9]">
            See Beyond the Visible. Detect What Others Miss.
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
            <Link to="/inspect" className="btn-primary">
              <span>Get started</span>
              <span className="icon-box" aria-hidden="true">
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
            <Link to="/how" className="btn-secondary">
              Explore the technology
            </Link>
          </div>

          <p className="type-meta text-[#7C8DA6] max-w-[65ch]">
            No accuracy figure is claimed for the classical computer-vision detector. Surface image
            classification does not verify electrical or functional chip operation.
          </p>
        </div>

        <div className="lg:col-span-5">
          <div className="panel-raised flex flex-col gap-3">
            <div className="relative overflow-hidden rounded-[10px] border border-white/10 bg-[#070B14]">
              <img
                src={waferHeroUrl}
                alt="Processed silicon wafer surface capture"
                className="w-full h-auto block object-cover"
              />
              <div
                aria-hidden="true"
                className="scan-line pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-[#00D9FF]"
              />
            </div>
            <div className="flex items-center justify-between gap-2 type-label">
              <span>Bundled wafer capture</span>
              <span className="tabular">1000×1000</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section-stack">
        <div className="card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi label="Inspections run" value={totalInspections} />
          <Kpi label="Findings" value={totalFindings} accent="warning" />
          <Kpi label="Defect classes" value={4} />
          <Kpi label="Last analysis time" value={lastAnalysisMs} />
        </div>
        <p className="type-meta font-mono text-[#7C8DA6]">
          Inspections run, total findings, and last analysis time are read directly from the active session and
          local history records (currently {allDemo ? 'seeded demo records' : `${totalInspections} stored records`}).
        </p>
      </section>

      <section className="section-stack">
        <h2 className="type-section">Inspection Pipeline Capabilities</h2>
        <div className="card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="panel flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="icon-box text-[#9FB0C9]" aria-hidden="true">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="type-card">{c.title}</h3>
                </div>
                <p className="type-body">{c.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="section-stack">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="type-section">Four Surface Defect Classes</h2>
          <Link to="/library" className="btn-secondary">
            View rule thresholds in Defect Library
          </Link>
        </div>
        <div className="card-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {classes.map((cls) => (
            <div key={cls.name} className="panel flex flex-col gap-2">
              <h3 className="type-card font-mono">{cls.name}</h3>
              <p className="type-body">{cls.summary}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel-page flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <span className="type-label">Workstation Ready</span>
          <h2 className="type-section">Upload a wafer or component capture to run pixel-level inspection.</h2>
          <p className="type-body">
            Runs entirely in your browser on HTML5 Canvas with bundled test wafers available offline.
          </p>
        </div>
        <Link to="/inspect" className="btn-secondary shrink-0">
          Open AI Inspection Studio
        </Link>
      </section>
    </div>
  );
};
