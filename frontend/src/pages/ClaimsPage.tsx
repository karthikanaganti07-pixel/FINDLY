import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, KeyRound, MapPin, ShieldCheck } from 'lucide-react';
import { api, resolveMediaUrl } from '../lib/api';
import type { ClaimRecord } from '../types';
import { StatusPill } from '../components/ConfidenceBadge';
import { ClaimVerificationModal } from '../components/ClaimVerificationModal';

const WORKFLOW_STEPS = [
  'Verification In Progress',
  'Awaiting Admin Review',
  'Approved',
  'Recovery Scheduled',
  'Recovered',
];

export const ClaimsPage: React.FC = () => {
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [resumeClaim, setResumeClaim] = useState<ClaimRecord | null>(null);

  const loadClaims = () => {
    setLoading(true);
    api
      .get<ClaimRecord[]>('/api/claims')
      .then(setClaims)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadClaims();
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="nb-box p-6 bg-white">
        <div className="inline-block px-2.5 py-0.5 bg-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-[10px] font-bold uppercase mb-2">
          AG-04 &amp; AG-05 // RECOVERY TRACKING
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
          Ownership Claims &amp; Recovery Tracker
        </h1>
        <p className="text-sm text-[#171717]/75 mt-1">
          Follow verification status, administrator sign-off, and pickup handover codes.
        </p>
      </div>

      {loading ? (
        <div className="nb-box p-10 text-center font-mono-tech text-xs uppercase">
          LOADING CLAIMS...
        </div>
      ) : claims.length === 0 ? (
        <div className="nb-box p-10 text-center text-sm text-[#171717]/75">
          No claims submitted yet. Visit AI Matches to verify ownership of a matching item.
        </div>
      ) : (
        <div className="space-y-5">
          {claims.map((c) => {
            const activeStepIdx = WORKFLOW_STEPS.indexOf(c.status);
            return (
              <div key={c.id} className="nb-box-lg p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-[#171717] pb-4">
                  <div className="flex items-center gap-3.5">
                    {c.match?.found_item.image_urls?.[0] && (
                      <img
                        src={resolveMediaUrl(c.match.found_item.image_urls[0])}
                        alt={c.match.found_item.title}
                        className="w-16 h-16 object-cover border-2 border-[#171717] shrink-0"
                      />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tech text-xs font-bold text-[#244BFF]">
                          CLAIM #{c.id}
                        </span>
                        <StatusPill status={c.status} />
                      </div>
                      <h3 className="font-display text-lg font-bold uppercase mt-1">
                        {c.match?.found_item.title || `Match #${c.match_id}`}
                      </h3>
                      <p className="font-mono-tech text-[11px] text-[#171717]/65 uppercase">
                        CLAIMANT: {c.claimant_name} · {new Date(c.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  {c.status === 'Verification In Progress' && c.match && (
                    <button
                      type="button"
                      onClick={() => setResumeClaim(c)}
                      className="nb-btn nb-btn-lime px-4 py-2.5 text-xs uppercase self-start sm:self-center"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Answer Questions</span>
                    </button>
                  )}
                </div>

                {/* Bold Stepper */}
                {c.status !== 'Rejected' && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {WORKFLOW_STEPS.map((st, idx) => {
                      const done = activeStepIdx >= idx;
                      return (
                        <div
                          key={st}
                          className={`px-3 py-2.5 border-2 border-[#171717] font-mono-tech text-[10px] font-bold uppercase flex items-center gap-1.5 ${
                            done
                              ? 'bg-[#D5FF3F] text-[#171717] shadow-[2px_2px_0px_#171717]'
                              : 'bg-[#F5F0E6] text-[#171717]/45'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{st}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Handover Block */}
                {(c.status === 'Approved' ||
                  c.status === 'Recovery Scheduled' ||
                  c.status === 'Recovered') && (
                  <div className="p-4 bg-[#244BFF] text-white border-2 border-[#171717] shadow-[4px_4px_0px_#171717] grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#D5FF3F] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-mono-tech text-[10px] font-bold uppercase text-[#D5FF3F]">
                          PICKUP LOCATION
                        </div>
                        <div className="font-display font-bold text-sm mt-0.5">
                          {c.handover_location}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <CalendarClock className="w-4 h-4 text-[#D5FF3F] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-mono-tech text-[10px] font-bold uppercase text-[#D5FF3F]">
                          SCHEDULE WINDOW
                        </div>
                        <div className="font-display font-bold text-sm mt-0.5">
                          {c.handover_time}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <KeyRound className="w-4 h-4 text-[#D5FF3F] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-mono-tech text-[10px] font-bold uppercase text-[#D5FF3F]">
                          HANDOVER CODE
                        </div>
                        <div className="inline-block mt-0.5 px-2.5 py-0.5 bg-[#D5FF3F] text-[#171717] border-2 border-[#171717] font-mono-tech font-bold text-sm">
                          {c.handover_code}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {c.status === 'Rejected' && c.admin_notes && (
                  <div className="p-3.5 bg-[#171717] text-white border-2 border-[#171717] font-mono-tech text-xs">
                    <strong className="text-[#D5FF3F]">ADMIN NOTE:</strong> {c.admin_notes}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {resumeClaim?.match && (
        <ClaimVerificationModal
          match={resumeClaim.match}
          onClose={() => setResumeClaim(null)}
          onCompleted={() => loadClaims()}
        />
      )}
    </div>
  );
};
