import React, { useState } from 'react';
import { Tender } from '../../types';
import {
  UploadCloud,
  X,
  FileText,
  CheckCircle2,
  Loader2,
  Sparkles,
  Cpu,
  Hash,
  ShieldCheck,
  ArrowRight,
  Database,
  FileCheck,
} from 'lucide-react';

interface AnalyseTenderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTenderAnalysed: (file: File, metadata: { reference: string; title: string; authority: string; governmentTenderId?: string }) => Promise<void>;
}

export const AnalyseTenderModal: React.FC<AnalyseTenderModalProps> = ({
  isOpen,
  onClose,
  onTenderAnalysed,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [tenderRef, setTenderRef] = useState('');
  const [tenderTitle, setTenderTitle] = useState('');
  const [authority, setAuthority] = useState('');
  const [governmentTenderId, setGovernmentTenderId] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const steps = [
    { label: 'Document Ingestion & Cryptographic SHA-256 Hashing', icon: <Hash className="w-4 h-4" /> },
    { label: 'High-Density OCR & Visual Layout Model (VLM)', icon: <Sparkles className="w-4 h-4" /> },
    { label: 'Requirement Clause Extraction', icon: <FileText className="w-4 h-4" /> },
    { label: 'Data Normalization & Unit Standardization', icon: <Database className="w-4 h-4" /> },
    { label: 'Deterministic Rule Engine Evaluation vs Vault', icon: <Cpu className="w-4 h-4" /> },
    { label: 'Compliance Matrix Available After Processing', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  if (!isOpen) return null;

  const handleStartAnalysis = async () => {
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Select a PDF tender document. DOC/DOCX files are not supported in Phase C.');
      return;
    }
    if (!tenderTitle.trim()) {
      setError('Enter the tender title before processing.');
      return;
    }
    setIsProcessing(true);
    setError(null);
    try {
      await onTenderAnalysed(file, { reference: tenderRef, title: tenderTitle, authority, governmentTenderId: governmentTenderId || undefined });
      setIsProcessing(false);
      onClose();
    } catch (failure) {
      setIsProcessing(false);
      setError(failure instanceof Error ? failure.message : 'Tender processing failed.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center font-bold">
              <UploadCloud className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Analyse Tender Document (RFP / BOQ)</h3>
              <p className="text-[11px] text-slate-500">
                Run OCR, Clause Extraction & Deterministic Rule Engine
              </p>
            </div>
          </div>
          {!isProcessing && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Modal Content */}
        <div className="p-5 space-y-4">
          {!isProcessing ? (
            <>
              {/* Dropzone */}
              <div className="border-2 border-dashed border-slate-300 hover:border-slate-400 rounded-xl p-6 text-center bg-slate-50 hover:bg-slate-100/60 transition-colors cursor-pointer relative">
                <input
                  type="file"
                   accept=".pdf,application/pdf"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setFile(e.target.files[0]);
                    }
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <div className="w-12 h-12 rounded-full bg-white shadow-xs border border-slate-200 flex items-center justify-center mx-auto mb-3 text-slate-600">
                  <FileText className="w-6 h-6 text-emerald-600" />
                </div>
                <div className="text-xs font-bold text-slate-800">
                  {file ? file.name : 'Click to select or drag & drop Tender PDF / GeM Bid Document'}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                   PDF tender documents only. Size is limited by the backend configuration.
                </div>
              </div>

              {/* Tender Metadata Inputs */}
              <div className="space-y-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono mb-1">
                    Tender Reference / GeM Bid Number
                  </label>
                  <input
                    type="text"
                    value={tenderRef}
                    onChange={(e) => setTenderRef(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono focus:border-black focus:outline-none"
                    placeholder="e.g. GEM/2026/B/994120"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono mb-1">
                    Tender Title / Scope of Work
                  </label>
                  <input
                    type="text"
                    value={tenderTitle}
                    onChange={(e) => setTenderTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:border-black focus:outline-none"
                    placeholder="e.g. Supply and Maintenance of High-Precision CNC Machinery"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono mb-1">
                    Procuring Authority / Ministry
                  </label>
                  <input
                    type="text"
                    value={authority}
                    onChange={(e) => setAuthority(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:border-black focus:outline-none"
                    placeholder="e.g. Bhabha Atomic Research Centre (BARC)"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase font-mono mb-1">Existing Government Tender ID (optional)</label>
                  <input type="text" value={governmentTenderId} onChange={(e) => setGovernmentTenderId(e.target.value)} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono focus:border-black focus:outline-none" placeholder="Link the same tender across portals" />
                </div>
              </div>
            </>
          ) : (
            /* Processing Pipeline View */
            <div className="py-4 space-y-4">
              <div className="text-center pb-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full text-xs font-mono font-bold mb-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                   <span>PIPELINE RUNNING: BACKEND PROCESSING</span>
                </div>
                <div className="text-sm font-bold text-slate-900 font-mono">{tenderRef}</div>
                <div className="text-[10px] font-mono text-slate-400">The backend will report the stored SHA-256 and processing result.</div>
              </div>

              {/* Backend pipeline stages — progress is reported by the job result, not simulated here. */}
              <div className="space-y-2.5 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-600">
                <p className="font-bold text-slate-900">Pipeline stages run on the backend:</p>
                <ul className="list-disc pl-4 space-y-1">
                  {steps.map((step) => (
                    <li key={step.label}>{step.label}</li>
                  ))}
                </ul>
                <p className="text-[11px] text-slate-500">Per-stage results are reported when processing completes. This dialog stays open until the backend finishes or fails.</p>
              </div>
            </div>
          )}
          {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs">{error}</div>}
        </div>

        {/* Modal Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          {!isProcessing ? (
            <>
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                onClick={handleStartAnalysis}
                className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-semibold rounded-lg hover:bg-slate-800 transition-colors shadow-sm"
              >
                <span>Run Full Ingestion Pipeline</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
               <div className="w-full text-center text-xs font-mono text-slate-500">
               Waiting for the backend to extract requirements and evaluate reusable evidence...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
