import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  FileSearch,
  PackageCheck,
  PlusCircle,
  Sparkles,
} from 'lucide-react';
import { api, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ClaimRecord, ItemReport, MatchRecord } from '../types';
import { ConfidenceBadge, StatusPill } from '../components/ConfidenceBadge';
import { ClaimVerificationModal } from '../components/ClaimVerificationModal';

interface UserDashboardData {
  metrics: {
    total_lost_reports: number;
    total_found_reports: number;
    potential_matches: number;
    pending_claims: number;
    recovered_items: number;
  };
  lost_items: ItemReport[];
  found_items: ItemReport[];
  recommended_matches: MatchRecord[];
  recent_notifications: Array<{
    id: number;
    title: string;
    message: string;
    type: string;
    is_read: boolean;
    created_at: string;
  }>;
  recent_activity: Array<{
    id: number;
    agent_name: string;
    action: string;
    summary: string;
    created_at: string;
  }>;
}

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<UserDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimModalMatch, setClaimModalMatch] = useState<MatchRecord | null>(null);

  const loadDashboard = () => {
    setLoading(true);
    api
      .get<UserDashboardData>('/api/dashboard/user')
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const kpis = [
    {
      label: 'LOST REPORTS',
      value: data?.metrics.total_lost_reports ?? 0,
      icon: <FileSearch className="w-5 h-5" />,
      card: 'bg-white text-[#171717]',
      iconBg: 'bg-[#F5F0E6] text-[#171717]',
    },
    {
      label: 'FOUND REPORTS',
      value: data?.metrics.total_found_reports ?? 0,
      icon: <PackageCheck className="w-5 h-5" />,
      card: 'bg-white text-[#171717]',
      iconBg: 'bg-[#244BFF] text-white',
    },
    {
      label: 'AI MATCHES',
      value: data?.metrics.potential_matches ?? 0,
      icon: <Sparkles className="w-5 h-5" />,
      card: 'bg-[#D5FF3F] text-[#171717]',
      iconBg: 'bg-[#171717] text-[#D5FF3F]',
    },
    {
      label: 'PENDING CLAIMS',
      value: data?.metrics.pending_claims ?? 0,
      icon: <Clock className="w-5 h-5" />,
      card: 'bg-[#244BFF] text-white',
      iconBg: 'bg-white text-[#171717]',
    },
    {
      label: 'RECOVERED ITEMS',
      value: data?.metrics.recovered_items ?? 0,
      icon: <CheckCircle2 className="w-5 h-5" />,
      card: 'bg-[#171717] text-white',
      iconBg: 'bg-[#D5FF3F] text-[#171717]',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="nb-box p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white">
        <div>
          <div className="inline-block px-2.5 py-0.5 bg-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-[10px] font-bold uppercase mb-2">
            USER COMMAND CENTER // {user?.department || 'CAMPUS MEMBER'}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
            Welcome, {user?.name}
          </h1>
          <p className="text-sm text-[#171717]/75 mt-1">
            Track your lost &amp; found items, AI-ranked matches, and private verification progress.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link to="/report-lost" className="nb-btn nb-btn-cobalt px-5 py-3 text-xs uppercase">
            <PlusCircle className="w-4 h-4" />
            <span>Report Lost Item</span>
          </Link>
          <Link to="/report-found" className="nb-btn nb-btn-lime px-5 py-3 text-xs uppercase">
            <PackageCheck className="w-4 h-4" />
            <span>Report Found Item</span>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={`border-2 border-[#171717] shadow-[4px_4px_0px_#171717] p-5 flex items-center justify-between ${k.card}`}
          >
            <div>
              <div className="font-mono-tech text-[10px] font-bold uppercase opacity-80">
                {k.label}
              </div>
              <div className="font-display text-3xl font-bold mt-1.5">
                {loading ? '—' : k.value}
              </div>
            </div>
            <div className={`w-10 h-10 border-2 border-[#171717] flex items-center justify-center ${k.iconBg}`}>
              {k.icon}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recommended AI Matches */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between border-b-2 border-[#171717] pb-2">
            <h2 className="font-display text-xl font-bold uppercase">Recommended AI Matches</h2>
            <Link
              to="/matches"
              className="font-mono-tech text-xs font-bold uppercase text-[#244BFF] hover:underline inline-flex items-center gap-1"
            >
              DISCOVERY BOARD <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="nb-box p-8 text-center font-mono-tech text-xs uppercase">
              LOADING MATCHES...
            </div>
          ) : !data?.recommended_matches.length ? (
            <div className="nb-box p-8 text-center text-sm text-[#171717]/70">
              No matches linked to your reports yet. Submit a lost or found report to trigger AI matching.
            </div>
          ) : (
            <div className="space-y-4">
              {data.recommended_matches.map((m) => (
                <div key={m.id} className="nb-box nb-box-hover p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      {m.found_item.image_urls?.[0] && (
                        <img
                          src={resolveMediaUrl(m.found_item.image_urls[0])}
                          alt={m.found_item.title}
                          className="w-16 h-16 object-cover border-2 border-[#171717] shrink-0 bg-[#F5F0E6]"
                        />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <ConfidenceBadge score={m.confidence_score} />
                          <StatusPill status={m.status} />
                        </div>
                        <div className="font-display text-sm font-bold text-[#171717]">
                          {m.lost_item.title}{' '}
                          <span className="font-mono-tech text-[#244BFF] mx-1">↔</span>{' '}
                          {m.found_item.title}
                        </div>
                        <div className="font-mono-tech text-[11px] text-[#171717]/70 mt-1">
                          {m.found_item.location_name} · {m.matching_factors.slice(0, 2).join(' · ')}
                        </div>
                      </div>
                    </div>

                    {m.lost_item.user_id === user?.id && m.status === 'Potential Match' && (
                      <button
                        type="button"
                        onClick={() => setClaimModalMatch(m)}
                        className="nb-btn nb-btn-lime px-4 py-2 text-xs uppercase shrink-0"
                      >
                        Verify &amp; Claim
                      </button>
                    )}
                    {m.active_claim_status && m.status !== 'Potential Match' && (
                      <Link
                        to="/claims"
                        className="nb-btn nb-btn-white px-4 py-2 text-xs uppercase shrink-0"
                      >
                        View Claim
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* My Reported Items */}
          <div className="pt-2 space-y-4">
            <div className="border-b-2 border-[#171717] pb-2">
              <h2 className="font-display text-xl font-bold uppercase">My Reported Items</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                ...(data?.lost_items || []).map((i) => ({ ...i, kind: 'Lost' as const })),
                ...(data?.found_items || []).map((i) => ({ ...i, kind: 'Found' as const })),
              ].map((item) => (
                <div key={`${item.kind}-${item.id}`} className="nb-box p-4 flex items-start gap-3">
                  {item.image_urls?.[0] && (
                    <img
                      src={resolveMediaUrl(item.image_urls[0])}
                      alt={item.title}
                      className="w-12 h-12 object-cover border-2 border-[#171717] shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono-tech text-[10px] font-bold uppercase px-2 py-0.5 border border-[#171717] ${
                          item.kind === 'Lost'
                            ? 'bg-[#171717] text-white'
                            : 'bg-[#244BFF] text-white'
                        }`}
                      >
                        {item.kind}
                      </span>
                      <StatusPill status={item.status} />
                    </div>
                    <div className="font-display text-sm font-bold truncate mt-1.5">
                      {item.title}
                    </div>
                    <div className="font-mono-tech text-[11px] text-[#171717]/65 truncate">
                      {item.location_name}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Activity & Notifications */}
        <div className="lg:col-span-5 space-y-5">
          <div className="nb-box overflow-hidden">
            <div className="px-5 py-3.5 bg-[#171717] text-white border-b-2 border-[#171717] flex items-center justify-between">
              <span className="font-mono-tech text-xs font-bold uppercase flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#D5FF3F]" />
                Recent AI Agent Activity
              </span>
            </div>
            <div className="p-4 space-y-3 max-h-80 overflow-y-auto bg-white">
              {(data?.recent_activity || []).map((act) => (
                <div key={act.id} className="p-3 bg-[#F5F0E6] border-2 border-[#171717]">
                  <div className="flex items-center justify-between font-mono-tech text-[10px] mb-1">
                    <span className="font-bold text-[#244BFF] uppercase">{act.agent_name}</span>
                    <span className="text-[#171717]/60">
                      {new Date(act.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="font-display text-xs font-bold text-[#171717]">{act.action}</div>
                  <div className="text-[11px] text-[#171717]/75 mt-0.5">{act.summary}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="nb-box p-5 space-y-3">
            <div className="flex items-center justify-between border-b-2 border-[#171717] pb-2">
              <h3 className="font-display text-sm font-bold uppercase">Recent Notifications</h3>
              <Link
                to="/notifications"
                className="font-mono-tech text-xs font-bold uppercase text-[#244BFF] hover:underline"
              >
                VIEW ALL →
              </Link>
            </div>
            <div className="space-y-2.5">
              {(data?.recent_notifications || []).slice(0, 4).map((n) => (
                <div
                  key={n.id}
                  className={`p-3 border-2 border-[#171717] text-xs ${
                    n.is_read ? 'bg-white' : 'bg-[#D5FF3F]/40'
                  }`}
                >
                  <div className="font-display font-bold text-[#171717]">{n.title}</div>
                  <p className="text-[#171717]/80 mt-0.5 line-clamp-2">{n.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {claimModalMatch && (
        <ClaimVerificationModal
          match={claimModalMatch}
          onClose={() => setClaimModalMatch(null)}
          onCompleted={(_c: ClaimRecord) => {
            loadDashboard();
          }}
        />
      )}
    </div>
  );
};
