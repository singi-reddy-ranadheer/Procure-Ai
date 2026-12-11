import React from 'react';
import { ProvenanceType } from '../../types';
import { Sparkles, Cpu, UserCheck, RefreshCw, Server } from 'lucide-react';

interface ProvenanceTagProps {
  type: ProvenanceType | string;
  subtext?: string;
  size?: 'sm' | 'md';
}

export const ProvenanceTag: React.FC<ProvenanceTagProps> = ({ type, subtext, size = 'sm' }) => {
  const norm = String(type).toUpperCase();

  let icon = <Sparkles className="w-3 h-3 text-blue-600" />;
  let label = 'AI EXTRACTED';
  let badgeStyle = 'bg-primary/10 text-primary border-primary/20';

  if (norm.includes('RULE')) {
    icon = <Cpu className="w-3 h-3 text-slate-700" />;
    label = 'RULE ENGINE';
    badgeStyle = 'bg-surface-container-high text-on-surface-variant border-border-subtle';
  } else if (norm.includes('VENDOR') || norm.includes('OFFICER') || norm.includes('VERIFIED')) {
    icon = <UserCheck className="w-3 h-3 text-emerald-700" />;
    label = 'OFFICER VERIFIED';
    badgeStyle = 'bg-status-pass/10 text-status-pass border-status-pass/20 font-semibold';
  } else if (norm.includes('CORR')) {
    icon = <RefreshCw className="w-3 h-3 text-amber-700" />;
    label = 'CORRIGENDUM';
    badgeStyle = 'bg-status-review/10 text-status-review border-status-review/20';
  } else if (norm.includes('SYS')) {
    icon = <Server className="w-3 h-3 text-slate-600" />;
    label = 'SYSTEM HASH';
    badgeStyle = 'bg-surface-container-high text-on-surface-variant border-border-subtle';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[10px] font-sans tracking-wider border ${badgeStyle} ${
        size === 'md' ? 'text-xs py-1 px-2.5' : ''
      }`}
    >
      {icon}
      <span className="font-semibold uppercase">{label}</span>
      {subtext && <span className="text-on-surface-variant font-normal">({subtext})</span>}
    </span>
  );
};
