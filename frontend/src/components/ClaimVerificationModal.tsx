import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import { api } from '../lib/api';
import type { ClaimRecord, MatchRecord } from '../types';
import { AiDisclaimerBanner, ConfidenceBadge } from './ConfidenceBadge';

interface ClaimVerificationModalProps {
  match: MatchRecord;
  onClose: () => void;
  onCompleted: (claim: ClaimRecord) => void;
}

export const ClaimVerificationModal: React.FC<ClaimVerificationModalProps> = ({
  match,
  onClose,
  onCompleted,
}) => {
  const [claim, setClaim] = useState<ClaimRecord | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .post<ClaimRecord>('/api/claims', { match_id: match.id })
      .then((c) => {
        setClaim(c);
        const initAns: Record<string, string> = {};
        c.verification_questions.forEach((q) => {
          const prev = c.verification_answers?.find((a) => a.id === q.id);
          initAns[q.id] = prev?.answer || '';
        });
        setAnswers(initAns);
        if (c.status === 'Awaiting Admin Review' || c.status === 'Approved' || c.status === 'Recovered') {
          setSubmitted(true);
        }
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [match.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claim) return;
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        answers: claim.verification_questions.map((q) => ({
          id: q.id,
          answer: (answers[q.id] || '').trim(),
        })),
      };
      const updated = await api.post<ClaimRecord>(`/api/claims/${claim.id}/verify`, payload);
      setClaim(updated);
      setSubmitted(true);
      onCompleted(updated);
    } catch (err: any) {
      setError(err.message || 'Failed to submit verification answers.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#171717]/70 flex items-center justify-center p-4">
      <div className="bg-white border-[2.5px] border-[#171717] shadow-[8px_8px_0px_#171717] max-w-xl w-full overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b-2 border-[#171717] flex items-center justify-between bg-[#171717] text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-[#D5FF3F] text-[#171717] border-2 border-[#171717] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-display font-bold uppercase tracking-tight">
                Private Ownership Verification
              </h3>
              <p className="font-mono-tech text-[10px] text-[#D5FF3F] uppercase">
                AG-04 // SEALED METADATA CHALLENGE
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 border-2 border-white/30 text-white hover:bg-[#D5FF3F] hover:text-[#171717] hover:border-[#171717] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 bg-[#F5F0E6]">
          <div className="flex items-center justify-between gap-3 p-4 bg-white border-2 border-[#171717]">
            <div>
              <div className="font-mono-tech text-[10px] font-bold uppercase text-[#244BFF]">
                FOUND TARGET
              </div>
              <div className="text-sm font-display font-bold text-[#171717]">
                {match.found_item.title}
              </div>
              <div className="text-xs text-[#171717]/70">{match.found_item.location_name}</div>
            </div>
            <ConfidenceBadge score={match.confidence_score} />
          </div>

          <AiDisclaimerBanner compact />

          {error && (
            <div className="p-3 bg-[#171717] text-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-xs font-bold">
              ERROR: {error}
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center font-mono-tech text-xs font-bold uppercase text-[#171717]">
              AG-04 GENERATING PRIVATE QUESTIONS...
            </div>
          ) : submitted && claim ? (
            <div className="p-6 bg-white border-2 border-[#171717] shadow-[4px_4px_0px_#D5FF3F] space-y-3 text-center">
              <div className="w-12 h-12 bg-[#D5FF3F] border-2 border-[#171717] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 text-[#171717]" />
              </div>
              <div className="text-lg font-display font-bold uppercase text-[#171717]">
                Verification Submitted ({claim.status})
              </div>
              <p className="text-xs text-[#171717]/80 max-w-md mx-auto leading-relaxed">
                Your answers were evaluated against sealed finder metadata and escalated for
                administrator sign-off. You will receive an alert once approved.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="nb-btn nb-btn-cobalt px-6 py-2.5 text-xs uppercase"
              >
                Done
              </button>
            </div>
          ) : (
            claim && (
              <form onSubmit={handleSubmit} className="space-y-4">
                {claim.verification_questions.map((q, index) => (
                  <div key={q.id} className="bg-white border-2 border-[#171717] p-4 space-y-2">
                    <label className="block text-xs font-display font-bold text-[#171717]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#244BFF] text-white font-mono-tech text-[10px] mr-2">
                        <Lock className="w-3 h-3" /> Q{index + 1} · {q.hint_category}
                      </span>
                      {q.question}
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                      placeholder="Provide specific private details only the owner would know..."
                      className="nb-input"
                    />
                  </div>
                ))}

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="nb-btn nb-btn-white px-4 py-2.5 text-xs uppercase"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="nb-btn nb-btn-lime px-5 py-2.5 text-xs uppercase"
                  >
                    {submitting ? 'Evaluating...' : 'Submit Verification Answers'}
                  </button>
                </div>
              </form>
            )
          )}
        </div>
      </div>
    </div>
  );
};
