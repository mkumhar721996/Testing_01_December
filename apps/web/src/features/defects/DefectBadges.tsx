const STATUS_CLASS: Record<string, string> = {
  New: 'badge-info',
  'In progress': 'badge-primary',
  Resolved: 'badge-success',
  Closed: '',
};

const SEVERITY_CLASS: Record<string, string> = {
  Critical: 'badge-danger',
  Major: 'badge-warning',
  Minor: 'badge-info',
  Trivial: '',
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${STATUS_CLASS[status] ?? ''}`}>{status}</span>;
}

export function SeverityBadge({ severity }: { severity: string }) {
  return <span className={`badge ${SEVERITY_CLASS[severity] ?? ''}`}>{severity}</span>;
}
