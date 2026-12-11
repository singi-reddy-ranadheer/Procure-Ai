import React, { useState } from 'react';
import { Requirement, NavView, StatusType } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { ProvenanceTag } from '../common/ProvenanceTag';
import {
  Table2,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  SearchCode,
  ArrowUpDown,
  Download,
  Check,
  FileText,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Cpu,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Maximize2,
  ExternalLink,
} from 'lucide-react';

interface ComplianceMatrixViewProps {
  requirements: Requirement[];
  onInvestigateRequirement: (req: Requirement) => void;
  onUpdateRequirementStatus: (reqId: string, newStatus: StatusType, verified: boolean) => void;
  onNavigate: (view: NavView) => void;
  readOnly?: boolean;
}

export const ComplianceMatrixView: React.FC<ComplianceMatrixViewProps> = ({
  requirements,
  onInvestigateRequirement,
  onUpdateRequirementStatus,
  onNavigate,
  readOnly = true,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [sortField, setSortField] = useState<'code' | 'category' | 'status' | 'confidence'>('code');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [selectedRows, setSelectedRows] = useState<string[]>([]);
  const [bulkActionSuccess, setBulkActionSuccess] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  const categories = ['ALL', ...Array.from(new Set(requirements.map((requirement) => requirement.category)))];

  const toggleCardExpand = (id: string) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAllCards = () => {
    const next: Record<string, boolean> = {};
    filteredList.forEach((r) => {
      next[r.id] = true;
    });
    setExpandedCards(next);
  };

  const collapseAllCards = () => {
    setExpandedCards({});
  };

  const filteredList = requirements.filter((req) => {
    const matchStatus = selectedStatus === 'ALL' || req.status === selectedStatus;
    const matchCat = selectedCategory === 'ALL' || req.category === selectedCategory;
    const matchQuery =
      req.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.tenderText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.extractedValue.toLowerCase().includes(searchTerm.toLowerCase()) ||
      req.ruleLogic.toLowerCase().includes(searchTerm.toLowerCase());
    return matchStatus && matchCat && matchQuery;
  });

  const sortedList = [...filteredList].sort((a, b) => {
    if (sortField === 'code') {
      return sortOrder === 'asc' ? a.code.localeCompare(b.code) : b.code.localeCompare(a.code);
    }
    if (sortField === 'category') {
      return sortOrder === 'asc' ? a.category.localeCompare(b.category) : b.category.localeCompare(a.category);
    }
    if (sortField === 'status') {
      return sortOrder === 'asc' ? a.status.localeCompare(b.status) : b.status.localeCompare(a.status);
    }
    if (sortField === 'confidence') {
      return sortOrder === 'asc' ? a.confidence - b.confidence : b.confidence - a.confidence;
    }
    return 0;
  });

  const handleToggleSelectAll = () => {
    if (selectedRows.length === sortedList.length) {
      setSelectedRows([]);
    } else {
      setSelectedRows(sortedList.map((r) => r.id));
    }
  };

  const handleToggleRow = (id: string) => {
    if (selectedRows.includes(id)) {
      setSelectedRows(selectedRows.filter((r) => r !== id));
    } else {
      setSelectedRows([...selectedRows, id]);
    }
  };

  const handleBulkVerify = () => {
    selectedRows.forEach((id) => {
      onUpdateRequirementStatus(id, 'PASS', true);
    });
    setBulkActionSuccess(true);
    setTimeout(() => {
      setBulkActionSuccess(false);
      setSelectedRows([]);
    }, 2500);
  };

  const counts = {
    total: requirements.length,
    pass: requirements.filter((r) => r.status === 'PASS').length,
    review: requirements.filter((r) => r.status === 'REVIEW').length,
    missing: requirements.filter((r) => r.status === 'MISSING').length,
  };

  return (
    <div className="space-y-5 max-w-[1600px] mx-auto pb-16">
      {/* Matrix Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold font-mono tracking-wider text-blue-600 uppercase">
              COMPLIANCE ENGINE
            </span>
            <span className="text-slate-300">•</span>
            <h1 className="text-lg sm:text-xl font-bold font-mono text-slate-900">
              Deterministic Compliance Matrix
            </h1>
            <span className="text-xs font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-bold border border-blue-200">
              {requirements.length} Requirements
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
             Rule Engine verification mapped against uploaded Vault evidence. Strict evaluation: Requirement → Capability → Evidence → Deterministic Rule.
          </p>
        </div>

        {/* Status Count Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
          <button
            onClick={() => setSelectedStatus(selectedStatus === 'ALL' ? 'ALL' : 'ALL')}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              selectedStatus === 'ALL'
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>ALL ({counts.total})</span>
          </button>

          <button
            onClick={() => setSelectedStatus(selectedStatus === 'PASS' ? 'ALL' : 'PASS')}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              selectedStatus === 'PASS'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{counts.pass} PASS</span>
          </button>

          <button
            onClick={() => setSelectedStatus(selectedStatus === 'REVIEW' ? 'ALL' : 'REVIEW')}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              selectedStatus === 'REVIEW'
                ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{counts.review} REVIEW</span>
          </button>

          <button
            onClick={() => setSelectedStatus(selectedStatus === 'MISSING' ? 'ALL' : 'MISSING')}
            className={`px-3 py-1.5 rounded-lg border font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              selectedStatus === 'MISSING'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>{counts.missing} MISSING</span>
          </button>
        </div>
      </div>

      {/* Filter & Batch Action Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2 flex-1 max-w-xl">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search across all 15 requirements, rule formulas, or extracted values..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 font-sans"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Category Dropdown Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 outline-none hover:border-slate-300 focus:border-blue-600"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
           </select>

           <select
             value={selectedStatus}
             onChange={(e) => setSelectedStatus(e.target.value)}
             className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 outline-none"
           >
             <option value="ALL">All Statuses</option>
             <option value="PASS">PASS</option>
             <option value="MISSING">MISSING</option>
             <option value="REVIEW">REVIEW</option>
             <option value="EXPIRED">EXPIRED</option>
             <option value="CONFLICT">CONFLICT</option>
             <option value="NOT_APPLICABLE">NOT APPLICABLE</option>
           </select>

           {/* Mobile Expand / Collapse All */}
          <div className="flex items-center gap-1 lg:hidden">
            <button
              onClick={expandAllCards}
              className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors"
              title="Expand all clause cards"
            >
              Expand All
            </button>
            <button
              onClick={collapseAllCards}
              className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-colors"
              title="Collapse all clause cards"
            >
              Collapse
            </button>
          </div>

          {/* Bulk Officer Verification Action */}
          {!readOnly && selectedRows.length > 0 && (
            <button
              onClick={handleBulkVerify}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Verify Selected ({selectedRows.length})</span>
            </button>
          )}
        </div>
      </div>

      {bulkActionSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-mono flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>Selected requirements marked as OFFICER VERIFIED. Compliance score updated!</span>
        </div>
      )}

      {/* Empty State when 0 search results */}
      {sortedList.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center shadow-xs space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-sm text-slate-800">{requirements.length === 0 ? 'Upload a tender to build the compliance matrix' : 'No requirements matched your filter'}</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {requirements.length === 0 ? 'Tender requirements will appear after backend extraction and deterministic evaluation.' : 'Try adjusting your search keywords or reset the category and status filters.'}
          </p>
          <button
            onClick={() => {
              setSearchTerm('');
              setSelectedStatus('ALL');
              setSelectedCategory('ALL');
            }}
            className="px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition-colors inline-flex items-center gap-1.5"
          >
            <span>Reset All Filters</span>
          </button>
        </div>
      )}

      {/* Desktop Compliance Table (Hidden on Mobile <1024px) */}
      {sortedList.length > 0 && (
        <div className="hidden lg:block bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-mono text-[11px] uppercase tracking-wider">
                  {!readOnly && <th className="p-3.5 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={selectedRows.length === sortedList.length && sortedList.length > 0}
                      onChange={handleToggleSelectAll}
                      className="rounded border-slate-300 cursor-pointer accent-blue-600"
                    />
                  </th>}
                  <th
                    className="p-3.5 font-bold text-slate-800 cursor-pointer select-none"
                    onClick={() => {
                      setSortField('code');
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                    }}
                  >
                    <div className="flex items-center gap-1">
                      <span>Clause Code</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="p-3.5 font-bold text-slate-800">Tender Requirement & RFP Text</th>
                  <th className="p-3.5 font-bold text-slate-800">Deterministic Rule Logic</th>
                  <th className="p-3.5 font-bold text-slate-800">Extracted vs Normalized</th>
                  <th className="p-3.5 font-bold text-slate-800">Evidence Document</th>
                  <th
                    className="p-3.5 font-bold text-slate-800 cursor-pointer select-none"
                    onClick={() => {
                      setSortField('confidence');
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                    }}
                  >
                    <div className="flex items-center gap-1">
                      <span>Confidence</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    className="p-3.5 font-bold text-slate-800 cursor-pointer select-none"
                    onClick={() => {
                      setSortField('status');
                      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
                    }}
                  >
                    <div className="flex items-center gap-1">
                      <span>Status</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="p-3.5 text-right font-bold text-slate-800">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {sortedList.map((req) => {
                  const isSelected = selectedRows.includes(req.id);
                  return (
                    <tr
                      key={req.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isSelected ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      {!readOnly && <td className="p-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleRow(req.id)}
                          className="rounded border-slate-300 cursor-pointer accent-blue-600"
                        />
                      </td>}
                      <td className="p-3.5 font-mono font-bold text-blue-600 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span>{req.code}</span>
                          {req.riskSeverity === 'CRITICAL' && <span className="text-rose-600" title="Critical tender risk">!</span>}
                          {req.officerVerified && (
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" title="Officer Verified" />
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 max-w-xs">
                        <div className="font-bold text-slate-900 truncate">{req.title}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">{req.tenderText}</div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">{req.category}</div>
                      </td>
                      <td className="p-3.5 max-w-[220px]">
                        <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-mono text-[11px] text-slate-700 block truncate" title={req.ruleLogic}>
                          {req.ruleLogic}
                        </span>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">
                          {req.deterministicRule}
                        </div>
                      </td>
                      <td className="p-3.5 font-mono max-w-[180px]">
                        <div className="text-slate-900 font-semibold truncate">{req.extractedValue}</div>
                        <div className="text-[10px] text-slate-400 truncate">Norm: {req.normalizedValue}</div>
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {req.sourceDocName ? (
                          <div className="flex items-center gap-1 text-slate-700">
                            <FileText className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                            <span className="truncate max-w-[120px] font-semibold">{req.sourceDocName}</span>
                            <span className="text-slate-400 text-[10px]">P{req.sourcePage}</span>
                          </div>
                        ) : (
                          <span className="text-rose-600 font-semibold italic text-[11px]">No Evidence</span>
                        )}
                      </td>
                      <td className="p-3.5 font-mono">
                        {req.confidence > 0 ? (
                          <div className="flex items-center gap-1.5">
                            <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${
                                  req.confidence >= 90
                                    ? 'bg-blue-600'
                                    : req.confidence >= 60
                                    ? 'bg-amber-500'
                                    : 'bg-rose-500'
                                }`}
                                style={{ width: `${req.confidence}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-slate-600 font-bold">{req.confidence}%</span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400">0%</span>
                        )}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <StatusBadge status={req.status} size="sm" />
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <button
                          onClick={() => onInvestigateRequirement(req)}
                          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-700 font-bold rounded-lg text-[11px] border border-blue-200 transition-colors cursor-pointer inline-flex items-center gap-1"
                        >
                          <SearchCode className="w-3 h-3" />
                          <span>Investigate</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mobile / Tablet Rich Expandable Cards (Visible on mobile/tablet <1024px) */}
      {sortedList.length > 0 && (
        <div className="block lg:hidden space-y-3">
          <div className="flex items-center justify-between px-1 text-xs text-slate-500 font-mono">
            <span>Showing {sortedList.length} clauses</span>
            <span>Tap card to expand full evidence & rules</span>
          </div>

          {sortedList.map((req) => {
            const isExpanded = !!expandedCards[req.id];
            const isSelected = selectedRows.includes(req.id);

            return (
              <div
                key={req.id}
                className={`bg-white rounded-xl border transition-all overflow-hidden shadow-xs ${
                  isSelected ? 'border-blue-600 ring-1 ring-blue-600/30' : 'border-slate-200'
                }`}
              >
                {/* Collapsed Card Header */}
                <div
                  onClick={() => toggleCardExpand(req.id)}
                  className="p-4 cursor-pointer hover:bg-slate-50/70 transition-colors space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                          e.stopPropagation();
                          handleToggleRow(req.id);
                        }}
                        className="rounded border-slate-300 cursor-pointer accent-blue-600 w-4 h-4 flex-shrink-0"
                      />
                          <span className="font-mono font-bold text-xs bg-blue-600 text-white px-2 py-0.5 rounded flex-shrink-0">
                            {req.code}
                          </span>
                          {req.riskSeverity === 'CRITICAL' && <span className="text-rose-600 font-bold" title="Critical tender risk">!</span>}
                      <span className="font-bold text-xs text-slate-900 truncate">{req.title}</span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <StatusBadge status={req.status} size="sm" />
                      <button
                        type="button"
                        aria-label={isExpanded ? "Collapse clause details" : "Expand clause details"}
                        className="p-1 text-slate-400 hover:text-slate-700"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Summary row */}
                  <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="text-[10px] font-mono text-slate-400 uppercase block">Extracted:</span>
                      <span className="font-mono font-bold text-slate-900 text-[11px] truncate block">
                        {req.extractedValue}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="text-[10px] font-mono text-slate-400 uppercase block">Evidence:</span>
                      <span className="font-mono text-slate-700 text-[11px] truncate block">
                        {req.sourceDocName ? `${req.sourceDocName} (P${req.sourcePage})` : 'Missing'}
                      </span>
                    </div>
                  </div>

                  {/* Quick Action footer */}
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500">
                      <span>Confidence:</span>
                      <strong className="text-slate-800">{req.confidence}%</strong>
                      {req.officerVerified && (
                        <span className="text-blue-600 font-bold flex items-center gap-0.5">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Verified</span>
                        </span>
                      )}
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onInvestigateRequirement(req);
                      }}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 shadow-xs transition-colors"
                    >
                      <SearchCode className="w-3.5 h-3.5 text-blue-200" />
                      <span>Investigate</span>
                    </button>
                  </div>
                </div>

                {/* Expanded Card Details (Zero Information Loss) */}
                {isExpanded && (
                  <div className="p-4 border-t border-slate-100 bg-slate-50/60 space-y-3.5 text-xs animate-in fade-in duration-150">
                    {/* 1. Full Tender RFP Text */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
                        Full RFP Tender Clause Text:
                      </span>
                      <p className="p-2.5 bg-white border border-slate-200 rounded-lg text-slate-800 leading-relaxed text-[11px]">
                        {req.tenderText}
                      </p>
                    </div>

                    {/* 2. Deterministic Rule Logic */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider block">
                        Deterministic Rule Logic:
                      </span>
                      <div className="p-2.5 bg-white border border-slate-200 rounded-lg font-mono text-[11px] text-slate-800 space-y-1">
                        <div className="font-bold text-blue-600">{req.ruleLogic}</div>
                        <div className="text-slate-500 text-[10px]">{req.deterministicRule}</div>
                      </div>
                    </div>

                    {/* 3. Normalized Value & Provenance */}
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-0.5">
                        <span className="text-[10px] font-mono text-slate-400 uppercase block">Normalized:</span>
                        <span className="font-mono font-bold text-slate-900">{req.normalizedValue}</span>
                      </div>

                      <div className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-0.5">
                        <span className="text-[10px] font-mono text-slate-400 uppercase block">Extraction Model:</span>
                        <span className="font-mono text-slate-700">{req.extractionModel || 'VLM-Gemini-Pro'}</span>
                      </div>
                    </div>

                    {/* 4. Attention/Discrepancy Note if REVIEW or MISSING */}
                   {!readOnly && req.status === 'REVIEW' && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <strong className="block font-mono text-[11px]">Variance Flagged:</strong>
                          <span className="text-[11px] leading-relaxed">
                            {req.rejectionReason || 'Extracted value requires officer review or supplementary declaration.'}
                          </span>
                        </div>
                      </div>
                    )}

                    {req.status === 'MISSING' && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-900 text-xs flex items-start gap-2">
                        <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <strong className="block font-mono text-[11px]">Missing Evidence:</strong>
                          <span className="text-[11px] leading-relaxed">
                            Mandatory document has not been uploaded to Capability Passport or Vault.
                          </span>
                        </div>
                      </div>
                    )}

                    {/* 5. Direct Action Controls */}
                    <div className="pt-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onUpdateRequirementStatus(req.id, 'PASS', true)}
                          className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold rounded-lg border border-emerald-200 flex items-center gap-1"
                        >
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>Pass</span>
                        </button>
                        <button
                          onClick={() => onUpdateRequirementStatus(req.id, 'REVIEW', false)}
                          className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold rounded-lg border border-amber-200 flex items-center gap-1"
                        >
                          <AlertTriangle className="w-3 h-3 text-amber-600" />
                          <span>Flag Review</span>
                        </button>
                      </div>

                      <button
                        onClick={() => onInvestigateRequirement(req)}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs flex items-center gap-1 shadow-xs"
                      >
                        <span>Open Split Viewer</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
