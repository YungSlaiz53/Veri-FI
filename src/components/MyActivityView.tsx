import { useState } from 'react';
import { Activity, CheckCircle2, Compass, Sparkles, Swords } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import type { Challenge } from '../types/verifi';
import { formatCategoryLabel, formatSol } from '../utils/escrowLogic';
import { formatMicroUnits, formatPredictionCategory } from '../utils/pmAmmMath';
import { getResolvedMarketOutcomeSide } from '../utils/reputationMath';
import { ChallengeDetailModal } from './ChallengeDetailModal';

export function MyActivityView() {
  const {
    currentUser,
    crowdCallPredictions,
    markets,
    marketTrades,
    challenges,
    userStatsByUid,
    openMarketDetail,
    setActiveTab,
  } = useVeriFi();

  const [selectedChallenge, setSelectedChallenge] = useState<Challenge | null>(null);
  const myStats = userStatsByUid[currentUser.uid];
  const myCalls = crowdCallPredictions.filter((p) => p.userId === currentUser.uid);
  const myTrades = marketTrades.filter((t) => t.traderUid === currentUser.uid);
  const myChallenges = challenges.filter(
    (c) =>
      c.creatorId === currentUser.uid ||
      c.opponentId === currentUser.uid ||
      c.invitedUid === currentUser.uid
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-sky-400" />
            My Activity &amp; History
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Unified log of your CrowdCall predictions, pm-AMM market positions, and Challenge Someone matches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('crowdcall')}
            className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Open CrowdCall
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('challenge_arena')}
            className="px-3.5 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5"
          >
            <Swords className="w-3.5 h-3.5 text-violet-400" />
            Challenge Someone
          </button>
        </div>
      </div>

      {/* Accuracy & Participation Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
          <p className="text-xs text-slate-400">CrowdCall Accuracy</p>
          <p className="text-2xl font-bold text-emerald-300 font-mono-tabular">
            {myStats?.accuracyPct !== null && myStats?.accuracyPct !== undefined
              ? `${myStats.accuracyPct}%`
              : '—'}
          </p>
          <p className="text-xs text-slate-400 font-mono-tabular">
            {myStats ? `${myStats.correctPredictions}/${myStats.resolvedPredictions} resolved` : '0 resolved'}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
          <p className="text-xs text-slate-400">Total CrowdCalls</p>
          <p className="text-2xl font-bold text-white font-mono-tabular">{myCalls.length}</p>
          <p className="text-xs text-slate-400">
            {myStats?.pendingPredictions ?? 0} awaiting resolution
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
          <p className="text-xs text-slate-400">Challenge Record</p>
          <p className="text-2xl font-bold text-violet-300 font-mono-tabular">
            {currentUser.wins}W / {currentUser.losses}L
          </p>
          <p className="text-xs text-slate-400">
            {myChallenges.length} active or past challenges
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
          <p className="text-xs text-slate-400">Devnet pm-AMM Trades</p>
          <p className="text-2xl font-bold text-sky-300 font-mono-tabular">{myTrades.length}</p>
          <p className="text-xs text-slate-400">On-chain confirmed txs</p>
        </div>
      </div>

      {/* CrowdCall Prediction History */}
      <section className="rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Your CrowdCall Predictions</h2>
          <span className="text-xs text-slate-400 font-mono-tabular">{myCalls.length} locked</span>
        </div>
        {myCalls.length === 0 ? (
          <div className="p-6 text-xs text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>You have not locked any CrowdCall predictions yet.</span>
            <button
              type="button"
              onClick={() => setActiveTab('crowdcall')}
              className="px-3.5 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white self-start"
            >
              Make Your First CrowdCall
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {myCalls.map((call) => {
              const m = markets.find((mk) => mk.id === call.marketId);
              const resolvedSide = m ? getResolvedMarketOutcomeSide(m) : null;
              const isCorrect = resolvedSide ? call.originalSide === resolvedSide : null;
              return (
                <div
                  key={call.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <p className="text-slate-400">
                      {formatPredictionCategory(call.marketCategory)} · Locked{' '}
                      {new Date(call.createdAt).toLocaleString()}
                      {call.versions.length > 1 && ` · ${call.versions.length} versions`}
                    </p>
                    <p className="text-sm font-semibold text-white">{call.marketTitle}</p>
                    <p className="text-slate-300 font-mono-tabular">
                      Original Call:{' '}
                      <span
                        className={
                          call.originalSide === 'YES'
                            ? 'text-emerald-300 font-semibold'
                            : 'text-rose-300 font-semibold'
                        }
                      >
                        {call.originalSide} ({call.originalConfidence}%)
                      </span>
                      {resolvedSide && (
                        <span className={isCorrect ? ' text-emerald-300' : ' text-rose-300'}>
                          {' '}
                          · Outcome {resolvedSide} ({isCorrect ? 'Correct' : 'Missed'})
                        </span>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openMarketDetail(call.marketId, 'crowdcall')}
                    className="px-3.5 py-2 rounded-xl bg-[#07080D] border border-white/15 text-slate-200 hover:text-white shrink-0 self-start sm:self-center"
                  >
                    Open CrowdCall
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Challenge Someone Activity */}
      <section className="rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Your P2P Challenges</h2>
          <span className="text-xs text-slate-400 font-mono-tabular">
            {myChallenges.length} challenges
          </span>
        </div>
        {myChallenges.length === 0 ? (
          <div className="p-6 text-xs text-slate-400">
            No personal challenges yet. Challenge a friend or accept an incoming invite in Challenge Someone.
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {myChallenges.map((ch) => (
              <div
                key={ch.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <p className="text-slate-400">
                    {formatCategoryLabel(ch.category)} ·{' '}
                    <span className="text-sky-300 font-semibold">{ch.status}</span> ·{' '}
                    {ch.hasDeadline === false
                      ? 'No fixed deadline'
                      : `Due ${new Date(ch.expiresAt).toLocaleDateString()}`}
                  </p>
                  <p className="text-sm font-semibold text-white">{ch.title}</p>
                  <p className="text-slate-300 font-mono-tabular">
                    Stake: {formatSol(ch.stakeLamports, 2)} SOL · Creator @{ch.creatorUsername}
                    {ch.opponentUsername
                      ? ` vs @${ch.opponentUsername}`
                      : ch.invitedUsername
                      ? ` → Invited @${ch.invitedUsername}`
                      : ' (Open Lobby)'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedChallenge(ch)}
                  className="px-3.5 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/35 text-violet-100 font-semibold shrink-0 self-start sm:self-center"
                >
                  {ch.status === 'Awaiting Acceptance' && ch.invitedUid === currentUser.uid
                    ? 'Accept / Decline'
                    : 'Inspect Challenge'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* pm-AMM Trades */}
      {myTrades.length > 0 && (
        <section className="rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden">
          <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Recent Devnet pm-AMM Trades
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('portfolio')}
              className="text-xs text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
            >
              <Compass className="w-3.5 h-3.5" />
              Full Portfolio
            </button>
          </div>
          <div className="divide-y divide-white/10">
            {myTrades.slice(0, 6).map((t) => (
              <div
                key={t.id}
                className="p-4 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">{t.marketTitle}</p>
                  <p className="text-slate-400 uppercase">{t.action.replace('_', ' ')}</p>
                </div>
                <span className="font-mono-tabular text-sky-300 shrink-0">
                  {formatMicroUnits(t.collateralAmountRaw, 2)} USDC
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <ChallengeDetailModal
        challenge={selectedChallenge}
        onClose={() => setSelectedChallenge(null)}
      />
    </div>
  );
}
