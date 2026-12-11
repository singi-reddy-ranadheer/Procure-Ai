import React, { useState } from 'react';
import { CapabilityDocument, NavView } from '../../types';
import { VendorCapability } from '../../lib/api';
import { VENDOR_PROFILE } from '../../data/mockData';
import { StatusBadge } from '../common/StatusBadge';
import { DemoDataBadge } from '../common/DemoDataBadge';
import {
  ShieldCheck,
  Building2,
  FileCheck,
  Award,
  History,
  Cpu,
  Upload,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Hash,
  Plus,
  X,
  FileText,
} from 'lucide-react';

interface CapabilityPassportViewProps {
  documents: CapabilityDocument[];
  capabilities: VendorCapability[];
  isLoading: boolean;
  error: string | null;
  onNavigate: (view: NavView) => void;
  onUploadEvidence: (file: File, category: string, name: string, documentNumber: string) => Promise<void>;
  onUpdateCapability: (id: string, name: string, category: VendorCapability['category']) => Promise<void>;
}

export const CapabilityPassportView: React.FC<CapabilityPassportViewProps> = ({
  documents,
  capabilities,
  isLoading,
  error,
  onNavigate,
  onUploadEvidence,
  onUpdateCapability,
}) => {
  const [selectedTab, setSelectedTab] = useState<'Identity' | 'Financial' | 'Certifications' | 'Experience' | 'Technical' | 'Authorization'>('Identity');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<'Identity' | 'Financial' | 'Certifications' | 'Experience' | 'Technical' | 'Authorization'>('Certifications');
  const [newDocNumber, setNewDocNumber] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [editingCapability, setEditingCapability] = useState<VendorCapability | null>(null);

  const tabs: { id: 'Identity' | 'Financial' | 'Certifications' | 'Experience' | 'Technical' | 'Authorization'; label: string; icon: React.ReactNode; count: number }[] = [
    { id: 'Identity', label: 'Identity & Legal', icon: <Building2 className="w-4 h-4" />, count: documents.filter((d) => d.category === 'Identity').length },
    { id: 'Financial', label: 'Financial Capacity', icon: <FileCheck className="w-4 h-4" />, count: documents.filter((d) => d.category === 'Financial').length },
    { id: 'Certifications', label: 'Certifications & Quality', icon: <Award className="w-4 h-4" />, count: documents.filter((d) => d.category === 'Certifications').length },
    { id: 'Experience', label: 'Past Experience & POs', icon: <History className="w-4 h-4" />, count: documents.filter((d) => d.category === 'Experience').length },
    { id: 'Technical', label: 'Technical Capabilities', icon: <Cpu className="w-4 h-4" />, count: documents.filter((d) => d.category === 'Technical').length },
    { id: 'Authorization', label: 'Authorizations', icon: <ShieldCheck className="w-4 h-4" />, count: documents.filter((d) => d.category === 'Authorization').length },
  ];

  const filteredDocs = documents.filter((d) => d.category === selectedTab);

  const handleCreateDocument = async () => {
    if (!newTitle || !selectedFile) {
      setUploadError('Choose a PDF and enter a capability name.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    try {
      await onUploadEvidence(selectedFile, newCategory, newTitle, newDocNumber);
      setShowUploadModal(false);
      setNewTitle('');
      setNewDocNumber('');
      setSelectedFile(null);
    } catch (uploadFailure) {
      setUploadError(uploadFailure instanceof Error ? uploadFailure.message : 'The evidence upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-16">
      {/* Header with KYC Completeness Score */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold font-mono tracking-wider text-blue-600 uppercase">
              KYC REPOSITORY
            </span>
            <span className="text-slate-300">•</span>
            <h1 className="text-lg sm:text-xl font-bold font-mono text-slate-900">
              Vendor Capability Passport
            </h1>
            <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold border border-slate-200">
              {capabilities.length} Capabilities
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Pre-verified company identity, audited balance sheets, MSME certificates, and quality accreditations reused across all tenders.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onNavigate('evidence-vault')}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Open Evidence Vault
          </button>
          <button
            onClick={() => setShowUploadModal(true)}
            className="px-3.5 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>Add Capability Document</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-xs">
          <strong>Capability data unavailable.</strong> {error}
        </div>
      )}

      {isLoading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">Loading capability passport...</div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="font-bold text-sm text-slate-900">Capability inventory</h2>
              <p className="text-[11px] text-slate-500">Reusable vendor assertions connected to supporting evidence.</p>
            </div>
          </div>
          {capabilities.length === 0 ? (
            <p className="text-xs text-slate-400 py-3">No capabilities yet. Add one with a supporting PDF.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {capabilities.map((capability) => (
                <div key={capability.id} className="border border-slate-200 rounded-lg p-3 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono text-blue-600 font-bold">{capability.category}</div>
                    <div className="text-xs font-bold text-slate-900 mt-1">{capability.name}</div>
                    <div className="text-[11px] text-slate-500 mt-1">{capability.evidence.length} supporting document{capability.evidence.length === 1 ? '' : 's'}</div>
                  </div>
                  <button onClick={() => { setEditingCapability(capability); setNewTitle(capability.name); }} className="text-[11px] text-blue-600 font-semibold hover:underline">Edit</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-200 no-scrollbar">
        {tabs.map((tab) => {
          const isSelected = selectedTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSelectedTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                isSelected
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span className={isSelected ? 'text-blue-400' : 'text-slate-400'}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                  isSelected ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Documents Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isLoading && <div className="col-span-2" />}
        {filteredDocs.length === 0 ? (
          <div className="col-span-2 bg-white p-8 rounded-xl border border-slate-200 text-center text-slate-400 text-xs shadow-xs">
            No documents in this category. Click &quot;Add Capability Document&quot; to upload.
          </div>
        ) : (
          filteredDocs.map((doc) => (
            <div
              key={doc.id}
              className="bg-white p-5 rounded-xl border border-slate-200 hover:border-slate-300 transition-all shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                      {doc.docNumber}
                    </span>
                    <StatusBadge status={doc.status} size="sm" />
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 mt-1.5">{doc.title}</h3>
                  {doc.expiryDisplay && (
                    <div className="text-[11px] font-mono text-amber-700 font-semibold mt-0.5">
                      {doc.expiryDisplay}
                    </div>
                  )}
                </div>

                <div className="text-right text-[11px] font-mono text-slate-400">
                  <span>{doc.fileSize}</span>
                  <div className="text-blue-600 font-semibold">{doc.usedInTendersCount} Bids Linked</div>
                </div>
              </div>

              {/* Extracted Key-Value Fields */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 space-y-1.5 text-xs">
                <span className="text-[10px] font-mono font-bold text-slate-400 uppercase block mb-1">
                  Extracted Normalized Metadata
                </span>
                {doc.extractedFields.map((field, idx) => (
                  <div key={idx} className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-500">{field.label}:</span>
                    <span className="font-semibold text-slate-800 truncate max-w-[220px]">
                      {field.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Integrity Hash & Footer */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-400">
                <div className="truncate max-w-[200px]" title={doc.hash}>
                  SHA256: {doc.hash}
                </div>
                <span className="text-slate-600 font-sans font-medium">{doc.fileName}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">Add Capability Document</h3>
              <button
                onClick={() => setShowUploadModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. ISO 13485:2016 Medical Devices Certificate"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono mb-1">Supporting PDF</label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                />
                <p className="text-[10px] text-slate-400 mt-1">Phase B accepts PDF evidence only.</p>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono mb-1">
                  Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg outline-none focus:border-blue-600"
                >
                  <option value="Identity">Identity & Legal</option>
                  <option value="Financial">Financial Capacity</option>
                  <option value="Certifications">Certifications & Quality</option>
                  <option value="Experience">Past Experience & POs</option>
                  <option value="Technical">Technical Capabilities</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono mb-1">
                  Certificate / Document Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. ISO-MD-994182"
                  value={newDocNumber}
                  onChange={(e) => setNewDocNumber(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg outline-none focus:border-blue-600 font-mono"
                />
              </div>
            </div>

            {uploadError && <div className="px-4 pt-3 text-xs text-rose-700">{uploadError}</div>}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-slate-600 font-semibold text-xs hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateDocument}
                className="px-4 py-2 bg-blue-600 text-white font-bold text-xs rounded-lg hover:bg-blue-700 transition-colors shadow-xs"
              >
                {uploading ? 'Uploading & processing...' : 'Upload & Extract Evidence'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingCapability && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white w-full max-w-md rounded-xl shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between"><h3 className="font-bold text-sm">Update capability</h3><button onClick={() => setEditingCapability(null)}><X className="w-5 h-5 text-slate-400" /></button></div>
            <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} className="w-full p-2.5 border border-slate-300 rounded-lg text-xs" />
            <div className="flex justify-end gap-2"><button onClick={() => setEditingCapability(null)} className="text-xs px-3 py-2">Cancel</button><button onClick={async () => { await onUpdateCapability(editingCapability.id, newTitle, editingCapability.category); setEditingCapability(null); }} className="bg-blue-600 text-white rounded-lg px-3 py-2 text-xs font-bold">Update</button></div>
          </div>
        </div>
      )}
    </div>
  );
};
