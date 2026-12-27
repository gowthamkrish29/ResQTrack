import React from 'react';

const STATUS_STYLES = {
  // Active / Success -> Green
  ACTIVE: 'bg-emerald-50 text-[#198754] border-emerald-200',
  RESOLVED: 'bg-emerald-50 text-[#198754] border-emerald-200',
  Resolved: 'bg-emerald-50 text-[#198754] border-emerald-200',
  Closed: 'bg-emerald-50 text-[#198754] border-emerald-200',
  RESCUED: 'bg-emerald-50 text-[#198754] border-emerald-200',
  CLOSED: 'bg-emerald-50 text-[#198754] border-emerald-200',
  Active: 'bg-emerald-50 text-[#198754] border-emerald-200',
  'Vehicle Located': 'bg-emerald-50 text-[#198754] border-emerald-200',

  // Completed / In Progress -> Blue
  COMPLETED: 'bg-blue-50 text-[#1D5D91] border-blue-200',
  Acknowledged: 'bg-blue-50 text-[#1D5D91] border-blue-200',
  'Rescue Team Dispatched': 'bg-blue-50 text-[#1D5D91] border-blue-200',
  'Search in Progress': 'bg-blue-50 text-[#1D5D91] border-blue-200',
  'Rescue in Progress': 'bg-blue-50 text-[#1D5D91] border-blue-200',
  'Rescue In Progress': 'bg-blue-50 text-[#1D5D91] border-blue-200',
  INVESTIGATING: 'bg-blue-50 text-[#1D5D91] border-blue-200',
  EN_ROUTE: 'bg-blue-50 text-[#1D5D91] border-blue-200',
  ON_SITE: 'bg-blue-50 text-[#1D5D91] border-blue-200',
  LOCATED: 'bg-blue-50 text-[#1D5D91] border-blue-200',

  // Pending / Assigned / Warning -> Orange
  OPEN: 'bg-amber-50 text-amber-800 border-amber-200',
  'Pending Verification': 'bg-amber-50 text-amber-800 border-amber-200',
  Assigned: 'bg-amber-50 text-amber-800 border-amber-200',
  DISPATCHED: 'bg-amber-50 text-amber-800 border-amber-200',
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  HIGH: 'bg-amber-50 text-amber-800 border-amber-200',
  GPS_DISCONNECTED: 'bg-amber-50 text-amber-800 border-amber-200',
  DISCONNECTED: 'bg-amber-50 text-amber-800 border-amber-200',
  MEDIUM: 'bg-slate-100 text-[#263445] border-slate-200',
  LOW: 'bg-slate-100 text-[#64748B] border-slate-200',

  // Overdue / Critical -> Red
  OVERDUE: 'bg-red-50 text-[#C62828] border-red-200',
  CRITICAL: 'bg-red-50 text-[#C62828] border-red-200',
  'Confirmed Emergency': 'bg-red-50 text-[#C62828] border-red-200',

  // Neutral / Stopped
  DISMISSED: 'bg-slate-100 text-[#64748B] border-slate-200',
  NOT_STARTED: 'bg-slate-100 text-[#64748B] border-slate-200',
  STOPPED: 'bg-slate-100 text-[#64748B] border-slate-200',
};

const StatusBadge = ({ status, className = '' }) => {
  const label = status || 'UNKNOWN';
  const style = STATUS_STYLES[label] || 'bg-slate-100 text-[#263445] border-slate-200';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style} ${className}`}
    >
      {label}
    </span>
  );
};

export default StatusBadge;
