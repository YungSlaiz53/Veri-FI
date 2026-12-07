import type {
  MarketTradeRecord,
  PredictionCategoryId,
  PredictionMarket,
} from '../types/verifi';
import {
  computeEffectiveLiquidityFloat,
  computeImpliedYesProbability,
  gaussianInvCdf,
  gaussianPdf,
  PM_AMM_SCALE,
  quoteBuyOutcome,
  quoteSellOutcome,
  TOKEN_DECIMALS_FACTOR,
} from './pmAmmMath';

export interface SimulatedTokenWallet {
  label: 'DEMO_SIMULATED_WALLET';
  usdcRaw: number; // micro-USDC (1e6 = 1.00 DEMO USDC)
  solLamports: number;
  positionsByMarket: Record<string, { yesRaw: number; noRaw: number }>;
}

export const INITIAL_SIMULATED_WALLET: SimulatedTokenWallet = {
  label: 'DEMO_SIMULATED_WALLET',
  usdcRaw: 1_000 * TOKEN_DECIMALS_FACTOR, // 1,000.00 DEMO USDC
  solLamports: 5_000_000_000, // 5.00 DEMO SOL
  positionsByMarket: {
    demo_pm_1: {
      yesRaw: 25 * TOKEN_DECIMALS_FACTOR,
      noRaw: 0,
    },
    demo_pm_resolved_1: {
      yesRaw: 40 * TOKEN_DECIMALS_FACTOR,
      noRaw: 0,
    },
  },
};

function buildPoolParams(liquidityFloat: number, initialYesProb: number, feeBps = 100) {
  const z = gaussianInvCdf(initialYesProb);
  const phi = gaussianPdf(z);
  const yesTokens = liquidityFloat * (z * initialYesProb + phi - z);
  const noTokens = liquidityFloat * (z * initialYesProb + phi);
  const yesReserveRaw = Math.max(1_000_000, Math.round(yesTokens * TOKEN_DECIMALS_FACTOR));
  const noReserveRaw = Math.max(1_000_000, Math.round(noTokens * TOKEN_DECIMALS_FACTOR));
  const liquidityParamRaw = (
    BigInt(Math.round(liquidityFloat * TOKEN_DECIMALS_FACTOR)) * PM_AMM_SCALE
  ).toString();
  return {
    yesReserveRaw,
    noReserveRaw,
    totalCollateralRaw: Math.round(liquidityFloat * TOKEN_DECIMALS_FACTOR),
    liquidityParamRaw,
    initialLiquidityRaw: liquidityParamRaw,
    feeBps,
  };
}

export function createDemoPredictionMarkets(nowMs = Date.now()): PredictionMarket[] {
  const nowUnix = Math.floor(nowMs / 1000);
  const createdUnix = nowUnix - 86_400 * 3;
  const createdIso = new Date(createdUnix * 1000).toISOString();

  const specs: Array<{
    id: string;
    numId: number;
    category: PredictionCategoryId;
    title: string;
    description: string;
    closingOffsetSec: number;
    liquidity: number;
    prob: number;
    evidenceSource: string;
    resolutionRules: string;
    resolved?: boolean;
    winningOutcome?: boolean | null;
    featured?: boolean;
  }> = [
    {
      id: 'demo_pm_1',
      numId: 1001,
      category: 'crypto',
      title: 'DEMO: Will Solana Firedancer process 10k+ non-vote TPS in Devnet benchmarks before Q2 2027?',
      description:
        'Sample DEMO prediction market simulating Gaussian pm-AMM liquidity and CrowdCall consensus. All positions and collateral are SIMULATED.',
      closingOffsetSec: 86_400 * 21,
      liquidity: 180,
      prob: 0.64,
      evidenceSource: 'https://github.com/firedancer-io/firedancer',
      resolutionRules:
        'Resolves YES if official benchmark reports verify >= 10,000 non-vote TPS sustained over 10 minutes on public testnet/devnet before closing time.',
      featured: true,
    },
    {
      id: 'demo_pm_2',
      numId: 1002,
      category: 'sports',
      title: 'DEMO: Arsenal vs Inter Milan — Total Match Goals Over 2.5 (90m + Stoppage)?',
      description:
        'Sample DEMO sports prediction market paired with Veri-Fi sample fixtures. Uses simulated USDC shares when live Devnet RPC is unconfigured.',
      closingOffsetSec: 86_400 * 7,
      liquidity: 140,
      prob: 0.56,
      evidenceSource: 'https://www.espn.com/soccer/',
      resolutionRules:
        'Resolves YES if combined official goals scored within 90 minutes plus stoppage time are 3 or more; extra time excluded.',
      featured: true,
    },
    {
      id: 'demo_pm_3',
      numId: 1003,
      category: 'technology',
      title: 'DEMO: Will open-weights multimodal models cross 85% on SWE-bench Verified by June 2027?',
      description:
        'Sample DEMO technology market demonstrating Gaussian pm-AMM pricing and slippage curves.',
      closingOffsetSec: 86_400 * 45,
      liquidity: 120,
      prob: 0.48,
      evidenceSource: 'https://www.swebench.com/',
      resolutionRules:
        'Resolves YES if an openly downloadable model weight release scores >= 85.0% on the official SWE-bench Verified leaderboard.',
    },
    {
      id: 'demo_pm_4',
      numId: 1004,
      category: 'entertainment',
      title: 'DEMO: Will Obsidian Horizon exceed $120M global opening weekend box office?',
      description:
        'Sample DEMO entertainment market illustrating YES/NO share trading and community CrowdCall forecasts.',
      closingOffsetSec: 86_400 * 14,
      liquidity: 95,
      prob: 0.41,
      evidenceSource: 'https://www.boxofficemojo.com/',
      resolutionRules:
        'Resolves YES if studio-reported 3-day global opening weekend gross reaches or exceeds $120,000,000 USD.',
    },
    {
      id: 'demo_pm_5',
      numId: 1005,
      category: 'politics',
      title: 'DEMO: Will UK & EU finalize a digital identity mutual recognition framework in 2027?',
      description:
        'Sample DEMO civic & policy forecast market for testing regional eligibility notices and CrowdCall accuracy.',
      closingOffsetSec: 86_400 * 60,
      liquidity: 110,
      prob: 0.37,
      evidenceSource: 'https://apnews.com/',
      resolutionRules:
        'Resolves YES if an official joint ministerial ratification is published in government gazettes before the closing date.',
    },
    {
      id: 'demo_pm_6',
      numId: 1006,
      category: 'community',
      title: 'DEMO: Will Veri-Fi London Meetup reach 150+ verified check-ins?',
      description:
        'Sample DEMO community event market showing how community milestones integrate with Challenge Arena.',
      closingOffsetSec: 86_400 * 10,
      liquidity: 85,
      prob: 0.72,
      evidenceSource: 'https://github.com/anza-xyz',
      resolutionRules:
        'Resolves YES if event attendance roster logs 150 or more unique verified attendees.',
    },
    {
      id: 'demo_pm_resolved_1',
      numId: 1000,
      category: 'crypto',
      title: 'DEMO (Resolved): Did Circle publish native Solana Devnet USDC faucet guidelines?',
      description:
        'Pre-resolved sample DEMO market so you can test simulated winning YES share redemption (1.00 DEMO USDC per winning share) in Portfolio or Market Detail.',
      closingOffsetSec: -3600,
      liquidity: 100,
      prob: 0.99,
      evidenceSource: 'https://developers.circle.com/',
      resolutionRules:
        'Resolves YES once official developer documentation lists Circle Devnet USDC mint and faucet flows.',
      resolved: true,
      winningOutcome: true,
    },
  ];

  return specs.map((spec) => {
    const resUnix = nowUnix + spec.closingOffsetSec;
    const pool = buildPoolParams(spec.liquidity, spec.prob, 100);
    const effL = computeEffectiveLiquidityFloat({
      liquidityParamRaw: pool.liquidityParamRaw,
      isDynamic: !spec.resolved,
      creationTimeUnix: createdUnix,
      maturityTimeUnix: spec.resolved ? createdUnix + 86_400 * 5 : resUnix,
      nowUnix,
    });
    const computedProb = spec.resolved
      ? spec.winningOutcome
        ? 1
        : 0
      : computeImpliedYesProbability(pool.yesReserveRaw, pool.noReserveRaw, effL);

    return {
      id: spec.id,
      onChainMarketId: spec.numId,
      marketPda: `SIM_MARKET_${spec.numId}`,
      poolPda: `SIM_POOL_${spec.numId}`,
      yesMint: `SIM_YES_MINT_${spec.numId}`,
      noMint: `SIM_NO_MINT_${spec.numId}`,
      lpMint: `SIM_LP_MINT_${spec.numId}`,
      collateralMint: 'SIM_DEMO_USDC',
      collateralSymbol: 'USDC',
      collateralDecimals: 6,
      authorityPubkey: 'SIM_DEMO_AUTHORITY',
      creatorUid: 'demo_user_alex',
      creatorUsername: 'alex_sol',
      title: spec.title,
      description: spec.description,
      category: spec.category,
      closingTime: new Date(resUnix * 1000).toISOString(),
      resolutionTimeUnix: resUnix,
      resolutionRules: spec.resolutionRules,
      evidenceSource: spec.evidenceSource,
      resolverRole: 'market_creator_authority',
      resolverDisclosure:
        'SIMULATED DEMO AUTHORITY (SIM_DEMO_AUTHORITY) — simulated markets never execute real Solana state changes.',
      disputeWindowHours: 24,
      status: spec.resolved ? 'Resolved' : 'Open',
      resolved: Boolean(spec.resolved),
      winningOutcome: spec.resolved ? (spec.winningOutcome ?? null) : null,
      hasPool: true,
      isDynamic: !spec.resolved,
      feeBps: pool.feeBps,
      yesReserveRaw: pool.yesReserveRaw,
      noReserveRaw: pool.noReserveRaw,
      totalCollateralRaw: pool.totalCollateralRaw,
      liquidityParamRaw: pool.liquidityParamRaw,
      initialLiquidityRaw: pool.initialLiquidityRaw,
      creationTimeUnix: createdUnix,
      yesProbability: computedProb,
      noProbability: 1 - computedProb,
      featured: spec.featured,
      resolvedEvidenceUrl: spec.resolved ? spec.evidenceSource : undefined,
      resolvedNotes: spec.resolved
        ? 'SIMULATED DEMO RESOLUTION: Outcome verified YES in sample dataset for redemption walkthrough.'
        : undefined,
      createdAt: createdIso,
      updatedAt: new Date(nowMs).toISOString(),
      onChainSynced: false,
      isDemoData: true,
      executionMode: 'simulated',
    };
  });
}

export function createSimulatedTxId(prefix = 'sim_tx'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function deriveSimulatedEscrowPda(challengeId: string): {
  simulated: true;
  programId: string;
  challengePda: string;
  vaultPda: string;
  explorerAddressUrl: null;
  notice: string;
} {
  const safeId = challengeId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28);
  return {
    simulated: true,
    programId: 'SIMULATED_ESCROW_ADAPTER',
    challengePda: `SIM_PDA_${safeId}`,
    vaultPda: `SIM_VAULT_${safeId}`,
    explorerAddressUrl: null,
    notice:
      'Simulated Escrow PDA derived offline because live SOLANA_PROGRAM_ID / SOLANA_RPC_URL is not configured.',
  };
}

export function executeSimulatedBuy(params: {
  market: PredictionMarket;
  wallet: SimulatedTokenWallet;
  side: 'yes' | 'no';
  collateralUi: number;
  traderUid: string;
  traderUsername: string;
  nowUnix?: number;
}): {
  ok: true;
  updatedMarket: PredictionMarket;
  updatedWallet: SimulatedTokenWallet;
  trade: MarketTradeRecord;
} | { ok: false; error: string } {
  if (params.market.resolved || params.market.status !== 'Open') {
    return { ok: false, error: 'Simulated market is not open for trading.' };
  }
  const collateralInRaw = Math.floor(params.collateralUi * TOKEN_DECIMALS_FACTOR);
  if (!Number.isFinite(collateralInRaw) || collateralInRaw <= 0) {
    return { ok: false, error: 'Enter a positive collateral amount.' };
  }
  if (collateralInRaw > params.wallet.usdcRaw) {
    return {
      ok: false,
      error: `Insufficient DEMO USDC balance (available ${(params.wallet.usdcRaw / TOKEN_DECIMALS_FACTOR).toFixed(2)} DEMO USDC).`,
    };
  }

  const nowUnix = params.nowUnix ?? Math.floor(Date.now() / 1000);
  const effL = computeEffectiveLiquidityFloat({
    liquidityParamRaw: params.market.liquidityParamRaw,
    isDynamic: params.market.isDynamic,
    creationTimeUnix: params.market.creationTimeUnix,
    maturityTimeUnix: params.market.resolutionTimeUnix,
    nowUnix,
  });

  const quote = quoteBuyOutcome({
    side: params.side,
    collateralInUi: params.collateralUi,
    feeBps: params.market.feeBps,
    yesReserveRaw: params.market.yesReserveRaw,
    noReserveRaw: params.market.noReserveRaw,
    effectiveLiquidityFloat: effL,
  });
  if (!quote) {
    return { ok: false, error: 'Unable to compute simulated pm-AMM quote for this trade size.' };
  }

  const swapOutRaw = Math.max(0, quote.expectedSharesRaw - quote.netCollateralRaw);
  const isYesToNo = params.side === 'no';
  const nextYesReserve = isYesToNo
    ? params.market.yesReserveRaw + quote.netCollateralRaw
    : Math.max(1000, params.market.yesReserveRaw - swapOutRaw);
  const nextNoReserve = isYesToNo
    ? Math.max(1000, params.market.noReserveRaw - swapOutRaw)
    : params.market.noReserveRaw + quote.netCollateralRaw;

  const nextYesProb = computeImpliedYesProbability(nextYesReserve, nextNoReserve, effL);

  const prevPos = params.wallet.positionsByMarket[params.market.id] || { yesRaw: 0, noRaw: 0 };
  const nextPos = {
    yesRaw: prevPos.yesRaw + (params.side === 'yes' ? quote.expectedSharesRaw : 0),
    noRaw: prevPos.noRaw + (params.side === 'no' ? quote.expectedSharesRaw : 0),
  };

  const simTx = createSimulatedTxId('sim_pm_buy');
  const nowIso = new Date().toISOString();

  const updatedMarket: PredictionMarket = {
    ...params.market,
    yesReserveRaw: nextYesReserve,
    noReserveRaw: nextNoReserve,
    totalCollateralRaw: params.market.totalCollateralRaw + quote.netCollateralRaw,
    yesProbability: nextYesProb,
    noProbability: 1 - nextYesProb,
    updatedAt: nowIso,
    executionMode: 'simulated',
  };

  const updatedWallet: SimulatedTokenWallet = {
    ...params.wallet,
    usdcRaw: params.wallet.usdcRaw - quote.collateralInRaw,
    positionsByMarket: {
      ...params.wallet.positionsByMarket,
      [params.market.id]: nextPos,
    },
  };

  const trade: MarketTradeRecord = {
    id: `tr_sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    marketId: params.market.id,
    onChainMarketId: params.market.onChainMarketId,
    marketTitle: params.market.title,
    traderUid: params.traderUid,
    traderUsername: params.traderUsername,
    walletPubkey: 'SIMULATED_DEMO_WALLET',
    action: params.side === 'yes' ? 'buy_yes' : 'buy_no',
    collateralAmountRaw: quote.collateralInRaw,
    sharesAmountRaw: quote.expectedSharesRaw,
    feeAmountRaw: quote.feeRaw,
    impliedProbabilityAfter: nextYesProb,
    txSignature: simTx,
    explorerUrl: undefined,
    status: 'simulated',
    isSimulated: true,
    createdAt: nowIso,
  };

  return { ok: true, updatedMarket, updatedWallet, trade };
}

export function executeSimulatedSell(params: {
  market: PredictionMarket;
  wallet: SimulatedTokenWallet;
  side: 'yes' | 'no';
  sharesUi: number;
  traderUid: string;
  traderUsername: string;
  nowUnix?: number;
}): {
  ok: true;
  updatedMarket: PredictionMarket;
  updatedWallet: SimulatedTokenWallet;
  trade: MarketTradeRecord;
} | { ok: false; error: string } {
  if (params.market.resolved || params.market.status !== 'Open') {
    return { ok: false, error: 'Simulated market is not open for selling.' };
  }
  const sharesInRaw = Math.floor(params.sharesUi * TOKEN_DECIMALS_FACTOR);
  if (!Number.isFinite(sharesInRaw) || sharesInRaw <= 0) {
    return { ok: false, error: 'Enter a positive share amount to sell.' };
  }
  const prevPos = params.wallet.positionsByMarket[params.market.id] || { yesRaw: 0, noRaw: 0 };
  const heldRaw = params.side === 'yes' ? prevPos.yesRaw : prevPos.noRaw;
  if (sharesInRaw > heldRaw) {
    return {
      ok: false,
      error: `Insufficient SIMULATED ${params.side.toUpperCase()} shares (held ${(heldRaw / TOKEN_DECIMALS_FACTOR).toFixed(2)}).`,
    };
  }

  const nowUnix = params.nowUnix ?? Math.floor(Date.now() / 1000);
  const effL = computeEffectiveLiquidityFloat({
    liquidityParamRaw: params.market.liquidityParamRaw,
    isDynamic: params.market.isDynamic,
    creationTimeUnix: params.market.creationTimeUnix,
    maturityTimeUnix: params.market.resolutionTimeUnix,
    nowUnix,
  });

  const quote = quoteSellOutcome({
    side: params.side,
    sharesInUi: params.sharesUi,
    feeBps: params.market.feeBps,
    yesReserveRaw: params.market.yesReserveRaw,
    noReserveRaw: params.market.noReserveRaw,
    effectiveLiquidityFloat: effL,
  });
  if (!quote) {
    return { ok: false, error: 'Unable to compute simulated sell quote.' };
  }

  const sellingYes = params.side === 'yes';
  const swapOutApprox = Math.max(0, quote.mergedPairsRaw);
  const nextYesReserve = sellingYes
    ? params.market.yesReserveRaw + quote.optimalSwapKRaw
    : Math.max(1000, params.market.yesReserveRaw - swapOutApprox);
  const nextNoReserve = sellingYes
    ? Math.max(1000, params.market.noReserveRaw - swapOutApprox)
    : params.market.noReserveRaw + quote.optimalSwapKRaw;

  const nextYesProb = computeImpliedYesProbability(nextYesReserve, nextNoReserve, effL);

  const nextPos = {
    yesRaw: sellingYes ? prevPos.yesRaw - sharesInRaw : prevPos.yesRaw,
    noRaw: sellingYes ? prevPos.noRaw : prevPos.noRaw - sharesInRaw,
  };

  const simTx = createSimulatedTxId('sim_pm_sell');
  const nowIso = new Date().toISOString();

  const updatedMarket: PredictionMarket = {
    ...params.market,
    yesReserveRaw: nextYesReserve,
    noReserveRaw: nextNoReserve,
    totalCollateralRaw: Math.max(0, params.market.totalCollateralRaw - quote.expectedCollateralOutRaw),
    yesProbability: nextYesProb,
    noProbability: 1 - nextYesProb,
    updatedAt: nowIso,
    executionMode: 'simulated',
  };

  const updatedWallet: SimulatedTokenWallet = {
    ...params.wallet,
    usdcRaw: params.wallet.usdcRaw + quote.expectedCollateralOutRaw,
    positionsByMarket: {
      ...params.wallet.positionsByMarket,
      [params.market.id]: nextPos,
    },
  };

  const trade: MarketTradeRecord = {
    id: `tr_sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    marketId: params.market.id,
    onChainMarketId: params.market.onChainMarketId,
    marketTitle: params.market.title,
    traderUid: params.traderUid,
    traderUsername: params.traderUsername,
    walletPubkey: 'SIMULATED_DEMO_WALLET',
    action: sellingYes ? 'sell_yes' : 'sell_no',
    collateralAmountRaw: quote.expectedCollateralOutRaw,
    sharesAmountRaw: sharesInRaw,
    feeAmountRaw: quote.feeRaw,
    impliedProbabilityAfter: nextYesProb,
    txSignature: simTx,
    explorerUrl: undefined,
    status: 'simulated',
    isSimulated: true,
    createdAt: nowIso,
  };

  return { ok: true, updatedMarket, updatedWallet, trade };
}

export function executeSimulatedRedeem(params: {
  market: PredictionMarket;
  wallet: SimulatedTokenWallet;
  traderUid: string;
  traderUsername: string;
}): {
  ok: true;
  updatedWallet: SimulatedTokenWallet;
  trade: MarketTradeRecord;
  redeemedRaw: number;
} | { ok: false; error: string } {
  if (!params.market.resolved || params.market.winningOutcome === null) {
    return { ok: false, error: 'Market must be resolved before redeeming simulated shares.' };
  }
  const prevPos = params.wallet.positionsByMarket[params.market.id] || { yesRaw: 0, noRaw: 0 };
  const winningRaw = params.market.winningOutcome ? prevPos.yesRaw : prevPos.noRaw;
  if (winningRaw <= 0) {
    return { ok: false, error: 'You hold zero winning SIMULATED shares in this market.' };
  }

  const nextPos = {
    yesRaw: params.market.winningOutcome ? 0 : prevPos.yesRaw,
    noRaw: params.market.winningOutcome ? prevPos.noRaw : 0,
  };

  const simTx = createSimulatedTxId('sim_pm_redeem');
  const nowIso = new Date().toISOString();

  const updatedWallet: SimulatedTokenWallet = {
    ...params.wallet,
    usdcRaw: params.wallet.usdcRaw + winningRaw,
    positionsByMarket: {
      ...params.wallet.positionsByMarket,
      [params.market.id]: nextPos,
    },
  };

  const trade: MarketTradeRecord = {
    id: `tr_sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    marketId: params.market.id,
    onChainMarketId: params.market.onChainMarketId,
    marketTitle: params.market.title,
    traderUid: params.traderUid,
    traderUsername: params.traderUsername,
    walletPubkey: 'SIMULATED_DEMO_WALLET',
    action: 'redeem',
    collateralAmountRaw: winningRaw,
    sharesAmountRaw: winningRaw,
    feeAmountRaw: 0,
    impliedProbabilityAfter: params.market.winningOutcome ? 1 : 0,
    txSignature: simTx,
    explorerUrl: undefined,
    status: 'simulated',
    isSimulated: true,
    createdAt: nowIso,
  };

  return { ok: true, updatedWallet, trade, redeemedRaw: winningRaw };
}

export function executeSimulatedCreateMarket(params: {
  nextNumId: number;
  wallet: SimulatedTokenWallet;
  creatorUid: string;
  creatorUsername: string;
  title: string;
  description: string;
  category: PredictionCategoryId;
  closingTimeIso: string;
  resolutionRules: string;
  evidenceSource: string;
  initialLiquidityUsdc: number;
  initialProbPct: number;
  feeBps: number;
  isDynamic: boolean;
  imageUrl?: string;
}): {
  ok: true;
  market: PredictionMarket;
  updatedWallet: SimulatedTokenWallet;
  trade: MarketTradeRecord;
} | { ok: false; error: string } {
  const liquidityRaw = Math.floor(params.initialLiquidityUsdc * TOKEN_DECIMALS_FACTOR);
  if (liquidityRaw > params.wallet.usdcRaw) {
    return {
      ok: false,
      error: `Insufficient DEMO USDC collateral (need ${params.initialLiquidityUsdc.toFixed(2)} DEMO USDC).`,
    };
  }

  const nowIso = new Date().toISOString();
  const nowUnix = Math.floor(Date.now() / 1000);
  const resUnix = Math.floor(Date.parse(params.closingTimeIso) / 1000);
  const prob = Math.min(0.95, Math.max(0.05, params.initialProbPct / 100));
  const pool = buildPoolParams(params.initialLiquidityUsdc, prob, params.feeBps);
  const marketId = `demo_pm_${params.nextNumId}`;
  const simTx = createSimulatedTxId('sim_pm_create');

  const market: PredictionMarket = {
    id: marketId,
    onChainMarketId: params.nextNumId,
    marketPda: `SIM_MARKET_${params.nextNumId}`,
    poolPda: `SIM_POOL_${params.nextNumId}`,
    yesMint: `SIM_YES_MINT_${params.nextNumId}`,
    noMint: `SIM_NO_MINT_${params.nextNumId}`,
    lpMint: `SIM_LP_MINT_${params.nextNumId}`,
    collateralMint: 'SIM_DEMO_USDC',
    collateralSymbol: 'USDC',
    collateralDecimals: 6,
    authorityPubkey: 'SIM_DEMO_AUTHORITY',
    creatorUid: params.creatorUid,
    creatorUsername: params.creatorUsername,
    title: params.title.trim(),
    description: params.description.trim(),
    category: params.category,
    closingTime: params.closingTimeIso,
    resolutionTimeUnix: resUnix,
    resolutionRules: params.resolutionRules.trim(),
    evidenceSource: params.evidenceSource.trim(),
    resolverRole: 'market_creator_authority',
    resolverDisclosure:
      'SIMULATED DEMO MARKET AUTHORITY — this market runs in DEMO MODE with simulated collateral only.',
    disputeWindowHours: 24,
    status: 'Open',
    resolved: false,
    winningOutcome: null,
    hasPool: true,
    isDynamic: params.isDynamic,
    feeBps: params.feeBps,
    yesReserveRaw: pool.yesReserveRaw,
    noReserveRaw: pool.noReserveRaw,
    totalCollateralRaw: pool.totalCollateralRaw,
    liquidityParamRaw: pool.liquidityParamRaw,
    initialLiquidityRaw: pool.initialLiquidityRaw,
    creationTimeUnix: nowUnix,
    yesProbability: prob,
    noProbability: 1 - prob,
    imageUrl: params.imageUrl?.trim() || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
    onChainSynced: false,
    isDemoData: true,
    executionMode: 'simulated',
  };

  const updatedWallet: SimulatedTokenWallet = {
    ...params.wallet,
    usdcRaw: params.wallet.usdcRaw - liquidityRaw,
  };

  const trade: MarketTradeRecord = {
    id: `tr_sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    marketId,
    onChainMarketId: params.nextNumId,
    marketTitle: market.title,
    traderUid: params.creatorUid,
    traderUsername: params.creatorUsername,
    walletPubkey: 'SIMULATED_DEMO_WALLET',
    action: 'create_market',
    collateralAmountRaw: liquidityRaw,
    sharesAmountRaw: liquidityRaw,
    feeAmountRaw: 0,
    impliedProbabilityAfter: prob,
    txSignature: simTx,
    explorerUrl: undefined,
    status: 'simulated',
    isSimulated: true,
    createdAt: nowIso,
  };

  return { ok: true, market, updatedWallet, trade };
}

export function generateDemoVeriBotReply(params: {
  message: string;
  context?: {
    activeTab?: string;
    challengeTitle?: string;
    marketTitle?: string;
    pmAmmYesPct?: number;
    userAccuracyPct?: number | null;
    userResolvedCount?: number;
  };
}): string {
  const lower = params.message.toLowerCase();

  if (/(private key|seed phrase|secret key|mnemonic)/.test(lower)) {
    return '[DEMO / Offline VeriBot] Security reminder: NEVER share private keys or seed phrases with anyone, including VeriBot or support staff. Veri-Fi only interacts via Phantom/Solflare wallet signing in live Devnet mode or the Simulated Solana Adapter in Demo Mode.';
  }

  const contextNote = params.context?.marketTitle
    ? `Active Market: "${params.context.marketTitle}" (${params.context.pmAmmYesPct ?? 50}% YES).`
    : params.context?.challengeTitle
    ? `Active Challenge: "${params.context.challengeTitle}".`
    : `Current section: ${params.context?.activeTab || 'home'}.`;

  if (/(crowdcall|call first|consensus|accuracy)/.test(lower)) {
    return `[DEMO / Offline VeriBot — GEMINI_API_KEY unconfigured]\n${contextNote}\n\n• CrowdCall ("Call First, Reveal Later") hides crowd YES/NO consensus until you submit your own YES/NO prediction + confidence (50%–99%) or the market resolves.\n• Accuracy % is graded strictly on your immutable original call so early forecasts stay verifiable.`;
  }

  if (/(pm-amm|amm|usdc|probability|liquidity|slippage|redeem)/.test(lower)) {
    return `[DEMO / Offline VeriBot — GEMINI_API_KEY unconfigured]\n${contextNote}\n\n• Markets use PREDICT's Gaussian pm-AMM pricing curve. In DEMO MODE without configured Devnet program IDs, trades use SIMULATED DEMO USDC and are tagged SIMULATED (never claimed as confirmed Solana Devnet transactions).\n• Once a market resolves, winning shares redeem 1:1 for collateral.`;
  }

  if (/(challenge|escrow|rule|fee|wallet|withdraw)/.test(lower)) {
    return `[DEMO / Offline VeriBot — GEMINI_API_KEY unconfigured]\n${contextNote}\n\n• Challenge Someone supports Sports, Location, Truth or Dare, Movie Predictions, Chess, Coding, Skill, Fitness, General Knowledge, and Custom rules (Casino & Poker remain Coming Soon/disabled).\n• Live App Wallet withdrawals apply a 2% App Fee separate from Solana network fees; in Demo Mode, balances & ledger items are clearly tagged SIMULATED.`;
  }

  return `[DEMO / Offline VeriBot — GEMINI_API_KEY unconfigured]\n${contextNote}\n\nI can explain CrowdCall predictions, Gaussian pm-AMM math, Challenge Someone rules, or Simulated vs Devnet wallet states while GEMINI_API_KEY is unset. Remember: Demo Mode trades and balances are SIMULATED and never represent confirmed on-chain transactions.`;
}
