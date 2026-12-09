import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Search,
  Settings2,
  Shield,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { ITEM_CATEGORIES, type ClaimRecord, type ItemReport, type User } from '../types';
import { StatusPill } from '../components/ConfidenceBadge';

interface AdminOverview {
  kpis: {
    total_users: number;
    total_lost: number;
    total_found: number;
    potential_matches: number;
    pending_claims: number;
    recovered_items: number;
    recovery_success_rate: number;
    flagged_claims: number;
  };
  category_distribution: Array<{ category: string; lost: number; found: number; total: number }>;
  reports_over_time: Array<{ date: string; lost: number; found: number }>;
  weights: Record<string, number>;
  recent_activity: Array<{
    id: number;
    entity_type: string;
    entity_id: number;
    agent_name: string;
    action: string;
    summary: string;
    created_at: string;
  }>;
}

interface ReportsPage {
  items: ItemReport[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export const AdminDashboardPage: React.FC = () => {
  const [tab, setTab] = useState<'claims' | 'reports' | 'weights' | 'users' | 'activity'>('claims');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [reports, setReports] = useState<ReportsPage | null>(null);
  const [users, setUsers] = useState<User[]>([]);

  // Reports filters & pagination
  const [rQuery, setRQuery] = useState('');
  const [rType, setRType] = useState('all');
  const [rCat, setRCat] = useState('');
  const [rSortBy, setRSortBy] = useState('created_at');
  const [rSortDir, setRSortDir] = useState<'asc' | 'desc'>('desc');
  const [rPage, setRPage] = useState(1);

  // Weights state
  const [weights, setWeights] = useState<Record<string, number>>({
    image_similarity: 0.3,
    description_similarity: 0.25,
    category_attributes: 0.2,
    location_proximity: 0.15,
    time_proximity: 0.1,
  });
  const [weightMessage, setWeightMessage] = useState('');

  // Claim decision state
  const [handoverNotes, setHandoverNotes] = useState<
    Record<number, { loc: string; time: string; notes: string }>
  >({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadOverview = () => {
    api.get<AdminOverview>('/api/admin/overview').then((res) => {
      setOverview(res);
      setWeights(res.weights);
    });
  };

  const loadClaims = () => {
    api.get<ClaimRecord[]>('/api/admin/claims').then(setClaims);
  };

  const loadReports = () => {
    const params = new URLSearchParams({
      report_type: rType,
      category: rCat,
      q: rQuery,
      sort_by: rSortBy,
      sort_dir: rSortDir,
      page: String(rPage),
      page_size: '8',
    });
    api.get<ReportsPage>(`/api/admin/reports?${params.toString()}`).then(setReports);
  };

  const loadUsers = () => {
    api.get<User[]>('/api/admin/users').then(setUsers);
  };

  useEffect(() => {
    loadOverview();
    loadClaims();
    loadUsers();
  }, []);

  useEffect(() => {
    loadReports();
  }, [rType, rCat, rSortBy, rSortDir, rPage]);

  const handleClaimDecision = async (
    claimId: number,
    decision: 'approve' | 'reject' | 'schedule' | 'recover',
  ) => {
    setBusyId(claimId);
    const meta = handoverNotes[claimId] || { loc: '', time: '', notes: '' };
    try {
      await api.post(`/api/admin/claims/${claimId}/decision`, {
        decision,
        admin_notes: meta.notes,
        handover_location: meta.loc,
        handover_time: meta.time,
        handover_instructions: '',
      });
      loadClaims();
      loadOverview();
      loadReports();
    } finally {
      setBusyId(null);
    }
  };

  const handleItemStatus = async (itemType: string, itemId: number, newStatus: string) => {
    await api.patch(`/api/admin/items/${itemType}/${itemId}/status?new_status=${newStatus}`);
    loadReports();
    loadOverview();
  };

  const handleSaveWeights = async () => {
    setWeightMessage('');
    const res = await api.put<{ weights: Record<string, number>; rescored_matches: number }>(
      '/api/admin/weights',
      weights,
    );
    setWeights(res.weights);
    setWeightMessage(`Saved normalized weights & re-scored ${res.rescored_matches} open match(es).`);
  };

  const toggleSort = (col: string) => {
    if (rSortBy === col) {
      setRSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setRSortBy(col);
      setRSortDir('asc');
    }
  };

  const kpis = overview?.kpis;

  const kpiCards = [
    { label: 'USERS', val: kpis?.total_users ?? 0, style: 'bg-white text-[#171717]' },
    { label: 'LOST REPORTS', val: kpis?.total_lost ?? 0, style: 'bg-white text-[#171717]' },
    { label: 'FOUND REPORTS', val: kpis?.total_found ?? 0, style: 'bg-white text-[#171717]' },
    { label: 'AI MATCHES', val: kpis?.potential_matches ?? 0, style: 'bg-[#D5FF3F] text-[#171717]' },
    { label: 'PENDING CLAIMS', val: kpis?.pending_claims ?? 0, style: 'bg-[#244BFF] text-white' },
    { label: 'RECOVERED', val: kpis?.recovered_items ?? 0, style: 'bg-[#D5FF3F] text-[#171717]' },
    { label: 'SUCCESS RATE', val: `${kpis?.recovery_success_rate ?? 0}%`, style: 'bg-white text-[#171717]' },
    {
      label: 'FLAGGED CLAIMS',
      val: kpis?.flagged_claims ?? 0,
      style: (kpis?.flagged_claims ?? 0) > 0 ? 'bg-[#171717] text-[#D5FF3F]' : 'bg-white text-[#171717]',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Editorial Header Banner */}
      <div className="bg-[#171717] text-white border-[2.5px] border-[#171717] shadow-[6px_6px_0px_#244BFF] p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#D5FF3F] text-[#171717] border-2 border-[#171717] font-mono-tech text-[11px] font-bold uppercase mb-3">
            <Shield className="w-3.5 h-3.5" />
            <span>GOVERNANCE &amp; ANALYTICS CONSOLE</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight">
            FINDLY Operations Desk
          </h1>
          <p className="text-sm text-[#F5F0E6]/80 mt-1 max-w-2xl">
            Audit AI verification scores, resolve flagged claims, tune matchmaking weights, and monitor campus recovery velocity.
          </p>
        </div>
        <div className="font-mono-tech text-xs text-right hidden sm:block">
          <div className="text-[#D5FF3F] font-bold uppercase">STATUS // LIVE DATABASE</div>
          <div className="text-[#F5F0E6]/70 mt-0.5">HUMAN-IN-THE-LOOP ENFORCED</div>
        </div>
      </div>

      {/* Editorial KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
        {kpiCards.map((k) => (
          <div
            key={k.label}
            className={`border-2 border-[#171717] shadow-[4px_4px_0px_#171717] p-4 ${k.style}`}
          >
            <div className="font-mono-tech text-[10px] font-bold uppercase opacity-80">
              {k.label}
            </div>
            <div className="font-display text-2xl font-bold mt-1.5">{k.val}</div>
          </div>
        ))}
      </div>

      {/* Editorial Recharts Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="nb-box-lg overflow-hidden">
          <div className="px-5 py-3 bg-[#F5F0E6] border-b-2 border-[#171717] flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-sm font-bold uppercase">
              <BarChart3 className="w-4 h-4 text-[#244BFF]" />
              <span>Reports Over Time</span>
            </div>
            <span className="font-mono-tech text-[10px] font-bold uppercase text-[#171717]/65">
              LOST VS FOUND
            </span>
          </div>
          <div className="p-5 h-64 bg-white">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.reports_over_time || []}>
                <CartesianGrid strokeDasharray="2 2" stroke="#171717" strokeOpacity={0.15} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#171717', fontWeight: 700 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#171717', fontWeight: 700 }} />
                <Tooltip
                  contentStyle={{
                    border: '2px solid #171717',
                    borderRadius: 0,
                    boxShadow: '4px 4px 0px #171717',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, fontWeight: 700 }} />
                <Bar dataKey="lost" name="Lost" fill="#244BFF" stroke="#171717" strokeWidth={1.5} />
                <Bar dataKey="found" name="Found" fill="#D5FF3F" stroke="#171717" strokeWidth={1.5} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="nb-box-lg overflow-hidden">
          <div className="px-5 py-3 bg-[#F5F0E6] border-b-2 border-[#171717] flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-sm font-bold uppercase">
              <BarChart3 className="w-4 h-4 text-[#171717]" />
              <span>Category Distribution</span>
            </div>
            <span className="font-mono-tech text-[10px] font-bold uppercase text-[#171717]/65">
              BY SECTOR
            </span>
          </div>
          <div className="p-5 h-64 bg-white">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.category_distribution || []}>
                <CartesianGrid strokeDasharray="2 2" stroke="#171717" strokeOpacity={0.15} />
                <XAxis dataKey="category" tick={{ fontSize: 10, fill: '#171717', fontWeight: 700 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#171717', fontWeight: 700 }} />
                <Tooltip
                  contentStyle={{
                    border: '2px solid #171717',
                    borderRadius: 0,
                    boxShadow: '4px 4px 0px #171717',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, fontWeight: 700 }} />
                <Bar dataKey="lost" name="Lost" fill="#171717" stroke="#171717" strokeWidth={1.5} />
                <Bar dataKey="found" name="Found" fill="#244BFF" stroke="#171717" strokeWidth={1.5} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Editorial Navigation Tabs */}
      <div className="flex flex-wrap gap-2.5 border-b-[2.5px] border-[#171717] pb-4">
        {[
          { id: 'claims', label: `Claims Review (${claims.length})` },
          { id: 'reports', label: 'All Reports Table' },
          { id: 'weights', label: 'AI Scoring Weights' },
          { id: 'users', label: `Users (${users.length})` },
          { id: 'activity', label: 'Agent Activity Feed' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`nb-btn px-4 py-2 text-xs uppercase ${
              tab === t.id ? 'nb-btn-lime' : 'nb-btn-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Claims Queue */}
      {tab === 'claims' && (
        <div className="space-y-5">
          {claims.map((c) => {
            const draft = handoverNotes[c.id] || {
              loc: c.handover_location || c.match?.found_item.storage_location || '',
              time: c.handover_time || 'Tomorrow, 2:00 PM',
              notes: c.admin_notes || '',
            };
            return (
              <div
                key={c.id}
                className={`nb-box-lg p-5 sm:p-6 space-y-4 ${
                  c.flagged_suspicious ? 'bg-[#FFFDF5]' : 'bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#171717] pb-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono-tech text-xs font-bold text-[#244BFF]">
                      CLAIM #{c.id}
                    </span>
                    <StatusPill status={c.status} />
                    <span className="px-2.5 py-0.5 bg-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-[11px] font-bold uppercase">
                      AI VERIFY: {Math.round(c.ai_verification_score)}%
                    </span>
                    {c.flagged_suspicious && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#171717] text-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-[11px] font-bold uppercase">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        FLAGGED FOR REVIEW
                      </span>
                    )}
                  </div>
                  <div className="font-mono-tech text-xs font-bold uppercase">
                    CLAIMANT: <span className="text-[#244BFF]">{c.claimant_name}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 bg-[#F5F0E6] border-2 border-[#171717] space-y-2">
                    <div className="font-display text-sm font-bold uppercase">
                      {c.match?.found_item.title} ({c.match?.confidence_score}% Match)
                    </div>
                    <div>
                      <span className="font-mono-tech font-bold uppercase text-[#244BFF]">
                        Sealed Finder Metadata:{' '}
                      </span>
                      <span className="font-semibold">
                        {c.match?.found_item.distinctive_characteristics || 'None provided'}
                      </span>
                    </div>
                    <div>
                      <span className="font-mono-tech font-bold uppercase">AG-04 Notes: </span>
                      <span>{c.ai_verification_notes}</span>
                    </div>
                    {c.flag_reason && (
                      <div className="p-2 bg-[#171717] text-[#D5FF3F] font-mono-tech text-[11px] font-bold">
                        FLAG: {c.flag_reason}
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-white border-2 border-[#171717] space-y-2">
                    <div className="font-display text-sm font-bold uppercase">
                      Claimant Submitted Answers
                    </div>
                    {c.verification_answers.length === 0 ? (
                      <div className="font-mono-tech text-xs text-[#171717]/50">
                        NO ANSWERS SUBMITTED YET
                      </div>
                    ) : (
                      c.verification_answers.map((a, i) => (
                        <div key={i} className="border-b border-[#171717]/15 pb-1.5 last:border-0">
                          <div className="font-mono-tech text-[10px] text-[#171717]/65">
                            {a.question}
                          </div>
                          <div className="text-xs font-bold text-[#171717] mt-0.5">
                            “{a.answer}”
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={draft.loc}
                    onChange={(e) =>
                      setHandoverNotes((prev) => ({
                        ...prev,
                        [c.id]: { ...draft, loc: e.target.value },
                      }))
                    }
                    placeholder="Handover desk location"
                    className="nb-input py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={draft.time}
                    onChange={(e) =>
                      setHandoverNotes((prev) => ({
                        ...prev,
                        [c.id]: { ...draft, time: e.target.value },
                      }))
                    }
                    placeholder="Pickup window"
                    className="nb-input py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={draft.notes}
                    onChange={(e) =>
                      setHandoverNotes((prev) => ({
                        ...prev,
                        [c.id]: { ...draft, notes: e.target.value },
                      }))
                    }
                    placeholder="Admin review notes"
                    className="nb-input py-2 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => handleClaimDecision(c.id, 'approve')}
                    className="nb-btn nb-btn-lime px-4 py-2 text-xs uppercase"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve Claim
                  </button>
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => handleClaimDecision(c.id, 'schedule')}
                    className="nb-btn nb-btn-cobalt px-4 py-2 text-xs uppercase"
                  >
                    Schedule Handover
                  </button>
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => handleClaimDecision(c.id, 'recover')}
                    className="nb-btn nb-btn-black px-4 py-2 text-xs uppercase"
                  >
                    Mark Recovered
                  </button>
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => handleClaimDecision(c.id, 'reject')}
                    className="nb-btn nb-btn-white px-4 py-2 text-xs uppercase"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject Claim
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 2: Reports Table */}
      {tab === 'reports' && (
        <div className="nb-box-lg overflow-hidden">
          <div className="p-4 border-b-2 border-[#171717] flex flex-wrap gap-3 items-center justify-between bg-[#F5F0E6]">
            <div className="flex flex-wrap gap-2.5 items-center">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#171717] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={rQuery}
                  onChange={(e) => setRQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadReports()}
                  placeholder="Search reports..."
                  className="nb-input pl-8 py-1.5 text-xs w-48"
                />
              </div>
              <select
                value={rType}
                onChange={(e) => {
                  setRType(e.target.value);
                  setRPage(1);
                }}
                className="nb-input py-1.5 text-xs w-auto bg-white"
              >
                <option value="all">Lost &amp; Found</option>
                <option value="lost">Lost Only</option>
                <option value="found">Found Only</option>
              </select>
              <select
                value={rCat}
                onChange={(e) => {
                  setRCat(e.target.value);
                  setRPage(1);
                }}
                className="nb-input py-1.5 text-xs w-auto bg-white"
              >
                <option value="">All Categories</option>
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setRPage(1);
                  loadReports();
                }}
                className="nb-btn nb-btn-black px-3.5 py-1.5 text-xs uppercase"
              >
                Search
              </button>
            </div>
            <div className="font-mono-tech text-xs font-bold uppercase">
              TOTAL: {reports?.total ?? 0} REPORTS
            </div>
          </div>

          <div className="overflow-x-auto bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#171717] text-white font-mono-tech uppercase">
                <tr>
                  <th className="px-4 py-3 font-bold">Type</th>
                  <th className="px-4 py-3 font-bold cursor-pointer" onClick={() => toggleSort('title')}>
                    <span className="inline-flex items-center gap-1">
                      Item <ArrowUpDown className="w-3 h-3 text-[#D5FF3F]" />
                    </span>
                  </th>
                  <th className="px-4 py-3 font-bold cursor-pointer" onClick={() => toggleSort('category')}>
                    <span className="inline-flex items-center gap-1">
                      Category <ArrowUpDown className="w-3 h-3 text-[#D5FF3F]" />
                    </span>
                  </th>
                  <th className="px-4 py-3 font-bold">Location</th>
                  <th className="px-4 py-3 font-bold cursor-pointer" onClick={() => toggleSort('status')}>
                    <span className="inline-flex items-center gap-1">
                      Status <ArrowUpDown className="w-3 h-3 text-[#D5FF3F]" />
                    </span>
                  </th>
                  <th className="px-4 py-3 font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-[#171717]/15">
                {(reports?.items || []).map((r) => (
                  <tr key={`${r.report_type}-${r.id}`} className="hover:bg-[#F5F0E6]/60">
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 border border-[#171717] font-mono-tech font-bold uppercase text-[10px] ${
                          r.report_type === 'lost'
                            ? 'bg-[#171717] text-white'
                            : 'bg-[#244BFF] text-white'
                        }`}
                      >
                        {r.report_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-display font-bold text-[#171717]">{r.title}</td>
                    <td className="px-4 py-3 font-mono-tech text-[#171717]/80">{r.category}</td>
                    <td className="px-4 py-3 text-[#171717]/80">{r.location_name}</td>
                    <td className="px-4 py-3">
                      <StatusPill status={r.status} />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={r.status}
                        onChange={(e) =>
                          handleItemStatus(r.report_type || 'lost', r.id, e.target.value)
                        }
                        className="nb-input py-1 px-2 text-xs bg-white w-auto"
                      >
                        <option value="open">open</option>
                        <option value="matched">matched</option>
                        <option value="claim_pending">claim_pending</option>
                        <option value="recovered">recovered</option>
                        <option value="flagged">flagged (duplicate/fraud)</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t-2 border-[#171717] bg-[#F5F0E6] flex items-center justify-between font-mono-tech text-xs font-bold">
            <span>
              PAGE {reports?.page ?? 1} OF {reports?.total_pages ?? 1}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={(reports?.page ?? 1) <= 1}
                onClick={() => setRPage((p) => Math.max(1, p - 1))}
                className="nb-btn nb-btn-white p-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={(reports?.page ?? 1) >= (reports?.total_pages ?? 1)}
                onClick={() => setRPage((p) => p + 1)}
                className="nb-btn nb-btn-white p-1.5"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Weights */}
      {tab === 'weights' && (
        <div className="nb-box-lg p-6 max-w-2xl space-y-5">
          <div className="flex items-center gap-3 border-b-2 border-[#171717] pb-3">
            <div className="w-10 h-10 bg-[#D5FF3F] border-2 border-[#171717] flex items-center justify-center">
              <Settings2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold uppercase">
                Configurable Matchmaking Weights
              </h2>
              <p className="font-mono-tech text-[11px] text-[#171717]/70 uppercase">
                TUNE AG-03 SCORING WEIGHTS &amp; RE-SCORE OPEN MATCHES
              </p>
            </div>
          </div>

          {weightMessage && (
            <div className="p-3 bg-[#D5FF3F] border-2 border-[#171717] font-mono-tech text-xs font-bold">
              {weightMessage}
            </div>
          )}

          <div className="space-y-4">
            {[
              { key: 'image_similarity', label: 'Image Similarity' },
              { key: 'description_similarity', label: 'Semantic Description Similarity' },
              { key: 'category_attributes', label: 'Category, Color & Brand Attributes' },
              { key: 'location_proximity', label: 'Campus Location Proximity' },
              { key: 'time_proximity', label: 'Timestamp Proximity' },
            ].map((w) => (
              <div key={w.key} className="p-3 bg-[#F5F0E6] border-2 border-[#171717]">
                <div className="flex justify-between font-mono-tech text-xs font-bold uppercase mb-1.5">
                  <span>{w.label}</span>
                  <span className="px-2 py-0.5 bg-[#171717] text-[#D5FF3F]">
                    {Math.round((weights[w.key] || 0) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.6}
                  step={0.05}
                  value={weights[w.key] || 0}
                  onChange={(e) => setWeights({ ...weights, [w.key]: Number(e.target.value) })}
                  className="w-full accent-[#244BFF]"
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSaveWeights}
            className="nb-btn nb-btn-cobalt px-6 py-3 text-xs uppercase"
          >
            Save Weights &amp; Re-score Matches
          </button>
        </div>
      )}

      {/* Tab 4: Users */}
      {tab === 'users' && (
        <div className="nb-box-lg overflow-hidden">
          <div className="p-4 border-b-2 border-[#171717] bg-[#F5F0E6] flex items-center gap-2 font-display text-sm font-bold uppercase">
            <Users className="w-4 h-4 text-[#244BFF]" />
            <span>Registered Campus Users</span>
          </div>
          <div className="overflow-x-auto bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#171717] text-white font-mono-tech uppercase">
                <tr>
                  <th className="px-4 py-3 font-bold">Name</th>
                  <th className="px-4 py-3 font-bold">Email</th>
                  <th className="px-4 py-3 font-bold">Department</th>
                  <th className="px-4 py-3 font-bold">Role</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-[#171717]/15">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-display font-bold">{u.name}</td>
                    <td className="px-4 py-3 font-mono-tech">{u.email}</td>
                    <td className="px-4 py-3">{u.department || '—'}</td>
                    <td className="px-4 py-3 font-mono-tech uppercase font-bold text-[#244BFF]">
                      {u.role}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.patch(`/api/admin/users/${u.id}?is_active=${!u.is_active}`);
                          loadUsers();
                        }}
                        className={`px-3 py-1 border-2 border-[#171717] font-mono-tech text-[10px] font-bold uppercase cursor-pointer ${
                          u.is_active ? 'bg-[#D5FF3F] text-[#171717]' : 'bg-[#171717] text-white'
                        }`}
                      >
                        {u.is_active ? 'Active' : 'Suspended'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 5: Recent Activity */}
      {tab === 'activity' && (
        <div className="nb-box-lg p-6 space-y-4">
          <div className="flex items-center gap-2 font-display text-base font-bold uppercase border-b-2 border-[#171717] pb-2">
            <Bot className="w-5 h-5 text-[#244BFF]" />
            <span>Autonomous Agent &amp; Admin Audit Log</span>
          </div>
          <div className="space-y-3">
            {(overview?.recent_activity || []).map((a) => (
              <div key={a.id} className="p-3.5 bg-[#F5F0E6] border-2 border-[#171717] text-xs">
                <div className="flex justify-between font-mono-tech text-[11px]">
                  <span className="font-bold text-[#244BFF] uppercase">{a.agent_name}</span>
                  <span className="text-[#171717]/60">
                    {new Date(a.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="font-display font-bold text-[#171717] mt-1">{a.action}</div>
                <div className="text-[#171717]/80 mt-0.5">{a.summary}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
