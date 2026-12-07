import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidSolanaBase58Address,
  resolveVeriFiEnvConfig,
  validateDevnetRpcUrl,
} from './envConfig.ts';
import {
  createDemoPredictionMarkets,
  deriveSimulatedEscrowPda,
  executeSimulatedBuy,
  executeSimulatedCreateMarket,
  executeSimulatedRedeem,
  executeSimulatedSell,
  generateDemoVeriBotReply,
  INITIAL_SIMULATED_WALLET,
} from './simulatedSolanaAdapter.ts';
import { TOKEN_DECIMALS_FACTOR } from './pmAmmMath.ts';

test('resolveVeriFiEnvConfig activates DEMO_MODE and simulated Solana adapter with zero env vars', () => {
  const resolved = resolveVeriFiEnvConfig({ DEMO_MODE: 'true' });
  const cfg = resolved.publicConfig;

  assert.equal(cfg.demoMode, true);
  assert.equal(cfg.solanaAdapterMode, 'simulated');
  assert.equal(cfg.mainnetBlocked, false);
  assert.equal(cfg.services.solanaRpc.configured, false);
  assert.equal(cfg.services.solanaRpc.url, null);
  assert.equal(cfg.services.escrowProgram.configured, false);
  assert.equal(cfg.services.escrowProgram.programId, null);
  assert.equal(cfg.services.escrowProgram.treasuryPubkey, null);
  assert.equal(cfg.services.pmAmm.configured, false);
  assert.equal(cfg.services.pmAmm.programId, null);
  assert.equal(cfg.services.pmAmm.usdcMint, null);
  assert.equal(cfg.services.sportsData.configured, false);
  assert.equal(cfg.services.sportsData.mode, 'demo_sample');
  assert.equal(cfg.services.geminiAi.configured, false);
  assert.equal(cfg.services.geminiAi.mode, 'demo_offline');
  assert.ok(cfg.notices.length >= 4);
});

test('missing SOLANA_RPC_URL or SOLANA_PROGRAM_ID falls back to simulated adapter even when DEMO_MODE=false', () => {
  const missingRpc = resolveVeriFiEnvConfig({
    DEMO_MODE: 'false',
    SOLANA_PROGRAM_ID: '11111111111111111111111111111111',
  });
  assert.equal(missingRpc.publicConfig.solanaAdapterMode, 'simulated');
  assert.equal(missingRpc.publicConfig.demoMode, true);

  const missingProgram = resolveVeriFiEnvConfig({
    DEMO_MODE: 'false',
    SOLANA_RPC_URL: 'https://api.devnet.solana.com',
  });
  assert.equal(missingProgram.publicConfig.solanaAdapterMode, 'simulated');
  assert.equal(missingProgram.publicConfig.services.escrowProgram.programId, null);
});

test('validateDevnetRpcUrl blocks mainnet-beta URLs and never silently switches to mainnet', () => {
  const blocked = validateDevnetRpcUrl('https://api.mainnet-beta.solana.com');
  assert.equal(blocked.configured, false);
  assert.equal(blocked.mainnetBlocked, true);
  assert.equal(blocked.url, null);

  const devnet = validateDevnetRpcUrl('https://api.devnet.solana.com');
  assert.equal(devnet.configured, true);
  assert.equal(devnet.mainnetBlocked, false);
  assert.equal(devnet.url, 'https://api.devnet.solana.com');
});

test('valid Devnet production config enables devnet adapter and live optional services without exposing secrets', () => {
  const samplePubkey = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
  const resolved = resolveVeriFiEnvConfig({
    DEMO_MODE: 'false',
    SOLANA_RPC_URL: 'https://api.devnet.solana.com',
    SOLANA_PROGRAM_ID: samplePubkey,
    VERIFI_TREASURY_PUBKEY: samplePubkey,
    SOLANA_PM_AMM_PROGRAM_ID: samplePubkey,
    SOLANA_DEVNET_USDC_MINT: samplePubkey,
    SPORTS_DATA_API_KEY: 'test_sports_secret',
    GEMINI_API_KEY: 'test_gemini_secret',
  });

  const cfg = resolved.publicConfig;
  assert.equal(cfg.solanaAdapterMode, 'devnet');
  assert.equal(cfg.demoMode, false);
  assert.equal(cfg.services.escrowProgram.configured, true);
  assert.equal(cfg.services.pmAmm.configured, true);
  assert.equal(cfg.services.sportsData.mode, 'live_api');
  assert.equal(cfg.services.geminiAi.mode, 'live_gemini');
  assert.equal(JSON.stringify(cfg).includes('test_sports_secret'), false);
  assert.equal(JSON.stringify(cfg).includes('test_gemini_secret'), false);
});

test('isValidSolanaBase58Address validates Base58 format strictly', () => {
  assert.equal(isValidSolanaBase58Address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'), true);
  assert.equal(isValidSolanaBase58Address('not-a-valid-pubkey-0OIl'), false);
  assert.equal(isValidSolanaBase58Address(''), false);
});

test('simulated Solana adapter keeps all simulated trades, markets, PDAs, and redemptions clearly labeled SIMULATED', () => {
  const markets = createDemoPredictionMarkets();
  assert.ok(markets.length >= 6);
  for (const m of markets) {
    assert.equal(m.isDemoData, true);
    assert.equal(m.executionMode, 'simulated');
    assert.equal(m.onChainSynced, false);
  }

  const pda = deriveSimulatedEscrowPda('chl_test_1');
  assert.equal(pda.simulated, true);
  assert.equal(pda.explorerAddressUrl, null);
  assert.ok(pda.challengePda.startsWith('SIM_PDA_'));

  const openMarket = markets.find((m) => m.id === 'demo_pm_1')!;
  const buy = executeSimulatedBuy({
    market: openMarket,
    wallet: INITIAL_SIMULATED_WALLET,
    side: 'yes',
    collateralUi: 10,
    traderUid: 'demo_user_alex',
    traderUsername: 'alex_sol',
  });
  assert.equal(buy.ok, true);
  if (!buy.ok) return;

  assert.equal(buy.trade.status, 'simulated');
  assert.equal(buy.trade.isSimulated, true);
  assert.equal(buy.trade.explorerUrl, undefined);
  assert.ok(buy.trade.txSignature.startsWith('sim_pm_buy_'));
  assert.equal(buy.updatedWallet.usdcRaw, INITIAL_SIMULATED_WALLET.usdcRaw - 10 * TOKEN_DECIMALS_FACTOR);
  assert.ok(buy.updatedMarket.yesProbability > openMarket.yesProbability);

  const sell = executeSimulatedSell({
    market: buy.updatedMarket,
    wallet: buy.updatedWallet,
    side: 'yes',
    sharesUi: 5,
    traderUid: 'demo_user_alex',
    traderUsername: 'alex_sol',
  });
  assert.equal(sell.ok, true);
  if (sell.ok) {
    assert.equal(sell.trade.status, 'simulated');
    assert.equal(sell.trade.isSimulated, true);
    assert.equal(sell.trade.explorerUrl, undefined);
  }

  const created = executeSimulatedCreateMarket({
    nextNumId: 1099,
    wallet: INITIAL_SIMULATED_WALLET,
    creatorUid: 'demo_user_alex',
    creatorUsername: 'alex_sol',
    title: 'DEMO: Simulated market creation check',
    description: 'Testing simulated pool creation without Devnet RPC.',
    category: 'technology',
    closingTimeIso: new Date(Date.now() + 86_400_000).toISOString(),
    resolutionRules: 'Resolves YES if verified in demo test.',
    evidenceSource: 'https://github.com/anza-xyz',
    initialLiquidityUsdc: 20,
    initialProbPct: 55,
    feeBps: 100,
    isDynamic: true,
  });
  assert.equal(created.ok, true);
  if (created.ok) {
    assert.equal(created.market.isDemoData, true);
    assert.equal(created.trade.status, 'simulated');
    assert.equal(created.trade.explorerUrl, undefined);
  }

  const resolvedMarket = markets.find((m) => m.id === 'demo_pm_resolved_1')!;
  const redeemed = executeSimulatedRedeem({
    market: resolvedMarket,
    wallet: INITIAL_SIMULATED_WALLET,
    traderUid: 'demo_user_alex',
    traderUsername: 'alex_sol',
  });
  assert.equal(redeemed.ok, true);
  if (redeemed.ok) {
    assert.equal(redeemed.trade.status, 'simulated');
    assert.equal(redeemed.trade.explorerUrl, undefined);
    assert.equal(redeemed.redeemedRaw, 40 * TOKEN_DECIMALS_FACTOR);
  }

  const offlineReply = generateDemoVeriBotReply({ message: 'How does CrowdCall work?' });
  assert.ok(offlineReply.includes('DEMO / Offline VeriBot'));
});
