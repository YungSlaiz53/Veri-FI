import type { MarketStatus, PredictionCategoryId, ResolverRole } from '../types/verifi';

export const PM_AMM_SCALE = 1_000_000_000_000n; // 1e12 fixed-point scale on-chain
export const TOKEN_DECIMALS_FACTOR = 1_000_000; // 10^6 micro-units for USDC / USDG / YES / NO

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);

export const PREDICTION_CATEGORIES: Array<{
  id: PredictionCategoryId;
  name: string;
  description: string;
  legalNote?: string;
}> = [
  {
    id: 'sports',
    name: 'Sports',
    description: 'Leagues, tournaments, player milestones, and verified match outcomes.',
  },
  {
    id: 'crypto',
    name: 'Cryptocurrency',
    description: 'Protocol upgrades, TVL benchmarks, Solana ecosystem launches, and asset prices.',
  },
  {
    id: 'technology',
    name: 'Technology',
    description: 'AI releases, hardware shipments, open-source milestones, and launch dates.',
  },
  {
    id: 'entertainment',
    name: 'Entertainment',
    description: 'Box office numbers, award ceremonies, film plots, and streaming rankings.',
  },
  {
    id: 'politics',
    name: 'Politics & Public Events',
    description: 'Public policy milestones, legislative votes, and civic announcements.',
    legalNote:
      'Subject to applicable regional regulations and eligibility rules. Informational & Devnet test collateral only.',
  },
  {
    id: 'community',
    name: 'Community Events',
    description: 'Hackathons, local meetups, creator milestones, and community governance.',
  },
];

export function formatPredictionCategory(cat: PredictionCategoryId): string {
  return PREDICTION_CATEGORIES.find((c) => c.id === cat)?.name ?? cat;
}

/** Standard normal PDF ϕ(z) = exp(-z^2 / 2) / sqrt(2π) */
export function gaussianPdf(z: number): number {
  return Math.exp(-0.5 * z * z) * INV_SQRT_2PI;
}

/** Standard normal CDF Φ(z) via Abramowitz & Stegun 26.2.17 (max error < 7.5e-8) */
export function gaussianCdf(z: number): number {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  if (z < -8) return 0;
  if (z > 8) return 1;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * x);
  const poly =
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const approx = 1 - gaussianPdf(x) * poly;
  return sign === 1 ? approx : 1 - approx;
}

/** Inverse standard normal CDF Φ⁻¹(p) via Acklam rational approximation */
export function gaussianInvCdf(p: number): number {
  if (p <= 0) return -8;
  if (p >= 1) return 8;
  const a1 = -3.969683028665376e1;
  const a2 = 2.209460984245205e2;
  const a3 = -2.759285104469687e2;
  const a4 = 1.38357751867269e2;
  const a5 = -3.066479806614716e1;
  const a6 = 2.506628277459239;

  const b1 = -5.447609879822406e1;
  const b2 = 1.615858368580409e2;
  const b3 = -1.556989798598866e2;
  const b4 = 6.680131188771972e1;
  const b5 = -1.328068155288572e1;

  const c1 = -7.784894002430293e-3;
  const c2 = -3.223964580411365e-1;
  const c3 = -2.400758277161838;
  const c4 = -2.549732539343734;
  const c5 = 4.374664141464968;
  const c6 = 2.938163982698783;

  const d1 = 7.784695709041462e-3;
  const d2 = 3.224671290700398e-1;
  const d3 = 2.445134137142996;
  const d4 = 3.754408661907416;

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
      ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
    );
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return (
      ((((((a1 * r + a2) * r + a3) * r + a4) * r + a5) * r + a6) * q) /
      (((((b1 * r + b2) * r + b3) * r + b4) * r + b5) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c1 * q + c2) * q + c3) * q + c4) * q + c5) * q + c6) /
    ((((d1 * q + d2) * q + d3) * q + d4) * q + 1)
  );
}

/**
 * Converts on-chain u128 liquidity_param (scaled by 1e12 * 10^6) to float token units.
 */
export function scaleLiquidityToFloat(liquidityParamRaw: string | bigint): number {
  const big = typeof liquidityParamRaw === 'bigint' ? liquidityParamRaw : BigInt(liquidityParamRaw || '0');
  if (big <= 0n) return 0;
  // Divide by 1e12 first to keep micro-units, then divide by 1e6 for token units
  const micro = Number(big / PM_AMM_SCALE);
  return micro / TOKEN_DECIMALS_FACTOR;
}

/**
 * Computes effective liquidity parameter L_t in token units, matching on-chain pool.effective_liquidity(t).
 */
export function computeEffectiveLiquidityFloat(params: {
  liquidityParamRaw: string | bigint;
  isDynamic: boolean;
  creationTimeUnix: number;
  maturityTimeUnix: number;
  nowUnix?: number;
}): number {
  const l0 = scaleLiquidityToFloat(params.liquidityParamRaw);
  if (l0 <= 0) return 0;
  if (!params.isDynamic) return l0;
  const now = params.nowUnix ?? Math.floor(Date.now() / 1000);
  const total = params.maturityTimeUnix - params.creationTimeUnix;
  const remaining = params.maturityTimeUnix - now;
  if (total <= 0 || remaining <= 0) return 0;
  return l0 * Math.sqrt(remaining / total);
}

/**
 * Computes implied YES probability P = Φ((y - x) / L) from pool reserves and effective L.
 */
export function computeImpliedYesProbability(
  yesReserveRaw: number,
  noReserveRaw: number,
  effectiveLiquidityFloat: number
): number {
  if (effectiveLiquidityFloat <= 0) {
    const total = yesReserveRaw + noReserveRaw;
    if (total <= 0) return 0.5;
    return Math.min(0.999, Math.max(0.001, noReserveRaw / total));
  }
  const x = yesReserveRaw / TOKEN_DECIMALS_FACTOR;
  const y = noReserveRaw / TOKEN_DECIMALS_FACTOR;
  const p = gaussianCdf((y - x) / effectiveLiquidityFloat);
  return Math.min(0.999, Math.max(0.001, p));
}

/**
 * Simulates pm-AMM swap output in raw micro-units (1e6 = 1 token) via Newton-Raphson on
 * f(x, y, L) = (y - x)*Φ((y - x)/L) + L*ϕ((y - x)/L) - y = 0.
 */
export function simulateSwapOutRaw(
  yesReserveRaw: number,
  noReserveRaw: number,
  effectiveLiquidityFloat: number,
  amountInRaw: number,
  isYesToNo: boolean
): number {
  if (effectiveLiquidityFloat <= 0 || amountInRaw <= 0) return 0;
  const x = yesReserveRaw / TOKEN_DECIMALS_FACTOR;
  const y = noReserveRaw / TOKEN_DECIMALS_FACTOR;
  const L = effectiveLiquidityFloat;
  const dIn = amountInRaw / TOKEN_DECIMALS_FACTOR;

  if (isYesToNo) {
    const xN = x + dIn;
    let yN = Math.max(1e-9, y - dIn * 0.5);
    for (let i = 0; i < 60; i++) {
      const d = yN - xN;
      const z = d / L;
      const F = d * gaussianCdf(z) + L * gaussianPdf(z) - yN;
      const dF = gaussianCdf(z) - 1;
      if (Math.abs(F) < 1e-12 || Math.abs(dF) < 1e-12) break;
      yN = Math.max(1e-9, yN - F / dF);
    }
    return Math.max(0, Math.floor((y - yN) * TOKEN_DECIMALS_FACTOR));
  } else {
    const yN = y + dIn;
    let xN = Math.max(1e-9, x - dIn * 0.5);
    for (let i = 0; i < 60; i++) {
      const d = yN - xN;
      const z = d / L;
      const F = d * gaussianCdf(z) + L * gaussianPdf(z) - yN;
      const dF = -gaussianCdf(z);
      if (Math.abs(F) < 1e-12 || Math.abs(dF) < 1e-12) break;
      xN = Math.max(1e-9, xN - F / dF);
    }
    return Math.max(0, Math.floor((x - xN) * TOKEN_DECIMALS_FACTOR));
  }
}

export interface BuyQuote {
  collateralInRaw: number;
  feeRaw: number;
  netCollateralRaw: number;
  expectedSharesRaw: number;
  avgPricePerShare: number;
  probBefore: number;
  probAfter: number;
  priceImpactPct: number;
  maxPayoutRaw: number;
}

/**
 * Quotes single-sided Buy YES or Buy NO (compound mint complete set + pm-AMM swap).
 */
export function quoteBuyOutcome(params: {
  side: 'yes' | 'no';
  collateralInUi: number;
  feeBps: number;
  yesReserveRaw: number;
  noReserveRaw: number;
  effectiveLiquidityFloat: number;
}): BuyQuote | null {
  if (!Number.isFinite(params.collateralInUi) || params.collateralInUi <= 0) return null;
  if (params.effectiveLiquidityFloat <= 0) return null;

  const collateralInRaw = Math.floor(params.collateralInUi * TOKEN_DECIMALS_FACTOR);
  if (collateralInRaw <= 0) return null;

  const feeRaw = Math.floor((collateralInRaw * params.feeBps) / 10_000);
  const netCollateralRaw = collateralInRaw - feeRaw;
  if (netCollateralRaw <= 0) return null;

  const isYesToNo = params.side === 'no';
  const swapOutRaw = simulateSwapOutRaw(
    params.yesReserveRaw,
    params.noReserveRaw,
    params.effectiveLiquidityFloat,
    netCollateralRaw,
    isYesToNo
  );

  const expectedSharesRaw = netCollateralRaw + swapOutRaw;
  const probBefore = computeImpliedYesProbability(
    params.yesReserveRaw,
    params.noReserveRaw,
    params.effectiveLiquidityFloat
  );

  const newYesRaw = isYesToNo
    ? params.yesReserveRaw + netCollateralRaw
    : Math.max(0, params.yesReserveRaw - swapOutRaw);
  const newNoRaw = isYesToNo
    ? Math.max(0, params.noReserveRaw - swapOutRaw)
    : params.noReserveRaw + netCollateralRaw;
  const probAfter = computeImpliedYesProbability(
    newYesRaw,
    newNoRaw,
    params.effectiveLiquidityFloat
  );

  const sideBefore = params.side === 'yes' ? probBefore : 1 - probBefore;
  const sideAfter = params.side === 'yes' ? probAfter : 1 - probAfter;
  const avgPricePerShare = expectedSharesRaw > 0 ? collateralInRaw / expectedSharesRaw : sideBefore;

  return {
    collateralInRaw,
    feeRaw,
    netCollateralRaw,
    expectedSharesRaw,
    avgPricePerShare,
    probBefore: sideBefore,
    probAfter: sideAfter,
    priceImpactPct: (sideAfter - sideBefore) * 100,
    maxPayoutRaw: expectedSharesRaw,
  };
}

export interface SellQuote {
  sharesInRaw: number;
  optimalSwapKRaw: number;
  mergedPairsRaw: number;
  feeRaw: number;
  expectedCollateralOutRaw: number;
  probBefore: number;
  probAfter: number;
}

/**
 * Binary-searches optimal k to swap on-chain so (sharesIn - k) pairs with swapOut(k) for sell_outcome_tokens.
 */
export function findOptimalSellSplitRaw(
  yesReserveRaw: number,
  noReserveRaw: number,
  effectiveLiquidityFloat: number,
  totalInRaw: number,
  sellingYes: boolean
): number {
  let lo = 0;
  let hi = totalInRaw;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    const out = simulateSwapOutRaw(
      yesReserveRaw,
      noReserveRaw,
      effectiveLiquidityFloat,
      mid,
      sellingYes
    );
    const remaining = totalInRaw - mid;
    if (out < remaining) lo = mid;
    else hi = mid;
  }
  return Math.floor((lo + hi) / 2);
}

/**
 * Quotes single-sided Sell YES or Sell NO (compound pm-AMM swap + merge burn).
 */
export function quoteSellOutcome(params: {
  side: 'yes' | 'no';
  sharesInUi: number;
  feeBps: number;
  yesReserveRaw: number;
  noReserveRaw: number;
  effectiveLiquidityFloat: number;
}): SellQuote | null {
  if (!Number.isFinite(params.sharesInUi) || params.sharesInUi <= 0) return null;
  if (params.effectiveLiquidityFloat <= 0) return null;

  const sharesInRaw = Math.floor(params.sharesInUi * TOKEN_DECIMALS_FACTOR);
  if (sharesInRaw <= 0) return null;

  const sellingYes = params.side === 'yes';
  const k = findOptimalSellSplitRaw(
    params.yesReserveRaw,
    params.noReserveRaw,
    params.effectiveLiquidityFloat,
    sharesInRaw,
    sellingYes
  );
  if (k <= 0) return null;

  const swapOut = simulateSwapOutRaw(
    params.yesReserveRaw,
    params.noReserveRaw,
    params.effectiveLiquidityFloat,
    k,
    sellingYes
  );
  const mergedPairsRaw = Math.min(sharesInRaw - k, swapOut);
  if (mergedPairsRaw <= 0) return null;

  const feeRaw = Math.floor((mergedPairsRaw * params.feeBps) / 10_000);
  const expectedCollateralOutRaw = Math.max(0, mergedPairsRaw - feeRaw);

  const probBefore = computeImpliedYesProbability(
    params.yesReserveRaw,
    params.noReserveRaw,
    params.effectiveLiquidityFloat
  );

  const newYesRaw = sellingYes
    ? params.yesReserveRaw + k
    : Math.max(0, params.yesReserveRaw - swapOut);
  const newNoRaw = sellingYes
    ? Math.max(0, params.noReserveRaw - swapOut)
    : params.noReserveRaw + k;
  const probAfter = computeImpliedYesProbability(
    newYesRaw,
    newNoRaw,
    params.effectiveLiquidityFloat
  );

  return {
    sharesInRaw,
    optimalSwapKRaw: k,
    mergedPairsRaw,
    feeRaw,
    expectedCollateralOutRaw,
    probBefore: sellingYes ? probBefore : 1 - probBefore,
    probAfter: sellingYes ? probAfter : 1 - probAfter,
  };
}

export function formatMicroUnits(raw: number, decimals = 2): string {
  if (!Number.isFinite(raw)) return (0).toFixed(decimals);
  return (raw / TOKEN_DECIMALS_FACTOR).toFixed(decimals);
}

export interface MarketCreationValidationInput {
  title: string;
  description: string;
  category: PredictionCategoryId;
  resolutionRules: string;
  evidenceSource: string;
  closingTimeIso: string;
  openingTimeIso?: string;
  resolutionDeadlineIso?: string;
  imageUrl?: string;
  initialLiquidityUsdc: number;
  initialProbPct: number;
  feeBps: number;
  nowMs?: number;
}

export function validatePredictionMarketInput(
  input: MarketCreationValidationInput
): { ok: true } | { ok: false; error: string } {
  const title = input.title.trim();
  if (title.length < 6 || title.length > 128) {
    return { ok: false, error: 'Market question must be between 6 and 128 characters (on-chain limit).' };
  }
  if (input.description.trim().length < 10 || input.description.trim().length > 1500) {
    return { ok: false, error: 'Description must be between 10 and 1500 characters.' };
  }
  if (input.resolutionRules.trim().length < 10 || input.resolutionRules.trim().length > 1500) {
    return { ok: false, error: 'Resolution rules must be clearly specified (10–1500 characters).' };
  }
  if (input.evidenceSource.trim().length < 5 || input.evidenceSource.trim().length > 300) {
    return { ok: false, error: 'Provide an authoritative evidence source URL or publication.' };
  }
  if (input.imageUrl && input.imageUrl.trim().length > 0) {
    const trimmedUrl = input.imageUrl.trim();
    if (!/^https?:\/\/.+/i.test(trimmedUrl) && !trimmedUrl.startsWith('/')) {
      return { ok: false, error: 'Market image URL must start with https://, http://, or /.' };
    }
  }
  const nowMs = input.nowMs ?? Date.now();
  const closeMs = Date.parse(input.closingTimeIso);
  if (!Number.isFinite(closeMs) || closeMs <= nowMs + 5 * 60_000) {
    return { ok: false, error: 'Closing time must be at least 5 minutes in the future.' };
  }
  if (input.openingTimeIso) {
    const openMs = Date.parse(input.openingTimeIso);
    if (!Number.isFinite(openMs)) {
      return { ok: false, error: 'Opening time must be a valid date/time.' };
    }
    if (openMs >= closeMs) {
      return { ok: false, error: 'Opening time must be earlier than the market closing time.' };
    }
  }
  if (input.resolutionDeadlineIso) {
    const deadlineMs = Date.parse(input.resolutionDeadlineIso);
    if (!Number.isFinite(deadlineMs) || deadlineMs < closeMs) {
      return { ok: false, error: 'Resolution deadline must be at or after the market closing time.' };
    }
  }
  if (!Number.isFinite(input.initialLiquidityUsdc) || input.initialLiquidityUsdc < 1) {
    return { ok: false, error: 'Initial pm-AMM pool liquidity must be at least 1.00 USDC.' };
  }
  if (!Number.isFinite(input.initialProbPct) || input.initialProbPct < 5 || input.initialProbPct > 95) {
    return { ok: false, error: 'Initial YES probability must be between 5% and 95%.' };
  }
  if (!Number.isInteger(input.feeBps) || input.feeBps < 0 || input.feeBps > 500) {
    return { ok: false, error: 'Pool trading fee must be between 0 and 500 bps (0%–5%).' };
  }
  return { ok: true };
}

export function canResolvePredictionMarket(params: {
  resolved: boolean;
  resolutionTimeUnix: number;
  authorityPubkey: string;
  signerPubkey?: string;
  evidenceUrl: string;
  nowUnix?: number;
}): { ok: true } | { ok: false; error: string } {
  if (params.resolved) {
    return { ok: false, error: 'Market outcome is already finalized on-chain and immutable.' };
  }
  const nowUnix = params.nowUnix ?? Math.floor(Date.now() / 1000);
  if (nowUnix < params.resolutionTimeUnix) {
    return {
      ok: false,
      error: 'Market cannot be resolved before its scheduled closing timestamp.',
    };
  }
  if (!params.signerPubkey || params.signerPubkey !== params.authorityPubkey) {
    return {
      ok: false,
      error: `Only the disclosed market authority (${params.authorityPubkey.slice(0, 8)}...) can sign on-chain resolution.`,
    };
  }
  if (params.evidenceUrl.trim().length < 8) {
    return { ok: false, error: 'Authoritative resolution evidence source is required.' };
  }
  return { ok: true };
}

export function canDisputePredictionMarket(params: {
  status: MarketStatus;
  resolved: boolean;
  reason: string;
  evidenceUrl: string;
}): { ok: true } | { ok: false; error: string } {
  if (params.status === 'Cancelled') {
    return { ok: false, error: 'Cancelled markets cannot be disputed.' };
  }
  if (params.reason.trim().length < 10) {
    return { ok: false, error: 'Provide a detailed dispute reason (at least 10 characters).' };
  }
  if (params.evidenceUrl.trim().length < 8) {
    return { ok: false, error: 'Attach a verifiable evidence URL for dispute review.' };
  }
  return { ok: true };
}

export function formatResolverRoleLabel(role: ResolverRole): string {
  switch (role) {
    case 'market_creator_authority':
      return 'Market Creator Authority (Single-Signer On-Chain)';
    case 'designated_oracle_verifier':
      return 'Designated Verifier + Evidence Audit';
    case 'community_dispute_panel':
      return 'Community Evidence & Dispute Review';
  }
}
