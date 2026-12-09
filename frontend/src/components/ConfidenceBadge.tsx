import React from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';

export const ConfidenceBadge: React.FC<{ score: number; showBar?: boolean }> = ({
  score,
  showBar = false,
}) => {
  const rounded = Math.round(score);
  let badgeStyle = 'bg-[#F5F0E6] text-[#171717]';
  let barColor = 'bg-[#171717]';
  let label = 'LOW SIGNAL';

  if (rounded >= 75) {
    badgeStyle = 'bg-[#D5FF3F] text-[#171717]';
    barColor = 'bg-[#D5FF3F]';
    label = 'HIGH CONFIDENCE';
  } else if (rounded >= 58) {
    badgeStyle = 'bg-[#244BFF] text-white';
    barColor = 'bg-[#244BFF]';
    label = 'LIKELY MATCH';
  } else if (rounded >= 42) {
    badgeStyle = 'bg-[#F5F0E6] text-[#171717]';
    barColor = 'bg-[#244BFF]';
    label = 'POSSIBLE MATCH';
  }

  return (
    <div className="space-y-1.5">
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 border-2 border-[#171717] font-mono-tech text-[11px] font-bold uppercase tracking-wider shadow-[2px_2px_0px_#171717] ${badgeStyle}`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        <span>{rounded}% MATCH</span>
        <span className="opacity-80 hidden sm:inline">· {label}</span>
      </div>
      {showBar && (
        <div className="w-full h-3 bg-white border-2 border-[#171717] overflow-hidden">
          <div
            className={`h-full border-r-2 border-[#171717] transition-all duration-500 ${barColor}`}
            style={{ width: `${Math.min(100, Math.max(4, rounded))}%` }}
          />
        </div>
      )}
    </div>
  );
};

export const StatusPill: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, string> = {
    'Potential Match': 'bg-[#D5FF3F] text-[#171717]',
    'Verification Pending': 'bg-[#F5F0E6] text-[#171717]',
    'Verification In Progress': 'bg-[#244BFF] text-white',
    'Awaiting Admin Review': 'bg-[#171717] text-[#D5FF3F]',
    Approved: 'bg-[#D5FF3F] text-[#171717]',
    'Recovery Scheduled': 'bg-[#244BFF] text-white',
    Recovered: 'bg-[#D5FF3F] text-[#171717]',
    Rejected: 'bg-[#171717] text-white',
    Dismissed: 'bg-[#F5F0E6] text-[#171717]/70',
    open: 'bg-white text-[#171717]',
    matched: 'bg-[#D5FF3F] text-[#171717]',
    claim_pending: 'bg-[#244BFF] text-white',
    recovered: 'bg-[#D5FF3F] text-[#171717]',
    flagged: 'bg-[#171717] text-[#D5FF3F]',
  };
  const cls = map[status] || 'bg-white text-[#171717]';
  const label = status.replace('_', ' ');

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 border-2 border-[#171717] font-mono-tech text-[10px] font-bold uppercase tracking-wider ${cls}`}
    >
      {label}
    </span>
  );
};

export const AiDisclaimerBanner: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div
    className={`flex items-start gap-3 bg-white border-2 border-[#171717] shadow-[4px_4px_0px_#244BFF] text-[#171717] ${
      compact ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3.5 text-sm'
    }`}
  >
    <div className="w-7 h-7 bg-[#D5FF3F] border-2 border-[#171717] flex items-center justify-center shrink-0">
      <AlertTriangle className="w-4 h-4 text-[#171717]" />
    </div>
    <div>
      <span className="font-display font-bold uppercase tracking-tight">AI Transparency Notice:</span>{' '}
      Match confidence is an algorithmic recommendation,{' '}
      <span className="font-bold underline decoration-[#244BFF] decoration-2">not proof of ownership</span>.
      Private verification &amp; administrator sign-off are mandatory before item release.
    </div>
  </div>
);
