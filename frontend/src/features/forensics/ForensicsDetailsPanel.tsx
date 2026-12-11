import { X, FileText, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';
import { ProvenanceTag } from '../../components/ui/ProvenanceTag';
import { ForensicNodeData } from '../../data/mockForensics';

interface ForensicsDetailsPanelProps {
  nodeData: ForensicNodeData;
}

export function ForensicsDetailsPanel({ nodeData }: ForensicsDetailsPanelProps) {
  return (
    <section className="h-1/2 bg-surface-container-lowest overflow-y-auto flex flex-col custom-scrollbar border-b border-border-subtle">
      <div className="p-container-padding border-b border-border-subtle flex-shrink-0">
        <div className="flex justify-between items-start mb-4">
          <div>
            <span className="font-metadata text-metadata text-on-surface-variant uppercase tracking-wider block mb-1">
              Entity Analysis • {nodeData.type}
            </span>
            <h2 className="font-section-title text-section-title text-on-surface m-0 font-code-evidence truncate">
              {nodeData.value}
            </h2>
          </div>
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full border ${
            nodeData.status === 'CRITICAL_INCONSISTENCY' ? 'bg-error-container text-on-error-container border-error/50' :
            nodeData.status === 'MATCH' ? 'bg-status-pass/10 text-status-pass border-status-pass/20' :
            'bg-status-review/10 text-status-review border-status-review/20'
          }`}>
            {nodeData.status === 'MATCH' ? <CheckCircle2 className="w-4 h-4" /> : 
             nodeData.status === 'REVIEW' ? <AlertTriangle className="w-4 h-4" /> : 
             <X className="w-4 h-4" />}
            <span className="font-label-caps text-label-caps font-bold">{nodeData.status.replace('_', ' ')}</span>
          </div>
        </div>
      </div>

      <div className="flex-1 p-container-padding space-y-stack-default overflow-y-auto custom-scrollbar">
        
        {/* Reasoning / Issue */}
        {nodeData.reasoning && (
          <div className="relative pl-6 pb-6 border-l-2 border-border-subtle last:border-0 last:pb-0">
            <span className={`absolute -left-[11px] top-1 w-5 h-5 rounded-full border flex items-center justify-center ${
              nodeData.status === 'CRITICAL_INCONSISTENCY' ? 'bg-error-container border-error/50' :
              nodeData.status === 'MATCH' ? 'bg-status-pass/20 border-status-pass' :
              'bg-status-review/20 border-status-review'
            }`}>
              <span className={`w-2 h-2 rounded-full ${
                nodeData.status === 'CRITICAL_INCONSISTENCY' ? 'bg-error' :
                nodeData.status === 'MATCH' ? 'bg-status-pass' :
                'bg-status-review'
              }`}></span>
            </span>
            
            <div className="font-label-caps text-label-caps text-on-surface-variant mb-1 flex justify-between items-center">
              <span>Deterministic Rule Engine</span>
              <ProvenanceTag type="RULE_ENGINE" />
            </div>
            <div className="bg-surface-container-lowest p-4 border border-border-subtle rounded">
              <p className="font-body-md text-body-md text-on-surface leading-relaxed">
                {nodeData.reasoning}
              </p>
            </div>
          </div>
        )}

        {nodeData.comparison && (
          <div className="relative pl-6 pb-6 border-l-2 border-border-subtle">
            <span className="absolute -left-[11px] top-1 w-5 h-5 rounded-full border border-primary bg-primary/10 flex items-center justify-center"><span className="w-2 h-2 rounded-full bg-primary" /></span>
            <div className="font-label-caps text-label-caps text-on-surface-variant mb-1">Compared Evidence • {nodeData.comparison.comparedField}</div>
            <div className="bg-surface-muted p-3 border border-border-subtle rounded space-y-2">
              {nodeData.comparison.values.map((item, index) => <div key={`${item.sourceDocument}-${index}`} className="text-sm"><div className="font-code-evidence text-on-surface">{item.value}</div><div className="text-xs text-on-surface-variant">{item.sourceDocument} • Page {item.page}</div></div>)}
              <p className="border-t border-border-subtle pt-2 text-sm leading-relaxed text-on-surface-variant">{nodeData.comparison.explanation}</p>
            </div>
          </div>
        )}

        {(nodeData.status === 'REVIEW' || nodeData.status === 'CRITICAL_INCONSISTENCY') && (
          <div className="rounded border border-status-review/30 bg-status-review/10 p-3 text-sm text-on-surface">
            <div className="font-label-caps text-label-caps text-status-review mb-1">Officer verification required</div>
            <p className="text-on-surface-variant">This deterministic finding is advisory. Confirm source documents and record the officer decision before taking action.</p>
          </div>
        )}

        {/* Extracted Evidence */}
        {nodeData.evidence && (
          <div className="relative pl-6 pb-6 last:pb-0">
            <span className="absolute -left-[11px] top-1 w-5 h-5 bg-surface-container rounded-full border border-border-subtle flex items-center justify-center">
              <span className="w-2 h-2 bg-on-surface-variant rounded-full"></span>
            </span>
            <div className="font-label-caps text-label-caps text-on-surface-variant mb-1 flex justify-between items-center">
              <span>Source Extracted Value</span>
              <ProvenanceTag type="AI_EXTRACTED" confidence={nodeData.evidence.confidence} />
            </div>
            <div className="bg-surface-container-lowest p-3 border border-border-subtle rounded shadow-sm relative group cursor-pointer hover:border-primary transition-colors">
              <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 transition-opacity rounded"></div>
              <div className="font-page-title text-page-title font-bold text-on-surface">
                {nodeData.evidence.extractedValue}
              </div>
              <div className="mt-2 flex items-center gap-2 font-metadata text-metadata text-primary">
                <FileText className="w-[14px] h-[14px]" aria-hidden="true" />
                Source: {nodeData.evidence.sourceDocument} (Page {nodeData.evidence.pageNumber})
              </div>
            </div>
          </div>
        )}

        {/* Officer Actions Placeholder */}
        {!nodeData.evidence && !nodeData.reasoning && (
           <div className="text-on-surface-variant text-sm italic py-4">
             Select a node with attached evidence or inconsistencies to view forensic details.
           </div>
        )}

      </div>
    </section>
  );
}
