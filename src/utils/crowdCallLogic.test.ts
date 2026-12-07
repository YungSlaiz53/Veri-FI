import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendPredictionVersion,
  canRevealConsensus,
  computeCrowdConsensus,
  validateCrowdCallInput,
} from './crowdCallLogic';
import type { CrowdCallPrediction, PredictionGroup, PredictionMarket } from '../types/verifi';

const openMarket: Pick<
  PredictionMarket,
  'id' | 'status' | 'resolved' | 'closingTime' | 'openingTime' | 'yesProbability'
> = {
  id: 'pm_test_1',
  status: 'Open',
  resolved: false,
  openingTime: new Date(Date.now() - 3600_000).toISOString(),
  closingTime: new Date(Date.now() + 3600_000).toISOString(),
  yesProbability: 0.62,
};

const privateGroup: PredictionGroup = {
  id: 'grp_priv',
  name: 'Alpha Desk',
  description: 'Private desk',
  category: 'crypto',
  privacy: 'private',
  inviteCode: 'ALPHA-123',
  ownerUid: 'u_owner',
  ownerUsername: 'owner',
  memberUids: ['u_owner', 'u_member'],
  memberCount: 2,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

test('CrowdCall consensus stays hidden until viewer submits a call or market resolves', () => {
  const calls: CrowdCallPrediction[] = [
    {
      id: 'c1',
      marketId: 'pm_test_1',
      marketTitle: 'Test Market',
      marketCategory: 'crypto',
      userId: 'u_other',
      username: 'other_user',
      userAvatarUrl: '',
      originalSide: 'YES',
      originalConfidence: 80,
      currentSide: 'YES',
      currentConfidence: 80,
      visibility: 'public',
      versions: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  // Viewer u_viewer has NOT predicted yet -> revealed must be false, percentages null
  const hidden = computeCrowdConsensus({
    market: openMarket,
    predictions: calls,
    viewerUid: 'u_viewer',
  });
  assert.equal(hidden.revealed, false);
  assert.equal(hidden.yesPct, null);
  assert.equal(hidden.noPct, null);
  assert.equal(hidden.totalCalls, 1);

  // Viewer u_other HAS predicted -> revealed must be true
  const shown = computeCrowdConsensus({
    market: openMarket,
    predictions: calls,
    viewerUid: 'u_other',
  });
  assert.equal(shown.revealed, true);
  assert.equal(shown.yesPct, 100);
  assert.equal(shown.noPct, 0);

  // Resolved market reveals consensus to everyone
  assert.equal(
    canRevealConsensus({
      viewerUid: 'u_viewer',
      market: { resolved: true, status: 'Resolved' },
      viewerPrediction: null,
    }),
    true
  );
});

test('CrowdCall prevents duplicate original predictions, validates confidence, and enforces private group access', () => {
  const existingCall: CrowdCallPrediction = {
    id: 'c_dup',
    marketId: 'pm_test_1',
    marketTitle: 'Test Market',
    marketCategory: 'crypto',
    userId: 'u_member',
    username: 'member',
    userAvatarUrl: '',
    originalSide: 'NO',
    originalConfidence: 70,
    currentSide: 'NO',
    currentConfidence: 70,
    visibility: 'public',
    versions: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  // Duplicate rejection
  const dupRes = validateCrowdCallInput({
    input: {
      marketId: 'pm_test_1',
      userId: 'u_member',
      side: 'YES',
      confidence: 85,
    },
    market: openMarket,
    existingPrediction: existingCall,
  });
  assert.equal(dupRes.ok, false);

  // Confidence bounds rejection
  const badConf = validateCrowdCallInput({
    input: {
      marketId: 'pm_test_1',
      userId: 'u_new',
      side: 'YES',
      confidence: 45,
    },
    market: openMarket,
  });
  assert.equal(badConf.ok, false);

  // Unauthorized user cannot post into private group
  const unauthGroup = validateCrowdCallInput({
    input: {
      marketId: 'pm_test_1',
      userId: 'u_outsider',
      side: 'YES',
      confidence: 75,
      visibility: 'group',
      groupId: 'grp_priv',
    },
    market: openMarket,
    group: privateGroup,
  });
  assert.equal(unauthGroup.ok, false);

  // Authorized group member succeeds
  const authGroup = validateCrowdCallInput({
    input: {
      marketId: 'pm_test_1',
      userId: 'u_member',
      side: 'YES',
      confidence: 75,
      visibility: 'group',
      groupId: 'grp_priv',
    },
    market: openMarket,
    group: privateGroup,
  });
  assert.equal(authGroup.ok, true);
});

test('appendPredictionVersion keeps originalSide, originalConfidence, and createdAt immutable', () => {
  const orig: CrowdCallPrediction = {
    id: 'c_orig',
    marketId: 'pm_test_1',
    marketTitle: 'Test Market',
    marketCategory: 'crypto',
    userId: 'u_1',
    username: 'user1',
    userAvatarUrl: '',
    originalSide: 'YES',
    originalConfidence: 88,
    currentSide: 'YES',
    currentConfidence: 88,
    visibility: 'public',
    versions: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const res = appendPredictionVersion({
    existing: orig,
    actorUid: 'u_1',
    side: 'NO',
    confidence: 61,
    note: 'Updated injury report',
    market: openMarket,
    nowIso: new Date().toISOString(),
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.updated.originalSide, 'YES');
    assert.equal(res.updated.originalConfidence, 88);
    assert.equal(res.updated.createdAt, '2026-01-01T00:00:00.000Z');
    assert.equal(res.updated.currentSide, 'NO');
    assert.equal(res.updated.currentConfidence, 61);
    assert.equal(res.updated.versions.length, 1);
  }
});
