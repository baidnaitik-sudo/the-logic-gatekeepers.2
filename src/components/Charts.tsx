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
    return <p className="type-body py-8 text-center text-[#7C8DA6]">{emptyText}</p>;
  }

  const r = 46;
  const cx = 64;
  const cy = 64;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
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
        <text x={cx} y={cy - 2} textAnchor="middle" fill="#EAF2FF" fontSize="16" fontFamily="monospace" fontWeight="600">
          {total}
        </text>
        <text x={cx} y={cy + 14} textAnchor="middle" fill="#7C8DA6" fontSize="10" fontFamily="monospace">
          TOTAL
        </text>
      </svg>

      <div className="flex-1 flex flex-col gap-2 w-full">
        {slices.map((s) => {
          const pct = Math.round((s.value / total) * 100);
          return (
            <div key={s.label} className="flex items-center justify-between gap-2 type-dense">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[2px] shrink-0" style={{ backgroundColor: s.color }} />
                <span className="text-[#9FB0C9]">{s.label}</span>
              </div>
              <span className="font-mono tabular text-[#EAF2FF]">
                {s.value} <span className="text-[#7C8DA6]">({pct}%)</span>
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
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-1">
          <div className="flex justify-between type-dense">
            <span className="text-[#9FB0C9]">{item.label}</span>
            <span className="font-mono tabular text-[#EAF2FF]">{item.value}</span>
          </div>
          <div className="h-2 w-full rounded-[2px] bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-[2px]"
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
    return <p className="type-body py-8 text-center text-[#7C8DA6]">No inspections in range.</p>;
  }
  const max = Math.max(1, ...bars.map((b) => b.value));
  const w = 360;
  const h = 150;
  const padL = 26;
  const padR = 8;
  const padB = 24;
  const padT = 16;
  const slotW = (w - padL - padR) / bars.length;
  const barW = Math.max(6, slotW - 2);
  const labelStep = Math.max(1, Math.ceil(bars.length / 5));

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-40">
      <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="rgba(255,255,255,0.06)" />
      <text x={padL - 4} y={padT + 4} textAnchor="end" fill="#7C8DA6" fontSize="10" fontFamily="monospace">
        {max}
      </text>
      <text x={padL - 4} y={h - padB} textAnchor="end" fill="#7C8DA6" fontSize="10" fontFamily="monospace">
        0
      </text>
      {bars.map((b, idx) => {
        const x = padL + idx * slotW + 1;
        const bh = ((h - padB - padT) * b.value) / max;
        const y = h - padB - bh;
        return (
          <g key={`${b.label}-${idx}`}>
            <path
              d={`M ${x} ${h - padB} V ${y + 2} Q ${x} ${y} ${x + 2} ${y} H ${x + barW - 2} Q ${
                x + barW
              } ${y} ${x + barW} ${y + 2} V ${h - padB} Z`}
              fill={color}
              fillOpacity={b.value > 0 ? 0.85 : 0.14}
            />
            {b.value > 0 && (
              <text
                x={x + barW / 2}
                y={Math.max(10, y - 3)}
                textAnchor="middle"
                fill="#EAF2FF"
                fontSize="10"
                fontFamily="monospace"
              >
                {b.value}
              </text>
            )}
            {idx % labelStep === 0 && (
              <text x={x + barW / 2} y={h - 6} textAnchor="middle" fill="#7C8DA6" fontSize="10" fontFamily="monospace">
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
}> = ({ points, color = '#00D9FF' }) => {
  if (points.length === 0) {
    return <p className="type-body py-8 text-center text-[#7C8DA6]">No data points to plot.</p>;
  }
  const w = 360;
  const h = 150;
  const padL = 28;
  const padR = 12;
  const padT = 16;
  const padB = 24;
  const max = Math.max(1, ...points.map((p) => p.value));
  const showMarkers = points.length < 12;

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
      <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="rgba(255,255,255,0.06)" />
      <text x={padL - 4} y={padT + 4} textAnchor="end" fill="#7C8DA6" fontSize="10" fontFamily="monospace">
        {max}
      </text>
      <text x={padL - 4} y={h - padB} textAnchor="end" fill="#7C8DA6" fontSize="10" fontFamily="monospace">
        0
      </text>
      {coords.length > 1 && <path d={pathD} fill="none" stroke={color} strokeWidth="1.5" />}
      {showMarkers &&
        coords.map((c, idx) => (
          <circle key={idx} cx={c.x} cy={c.y} r="3" fill={color}>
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
  const w = 440;
  const h = 175;
  const padL = 38;
  const padR = 12;
  const padT = 16;
  const padB = 24;

  if (points.length === 0) {
    return <p className="type-body py-8 text-center text-[#7C8DA6]">No inspections available for SPC series.</p>;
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
  const showMarkers = points.length < 12;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-card">{title}</span>
        {!hasLimits ? (
          <span className="type-meta font-mono text-[#F59E0B]">
            Not enough inspections for control limits (need 5+)
          </span>
        ) : (
          <span className="type-meta font-mono tabular text-[#9FB0C9]">
            Mean {mean}{unit} · UCL {ucl}{unit} · LCL {lcl}{unit}
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44">
        <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="rgba(255,255,255,0.06)" />
        {hasLimits && (
          <>
            <line x1={padL} y1={mapY(ucl)} x2={w - padR} y2={mapY(ucl)} stroke="#EF4444" strokeWidth="1" />
            <line x1={padL} y1={mapY(mean)} x2={w - padR} y2={mapY(mean)} stroke="#7C8DA6" strokeWidth="1" />
            <line x1={padL} y1={mapY(lcl)} x2={w - padR} y2={mapY(lcl)} stroke="#F59E0B" strokeWidth="1" />
          </>
        )}
        <text x={padL - 4} y={padT + 4} textAnchor="end" fill="#7C8DA6" fontSize="10" fontFamily="monospace">
          {maxV.toFixed(1)}
        </text>
        <text x={padL - 4} y={h - padB} textAnchor="end" fill="#7C8DA6" fontSize="10" fontFamily="monospace">
          {minV.toFixed(1)}
        </text>
        {points.length > 1 && <path d={pathD} fill="none" stroke="#00D9FF" strokeWidth="1.5" />}
        {points.map((p, i) =>
          showMarkers || p.outOfControl ? (
            <circle
              key={`${p.id}-${i}`}
              cx={mapX(i)}
              cy={mapY(p.value)}
              r={p.outOfControl ? 4 : 2.5}
              fill={p.outOfControl ? '#EF4444' : '#00D9FF'}
            >
              <title>{`${p.id}: ${p.value}${unit}`}</title>
            </circle>
          ) : null
        )}
      </svg>
    </div>
  );
};
