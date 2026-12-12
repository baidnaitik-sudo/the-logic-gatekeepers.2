import React from 'react';

interface KpiProps {
  label: string;
  value: string | number;
  sub?: string;
  accent?: 'cyan' | 'violet' | 'success' | 'warning' | 'critical' | 'default';
}

export const Kpi: React.FC<KpiProps> = ({ label, value, sub, accent = 'default' }) => {
  const colorMap: Record<NonNullable<KpiProps['accent']>, string> = {
    cyan: 'text-[#00D9FF]',
    violet: 'text-[#8B5CF6]',
    success: 'text-[#34D399]',
    warning: 'text-[#F59E0B]',
    critical: 'text-[#EF4444]',
    default: 'text-[#EAF2FF]',
  };
  return (
    <div className="panel px-4 py-3.5">
      <div className="eyebrow">{label}</div>
      <div className={`mt-1.5 font-mono text-2xl font-semibold tracking-tight ${colorMap[accent]}`}>
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-[#6B7D99]">{sub}</div>}
    </div>
  );
};
