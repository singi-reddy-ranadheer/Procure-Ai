import React, { useState } from 'react';
import { Tender, Requirement, NavView, StatusType } from '../../types';
import { VendorIntelligence } from '../../lib/api';
import { StatusBadge } from '../common/StatusBadge';
import { ProvenanceTag } from '../common/ProvenanceTag';
import { ReadinessMeter } from '../common/ReadinessMeter';
import {
  ArrowLeft,
  Search,
  Filter,
  Sparkles,
  SearchCode,
  CheckCircle2,
  AlertTriangle,
  FileDiff,
  Clock,
  Building2,
  UserCheck,
  ChevronDown,
  Layers,
  Send,
} from 'lucide-react';

interface TenderWorkspaceViewProps {
  tender: Tender;
  requirements: Requirement[];
  onNavigate: (view: NavView) => void;
  onInvestigateRequirement: (req: Requirement) => void;
  onUpdateRequirementStatus: (reqId: string, newStatus: StatusType, verified: boolean) => void;
  intelligence?: VendorIntelligence | null;
  readOnly?: boolean;
}

export const TenderWorkspaceView: React.FC<TenderWorkspaceViewProps> = ({
  tender,
  requirements,
  onNavigate,
  onInvestigateRequirement,
  onUpdateRequirementStatus,
  intelligence,
  readOnly = true,
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const tenderRequirements = requirements.filter(
    (r) => r.tenderId === tender.id
  );
  const isVendorTender = tender.id.startsWith('vendor-') || tender.id.length > 20;

  const categories = ['ALL', 'Financial Capacity', 'Statutory / Identity', 'Past Experience', 'Quality Standard', 'Technical Capability', 'Legal / Declarations', 'Make in India (MII)'];

  const filteredRequirements = tenderRequirements.filter((r) => {
    const matchesCategory = filterCategory === 'ALL' || r.category === filterCategory;
    const matchesStatus = filterStatus === 'ALL' || r.status === filterStatus;
    const matchesSearch =
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.tenderText.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-16">
      {/* Header Context Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <button
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 mb-2 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to All Bids</span>
            </button>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-extrabold text-base sm:text-lg text-slate-900">
                {tender.refNumber}
              </span>
              <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono font-semibold">
                Version {tender.version}
              </span>
              {tender.lifecycle && <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-mono font-semibold">{tender.lifecycle}</span>}
              {tender.governmentTenderId && <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">Gov ID {tender.governmentTenderId}</span>}
              {tender.corrigendumDetected && (
                <button
                  onClick={() => onNavigate('corrigendum')}
                  className="text-xs font-mono font-bold bg-amber-100 text-amber-800 border border-amber-300 px-2.5 py-0.5 rounded flex items-center gap-1.5 hover:bg-amber-200 transition-colors"
                >
                  <FileDiff className="w-3.5 h-3.5" />
                  <span>Corrigendum #2 Active</span>
                </button>
              )}
            </div>
            <h1 className="text-base sm:text-xl font-bold text-slate-900 mt-1">{tender.title}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {tender.organization} • {tender.department}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            <button
              onClick={() => onNavigate('compliance-matrix')}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
            >
              <Layers className="w-4 h-4 text-slate-600" />
              <span>Compliance Matrix View</span>
            </button>
            {!isVendorTender && <button
              onClick={() => onNavigate('readiness')}
              className="px-3.5 py-2 bg-black text-white text-xs font-bold rounded-lg hover:bg-slate-800 transition-colors shadow-sm flex items-center gap-1.5"
            >
              <span>Open Readiness Center</span>
            </button>}
          </div>
        </div>

        {/* Readiness Snapshot Row */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="md:col-span-2">
            <ReadinessMeter
              score={tender.readinessScore}
              total={tender.totalRequirements}
              verified={tender.verifiedCount}
              review={tender.reviewCount}
              missing={tender.missingCount}
              size="md"
            />
          </div>

          <div className="flex items-center justify-between md:justify-end gap-4 text-xs font-mono border-t md:border-t-0 pt-2 md:pt-0 border-slate-100">
            <div>
              <span className="text-slate-400 block text-[10px]">ESTIMATED VALUE</span>
              <span className="font-bold text-slate-900">{tender.estimatedValue}</span>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <div>
              <span className="text-slate-400 block text-[10px]">SUBMISSION DEADLINE</span>
              <span className="font-bold text-slate-900">{tender.deadlineDisplay}</span>
            </div>
          </div>
        </div>

      </div>

      {intelligence && <div className="grid grid-cols-1 md:grid-cols-2 gap-4"><div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs"><h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Tender intelligence</h2><div className="text-xs text-slate-600">{intelligence.risks.filter((risk) => risk.severity === 'CRITICAL').length} critical risks · {intelligence.readiness.action_count} actions remaining</div><div className="text-[11px] text-slate-500 mt-1">Deadline: {intelligence.tender_dates.bid_deadline || 'Not extracted'} · Validity end: {intelligence.tender_dates.bid_validity_end || 'Not extracted'}</div></div><div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs"><h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Potential vendor provisions</h2>{intelligence.benefits.length ? <div className="space-y-1">{intelligence.benefits.slice(0, 3).map((benefit) => <div key={benefit.id} className="text-[11px] text-slate-600">{benefit.type.replaceAll('_', ' ')} · {benefit.applicability} · evidence {benefit.evidence_status}</div>)}</div> : <div className="text-[11px] text-slate-500">No supported provision detected.</div>}</div></div>}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Filter requirements by keyword, clause, or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-black"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 outline-none"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'ALL' ? 'All Categories' : cat}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="PASS">PASS Only</option>
            <option value="REVIEW">Needs REVIEW</option>
            <option value="MISSING">MISSING Only</option>
          </select>
        </div>
      </div>

      {/* Requirements List (Responsive Card / Row Layout) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1 text-xs font-mono text-slate-500">
          <span>SHOWING {filteredRequirements.length} COMPLIANCE CLAUSES</span>
          <span className="hidden sm:inline">EVIDENCE-FIRST VERIFICATION</span>
        </div>

        {filteredRequirements.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500 text-xs">
            No requirements match the applied filters.
          </div>
        ) : (
          filteredRequirements.map((req) => (
            <div
              key={req.id}
              className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 hover:border-slate-300 transition-all shadow-2xs space-y-3"
            >
              {/* Row Top Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-extrabold text-xs bg-slate-900 text-white px-2 py-0.5 rounded">
                    {req.code}
                  </span>
                  <span className="text-xs font-bold text-slate-900">{req.title}</span>
                  <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                    {req.category}
                  </span>
                  {req.vendorVerified && (
                    <ProvenanceTag type="VENDOR_VERIFIED" subtext="Human Verified" />
                  )}
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <StatusBadge status={req.status} size="md" />
                </div>
              </div>

              {/* Tender Requirement Clause & Plain Explanation */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block mb-1">
                    Official Tender Clause Text
                  </span>
                  <p className="text-slate-800 leading-relaxed font-normal">{req.tenderText}</p>
                </div>

                <div>
                  <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block mb-1">
                    Deterministic Rule Logic
                  </span>
                  <p className="font-mono text-slate-700 text-[11px] leading-relaxed bg-white p-2 rounded border border-slate-200/70">
                    {req.ruleLogic}
                  </p>
                </div>
              </div>

              {/* Extraction Evidence & Mismatch Details */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="text-xs space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-slate-500 font-medium">Extracted Value:</span>
                    <span className="font-mono font-bold text-slate-900 bg-emerald-50 text-emerald-900 px-2 py-0.5 rounded border border-emerald-200">
                      {req.extractedValue}
                    </span>
                    {req.sourceDocName && (
                      <span className="text-[11px] font-mono text-slate-500">
                        ({req.sourceDocName} Pg {req.sourcePage})
                      </span>
                    )}
                    {req.confidence > 0 && (
                      <span className="text-[10px] font-mono text-slate-400">
                        {req.confidence}% confidence
                      </span>
                    )}
                  </div>

                  {req.mismatchReason && (
                    <p className="text-amber-800 text-[11px] bg-amber-50 p-2 rounded border border-amber-200">
                      <strong>Audit Note:</strong> {req.mismatchReason}
                    </p>
                  )}
                </div>

                {/* Interactive Action Buttons */}
                <div className="flex items-center gap-2 self-end sm:self-auto flex-shrink-0">
                  <button
                    onClick={() => onInvestigateRequirement(req)}
                    className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <SearchCode className="w-3.5 h-3.5 text-purple-700" />
                    <span>Investigate Evidence</span>
                  </button>

                  {!readOnly && req.status === 'REVIEW' && (
                    <button
                      onClick={() => onUpdateRequirementStatus(req.id, 'PASS', true)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Confirm Pass</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
