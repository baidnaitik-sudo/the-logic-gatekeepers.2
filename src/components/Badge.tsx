import React from 'react';
import type { DefectClass, InspectionStatus, SeverityLevel } from '../lib/detector';
import { classLabel, statusLabel } from '../lib/format';

export const StatusBadge: React.FC<{ status: InspectionStatus }> = ({ status }) => {
  const styles: Record<InspectionStatus, string> = {
    clear: 'border-[#34D399]/35 bg-[#34D399]/10 text-[#34D399]',
    pass: 'border-[#00D9FF]/35 bg-[#00D9FF]/10 text-[#00D9FF]',
    review: 'border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#F59E0B]',
    critical: 'border-[#EF4444]/35 bg-[#EF4444]/10 text-[#EF4444]',
  };
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider ${styles[status]}`}>
      {statusLabel(status)}
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: SeverityLevel }> = ({ severity }) => {
  const styles: Record<SeverityLevel, string> = {
    low: 'border-[#00D9FF]/35 bg-[#00D9FF]/10 text-[#00D9FF]',
    medium: 'border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#F59E0B]',
    high: 'border-[#EF4444]/35 bg-[#EF4444]/10 text-[#EF4444]',
  };
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider ${styles[severity]}`}>
      {severity}
    </span>
  );
};

export const ClassBadge: React.FC<{ cls: DefectClass }> = ({ cls }) => {
  const styles: Record<DefectClass, string> = {
    scratch: 'border-[#00D9FF]/30 bg-[#00D9FF]/10 text-[#00D9FF]',
    crack: 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#EF4444]',
    contamination: 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]',
    irregular: 'border-[#8B5CF6]/30 bg-[#8B5CF6]/10 text-[#8B5CF6]',
  };
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] ${styles[cls]}`}>
      {classLabel(cls)}
    </span>
  );
};

export const DemoBadge: React.FC<{ label?: string }> = ({ label = 'Demo data' }) => (
  <span className="inline-flex items-center rounded-md border border-[#8B5CF6]/35 bg-[#8B5CF6]/12 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#C4B5FD]">
    {label}
  </span>
);
