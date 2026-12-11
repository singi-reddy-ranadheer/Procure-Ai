import React from 'react';
import { cn } from '../../lib/utils';
import { CheckCircle2, XCircle, AlertTriangle, Clock, MinusCircle, AlertOctagon } from 'lucide-react';
import { Status } from '../../types';

/** Lifecycle statuses for vendor evaluation projections (never mixed with compliance PASS/FAIL). */
export type LifecycleStatus = 'MISSING' | 'EXPIRED' | 'CONFLICT' | 'NOT_APPLICABLE';

interface StatusBadgeProps {
  status: Status | LifecycleStatus | string;
  className?: string;
  iconOnly?: boolean;
}

const FALLBACK = {
  bg: 'bg-surface-container-high',
  text: 'text-on-surface-variant',
  border: 'border-border-subtle',
  icon: Clock,
  label: 'Unknown',
};

export function StatusBadge({ status, className, iconOnly = false }: StatusBadgeProps) {
  const config: Record<string, { bg: string; text: string; border: string; icon: typeof Clock; label: string }> = {
    PASS: {
      bg: 'bg-status-pass/10',
      text: 'text-status-pass',
      border: 'border-status-pass/20',
      icon: CheckCircle2,
      label: 'Pass',
    },
    FAIL: {
      bg: 'bg-status-fail/10',
      text: 'text-status-fail',
      border: 'border-status-fail/20',
      icon: XCircle,
      label: 'Fail',
    },
    REVIEW: {
      bg: 'bg-status-review/10',
      text: 'text-status-review',
      border: 'border-status-review/20',
      icon: AlertTriangle,
      label: 'Review',
    },
    PENDING: {
      bg: 'bg-surface-container-high',
      text: 'text-on-surface-variant',
      border: 'border-border-subtle',
      icon: Clock,
      label: 'Pending',
    },
    ERROR: {
      bg: 'bg-error-container',
      text: 'text-on-error-container',
      border: 'border-error/20',
      icon: AlertTriangle,
      label: 'Error',
    },
    MATCH: {
      bg: 'bg-status-pass/10',
      text: 'text-status-pass',
      border: 'border-status-pass/20',
      icon: CheckCircle2,
      label: 'Match',
    },
    CRITICAL_INCONSISTENCY: {
      bg: 'bg-error-container',
      text: 'text-on-error-container',
      border: 'border-error/50',
      icon: AlertTriangle,
      label: 'Critical Inconsistency',
    },
    // Document lifecycle statuses (vendor evaluation projections)
    MISSING: {
      bg: 'bg-status-review/10',
      text: 'text-status-review',
      border: 'border-status-review/20',
      icon: AlertTriangle,
      label: 'Missing',
    },
    EXPIRED: {
      bg: 'bg-error-container',
      text: 'text-on-error-container',
      border: 'border-error/30',
      icon: AlertOctagon,
      label: 'Expired',
    },
    CONFLICT: {
      bg: 'bg-error-container',
      text: 'text-on-error-container',
      border: 'border-error/30',
      icon: AlertTriangle,
      label: 'Conflict',
    },
    NOT_APPLICABLE: {
      bg: 'bg-surface-container-high',
      text: 'text-on-surface-variant',
      border: 'border-border-subtle',
      icon: MinusCircle,
      label: 'Not Applicable',
    },
  };

  const { bg, text, border, icon: Icon, label } = config[status] ?? FALLBACK;

  if (iconOnly) {
    return <Icon className={cn("w-4 h-4", text, className)} />;
  }

  return (
    <span 
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-label-caps text-label-caps uppercase w-max border",
        bg, text, border,
        className
      )}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
    </span>
  );
}
