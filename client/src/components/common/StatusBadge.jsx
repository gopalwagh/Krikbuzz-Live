import './StatusBadge.css';

export default function StatusBadge({ status }) {
  const normalized = (status || 'SCHEDULED').toLowerCase();
  const label =
    status === 'LIVE'
      ? 'Live'
      : status === 'COMPLETED'
        ? 'Completed'
        : status === 'ABANDONED'
          ? 'Abandoned'
          : 'Upcoming';

  return (
    <span className={`status-badge ${normalized}`}>
      {status === 'LIVE' && <span className="status-dot" aria-hidden="true" />}
      {label}
    </span>
  );
}
