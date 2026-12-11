import React, { useState } from 'react';
import { CapabilityDocument, NavView } from '../../types';
import { vendorEvidenceContentUrl } from '../../lib/api';
import { StatusBadge } from '../common/StatusBadge';
import {
  FileBox,
  Upload,
  FileText,
  Hash,
  CheckCircle2,
  Eye,
  Trash2,
  Download,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';

interface EvidenceVaultViewProps {
  documents: CapabilityDocument[];
  isLoading: boolean;
  error: string | null;
  onNavigate: (view: NavView) => void;
  onRetry: () => void;
  onReplaceEvidence: (id: string, file: File) => Promise<void>;
}

export const EvidenceVaultView: React.FC<EvidenceVaultViewProps> = ({
  documents,
  isLoading,
  error,
  onNavigate,
  onRetry,
  onReplaceEvidence,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [previewDoc, setPreviewDoc] = useState<CapabilityDocument | null>(null);
  const [verifiedHashDocId, setVerifiedHashDocId] = useState<string | null>(null);
  const [hashError, setHashError] = useState<string | null>(null);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [replacementError, setReplacementError] = useState<string | null>(null);

  const filteredDocs = documents.filter(
    (d) =>
      d.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleVerifyHash = async (doc: CapabilityDocument) => {
    setHashError(null);
    try {
      const response = await fetch(vendorEvidenceContentUrl(doc.id));
      if (!response.ok) throw new Error(`Content request failed (${response.status})`);
      const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
      const actual = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
      if (actual.toLowerCase() !== doc.hash.toLowerCase()) throw new Error('The stored bytes do not match the recorded SHA-256.');
      setVerifiedHashDocId(doc.id);
      setTimeout(() => setVerifiedHashDocId(null), 3000);
    } catch (verificationError) {
      setHashError(verificationError instanceof Error ? verificationError.message : 'Hash verification failed.');
    }
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-16">
      {/* Vault Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold font-mono tracking-wider text-blue-600 uppercase">
              ARTIFACT STORAGE
            </span>
            <span className="text-slate-300">•</span>
            <h1 className="text-lg sm:text-xl font-bold font-mono text-slate-900">
              Evidence Vault & Artifact Storage
            </h1>
            <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold border border-slate-200">
              {documents.length} Cryptographic Artifacts
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Central repository for audited balance sheets, ISO certifications, OEM authorization forms, and government registrations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('capability-passport')}
            className="px-3.5 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold rounded-lg transition-colors border border-blue-200 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 inline mr-1" /> Upload PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-xs flex items-center justify-between gap-3">
          <span><strong>Vault unavailable.</strong> {error}</span>
          <button onClick={onRetry} className="px-3 py-1.5 bg-white border border-rose-200 rounded-lg font-bold">Retry</button>
        </div>
      )}

      {/* Search Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search vault documents by name, filename, or category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* Documents Table / Grid */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-xs text-slate-500">Loading reusable evidence...</div>
        ) : filteredDocs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">No evidence documents found. Upload a PDF from the Capability Passport.</div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-mono text-[11px] uppercase tracking-wider">
                <th className="p-3.5 font-bold text-slate-800">Document Title & File</th>
                <th className="p-3.5 font-bold text-slate-800">Category</th>
                <th className="p-3.5 font-bold text-slate-800">File Size</th>
                <th className="p-3.5 font-bold text-slate-800">SHA-256 Fingerprint</th>
                <th className="p-3.5 font-bold text-slate-800">Status</th>
                <th className="p-3.5 text-right font-bold text-slate-800">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredDocs.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="p-3.5">
                    <div className="flex items-center gap-2.5">
                      <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      <div>
                        <div className="font-bold text-slate-900">{doc.title}</div>
                        <div className="text-[11px] font-mono text-slate-400">{doc.fileName}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5">
                    <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium">
                      {doc.category}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-slate-600">{doc.fileSize}</td>
                  <td className="p-3.5 font-mono text-[10px] text-slate-500 max-w-[160px] truncate">
                    {doc.hash}
                  </td>
                  <td className="p-3.5">
                    <StatusBadge status={doc.status} size="sm" />
                  </td>
                  <td className="p-3.5 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => void handleVerifyHash(doc)}
                        className="p-1.5 hover:bg-slate-100 rounded text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer"
                        title="Verify Cryptographic Hash Integrity"
                      >
                        <ShieldCheck className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setPreviewDoc(doc)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-semibold text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Inspect</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {verifiedHashDocId && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-mono flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>SHA-256 Checksum verified matching official storage ledger. Document integrity intact.</span>
        </div>
      )}
      {hashError && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs">{hashError}</div>}

      {/* Document Inspector Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white w-full max-w-lg rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-400" />
                <span className="font-bold text-xs">{previewDoc.title}</span>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 font-mono space-y-1">
                <div><strong>File:</strong> {previewDoc.fileName}</div>
                <div><strong>Category:</strong> {previewDoc.category}</div>
                <div><strong>Doc ID:</strong> {previewDoc.docNumber}</div>
                <div className="truncate"><strong>SHA-256:</strong> {previewDoc.hash}</div>
                <div><strong>Verified Date:</strong> {previewDoc.verificationDate || 'N/A'}</div>
                <div><strong>Lifecycle:</strong> {previewDoc.status}</div>
                <div><strong>Provenance:</strong> AI extracted values require vendor verification.</div>
                <div><strong>Linked capabilities:</strong> {previewDoc.capabilityIds?.length || 0}</div>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <span className="font-bold text-slate-700 block mb-1">Replace current PDF</span>
                <input type="file" accept="application/pdf,.pdf" onChange={(event) => setReplacementFile(event.target.files?.[0] || null)} className="w-full text-xs" />
                <button
                  disabled={!replacementFile || replacing}
                  onClick={async () => {
                    if (!replacementFile) return;
                    setReplacing(true); setReplacementError(null);
                    try { await onReplaceEvidence(previewDoc.id, replacementFile); setReplacementFile(null); setPreviewDoc(null); }
                    catch (failure) { setReplacementError(failure instanceof Error ? failure.message : 'Replacement failed.'); }
                    finally { setReplacing(false); }
                  }}
                  className="mt-2 px-3 py-1.5 bg-blue-600 disabled:bg-slate-300 text-white rounded-lg text-xs font-bold"
                >{replacing ? 'Uploading replacement...' : 'Preserve history & replace'}</button>
                {replacementError && <p className="text-rose-700 text-[11px] mt-1">{replacementError}</p>}
              </div>

              <div>
                <span className="font-bold text-slate-700 block mb-1">Extracted Metadata</span>
                <div className="space-y-1 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  {previewDoc.extractedFields.map((f, i) => (
                    <div key={i} className="flex justify-between font-mono text-[11px]">
                      <span className="text-slate-500">{f.label}:</span>
                      <span className="font-bold text-slate-800">{f.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
