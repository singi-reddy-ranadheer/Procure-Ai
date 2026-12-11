import { cn } from "../../lib/utils";
import { Cpu, ShieldCheck, Sparkles } from "lucide-react";

interface ProvenanceTagProps {
  type: 'AI_EXTRACTED' | 'RULE_ENGINE' | 'OFFICER_VERIFIED' | 'SOURCE_EVIDENCE';
  label?: string;
  confidence?: number;
  className?: string;
}

export function ProvenanceTag({ type, label, confidence, className }: ProvenanceTagProps) {
  if (type === 'AI_EXTRACTED') {
    return (
      <span className={cn(
        "bg-primary/10 px-2 py-0.5 rounded-lg text-[10px] font-label-caps text-primary border border-primary/20 flex items-center gap-1 w-max",
        className
      )}>
        <Sparkles className="w-3 h-3" />
        {label || `AI Extracted ${confidence ? `(${Math.round(confidence * 100)}% Conf)` : ''}`}
      </span>
    );
  }
  
  if (type === 'SOURCE_EVIDENCE') {
    return (
      <div className={cn(
        "bg-status-review/10 border border-status-review/30 px-2 py-1 rounded-lg flex items-center gap-1 w-max",
        className
      )}>
        <span className="font-label-caps text-label-caps text-status-review">SOURCE EVIDENCE</span>
      </div>
    );
  }

  if (type === 'RULE_ENGINE') {
    return (
      <span className={cn(
        "bg-surface-container-high px-2 py-0.5 rounded-lg text-[10px] font-label-caps text-on-surface-variant border border-border-subtle flex items-center gap-1 w-max",
        className
      )}>
        <Cpu className="w-3 h-3" />
        {label || "DETERMINISTIC EVALUATION"}
      </span>
    );
  }

  if (type === 'OFFICER_VERIFIED') {
    return (
      <span className={cn(
        "bg-status-pass/10 text-status-pass px-2 py-0.5 rounded-lg text-[10px] font-label-caps border border-status-pass/30 flex items-center gap-1 w-max",
        className
      )}>
        <ShieldCheck className="w-3 h-3" />
        {label || "OFFICER VERIFIED"}
      </span>
    );
  }

  return null;
}
