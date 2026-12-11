import React, { useState } from 'react';
import { Requirement, NavView, StatusType } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { ProvenanceTag } from '../common/ProvenanceTag';
import { vendorEvidenceContentUrl } from '../../lib/api';
import { VendorIntelligence } from '../../lib/api';
import {
  ArrowLeft,
  SearchCode,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FileText,
  Hash,
  Sparkles,
  Cpu,
  UserCheck,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Check,
} from 'lucide-react';

interface EvidenceInvestigationViewProps {
  requirement: Requirement;
  onNavigate: (view: NavView) => void;
  onUpdateRequirementStatus: (reqId: string, newStatus: StatusType, verified: boolean, comment?: string) => void;
  investigation?: {
    evidence: Array<{
      id: string;
      filename: string;
      sha256: string;
      current_version: {
        current_version_id?: string;
        extractions: Array<{
          page: number;
          bbox: [number, number, number, number] | null;
          confidence: number;
          raw_value: string;
          normalized_value: unknown;
          extractor_version: string;
          provenance: string;
        }>;
      };
    }>;
  };
  readOnly?: boolean;
  intelligence?: VendorIntelligence | null;
  live?: boolean;
  error?: string | null;
}

export const EvidenceInvestigationView: React.FC<EvidenceInvestigationViewProps> = ({
  requirement,
  onNavigate,
  onUpdateRequirementStatus,
  investigation,
  readOnly = false,
  intelligence,
  live = false,
  error,
}) => {
  const [activeTab, setActiveTab] = useState<'details' | 'document'>('details');
  const [zoomLevel, setZoomLevel] = useState(100);
  const [currentPage, setCurrentPage] = useState(requirement.sourcePage || 1);
  const [vendorNote, setVendorNote] = useState(requirement.vendorComment || '');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const handleConfirmPass = () => {
    onUpdateRequirementStatus(requirement.id, 'PASS', true, vendorNote);
    setActionFeedback('Marked as PASS — vendor self-declaration recorded (not a Government officer decision).');
    setTimeout(() => setActionFeedback(null), 3000);
  };

  const handleMarkReview = () => {
    onUpdateRequirementStatus(requirement.id, 'REVIEW', false, vendorNote);
    setActionFeedback('Requirement flagged for secondary team review.');
    setTimeout(() => setActionFeedback(null), 3000);
  };

  const handleReject = () => {
    onUpdateRequirementStatus(requirement.id, 'MISSING', false, vendorNote);
    setActionFeedback('Evidence rejected. Re-upload or update required in Vault.');
    setTimeout(() => setActionFeedback(null), 3000);
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-16">
      {/* Top Header */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('compliance-matrix')}
            className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors border border-slate-200"
            title="Back to Compliance Matrix"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono font-bold text-xs bg-blue-600 text-white px-2 py-0.5 rounded">
                {requirement.code}
              </span>
              <span className="font-bold text-sm text-slate-900 uppercase tracking-tight">{requirement.title}</span>
              <StatusBadge status={requirement.status} size="sm" />
              {requirement.vendorVerified && (
                <ProvenanceTag type="VENDOR_VERIFIED" subtext="Signed" />
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Category: <span className="text-slate-800 font-semibold">{requirement.category}</span> • Model: <span className="font-mono text-slate-600">{requirement.extractionModel}</span>
            </p>
       </div>

        {/* Mobile View Switcher (Visible only on mobile/tablet) */}
        <div className="flex md:hidden items-center bg-slate-100 p-1 rounded-lg w-full">
          <button
            onClick={() => setActiveTab('details')}
            className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-colors ${
              activeTab === 'details' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'
            }`}
          >
            Rule & Extraction
          </button>
          <button
            onClick={() => setActiveTab('document')}
            className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-colors ${
              activeTab === 'document' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500'
            }`}
          >
            Document Viewer (Pg {requirement.sourcePage || 1})
          </button>
            </div>
          </div>

      {actionFeedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-mono flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{actionFeedback}</span>
             </div>
            )}

      {/* 40 / 60 Split Workspace Pane */}
      {intelligence && <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900">{intelligence.benefits.find((benefit) => benefit.requirement_id === requirement.id) ? `Potential provision context: ${intelligence.benefits.find((benefit) => benefit.requirement_id === requirement.id)?.type.replaceAll('_', ' ')}. Applicability remains ${intelligence.benefits.find((benefit) => benefit.requirement_id === requirement.id)?.applicability}.` : intelligence.risks.find((risk) => risk.requirement_id === requirement.id) ? `Risk context: ${intelligence.risks.find((risk) => risk.requirement_id === requirement.id)?.severity}. ${intelligence.risks.find((risk) => risk.requirement_id === requirement.id)?.action}` : 'No separate benefit or killer-risk context detected for this requirement.'}</div>}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 min-h-[680px]">
        {/* Left Column (5 cols / ~40%): Rule, Extraction, Discrepancy & Officer Controls */}
        <div
          className={`md:col-span-5 space-y-4 ${
            activeTab === 'document' ? 'hidden md:block' : 'block'
          }`}
        >
          {/* Requirement & Rule Box */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                1. Requirement & Deterministic Rule
              </span>
              <ProvenanceTag type="RULE_ENGINE" />
            </div>

            <div>
              <span className="text-[10px] font-mono text-slate-400 uppercase block mb-1">
                Tender RFP Clause
              </span>
              <p className="text-xs text-slate-900 font-medium leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-200">
                {requirement.tenderText}
              </p>
            </div>

            <div>
              <span className="text-[10px] font-mono text-slate-400 uppercase block mb-1">
                Plain English Explanation
              </span>
              <p className="text-xs text-slate-600 leading-relaxed">
                {requirement.plainExplanation}
              </p>
            </div>

            <div>
              <span className="text-[10px] font-mono text-slate-400 uppercase block mb-1">
                Evaluation Logic Formula
              </span>
              <div className="p-2.5 bg-slate-900 text-emerald-400 rounded-lg font-mono text-[11px] overflow-x-auto">
                {requirement.ruleLogic}
              </div>
            </div>
         </div>

          {/* AI Extraction & Evidence Metadata Box */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                2. AI Extraction & Confidence
              </span>
              <ProvenanceTag type="AI_EXTRACTION" subtext={`${requirement.confidence}%`} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-[10px] font-mono text-slate-400 uppercase block">Extracted Value</span>
                <span className="font-mono font-bold text-slate-900 text-sm mt-0.5 block truncate">
                  {requirement.extractedValue}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-[10px] font-mono text-slate-400 uppercase block">Normalized Value</span>
                <span className="font-mono font-bold text-emerald-700 text-sm mt-0.5 block truncate">
                  {requirement.normalizedValue || requirement.extractedValue}
                </span>
              </div>
            </div>

            {/* Document Provenance details */}
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1.5 font-mono">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 text-[11px]">SOURCE FILE:</span>
                <span className="font-bold text-slate-800">{requirement.sourceDocName || 'Not Linked'}</span>
              </div>
              <div className="flex items-center justify-between">
                 <span className="text-slate-400 text-[11px]">LOCATION:</span>
                 <span className="text-slate-700">Page {investigation?.evidence[0]?.current_version.extractions[0]?.page || requirement.sourcePage || 'N/A'} ({investigation?.evidence[0]?.current_version.extractions[0]?.bbox ? 'Bounding box available' : 'Bounding box unavailable'})</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400 text-[11px]">INTEGRITY HASH:</span>
                <span className="text-slate-500 text-[10px] truncate max-w-[180px]">
                   {investigation?.evidence[0]?.sha256 || 'Not linked'}
                </span>
              </div>
            </div>

            {requirement.mismatchReason && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Discrepancy / Attention Required</span>
                </div>
                <p className="text-amber-800 text-[11px] leading-relaxed">
                  {requirement.mismatchReason}
                </p>
              </div>
            )}
          </div>

           {/* Vendor evidence context. Compliance cannot be overridden from the Vendor Portal. */}
           <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
             <div className="flex items-center justify-between pb-2 border-b border-slate-100">
               <span className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">3. Vendor Evidence Context</span>
               <span className="text-[10px] font-mono text-slate-500">Vendor review</span>
             </div>
             <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">Review the source and update evidence in Capability Passport or Evidence Vault. Compliance status is deterministic and cannot be changed by a vendor action.</p>
          </div>
        </div>

        {/* Right Column (7 cols / ~60%): Interactive Document Canvas & Highlight Viewer */}
        <div
          className={`md:col-span-7 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col overflow-hidden ${
            activeTab === 'details' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Document Viewer Toolbar */}
          <div className="p-3 bg-slate-900 text-white flex items-center justify-between gap-2 border-b border-slate-800 text-xs font-mono">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-400" />
              <span className="font-bold truncate max-w-[200px]">
                {requirement.sourceDocName || 'Document_Viewer.pdf'}
              </span>
            </div>

             {/* Pagination Controls are only available for the labelled demo canvas. */}
             {!investigation && !live && <div className="flex items-center gap-1.5 bg-slate-800 px-2 py-1 rounded-lg">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1}
                className="p-1 hover:bg-slate-700 rounded disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] px-1">
                Page {currentPage} of 28
              </span>
              <button
                onClick={() => setCurrentPage(currentPage + 1)}
                className="p-1 hover:bg-slate-700 rounded cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
               </button>
               </div>}
              {live && <span className="text-[10px] text-slate-300">{investigation ? `Source page ${investigation.evidence[0]?.current_version.extractions[0]?.page || requirement.sourcePage || 'unavailable'}` : 'Loading source evidence'}</span>}

             {/* Zoom is only available for the labelled demo canvas. */}
             {!investigation && !live && <div className="flex items-center gap-1">
              <button
                onClick={() => setZoomLevel(Math.max(75, zoomLevel - 15))}
                className="p-1.5 hover:bg-slate-800 rounded text-slate-300 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] text-slate-400 w-9 text-center">{zoomLevel}%</span>
              <button
                onClick={() => setZoomLevel(Math.min(150, zoomLevel + 15))}
                className="p-1.5 hover:bg-slate-800 rounded text-slate-300 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
               </button>
             </div>}
           </div>

           {investigation ? (
             <div className="flex-1 bg-slate-100 p-4 sm:p-6 space-y-4 overflow-auto">
               {investigation.evidence[0] ? (() => {
                 const source = investigation.evidence[0];
                 const extraction = source.current_version.extractions[0];
                 return <>
                   <iframe title="Source evidence PDF" src={`${vendorEvidenceContentUrl(source.id)}#page=${extraction?.page || requirement.sourcePage || 1}`} className="w-full min-h-[620px] bg-white rounded-lg border border-slate-300" />
                   <div className="bg-white rounded-lg border border-slate-200 p-3 text-xs font-mono space-y-1">
                     <div><strong>Source:</strong> {source.filename}</div>
                     <div><strong>Page:</strong> {extraction?.page || 'Unavailable'}</div>
                     <div><strong>Bounding box:</strong> {extraction?.bbox ? extraction.bbox.join(', ') : 'Unavailable in extraction'}</div>
                     <div><strong>Extracted:</strong> {extraction?.raw_value || 'No extracted value'}</div>
                     <div><strong>Confidence:</strong> {extraction ? `${Math.round(extraction.confidence * 100)}%` : 'Unavailable'}</div>
                     <div><strong>Provenance:</strong> {extraction?.provenance || 'AI_EXTRACTED'} via {extraction?.extractor_version || 'unknown extractor'}</div>
                     <div><strong>SHA-256:</strong> {source.sha256}</div>
                   </div>
                 </>;
               })() : <div className="bg-white rounded-lg border border-slate-200 p-8 text-center text-xs text-slate-500">No matching reusable evidence was found for this requirement.</div>}
              </div>
            ) : live ? (
             <div className="flex-1 bg-slate-100 p-8 flex items-center justify-center"><div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md text-center text-xs text-slate-600">{error || 'Loading real evidence investigation...'}</div></div>
           ) : (
           /* Interactive Document Page Canvas */
           <div className="flex-1 bg-slate-100 p-4 sm:p-6 overflow-auto flex justify-center items-start">
            <div
              style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
              className="w-full max-w-[580px] bg-white min-h-[720px] shadow-md border border-slate-300 p-8 text-slate-800 font-serif text-[11px] leading-relaxed relative rounded-sm transition-transform duration-200 select-none"
            >
              {/* Document Header Representation */}
              <div className="border-b-2 border-slate-900 pb-3 mb-6 text-center">
                <div className="font-sans font-bold text-xs uppercase tracking-widest text-slate-900">
                   SHARMA & ASSOCIATES • CHARTERED ACCOUNTANTS
                 </div>
                <div className="font-sans text-[9px] text-slate-500 mt-0.5">
                  Firm Reg. No: 109281W • UDIN: 24098765AAAA1234 • Pune - 411001
                </div>
                <div className="font-sans font-extrabold text-sm text-slate-900 mt-2 uppercase underline decoration-1">
                  INDEPENDENT AUDITOR’S COMPLIANCE CERTIFICATE
                </div>
              </div>

              {/* Sample Document Body Paragraphs */}
              <div className="space-y-4 font-serif text-slate-700">
                <p>
                  To Whom It May Concern: This is to certify that we have audited the financial records, balance sheets, and profit & loss statements of <strong>M/s Apex Heavy Industries Ltd.</strong> (CIN: L29100MH2012PLC231456) for the preceding financial years.
                </p>

                {/* HIGHLIGHTED BOUNDING BOX (Simulating OCR / VLM Bounding Box) */}
                <div className="relative border-2 border-blue-600 bg-blue-50/40 p-4 rounded shadow-sm my-4 font-sans text-xs">
                  {/* Bounding Box Floating Badge */}
                  <div className="absolute -top-3 left-3 bg-blue-600 text-white font-mono text-[9px] font-bold px-2 py-0.5 rounded shadow-xs flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>OCR VLM BOUNDING BOX (CONFIDENCE {requirement.confidence}%)</span>
                  </div>

                  <div className="font-bold text-slate-900 mb-2 font-mono text-[11px]">
                    TABLE 2.1 — TURNOVER & NET WORTH SUMMARY
                  </div>

                  <table className="w-full text-left border-collapse border border-slate-300 bg-white text-[10px] font-mono">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300">
                        <th className="p-1.5 border-r border-slate-300">Financial Year</th>
                        <th className="p-1.5 border-r border-slate-300">Annual Turnover (INR)</th>
                        <th className="p-1.5">Net Worth (Audited)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-slate-200">
                        <td className="p-1.5 border-r border-slate-200">FY 2021-22</td>
                        <td className="p-1.5 border-r border-slate-200">₹ 1,10,45,000</td>
                        <td className="p-1.5">₹ 62,10,000</td>
                      </tr>
                      <tr className="border-b border-slate-200">
                        <td className="p-1.5 border-r border-slate-200">FY 2022-23</td>
                        <td className="p-1.5 border-r border-slate-200">₹ 1,42,80,000</td>
                        <td className="p-1.5">₹ 74,90,000</td>
                      </tr>
                      <tr className="border-b border-slate-200 bg-blue-100/50 font-bold text-blue-950">
                        <td className="p-1.5 border-r border-slate-200">FY 2023-24</td>
                        <td className="p-1.5 border-r border-slate-200">₹ 1,74,20,000</td>
                        <td className="p-1.5">₹ 84,50,000</td>
                      </tr>
                      <tr className="bg-slate-50 font-bold border-t border-slate-300">
                        <td className="p-1.5 border-r border-slate-300">3-Year Average</td>
                        <td className="p-1.5 border-r border-slate-300 text-emerald-700">₹ 1,42,48,333 INR</td>
                        <td className="p-1.5 text-emerald-700">Positive Net Worth</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p>
                  Based on our verification, the company fulfills the financial criteria of having an average annual turnover exceeding ₹1.00 Crore during the specified periods without any qualified audit remarks.
                </p>

                {/* Signatures Representation */}
                <div className="pt-8 flex justify-between items-end text-[10px] font-sans">
                  <div>
                    <div className="text-slate-400">Date: 15-May-2024</div>
                    <div className="text-slate-400">Place: Pune, India</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-800">For Sharma & Associates</div>
                    <div className="text-slate-500">Chartered Accountants</div>
                    <div className="font-mono text-[9px] text-slate-600 mt-1">
                      (CA. R. K. Sharma, Partner, M.No 048291)
                </div>
              </div>
           </div>
          </div>

               {/* Watermark */}
              <div className="absolute bottom-4 right-4 text-[9px] font-mono text-slate-400">
                 PROPAI-HASH-e3b0c442 • VERIFIED VAULT COPY
              </div>
            </div>
            </div>
            )}
         </div>
        </div>
      </div>
    </div>
  );
};
