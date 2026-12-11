import React from 'react';
import { Tender, NavView, Requirement, CapabilityDocument, CorrigendumItem } from '../../types';
import { VENDOR_PROFILE } from '../../data/mockData';
import { VendorIntelligence } from '../../lib/api';
import { StatusBadge } from '../common/StatusBadge';
import { DemoDataBadge } from '../common/DemoDataBadge';
import {
  FolderGit2,
  FileDiff,
  ShieldCheck,
  FileBox,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  Clock,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Building2,
  Layers,
  Upload,
  SearchCode,
  Download,
  Activity,
  History,
  FileCheck,
} from 'lucide-react';

interface DashboardViewProps {
  tenders: Tender[];
  selectedTender: Tender;
  onSelectTender: (tender: Tender) => void;
  onNavigate: (view: NavView) => void;
  requirements: Requirement[];
  documents: CapabilityDocument[];
  corrigenda: CorrigendumItem[];
  onOpenAnalyseModal: () => void;
  onInvestigateRequirement: (req: Requirement) => void;
  intelligence?: VendorIntelligence | null;
  isLive?: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  tenders,
  selectedTender,
  onSelectTender,
  onNavigate,
  requirements,
  documents,
  corrigenda,
  onOpenAnalyseModal,
  onInvestigateRequirement,
  intelligence,
  isLive = false,
}) => {
  // Urgent items
  const urgentTender = tenders.find((t) => t.isUrgent || t.corrigendumDetected);
  const expiringDocs = documents.filter((d) => d.status === 'EXPIRING_SOON' || d.status === 'EXPIRED');
  const reviewRequirements = requirements.filter((r) => r.status === 'REVIEW' || r.status === 'MISSING');
  const passCount = requirements.filter((r) => r.status === 'PASS').length;
  const reviewCount = requirements.filter((r) => r.status === 'REVIEW').length;
  const missingCount = requirements.filter((r) => r.status === 'MISSING').length;

  // Calculate circular circumference for readiness gauge
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (selectedTender.readinessScore / 100) * circumference;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12">
      {/* 1. Geometric Active Bid Summary Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-xs font-bold font-mono tracking-wider text-blue-600 uppercase">
              ACTIVE BID SUMMARY
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-xs font-mono text-slate-500 font-bold">{selectedTender.refNumber}</span>
            {!isLive && <DemoDataBadge className="inline-flex" />}
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-800 tracking-tight uppercase">
            {selectedTender.title}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Authority: <span className="font-semibold text-slate-700">{selectedTender.organization}</span> • Value: <span className="font-mono font-bold text-slate-800">{selectedTender.estimatedValue}</span> • Deadline: <span className="text-slate-700">{selectedTender.deadlineDisplay}</span>
          </p>
        </div>

        <div className="flex items-center gap-4 sm:gap-6">
          <div className="text-right">
            <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">READINESS</div>
            <div className="text-xl font-bold font-mono text-blue-600">{selectedTender.readinessScore}%</div>
            <div className="text-[10px] text-slate-500 font-mono">
              {selectedTender.verifiedCount}/{selectedTender.totalRequirements} VALIDATED
            </div>
          </div>
          <button
            onClick={() => onNavigate('evidence-investigation')}
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-4 py-2.5 rounded-lg shadow-sm flex items-center gap-2 transition-colors cursor-pointer"
          >
            <span>Continue Investigation</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLive && intelligence && <div className="grid grid-cols-1 lg:grid-cols-3 gap-4"><div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-xs"><div className="flex items-center justify-between mb-3"><h2 className="text-xs font-bold text-slate-700 uppercase tracking-tight">Critical tender risks</h2><button onClick={() => onNavigate('readiness')} className="text-xs text-blue-600 font-bold">Open actions</button></div><div className="space-y-2">{intelligence.risks.filter((risk) => risk.severity !== 'SATISFIED').slice(0, 4).map((risk) => <button key={`${risk.requirement_id}-${risk.title}`} onClick={() => { const requirement = requirements.find((item) => item.id === risk.requirement_id); if (requirement) onInvestigateRequirement(requirement); else onNavigate('readiness'); }} className="w-full text-left flex items-start gap-2 p-2 rounded-lg bg-slate-50 hover:bg-slate-100"><span className={`text-[10px] font-mono font-bold ${risk.severity === 'CRITICAL' ? 'text-rose-700' : 'text-amber-700'}`}>{risk.severity}</span><span className="text-xs text-slate-800">{risk.action}</span></button>)}</div></div><div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs"><h2 className="text-xs font-bold text-slate-700 uppercase tracking-tight mb-3">Potential provisions</h2>{intelligence.benefits.length ? intelligence.benefits.slice(0, 4).map((benefit) => <div key={benefit.id} className="text-[11px] border-b border-slate-100 py-2"><div className="font-bold text-slate-800">{benefit.type.replaceAll('_', ' ')}</div><div className="text-slate-500">{benefit.applicability} · {benefit.evidence_status}</div></div>) : <p className="text-xs text-slate-500">No supported provision detected.</p>}</div></div>}

      {/* 2. Corrigendum Urgent Notification Banner (if any) */}
      {urgentTender && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-500 text-white rounded-lg flex-shrink-0 mt-0.5">
              <FileDiff className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-xs text-amber-950 font-mono uppercase">
                  CORRIGENDUM ALERT • {urgentTender.refNumber}
                </span>
                <span className="text-[10px] font-bold font-mono bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full">
                  CLAUSE REVISED
                </span>
              </div>
              <p className="text-xs text-amber-900 mt-1">
                {urgentTender.corrigendumSummary || 'Tender clauses amended by authority. 1 requirement shifted from PASS to REVIEW.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('corrigendum')}
            className="px-4 py-2 bg-amber-800 text-white text-xs font-bold rounded-lg hover:bg-amber-900 transition-colors flex items-center gap-1.5 self-start md:self-auto flex-shrink-0"
          >
            <span>Review Diff & Impact</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3. Four Geometric Top Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigate('compliance-matrix')}
          className="bg-white p-4 border border-slate-200 rounded-xl shadow-xs cursor-pointer hover:border-blue-300 transition-colors"
        >
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
            Total Requirements
          </div>
          <div className="text-2xl font-bold font-mono text-slate-800">{requirements.length}</div>
          <div className="text-[10px] text-blue-600 font-mono mt-1 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>{isLive ? 'Extraction confidence tracked' : '100% Extracted by AI'}</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('compliance-matrix')}
          className="bg-white p-4 border border-slate-200 rounded-xl shadow-xs cursor-pointer hover:border-emerald-300 transition-colors"
        >
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
            Rule Matches (PASS)
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-600">{passCount}</div>
          <div className="text-[10px] text-emerald-600 font-mono mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>{Math.round((passCount / (requirements.length || 1)) * 100)}% Compliance</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('compliance-matrix')}
          className="bg-white p-4 border border-slate-200 rounded-xl shadow-xs cursor-pointer hover:border-amber-300 transition-colors"
        >
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
            Flagged Review
          </div>
          <div className="text-2xl font-bold font-mono text-amber-500">{reviewCount}</div>
          <div className="text-[10px] text-amber-600 font-mono mt-1 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>Requires Evidence</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('evidence-vault')}
          className="bg-white p-4 border border-slate-200 rounded-xl shadow-xs cursor-pointer hover:border-rose-300 transition-colors"
        >
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
            Missing Evidence
          </div>
          <div className="text-2xl font-bold font-mono text-rose-500">{missingCount}</div>
          <div className="text-[10px] text-rose-600 font-mono mt-1 flex items-center gap-1">
            <XCircle className="w-3 h-3" />
            <span>Action Required</span>
          </div>
        </div>
      </div>

      {/* 4. 12-Column Geometric Balanced Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (8 cols): Critical Requirements Matrix & Workspace List */}
        <div className="lg:col-span-8 space-y-6">
          {/* Critical Requirements Matrix Panel */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-700 uppercase tracking-tight flex items-center gap-2">
                <SearchCode className="w-4 h-4 text-blue-600" />
                <span>Critical Requirements Matrix</span>
              </h2>
              <button
                onClick={() => onNavigate('compliance-matrix')}
                className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1"
              >
                <span>View Full Matrix ({requirements.length})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {requirements.slice(0, 5).map((req) => (
                <div
                  key={req.id}
                  onClick={() => onInvestigateRequirement(req)}
                  className="p-4 flex items-center justify-between hover:bg-slate-50/80 transition-colors cursor-pointer gap-4 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded">
                      {req.code}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-800 truncate group-hover:text-blue-600 transition-colors">
                        {req.title}
                      </div>
                      <div className="text-xs text-slate-500 truncate flex items-center gap-2 mt-0.5">
                        <span>{req.category}</span>
                        <span className="text-slate-300">•</span>
                        <span className="font-mono text-[11px] text-slate-400 truncate">
                          {req.extractedValue || req.tenderText}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span
                      className={`text-[9px] font-mono px-2 py-0.5 rounded border hidden sm:inline-flex ${
                        req.status === 'PASS'
                          ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                          : req.status === 'REVIEW'
                          ? 'text-amber-700 bg-amber-50 border-amber-100'
                          : 'text-rose-700 bg-rose-50 border-rose-100'
                      }`}
                    >
                      {req.deterministicRule || 'RULE MATCH'}
                    </span>
                    <StatusBadge status={req.status} size="sm" />
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 transition-colors" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Tender Workspaces Carousel / Cards */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-700 uppercase tracking-tight flex items-center gap-2">
                <FolderGit2 className="w-4 h-4 text-blue-600" />
                <span>Active Tender Workspaces ({tenders.length})</span>
              </h2>
              <button
                onClick={() => onNavigate('tender-workspace')}
                className="text-xs text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1"
              >
                <span>Manage Workspaces</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {tenders.map((tender) => {
                const isSelected = tender.id === selectedTender.id;
                return (
                  <div
                    key={tender.id}
                    onClick={() => onSelectTender(tender)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer bg-white ${
                      isSelected
                        ? 'border-blue-600 shadow-sm ring-1 ring-blue-600/30'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <div>
                        <span className="font-mono font-bold text-xs text-blue-600">
                          {tender.refNumber}
                        </span>
                        <h3 className="font-bold text-xs text-slate-900 mt-1 line-clamp-1">
                          {tender.title}
                        </h3>
                        <p className="text-[11px] text-slate-500">{tender.organization}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="font-mono font-bold text-sm text-slate-900">{tender.readinessScore}%</div>
                        <div className="text-[10px] text-slate-400">Readiness</div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="font-mono text-slate-700 font-semibold">{tender.estimatedValue}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTender(tender);
                          onNavigate('tender-workspace');
                        }}
                        className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column (4 cols): Readiness Gauge & Geometric Audit Timeline */}
        <div className="lg:col-span-4 space-y-6">
          {/* Card 1: Readiness Score Gauge */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
              Readiness Score
            </h3>

            {/* Circular Gauge */}
            <div className="flex items-center justify-center my-4">
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
                  <circle
                    className="text-slate-100"
                    strokeWidth="8"
                    stroke="currentColor"
                    fill="transparent"
                    r={radius}
                    cx="40"
                    cy="40"
                  />
                  <circle
                    className="text-blue-600 transition-all duration-700 ease-out"
                    strokeWidth="8"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r={radius}
                    cx="40"
                    cy="40"
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold font-mono text-slate-800">
                    {selectedTender.readinessScore}%
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {selectedTender.readinessScore >= 80 ? 'READY' : 'IN REVIEW'}
                  </span>
                </div>
              </div>
            </div>

            {/* 2x2 Grid Stats */}
            <div className="grid grid-cols-2 gap-2 text-center my-4">
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Passed</div>
                <div className="text-lg font-bold font-mono text-emerald-600">{passCount}</div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Review</div>
                <div className="text-lg font-bold font-mono text-amber-500">{reviewCount}</div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Missing</div>
                <div className="text-lg font-bold font-mono text-rose-500">{missingCount}</div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Docs</div>
                <div className="text-lg font-bold font-mono text-slate-700">{documents.length}</div>
              </div>
            </div>

            {/* Export Action */}
            <button
              onClick={() => onNavigate('readiness')}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-2.5 rounded-lg uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Open Readiness Center</span>
            </button>
          </div>

          {/* Card 2: Geometric Audit Timeline */}
          {isLive && intelligence ? <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs"><h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Expiry and deadline watch</h3><div className="space-y-2">{intelligence.expiry.slice(0, 4).map((item) => <div key={item.evidence_id} className="flex items-start justify-between gap-2 text-xs"><span className="font-semibold text-slate-800">{item.filename}</span><span className="font-mono text-amber-700">{item.state}</span></div>)}{!intelligence.expiry.length && <p className="text-xs text-slate-500">No evidence expiry risk detected.</p>}</div></div> : <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Audit Timeline
              </h3>
              <button
                onClick={() => onNavigate('activity')}
                className="text-[11px] font-bold text-blue-600 hover:text-blue-700"
              >
                View All
              </button>
            </div>

            <div className="relative pl-4 space-y-4 border-l-2 border-slate-100">
              <div className="relative">
                <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-blue-100 border-2 border-white ring-2 ring-blue-600" />
                <div className="text-[11px] font-bold text-slate-800">Rule Engine Evaluated</div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  15 rules executed deterministically against Vault docs.
                </div>
                <div className="text-[9px] font-mono text-slate-400 mt-1">10:42 AM • System Engine</div>
              </div>

              <div className="relative">
                <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-emerald-100 border-2 border-white ring-2 ring-emerald-600" />
                <div className="text-[11px] font-bold text-slate-800">Officer Verification</div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  FIN-01 Balance Sheet verified and signed by V. Sharma.
                </div>
                <div className="text-[9px] font-mono text-slate-400 mt-1">09:15 AM • Officer</div>
              </div>

              <div className="relative">
                <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-slate-200 border-2 border-white ring-2 ring-slate-400" />
                <div className="text-[11px] font-bold text-slate-800">Tender Ingestion</div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  OCR & VLM processed 38-page NIT document.
                </div>
                <div className="text-[9px] font-mono text-slate-400 mt-1">Yesterday • Ingestion OCR</div>
              </div>
            </div>
          </div>}
        </div>
      </div>
    </div>
  );
};
