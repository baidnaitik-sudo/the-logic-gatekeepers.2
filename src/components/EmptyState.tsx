import React from 'react';
import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';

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
  <div className="panel flex min-h-[160px] flex-col items-center justify-center gap-3 p-8 text-center">
    <span className="icon-box text-[#7C8DA6]" aria-hidden="true">
      <Inbox className="h-5 w-5" />
    </span>
    <p className="type-body text-[#9FB0C9] text-center" title={title}>
      {description}
    </p>
    {actionLabel && actionTo && (
      <Link to={actionTo} className="btn-secondary">
        {actionLabel}
      </Link>
    )}
    {actionLabel && onAction && !actionTo && (
      <button type="button" onClick={onAction} className="btn-secondary">
        {actionLabel}
      </button>
    )}
  </div>
);
