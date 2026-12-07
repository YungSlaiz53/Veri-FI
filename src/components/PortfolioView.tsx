import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { useVeriFi } from '../lib/store';
import { formatMicroUnits, formatPredictionCategory } from '../utils/pmAmmMath';
import { formatSol } from '../utils/escrowLogic';
import { isSafeExplorerTarget, shortenAddress } from '../lib/solana';

export function PortfolioView() {
  const {
    currentUser,
    markets,
    userPositions,
    marketTrades,
    walletTokenBalances,
    simulatedWallet,
    isSimulatedMode,
    refreshWalletBalances,
    refreshOnChainMarkets,
    redeemPredictionMarket,
    openMarketDetail,
    setActiveTab,
  } = useVeriFi();

  const [refreshing, setRefreshing] = useState(false);
  const [redeemingMarketId, setRedeemingMarketId] = useState<string | null>(null);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshOnChainMarkets(true), refreshWalletBalances()]);
    setRefreshing(false);
  };

  const handleRedeem = async (marketId: string) => {
    setRedeemingMarketId(marketId);
    await redeemPredictionMarket(marketId);
    setRedeemingMarketId(null);
  };

  const marketsWithPositions = markets.filter((m) => {
    const pos = userPositions[m.id];
    return pos && (pos.yesRaw > 0 || pos.noRaw > 0 || pos.lpRaw > 0);
  });

  const openPositions = marketsWithPositions.filter((m) => !m.resolved);
  const redeemablePositions = marketsWithPositions.filter((m) => {
    if (!m.resolved) return false;
    const pos = userPositions[m.id];
    if (!pos) return false;
    return m.winningOutcome ? pos.yesRaw > 0 : pos.noRaw > 0;
  });

  const resolvedMarkets = markets.filter((m) => m.resolved);

  const estimatedOpenValueMicro = openPositions.reduce((acc, m) => {
    const pos = userPositions[m.id];
    if (!pos) return acc;
    return acc + pos.yesRaw * m.yesProbability + pos.noRaw * m.noProbability;
  }, 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Prediction Portfolio</h1>
          <p className="text-xs text-slate-400 mt-1">
            {isSimulatedMode
              ? 'Simulated outcome token holdings (DEMO), DEMO USDC collateral balance, and simulated redemptions.'
              : 'Live SPL / Token-2022 outcome token holdings, Devnet collateral balances, and winning share redemptions.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="px-3.5 py-2 rounded-xl bg-[#0D101B] hover:bg-[#141A2E] border border-white/15 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Balances
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white whitespace-nowrap"
          >
            Explore Markets
          </button>
        </div>
      </div>

      {/* Wallet Balance & Position Summary */}
      {!isSimulatedMode && !currentUser.connectedSolanaPubkey ? (
        <div className="rounded-2xl bg-[#0D101B] border border-sky-500/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Wallet className="w-5 h-5 text-sky-400" />
              Connect Solana Wallet for Live Positions
            </h2>
            <p className="text-xs text-slate-300">
              Veri-Fi reads real YES/NO outcome token accounts and Circle Devnet USDC directly from Solana Devnet. Connect Phantom or Solflare to inspect your positions or claim winnings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            Connect Phantom / Solflare
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
            <p className="text-xs text-slate-400">
              {isSimulatedMode ? 'Simulated Demo USDC' : 'Circle Devnet USDC'}
            </p>
            <p className="text-xl font-bold text-white font-mono-tabular">
              {!isSimulatedMode && walletTokenBalances
                ? `${formatMicroUnits(walletTokenBalances.usdcRaw, 2)} USDC`
                : `${formatMicroUnits(simulatedWallet.usdcRaw, 2)} DEMO USDC`}
            </p>
            {isSimulatedMode ? (
              <span className="inline-block px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300">
                SIMULATED BALANCE
              </span>
            ) : (
              <a
                href="https://faucet.circle.com/"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
              >
                Circle USDC Faucet
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
            <p className="text-xs text-slate-400">
              {isSimulatedMode ? 'Simulated Demo SOL' : 'Devnet SOL & USDG'}
            </p>
            <p className="text-xl font-bold text-white font-mono-tabular">
              {!isSimulatedMode && walletTokenBalances
                ? `${formatSol(walletTokenBalances.solLamports, 3)} SOL`
                : `${formatSol(simulatedWallet.solLamports, 3)} DEMO SOL`}
            </p>
            <p className="text-xs text-slate-400 font-mono-tabular">
              {!isSimulatedMode && currentUser.connectedSolanaPubkey
                ? `USDG: ${walletTokenBalances ? formatMicroUnits(walletTokenBalances.usdgRaw, 2) : '—'} · ${shortenAddress(currentUser.connectedSolanaPubkey, 4)}`
                : 'Offline-safe demo adapter'}
            </p>
          </div>

          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
            <p className="text-xs text-slate-400">Open Position Mark Value</p>
            <p className="text-xl font-bold text-emerald-300 font-mono-tabular">
              {formatMicroUnits(estimatedOpenValueMicro, 2)} {isSimulatedMode ? 'DEMO USDC' : 'USDC'}
            </p>
            <p className="text-xs text-slate-400 font-mono-tabular">
              {openPositions.length} active market{openPositions.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
            <p className="text-xs text-slate-400">Claimable Winnings</p>
            <p className="text-xl font-bold text-violet-300 font-mono-tabular">
              {redeemablePositions.length} Market{redeemablePositions.length === 1 ? '' : 's'}
            </p>
            <p className="text-xs text-slate-400">
              1 winning share = 1.00 {isSimulatedMode ? 'DEMO USDC' : 'collateral'}
            </p>
          </div>
        </div>
      )}

      {/* Open Positions */}
      <section className="rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Open Outcome Positions</h2>
          <span className="text-xs text-slate-400 font-mono-tabular">{openPositions.length} active</span>
        </div>

        {openPositions.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs text-slate-400">
              {currentUser.connectedSolanaPubkey
                ? 'No open YES, NO, or LP token positions detected in your connected wallet on Devnet.'
                : 'Connect your Phantom or Solflare wallet to load live YES/NO share balances.'}
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              className="px-4 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/35 text-xs font-semibold text-violet-100"
            >
              Browse Live Prediction Markets
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-3 px-6 font-medium">Market</th>
                  <th className="py-3 px-4 font-medium text-right">YES Shares</th>
                  <th className="py-3 px-4 font-medium text-right">NO Shares</th>
                  <th className="py-3 px-4 font-medium text-right">LP Tokens</th>
                  <th className="py-3 px-4 font-medium text-right">Implied YES</th>
                  <th className="py-3 px-4 font-medium text-right">Est. Value</th>
                  <th className="py-3 px-6 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {openPositions.map((m) => {
                  const pos = userPositions[m.id];
                  const markMicro = pos.yesRaw * m.yesProbability + pos.noRaw * m.noProbability;
                  return (
                    <tr key={m.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-6">
                        <p className="font-medium text-white flex items-center gap-1.5">
                          {(m.isDemoData || m.executionMode === 'simulated') && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300 shrink-0">
                              DEMO
                            </span>
                          )}
                          <span>{m.title}</span>
                        </p>
                        <p className="text-slate-400">
                          #{m.onChainMarketId} · {formatPredictionCategory(m.category)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-emerald-300">
                        {formatMicroUnits(pos.yesRaw, 2)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-rose-300">
                        {formatMicroUnits(pos.noRaw, 2)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-sky-300">
                        {formatMicroUnits(pos.lpRaw, 2)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-white">
                        {Math.round(m.yesProbability * 100)}%
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-white font-semibold">
                        {formatMicroUnits(markMicro, 2)} {m.collateralSymbol}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => openMarketDetail(m.id)}
                          className="px-3 py-1.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 text-xs font-semibold text-violet-200"
                        >
                          Trade / Manage
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Resolved Markets & Redeem Winnings */}
      <section className="rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Resolved Markets &amp; Claim Winnings
          </h2>
          <span className="text-xs text-slate-400 font-mono-tabular">
            {resolvedMarkets.length} settled on-chain
          </span>
        </div>

        {resolvedMarkets.length === 0 ? (
          <div className="p-6 text-xs text-slate-400">
            No resolved on-chain pm-AMM markets found yet. Once a market passes its closing time and is finalized via <span className="font-mono-tabular text-slate-200">resolve_market</span>, winning share holders can claim collateral here.
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {resolvedMarkets.map((m) => {
              const pos = userPositions[m.id] || { yesRaw: 0, noRaw: 0, lpRaw: 0 };
              const winningRaw = m.winningOutcome ? pos.yesRaw : pos.noRaw;
              return (
                <div
                  key={m.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400">
                      Market #{m.onChainMarketId} ·{' '}
                      <span className="text-emerald-300 font-semibold">
                        Outcome: {m.winningOutcome ? 'YES' : 'NO'}
                      </span>
                    </p>
                    <p className="text-sm font-semibold text-white">{m.title}</p>
                    <p className="text-xs text-slate-400 font-mono-tabular">
                      Your Winning Shares: {formatMicroUnits(winningRaw, 2)} {m.winningOutcome ? 'YES' : 'NO'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openMarketDetail(m.id)}
                      className="px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-slate-200 hover:text-white"
                    >
                      Inspect
                    </button>
                    {winningRaw > 0 &&
                      (isSimulatedMode ||
                        m.executionMode === 'simulated' ||
                        Boolean(currentUser.connectedSolanaPubkey)) && (
                      <button
                        type="button"
                        disabled={redeemingMarketId === m.id}
                        onClick={() => void handleRedeem(m.id)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white"
                      >
                        {redeemingMarketId === m.id
                          ? 'Redeeming...'
                          : m.executionMode === 'simulated' || isSimulatedMode
                          ? 'Claim Simulated Winnings'
                          : 'Claim Winnings'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Prediction Market Trade History */}
      <section className="rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Prediction Market Trade History</h2>
          <span className="text-xs text-slate-400 font-mono-tabular">{marketTrades.length} entries</span>
        </div>

        {marketTrades.length === 0 ? (
          <div className="p-6 text-xs text-slate-400">
            Trade, market creation, and redemption activity appears here clearly tagged as SIMULATED (Demo Mode) or Devnet Confirmed.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-3 px-6 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">Market</th>
                  <th className="py-3 px-4 font-medium text-right">Collateral</th>
                  <th className="py-3 px-4 font-medium text-right">Shares</th>
                  <th className="py-3 px-4 font-medium text-right">Fee</th>
                  <th className="py-3 px-6 font-medium text-right">Status / Explorer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {marketTrades.map((t) => {
                  const isSim = Boolean(t.isSimulated || t.status === 'simulated' || !t.explorerUrl);
                  return (
                    <tr key={t.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-6 font-semibold text-white uppercase">
                        {t.action.replace('_', ' ')}
                      </td>
                      <td className="py-3 px-4 text-slate-300 max-w-xs truncate">{t.marketTitle}</td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-white">
                        {formatMicroUnits(t.collateralAmountRaw, 2)} {isSim ? 'DEMO USDC' : 'USDC'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-slate-200">
                        {formatMicroUnits(t.sharesAmountRaw, 2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-amber-300">
                        {formatMicroUnits(t.feeAmountRaw, 4)}
                      </td>
                      <td className="py-3 px-6 text-right">
                        {!isSim && t.explorerUrl && isSafeExplorerTarget(t.explorerUrl) ? (
                          <a
                            href={t.explorerUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                          >
                            Devnet Tx
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300">
                            SIMULATED
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
