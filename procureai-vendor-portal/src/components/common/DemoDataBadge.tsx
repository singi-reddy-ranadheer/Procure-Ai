import React from 'react';
import { Database, Info } from 'lucide-react';

interface DemoDataBadgeProps {
  label?: string;
  className?: string;
}

export const DemoDataBadge: React.FC<DemoDataBadgeProps> = ({
  label = 'DEMO DATA — INDIAN PROCUREMENT FIXTURES',
  className = '',
}) => {
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-amber-50 text-amber-800 border border-amber-200 font-semibold tracking-wider ${className}`}
      title="This environment uses simulated procurement data matching actual GeM / CPPP tender structures."
    >
      <Database className="w-3 h-3 text-amber-600" />
      <span>{label}</span>
    </div>
  );
};

export const SimulatedNoticeBanner: React.FC = () => {
  return (
    <div className="bg-slate-900 text-slate-200 text-xs px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
      <div className="flex items-center gap-2">
        <Info className="w-4 h-4 text-blue-400 flex-shrink-0" />
        <span>
          <strong className="text-white">Notice:</strong> Final bid submission must be completed on the official GeM / Government portal. ProcureAI is a preparation & compliance verification tool.
        </span>
      </div>
      <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
        <span>MSME Rule 170 / PPO 2017 Active</span>
        <span className="hidden sm:inline">•</span>
        <span className="hidden sm:inline">Deterministic Rules Engine v2.4</span>
      </div>
    </div>
  );
};
