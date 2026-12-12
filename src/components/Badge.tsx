import React from 'react';
import type { DefectClass, InspectionStatus, SeverityLevel } from '../lib/detector';
import { classLabel, statusLabel } from '../lib/format';

export const StatusBadge: React.FC<{ status: InspectionStatus }> = ({ status }) => {
  const styles: Record<InspectionStatus, { border: string; text: string; dot: string }> = {
    clear: {
      border: 'border-[#34D399]/35 bg-[#34D399]/10',
      text: 'text-[#34D399]',
      dot: 'bg-[#34D399] rounded-full',
    },
    pass: {
      border: 'border-[#34D399]/35 bg-[#34D399]/10',
      text: 'text-[#34D399]',
      dot: 'bg-[#34D399] rounded-full',
    },
    review: {
      border: 'border-[#F59E0B]/35 bg-[#F59E0B]/10',
      text: 'text-[#F59E0B]',
      dot: 'bg-[#F59E0B] rounded-sm',
    },
    critical: {
      border: 'border-[#EF4444]/35 bg-[#EF4444]/10',
      text: 'text-[#EF4444]',
      dot: 'bg-[#EF4444] rotate-45',
    },
  };
  const s = styles[status];
  return (
    <span className={`chip ${s.border} ${s.text}`}>
      <span className={`h-1.5 w-1.5 shrink-0 ${s.dot}`} aria-hidden="true" />
      <span>{statusLabel(status)}</span>
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: SeverityLevel }> = ({ severity }) => {
  const styles: Record<SeverityLevel, { border: string; text: string; dot: string }> = {
    low: {
      border: 'border-white/15 bg-white/[0.04]',
      text: 'text-[#9FB0C9]',
      dot: 'bg-[#9FB0C9] rounded-full',
    },
    medium: {
      border: 'border-[#F59E0B]/35 bg-[#F59E0B]/10',
      text: 'text-[#F59E0B]',
      dot: 'bg-[#F59E0B] rounded-sm',
    },
    high: {
      border: 'border-[#EF4444]/35 bg-[#EF4444]/10',
      text: 'text-[#EF4444]',
      dot: 'bg-[#EF4444] rotate-45',
    },
  };
  const s = styles[severity];
  return (
    <span className={`chip ${s.border} ${s.text}`}>
      <span className={`h-1.5 w-1.5 shrink-0 ${s.dot}`} aria-hidden="true" />
      <span>{severity}</span>
    </span>
  );
};

export const ClassBadge: React.FC<{ cls: DefectClass }> = ({ cls }) => {
  return (
    <span className="chip border-white/15 bg-white/[0.04] text-[#EAF2FF]">
      {classLabel(cls)}
    </span>
  );
};

export const DemoBadge: React.FC<{ label?: string }> = ({ label = 'Demo data' }) => (
  <span className="chip border-[#8B5CF6]/35 bg-[#8B5CF6]/12 text-[#C4B5FD]">
    <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" aria-hidden="true" />
    <span>{label}</span>
  </span>
);
