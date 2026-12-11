import React from 'react';
import { StatusType } from '../../types';
import { CheckCircle2, AlertTriangle, XCircle, Clock, AlertOctagon, MinusCircle, ShieldCheck } from 'lucide-react';

interface StatusBadgeProps {
  status: StatusType | string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md', className = '' }) => {
  const norm = String(status).toUpperCase();

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 gap-1 font-bold',
    md: 'text-[11px] px-2.5 py-1 gap-1.5 font-bold tracking-tight',
    lg: 'text-xs px-3 py-1.5 gap-1.5 font-bold',
  }[size];

  switch (norm) {
    case 'PASS':
    case 'VALID':
    case 'PASSED':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-status-pass/10 text-status-pass border border-status-pass/20 ${className}`}
        >
          <CheckCircle2 className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>{norm === 'PASSED' ? 'PASSED' : 'PASS'}</span>
        </span>
      );

    case 'FAIL':
    case 'FAILED':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-status-fail/10 text-status-fail border border-status-fail/20 ${className}`}
        >
          <XCircle className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>{norm}</span>
        </span>
      );

    case 'MISSING':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-status-review/10 text-status-review border border-status-review/20 ${className}`}
        >
          <AlertTriangle className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>MISSING</span>
        </span>
      );

    case 'REVIEW':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-status-review/10 text-status-review border border-status-review/20 ${className}`}
        >
          <AlertTriangle className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>REVIEW</span>
        </span>
      );

    case 'EXPIRING_SOON':
    case 'EXPIRING SOON':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-status-review/10 text-status-review border border-status-review/20 ${className}`}
        >
          <Clock className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>EXPIRING SOON</span>
        </span>
      );

    case 'PROCESSING':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-primary/10 text-primary border border-primary/20 ${className}`}
        >
          <Clock className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>PROCESSING</span>
        </span>
      );

    case 'EXPIRED':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-status-fail/10 text-status-fail border border-status-fail/20 ${className}`}
        >
          <AlertOctagon className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>EXPIRED</span>
        </span>
      );

    case 'INVALID':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-status-fail/10 text-status-fail border border-status-fail/20 ${className}`}
        >
          <XCircle className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>INVALID</span>
        </span>
      );

    case 'VERIFIED':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-primary/10 text-primary border border-primary/20 ${className}`}
        >
          <ShieldCheck className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>VERIFIED</span>
        </span>
      );

    case 'CONFLICT':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-status-fail/10 text-status-fail border border-status-fail/20 ${className}`}
        >
          <AlertTriangle className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>CONFLICT</span>
        </span>
      );

    case 'NOT_APPLICABLE':
    case 'N/A':
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-surface-container-high text-on-surface-variant border border-border-subtle ${className}`}
        >
          <MinusCircle className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span>N/A</span>
        </span>
      );

    default:
      return (
        <span
          className={`inline-flex items-center rounded-full uppercase font-sans ${sizeClasses} bg-surface-container-high text-on-surface-variant border border-border-subtle ${className}`}
        >
          <span>{status}</span>
        </span>
      );
  }
};
