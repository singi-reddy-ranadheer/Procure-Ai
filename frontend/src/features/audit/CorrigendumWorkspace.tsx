import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, FileDiff, ShieldCheck } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { apiErrorMessage, approveCorrigendum, getAuditEvents, getCorrigendumAnalyses, verifyAuditChain } from '../../lib/api';

type ImpactStatus = 'PASS' | 'FAIL' | 'REVIEW';
type Scenario = { id: string; title: string; category: string; changeType: string; clause: string; before: string; after: string; impact: string; rule: string; status: 'PENDING_OFFICER_REVIEW' | 'NO_IMPACT' | 'APPROVED'; bidders: Array<{ name: string; oldStatus: ImpactStatus; newStatus?: ImpactStatus; reason: string }> };

const scenarios: Scenario[] = [
  { id: 'threshold-increase', title: 'Average turnover threshold increased', category: 'Qualification', changeType: 'RULE_MODIFIED', clause: 'Clause 4.2', before: 'Average annual turnover >= INR 1 crore', after: 'Average annual turnover >= INR 2 crore', impact: 'Rule R-17 changed. Bidder A is affected because extracted turnover is INR 1.4 crore.', rule: 'R-17: annual_turnover >= 2 Cr', status: 'PENDING_OFFICER_REVIEW', bidders: [{ name: 'Bidder A', oldStatus: 'PASS', newStatus: 'FAIL', reason: 'INR 1.4 crore is below the revised threshold.' }, { name: 'Bidder B', oldStatus: 'PASS', newStatus: 'PASS', reason: 'INR 2.5 crore remains above the revised threshold.' }, { name: 'Bidder C', oldStatus: 'FAIL', newStatus: 'FAIL', reason: 'Original evidence remains below both thresholds.' }] },
  { id: 'threshold-decrease', title: 'Minimum turnover threshold decreased', category: 'Qualification', changeType: 'RULE_MODIFIED', clause: 'Clause 4.2', before: 'Average annual turnover >= INR 2 crore', after: 'Average annual turnover >= INR 1 crore', impact: 'Only evaluations depending on R-17 are recalculated.', rule: 'R-17: annual_turnover >= 1 Cr', status: 'PENDING_OFFICER_REVIEW', bidders: [{ name: 'Bidder A', oldStatus: 'FAIL', newStatus: 'PASS', reason: 'Extracted turnover is INR 1.4 crore.' }] },
  { id: 'new-requirement', title: 'New experience requirement added', category: 'Qualification', changeType: 'RULE_ADDED', clause: 'Clause 5.1', before: 'No prior-project rule', after: 'At least 3 comparable projects', impact: 'New rule R-21 applies to all bidders; missing evidence remains REVIEW.', rule: 'R-21: comparable_projects >= 3', status: 'PENDING_OFFICER_REVIEW', bidders: [{ name: 'Bidder A', oldStatus: 'PASS', newStatus: 'REVIEW', reason: 'No comparable-project evidence was submitted.' }] },
  { id: 'requirement-removed', title: 'Legacy turnover clause removed', category: 'Qualification', changeType: 'RULE_REMOVED', clause: 'Clause 4.2', before: 'Average annual turnover >= INR 1 crore', after: 'Clause removed', impact: 'R-17 is removed from the active rule set; its historical result remains preserved.', rule: 'R-17: removed from active rules', status: 'PENDING_OFFICER_REVIEW', bidders: [{ name: 'Bidder A', oldStatus: 'FAIL', newStatus: 'PASS', reason: 'The removed qualification no longer applies.' }] },
  { id: 'technical-change', title: 'Pump capacity specification amended', category: 'Technical', changeType: 'TECHNICAL_SPEC_CHANGED', clause: 'Technical Schedule 2', before: 'Capacity: 100 LPM', after: 'Capacity: 120 LPM', impact: 'No linked eligibility rule changed, so no bidder result is recalculated.', rule: 'No eligibility rule affected', status: 'NO_IMPACT', bidders: [] },
  { id: 'deadline-extension', title: 'Submission deadline extended', category: 'Deadline', changeType: 'DEADLINE_CHANGED', clause: 'Clause 2.1', before: '15 September 2026', after: '30 September 2026', impact: 'Tender timeline changed without changing eligibility results.', rule: 'No eligibility rule affected', status: 'NO_IMPACT', bidders: [] },
  { id: 'wording-only', title: 'Clarifying wording issued', category: 'Qualification', changeType: 'WORDING_ONLY', clause: 'Clause 4.2', before: 'Average turnover must be INR 1 crore', after: 'Bidder shall demonstrate average turnover of at least INR 1 crore', impact: 'Rule signature is unchanged, so no recalculation is triggered.', rule: 'R-17 unchanged', status: 'NO_IMPACT', bidders: [] },
  { id: 'no-impact', title: 'Administrative contact correction', category: 'Administrative', changeType: 'WORDING_ONLY', clause: 'Clause 1.3', before: 'Procurement Cell A', after: 'Procurement Cell B', impact: 'No requirement, rule, or bidder evaluation depends on this field.', rule: 'No eligibility rule affected', status: 'NO_IMPACT', bidders: [] },
];

export function CorrigendumWorkspace() {
  const { tenderId } = useParams<{ tenderId?: string }>();
  const [available, setAvailable] = useState<Scenario[]>(tenderId ? [] : scenarios);
  const [selectedId, setSelectedId] = useState(scenarios[0].id);
  const [loading, setLoading] = useState(Boolean(tenderId));
  const [error, setError] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [auditEvents, setAuditEvents] = useState<Array<Record<string, unknown>>>([]);
  const [auditValid, setAuditValid] = useState<boolean | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!tenderId) return;
    const controller = new AbortController();
    Promise.all([getCorrigendumAnalyses(tenderId, controller.signal), getAuditEvents(tenderId, controller.signal), verifyAuditChain(tenderId, controller.signal)])
      .then(([records, events, verification]) => { setAvailable(records.map(recordToScenario)); setAuditEvents(events); setAuditValid(verification.valid); })
      .catch(caught => { if (!(caught instanceof DOMException && caught.name === 'AbortError')) setError(apiErrorMessage(caught)); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [tenderId, retry]);

  const selected = useMemo(() => available.find(item => item.id === selectedId) || available[0], [available, selectedId]);
  useEffect(() => {
    setApproved(selected?.status === 'APPROVED');
  }, [selected?.id, selected?.status]);
  if (loading) return <State title="Loading corrigendum history" detail="Reading immutable tender and evaluation versions…" />;
  if (error) return <State title="Unable to load corrigendum history" detail={error} onRetry={() => { setError(null); setRetry(value => value + 1); }} />;
  if (!selected) return <State title="No corrigendum analyses" detail="No official amendment analysis is available for this tender." />;

  async function confirmSelected() {
    setApprovalError(null);
    if (tenderId) {
      try { await approveCorrigendum(tenderId, selected.id, 'Officer 7', 'Reviewed deterministic impact analysis'); }
      catch (caught) { setApprovalError(apiErrorMessage(caught)); return; }
    }
    setApproved(true);
  }

  return <div className="flex-1 overflow-auto bg-background p-container-padding">
    <header className="mb-6"><div className="flex items-center gap-2"><span className="rounded border border-border-subtle bg-surface-container px-2 py-0.5 font-label-caps text-label-caps text-on-surface-variant">Corrigendum & Audit</span>{tenderId && <span className="font-metadata text-metadata text-on-surface-variant">Tender {tenderId}</span>}</div><h1 className="mt-2 font-section-title text-section-title text-on-surface">Impact before activation</h1><p className="mt-1 max-w-3xl font-body-md text-body-md text-on-surface-variant">The original evaluation remains immutable while an officer reviews the deterministic impact analysis.</p></header>
    <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
      <aside className="rounded border border-border-subtle bg-surface-container-lowest shadow-sm"><div className="border-b border-border-subtle bg-surface-muted p-4"><h2 className="font-section-title text-section-title text-on-surface">Amendments</h2><p className="mt-1 text-xs text-on-surface-variant">{tenderId ? 'API-backed analyses' : 'Deterministic mock scenarios'}</p></div>{available.map(item => <button key={item.id} onClick={() => { setSelectedId(item.id); setApproved(item.status === 'APPROVED'); }} className={`w-full border-b border-border-subtle border-l-4 px-4 py-3 text-left ${item.id === selected.id ? 'border-l-primary bg-surface-variant/50' : 'border-l-transparent hover:bg-surface-muted'}`}><div className="text-sm font-semibold text-on-surface">{item.title}</div><div className="mt-1 text-xs text-on-surface-variant">{item.category} • {item.changeType}</div></button>)}</aside>
      <main className="space-y-6"><div className="grid gap-4 md:grid-cols-3"><Stage icon={<FileDiff />} title="WHAT CHANGED?" value={`${selected.clause}: ${selected.changeType}`} /><Stage icon={<AlertTriangle />} title="WHICH RULE?" value={selected.rule} /><Stage icon={<Clock3 />} title="IMPACT STATUS" value={approved ? 'APPROVED' : selected.status} /></div>
        <section className="rounded border border-border-subtle bg-surface-container-lowest shadow-sm"><div className="grid gap-0 md:grid-cols-2"><Version label="BEFORE • Original Tender Version" value={selected.before} /><Version label="AFTER • Revised Tender Version" value={selected.after} primary /></div><div className="border-t border-border-subtle bg-surface-muted p-6"><p className="font-label-caps text-label-caps text-on-surface-variant">Why this matters</p><p className="mt-2 text-sm leading-6 text-on-surface">{selected.impact}</p></div></section>
        <section className="rounded border border-border-subtle bg-surface-container-lowest shadow-sm"><div className="border-b border-border-subtle bg-surface-muted px-6 py-4"><h2 className="font-section-title text-section-title text-on-surface">Affected bidder evaluations</h2><p className="mt-1 text-xs text-on-surface-variant">Only evaluations dependent on changed rules are shown. Original snapshots are never overwritten.</p></div>{selected.bidders.length ? selected.bidders.map(bidder => <div key={bidder.name} className="grid gap-3 border-b border-border-subtle px-6 py-4 md:grid-cols-[180px_100px_100px_1fr] md:items-center"><span className="font-semibold text-on-surface">{bidder.name}</span><Status status={bidder.oldStatus} label={`Before ${bidder.oldStatus}`} /><Status status={bidder.newStatus || 'REVIEW'} label={`After ${bidder.newStatus || 'REVIEW'}`} /><span className="text-sm leading-5 text-on-surface-variant">{bidder.reason}</span></div>) : <div className="p-8 text-sm italic text-on-surface-variant">No bidder evaluation requires recalculation for this amendment.</div>}</section>
        {tenderId && <AuditSummary events={auditEvents} valid={auditValid} />}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded border border-status-review/30 bg-status-review/10 p-5"><div><p className="font-label-caps text-label-caps text-status-review">OFFICER REVIEW</p><p className="mt-1 text-sm text-on-surface-variant">Confirming appends an immutable officer decision and audit-chain event.</p>{approvalError && <p className="mt-2 text-sm text-status-fail">{approvalError}</p>}</div><button onClick={confirmSelected} disabled={approved} className="flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-semibold text-on-primary disabled:opacity-60"><ShieldCheck className="h-4 w-4" />{approved ? 'Approved for activation' : 'Confirm impact analysis'}</button></section>
      </main>
    </div>
  </div>;
}

function Stage({ icon, title, value }: { icon: ReactNode; title: string; value: string }) { return <div className="rounded border border-border-subtle bg-surface-container-lowest p-4 shadow-sm"><div className="flex items-center gap-2 text-primary">{icon}<span className="font-label-caps text-label-caps">{title}</span></div><p className="mt-3 text-sm font-semibold text-on-surface">{value}</p></div>; }
function Version({ label, value, primary = false }: { label: string; value: string; primary?: boolean }) { return <div className="border-b border-border-subtle p-6 md:border-b-0 md:border-r"><p className={`font-label-caps text-label-caps ${primary ? 'text-primary' : 'text-on-surface-variant'}`}>{label}</p><p className="mt-3 font-section-title text-section-title text-on-surface">{value}</p></div>; }
function Status({ status, label }: { status: ImpactStatus; label: string }) { return <span className={`inline-flex w-fit rounded-full border px-2 py-1 text-xs font-bold ${status === 'PASS' ? 'border-status-pass/30 bg-status-pass/10 text-status-pass' : status === 'FAIL' ? 'border-status-fail/30 bg-status-fail/10 text-status-fail' : 'border-status-review/30 bg-status-review/10 text-status-review'}`}>{label}</span>; }
function State({ title, detail, onRetry }: { title: string; detail: string; onRetry?: () => void }) { return <div className="flex flex-1 items-center justify-center bg-background p-8"><div className="max-w-md rounded border border-border-subtle bg-surface-container-lowest p-6 shadow-sm"><h2 className="font-section-title text-section-title text-on-surface">{title}</h2><p className="mt-2 text-sm leading-6 text-on-surface-variant">{detail}</p>{onRetry && <button onClick={onRetry} className="mt-4 rounded bg-primary px-3 py-2 text-sm font-semibold text-on-primary">Retry</button>}</div></div>; }
function AuditSummary({ events, valid }: { events: Array<Record<string, unknown>>; valid: boolean | null }) { const label = valid === null ? 'Not loaded' : events.length === 0 ? 'NO EVENTS' : valid ? 'CHAIN VERIFIED' : 'TAMPER DETECTED'; return <section className="rounded border border-border-subtle bg-surface-container-lowest p-5 shadow-sm"><div className="flex items-center justify-between"><div><p className="font-label-caps text-label-caps text-on-surface-variant">TAMPER-EVIDENT AUDIT TRAIL</p><p className="mt-1 text-sm text-on-surface-variant">Append-only SHA-256 hash-chain officer events.</p></div><span className={`rounded-full px-2 py-1 text-xs font-bold ${valid === false && events.length > 0 ? 'bg-status-fail/10 text-status-fail' : valid ? 'bg-status-pass/10 text-status-pass' : 'bg-surface-muted text-on-surface-variant'}`}>{label}</span></div><p className="mt-3 text-xs text-on-surface-variant">{events.length ? `${events.length} recorded event(s).` : 'No officer decisions have been recorded.'}</p></section>; }

function recordToScenario(record: Record<string, unknown>): Scenario {
  const impact = record.impact as { status?: Scenario['status']; changes?: Array<{ clause_id: string; change_type: string; summary: string }>; affected_bidders?: Array<{ bidder_id: string; old_status: ImpactStatus; new_status?: ImpactStatus; reason: string }> };
  const original = record.original_version as { requirements?: Array<{ clause_id: string; text: string }> };
  const revised = record.revised_version as { requirements?: Array<{ clause_id: string; text: string }> };
  const change = impact?.changes?.[0];
  return { id: String(record.id), title: String((record.corrigendum as { title?: string })?.title || 'Corrigendum analysis'), category: 'API analysis', changeType: change?.change_type || 'CHANGE', clause: change?.clause_id || 'Tender clause', before: original?.requirements?.find(item => item.clause_id === change?.clause_id)?.text || 'Original requirement snapshot', after: revised?.requirements?.find(item => item.clause_id === change?.clause_id)?.text || 'Revised requirement snapshot', impact: change?.summary || 'Deterministic impact analysis', rule: impact?.affected_bidders?.length ? 'Affected deterministic evaluation' : 'No eligibility rule affected', status: impact?.status || 'PENDING_OFFICER_REVIEW', bidders: (impact?.affected_bidders || []).map(item => ({ name: item.bidder_id, oldStatus: item.old_status, newStatus: item.new_status, reason: item.reason })) };
}
