import { X, FileText, CheckCircle2, LoaderCircle, UploadCloud } from 'lucide-react';
import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { ProvenanceTag } from '../../components/ui/ProvenanceTag';
import { Requirement, Bidder, Finding } from '../../types';
import type { OfficerDecisionRecord } from '../../lib/api';

interface LogicTracePanelProps {
  requirement: Requirement;
  bidder: Bidder;
  finding: Finding;
  onUpload?: (file: File) => void;
  state?: string;
  error?: string | null;
  documentName?: string;
  onEvidenceSelect?: () => void;
  onDecision?: (action: 'CONFIRM' | 'OVERRIDE', reason: string) => void;
  decisions?: OfficerDecisionRecord[];
  effectiveStatus?: string;
  decisionBusy?: boolean;
  decisionError?: string | null;
  demoData?: boolean;
  onNavigateForensics?: () => void;
  onNavigateAudit?: () => void;
}

export function LogicTracePanel({ requirement, bidder, finding, onUpload, state, error, documentName, onEvidenceSelect, onDecision, decisions = [], effectiveStatus, decisionBusy, decisionError, demoData, onNavigateForensics, onNavigateAudit }: LogicTracePanelProps) {
  const realIntake = Boolean(onUpload);
  const busy = state === 'uploading' || state === 'processing';
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideError, setOverrideError] = useState<string | null>(null);
  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) onUpload?.(file);
    event.target.value = '';
  }
  return (
    <section className="w-2/5 bg-surface-container-lowest h-full overflow-y-auto flex flex-col custom-scrollbar border-r border-border-subtle">
      <div className="p-container-padding border-b border-border-subtle flex-shrink-0">
        <div className="flex justify-between items-start mb-4">
          <div>
            <span className="font-metadata text-metadata text-on-surface-variant uppercase tracking-wider block mb-1">
              Bidder Analysis {demoData && <span className="ml-2 rounded bg-status-review/10 px-1.5 py-0.5 text-[10px] text-status-review">DEMO DATA</span>}
            </span>
            <h2 className="font-section-title text-section-title text-on-surface m-0">
              {bidder.name}
            </h2>
          </div>
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full border ${
            finding.status === 'FAIL' ? 'bg-error-container text-on-error-container border-[#fca5a5]' :
            finding.status === 'PASS' ? 'bg-status-pass/10 text-status-pass border-status-pass/20' :
            finding.status === 'ERROR' ? 'bg-error-container text-on-error-container border-error/20' :
            'bg-status-review/10 text-status-review border-status-review/20'
          }`}>
            {finding.status === 'PASS' ? <CheckCircle2 className="w-4 h-4" /> : <X className="w-4 h-4" />}
           <span className="font-label-caps text-label-caps font-bold">SYSTEM: {finding.status}</span>
          </div>
        </div>
        <div className="space-y-1">
          <p className="font-body-md text-body-md text-on-surface-variant">
            <strong>Requirement ID:</strong> {requirement.id.toUpperCase()}
          </p>
          <p className="font-body-md text-body-md text-on-surface">
            <strong>Requirement:</strong> {requirement.title}
          </p>
        </div>
      </div>

      <div className="flex-1 p-container-padding space-y-stack-default overflow-y-auto custom-scrollbar">
        
        {/* Target Threshold */}
        <div className="relative pl-6 border-l-2 border-border-subtle pb-6 last:pb-0">
          <span className="absolute -left-[11px] top-1 w-5 h-5 bg-surface-container rounded-full border border-border-subtle flex items-center justify-center">
            <span className="w-2 h-2 bg-on-surface-variant rounded-full"></span>
          </span>
          <div className="font-label-caps text-label-caps text-on-surface-variant mb-1">Target Threshold</div>
          <div className="bg-surface-muted p-3 border border-border-subtle rounded">
            <p className="font-body-md text-body-md text-on-surface">{requirement.description}</p>
          </div>
        </div>

        {/* Extracted Evidence */}
        <div className="relative pl-6 border-l-2 border-border-subtle pb-6 last:pb-0">
          <span className="absolute -left-[11px] top-1 w-5 h-5 bg-surface-container rounded-full border border-border-subtle flex items-center justify-center">
            <span className="w-2 h-2 bg-on-surface-variant rounded-full"></span>
          </span>
          <div className="font-label-caps text-label-caps text-on-surface-variant mb-1 flex justify-between items-center">
            <span>Extracted Evidence</span>
            {finding.evidence && (
              <ProvenanceTag type="AI_EXTRACTED" confidence={finding.evidence.confidence} />
            )}
          </div>
          {finding.evidence ? (
            <button type="button" onClick={onEvidenceSelect} className="w-full text-left bg-surface-container-lowest p-3 border border-border-subtle rounded shadow-sm relative group cursor-pointer hover:border-primary transition-colors">
              <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity rounded"></div>
              <div className={`font-page-title text-page-title font-bold ${finding.status === 'FAIL' ? 'text-status-fail' : 'text-on-surface'}`}>
                {finding.evidence.extractedValue}
              </div>
              <div className="mt-2 flex items-center gap-2 font-metadata text-metadata text-primary">
                <FileText className="w-[14px] h-[14px]" aria-hidden="true" />
                Source: {finding.evidence.sourceDocument} (Page {finding.evidence.pageNumber})
              </div>
            </button>
          ) : (
            <div className="text-on-surface-variant text-sm italic">
              {finding.status === 'ERROR' ? "Extraction failed due to processing error." : "No evidence extracted."}
            </div>
          )}
        </div>

        {/* Evaluation Rule */}
        <div className="relative pl-6 border-l-2 border-border-subtle pb-6 last:pb-0">
          <span className="absolute -left-[11px] top-1 w-5 h-5 bg-surface-container rounded-full border border-border-subtle flex items-center justify-center">
            <span className="w-2 h-2 bg-on-surface-variant rounded-full"></span>
          </span>
          <div className="font-label-caps text-label-caps text-on-surface-variant mb-1 flex justify-between items-center">
            <span>Evaluation Rule</span>
          </div>
          <div className="bg-surface-container p-3 border border-border-subtle rounded font-code-evidence text-code-evidence text-on-surface overflow-x-auto">
            {requirement.rule.logic}
          </div>
        </div>

        {/* Deterministic Reasoning */}
        <div className="relative pl-6 pb-6 last:pb-0">
          <span className={`absolute -left-[11px] top-1 w-5 h-5 rounded-full border flex items-center justify-center ${
            finding.status === 'FAIL' || finding.status === 'ERROR' ? 'bg-error-container border-[#fca5a5]' :
            finding.status === 'PASS' ? 'bg-status-pass/20 border-status-pass' :
            'bg-status-review/20 border-status-review'
          }`}>
            <span className={`w-2 h-2 rounded-full ${
              finding.status === 'FAIL' || finding.status === 'ERROR' ? 'bg-status-fail' :
              finding.status === 'PASS' ? 'bg-status-pass' :
              'bg-status-review'
            }`}></span>
          </span>
          
          <div className="font-label-caps text-label-caps text-on-surface-variant mb-1 flex justify-between items-center">
            <span>Deterministic Reasoning</span>
            <ProvenanceTag type="RULE_ENGINE" />
          </div>
          <div className="bg-surface-container-lowest p-4 border border-border-subtle rounded">
            <p className="font-body-md text-body-md text-on-surface leading-relaxed">
              {finding.deterministicReasoning || "Evaluation completed."}
            </p>
          </div>
        </div>

        {/* Officer Override History (if exists) */}
        {finding.officerOverride && (
          <div className="relative pl-6 pb-6 mt-6 pt-4 border-t border-border-subtle">
            <span className="absolute -left-[11px] top-5 w-5 h-5 bg-primary rounded-full border border-primary flex items-center justify-center">
              <span className="w-2 h-2 bg-on-primary rounded-full"></span>
            </span>
            <div className="font-label-caps text-label-caps text-on-surface-variant mb-1 flex justify-between items-center">
              <span>Manual Override</span>
              <ProvenanceTag type="OFFICER_VERIFIED" />
            </div>
            <div className="bg-surface-muted p-4 border border-border-subtle rounded">
              <p className="font-body-sm text-body-sm font-medium mb-1 flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  finding.officerOverride.decision === 'PASS' ? 'bg-status-pass text-white' : 'bg-status-fail text-white'
                }`}>
                  {finding.officerOverride.decision}
                </span>
                by {finding.officerOverride.actor}
              </p>
              <p className="font-body-md text-body-md text-on-surface leading-relaxed italic border-l-2 border-outline-variant pl-3 mt-2">
                "{finding.officerOverride.reason}"
              </p>
              <p className="font-metadata text-metadata text-on-surface-variant mt-2">
                {new Date(finding.officerOverride.timestamp).toLocaleString()}
              </p>
            </div>
          </div>
        )}

        {decisions.length > 0 && <div className="rounded border border-primary/20 bg-primary/5 p-3"><div className="font-label-caps text-label-caps text-primary">Officer Decision History</div>{decisions.map(decision => <div key={decision.id} className="mt-2 border-t border-border-subtle pt-2 text-xs"><p className="font-semibold text-on-surface">{decision.action} → {decision.officer_status}</p><p className="text-on-surface-variant">{decision.officer_id} ({decision.role}) • {new Date(decision.created_at).toLocaleString()}</p><p className="mt-1 text-on-surface-variant">{decision.reason}</p></div>)}<p className="mt-3 border-t border-primary/20 pt-2 text-xs font-bold text-primary">EFFECTIVE DECISION: {effectiveStatus || decisions[decisions.length - 1].officer_status}</p>{demoData && <p className="mt-2 text-[11px] leading-4 text-status-review">DEMO: decisions on fixture data are kept in this browser only and are not recorded in the audit chain.</p>}</div>}

      </div>

      {realIntake && (
        <div className="p-container-padding border-t border-border-subtle bg-surface-muted space-y-2">
          <label className={`flex cursor-pointer items-center justify-center gap-2 rounded border border-primary px-3 py-2 font-body-sm text-body-sm font-medium text-primary ${busy ? 'pointer-events-none opacity-50' : 'hover:bg-primary/5'}`}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <UploadCloud className="h-4 w-4" aria-hidden="true" />}
            {busy ? (state === 'processing' ? 'Processing document…' : 'Uploading document…') : 'Upload PDF evidence'}
            <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={handleFile} disabled={busy} />
          </label>
          {documentName && <p className="truncate text-xs text-on-surface-variant">Source: {documentName}</p>}
          {error && <p role="alert" className="text-xs text-status-fail">{error}</p>}
          {state === 'failed' && <p className="text-xs text-status-review">Retry by selecting the PDF again.</p>}
        </div>
      )}

      {/* Actions */}
       <div className="p-container-padding border-t border-border-subtle bg-surface-container-lowest space-y-2 flex-shrink-0">
         <div className="flex gap-3"><button onClick={() => onDecision?.('CONFIRM', 'Confirmed system finding and source evidence')} disabled={decisionBusy || Boolean(effectiveStatus)} className="flex-1 bg-primary text-on-primary py-2 px-4 rounded font-body-md text-body-md font-medium hover:bg-inverse-surface transition-colors disabled:opacity-50">
           {decisionBusy ? 'Saving…' : effectiveStatus ? `Effective: ${effectiveStatus}` : `Confirm ${finding.status}`}
         </button>
         <button onClick={() => { if (!overrideReason.trim()) { setOverrideError('Override reason is required.'); return; } setOverrideError(null); onDecision?.('OVERRIDE', overrideReason); }} disabled={decisionBusy || Boolean(effectiveStatus)} className="flex-1 bg-surface-container-lowest border border-border-subtle text-on-surface py-2 px-4 rounded font-body-md text-body-md font-medium hover:bg-surface-muted transition-colors disabled:opacity-50">Override Decision</button></div>
         <textarea aria-label="Override reason" value={overrideReason} onChange={event => setOverrideReason(event.target.value)} placeholder="Required only for an override" rows={2} className="w-full rounded border border-border-subtle bg-surface-muted p-2 text-xs text-on-surface" />
         {(overrideError || decisionError) && <p role="alert" className="text-xs text-status-fail">{overrideError || decisionError}</p>}
         <div className="flex gap-2"><button onClick={onNavigateForensics} className="text-xs text-primary underline">Open Entity Forensics</button><button onClick={onNavigateAudit} className="text-xs text-primary underline">Open Corrigendum & Audit</button></div>
       </div>
    </section>
  );
}
