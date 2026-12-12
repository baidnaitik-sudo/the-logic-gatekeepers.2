import React from 'react';
import type { SpcSeries } from '../lib/spc';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export const DonutChart: React.FC<{ slices: DonutSlice[]; emptyText?: string }> = ({
  slices,
  emptyText = 'No findings in filtered records.',
}) => {
  const total = slices.reduce((acc, s) => acc + s.value, 0);
  if (total === 0) {
    return <div className="py-10 text-center text-xs text-[#6B7D99]">{emptyText}</div>;
  }

  const r = 48;
  const cx = 64;
  const cy = 64;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <svg viewBox="0 0 128 128" className="h-32 w-32 shrink-0" aria-label="Defect distribution donut">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="16" />
        {slices.map((s) => {
          const frac = s.value / total;
          const dash = frac * circ;
          const curOffset = offset;
          offset += dash;
          if (s.value === 0) return null;
          return (
            <circle
              key={s.label}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth="16"
              strokeDasharray={`${dash} ${circ - dash}`}
              strokeDashoffset={-curOffset}
              transform={`rotate(-90 ${cx} ${cy})`}
            />
          );
        })}
        <text x={cx} y={cy - 2} textAnchor="middle" fill="#EAF2FF" fontSize="18" fontFamily="monospace" fontWeight="600">
          {total}
        </text>
        <text x={cx} y={cy + 14} textAnchor="middle" fill="#6B7D99" fontSize="9" fontFamily="monospace">
          FINDINGS
        </text>
      </svg>

      <div className="flex-1 space-y-2 w-full">
        {slices.map((s) => {
          const pct = Math.round((s.value / total) * 100);
          return (
            <div key={s.label} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                <span className="text-[#9FB0C9]">{s.label}</span>
              </div>
              <span className="font-mono text-[#EAF2FF]">
                {s.value} <span className="text-[#6B7D99]">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const HorizontalBarChart: React.FC<{
  items: { label: string; value: number; color: string }[];
}> = ({ items }) => {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-[#9FB0C9]">{item.label}</span>
            <span className="font-mono text-[#EAF2FF]">{item.value}</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${(item.value / max) * 100}%`, backgroundColor: item.color }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

export const ColumnChart: React.FC<{
  bars: { label: string; value: number }[];
  color?: string;
}> = ({ bars, color = '#00D9FF' }) => {
  if (bars.length === 0) {
    return <div className="py-10 text-center text-xs text-[#6B7D99]">No inspections in range.</div>;
  }
  const max = Math.max(1, ...bars.map((b) => b.value));
  const w = 420;
  const h = 150;
  const padB = 22;
  const padT = 12;
  const barW = Math.max(8, (w - 20) / bars.length - 4);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-40">
      <line x1="10" y1={h - padB} x2={w - 10} y2={h - padB} stroke="rgba(255,255,255,0.12)" />
      {bars.map((b, idx) => {
        const x = 12 + idx * ((w - 24) / bars.length);
        const bh = ((h - padB - padT) * b.value) / max;
        const y = h - padB - bh;
        return (
          <g key={`${b.label}-${idx}`}>
            <rect x={x} y={y} width={barW} height={Math.max(1, bh)} rx="3" fill={color} fillOpacity={b.value > 0 ? 0.85 : 0.15} />
            {idx % 2 === 0 && (
              <text x={x + barW / 2} y={h - 6} textAnchor="middle" fill="#6B7D99" fontSize="9" fontFamily="monospace">
                {b.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};

export const LineTrendChart: React.FC<{
  points: { label: string; value: number }[];
  color?: string;
}> = ({ points, color = '#8B5CF6' }) => {
  if (points.length === 0) {
    return <div className="py-10 text-center text-xs text-[#6B7D99]">No data points to plot.</div>;
  }
  const w = 420;
  const h = 150;
  const padL = 28;
  const padR = 12;
  const padT = 14;
  const padB = 22;
  const max = Math.max(1, ...points.map((p) => p.value));

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? (padL + w - padR) / 2
        : padL + (idx / (points.length - 1)) * (w - padL - padR);
    const y = h - padB - (p.value / max) * (h - padT - padB);
    return { x, y, ...p };
  });

  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-40">
      <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="rgba(255,255,255,0.12)" />
      <text x={padL - 4} y={padT + 4} textAnchor="end" fill="#6B7D99" fontSize="9" fontFamily="monospace">
        {max}
      </text>
      <text x={padL - 4} y={h - padB} textAnchor="end" fill="#6B7D99" fontSize="9" fontFamily="monospace">
        0
      </text>
      {coords.length > 1 && <path d={pathD} fill="none" stroke={color} strokeWidth="2" />}
      {coords.map((c, idx) => (
        <circle key={idx} cx={c.x} cy={c.y} r="3.5" fill={color}>
          <title>{`${c.label}: ${c.value}`}</title>
        </circle>
      ))}
    </svg>
  );
};

export const SpcChart: React.FC<{
  series: SpcSeries;
  title: string;
  unit?: string;
}> = ({ series, title, unit = '' }) => {
  const { points, hasLimits, mean, ucl, lcl } = series;
  const w = 520;
  const h = 180;
  const padL = 38;
  const padR = 16;
  const padT = 16;
  const padB = 26;

  if (points.length === 0) {
    return <div className="py-10 text-center text-xs text-[#6B7D99]">No inspections available for SPC series.</div>;
  }

  const allVals = points.map((p) => p.value);
  if (hasLimits) allVals.push(ucl, lcl, mean);
  const minV = Math.min(0, ...allVals);
  const maxV = Math.max(minV + 1, ...allVals);

  const mapY = (v: number) => h - padB - ((v - minV) / (maxV - minV)) * (h - padT - padB);
  const mapX = (i: number) =>
    points.length === 1 ? (padL + w - padR) / 2 : padL + (i / (points.length - 1)) * (w - padL - padR);

  const pathD = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(i).toFixed(1)} ${mapY(p.value).toFixed(1)}`)
    .join(' ');

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#EAF2FF]">{title}</span>
        {!hasLimits ? (
          <span className="font-mono text-[11px] text-[#F59E0B]">
            Not enough inspections for control limits (need 5+)
          </span>
        ) : (
          <span className="font-mono text-[11px] text-[#9FB0C9]">
            Mean {mean}{unit} | UCL {ucl}{unit} | LCL {lcl}{unit}
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44">
        <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="rgba(255,255,255,0.12)" />
        {hasLimits && (
          <>
            <line
              x1={padL}
              y1={mapY(ucl)}
              x2={w - padR}
              y2={mapY(ucl)}
              stroke="#EF4444"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />
            <line
              x1={padL}
              y1={mapY(mean)}
              x2={w - padR}
              y2={mapY(mean)}
              stroke="#34D399"
              strokeDasharray="3 3"
              strokeWidth="1.2"
            />
            <line
              x1={padL}
              y1={mapY(lcl)}
              x2={w - padR}
              y2={mapY(lcl)}
              stroke="#F59E0B"
              strokeDasharray="4 4"
              strokeWidth="1.2"
            />
          </>
        )}
        <text x={padL - 4} y={padT + 4} textAnchor="end" fill="#6B7D99" fontSize="9" fontFamily="monospace">
          {maxV.toFixed(1)}
        </text>
        <text x={padL - 4} y={h - padB} textAnchor="end" fill="#6B7D99" fontSize="9" fontFamily="monospace">
          {minV.toFixed(1)}
        </text>
        {points.length > 1 && <path d={pathD} fill="none" stroke="#00D9FF" strokeWidth="2" />}
        {points.map((p, i) => (
          <g key={`${p.id}-${i}`}>
            <circle
              cx={mapX(i)}
              cy={mapY(p.value)}
              r={p.outOfControl ? 5 : 3.5}
              fill={p.outOfControl ? '#EF4444' : '#00D9FF'}
              stroke={p.outOfControl ? '#FFFFFF' : 'none'}
              strokeWidth={1.5}
            >
              <title>{`${p.id}: ${p.value}${unit}`}</title>
            </circle>
          </g>
        ))}
      </svg>
    </div>
  );
};
