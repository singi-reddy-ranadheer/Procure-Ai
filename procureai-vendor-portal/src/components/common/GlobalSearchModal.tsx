import React, { useState, useEffect } from 'react';
import { Requirement, Tender, CapabilityDocument, CorrigendumItem } from '../../types';
import { StatusBadge } from './StatusBadge';
import { Search, X, FolderGit2, FileText, CheckCircle2, FileDiff, ArrowRight } from 'lucide-react';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenders: Tender[];
  requirements: Requirement[];
  documents: CapabilityDocument[];
  corrigenda: CorrigendumItem[];
  onSelectRequirement: (req: Requirement) => void;
  onSelectTender: (tender: Tender) => void;
  onSelectDocument: (doc: CapabilityDocument) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  tenders,
  requirements,
  documents,
  corrigenda,
  onSelectRequirement,
  onSelectTender,
  onSelectDocument,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.toLowerCase().trim();

  const filteredRequirements = q
    ? requirements.filter(
        (r) =>
          r.code.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.tenderText.toLowerCase().includes(q)
      )
    : requirements.slice(0, 4);

  const filteredTenders = q
    ? tenders.filter(
        (t) =>
          t.refNumber.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.organization.toLowerCase().includes(q)
      )
    : tenders.slice(0, 2);

  const filteredDocs = q
    ? documents.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          d.docNumber.toLowerCase().includes(q)
      )
    : documents.slice(0, 3);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[80vh]">
        {/* Search Header */}
        <div className="p-4 border-b border-slate-100 flex items-center gap-3">
          <Search className="w-5 h-5 text-slate-400 flex-shrink-0" />
          <input
            type="text"
            placeholder="Search tender clauses, requirements, documents, or rules..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="w-full text-sm outline-none placeholder-slate-400 text-slate-800"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results Body */}
        <div className="overflow-y-auto p-4 space-y-5 divide-y divide-slate-100">
          {/* Requirements Section */}
          <div>
            <div className="text-[11px] font-bold font-mono text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Compliance Requirements ({filteredRequirements.length})</span>
              <span className="text-[10px] font-normal">Select to open Evidence Investigation</span>
            </div>
            {filteredRequirements.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-1">No matching tender requirements.</p>
            ) : (
              <div className="space-y-1.5">
                {filteredRequirements.map((req) => (
                  <div
                    key={req.id}
                    onClick={() => {
                      onSelectRequirement(req);
                      onClose();
                    }}
                    className="p-2.5 rounded-xl border border-slate-100 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-slate-900">{req.code}</span>
                        <span className="text-xs font-semibold text-slate-700 truncate">{req.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{req.tenderText}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <StatusBadge status={req.status} size="sm" />
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tenders Section */}
          <div className="pt-4">
            <div className="text-[11px] font-bold font-mono text-slate-400 uppercase tracking-wider mb-2">
              Tenders ({filteredTenders.length})
            </div>
            <div className="space-y-1.5">
              {filteredTenders.map((tender) => (
                <div
                  key={tender.id}
                  onClick={() => {
                    onSelectTender(tender);
                    onClose();
                  }}
                  className="p-2.5 rounded-xl border border-slate-100 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5">
                    <FolderGit2 className="w-4 h-4 text-slate-600" />
                    <div>
                      <div className="font-mono font-bold text-xs text-slate-900">{tender.refNumber}</div>
                      <div className="text-xs text-slate-600">{tender.title}</div>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-xs text-emerald-700">
                    {tender.readinessScore}% Ready
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Vault Documents Section */}
          <div className="pt-4">
            <div className="text-[11px] font-bold font-mono text-slate-400 uppercase tracking-wider mb-2">
              Capability & Vault Documents ({filteredDocs.length})
            </div>
            <div className="space-y-1.5">
              {filteredDocs.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => {
                    onSelectDocument(doc);
                    onClose();
                  }}
                  className="p-2.5 rounded-xl border border-slate-100 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-slate-500" />
                    <div>
                      <div className="text-xs font-semibold text-slate-800">{doc.title}</div>
                      <div className="text-[11px] font-mono text-slate-400">{doc.docNumber}</div>
                    </div>
                  </div>
                  <StatusBadge status={doc.status} size="sm" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Navigate with mouse or keyboard</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
};
