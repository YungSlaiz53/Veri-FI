import type {
  CrowdCallPrediction,
  CrowdCallSide,
  LeaderboardTabId,
  MarketComment,
  PredictionCategoryId,
  PredictionMarket,
  UserPredictionCategoryStat,
  UserPredictionStats,
  UserPredictionTimelinePoint,
  UserProfile,
} from '../types/verifi';
import { PREDICTION_CATEGORIES } from './pmAmmMath';

export const MIN_LEADERBOARD_RESOLVED_SAMPLE = 3;

export function getResolvedMarketOutcomeSide(
  market: Pick<PredictionMarket, 'resolved' | 'winningOutcome'>
): CrowdCallSide | null {
  if (!market.resolved || market.winningOutcome === null) return null;
  return market.winningOutcome ? 'YES' : 'NO';
}

/**
 * Computes CrowdCall prediction accuracy metrics strictly from immutable original calls.
 * Challenge Arena W/L is intentionally NEVER mixed into prediction accuracy.
 */
export function computeUserPredictionStats(params: {
  uid: string;
  predictions: CrowdCallPrediction[];
  markets: PredictionMarket[];
  comments?: MarketComment[];
}): UserPredictionStats {
  const { uid, predictions, markets, comments = [] } = params;
  const marketsById = new Map(markets.map((m) => [m.id, m]));
  const userCalls = predictions
    .filter((p) => p.userId === uid)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  let resolvedPredictions = 0;
  let correctPredictions = 0;
  let incorrectPredictions = 0;
  let confidenceSum = 0;

  const categoryBuckets = new Map<
    PredictionCategoryId,
    { total: number; resolved: number; correct: number; incorrect: number }
  >();
  for (const cat of PREDICTION_CATEGORIES) {
    categoryBuckets.set(cat.id, { total: 0, resolved: 0, correct: 0, incorrect: 0 });
  }

  const timeline: UserPredictionTimelinePoint[] = [];

  for (const call of userCalls) {
    confidenceSum += call.originalConfidence;
    const market = marketsById.get(call.marketId);
    const catId = market?.category ?? call.marketCategory;
    const bucket = categoryBuckets.get(catId) ?? {
      total: 0,
      resolved: 0,
      correct: 0,
      incorrect: 0,
    };
    bucket.total += 1;

    const outcome = market ? getResolvedMarketOutcomeSide(market) : null;
    if (outcome) {
      resolvedPredictions += 1;
      bucket.resolved += 1;
      const isCorrect = call.originalSide === outcome;
      if (isCorrect) {
        correctPredictions += 1;
        bucket.correct += 1;
      } else {
        incorrectPredictions += 1;
        bucket.incorrect += 1;
      }
      const cumulativeAccuracyPct =
        Math.round((correctPredictions / resolvedPredictions) * 1000) / 10;
      timeline.push({
        marketId: call.marketId,
        marketTitle: market?.title ?? call.marketTitle,
        category: catId,
        side: call.originalSide,
        confidence: call.originalConfidence,
        outcome,
        isCorrect,
        resolvedAt: market?.updatedAt ?? call.updatedAt,
        cumulativeAccuracyPct,
      });
    }
    categoryBuckets.set(catId, bucket);
  }

  const totalPredictions = userCalls.length;
  const pendingPredictions = totalPredictions - resolvedPredictions;
  const accuracyPct =
    resolvedPredictions > 0
      ? Math.round((correctPredictions / resolvedPredictions) * 1000) / 10
      : null;
  const avgConfidencePct =
    totalPredictions > 0 ? Math.round((confidenceSum / totalPredictions) * 10) / 10 : 0;

  const categoryBreakdown: UserPredictionCategoryStat[] = [];
  for (const [category, counts] of categoryBuckets.entries()) {
    categoryBreakdown.push({
      category,
      total: counts.total,
      resolved: counts.resolved,
      correct: counts.correct,
      incorrect: counts.incorrect,
      accuracyPct:
        counts.resolved > 0
          ? Math.round((counts.correct / counts.resolved) * 1000) / 10
          : null,
    });
  }

  const userComments = comments.filter(
    (c) => c.authorUid === uid && c.moderationStatus !== 'hidden'
  );
  const thoughtfulRationales = userCalls.filter(
    (c) => Boolean(c.rationale && c.rationale.trim().length >= 20)
  ).length;
  const contributorScore =
    userComments.length * 10 + thoughtfulRationales * 15 + totalPredictions * 5;

  return {
    uid,
    totalPredictions,
    resolvedPredictions,
    pendingPredictions,
    correctPredictions,
    incorrectPredictions,
    accuracyPct,
    avgConfidencePct,
    meetsMinSample: resolvedPredictions >= MIN_LEADERBOARD_RESOLVED_SAMPLE,
    categoryBreakdown,
    timeline,
    contributorScore,
  };
}

export interface LeaderboardEntry {
  user: UserProfile;
  stats: UserPredictionStats;
  challengeWinRatePct: number;
  categoryAccuracyPct: number | null;
  categoryResolvedCount: number;
  categoryCorrectCount: number;
}

export function rankLeaderboardEntries(params: {
  tab: LeaderboardTabId;
  users: UserProfile[];
  predictions: CrowdCallPrediction[];
  markets: PredictionMarket[];
  comments: MarketComment[];
}): LeaderboardEntry[] {
  const { tab, users, predictions, markets, comments } = params;

  const entries: LeaderboardEntry[] = users
    .filter((u) => !u.isAdmin && u.status === 'active')
    .map((user) => {
      const stats = computeUserPredictionStats({
        uid: user.uid,
        predictions,
        markets,
        comments,
      });
      const totalChallenges = user.wins + user.losses;
      const challengeWinRatePct =
        totalChallenges > 0 ? Math.round((user.wins / totalChallenges) * 1000) / 10 : 0;
      const sportsStat = stats.categoryBreakdown.find((c) => c.category === 'sports');

      return {
        user,
        stats,
        challengeWinRatePct,
        categoryAccuracyPct: sportsStat?.accuracyPct ?? null,
        categoryResolvedCount: sportsStat?.resolved ?? 0,
        categoryCorrectCount: sportsStat?.correct ?? 0,
      };
    });

  switch (tab) {
    case 'accuracy':
      return entries.sort((a, b) => {
        if (a.stats.meetsMinSample !== b.stats.meetsMinSample) {
          return a.stats.meetsMinSample ? -1 : 1;
        }
        const accDiff = (b.stats.accuracyPct ?? -1) - (a.stats.accuracyPct ?? -1);
        if (accDiff !== 0) return accDiff;
        if (b.stats.resolvedPredictions !== a.stats.resolvedPredictions) {
          return b.stats.resolvedPredictions - a.stats.resolvedPredictions;
        }
        return b.stats.totalPredictions - a.stats.totalPredictions;
      });

    case 'sports':
      return entries.sort((a, b) => {
        const aQual = a.categoryResolvedCount >= 2;
        const bQual = b.categoryResolvedCount >= 2;
        if (aQual !== bQual) return aQual ? -1 : 1;
        const accDiff = (b.categoryAccuracyPct ?? -1) - (a.categoryAccuracyPct ?? -1);
        if (accDiff !== 0) return accDiff;
        return b.categoryResolvedCount - a.categoryResolvedCount;
      });

    case 'analysts':
      return entries.sort((a, b) => {
        const scoreA =
          (a.stats.accuracyPct ?? 0) * 0.6 +
          a.stats.resolvedPredictions * 5 +
          a.stats.totalPredictions * 2;
        const scoreB =
          (b.stats.accuracyPct ?? 0) * 0.6 +
          b.stats.resolvedPredictions * 5 +
          b.stats.totalPredictions * 2;
        return scoreB - scoreA;
      });

    case 'challenges':
      return entries.sort((a, b) => {
        if (b.user.wins !== a.user.wins) return b.user.wins - a.user.wins;
        if (b.challengeWinRatePct !== a.challengeWinRatePct) {
          return b.challengeWinRatePct - a.challengeWinRatePct;
        }
        return b.user.completedChallenges - a.user.completedChallenges;
      });

    case 'contributors':
      return entries.sort((a, b) => {
        if (b.stats.contributorScore !== a.stats.contributorScore) {
          return b.stats.contributorScore - a.stats.contributorScore;
        }
        return b.user.followingIds.length - a.user.followingIds.length;
      });
  }
}
