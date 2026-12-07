import type {
  CrowdCallConsensus,
  CrowdCallPrediction,
  CrowdCallSide,
  PredictionGroup,
  PredictionMarket,
} from '../types/verifi';

export const MIN_CROWDCALL_CONFIDENCE = 50;
export const MAX_CROWDCALL_CONFIDENCE = 99;

export interface CrowdCallSubmitInput {
  marketId: string;
  userId: string;
  side: CrowdCallSide;
  confidence: number;
  rationale?: string;
  visibility?: 'public' | 'group';
  groupId?: string;
}

export function isGroupMember(
  group: Pick<PredictionGroup, 'privacy' | 'ownerUid' | 'memberUids'>,
  userId?: string | null
): boolean {
  if (group.privacy === 'public') return true;
  if (!userId) return false;
  return group.ownerUid === userId || group.memberUids.includes(userId);
}

export function validateCrowdCallInput(params: {
  input: CrowdCallSubmitInput;
  market: Pick<PredictionMarket, 'id' | 'status' | 'resolved' | 'closingTime' | 'openingTime'>;
  existingPrediction?: CrowdCallPrediction | null;
  group?: PredictionGroup | null;
  nowMs?: number;
}): { ok: true } | { ok: false; error: string } {
  const { input, market, existingPrediction, group } = params;
  const nowMs = params.nowMs ?? Date.now();

  if (!input.userId || !input.userId.trim()) {
    return { ok: false, error: 'Sign in to submit your CrowdCall prediction.' };
  }
  if (existingPrediction) {
    return {
      ok: false,
      error:
        'You have already locked an original prediction for this market. Use Versioned Stance Update to record new thoughts without altering your original call.',
    };
  }
  if (market.resolved || market.status !== 'Open') {
    return { ok: false, error: 'CrowdCall predictions can only be submitted while the market is Open.' };
  }
  if (market.openingTime) {
    const openMs = Date.parse(market.openingTime);
    if (Number.isFinite(openMs) && nowMs < openMs) {
      return { ok: false, error: 'This market has not opened for predictions yet.' };
    }
  }
  const closeMs = Date.parse(market.closingTime);
  if (Number.isFinite(closeMs) && nowMs >= closeMs) {
    return { ok: false, error: 'Market closing time has passed. CrowdCall entries are closed.' };
  }
  if (input.side !== 'YES' && input.side !== 'NO') {
    return { ok: false, error: 'Select YES or NO for your CrowdCall prediction.' };
  }
  if (
    !Number.isInteger(input.confidence) ||
    input.confidence < MIN_CROWDCALL_CONFIDENCE ||
    input.confidence > MAX_CROWDCALL_CONFIDENCE
  ) {
    return {
      ok: false,
      error: `Confidence must be an integer between ${MIN_CROWDCALL_CONFIDENCE}% and ${MAX_CROWDCALL_CONFIDENCE}%.`,
    };
  }
  if (input.rationale && input.rationale.trim().length > 500) {
    return { ok: false, error: 'Rationale must be 500 characters or fewer.' };
  }
  if (input.visibility === 'group') {
    if (!group) {
      return { ok: false, error: 'Select a valid prediction group.' };
    }
    if (!isGroupMember(group, input.userId)) {
      return { ok: false, error: 'You must be an authorized member of this private prediction group.' };
    }
  }
  return { ok: true };
}

export function canRevealConsensus(params: {
  viewerUid?: string | null;
  market: Pick<PredictionMarket, 'resolved' | 'status'>;
  viewerPrediction?: CrowdCallPrediction | null;
}): boolean {
  if (params.market.resolved || params.market.status === 'Resolved') {
    return true;
  }
  if (!params.viewerUid || !params.viewerPrediction) {
    return false;
  }
  return params.viewerPrediction.userId === params.viewerUid;
}

export function computeCrowdConsensus(params: {
  market: Pick<PredictionMarket, 'id' | 'resolved' | 'status' | 'yesProbability'>;
  predictions: CrowdCallPrediction[];
  viewerUid?: string | null;
  groupsById?: Map<string, PredictionGroup>;
}): CrowdCallConsensus {
  const { market, predictions, viewerUid, groupsById } = params;
  const visibleCalls = predictions.filter((p) => {
    if (p.marketId !== market.id) return false;
    if (p.visibility === 'public') return true;
    if (!p.groupId) return false;
    const grp = groupsById?.get(p.groupId);
    if (!grp) return viewerUid === p.userId;
    return isGroupMember(grp, viewerUid);
  });

  const viewerCall =
    viewerUid ? visibleCalls.find((p) => p.userId === viewerUid) ?? null : null;
  const revealed = canRevealConsensus({
    viewerUid,
    market,
    viewerPrediction: viewerCall,
  });

  const totalCalls = visibleCalls.length;
  const yesCount = visibleCalls.filter((p) => p.originalSide === 'YES').length;
  const noCount = totalCalls - yesCount;
  const pmAmmYesPct = Math.round(market.yesProbability * 1000) / 10;

  if (!revealed) {
    return {
      marketId: market.id,
      revealed: false,
      totalCalls,
      yesCount: 0,
      noCount: 0,
      yesPct: null,
      noPct: null,
      avgConfidencePct: null,
      pmAmmYesPct,
      viewerCall: null,
    };
  }

  const yesPct = totalCalls > 0 ? Math.round((yesCount / totalCalls) * 1000) / 10 : 50;
  const noPct = totalCalls > 0 ? Math.round((noCount / totalCalls) * 1000) / 10 : 50;
  const avgConfidencePct =
    totalCalls > 0
      ? Math.round(
          (visibleCalls.reduce((acc, c) => acc + c.originalConfidence, 0) / totalCalls) * 10
        ) / 10
      : null;

  return {
    marketId: market.id,
    revealed: true,
    totalCalls,
    yesCount,
    noCount,
    yesPct,
    noPct,
    avgConfidencePct,
    pmAmmYesPct,
    viewerCall,
  };
}

/**
 * Appends a separate versioned stance update without ever mutating originalSide,
 * originalConfidence, or createdAt.
 */
export function appendPredictionVersion(params: {
  existing: CrowdCallPrediction;
  actorUid: string;
  side: CrowdCallSide;
  confidence: number;
  note?: string;
  market: Pick<PredictionMarket, 'status' | 'resolved' | 'closingTime'>;
  nowIso: string;
}): { ok: true; updated: CrowdCallPrediction } | { ok: false; error: string } {
  const { existing, actorUid, side, confidence, note, market, nowIso } = params;
  if (existing.userId !== actorUid) {
    return { ok: false, error: 'You can only update your own CrowdCall stance.' };
  }
  if (market.resolved || market.status !== 'Open') {
    return { ok: false, error: 'Cannot update stance on a closed or resolved market.' };
  }
  if (Date.parse(nowIso) >= Date.parse(market.closingTime)) {
    return { ok: false, error: 'Market closing time has passed.' };
  }
  if (side !== 'YES' && side !== 'NO') {
    return { ok: false, error: 'Select YES or NO.' };
  }
  if (
    !Number.isInteger(confidence) ||
    confidence < MIN_CROWDCALL_CONFIDENCE ||
    confidence > MAX_CROWDCALL_CONFIDENCE
  ) {
    return {
      ok: false,
      error: `Confidence must be between ${MIN_CROWDCALL_CONFIDENCE}% and ${MAX_CROWDCALL_CONFIDENCE}%.`,
    };
  }
  const cleanNote = note?.trim();
  if (cleanNote && cleanNote.length > 300) {
    return { ok: false, error: 'Update note must be 300 characters or fewer.' };
  }

  const nextVersionNumber = existing.versions.length + 1;
  return {
    ok: true,
    updated: {
      ...existing,
      // Explicitly preserve immutable original record
      originalSide: existing.originalSide,
      originalConfidence: existing.originalConfidence,
      createdAt: existing.createdAt,
      currentSide: side,
      currentConfidence: confidence,
      versions: [
        ...existing.versions,
        {
          version: nextVersionNumber,
          side,
          confidence,
          note: cleanNote || undefined,
          updatedAt: nowIso,
        },
      ],
      updatedAt: nowIso,
    },
  };
}
