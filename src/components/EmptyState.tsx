import React from 'react';
import { Link } from 'react-router-dom';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}) => (
  <div className="panel p-6 text-left">
    <div className="eyebrow mb-2">Empty State</div>
    <h3 className="text-base font-semibold text-[#EAF2FF]">{title}</h3>
    <p className="mt-1.5 max-w-xl text-sm text-[#9FB0C9]">{description}</p>
    {actionLabel && actionTo && (
      <Link to={actionTo} className="btn-primary mt-4">
        {actionLabel}
      </Link>
    )}
    {actionLabel && onAction && !actionTo && (
      <button type="button" onClick={onAction} className="btn-primary mt-4">
        {actionLabel}
      </button>
    )}
  </div>
);
