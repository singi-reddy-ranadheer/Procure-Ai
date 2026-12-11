import React, { useState } from 'react';
import { CorrigendumItem, NavView } from '../../types';
import { VendorCorrigendum, VendorCorrigendumDetail } from '../../lib/api';
import { StatusBadge } from '../common/StatusBadge';
import { DemoDataBadge } from '../common/DemoDataBadge';
import {
  FileDiff,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  CheckCircle2,
  UserCheck,
  Check,
  ChevronRight,
} from 'lucide-react';

interface CorrigendumViewProps {
  corrigenda: CorrigendumItem[];
  onNavigate: (view: NavView) => void;
  live?: {
    corrigenda: VendorCorrigendum[];
    details: Record<string, VendorCorrigendumDetail>;
    loading: boolean;
    error: string | null;
    onUpload: (file: File) => Promise<void>;
    onRetry: (id: string) => Promise<void>;
    onAcknowledge: (id: string, note: string) => Promise<void>;
  };
}

const LiveCorrigendumView: React.FC<NonNullable<CorrigendumViewProps['live']>> = ({ corrigenda, details, loading, error, onUpload, onRetry, onAcknowledge }) => {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  return <div className="space-y-6 max-w-[1400px] mx-auto pb-16">
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div><div className="flex items-center gap-2"><h1 className="text-xl font-bold font-mono text-slate-900">Corrigendum Intelligence</h1><span className="text-xs font-mono bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-bold">{corrigenda.length} Stored</span></div><p className="text-xs text-slate-500 mt-1">Vendor-scoped amendment impact analysis. Original evaluations remain immutable.</p></div>
      <div className="flex items-center gap-2"><input type="file" accept="application/pdf,.pdf" onChange={(event) => setFile(event.target.files?.[0] || null)} className="text-xs max-w-[190px]" /><button disabled={!file || uploading} onClick={async () => { if (!file) return; setUploading(true); setActionError(null); try { await onUpload(file); setFile(null); } catch (failure) { setActionError(failure instanceof Error ? failure.message : 'Upload failed.'); } finally { setUploading(false); } }} className="px-3 py-2 bg-blue-600 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl">{uploading ? 'Processing...' : 'Upload PDF'}</button></div>
    </div>
    {(error || actionError) && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs">{error || actionError}</div>}
    {loading && <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">Loading corrigendum history...</div>}
    {!loading && corrigenda.length === 0 && <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">No corrigendum has been uploaded for this tender.</div>}
    {!loading && corrigenda.map((corrigendum) => {
      const detail = details[corrigendum.id];
       return <div key={corrigendum.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
         <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3"><div><div className="font-bold text-sm text-slate-900">{corrigendum.filename}</div><div className="text-[11px] text-slate-500 font-mono">SHA-256: {corrigendum.sha256}</div></div><div className="flex items-center gap-2"><StatusBadge status={corrigendum.processing_status === 'FAILED' ? 'INVALID' : corrigendum.processing_status === 'PROCESSING' ? 'PROCESSING' : 'VALID'} size="sm" />{corrigendum.processing_status === 'FAILED' && <button onClick={() => void onRetry(corrigendum.id).catch((failure) => setActionError(failure instanceof Error ? failure.message : 'Retry failed.'))} className="text-xs px-2 py-1 border border-slate-300 rounded-lg font-bold">Retry</button>}</div></div>
        {detail?.changes.map((change) => <div key={change.id} className="border border-slate-200 rounded-xl p-4 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="font-mono font-bold text-xs bg-slate-900 text-white px-2 py-0.5 rounded">{change.clause_ref || 'Unmapped'}</span><span className="text-xs font-bold text-slate-800">{change.change_type}</span></div><span className="text-[11px] font-mono text-slate-500">Page {change.page} · {Math.round(change.confidence * 100)}% confidence</span></div><div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs"><div className="p-3 bg-red-50 border border-red-200 rounded-lg"><div className="font-mono font-bold text-red-700 text-[10px] uppercase">Before</div><p>{change.original_text || 'No original text mapped'}</p></div><div className="p-3 bg-amber-50 border border-amber-200 rounded-lg"><div className="font-mono font-bold text-amber-700 text-[10px] uppercase">Change</div><p>{change.change_type} · {change.impact_status}</p><p className="text-[10px] mt-1">{change.bbox ? `bbox ${change.bbox.join(', ')}` : 'bbox unavailable'}</p></div><div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg"><div className="font-mono font-bold text-emerald-700 text-[10px] uppercase">After</div><p>{change.revised_text || 'No revised text extracted'}</p></div></div><div className="text-xs text-slate-600">Affected evidence: {change.affected_evidence.length ? change.affected_evidence.map((item) => item.filename || item.evidence_id).join(', ') : 'None linked'} </div>{change.before_evaluation && change.after_evaluation && <div className="flex items-center gap-2 text-xs font-mono"><StatusBadge status={change.before_evaluation.status} size="sm" /><ArrowRight className="w-3 h-3" /><StatusBadge status={change.after_evaluation.status} size="sm" /><span className="text-slate-500">{change.after_evaluation.explanation}</span></div>}</div>)}
        {corrigendum.processing_status === 'COMPLETED' && <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center border-t border-slate-100 pt-3"><span className="text-xs font-bold text-slate-700">{corrigendum.acknowledged_at ? `Acknowledged ${corrigendum.acknowledged_at}` : 'Review the impact, then acknowledge this corrigendum.'}</span>{!corrigendum.acknowledged_at && <><input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional vendor note" className="text-xs border border-slate-300 rounded-lg px-2 py-1.5" /><button onClick={() => void onAcknowledge(corrigendum.id, note).catch((failure) => setActionError(failure instanceof Error ? failure.message : 'Acknowledgement failed.'))} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">Acknowledge impact</button></>}</div>}
      </div>;
    })}
  </div>;
};

export const CorrigendumView: React.FC<CorrigendumViewProps> = ({
  corrigenda,
  onNavigate,
  live,
}) => {
  if (live) return <LiveCorrigendumView {...live} />;
  return (
    <div className="space-y-6 max-w-[1400px] mx-auto pb-16">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold font-mono text-slate-900">
              Corrigendum Intelligence & Version Diff
            </h1>
            <DemoDataBadge />
            <span className="text-xs font-mono bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">
              Corrigendum #2 Ingested
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Official government amendments detected for Tender GEM/2023/B/45892. Targeted rule re-evaluation avoids unnecessary reprocessing.
          </p>
        </div>

        <span className="px-4 py-2 bg-slate-100 text-slate-500 text-xs font-bold rounded-xl border border-slate-200">Demo fixture: live recalculation unavailable</span>
      </div>

      {/* Critical Impact Banner */}
      <div className="p-5 rounded-2xl bg-amber-50 border border-amber-300 shadow-xs space-y-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-600" />
          <span className="font-bold text-sm text-amber-950 font-mono">
            CRITICAL IMPACT: 1 Requirement Shifted from PASS → FAIL
          </span>
        </div>
        <p className="text-xs text-amber-900 leading-relaxed">
          The procuring authority increased the minimum 3-year turnover from ₹1.00 Crore to ₹2.00 Crore. Your vault statement shows an average of ₹1.42 Cr. Upload updated FY24 financials to restore PASS status.
        </p>
      </div>

      {/* Before vs After Clause Diffs */}
      <div className="space-y-4">
        <div className="text-xs font-mono font-bold text-slate-500 uppercase tracking-wider">
          Amended Clauses Diff (v1.0 Previous vs v2.0 Corrigendum)
        </div>

        {corrigenda.map((item) => (
          <div
            key={item.id}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="font-mono font-bold text-xs bg-slate-900 text-white px-2 py-0.5 rounded mr-2">
                  {item.clause}
                </span>
                <span className="font-bold text-sm text-slate-900">{item.section}</span>
              </div>

              {/* Status Transition */}
              <div className="flex items-center gap-2">
                <span className="text-slate-400 text-xs font-mono">Status Shift:</span>
                <StatusBadge status={item.statusBefore} size="sm" />
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                <StatusBadge status={item.statusAfter} size="sm" />
              </div>
            </div>

            {/* Diff Columns: Previous vs Current */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-red-50/50 border border-red-200 rounded-xl space-y-1">
                <span className="text-[10px] font-mono font-bold text-red-700 uppercase block">
                  Original RFP (v1.0 Text)
                </span>
                <p className="text-slate-700 line-through decoration-red-400">
                  {item.v1Previous}
                </p>
              </div>

              <div className="p-3.5 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-1">
                <span className="text-[10px] font-mono font-bold text-emerald-800 uppercase block">
                  Amended Corrigendum (v2.0 Text)
                </span>
                <p className="text-slate-900 font-semibold">
                  {item.v2Current}
                </p>
              </div>
            </div>

            {/* Impact Note & Action Checklist */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <span className="font-bold text-slate-800 block">Impact Analysis:</span>
                <p className="text-slate-600 text-[11px] leading-relaxed">{item.impactNote}</p>
              </div>

              {item.teamAction && (
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs text-xs space-y-1 flex-shrink-0 min-w-[240px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 font-mono text-[10px] uppercase">
                      Assigned: {item.teamAction.assignedName} ({item.teamAction.assignedRole})
                    </span>
                    <span className="text-[10px] font-mono bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-bold">
                      {item.teamAction.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">{item.teamAction.task}</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
