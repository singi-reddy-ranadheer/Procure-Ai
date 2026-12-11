import React from 'react';

interface ReadinessMeterProps {
  score: number;
  total?: number;
  verified?: number;
  review?: number;
  missing?: number;
  showLabels?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const ReadinessMeter: React.FC<ReadinessMeterProps> = ({
  score,
  total,
  verified,
  review,
  missing,
  showLabels = true,
  size = 'md',
  className = '',
}) => {
  const getBarColor = (pct: number) => {
    if (pct >= 80) return 'bg-blue-600';
    if (pct >= 50) return 'bg-amber-500';
    return 'bg-rose-500';
  };

  const getTextColor = (pct: number) => {
    if (pct >= 80) return 'text-blue-600';
    if (pct >= 50) return 'text-amber-600';
    return 'text-rose-600';
  };

  const isSegmented = total && total > 0 && verified !== undefined && review !== undefined && missing !== undefined;

  const verifiedPct = isSegmented ? ((verified || 0) / (total || 1)) * 100 : score;
  const reviewPct = isSegmented ? ((review || 0) / (total || 1)) * 100 : 0;
  const missingPct = isSegmented ? ((missing || 0) / (total || 1)) * 100 : 0;

  const heightClass = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3.5',
  }[size];

  return (
    <div className={`w-full space-y-1.5 ${className}`}>
      {showLabels && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">Bid Readiness Score</span>
          <span className={`font-mono font-bold text-sm ${getTextColor(score)}`}>{score}%</span>
        </div>
      )}

      {/* Geometric Progress Bar */}
      <div className={`w-full ${heightClass} bg-slate-100 rounded-full overflow-hidden flex border border-slate-200`}>
        {isSegmented ? (
          <>
            <div
              style={{ width: `${verifiedPct}%` }}
              className="bg-emerald-500 transition-all duration-500 ease-out"
              title={`Verified: ${verified}`}
            />
            <div
              style={{ width: `${reviewPct}%` }}
              className="bg-amber-400 transition-all duration-500 ease-out"
              title={`Needs Review: ${review}`}
            />
            <div
              style={{ width: `${missingPct}%` }}
              className="bg-rose-500 transition-all duration-500 ease-out"
              title={`Missing: ${missing}`}
            />
          </>
        ) : (
          <div
            style={{ width: `${score}%` }}
            className={`${getBarColor(score)} transition-all duration-500 ease-out`}
          />
        )}
      </div>

      {isSegmented && showLabels && (
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-0.5">
          <span className="flex items-center gap-1 text-emerald-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {verified} Pass
          </span>
          <span className="flex items-center gap-1 text-amber-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            {review} Review
          </span>
          <span className="flex items-center gap-1 text-rose-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            {missing} Missing
          </span>
        </div>
      )}
    </div>
  );
};
