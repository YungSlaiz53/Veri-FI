import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canDisputePredictionMarket,
  canResolvePredictionMarket,
  computeEffectiveLiquidityFloat,
  computeImpliedYesProbability,
  gaussianCdf,
  gaussianInvCdf,
  gaussianPdf,
  quoteBuyOutcome,
  quoteSellOutcome,
  simulateSwapOutRaw,
  TOKEN_DECIMALS_FACTOR,
  validatePredictionMarketInput,
} from './pmAmmMath.ts';

describe('Gaussian pm-AMM math & market validation', () => {
  it('maintains Gaussian CDF/InvCDF symmetry around 0.5', () => {
    assert.ok(Math.abs(gaussianCdf(0) - 0.5) < 1e-6);
    assert.ok(Math.abs(gaussianInvCdf(0.5)) < 1e-6);
    for (const p of [0.1, 0.25, 0.65, 0.9]) {
      const z = gaussianInvCdf(p);
      assert.ok(Math.abs(gaussianCdf(z) - p) < 1e-5);
    }
  });

  it('preserves the Gaussian pm-AMM invariant f(x, y, L) = 0 across swaps', () => {
    // Balanced 50% pool: x = y = L * phi(0)
    const L = 50;
    const x0 = L * gaussianPdf(0);
    const y0 = x0;
    const yesRaw = Math.round(x0 * TOKEN_DECIMALS_FACTOR);
    const noRaw = Math.round(y0 * TOKEN_DECIMALS_FACTOR);

    assert.ok(Math.abs(computeImpliedYesProbability(yesRaw, noRaw, L) - 0.5) < 1e-4);

    // Swap 5 NO -> YES (raises P(YES))
    const dInRaw = 5 * TOKEN_DECIMALS_FACTOR;
    const outRaw = simulateSwapOutRaw(yesRaw, noRaw, L, dInRaw, false);
    assert.ok(outRaw > 0 && outRaw < dInRaw);

    const x1 = (yesRaw - outRaw) / TOKEN_DECIMALS_FACTOR;
    const y1 = (noRaw + dInRaw) / TOKEN_DECIMALS_FACTOR;
    const d = y1 - x1;
    const residual = d * gaussianCdf(d / L) + L * gaussianPdf(d / L) - y1;
    assert.ok(Math.abs(residual) < 1e-4, `Expected invariant residual near 0, got ${residual}`);
  });

  it('quotes Buy YES and Sell YES with fee deduction and directional probability shift', () => {
    const L = 100;
    const r0 = Math.round(L * gaussianPdf(0) * TOKEN_DECIMALS_FACTOR);
    const buyYes = quoteBuyOutcome({
      side: 'yes',
      collateralInUi: 10,
      feeBps: 100,
      yesReserveRaw: r0,
      noReserveRaw: r0,
      effectiveLiquidityFloat: L,
    });
    assert.ok(buyYes !== null);
    assert.equal(buyYes.feeRaw, 100_000); // 1% of 10 USDC
    assert.ok(buyYes.expectedSharesRaw > buyYes.netCollateralRaw);
    assert.ok(buyYes.probAfter > buyYes.probBefore);

    const sellYes = quoteSellOutcome({
      side: 'yes',
      sharesInUi: 5,
      feeBps: 100,
      yesReserveRaw: r0,
      noReserveRaw: r0,
      effectiveLiquidityFloat: L,
    });
    assert.ok(sellYes !== null);
    assert.ok(sellYes.expectedCollateralOutRaw > 0);
    assert.ok(sellYes.probAfter < sellYes.probBefore);
  });

  it('computes dynamic liquidity decay L_t = L0 * sqrt((T - t)/T)', () => {
    const l0Raw = (100n * 1_000_000n * 1_000_000_000_000n).toString();
    const lHalf = computeEffectiveLiquidityFloat({
      liquidityParamRaw: l0Raw,
      isDynamic: true,
      creationTimeUnix: 1000,
      maturityTimeUnix: 2000,
      nowUnix: 1750, // 25% time remaining => sqrt(0.25) = 0.5
    });
    assert.ok(Math.abs(lHalf - 50) < 1e-6);

    const lExpired = computeEffectiveLiquidityFloat({
      liquidityParamRaw: l0Raw,
      isDynamic: true,
      creationTimeUnix: 1000,
      maturityTimeUnix: 2000,
      nowUnix: 2001,
    });
    assert.equal(lExpired, 0);
  });

  it('validates market creation, authority-only resolution, and dispute submission rules', () => {
    const nowMs = Date.UTC(2026, 10, 30, 12, 0, 0);
    const valid = validatePredictionMarketInput({
      title: 'Will Solana TPS average above 4,000 in Q1 2027?',
      description: 'Measures non-vote transactions per second from public explorers.',
      category: 'technology',
      resolutionRules: 'Resolves YES if 7-day rolling non-vote TPS exceeds 4,000.',
      evidenceSource: 'https://explorer.solana.com',
      closingTimeIso: new Date(nowMs + 86400_000).toISOString(),
      initialLiquidityUsdc: 25,
      initialProbPct: 55,
      feeBps: 100,
      nowMs,
    });
    assert.equal(valid.ok, true);

    const wrongSigner = canResolvePredictionMarket({
      resolved: false,
      resolutionTimeUnix: 1000,
      authorityPubkey: 'AuthorityPubkey1111111111111111111111111111111',
      signerPubkey: 'OtherWallet11111111111111111111111111111111111',
      evidenceUrl: 'https://explorer.solana.com',
      nowUnix: 2000,
    });
    assert.equal(wrongSigner.ok, false);

    const alreadyResolved = canResolvePredictionMarket({
      resolved: true,
      resolutionTimeUnix: 1000,
      authorityPubkey: 'AuthorityPubkey1111111111111111111111111111111',
      signerPubkey: 'AuthorityPubkey1111111111111111111111111111111',
      evidenceUrl: 'https://explorer.solana.com',
      nowUnix: 2000,
    });
    assert.equal(alreadyResolved.ok, false);

    const validDispute = canDisputePredictionMarket({
      status: 'Open',
      resolved: false,
      reason: 'Official source report has not yet been published by authority.',
      evidenceUrl: 'https://status.solana.com',
    });
    assert.equal(validDispute.ok, true);
  });
});
