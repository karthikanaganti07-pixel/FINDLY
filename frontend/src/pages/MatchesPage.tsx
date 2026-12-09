import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Filter,
  GitCompareArrows,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  ITEM_CATEGORIES,
  type AgentTimelineStep,
  type MatchRecord,
} from '../types';
import { AiDisclaimerBanner, ConfidenceBadge, StatusPill } from '../components/ConfidenceBadge';
import { AgentTimeline } from '../components/AgentTimeline';
import { ClaimVerificationModal } from '../components/ClaimVerificationModal';

export const MatchesPage: React.FC = () => {
  const { user } = useAuth();
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [minConfidence, setMinConfidence] = useState(0);
  const [scope, setScope] = useState<'accessible' | 'mine'>('accessible');

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [timelineMap, setTimelineMap] = useState<Record<number, AgentTimelineStep[]>>({});
  const [claimModalMatch, setClaimModalMatch] = useState<MatchRecord | null>(null);

  const loadMatches = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);
    if (statusFilter) params.set('status_filter', statusFilter);
    if (minConfidence > 0) params.set('min_confidence', String(minConfidence));
    if (user && scope === 'mine') params.set('scope', 'mine');

    api
      .get<MatchRecord[]>(`/api/matches?${params.toString()}`)
      .then(setMatches)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMatches();
  }, [category, statusFilter, minConfidence, scope, user?.id]);

  const handleToggleInspect = async (matchId: number) => {
    if (expandedId === matchId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(matchId);
    if (!timelineMap[matchId]) {
      try {
        const res = await api.get<{ agent_timeline: AgentTimelineStep[] }>(`/api/matches/${matchId}`);
        setTimelineMap((prev) => ({ ...prev, [matchId]: res.agent_timeline }));
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="nb-box p-6 bg-white flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-[11px] font-bold uppercase mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AG-03 // AI MATCH DISCOVERY BOARD</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
            Intelligent Match Comparisons
          </h1>
          <p className="text-sm text-[#171717]/75 mt-1">
            Side-by-side comparison cards weighted across vision, semantic text, attributes, campus map, and time.
          </p>
        </div>

        {user && (
          <div className="inline-flex border-2 border-[#171717] bg-[#F5F0E6] p-1 self-start gap-1">
            <button
              type="button"
              onClick={() => setScope('accessible')}
              className={`px-3.5 py-1.5 font-mono-tech text-xs font-bold uppercase cursor-pointer ${
                scope === 'accessible' ? 'bg-[#244BFF] text-white border-2 border-[#171717]' : 'text-[#171717]'
              }`}
            >
              All Campus
            </button>
            <button
              type="button"
              onClick={() => setScope('mine')}
              className={`px-3.5 py-1.5 font-mono-tech text-xs font-bold uppercase cursor-pointer ${
                scope === 'mine' ? 'bg-[#244BFF] text-white border-2 border-[#171717]' : 'text-[#171717]'
              }`}
            >
              My Items
            </button>
          </div>
        )}
      </div>

      <AiDisclaimerBanner />

      {/* Filter Bar */}
      <div className="nb-box p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-4 relative">
          <Search className="w-4 h-4 text-[#171717] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadMatches()}
            placeholder="Search phone, wallet, library..."
            className="nb-input pl-10 py-2"
          />
        </div>
        <div className="lg:col-span-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="nb-input py-2 bg-white"
          >
            <option value="">All Categories</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="nb-input py-2 bg-white"
          >
            <option value="">All Statuses</option>
            <option value="Potential Match">Potential Match</option>
            <option value="Verification In Progress">Verification In Progress</option>
            <option value="Awaiting Admin Review">Awaiting Admin Review</option>
            <option value="Recovery Scheduled">Recovery Scheduled</option>
            <option value="Recovered">Recovered</option>
          </select>
        </div>
        <div className="lg:col-span-3 flex items-center gap-2.5 px-2">
          <Filter className="w-4 h-4 text-[#171717] shrink-0" />
          <div className="flex-1">
            <div className="flex justify-between font-mono-tech text-[11px] font-bold uppercase">
              <span>Min Confidence</span>
              <span>{minConfidence}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={90}
              step={5}
              value={minConfidence}
              onChange={(e) => setMinConfidence(Number(e.target.value))}
              className="w-full accent-[#244BFF]"
            />
          </div>
        </div>
        <div className="lg:col-span-1">
          <button
            type="button"
            onClick={loadMatches}
            className="w-full nb-btn nb-btn-black py-2.5 px-3 text-xs uppercase"
          >
            Go
          </button>
        </div>
      </div>

      {/* Match Cards */}
      {loading ? (
        <div className="nb-box p-12 text-center font-mono-tech text-xs font-bold uppercase">
          COMPUTING &amp; LOADING AI MATCHES...
        </div>
      ) : matches.length === 0 ? (
        <div className="nb-box p-12 text-center space-y-2">
          <GitCompareArrows className="w-8 h-8 text-[#171717]/40 mx-auto" />
          <div className="font-display text-base font-bold uppercase">No matches found</div>
          <p className="text-xs text-[#171717]/70">
            Lower the minimum confidence slider or clear search filters.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {matches.map((m) => {
            const isOwner = user && (user.id === m.lost_item.user_id || user.role === 'admin');
            const bd = m.score_breakdown;
            const expanded = expandedId === m.id;

            return (
              <div key={m.id} className="nb-box-lg overflow-hidden">
                {/* Match Top Banner */}
                <div className="px-5 py-3.5 bg-[#171717] text-white border-b-2 border-[#171717] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <ConfidenceBadge score={m.confidence_score} />
                    <StatusPill status={m.status} />
                    <span className="font-mono-tech text-[11px] font-bold text-[#F5F0E6]/70">
                      MATCH #{m.id}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleToggleInspect(m.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-[#171717] border-2 border-[#171717] hover:bg-[#D5FF3F] font-mono-tech text-[11px] font-bold uppercase cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5 text-[#244BFF]" />
                      <span>AI Reasoning</span>
                      {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {isOwner && m.status === 'Potential Match' && (
                      <button
                        type="button"
                        onClick={() => setClaimModalMatch(m)}
                        className="nb-btn nb-btn-lime px-4 py-1.5 text-xs uppercase"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verify &amp; Claim</span>
                      </button>
                    )}
                    {!user && m.status === 'Potential Match' && (
                      <Link to="/auth" className="nb-btn nb-btn-cobalt px-3.5 py-1.5 text-xs uppercase">
                        Sign In to Claim
                      </Link>
                    )}
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-5 bg-white">
                  {/* Distinctive Editorial Side-by-Side Comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-stretch">
                    {/* Lost Block */}
                    <div className="md:col-span-5 bg-[#F5F0E6] border-2 border-[#171717] p-4 flex gap-3.5">
                      {m.lost_item.image_urls?.[0] ? (
                        <img
                          src={resolveMediaUrl(m.lost_item.image_urls[0])}
                          alt={m.lost_item.title}
                          className="w-24 h-24 object-cover border-2 border-[#171717] shrink-0 bg-white"
                        />
                      ) : (
                        <div className="w-24 h-24 border-2 border-[#171717] bg-white flex items-center justify-center font-mono-tech text-[10px] shrink-0">
                          NO PHOTO
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="inline-block px-2 py-0.5 bg-[#171717] text-white font-mono-tech text-[10px] font-bold uppercase">
                          LOST REPORT
                        </span>
                        <h3 className="font-display text-sm font-bold text-[#171717] mt-1.5">
                          {m.lost_item.title}
                        </h3>
                        <p className="text-xs text-[#171717]/80 mt-1 line-clamp-2">
                          {m.lost_item.description}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5 font-mono-tech text-[10px] font-bold">
                          <span className="px-2 py-0.5 bg-white border border-[#171717]">
                            {m.lost_item.location_name}
                          </span>
                          <span className="px-2 py-0.5 bg-white border border-[#171717]">
                            {m.lost_item.category}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Center VS Connector */}
                    <div className="md:col-span-1 flex items-center justify-center">
                      <div className="w-10 h-10 bg-[#D5FF3F] border-2 border-[#171717] shadow-[3px_3px_0px_#171717] flex items-center justify-center font-mono-tech text-xs font-bold">
                        VS
                      </div>
                    </div>

                    {/* Found Block */}
                    <div className="md:col-span-5 bg-[#244BFF]/5 border-2 border-[#171717] p-4 flex gap-3.5">
                      {m.found_item.image_urls?.[0] ? (
                        <img
                          src={resolveMediaUrl(m.found_item.image_urls[0])}
                          alt={m.found_item.title}
                          className="w-24 h-24 object-cover border-2 border-[#171717] shrink-0 bg-white"
                        />
                      ) : (
                        <div className="w-24 h-24 border-2 border-[#171717] bg-white flex items-center justify-center font-mono-tech text-[10px] shrink-0">
                          NO PHOTO
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="inline-block px-2 py-0.5 bg-[#244BFF] text-white font-mono-tech text-[10px] font-bold uppercase">
                          FOUND REPORT
                        </span>
                        <h3 className="font-display text-sm font-bold text-[#171717] mt-1.5">
                          {m.found_item.title}
                        </h3>
                        <p className="text-xs text-[#171717]/80 mt-1 line-clamp-2">
                          {m.found_item.description}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5 font-mono-tech text-[10px] font-bold">
                          <span className="px-2 py-0.5 bg-white border border-[#171717]">
                            {m.found_item.location_name}
                          </span>
                          <span className="px-2 py-0.5 bg-[#D5FF3F] border border-[#171717]">
                            SEALED TRAITS
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 5-Signal Weighted Breakdown */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                      { label: 'IMAGE', data: bd?.image_similarity, color: 'bg-[#D5FF3F]' },
                      { label: 'TEXT', data: bd?.description_similarity, color: 'bg-[#244BFF]' },
                      { label: 'ATTRS', data: bd?.category_attributes, color: 'bg-[#D5FF3F]' },
                      { label: 'MAP', data: bd?.location_proximity, color: 'bg-[#244BFF]' },
                      { label: 'TIME', data: bd?.time_proximity, color: 'bg-[#171717]' },
                    ].map((f) => (
                      <div key={f.label} className="p-3 bg-[#F5F0E6] border-2 border-[#171717]">
                        <div className="flex justify-between font-mono-tech text-[11px] font-bold mb-1.5">
                          <span>{f.label}</span>
                          <span>{Math.round(f.data?.score || 0)}%</span>
                        </div>
                        <div className="h-2.5 bg-white border-2 border-[#171717]">
                          <div
                            className={`h-full border-r border-[#171717] ${f.color}`}
                            style={{ width: `${Math.min(100, f.data?.score || 0)}%` }}
                          />
                        </div>
                        <div className="font-mono-tech text-[10px] text-[#171717]/65 mt-1">
                          WEIGHT {f.data?.weight || 0}%
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Matching Factors */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="font-mono-tech text-[11px] font-bold uppercase text-[#171717]">
                      MATCH FACTORS:
                    </span>
                    {m.matching_factors.map((factor, i) => (
                      <span
                        key={i}
                        className="font-mono-tech text-[11px] font-bold px-2.5 py-1 bg-[#D5FF3F]/60 border border-[#171717]"
                      >
                        {factor}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Expandable Agent Trace */}
                {expanded && (
                  <div className="border-t-2 border-[#171717] bg-[#F5F0E6] p-5 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 bg-white border-2 border-[#171717]">
                        <div className="font-display font-bold uppercase mb-1">
                          AG-02 // Lost Photo Analysis
                        </div>
                        <div className="text-[#171717]/80">
                          {m.lost_item.image_analysis?.visual_summary || 'Metadata only'}
                        </div>
                        <div className="font-mono-tech text-[10px] text-[#244BFF] mt-1.5 uppercase">
                          PROVIDER: {m.lost_item.image_analysis?.provider_label || 'N/A'}
                        </div>
                      </div>
                      <div className="p-4 bg-white border-2 border-[#171717]">
                        <div className="font-display font-bold uppercase mb-1">
                          AG-02 // Found Photo Analysis
                        </div>
                        <div className="text-[#171717]/80">
                          {m.found_item.image_analysis?.visual_summary || 'Metadata only'}
                        </div>
                        <div className="font-mono-tech text-[10px] text-[#244BFF] mt-1.5 uppercase">
                          PROVIDER: {m.found_item.image_analysis?.provider_label || 'N/A'}
                        </div>
                      </div>
                    </div>
                    <AgentTimeline steps={timelineMap[m.id] || []} title="Combined 5-Agent Trace" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {claimModalMatch && (
        <ClaimVerificationModal
          match={claimModalMatch}
          onClose={() => setClaimModalMatch(null)}
          onCompleted={() => loadMatches()}
        />
      )}
    </div>
  );
};
