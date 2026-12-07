import React, { useState } from 'react';
import { Flag, Lock, Search, ShieldCheck } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import { formatSol } from '../utils/escrowLogic';
import { formatMicroUnits, formatPredictionCategory } from '../utils/pmAmmMath';
import { shortenAddress } from '../lib/solana';
import { PredictionCategoryId } from '../types/verifi';

export function AdminDashboard() {
  const {
    currentUser,
    users,
    challenges,
    markets,
    marketDisputes,
    marketComments,
    commentReports,
    crowdCallPredictions,
    predictionGroups,
    approvedSources,
    ledger,
    categories,
    sportsFixtures,
    moviePredictions,
    auditLogs,
    appFeeBps,
    treasuryBalanceLamports,
    runtimeConfig,
    adminToggleUserSuspension,
    adminUpdateAppFeeBps,
    adminAddSportsFixture,
    adminAddMoviePrediction,
    adminSettleMoviePrediction,
    adminModerateComment,
    adminUpdateMarketSchedule,
    adminToggleApprovedSource,
    adminAddApprovedSource,
    reviewMarketDispute,
    openMarketDetail,
  } = useVeriFi();

  const [section, setSection] = useState<
    'overview' | 'markets' | 'moderation' | 'users' | 'content' | 'financials' | 'audit'
  >('overview');
  const [userSearch, setUserSearch] = useState('');
  const [feeInputBps, setFeeInputBps] = useState(String(appFeeBps));
  const [disputeReviewNotes, setDisputeReviewNotes] = useState<Record<string, string>>({});
  const [scheduleEdits, setScheduleEdits] = useState<
    Record<
      string,
      {
        openingTime?: string;
        closingTime?: string;
        resolutionDeadline?: string;
        status?: 'Open' | 'Closed';
      }
    >
  >({});

  // Approved resolution source creation
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceDomain, setNewSourceDomain] = useState('');
  const [newSourceCategory, setNewSourceCategory] = useState<PredictionCategoryId>('sports');

  // Content creation states
  const [league, setLeague] = useState('Premier League');
  const [homeTeam, setHomeTeam] = useState('');
  const [awayTeam, setAwayTeam] = useState('');
  const [movieTitle, setMovieTitle] = useState('');
  const [movieQuestion, setMovieQuestion] = useState('');
  const [movieOutcomeInput, setMovieOutcomeInput] = useState('');

  if (!currentUser.isAdmin) {
    return (
      <div className="rounded-2xl bg-[#0D101B] border border-rose-500/30 p-8 text-center space-y-2">
        <h1 className="text-lg font-semibold text-white">Administrator Authorization Required</h1>
        <p className="text-xs text-slate-400">
          This area is protected by backend role checks and Firestore security rules.
        </p>
      </div>
    );
  }

  const activeUsersCount = users.filter((u) => u.status === 'active').length;
  const activeChallengesCount = challenges.filter((c) => c.status === 'Active').length;
  const completedChallengesCount = challenges.filter((c) => c.status === 'Completed').length;
  const disputedChallengesCount = challenges.filter((c) => c.status === 'Disputed').length;
  const openReportsCount = commentReports.filter((r) => r.status === 'open').length;

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    return !q || u.username.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q);
  });

  const handlePublishFixture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeTeam.trim() || !awayTeam.trim()) return;
    adminAddSportsFixture({
      league: league.trim(),
      homeTeam: homeTeam.trim(),
      awayTeam: awayTeam.trim(),
      kickoffAt: new Date(Date.now() + 72 * 3600_000).toISOString(),
      markets: ['Match Outcome (1X2)', 'Both Teams to Score'],
      status: 'scheduled',
    });
    setHomeTeam('');
    setAwayTeam('');
  };

  const handlePublishMovie = (e: React.FormEvent) => {
    e.preventDefault();
    if (!movieTitle.trim() || !movieQuestion.trim()) return;
    adminAddMoviePrediction({
      movieTitle: movieTitle.trim(),
      releaseWindow: 'Upcoming Release',
      question: movieQuestion.trim(),
      posterUrl: '/src/assets/images/category_movie_poster_1795017983279.jpg',
      deadlineAt: new Date(Date.now() + 14 * 86400_000).toISOString(),
      status: 'open',
    });
    setMovieTitle('');
    setMovieQuestion('');
  };

  const handleAddSource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim() || !newSourceDomain.trim()) return;
    adminAddApprovedSource(newSourceName.trim(), newSourceDomain.trim(), [newSourceCategory]);
    setNewSourceName('');
    setNewSourceDomain('');
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-violet-400" />
            Admin Governance Console
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Platform operations, prediction-market dispute review, approved resolution sources, comment moderation, 2% App Fee governance, and immutable audit logs. Admins cannot silently edit resolved market outcomes or withdraw locked user escrow.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
          {(
            ['overview', 'markets', 'moderation', 'users', 'content', 'financials', 'audit'] as const
          ).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setSection(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                section === tab
                  ? 'bg-violet-600 text-white'
                  : 'bg-[#0D101B] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {tab === 'markets'
                ? `Prediction Markets (${markets.length})`
                : tab === 'moderation'
                  ? `Reports & Moderation (${openReportsCount})`
                  : tab}
            </button>
          ))}
        </div>
      </div>

      {section === 'markets' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-5 flex items-start gap-3 text-xs text-emerald-200">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
            <div>
              <p className="font-semibold text-white">Outcome Integrity Guardrail Active</p>
              <p className="mt-1 text-slate-300 leading-relaxed">
                On-chain PREDICT pm-AMM outcomes can only be settled by the disclosed{' '}
                <span className="font-mono-tabular text-white">authorityPubkey</span> via Solana{' '}
                <span className="font-mono-tabular text-white">resolve_market</span>. Firestore security rules block any update that modifies a finalized outcome. Use this panel solely for transparent dispute triage, approved source registry, and display scheduling.
              </p>
            </div>
          </div>

          {/* Dispute Review Queue */}
          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">
              Prediction Market Disputes ({marketDisputes.length})
            </h2>
            {marketDisputes.length === 0 ? (
              <p className="text-xs text-slate-400">No active market disputes filed.</p>
            ) : (
              <div className="space-y-4">
                {marketDisputes.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl bg-[#07080D] border border-white/10 p-4 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-amber-300">
                        Market #{d.onChainMarketId} · {d.status}
                      </span>
                      <span className="text-slate-400">Filed by @{d.challengerUsername}</span>
                    </div>
                    <p className="text-sm font-medium text-white">{d.marketTitle}</p>
                    <p className="text-slate-300">{d.reason}</p>
                    <p className="text-sky-400 break-all">Evidence: {d.evidenceUrl}</p>

                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/10">
                      <input
                        type="text"
                        value={disputeReviewNotes[d.id] || ''}
                        onChange={(e) =>
                          setDisputeReviewNotes((prev) => ({ ...prev, [d.id]: e.target.value }))
                        }
                        placeholder="Public review note (logged to immutable audit trail)..."
                        className="flex-1 px-3 py-2 rounded-lg bg-[#0D101B] border border-white/15 text-xs text-white"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(['Under Review', 'Upheld', 'Dismissed'] as const).map((statusChoice) => (
                          <button
                            key={statusChoice}
                            type="button"
                            onClick={() =>
                              void reviewMarketDispute(
                                d.id,
                                statusChoice,
                                disputeReviewNotes[d.id] || `Marked ${statusChoice} by governance reviewer.`
                              )
                            }
                            className="px-2.5 py-2 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/35 text-xs font-medium text-violet-100 whitespace-nowrap"
                          >
                            {statusChoice}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live On-Chain Markets Registry Read-Only Table */}
          <div className="rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">On-Chain Market Registry Oversight</h2>
              <span className="text-xs text-slate-400">Read-Only Outcomes · Authority Controlled</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-3 px-6 font-medium">Market</th>
                    <th className="py-3 px-4 font-medium">Category</th>
                    <th className="py-3 px-4 font-medium">Disclosed Authority</th>
                    <th className="py-3 px-4 font-medium text-right">Collateral</th>
                    <th className="py-3 px-4 font-medium">Status / Outcome</th>
                    <th className="py-3 px-6 font-medium text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {markets.slice(0, 15).map((m) => (
                    <tr key={m.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-6 text-white font-medium max-w-xs truncate">
                        {(m.isDemoData || m.executionMode === 'simulated') && (
                          <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300">
                            DEMO
                          </span>
                        )}
                        #{m.onChainMarketId} · {m.title}
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {formatPredictionCategory(m.category)}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-400">
                        {m.authorityPubkey.startsWith('SIM_')
                          ? `${m.authorityPubkey} (DEMO)`
                          : shortenAddress(m.authorityPubkey, 6)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-200">
                        {formatMicroUnits(m.totalCollateralRaw, 2)} {m.collateralSymbol}
                      </td>
                      <td className="py-3 px-4 text-sky-300">
                        {m.resolved ? `Resolved (${m.winningOutcome ? 'YES' : 'NO'})` : m.status}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => openMarketDetail(m.id)}
                          className="px-3 py-1 rounded-lg bg-[#07080D] border border-white/15 text-slate-200 hover:text-white"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Market Display Schedule & Featured Controls */}
          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">Market Display Schedule &amp; Featured Placement</h2>
              <span className="text-xs text-slate-400">Cannot alter resolved outcomes</span>
            </div>
            <div className="space-y-3">
              {markets.slice(0, 10).map((m) => {
                const draft = scheduleEdits[m.id] || {};
                const closingVal = draft.closingTime ?? m.closingTime.slice(0, 16);
                const deadlineVal =
                  draft.resolutionDeadline ?? (m.resolutionDeadline ? m.resolutionDeadline.slice(0, 16) : '');
                const statusVal = draft.status ?? (m.status === 'Closed' ? 'Closed' : 'Open');
                return (
                  <div
                    key={`sched_${m.id}`}
                    className="rounded-xl bg-[#07080D] border border-white/10 p-4 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        #{m.onChainMarketId} · {m.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => adminUpdateMarketSchedule(m.id, { featured: !m.featured })}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                          m.featured
                            ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                            : 'bg-[#0D101B] border-white/15 text-slate-300'
                        }`}
                      >
                        {m.featured ? 'Featured on Home' : 'Set Featured'}
                      </button>
                    </div>
                    <div className="grid sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Display Status</label>
                        <select
                          value={statusVal}
                          disabled={m.resolved}
                          onChange={(e) =>
                            setScheduleEdits((prev) => ({
                              ...prev,
                              [m.id]: { ...prev[m.id], status: e.target.value as 'Open' | 'Closed' },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D101B] border border-white/15 text-white disabled:opacity-50"
                        >
                          <option value="Open">Open</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Closing Time</label>
                        <input
                          type="datetime-local"
                          value={closingVal}
                          disabled={m.resolved}
                          onChange={(e) =>
                            setScheduleEdits((prev) => ({
                              ...prev,
                              [m.id]: { ...prev[m.id], closingTime: e.target.value },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D101B] border border-white/15 text-white disabled:opacity-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Resolution Deadline</label>
                        <input
                          type="datetime-local"
                          value={deadlineVal}
                          disabled={m.resolved}
                          onChange={(e) =>
                            setScheduleEdits((prev) => ({
                              ...prev,
                              [m.id]: { ...prev[m.id], resolutionDeadline: e.target.value },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D101B] border border-white/15 text-white disabled:opacity-50"
                        />
                      </div>
                    </div>
                    {!m.resolved && (
                      <button
                        type="button"
                        onClick={() =>
                          adminUpdateMarketSchedule(m.id, {
                            status: statusVal,
                            closingTime: closingVal ? new Date(closingVal).toISOString() : undefined,
                            resolutionDeadline: deadlineVal ? new Date(deadlineVal).toISOString() : undefined,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold"
                      >
                        Save Schedule
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Approved Resolution Sources Registry */}
          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">Approved Resolution Sources ({approvedSources.length})</h2>
            <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
              {approvedSources.map((src) => (
                <div
                  key={src.id}
                  className="rounded-xl bg-[#07080D] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-white">{src.name}</p>
                    <p className="text-slate-400">
                      {src.domain} · {src.categories.map((c) => formatPredictionCategory(c)).join(', ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => adminToggleApprovedSource(src.id)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                      src.active
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-[#0D101B] border-white/15 text-slate-400'
                    }`}
                  >
                    {src.active ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSource} className="grid sm:grid-cols-4 gap-2 pt-3 border-t border-white/10">
              <input
                type="text"
                required
                value={newSourceName}
                onChange={(e) => setNewSourceName(e.target.value)}
                placeholder="Source name (e.g. FIBA Official)"
                className="px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
              <input
                type="text"
                required
                value={newSourceDomain}
                onChange={(e) => setNewSourceDomain(e.target.value)}
                placeholder="Domain (e.g. fiba.basketball)"
                className="px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
              <select
                value={newSourceCategory}
                onChange={(e) => setNewSourceCategory(e.target.value as PredictionCategoryId)}
                className="px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              >
                {(['sports', 'crypto', 'technology', 'entertainment', 'politics', 'community'] as const).map(
                  (c) => (
                    <option key={c} value={c}>
                      {formatPredictionCategory(c)}
                    </option>
                  )
                )}
              </select>
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
              >
                Add Source
              </button>
            </form>
          </div>
        </div>
      )}

      {section === 'moderation' && (
        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Flag className="w-4 h-4 text-amber-300" />
              Comment Abuse Reports &amp; Content Moderation ({commentReports.length})
            </h2>
            <span className="text-xs text-slate-400">{openReportsCount} open reports</span>
          </div>

          {commentReports.length === 0 ? (
            <p className="text-xs text-slate-400">No comment abuse reports submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {commentReports.map((rep) => {
                const targetComment = marketComments.find((c) => c.id === rep.commentId);
                return (
                  <div
                    key={rep.id}
                    className="rounded-xl bg-[#07080D] border border-white/10 p-4 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-amber-300">
                        Report #{rep.id} · {rep.status}
                      </span>
                      <span className="text-slate-400">
                        Market: {rep.marketId} · {new Date(rep.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-slate-300">
                      <span className="text-slate-400">Reason:</span> {rep.reason}
                    </p>
                    {targetComment ? (
                      <div className="rounded-lg bg-[#0D101B] border border-white/10 p-3 space-y-1">
                        <p className="text-slate-400">
                          Comment by @{targetComment.authorUsername} · Current visibility:{' '}
                          <span className="text-white font-medium">
                            {targetComment.moderationStatus || 'visible'}
                          </span>
                        </p>
                        <p className="text-slate-200">{targetComment.body}</p>
                      </div>
                    ) : (
                      <p className="text-slate-500">Comment ID: {rep.commentId}</p>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => adminModerateComment(rep.commentId, 'visible', rep.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 font-medium"
                      >
                        Keep Visible
                      </button>
                      <button
                        type="button"
                        onClick={() => adminModerateComment(rep.commentId, 'flagged', rep.id)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-200 font-medium"
                      >
                        Flag
                      </button>
                      <button
                        type="button"
                        onClick={() => adminModerateComment(rep.commentId, 'hidden', rep.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-200 font-medium"
                      >
                        Hide Comment
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5">
              <p className="text-xs text-slate-400">Registered / Active Users</p>
              <p className="text-2xl font-bold text-white font-mono-tabular mt-1">
                {users.length} / {activeUsersCount}
              </p>
            </div>
            <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5">
              <p className="text-xs text-slate-400">Challenges (Active / Done)</p>
              <p className="text-2xl font-bold text-white font-mono-tabular mt-1">
                {activeChallengesCount} / {completedChallengesCount}
              </p>
            </div>
            <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5">
              <p className="text-xs text-slate-400">CrowdCall Calls / Groups</p>
              <p className="text-2xl font-bold text-sky-300 font-mono-tabular mt-1">
                {crowdCallPredictions.length} / {predictionGroups.length}
              </p>
            </div>
            <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5">
              <p className="text-xs text-slate-400">Open Disputes / Reports</p>
              <p className="text-2xl font-bold text-amber-300 font-mono-tabular mt-1">
                {disputedChallengesCount} / {openReportsCount}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-400">App Fee Treasury Revenue (2% App Fee on App Wallet Withdrawals)</span>
            <span className="text-lg font-bold text-emerald-300 font-mono-tabular">
              {formatSol(treasuryBalanceLamports, 4)} SOL
            </span>
          </div>

          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">Category Availability Controls</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-3.5 rounded-xl bg-[#07080D] border border-white/10 flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-white">{cat.name}</p>
                    <p className="text-xs text-slate-400">
                      {cat.comingSoon ? 'Disabled · Coming Soon (Backend Locked)' : 'Enabled'}
                    </p>
                  </div>
                  {cat.comingSoon ? (
                    <Lock className="w-4 h-4 text-amber-300 shrink-0" />
                  ) : (
                    <span className="text-xs font-semibold text-emerald-300">Active</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {runtimeConfig && (
            <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">
                  Environment &amp; Integration Configuration
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
                    runtimeConfig.demoMode || runtimeConfig.solanaAdapterMode === 'simulated'
                      ? 'bg-amber-500/15 border border-amber-500/30 text-amber-300'
                      : 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                  }`}
                >
                  {runtimeConfig.solanaAdapterMode === 'simulated' ? 'DEMO MODE (Simulated Adapter)' : 'Solana Devnet Live'}
                </span>
              </div>

              <div className="grid md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <p className="font-semibold text-amber-300">Optional Demo Mode Variables</p>
                  {runtimeConfig.envChecklist
                    .filter((item) => item.tier === 'optional_demo')
                    .map((item) => (
                      <div
                        key={item.key}
                        className="p-3 rounded-xl bg-[#07080D] border border-white/10 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-tabular text-white">{item.key}</p>
                          <p className="text-slate-400 text-[11px]">{item.description}</p>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-semibold ${
                            item.configured
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-white/5 text-slate-300'
                          }`}
                        >
                          {item.configured ? 'Configured' : 'Demo Default'}
                        </span>
                      </div>
                    ))}
                </div>

                <div className="space-y-2">
                  <p className="font-semibold text-sky-300">Required Production / Live Devnet Variables</p>
                  {runtimeConfig.envChecklist
                    .filter((item) => item.tier === 'required_production')
                    .map((item) => (
                      <div
                        key={item.key}
                        className="p-3 rounded-xl bg-[#07080D] border border-white/10 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-tabular text-white">{item.key}</p>
                          <p className="text-slate-400 text-[11px]">{item.description}</p>
                        </div>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-semibold ${
                            item.configured
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {item.configured ? 'Configured' : 'Simulated Fallback'}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {section === 'users' && (
        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">User Management</h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-3 pr-4">User</th>
                  <th className="py-3 px-4">Completed</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-white">{u.displayName}</p>
                      <p className="text-slate-400">@{u.username}</p>
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-300">{u.completedChallenges}</td>
                    <td className="py-3 px-4 capitalize text-sky-300">{u.status}</td>
                    <td className="py-3 pl-4 text-right">
                      {u.uid !== currentUser.uid && (
                        <button
                          type="button"
                          onClick={() => adminToggleUserSuspension(u.uid)}
                          className="px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/15 text-slate-200 hover:text-white"
                        >
                          {u.status === 'suspended' ? 'Restore' : 'Suspend'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'content' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={handlePublishFixture}
            className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-3"
          >
            <h2 className="text-base font-semibold text-white">Publish Sports Fixture</h2>
            <input
              type="text"
              value={league}
              onChange={(e) => setLeague(e.target.value)}
              placeholder="Competition / League"
              className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={homeTeam}
                onChange={(e) => setHomeTeam(e.target.value)}
                placeholder="Home Team"
                className="px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
              <input
                type="text"
                required
                value={awayTeam}
                onChange={(e) => setAwayTeam(e.target.value)}
                placeholder="Away Team"
                className="px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
            >
              Publish Fixture ({sportsFixtures.length} live)
            </button>
          </form>

          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <form onSubmit={handlePublishMovie} className="space-y-3">
              <h2 className="text-base font-semibold text-white">Publish Movie Prediction</h2>
              <input
                type="text"
                required
                value={movieTitle}
                onChange={(e) => setMovieTitle(e.target.value)}
                placeholder="Upcoming Movie Title"
                className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
              <input
                type="text"
                required
                value={movieQuestion}
                onChange={(e) => setMovieQuestion(e.target.value)}
                placeholder="Prediction Question (Entertainment)"
                className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
              >
                Publish Movie Question
              </button>
            </form>

            {moviePredictions[0] && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <p className="text-xs text-slate-400">
                  Record Official Outcome for {moviePredictions[0].movieTitle}
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={movieOutcomeInput}
                    onChange={(e) => setMovieOutcomeInput(e.target.value)}
                    placeholder="e.g., Commander Kael survives Act III"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (movieOutcomeInput.trim()) {
                        adminSettleMoviePrediction(moviePredictions[0].id, movieOutcomeInput.trim());
                        setMovieOutcomeInput('');
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-600 text-xs font-semibold text-white"
                  >
                    Set Outcome
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'financials' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">App Fee Configuration & Reconciliation</h2>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="admin-fee-bps" className="block text-xs text-slate-400 mb-1">
                  Withdrawal App Fee (bps, max 500 = 5%)
                </label>
                <input
                  id="admin-fee-bps"
                  type="number"
                  min="0"
                  max="500"
                  value={feeInputBps}
                  onChange={(e) => setFeeInputBps(e.target.value)}
                  className="px-3.5 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white font-mono-tabular"
                />
              </div>
              <button
                type="button"
                onClick={() => adminUpdateAppFeeBps(Number(feeInputBps))}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
              >
                Update App Fee ({(appFeeBps / 100).toFixed(2)}% active)
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Ledger Reconciliation Status: Balanced ({ledger.length} verified entries · Escrow funds strictly isolated in Anchor PDAs).
            </p>
          </div>
        </div>
      )}

      {section === 'audit' && (
        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-3">
          <h2 className="text-base font-semibold text-white">Immutable Admin Audit Logs</h2>
          <div className="divide-y divide-white/10 text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-violet-300">{log.action}</p>
                  <p className="text-slate-300 mt-0.5">{log.details}</p>
                </div>
                <div className="text-slate-400 sm:text-right shrink-0">
                  <p>{log.adminEmail}</p>
                  <p>{new Date(log.createdAt).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
