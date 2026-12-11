import React from 'react';
import { Tender, Requirement, NavView } from '../../types';
import { VendorIntelligence } from '../../lib/api';
import { StatusBadge } from '../common/StatusBadge';
import { ReadinessMeter } from '../common/ReadinessMeter';
import {
  Gauge,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FileDown,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  Building2,
  Check,
} from 'lucide-react';

interface ReadinessCenterViewProps {
  tender: Tender;
  requirements: Requirement[];
  onNavigate: (view: NavView) => void;
  onInvestigateRequirement: (req: Requirement) => void;
  intelligence?: VendorIntelligence | null;
  governmentReviewUrl?: string;
}

export const ReadinessCenterView: React.FC<ReadinessCenterViewProps> = ({
  tender,
  requirements,
  onNavigate,
  onInvestigateRequirement,
  intelligence,
  governmentReviewUrl,
}) => {
  const tenderRequirements = requirements.filter(
    (r) => r.tenderId === tender.id
  );

  const blockingIssues = tenderRequirements.filter((r) => ['MISSING', 'EXPIRED', 'CONFLICT'].includes(r.status));
  const warningIssues = tenderRequirements.filter((r) => r.status === 'REVIEW');
  const categoryScore = (category: string) => {
    const items = tenderRequirements.filter((item) => item.category.toLowerCase().includes(category));
    return items.length ? Math.round(items.filter((item) => item.status === 'PASS').length / items.length * 100) : 0;
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-16">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold font-mono text-slate-900">
              Bid Readiness & GeM Submission Center
            </h1>
            <span className="text-xs font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
              {tender.readinessScore}% Score
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Pre-submission readiness verification for {tender.refNumber}. All mandatory compliance clauses must pass before final portal submission.
          </p>
        </div>

          <div className="flex flex-col items-end gap-2 text-right text-xs text-slate-500">
            <div className="font-mono font-bold text-slate-800">{intelligence?.readiness.status || (tenderRequirements.length ? (blockingIssues.length ? 'ACTION REQUIRED' : warningIssues.length ? 'REVIEW REQUIRED' : 'READY') : 'NO EVALUATION')}</div>
            <div>Based on current deterministic evaluations</div>
            {governmentReviewUrl && <a href={governmentReviewUrl} target="_blank" rel="noreferrer" className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 font-bold text-blue-700 hover:bg-blue-100">Open Government review</a>}
          </div>
      </div>

      {intelligence && <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs"><div className="flex items-center justify-between mb-3"><h2 className="font-bold text-sm text-slate-900">Highest-impact actions</h2><span className="text-xs font-mono text-amber-700">{intelligence.readiness.action_count} actions remaining</span></div>{intelligence.readiness.actions.length ? <ol className="space-y-2">{intelligence.readiness.actions.map((action) => <li key={`${action.rank}-${action.requirement_id}`} className="flex items-start gap-2 text-xs"><span className="font-mono font-bold text-slate-400">{action.rank}.</span><button onClick={() => { const requirement = tenderRequirements.find((item) => item.id === action.requirement_id); if (requirement) onInvestigateRequirement(requirement); }} className="text-left text-blue-700 hover:underline">{action.action}</button><StatusBadge status={action.status as any} size="sm" /></li>)}</ol> : <p className="text-xs text-emerald-700">No blocking actions identified by deterministic evaluation.</p>}</div>
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs"><h2 className="font-bold text-sm text-slate-900 mb-3">Potential provisions</h2>{intelligence.benefits.length ? <div className="space-y-2">{intelligence.benefits.map((benefit) => <div key={benefit.id} className="text-[11px] border border-slate-200 rounded-lg p-2"><div className="font-bold text-slate-800">{benefit.type.replaceAll('_', ' ')}</div><div className="text-slate-500">{benefit.applicability} · Evidence {benefit.evidence_status}</div></div>)}</div> : <p className="text-xs text-slate-500">No supported benefit provision detected in the tender text.</p>}</div>
      </div>}

      {/* Readiness Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Eligibility Criteria</span>
          <div className="text-2xl font-mono font-bold text-emerald-700">{categoryScore('identity')}%</div>
          <p className="text-[11px] text-slate-500">Current identity requirements</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Financial Capacity</span>
          <div className="text-2xl font-mono font-bold text-amber-700">{categoryScore('financial')}%</div>
          <p className="text-[11px] text-slate-500">Current financial requirements</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Technical Specs</span>
          <div className="text-2xl font-mono font-bold text-emerald-700">{categoryScore('technical')}%</div>
          <p className="text-[11px] text-slate-500">Current technical requirements</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Declarations & MII</span>
          <div className="text-2xl font-mono font-bold text-emerald-700">{categoryScore('declaration')}%</div>
          <p className="text-[11px] text-slate-500">Current declaration requirements</p>
        </div>
      </div>

      {/* Issues Breakdown Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Blocking Issues (MISSING) */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <XCircle className="w-4 h-4 text-red-600" />
              <h3 className="font-bold text-sm text-slate-900 font-mono">
                Mandatory Blocking Items ({blockingIssues.length})
              </h3>
            </div>
            <span className="text-[10px] font-mono bg-red-100 text-red-800 px-1.5 py-0.5 rounded font-bold">
              Must Fix
            </span>
          </div>

          {blockingIssues.length === 0 ? (
            <div className="p-4 bg-emerald-50 text-emerald-800 text-xs rounded-xl font-mono flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>No mandatory blocking gaps. All required documents present.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {blockingIssues.map((req) => (
                <div
                  key={req.id}
                  onClick={() => onInvestigateRequirement(req)}
                  className="p-3 bg-red-50/50 border border-red-200 rounded-xl cursor-pointer hover:bg-red-100/60 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-xs text-red-900">{req.code}</span>
                    <StatusBadge status="MISSING" size="sm" />
                  </div>
                  <div className="font-bold text-xs text-slate-900">{req.title}</div>
                  <p className="text-[11px] text-red-800">{req.mismatchReason}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Warnings / Needs Review */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="font-bold text-sm text-slate-900 font-mono">
                Warnings & Review Items ({warningIssues.length})
              </h3>
            </div>
            <span className="text-[10px] font-mono bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold">
               Vendor Review
            </span>
          </div>

          {warningIssues.length === 0 ? (
            <div className="p-4 bg-emerald-50 text-emerald-800 text-xs rounded-xl font-mono flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
               <span>No review items remain.</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {warningIssues.map((req) => (
                <div
                  key={req.id}
                  onClick={() => onInvestigateRequirement(req)}
                  className="p-3 bg-amber-50/50 border border-amber-200 rounded-xl cursor-pointer hover:bg-amber-100/60 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-xs text-amber-900">{req.code}</span>
                    <StatusBadge status="REVIEW" size="sm" />
                  </div>
                  <div className="font-bold text-xs text-slate-900">{req.title}</div>
                  <p className="text-[11px] text-amber-800">{req.mismatchReason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
