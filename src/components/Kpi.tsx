import React from 'react';

interface KpiProps {
  label: string;
  value: string | number;
  sub?: string;
  accent?: 'cyan' | 'violet' | 'success' | 'warning' | 'critical' | 'default';
}

export const Kpi: React.FC<KpiProps> = ({ label, value, sub, accent = 'default' }) => {
  const colorMap: Record<NonNullable<KpiProps['accent']>, string> = {
    cyan: 'text-[#EAF2FF]',
    violet: 'text-[#8B5CF6]',
    success: 'text-[#34D399]',
    warning: 'text-[#F59E0B]',
    critical: 'text-[#EF4444]',
    default: 'text-[#EAF2FF]',
  };
  return (
    <div className="panel flex flex-col gap-1">
      <div className="type-label">{label}</div>
      <div className={`type-section font-mono tabular ${colorMap[accent]}`}>{value}</div>
      {sub && <div className="type-meta text-[#7C8DA6]">{sub}</div>}
    </div>
  );
};
