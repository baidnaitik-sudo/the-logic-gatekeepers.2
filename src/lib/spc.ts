export interface SpcInputPoint {
  id: string;
  ts: string;
  totalFindings: number;
  yieldPct?: number;
}

export interface SpcSeriesPoint {
  id: string;
  ts: string;
  value: number;
  outOfControl: boolean;
}

export interface SpcSeries {
  points: SpcSeriesPoint[];
  hasLimits: boolean;
  mean: number;
  sigma: number;
  ucl: number;
  lcl: number;
  flagged: SpcSeriesPoint[];
}

export interface SpcSummary {
  source: 'real' | 'demo';
  defectRate: SpcSeries;
  yieldSeries: SpcSeries | null;
}

function buildSeries(raw: { id: string; ts: string; value: number }[], clampLclZero: boolean): SpcSeries {
  const ordered = [...raw].sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime());
  if (ordered.length === 0) {
    return { points: [], hasLimits: false, mean: 0, sigma: 0, ucl: 0, lcl: 0, flagged: [] };
  }

  const mean = ordered.reduce((acc, p) => acc + p.value, 0) / ordered.length;
  const variance = ordered.reduce((acc, p) => acc + (p.value - mean) ** 2, 0) / ordered.length;
  const sigma = Math.sqrt(variance);
  const hasLimits = ordered.length >= 5;
  const ucl = mean + 3 * sigma;
  const rawLcl = mean - 3 * sigma;
  const lcl = clampLclZero ? Math.max(0, rawLcl) : rawLcl;

  const points: SpcSeriesPoint[] = ordered.map((p) => {
    const out = hasLimits && (p.value > ucl || p.value < lcl);
    return { id: p.id, ts: p.ts, value: Number(p.value.toFixed(2)), outOfControl: out };
  });

  return {
    points,
    hasLimits,
    mean: Number(mean.toFixed(2)),
    sigma: Number(sigma.toFixed(2)),
    ucl: Number(ucl.toFixed(2)),
    lcl: Number(lcl.toFixed(2)),
    flagged: points.filter((p) => p.outOfControl),
  };
}

export function computeSpcTrend(
  realRecords: SpcInputPoint[],
  demoRecords: SpcInputPoint[]
): SpcSummary {
  const useReal = realRecords.length >= 5;
  const chosen = useReal ? realRecords : demoRecords;

  const defectRate = buildSeries(
    chosen.map((r) => ({ id: r.id, ts: r.ts, value: r.totalFindings })),
    true
  );

  const withYield = chosen.filter((r) => typeof r.yieldPct === 'number' && Number.isFinite(r.yieldPct));
  const yieldSeries =
    withYield.length >= 2
      ? buildSeries(
          withYield.map((r) => ({ id: r.id, ts: r.ts, value: r.yieldPct as number })),
          true
        )
      : null;

  return {
    source: useReal ? 'real' : 'demo',
    defectRate,
    yieldSeries,
  };
}
