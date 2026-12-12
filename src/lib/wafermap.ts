import type { DefectItem, DetectorOutput } from './detector';

export type DieStatus = 'outside' | 'pass' | 'review' | 'fail';

export type ClusterPattern = 'none' | 'scratch-line' | 'edge' | 'ring' | 'centre' | 'random';

export interface WaferDie {
  id: string;
  row: number;
  col: number;
  cx: number;
  cy: number;
  status: DieStatus;
  findingCount: number;
  findingAreaPct: number;
}

export interface ClusterMetrics {
  failCount: number;
  rSquared?: number;
  elongation?: number;
  outerShare?: number;
  radiusStdRatio?: number;
  meanRadiusRatio?: number;
}

export interface WaferMapResult {
  hasWafer: boolean;
  gridSize: number;
  yieldPct: number;
  counts: { pass: number; review: number; fail: number; total: number };
  dies: WaferDie[];
  gridCodes: number[]; // 0 outside, 1 pass, 2 review, 3 fail
  cluster: {
    pattern: ClusterPattern;
    ruleFired: string;
    explanation: string;
    metrics: ClusterMetrics;
  };
}

function formatDieId(row: number, col: number): string {
  return `R${String(row + 1).padStart(2, '0')}C${String(col + 1).padStart(2, '0')}`;
}

export function buildWaferMap(output: DetectorOutput, gridSize = 24): WaferMapResult {
  const n = Math.max(8, Math.min(40, Math.round(gridSize)));
  if (
    output.region.type !== 'wafer' ||
    output.region.cx === undefined ||
    output.region.cy === undefined ||
    output.region.r === undefined
  ) {
    return {
      hasWafer: false,
      gridSize: n,
      yieldPct: 0,
      counts: { pass: 0, review: 0, fail: 0, total: 0 },
      dies: [],
      gridCodes: [],
      cluster: {
        pattern: 'none',
        ruleFired: 'No wafer disc detected',
        explanation: 'A wafer map requires a circular wafer region in the image.',
        metrics: { failCount: 0 },
      },
    };
  }

  const { cx, cy, r } = output.region;
  const step = (2 * r) / n;
  const dieArea = step * step;
  const xStart = cx - r;
  const yStart = cy - r;

  const dieFindings = new Map<number, DefectItem[]>();
  const dies: WaferDie[] = [];
  const gridCodes: number[] = new Array(n * n).fill(0);

  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const dcx = xStart + (col + 0.5) * step;
      const dcy = yStart + (row + 0.5) * step;
      const dist = Math.hypot(dcx - cx, dcy - cy);
      const inside = dist <= 0.98 * r;
      dies.push({
        id: formatDieId(row, col),
        row: row + 1,
        col: col + 1,
        cx: dcx,
        cy: dcy,
        status: inside ? 'pass' : 'outside',
        findingCount: 0,
        findingAreaPct: 0,
      });
    }
  }

  for (const defect of output.defects) {
    const col = Math.floor((defect.centroid.x - xStart) / step);
    const row = Math.floor((defect.centroid.y - yStart) / step);
    if (row < 0 || row >= n || col < 0 || col >= n) continue;
    const idx = row * n + col;
    if (dies[idx].status === 'outside') continue;
    const list = dieFindings.get(idx) ?? [];
    list.push(defect);
    dieFindings.set(idx, list);
  }

  let pass = 0;
  let review = 0;
  let fail = 0;
  const failDies: WaferDie[] = [];

  for (let i = 0; i < dies.length; i++) {
    const die = dies[i];
    if (die.status === 'outside') {
      gridCodes[i] = 0;
      continue;
    }
    const list = dieFindings.get(i) ?? [];
    const totalArea = list.reduce((acc, f) => acc + f.area, 0);
    const areaPct = (totalArea / Math.max(1, dieArea)) * 100;
    const hasHigh = list.some((f) => f.severity === 'high');

    die.findingCount = list.length;
    die.findingAreaPct = Number(areaPct.toFixed(2));

    if (hasHigh || list.length >= 2 || areaPct >= 0.5) {
      die.status = 'fail';
      gridCodes[i] = 3;
      fail++;
      failDies.push(die);
    } else if (list.length === 1) {
      die.status = 'review';
      gridCodes[i] = 2;
      review++;
    } else {
      die.status = 'pass';
      gridCodes[i] = 1;
      pass++;
    }
  }

  const total = pass + review + fail;
  const yieldPct = total > 0 ? Number(((pass / total) * 100).toFixed(1)) : 0;

  // Cluster classification
  const failCount = failDies.length;
  let pattern: ClusterPattern = 'random';
  let ruleFired = 'Fallback when no spatial cluster rule matches';
  let explanation = 'Failing dies are scattered without a single geometric signature.';
  const metrics: ClusterMetrics = { failCount };

  if (failCount < 3) {
    pattern = 'none';
    ruleFired = 'Fewer than 3 fail dies';
    explanation = 'Too few failing dies exist to establish a wafer-level spatial cluster.';
  } else {
    // Compute PCA for scratch-line
    let mx = 0;
    let my = 0;
    for (const d of failDies) {
      mx += d.cx;
      my += d.cy;
    }
    mx /= failCount;
    my /= failCount;

    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    const radii: number[] = [];
    let outerCount = 0;

    for (const d of failDies) {
      const dx = d.cx - mx;
      const dy = d.cy - my;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
      const rad = Math.hypot(d.cx - cx, d.cy - cy);
      radii.push(rad);
      if (rad >= 0.75 * r) outerCount++;
    }

    sxx /= failCount;
    syy /= failCount;
    sxy /= failCount;

    const trace = sxx + syy;
    const disc = Math.sqrt((sxx - syy) ** 2 + 4 * sxy * sxy);
    const l1 = Math.max(1e-6, (trace + disc) / 2);
    const l2 = Math.max(1e-6, (trace - disc) / 2);
    const rSquared = 1 - l2 / (l1 + l2);
    const elongation = Math.sqrt(l1 / l2);

    const outerShare = outerCount / failCount;
    const meanRad = radii.reduce((a, b) => a + b, 0) / failCount;
    const varRad = radii.reduce((a, b) => a + (b - meanRad) ** 2, 0) / failCount;
    const stdRad = Math.sqrt(varRad);
    const meanRadiusRatio = meanRad / r;
    const radiusStdRatio = stdRad / r;

    metrics.rSquared = Number(rSquared.toFixed(3));
    metrics.elongation = Number(elongation.toFixed(2));
    metrics.outerShare = Number((outerShare * 100).toFixed(1));
    metrics.radiusStdRatio = Number(radiusStdRatio.toFixed(3));
    metrics.meanRadiusRatio = Number(meanRadiusRatio.toFixed(3));

    if (failCount >= 4 && rSquared > 0.9 && elongation > 3) {
      pattern = 'scratch-line';
      ruleFired = 'fail >= 4, R² > 0.90, elongation > 3.0';
      explanation = 'Failing dies align along a narrow linear path consistent with a mechanical scratch.';
    } else if (failCount >= 5 && outerShare > 0.7) {
      pattern = 'edge';
      ruleFired = 'fail >= 5 and > 70% in outer 25% of radius';
      explanation = 'Most failing dies sit in the outer ring, where handling and edge effects show up first.';
    } else if (failCount >= 6 && radiusStdRatio < 0.12 && meanRadiusRatio >= 0.5 && meanRadiusRatio <= 0.9) {
      pattern = 'ring';
      ruleFired = 'fail >= 6, radius std < 12% of R, mean radius in [0.5R, 0.9R]';
      explanation = 'Failing dies cluster around a narrow radial band typical of radial process non-uniformity.';
    } else if (failCount >= 4 && meanRadiusRatio < 0.35) {
      pattern = 'centre';
      ruleFired = 'fail >= 4 and mean radius < 0.35R';
      explanation = 'Failing dies concentrate near the wafer centre, pointing to a central process zone.';
    } else {
      pattern = 'random';
      ruleFired = 'No linear, edge, ring, or centre threshold met';
      explanation = 'Failing dies are distributed without a single dominant geometric cluster.';
    }
  }

  return {
    hasWafer: true,
    gridSize: n,
    yieldPct,
    counts: { pass, review, fail, total },
    dies: dies.filter((d) => d.status !== 'outside'),
    gridCodes,
    cluster: {
      pattern,
      ruleFired,
      explanation,
      metrics,
    },
  };
}
