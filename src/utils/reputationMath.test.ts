import test from 'node:test';
import assert from 'node:assert/strict';
import { computeUserPredictionStats, rankLeaderboardEntries } from './reputationMath';
import type { CrowdCallPrediction, PredictionMarket, UserProfile } from '../types/verifi';

function makeMarket(
  id: string,
  category: PredictionMarket['category'],
  resolved: boolean,
  winningOutcome: boolean | null
): PredictionMarket {
  return {
    id,
    onChainMarketId: 1,
    marketPda: 'pda',
    yesMint: 'yes',
    noMint: 'no',
    collateralMint: 'usdc',
    collateralSymbol: 'USDC',
    collateralDecimals: 6,
    authorityPubkey: 'auth',
    title: `Market ${id}`,
    description: 'desc',
    category,
    closingTime: '2026-02-01T00:00:00.000Z',
    resolutionTimeUnix: 1770000000,
    resolutionRules: 'rules',
    evidenceSource: 'https://example.com',
    resolverRole: 'designated_oracle_verifier',
    resolverDisclosure: 'disclosed',
    disputeWindowHours: 24,
    status: resolved ? 'Resolved' : 'Open',
    resolved,
    winningOutcome,
    hasPool: true,
    isDynamic: true,
    feeBps: 50,
    yesReserveRaw: 1000,
    noReserveRaw: 1000,
    totalCollateralRaw: 2000,
    liquidityParamRaw: '1000',
    initialLiquidityRaw: '1000',
    creationTimeUnix: 1760000000,
    yesProbability: 0.5,
    noProbability: 0.5,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-02-02T00:00:00.000Z',
    onChainSynced: true,
  };
}

function makeCall(
  id: string,
  uid: string,
  marketId: string,
  category: PredictionMarket['category'],
  originalSide: 'YES' | 'NO',
  currentSide: 'YES' | 'NO',
  confidence = 75
): CrowdCallPrediction {
  return {
    id,
    marketId,
    marketTitle: `Market ${marketId}`,
    marketCategory: category,
    userId: uid,
    username: uid,
    userAvatarUrl: '',
    originalSide,
    originalConfidence: confidence,
    currentSide,
    currentConfidence: confidence,
    visibility: 'public',
    versions: [],
    createdAt: '2026-01-05T00:00:00.000Z',
    updatedAt: '2026-01-06T00:00:00.000Z',
  };
}

test('computeUserPredictionStats grades strictly by immutable originalSide and ignores Challenge Arena W/L', () => {
  const markets = [
    makeMarket('m1', 'sports', true, true),
    makeMarket('m2', 'sports', true, false),
    makeMarket('m3', 'crypto', true, true),
    makeMarket('m4', 'crypto', false, null),
  ];

  // Even though currentSide on m2 flipped to NO later, originalSide was YES so m2 is scored incorrect.
  const calls = [
    makeCall('c1', 'u1', 'm1', 'sports', 'YES', 'YES', 80),
    makeCall('c2', 'u1', 'm2', 'sports', 'YES', 'NO', 60),
    makeCall('c3', 'u1', 'm3', 'crypto', 'YES', 'YES', 90),
    makeCall('c4', 'u1', 'm4', 'crypto', 'NO', 'NO', 70),
  ];

  const stats = computeUserPredictionStats({ uid: 'u1', predictions: calls, markets });
  assert.equal(stats.totalPredictions, 4);
  assert.equal(stats.resolvedPredictions, 3);
  assert.equal(stats.pendingPredictions, 1);
  assert.equal(stats.correctPredictions, 2);
  assert.equal(stats.incorrectPredictions, 1);
  assert.equal(stats.accuracyPct, 66.7);
  assert.equal(stats.meetsMinSample, true);
  assert.equal(stats.timeline.length, 3);
});

test('leaderboard ranks CrowdCall accuracy separately from Challenge Arena wins and prioritizes min sample size', () => {
  const markets = [
    makeMarket('m1', 'sports', true, true),
    makeMarket('m2', 'sports', true, true),
    makeMarket('m3', 'crypto', true, false),
  ];

  const users: UserProfile[] = [
    {
      uid: 'u_low_sample',
      username: 'lucky_one',
      displayName: 'Lucky',
      bio: '',
      avatarUrl: '',
      showStats: true,
      completedChallenges: 20,
      wins: 18,
      losses: 2,
      referralCode: 'R1',
      referralPoints: 0,
      status: 'active',
      isOnline: true,
      joinedAt: '2026-01-01',
      ageVerified: true,
      jurisdictionCode: 'US',
      dailyStakeLimitSol: 10,
      blockedUserIds: [],
      followingIds: [],
      notificationsEnabled: true,
    },
    {
      uid: 'u_qualified',
      username: 'sharp_predictor',
      displayName: 'Sharp',
      bio: '',
      avatarUrl: '',
      showStats: true,
      completedChallenges: 1,
      wins: 0,
      losses: 1,
      referralCode: 'R2',
      referralPoints: 0,
      status: 'active',
      isOnline: true,
      joinedAt: '2026-01-01',
      ageVerified: true,
      jurisdictionCode: 'US',
      dailyStakeLimitSol: 10,
      blockedUserIds: [],
      followingIds: [],
      notificationsEnabled: true,
    },
  ];

  const calls = [
    // lucky_one has 1/1 (100% but below min sample 3)
    makeCall('c_lucky', 'u_low_sample', 'm1', 'sports', 'YES', 'YES'),
    // sharp_predictor has 3/3 (100% and meets min sample 3)
    makeCall('c_s1', 'u_qualified', 'm1', 'sports', 'YES', 'YES'),
    makeCall('c_s2', 'u_qualified', 'm2', 'sports', 'YES', 'YES'),
    makeCall('c_s3', 'u_qualified', 'm3', 'crypto', 'NO', 'NO'),
  ];

  const accuracyRank = rankLeaderboardEntries({
    tab: 'accuracy',
    users,
    predictions: calls,
    markets,
    comments: [],
  });
  assert.equal(accuracyRank[0].user.uid, 'u_qualified');

  const challengeRank = rankLeaderboardEntries({
    tab: 'challenges',
    users,
    predictions: calls,
    markets,
    comments: [],
  });
  assert.equal(challengeRank[0].user.uid, 'u_low_sample');
});
