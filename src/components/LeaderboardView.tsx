import { useMemo, useState } from 'react';
import { MessageSquare, Trophy, UserCheck, UserPlus } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import type { LeaderboardTabId } from '../types/verifi';
import { MIN_LEADERBOARD_RESOLVED_SAMPLE, rankLeaderboardEntries } from '../utils/reputationMath';

const LEADERBOARD_TABS: Array<{ id: LeaderboardTabId; label: string; subtitle: string }> = [
  {
    id: 'accuracy',
    label: 'Best Prediction Accuracy',
    subtitle: `Ranked strictly by verified CrowdCall outcomes (min ${MIN_LEADERBOARD_RESOLVED_SAMPLE} resolved predictions for full qualification).`,
  },
  {
    id: 'sports',
    label: 'Best Sports Predictors',
    subtitle: 'Accuracy across resolved Sports CrowdCall prediction markets.',
  },
  {
    id: 'analysts',
    label: 'Best Market Analysts',
    subtitle: 'Weighted blend of CrowdCall accuracy, resolved sample depth, and total independent predictions.',
  },
  {
    id: 'challenges',
    label: 'Most Successful Challenge Participants',
    subtitle: 'Direct P2P Challenge Someone wins & win rate — kept strictly separate from prediction accuracy.',
  },
  {
    id: 'contributors',
    label: 'Community Contributors',
    subtitle: 'Active discussion contributors, thoughtful prediction rationales, and community participation.',
  },
];

export function LeaderboardView() {
  const {
    users,
    currentUser,
    markets,
    crowdCallPredictions,
    marketComments,
    toggleFollowUser,
    startConversationWith,
    setActiveTab,
  } = useVeriFi();

  const [activeBoard, setActiveBoard] = useState<LeaderboardTabId>('accuracy');

  const allUsers = useMemo(() => {
    const map = new Map(users.map((u) => [u.uid, u]));
    if (!map.has(currentUser.uid)) map.set(currentUser.uid, currentUser);
    return Array.from(map.values());
  }, [users, currentUser]);

  const rankedEntries = useMemo(
    () =>
      rankLeaderboardEntries({
        tab: activeBoard,
        users: allUsers,
        predictions: crowdCallPredictions,
        markets,
        comments: marketComments,
      }),
    [activeBoard, allUsers, crowdCallPredictions, markets, marketComments]
  );

  const tabMeta = LEADERBOARD_TABS.find((t) => t.id === activeBoard)!;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-amber-400" />
            Reputation &amp; Accuracy Leaderboards
          </h1>
          <p className="text-xs text-slate-400 mt-1">{tabMeta.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {LEADERBOARD_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveBoard(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                activeBoard === t.id
                  ? 'bg-violet-600 text-white'
                  : 'bg-[#0D101B] border border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="py-3.5 px-6 font-medium">Rank</th>
                <th className="py-3.5 px-4 font-medium">Predictor</th>
                {activeBoard === 'challenges' ? (
                  <>
                    <th className="py-3.5 px-4 font-medium text-right">Challenge Record</th>
                    <th className="py-3.5 px-4 font-medium text-right">Completed</th>
                    <th className="py-3.5 px-4 font-medium text-right">Challenge Win %</th>
                  </>
                ) : activeBoard === 'sports' ? (
                  <>
                    <th className="py-3.5 px-4 font-medium text-right">Sports Resolved</th>
                    <th className="py-3.5 px-4 font-medium text-right">Sports Accuracy</th>
                    <th className="py-3.5 px-4 font-medium text-right">Overall Calls</th>
                  </>
                ) : activeBoard === 'contributors' ? (
                  <>
                    <th className="py-3.5 px-4 font-medium text-right">Contributor Score</th>
                    <th className="py-3.5 px-4 font-medium text-right">Total CrowdCalls</th>
                    <th className="py-3.5 px-4 font-medium text-right">Accuracy</th>
                  </>
                ) : (
                  <>
                    <th className="py-3.5 px-4 font-medium text-right">Resolved Sample</th>
                    <th className="py-3.5 px-4 font-medium text-right">CrowdCall Accuracy</th>
                    <th className="py-3.5 px-4 font-medium text-right">Avg Confidence</th>
                  </>
                )}
                <th className="py-3.5 px-6 font-medium text-right">Connect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {rankedEntries.map((entry, idx) => {
                const { user: u, stats } = entry;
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

                    {activeBoard === 'challenges' ? (
                      <>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-200">
                          {u.showStats || isSelf ? `${u.wins}W / ${u.losses}L` : 'Private'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-300">
                          {u.completedChallenges}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-violet-300 font-semibold">
                          {u.showStats || isSelf ? `${entry.challengeWinRatePct}%` : '—'}
                        </td>
                      </>
                    ) : activeBoard === 'sports' ? (
                      <>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-200">
                          {entry.categoryCorrectCount}/{entry.categoryResolvedCount}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-emerald-300 font-semibold">
                          {entry.categoryAccuracyPct !== null ? `${entry.categoryAccuracyPct}%` : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-300">
                          {stats.totalPredictions}
                        </td>
                      </>
                    ) : activeBoard === 'contributors' ? (
                      <>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-sky-300 font-semibold">
                          {stats.contributorScore} pts
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-200">
                          {stats.totalPredictions}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-emerald-300">
                          {stats.accuracyPct !== null
                            ? `${stats.accuracyPct}% (${stats.correctPredictions}/${stats.resolvedPredictions})`
                            : '—'}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-200">
                          {stats.correctPredictions}/{stats.resolvedPredictions}
                          {!stats.meetsMinSample && (
                            <span className="text-[11px] text-amber-300 ml-1">
                              (Sample &lt; {MIN_LEADERBOARD_RESOLVED_SAMPLE})
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-emerald-300 font-semibold">
                          {stats.accuracyPct !== null ? `${stats.accuracyPct}%` : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-sky-300">
                          {stats.totalPredictions > 0 ? `${stats.avgConfidencePct}%` : '—'}
                        </td>
                      </>
                    )}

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
