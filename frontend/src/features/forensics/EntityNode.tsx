import { Handle, Position } from '@xyflow/react';
import { ForensicNodeData } from '../../data/mockForensics';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function EntityNode({ data }: { data: ForensicNodeData }) {
  const isMatch = data.status === 'MATCH' || data.status === 'PASS';
  const isError = data.status === 'CRITICAL_INCONSISTENCY' || data.status === 'FAIL' || data.status === 'ERROR';
  const isReview = data.status === 'REVIEW';
  
  let borderColor = 'border-border-subtle';
  if (isMatch) borderColor = 'border-status-pass/50';
  if (isReview) borderColor = 'border-status-review/50';
  if (isError) borderColor = 'border-error/50';

  return (
    <div className={`bg-surface-container-lowest border ${borderColor} rounded-md shadow-sm w-[280px] hover:border-primary transition-colors cursor-pointer group`}>
      <Handle type="target" position={Position.Top} className="!bg-on-surface-variant !w-2 !h-2" />
      
      <div className="p-3 border-b border-border-subtle bg-surface-muted/50 rounded-t-md">
        <div className="flex justify-between items-center mb-1">
          <span className="font-metadata text-metadata text-on-surface-variant uppercase tracking-wider">{data.label}</span>
          <span className="px-1.5 py-0.5 bg-surface-container text-[10px] font-bold text-on-surface-variant rounded border border-border-subtle">
            {data.type}
          </span>
        </div>
        <div className="font-code-evidence text-code-evidence text-on-surface truncate" title={data.value}>
          {data.value}
        </div>
      </div>
      
      <div className="p-2 flex justify-between items-center bg-surface-container-lowest rounded-b-md">
        <StatusBadge status={data.status} />
        {data.evidence && (
          <span className="text-[10px] font-label-caps text-primary group-hover:underline">View Evidence →</span>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} className="!bg-on-surface-variant !w-2 !h-2" />
    </div>
  );
}
