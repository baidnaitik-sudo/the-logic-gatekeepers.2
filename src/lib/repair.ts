import type { DefectClass, DefectItem, DetectorOutput } from './detector';

export type RecoveryCategory = 'recoverable' | 'expert' | 'replacement';

export interface RepairFindingAssessment {
  index: number;
  cls: DefectClass;
  category: RecoveryCategory;
  categoryLabel: string;
  possibleEffect: string;
  causes: [string, string, string];
  evaluationSteps: [string, string, string];
  feasibility: string;
  rationale: string;
}

export interface RepairAssessment {
  findings: RepairFindingAssessment[];
  overallCategory: RecoveryCategory | 'none';
  overallLabel: string;
  disposition: string;
}

const CATEGORY_LABELS: Record<RecoveryCategory, string> = {
  recoverable: 'Potentially recoverable',
  expert: 'Requires expert evaluation',
  replacement: 'Replacement recommended',
};

function isNearEdge(d: DefectItem, width: number, height: number): boolean {
  const nx = d.centroid.x / Math.max(1, width);
  const ny = d.centroid.y / Math.max(1, height);
  return nx < 0.2 || nx > 0.8 || ny < 0.2 || ny > 0.8;
}

function isInOuterThird(d: DefectItem, width: number, height: number): boolean {
  const nx = (d.centroid.x - width / 2) / Math.max(1, width / 2);
  const ny = (d.centroid.y - height / 2) / Math.max(1, height / 2);
  return Math.hypot(nx, ny) >= 0.66;
}

function assessSingleFinding(d: DefectItem, index: number, width: number, height: number): RepairFindingAssessment {
  const nearEdge = isNearEdge(d, width, height);
  const outerThird = isInOuterThird(d, width, height);

  if (d.cls === 'contamination') {
    const compactRecoverable = d.severity === 'low' && d.score < 80 && !nearEdge;
    const category: RecoveryCategory = compactRecoverable ? 'recoverable' : 'expert';
    return {
      index,
      cls: d.cls,
      category,
      categoryLabel: CATEGORY_LABELS[category],
      possibleEffect:
        'Surface particulate or residue may obstruct subsequent lithography or create local optical and electrical shorts between adjacent traces. Impact depends on whether the material sits only on the passivation surface or has embedded into lower layers.',
      causes: [
        'Airborne particle settling during handling or transfer outside clean-zone shrouds',
        'Residual process slurry, photoresist, or dried rinse droplets left after a wet step',
        'Micro-debris shed from wafer carriers, chucks, or robotic end-effectors',
      ],
      evaluationSteps: [
        'Inspect under dark-field and bright-field optical microscopy to distinguish loose surface residue from embedded inclusions',
        'Verify whether the feature sits on top of passivation or penetrates into active metal patterns',
        'Consult process engineering on whether an approved clean and re-inspection cycle is permissible for this lot',
      ],
      feasibility: compactRecoverable
        ? 'Compact, low-severity contamination away from the perimeter is consistent with removable surface residue if an approved clean applies.'
        : 'Elevated detector strength or perimeter proximity requires engineering inspection before any disposition.',
      rationale: compactRecoverable
        ? 'Compact low-severity feature away from edges; plausible candidate for approved cleaning assessment and re-inspection.'
        : 'High signal strength or edge proximity raises embedding or rim-damage risk, requiring expert review.',
    };
  }

  if (d.cls === 'scratch') {
    const urgent = d.severity === 'high' || d.bbox.w > width * 0.18 || d.bbox.h > height * 0.18;
    const category: RecoveryCategory = 'expert';
    return {
      index,
      cls: d.cls,
      category,
      categoryLabel: CATEGORY_LABELS[category],
      possibleEffect:
        'A linear surface abrasion may remain confined to an upper protective coating or may breach dielectric and metal interconnects. Shallow marks can be cosmetic, whereas deeper cuts can introduce open circuits or leakage paths.',
      causes: [
        'Mechanical contact with misaligned handling arms, tweezers, or chuck pins',
        'Abrasive slurry particles dragged across the surface during planarisation',
        'Relative slip between wafer backside or surface and carrier slots during transport',
      ],
      evaluationSteps: [
        'Measure scratch depth and width under high-magnification confocal or differential interference microscopy',
        'Check whether any underlying metal lines or bond pads intersect the linear path',
        'Run parametric or continuity probing on affected dies if optical depth remains inconclusive',
      ],
      feasibility: urgent
        ? 'Urgent review advised: extended or high-coverage linear marks carry elevated risk of subsurface trace damage.'
        : 'Surface microscopy is required to separate cosmetic top-coat marks from functional metal damage.',
      rationale: urgent
        ? 'Long or high-severity linear mark; urgent microscopy needed to determine if metal layers are breached.'
        : 'Linear abrasion may be shallow or subsurface; qualified optical depth assessment is required.',
    };
  }

  if (d.cls === 'crack') {
    const category: RecoveryCategory = d.severity === 'high' || outerThird ? 'replacement' : 'expert';
    return {
      index,
      cls: d.cls,
      category,
      categoryLabel: CATEGORY_LABELS[category],
      possibleEffect:
        'Structural fractures can sever circuit traces immediately and tend to propagate further under thermal cycling or mechanical stress. Even hairline cracks can compromise long-term reliability and die integrity.',
      causes: [
        'Excessive thermal gradient or rapid cooling shock during anneal or solder reflow',
        'Mechanical point impact or chuck clamping stress near the wafer or die perimeter',
        'Residual crystalline stress concentrating around saw streets or edge notches',
      ],
      evaluationSteps: [
        'Examine fracture termination points under high-magnification microscopy to map propagation length',
        'Check neighbouring dies along the crack vector for latent micro-fractures',
        'Escalate to reliability and yield engineering to evaluate lot-level handling or chuck calibration',
      ],
      feasibility:
        category === 'replacement'
          ? 'Fractures do not heal and high-severity or outer-third cracks carry severe propagation risk during downstream steps.'
          : 'Fracture cannot be reversed; microscopy and engineering sign-off are required before further processing.',
      rationale:
        category === 'replacement'
          ? 'High-severity or outer-third fracture poses unacceptable propagation and reliability risk.'
          : 'Irreversible fracture signature requires qualified microscopy to bound structural extent.',
    };
  }

  // irregular pattern
  return {
    index,
    cls: d.cls,
    category: 'expert',
    categoryLabel: CATEGORY_LABELS.expert,
    possibleEffect:
      'Irregular pattern contrast may reflect a genuine lithography, etch, or film-thickness anomaly that alters device geometry, or it may stem from local illumination glare. Electrical behaviour cannot be inferred from appearance alone.',
    causes: [
      'Photolithography focus drift, reticle contamination, or local exposure variation',
      'Non-uniform chemical-mechanical planarisation or etch rate variation across the die array',
      'Specular reflection or thin-film interference variation during optical capture',
    ],
    evaluationSteps: [
      'Compare the region directly against a known-good golden reference captured under identical optics',
      'Verify capture lighting and re-image at a slightly altered angle to rule out optical glare',
      'Perform critical-dimension inspection or electrical probe testing if the anomaly persists across captures',
    ],
    feasibility:
      'Pattern anomalies require reference comparison and metrology verification to separate real process faults from imaging artefacts.',
    rationale: 'Ambiguous pattern deviation requires golden-reference verification and metrology review.',
  };
}

export function buildRepairAssessment(output: DetectorOutput): RepairAssessment {
  if (output.defects.length === 0) {
    return {
      findings: [],
      overallCategory: 'none',
      overallLabel: 'No surface findings flagged',
      disposition:
        'Keep the capture with the lot record; this is not a functional pass. Optical inspection alone does not verify electrical operation.',
    };
  }

  const findings = output.defects.map((d, idx) => assessSingleFinding(d, idx + 1, output.width, output.height));
  const rank: Record<RecoveryCategory, number> = { recoverable: 1, expert: 2, replacement: 3 };
  let overallCategory: RecoveryCategory = 'recoverable';
  for (const f of findings) {
    if (rank[f.category] > rank[overallCategory]) overallCategory = f.category;
  }

  let disposition = '';
  if (overallCategory === 'replacement') {
    disposition = 'Hold and treat as a candidate for replacement pending engineering sign-off.';
  } else if (overallCategory === 'expert') {
    disposition = 'Hold the part for expert evaluation before advancing to downstream packaging or test.';
  } else {
    disposition =
      'Route to an approved cleaning assessment, then re-inspect and compare against this capture.';
  }

  return {
    findings,
    overallCategory,
    overallLabel: CATEGORY_LABELS[overallCategory],
    disposition,
  };
}
