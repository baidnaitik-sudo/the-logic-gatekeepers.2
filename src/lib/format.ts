export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatPercent(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0.00%';
  return `${value.toFixed(decimals)}%`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatMs(ms: number): string {
  if (!Number.isFinite(ms)) return '0 ms';
  return `${Math.round(ms)} ms`;
}

export function makeInspectionId(date = new Date()): string {
  const yy = String(date.getUTCFullYear()).slice(-2);
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `WQ-${yy}${mm}${dd}-${suffix}`;
}

export function formatFindingCount(count: number): string {
  return count === 1 ? '1 finding' : `${count} findings`;
}

export function classLabel(cls: string): string {
  switch (cls) {
    case 'scratch':
      return 'Scratch';
    case 'crack':
      return 'Crack';
    case 'contamination':
      return 'Contamination';
    case 'irregular':
      return 'Irregular pattern';
    default:
      return cls;
  }
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'clear':
      return 'Clear';
    case 'pass':
      return 'Pass';
    case 'review':
      return 'Review';
    case 'critical':
      return 'Critical';
    default:
      return status;
  }
}
