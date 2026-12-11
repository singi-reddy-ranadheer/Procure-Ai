import React from 'react';
import { NavView, Tender } from '../../types';
import {
  LayoutDashboard,
  FolderGit2,
  Table2,
  SearchCode,
  ShieldCheck,
  FileBox,
  FileDiff,
  Gauge,
  History,
  UploadCloud,
  ChevronRight,
  Sparkles,
  Info,
  CheckCircle2,
} from 'lucide-react';

interface SidebarNavProps {
  currentView: NavView;
  onNavigate: (view: NavView) => void;
  selectedTender: Tender;
  onOpenAnalyseModal: () => void;
  isRealTender?: boolean;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  currentView,
  onNavigate,
  selectedTender,
  onOpenAnalyseModal,
  isRealTender = false,
}) => {
  const navItems: { id: NavView; label: string; icon: React.ReactNode; badge?: string; badgeColor?: string }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'tender-workspace',
      label: 'Tender Workspace',
      icon: <FolderGit2 className="w-4 h-4" />,
      badge: selectedTender.refNumber.split('/')[2] || '31245',
      badgeColor: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'compliance-matrix',
      label: 'Compliance Matrix',
      icon: <Table2 className="w-4 h-4" />,
      badge: '18 Req',
      badgeColor: 'bg-emerald-100 text-emerald-800',
    },
    {
      id: 'evidence-investigation',
      label: 'Evidence Investigation',
      icon: <SearchCode className="w-4 h-4" />,
      badge: 'Split Pane',
      badgeColor: 'bg-blue-100 text-blue-800',
    },
    {
      id: 'capability-passport',
      label: 'Capability Passport',
      icon: <ShieldCheck className="w-4 h-4" />,
      badge: 'KYC',
      badgeColor: 'bg-blue-100 text-blue-800',
    },
    {
      id: 'evidence-vault',
      label: 'Evidence Vault',
      icon: <FileBox className="w-4 h-4" />,
      badge: '7 Docs',
      badgeColor: 'bg-slate-100 text-slate-700',
    },
    {
      id: 'corrigendum',
      label: 'Corrigendum & Diff',
      icon: <FileDiff className="w-4 h-4" />,
      badge: 'Alert',
      badgeColor: 'bg-amber-100 text-amber-800',
    },
    {
      id: 'readiness',
      label: 'Bid Readiness',
      icon: <Gauge className="w-4 h-4" />,
      badge: `${selectedTender.readinessScore}%`,
      badgeColor: 'bg-emerald-100 text-emerald-800 font-bold',
    },
    {
      id: 'activity',
      label: 'Activity & Audit',
      icon: <History className="w-4 h-4" />,
    },
  ];

  return (
    <aside className="w-64 bg-surface-container border-r border-border-subtle min-h-[calc(100vh-4rem)] flex flex-col justify-between p-4 flex-shrink-0 hidden md:flex">
      <div className="space-y-4">
        {/* Active Ingestion CTA */}
        <button
          onClick={onOpenAnalyseModal}
          className="w-full flex items-center justify-between p-3 rounded-lg bg-primary hover:bg-primary/90 text-on-primary font-bold text-xs shadow-sm transition-all group"
        >
          <div className="flex items-center gap-2">
             <UploadCloud className="w-4 h-4 text-on-primary/80 group-hover:scale-110 transition-transform" />
            <span>Analyse New Tender</span>
          </div>
           <ChevronRight className="w-4 h-4 text-on-primary/80" />
        </button>

        {/* Navigation Section */}
        <div className="space-y-1">
          <div className="px-3 py-1.5 text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
            Workspace Views
          </div>
          {navItems.map((item) => {
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-slate-100 text-blue-700 font-semibold shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className={isActive ? 'text-blue-600' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${item.badgeColor || 'bg-slate-100 text-slate-700'}`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Geometric Balance Footer System Box */}
      <div className="p-3.5 bg-primary/10 border border-primary/20 rounded-lg text-xs space-y-2">
        <div className="flex items-center justify-between text-primary font-bold text-xs">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
            <span>System Pipeline</span>
          </span>
          <span className="text-[10px] font-mono text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded font-bold">
            READY
          </span>
        </div>
        <p className="text-[11px] text-on-surface-variant leading-relaxed font-sans">
           AI Extraction <span className="text-primary font-mono">-&gt;</span> Rule Engine <span className="text-primary font-mono">-&gt;</span> {isRealTender ? 'Vendor Evidence Context' : 'Officer Verified'}.
        </p>
        <div className="text-[10px] font-mono text-primary/70 pt-1.5 border-t border-primary/20 flex justify-between">
          <span>Engine v2.4.0</span>
          <span>CPPP / GeM Rules</span>
        </div>
      </div>
    </aside>
  );
};
