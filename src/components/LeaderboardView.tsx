import { MessageSquare, Trophy, UserCheck, UserPlus } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import { formatMicroUnits } from '../utils/pmAmmMath';

export function LeaderboardView() {
  const {
    users,
    currentUser,
    marketTrades,
    toggleFollowUser,
    startConversationWith,
    setActiveTab,
  } = useVeriFi();

  // Compute verified session trade stats per user UID
  const tradeStatsByUid: Record<string, { trades: number; volumeMicro: number }> = {};
  marketTrades.forEach((t) => {
    if (!tradeStatsByUid[t.traderUid]) {
      tradeStatsByUid[t.traderUid] = { trades: 0, volumeMicro: 0 };
    }
    tradeStatsByUid[t.traderUid].trades += 1;
    tradeStatsByUid[t.traderUid].volumeMicro += t.collateralAmountRaw;
  });

  const rankedUsers = [...users]
    .filter((u) => u.status === 'active')
    .sort((a, b) => {
      const aVol = tradeStatsByUid[a.uid]?.volumeMicro || 0;
      const bVol = tradeStatsByUid[b.uid]?.volumeMicro || 0;
      if (bVol !== aVol) return bVol - aVol;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.completedChallenges - a.completedChallenges;
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
          <Trophy className="w-6 h-6 text-amber-400" />
          Predictors &amp; Challengers Leaderboard
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Transparent rankings derived exclusively from verified Solana Devnet pm-AMM session trades and recorded P2P Challenge Arena outcomes.
        </p>
      </div>

      <div className="rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="py-3.5 px-6 font-medium">Rank</th>
                <th className="py-3.5 px-4 font-medium">Predictor</th>
                <th className="py-3.5 px-4 font-medium text-right">pm-AMM Trades</th>
                <th className="py-3.5 px-4 font-medium text-right">Devnet Volume</th>
                <th className="py-3.5 px-4 font-medium text-right">Arena Record</th>
                <th className="py-3.5 px-4 font-medium text-right">Win Rate</th>
                <th className="py-3.5 px-6 font-medium text-right">Connect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rankedUsers.map((u, idx) => {
                const stats = tradeStatsByUid[u.uid] || { trades: 0, volumeMicro: 0 };
                const totalDecisions = u.wins + u.losses;
                const winRate =
                  u.showStats && totalDecisions > 0
                    ? `${Math.round((u.wins / totalDecisions) * 100)}%`
                    : '—';
                const primaryLabel = u.nickname?.trim() || u.displayName;
                const isSelf = u.uid === currentUser.uid;
                const isFollowing = currentUser.followingIds.includes(u.uid);

                return (
                  <tr key={u.uid} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 px-6 font-mono-tabular font-bold text-slate-300">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={u.avatarUrl}
                          alt={primaryLabel}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-xl object-cover shrink-0"
                        />
                        <div>
                          <p className="font-semibold text-white">
                            {primaryLabel}
                            {isSelf && <span className="text-sky-400"> (You)</span>}
                          </p>
                          <p className="text-slate-400">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-200">
                      {stats.trades}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-sky-300">
                      {formatMicroUnits(stats.volumeMicro, 2)} USDC
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-200">
                      {u.showStats ? `${u.wins}W / ${u.losses}L` : 'Private'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-emerald-300 font-semibold">
                      {winRate}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {!isSelf && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void toggleFollowUser(u.uid)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 ${
                              isFollowing
                                ? 'bg-sky-500/15 border border-sky-400/40 text-sky-300'
                                : 'bg-[#07080D] border border-white/15 text-slate-200 hover:text-white'
                            }`}
                          >
                            {isFollowing ? (
                              <UserCheck className="w-3.5 h-3.5" />
                            ) : (
                              <UserPlus className="w-3.5 h-3.5" />
                            )}
                            {isFollowing ? 'Following' : 'Follow'}
                          </button>
                          <button
                            type="button"
                            aria-label={`Message ${primaryLabel}`}
                            onClick={() => {
                              startConversationWith(u.uid);
                              setActiveTab('messages');
                            }}
                            className="p-1.5 rounded-lg bg-[#07080D] border border-white/15 text-slate-300 hover:text-white"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
