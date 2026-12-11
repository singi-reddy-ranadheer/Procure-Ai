import { useEffect, useRef, useState } from 'react';
import { mockTender } from '../../data/mock';
import { LogicTracePanel } from './LogicTracePanel';
import { DocumentViewer } from './DocumentViewer';
import { useNavigate, useParams } from 'react-router-dom';
import { apiErrorMessage, createOfficerDecision, DEMO_IDENTITY, getDecisions, getEvidence, processTender, uploadDocument, waitForJob, type ApiDocument, type ApiEvidence, type OfficerDecisionRecord } from '../../lib/api';
import { mapApiEvidence, mapEvaluationReason } from '../../lib/evidence';
import type { Bidder, Finding, Requirement } from '../../types';

type RealState = 'idle' | 'uploading' | 'processing' | 'ready' | 'failed';

export function InvestigationWorkspace() {
  const { tenderId, reqId, bidderId } = useParams();

  const isMock = tenderId === mockTender.id;
  if (isMock) return <MockInvestigation reqId={reqId} bidderId={bidderId} />;

  return <RealInvestigation tenderId={tenderId} reqId={reqId} bidderId={bidderId} />;
}

function MockInvestigation({ reqId, bidderId }: { reqId?: string; bidderId?: string }) {
  const navigate = useNavigate();
  const tender = mockTender;
  const requirement = tender.requirements.find(r => r.id === reqId);
  const bidder = tender.bidders.find(b => b.id === bidderId);
  const finding = tender.findings.find(f => f.requirementId === reqId && f.bidderId === bidderId);
  const decisionKey = `procureai.demo.decision.${finding?.id || 'unknown'}`;
  const [decisions, setDecisions] = useState<OfficerDecisionRecord[]>(() => {
    try { return JSON.parse(localStorage.getItem(decisionKey) || '[]') as OfficerDecisionRecord[]; } catch { return []; }
  });
  useEffect(() => { localStorage.setItem(decisionKey, JSON.stringify(decisions)); }, [decisionKey, decisions]);
  if (!requirement || !bidder || !finding) {
    return <div className="p-8 font-body-md">Finding not found. Please verify the URL parameters.</div>;
  }

  return (
    <div className="flex-1 flex overflow-hidden bg-border-subtle h-full">
      <LogicTracePanel 
        requirement={requirement} 
        bidder={bidder} 
        finding={finding}
        demoData
        decisions={decisions}
        effectiveStatus={decisions.at(-1)?.officer_status}
        onDecision={(action, reason) => setDecisions(current => [...current, { id: crypto.randomUUID(), tender_id: tender.id, target_type: 'FINDING', target_id: finding.id, action, system_status: finding.status, officer_status: action === 'CONFIRM' ? finding.status : 'PASS', officer_id: DEMO_IDENTITY.officerId, role: DEMO_IDENTITY.role, reason, created_at: new Date().toISOString() }])}
        onNavigateForensics={() => navigate(`/forensics?bidderId=${bidder.id}`)}
        onNavigateAudit={() => navigate('/audit')}
      />
      <DocumentViewer 
        evidence={finding.evidence} 
      />
    </div>
  );
}

function RealInvestigation({ tenderId, reqId, bidderId }: { tenderId?: string; reqId?: string; bidderId?: string }) {
  const navigate = useNavigate();
  const [state, setState] = useState<RealState>('idle');
  const [document, setDocument] = useState<ApiDocument | null>(null);
  const [payload, setPayload] = useState<ApiEvidence | null>(null);
  const [selectedPage, setSelectedPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<OfficerDecisionRecord[]>([]);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    if (!tenderId || !document?.id) return;
    const signal = controller.current?.signal;
    getDecisions(tenderId, 'FINDING', document.id, signal).then(setDecisions).catch(() => undefined);
  }, [tenderId, document?.id]);

  const requirement: Requirement = {
    id: reqId || 'annual_turnover',
    title: 'Minimum annual turnover',
    description: 'Bidder must demonstrate annual turnover of at least INR 1 Cr.',
    category: 'Financial',
    rule: { id: 'annual-turnover-rule', description: 'Annual turnover must be >= INR 1 Cr', logic: 'annual_turnover >= 1 Cr' },
  };
  const decisionStatus = payload?.evaluation.status === 'PASS' || payload?.evaluation.status === 'FAIL' || payload?.evaluation.status === 'REVIEW'
    ? payload.evaluation.status : state === 'failed' ? 'ERROR' : 'PENDING';
  const bidder: Bidder = { id: bidderId || 'bidder', name: 'Uploaded bidder document', overallStatus: decisionStatus };
  const finding: Finding = {
    id: document?.id || 'pending-finding',
    requirementId: requirement.id,
    bidderId: bidder.id,
    status: decisionStatus,
    evidence: payload ? mapApiEvidence(payload) : undefined,
    deterministicReasoning: payload ? mapEvaluationReason(payload) : error || statusMessage(state),
  };

  async function handleUpload(file: File) {
    if (!tenderId || state === 'uploading' || state === 'processing') return;
    controller.current?.abort();
    const nextController = new AbortController();
    controller.current = nextController;
    setError(null); setPayload(null); setState('uploading');
    try {
      const uploaded = await uploadDocument(tenderId, file, nextController.signal);
      setDocument(uploaded); setState('processing');
      const job = await processTender(tenderId, nextController.signal);
      const completed = await waitForJob(job.id, {
        signal: nextController.signal,
        onUpdate: current => setState(current.status === 'PROCESSING' ? 'processing' : 'uploading'),
      });
      if (completed.status === 'FAILED') throw new Error(completed.error || 'Document processing failed.');
      const result = await getEvidence(uploaded.id, nextController.signal);
      setPayload(result); setSelectedPage(result.evidence?.page || 1); setState('ready');
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') return;
      setError(apiErrorMessage(caught)); setState('failed');
    }
  }

  async function handleDecision(action: 'CONFIRM' | 'OVERRIDE', reason: string) {
    if (!tenderId || !document?.id) return;
    setDecisionBusy(true); setDecisionError(null);
    try {
      const decision = await createOfficerDecision({ tender_id: tenderId, target_type: 'FINDING', target_id: document.id, action, system_status: finding.status, officer_status: action === 'CONFIRM' ? finding.status : 'PASS', officer_id: DEMO_IDENTITY.officerId, role: DEMO_IDENTITY.role, reason });
      setDecisions(current => [...current, decision]);
    } catch (caught) { setDecisionError(apiErrorMessage(caught)); }
    finally { setDecisionBusy(false); }
  }

  return <div className="flex-1 flex flex-col overflow-hidden bg-border-subtle h-full">
    <div className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-surface-container-lowest px-4 py-2 text-xs text-on-surface-variant">
      <span className="font-label-caps text-label-caps text-primary">LIVE TENDER WORKSPACE</span>
      <code className="rounded bg-surface-container px-2 py-1 text-[11px] text-on-surface">{tenderId}</code>
      <button type="button" onClick={() => void navigator.clipboard?.writeText(tenderId || '')} className="rounded border border-border-subtle px-2 py-1 font-medium text-on-surface hover:bg-surface-container">Copy tender ID</button>
      <span>Use this ID in the Vendor Portal to link the same tender.</span>
    </div>
    <div className="flex-1 flex overflow-hidden">
      <LogicTracePanel requirement={requirement} bidder={bidder} finding={finding}
        onUpload={handleUpload} onEvidenceSelect={() => finding.evidence && setSelectedPage(finding.evidence.pageNumber)} state={state} error={error} documentName={document?.filename} decisions={decisions} effectiveStatus={decisions.at(-1)?.officer_status} decisionBusy={decisionBusy} decisionError={decisionError} onDecision={handleDecision} onNavigateForensics={() => navigate(`/forensics/${tenderId}`)} onNavigateAudit={() => navigate(`/audit/${tenderId}`)} />
      <DocumentViewer evidence={finding.evidence} previewState={state} documentId={document?.id} pageCount={document?.pages} pageNumber={selectedPage} onPageChange={setSelectedPage} />
    </div>
  </div>;
}

function statusMessage(state: RealState) {
  if (state === 'uploading') return 'Uploading and hashing the PDF...';
  if (state === 'processing') return 'Processing document and evaluating deterministic rules...';
  if (state === 'ready') return 'Evaluation completed.';
  return 'Upload a PDF certificate to begin processing.';
}
