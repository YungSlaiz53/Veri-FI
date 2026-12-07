import {
  ArrowUpRight,
  Compass,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Swords,
  Wallet,
} from 'lucide-react';
import { useVeriFi } from '../lib/store';
import {
  formatMicroUnits,
  formatPredictionCategory,
  PREDICTION_CATEGORIES,
} from '../utils/pmAmmMath';
import { formatCategoryLabel, formatSol } from '../utils/escrowLogic';
import { getExplorerAddressUrl, isSafeExplorerTarget, shortenAddress } from '../lib/solana';

export function MarketDiscoveryHome() {
  const {
    authMode,
    currentUser,
    markets,
    marketTrades,
    crowdCallPredictions,
    challenges,
    wallet,
    walletTokenBalances,
    simulatedWallet,
    devnetInfo,
    runtimeConfig,
    isSimulatedMode,
    userPositions,
    pmAmmMarketCount,
    pmAmmSyncLoading,
    pmAmmRpcError,
    refreshOnChainMarkets,
    openMarketDetail,
    setActiveTab,
  } = useVeriFi();

  const openPositionsCount = Object.values(userPositions).filter(
    (p) => p.yesRaw > 0 || p.noRaw > 0 || p.lpRaw > 0
  ).length;

  const featuredMarkets = [...markets]
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
    .slice(0, 6);
  const arenaPreview = challenges
    .filter((c) => c.status === 'Open' || c.status === 'Awaiting Acceptance' || c.status === 'Active')
    .slice(0, 3);
  const myCallsCount = crowdCallPredictions.filter((p) => p.userId === currentUser.uid).length;
  const incomingInvitesCount = challenges.filter(
    (c) => c.status === 'Awaiting Acceptance' && c.invitedUid === currentUser.uid
  ).length;

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={currentUser.avatarUrl}
            alt={currentUser.displayName}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-2xl object-cover border border-white/15 shrink-0"
          />
          <div>
            <h1 className="text-2xl font-bold text-white">
              Welcome, {currentUser.nickname || currentUser.displayName}
            </h1>
            <p className="text-xs text-slate-400">
              @{currentUser.username} ·{' '}
              {devnetInfo.adapterMode === 'simulated'
                ? 'DEMO MODE (Simulated pm-AMM & Escrow Adapter)'
                : 'Solana Devnet PREDICT pm-AMM'}{' '}
              · {authMode === 'demo' ? 'Guest Workspace' : 'Account Session'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshOnChainMarkets(true)}
            disabled={pmAmmSyncLoading}
            className="px-3.5 py-2.5 rounded-xl bg-[#0D101B] hover:bg-[#141A2E] border border-white/15 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${pmAmmSyncLoading ? 'animate-spin' : ''}`} />
            {isSimulatedMode ? 'Refresh Markets' : 'Sync Devnet'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('crowdcall')}
            className="px-4 py-2.5 rounded-xl bg-[#0D101B] hover:bg-[#141A2E] border border-sky-500/35 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4 text-sky-400" />
            CrowdCall
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('challenge_arena')}
            className="px-4 py-2.5 rounded-xl bg-[#0D101B] hover:bg-[#141A2E] border border-violet-500/35 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Swords className="w-4 h-4 text-violet-400" />
            Challenge Someone
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('create_market')}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Create Market
          </button>
        </div>
      </div>

      {/* Co-Equal Flagship Experiences: Challenge Someone & CrowdCall */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#0D101B] border border-violet-500/30 p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
              <Swords className="w-4 h-4" />
              Challenge Someone · Peer-to-Peer Escrow
            </p>
            <h2 className="text-lg font-bold text-white">Direct Head-to-Head Challenges</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Challenge friends across Sports, Coding, Chess, Fitness, Skill, Location, Truth or Dare, or Custom rules with invite links and Solana escrow tracking.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
            <span className="text-xs text-slate-400 font-mono-tabular">
              {challenges.length} lobby challenges{incomingInvitesCount > 0 ? ` · ${incomingInvitesCount} awaiting you` : ''}
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('challenge_arena')}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
            >
              Open Challenge Someone
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-sky-500/30 p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              CrowdCall · Call First, Reveal Later
            </p>
            <h2 className="text-lg font-bold text-white">Independent Social Predictions</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Lock your independent YES/NO prediction and confidence before seeing crowd consensus, compare against live pm-AMM probabilities, and climb the accuracy leaderboard.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
            <span className="text-xs text-slate-400 font-mono-tabular">
              {crowdCallPredictions.length} crowd calls · {myCallsCount} yours
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('crowdcall')}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
            >
              Make a CrowdCall
            </button>
          </div>
        </div>
      </div>

      {/* Friendly Demo / Integration Status Banner */}
      {isSimulatedMode && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-xs text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="font-semibold text-amber-300">
              DEMO MODE Active — Simulated Solana Adapter &amp; Sample Markets
            </p>
            <p className="text-amber-100/80">
              {runtimeConfig?.notices[0] ||
                'External Solana RPC/Program IDs are not configured. All balances (DEMO USDC / DEMO SOL) and trades run safely in simulated mode and are not confirmed Solana transactions.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-semibold shrink-0 whitespace-nowrap"
          >
            Adapter Status
          </button>
        </div>
      )}

      {/* Primary Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
          <p className="text-xs text-slate-400">
            {currentUser.connectedSolanaPubkey && !isSimulatedMode
              ? 'Devnet Wallet (USDC / SOL)'
              : 'Simulated Demo Wallet'}
          </p>
          {currentUser.connectedSolanaPubkey && !isSimulatedMode ? (
            <>
              <p className="text-xl font-bold text-white font-mono-tabular">
                {walletTokenBalances ? `${formatMicroUnits(walletTokenBalances.usdcRaw, 2)} USDC` : 'Loading...'}
              </p>
              <p className="text-xs text-slate-400 font-mono-tabular">
                {walletTokenBalances
                  ? `${formatSol(walletTokenBalances.solLamports, 3)} SOL · ${shortenAddress(currentUser.connectedSolanaPubkey)}`
                  : shortenAddress(currentUser.connectedSolanaPubkey)}
              </p>
            </>
          ) : (
            <>
              <p className="text-xl font-bold text-amber-200 font-mono-tabular">
                {formatMicroUnits(simulatedWallet.usdcRaw, 2)} DEMO USDC
              </p>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-mono-tabular">
                  {formatSol(simulatedWallet.solLamports, 2)} DEMO SOL
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('wallet')}
                  className="text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
                >
                  <Wallet className="w-3 h-3" />
                  Wallet
                </button>
              </div>
            </>
          )}
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
          <p className="text-xs text-slate-400">
            {devnetInfo.pmAmmConfigured ? 'On-Chain pm-AMM Registry' : 'pm-AMM Market Adapter'}
          </p>
          <p className="text-xl font-bold text-white font-mono-tabular">
            {pmAmmMarketCount > 0 ? `${pmAmmMarketCount} On-Chain` : `${markets.length} ${isSimulatedMode ? 'Demo' : 'Indexed'}`}
          </p>
          {devnetInfo.pmAmmConfigured &&
          devnetInfo.pmAmmProgramId &&
          isSafeExplorerTarget(devnetInfo.pmAmmProgramId) ? (
            <a
              href={getExplorerAddressUrl(devnetInfo.pmAmmProgramId)}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 font-mono-tabular"
            >
              {shortenAddress(devnetInfo.pmAmmProgramId, 6)}
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[11px] font-semibold text-amber-300">
              SIMULATED pm-AMM (DEMO)
            </span>
          )}
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
          <p className="text-xs text-slate-400">Your Market Positions</p>
          <p className="text-xl font-bold text-emerald-300 font-mono-tabular">
            {openPositionsCount} Open{isSimulatedMode ? ' (Simulated)' : ''}
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('portfolio')}
            className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
          >
            View Portfolio &amp; Redemptions
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-1">
          <p className="text-xs text-slate-400">Challenge Arena (P2P Escrow)</p>
          <p className="text-xl font-bold text-violet-300 font-mono-tabular">
            {formatSol(wallet.availableLamports, 2)} {isSimulatedMode ? 'DEMO SOL' : 'SOL'}
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('challenge_arena')}
            className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
          >
            Open P2P Challenge Arena
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {pmAmmRpcError && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-4">
          <span>Solana Devnet RPC Notice: {pmAmmRpcError}</span>
          <button
            type="button"
            onClick={() => void refreshOnChainMarkets(true)}
            className="px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-semibold shrink-0"
          >
            Retry Sync
          </button>
        </div>
      )}

      {/* Featured Prediction Markets */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {isSimulatedMode ? 'Demo Prediction Markets' : 'Live Devnet Prediction Markets'}
            </h2>
            <p className="text-xs text-slate-400">
              {isSimulatedMode
                ? 'Implied probabilities computed by the simulated Gaussian pm-AMM using sample DEMO markets.'
                : 'Implied probabilities derived directly from live Gaussian pm-AMM reserve states on Solana Devnet.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className="text-xs font-medium text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 whitespace-nowrap"
          >
            Browse All
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {pmAmmSyncLoading && markets.length === 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-48 rounded-2xl bg-[#0D101B] border border-white/10 animate-pulse p-5"
              />
            ))}
          </div>
        ) : featuredMarkets.length === 0 ? (
          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-8 text-center space-y-3">
            <p className="text-sm text-slate-300">
              No on-chain pm-AMM markets could be loaded from Solana Devnet right now.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void refreshOnChainMarkets(true)}
                className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white"
              >
                Retry Devnet Sync
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('create_market')}
                className="px-4 py-2 rounded-xl bg-[#121728] border border-white/15 text-xs font-semibold text-white"
              >
                Create Market
              </button>
            </div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredMarkets.map((m) => {
              const yesPct = Math.round(m.yesProbability * 100);
              const noPct = 100 - yesPct;
              return (
                <div
                  key={m.id}
                  className="rounded-2xl bg-[#0D101B] border border-white/10 hover:border-violet-500/40 p-5 flex flex-col justify-between space-y-4 transition-colors"
                >
                  <div className="space-y-2">
                    {m.imageUrl && (
                      <div className="h-28 rounded-xl overflow-hidden border border-white/10 bg-[#07080D]">
                        <img
                          src={m.imageUrl}
                          alt={m.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      {(m.isDemoData || m.executionMode === 'simulated') && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300">
                          DEMO
                        </span>
                      )}
                      <span>
                        #{m.onChainMarketId} · {formatPredictionCategory(m.category)} ·{' '}
                        <span
                          className={
                            m.status === 'Resolved'
                              ? 'text-emerald-300'
                              : m.status === 'Disputed'
                              ? 'text-amber-300'
                              : 'text-sky-300'
                          }
                        >
                          {m.status}
                        </span>
                        {m.featured && <span className="text-violet-300"> · Featured</span>}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-white line-clamp-2">{m.title}</h3>
                    <p className="text-xs text-slate-400">
                      Closes {new Date(m.closingTime).toLocaleDateString()} · Pool{' '}
                      <span className="font-mono-tabular text-slate-200">
                        {formatMicroUnits(m.totalCollateralRaw, 2)} {m.collateralSymbol}
                      </span>
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-emerald-300 font-semibold">YES {yesPct}%</span>
                      <span className="text-rose-300 font-semibold">NO {noPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-rose-500/30 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${yesPct}%` }}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openMarketDetail(m.id)}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/35 text-xs font-semibold text-violet-100 transition-colors"
                      >
                        {m.resolved ? 'Inspect Outcome' : 'Trade YES / NO'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openMarketDetail(m.id, 'crowdcall')}
                        className="py-2.5 px-3 rounded-xl bg-[#07080D] hover:bg-white/5 border border-sky-500/35 text-xs font-semibold text-sky-300 transition-colors shrink-0"
                      >
                        CrowdCall
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Categories Overview + Secondary Challenge Arena & Verified Trades */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Market Categories</h2>
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              className="text-xs text-sky-400 hover:text-sky-300"
            >
              Filter in Explore
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {PREDICTION_CATEGORIES.map((cat) => {
              const count = markets.filter((m) => m.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveTab('explore')}
                  className="text-left p-3.5 rounded-xl bg-[#07080D] hover:bg-white/[0.03] border border-white/10 space-y-1 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{cat.name}</span>
                    <span className="text-xs font-mono-tabular text-sky-300">{count} live</span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2">{cat.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Swords className="w-4 h-4 text-violet-400" />
                Challenge Someone (P2P Escrow)
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('challenge_arena')}
                className="text-xs text-sky-400 hover:text-sky-300"
              >
                Open Lobby
              </button>
            </div>
            <div className="space-y-2.5">
              {arenaPreview.map((ch) => (
                <div
                  key={ch.id}
                  className="p-3 rounded-xl bg-[#07080D] border border-white/10 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400 truncate">
                      {formatCategoryLabel(ch.category)} · @{ch.creatorUsername}
                    </p>
                    <p className="text-sm font-medium text-white truncate">{ch.title}</p>
                  </div>
                  <span className="text-xs font-mono-tabular text-violet-300 shrink-0">
                    {formatSol(ch.stakeLamports, 2)} SOL
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Market Trade Activity
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('verification')}
                className="text-xs text-sky-400 hover:text-sky-300"
              >
                Verification Hub
              </button>
            </div>
            {marketTrades.length === 0 ? (
              <p className="text-xs text-slate-400">
                No session trades executed yet. Open any market to place a simulated DEMO trade or connect Phantom/Solflare on configured Devnet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {marketTrades.slice(0, 4).map((t) => {
                  const isSim = Boolean(t.isSimulated || t.status === 'simulated' || !t.explorerUrl);
                  return (
                    <div key={t.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="text-slate-200 font-medium truncate">{t.marketTitle}</p>
                        <p className="text-slate-400 flex items-center gap-1.5">
                          <span>@{t.traderUsername} · {t.action.replace('_', ' ').toUpperCase()}</span>
                          {isSim && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[10px] font-semibold text-amber-300">
                              SIMULATED
                            </span>
                          )}
                        </p>
                      </div>
                      {!isSim && t.explorerUrl && isSafeExplorerTarget(t.explorerUrl) ? (
                        <a
                          href={t.explorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-400 hover:text-sky-300 font-mono-tabular shrink-0"
                        >
                          {formatMicroUnits(t.collateralAmountRaw, 2)} USDC
                        </a>
                      ) : (
                        <span className="text-amber-200 font-mono-tabular shrink-0">
                          {formatMicroUnits(t.collateralAmountRaw, 2)} DEMO USDC
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
