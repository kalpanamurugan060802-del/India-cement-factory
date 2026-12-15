import React from 'react';

const STATUS_MAP = {
  Approved: 'badge-success',
  Released: 'badge-success',
  Posted: 'badge-success',
  Pass: 'badge-success',
  Delivered: 'badge-success',
  Closed: 'badge-success',
  Completed: 'badge-info',
  Inspected: 'badge-info',
  Allocated: 'badge-info',
  Loaded: 'badge-info',
  'In Transit': 'badge-info',
  'In Progress': 'badge-info',
  Dispatched: 'badge-info',
  Converted: 'badge-info',
  Submitted: 'badge-warning',
  'On Hold': 'badge-warning',
  'Partly Received': 'badge-warning',
  Planned: 'badge-neutral',
  Draft: 'badge-neutral',
  Rejected: 'badge-danger',
  Cancelled: 'badge-danger',
  Fail: 'badge-danger',
};

export function StatusBadge({ status }) {
  const cls = STATUS_MAP[status] || 'badge-neutral';
  return <span className={`badge ${cls}`}>{status}</span>;
}

export function IndiaCementsLogo({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label="The India Cements Limited Logo">
      <circle cx="32" cy="32" r="29" stroke="#FFFFFF" strokeWidth="3.2" fill="rgba(255,255,255,0.08)" />
      <circle cx="32" cy="32" r="22" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="3 2" />
      <path d="M23 20V44M23 20H28M23 44H28" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
      <path
        d="M44 23C41.5 20.5 38 19.5 35 20.5C31 22 29 26.5 29 32C29 37.5 31.2 42 35.5 43.3C38.5 44.2 41.8 43 44 40.5"
        stroke="#FFFFFF"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
