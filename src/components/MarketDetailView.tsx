import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Flag,
  MessageSquare,
  Reply,
  Scale,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useVeriFi } from '../lib/store';
import {
  computeEffectiveLiquidityFloat,
  formatMicroUnits,
  formatPredictionCategory,
  formatResolverRoleLabel,
  quoteBuyOutcome,
  quoteSellOutcome,
} from '../utils/pmAmmMath';
import { computeCrowdConsensus } from '../utils/crowdCallLogic';
import { getExplorerAddressUrl, isSafeExplorerTarget, isSimulatedIdentifier, shortenAddress } from '../lib/solana';

export function MarketDetailView() {
  const {
    markets,
    selectedMarketId,
    setActiveTab,
    openMarketDetail,
    currentUser,
    users,
    walletTokenBalances,
    simulatedWallet,
    isSimulatedMode,
    userPositions,
    marketTrades,
    marketComments,
    marketDisputes,
    marketAuditLogs,
    crowdCallPredictions,
    predictionGroups,
    tradePredictionMarket,
    redeemPredictionMarket,
    resolvePredictionMarket,
    submitMarketDispute,
    addMarketComment,
    reportMarketComment,
    shareToUserChat,
    pushToast,
  } = useVeriFi();

  const market = markets.find((m) => m.id === selectedMarketId) || markets[0];

  const [tradeMode, setTradeMode] = useState<'buy' | 'sell'>('buy');
  const [tradeSide, setTradeSide] = useState<'yes' | 'no'>('yes');
  const [amountInput, setAmountInput] = useState('5');
  const [tradingBusy, setTradingBusy] = useState(false);

  const [commentBody, setCommentBody] = useState('');
  const [commentStance, setCommentStance] = useState<'YES' | 'NO' | 'NEUTRAL'>('NEUTRAL');
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [shareChatUid, setShareChatUid] = useState(() => {
    const peer = users.find((u) => u.uid !== currentUser.uid && u.status === 'active');
    return peer?.uid || '';
  });

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeEvidenceUrl, setDisputeEvidenceUrl] = useState('');

  const [resolveOutcome, setResolveOutcome] = useState<boolean>(true);
  const [resolveEvidenceUrl, setResolveEvidenceUrl] = useState('');
  const [resolveNotes, setResolveNotes] = useState('');

  const effL = useMemo(() => {
    if (!market) return 0;
    return computeEffectiveLiquidityFloat({
      liquidityParamRaw: market.liquidityParamRaw,
      isDynamic: market.isDynamic,
      creationTimeUnix: market.creationTimeUnix,
      maturityTimeUnix: market.resolutionTimeUnix,
    });
  }, [market]);

  const buyQuote = useMemo(() => {
    if (!market || tradeMode !== 'buy') return null;
    return quoteBuyOutcome({
      side: tradeSide,
      collateralInUi: Number(amountInput),
      feeBps: market.feeBps,
      yesReserveRaw: market.yesReserveRaw,
      noReserveRaw: market.noReserveRaw,
      effectiveLiquidityFloat: effL,
    });
  }, [market, tradeMode, tradeSide, amountInput, effL]);

  const sellQuote = useMemo(() => {
    if (!market || tradeMode !== 'sell') return null;
    return quoteSellOutcome({
      side: tradeSide,
      sharesInUi: Number(amountInput),
      feeBps: market.feeBps,
      yesReserveRaw: market.yesReserveRaw,
      noReserveRaw: market.noReserveRaw,
      effectiveLiquidityFloat: effL,
    });
  }, [market, tradeMode, tradeSide, amountInput, effL]);

  if (!market) {
    return (
      <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-10 text-center space-y-3">
        <p className="text-sm text-slate-300">Select a prediction market from Explore Markets to inspect and trade.</p>
        <button
          type="button"
          onClick={() => setActiveTab('explore')}
          className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white"
        >
          Explore Markets
        </button>
      </div>
    );
  }

  const isSimulatedMarket = Boolean(
    isSimulatedMode ||
      market.isDemoData ||
      market.executionMode === 'simulated' ||
      isSimulatedIdentifier(market.marketPda)
  );
  const pos = userPositions[market.id] || { yesRaw: 0, noRaw: 0, lpRaw: 0 };
  const yesPct = Math.round(market.yesProbability * 100);
  const noPct = 100 - yesPct;
  const nowUnix = Math.floor(Date.now() / 1000);
  const pastClosing = nowUnix >= market.resolutionTimeUnix;
  const isAuthority = Boolean(
    (currentUser.connectedSolanaPubkey &&
      currentUser.connectedSolanaPubkey === market.authorityPubkey) ||
      (isSimulatedMarket &&
        (market.creatorUid === currentUser.uid || market.authorityPubkey.startsWith('SIM_')))
  );

  const relatedTrades = marketTrades.filter((t) => t.marketId === market.id);
  const relatedComments = marketComments.filter(
    (c) => c.marketId === market.id && c.moderationStatus !== 'hidden'
  );
  const topLevelComments = relatedComments.filter((c) => !c.parentCommentId);
  const repliesByParent = relatedComments.reduce<Record<string, typeof relatedComments>>(
    (acc, c) => {
      if (c.parentCommentId) {
        if (!acc[c.parentCommentId]) acc[c.parentCommentId] = [];
        acc[c.parentCommentId].push(c);
      }
      return acc;
    },
    {}
  );
  const crowdConsensus = computeCrowdConsensus({
    market,
    predictions: crowdCallPredictions,
    viewerUid: currentUser.uid,
    groupsById: new Map(predictionGroups.map((g) => [g.id, g])),
  });
  const sharePeers = users.filter((u) => u.uid !== currentUser.uid && u.status === 'active');
  const relatedDisputes = marketDisputes.filter((d) => d.marketId === market.id);
  const relatedLogs = marketAuditLogs.filter((l) => l.marketId === market.id);

  const handleTradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTradingBusy(true);
    await tradePredictionMarket({
      marketId: market.id,
      mode: tradeMode,
      side: tradeSide,
      amountUi: Number(amountInput),
    });
    setTradingBusy(false);
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTradingBusy(true);
    await resolvePredictionMarket({
      marketId: market.id,
      winningOutcome: resolveOutcome,
      evidenceUrl: resolveEvidenceUrl,
      notes: resolveNotes,
    });
    setTradingBusy(false);
  };

  const handleDisputeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await submitMarketDispute({
      marketId: market.id,
      reason: disputeReason,
      evidenceUrl: disputeEvidenceUrl,
    });
    if (ok) {
      setDisputeReason('');
      setDisputeEvidenceUrl('');
      setDisputeOpen(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await addMarketComment(market.id, commentBody, commentStance);
    if (ok) setCommentBody('');
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('explore')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Explore Markets
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {sharePeers.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Select friend to share market"
                value={shareChatUid}
                onChange={(e) => setShareChatUid(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#0D101B] border border-white/15 text-xs text-white"
              >
                {sharePeers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.nickname || `@${u.username}`}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  void shareToUserChat(shareChatUid || sharePeers[0].uid, {
                    kind: 'market_share',
                    body: `Check out Market #${market.onChainMarketId}: ${market.title} (YES ${yesPct}%)`,
                    marketId: market.id,
                    marketTitle: market.title,
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/35 text-xs text-sky-200 inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Send to Chat
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={async () => {
              const url = `${window.location.origin}/?market=${market.id}`;
              try {
                await navigator.clipboard.writeText(url);
                pushToast('success', 'Market link copied');
              } catch {
                pushToast('info', 'Market link', url);
              }
            }}
            className="px-3 py-1.5 rounded-lg bg-[#0D101B] border border-white/15 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
          {!isSimulatedMarket && isSafeExplorerTarget(market.marketPda) ? (
            <a
              href={getExplorerAddressUrl(market.marketPda)}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#0D101B] border border-white/15 text-xs text-sky-400 hover:text-sky-300 inline-flex items-center gap-1.5"
            >
              Solana Explorer (Devnet)
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs font-semibold text-amber-300">
              DEMO · Simulated Market
            </span>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left Column: Market Stats, Rules, Authority, Comments, Audit */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-5">
            {market.imageUrl && (
              <div className="h-48 rounded-xl overflow-hidden border border-white/10 bg-[#07080D]">
                <img
                  src={market.imageUrl}
                  alt={market.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="space-y-2">
              <p className="text-xs text-slate-400">
                {isSimulatedMarket && (
                  <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300">
                    DEMO
                  </span>
                )}
                Market #{market.onChainMarketId} · {formatPredictionCategory(market.category)} ·{' '}
                <span
                  className={
                    market.status === 'Resolved'
                      ? 'text-emerald-300 font-semibold'
                      : market.status === 'Disputed'
                      ? 'text-amber-300 font-semibold'
                      : 'text-sky-300 font-semibold'
                  }
                >
                  {market.status}
                </span>
                {market.openingTime && ` · Opens ${new Date(market.openingTime).toLocaleDateString()}`}
                {' · '}
                Closes {new Date(market.closingTime).toLocaleString()}
                {market.resolutionDeadline &&
                  ` · Resolution Due ${new Date(market.resolutionDeadline).toLocaleDateString()}`}
              </p>
              <h1 className="text-2xl font-bold text-white leading-snug">{market.title}</h1>
              <p className="text-sm text-slate-300 leading-relaxed">{market.description}</p>
            </div>

            {/* Implied Gaussian Probability Strip */}
            <div className="rounded-xl bg-[#07080D] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">YES Implied Probability</p>
                  <p className="text-2xl font-bold text-emerald-300 font-mono-tabular">{yesPct}%</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400">NO Implied Probability</p>
                  <p className="text-2xl font-bold text-rose-300 font-mono-tabular">{noPct}%</p>
                </div>
              </div>
              <div className="h-2.5 rounded-full bg-rose-500/30 overflow-hidden">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${yesPct}%` }} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/10 text-xs">
                <div>
                  <p className="text-slate-400">Pool Collateral</p>
                  <p className="font-mono-tabular text-white font-semibold">
                    {formatMicroUnits(market.totalCollateralRaw, 2)} {market.collateralSymbol}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Pool Fee</p>
                  <p className="font-mono-tabular text-white font-semibold">
                    {(market.feeBps / 100).toFixed(2)}%
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">YES Reserve</p>
                  <p className="font-mono-tabular text-slate-200">
                    {formatMicroUnits(market.yesReserveRaw, 2)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">NO Reserve</p>
                  <p className="font-mono-tabular text-slate-200">
                    {formatMicroUnits(market.noReserveRaw, 2)}
                  </p>
                </div>
              </div>
            </div>

            {market.resolved && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Finalized {isSimulatedMarket ? 'Simulated' : 'On-Chain'} Outcome:{' '}
                    {market.winningOutcome ? 'YES' : 'NO'}
                  </p>
                  {market.resolvedEvidenceUrl && (
                    <p className="text-xs text-slate-300">
                      Evidence: {market.resolvedEvidenceUrl}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={tradingBusy}
                  onClick={() => void redeemPredictionMarket(market.id)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shrink-0"
                >
                  Redeem Winning Shares
                </button>
              </div>
            )}
            {/* CrowdCall Comparison Banner (Respects Call First, Reveal Later) */}
            <div className="rounded-xl bg-[#07080D] border border-sky-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-sky-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  CrowdCall Social Consensus ({crowdConsensus.totalCalls} calls)
                </p>
                {crowdConsensus.revealed && crowdConsensus.yesPct !== null ? (
                  <p className="text-slate-300 font-mono-tabular">
                    Crowd: {crowdConsensus.yesPct}% YES · Avg Confidence {crowdConsensus.avgConfidencePct ?? 0}%
                    {crowdConsensus.viewerCall &&
                      ` · Your Original Call: ${crowdConsensus.viewerCall.originalSide} (${crowdConsensus.viewerCall.originalConfidence}%)`}
                  </p>
                ) : (
                  <p className="text-slate-400">
                    Crowd consensus is hidden until you lock your own independent CrowdCall prediction.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => openMarketDetail(market.id, 'crowdcall')}
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white shrink-0"
              >
                {crowdConsensus.viewerCall ? 'Manage CrowdCall' : 'Make CrowdCall'}
              </button>
            </div>
          </section>

          {/* Resolution Rules, Disclosed Authority & Dispute Section */}
          <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Resolution Rules & Authority Disclosure
              </h2>
              <button
                type="button"
                onClick={() => setDisputeOpen((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-[#07080D] border border-amber-500/35 text-xs font-medium text-amber-300 hover:text-amber-200 inline-flex items-center gap-1.5"
              >
                <Scale className="w-3.5 h-3.5" />
                {disputeOpen ? 'Close Dispute Form' : 'File Dispute'}
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className="text-slate-400">Rules</p>
                <p className="text-slate-200 mt-0.5 leading-relaxed">{market.resolutionRules}</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                <div>
                  <p className="text-slate-400">Authoritative Evidence Source</p>
                  <p className="text-sky-300 break-all mt-0.5">{market.evidenceSource}</p>
                </div>
                <div>
                  <p className="text-slate-400">Disclosed Resolver Role & Authority</p>
                  <p className="text-slate-200 mt-0.5">{formatResolverRoleLabel(market.resolverRole)}</p>
                  <p className="text-slate-400 font-mono-tabular mt-0.5">
                    Authority: {shortenAddress(market.authorityPubkey, 6)}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                {market.resolverDisclosure} · Administrators cannot secretly alter on-chain market outcomes.
              </p>
            </div>

            {disputeOpen && (
              <form
                onSubmit={handleDisputeSubmit}
                className="pt-4 border-t border-white/10 space-y-3"
              >
                <p className="text-xs font-semibold text-amber-300">Submit Evidence-Backed Dispute</p>
                <textarea
                  rows={2}
                  required
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Explain why the resolution rule or evidence is contested (min 10 chars)..."
                  className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  value={disputeEvidenceUrl}
                  onChange={(e) => setDisputeEvidenceUrl(e.target.value)}
                  placeholder="Public evidence URL supporting your dispute..."
                  className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white"
                >
                  Record Dispute in Public Audit Trail
                </button>
              </form>
            )}

            {/* Authority On-Chain Resolution Control (Only shown/enabled to disclosed authority after closing) */}
            {!market.resolved && (
              <div className="pt-4 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-white">On-Chain Outcome Resolution</p>
                  <span className="text-[11px] font-mono-tabular text-slate-400">
                    {pastClosing ? 'Past closing time' : 'Open until closing time'}
                  </span>
                </div>
                {isAuthority && pastClosing ? (
                  <form onSubmit={handleResolveSubmit} className="space-y-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setResolveOutcome(true)}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${
                          resolveOutcome
                            ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                            : 'bg-[#07080D] border-white/15 text-slate-300'
                        }`}
                      >
                        Resolve YES
                      </button>
                      <button
                        type="button"
                        onClick={() => setResolveOutcome(false)}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${
                          !resolveOutcome
                            ? 'bg-rose-600/25 border-rose-500 text-rose-200'
                            : 'bg-[#07080D] border-white/15 text-slate-300'
                        }`}
                      >
                        Resolve NO
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={resolveEvidenceUrl}
                      onChange={(e) => setResolveEvidenceUrl(e.target.value)}
                      placeholder="Authoritative evidence URL verifying outcome..."
                      className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={resolveNotes}
                      onChange={(e) => setResolveNotes(e.target.value)}
                      placeholder="Optional resolution summary note..."
                      className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                    />
                    <button
                      type="submit"
                      disabled={tradingBusy}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                    >
                      {isSimulatedMarket
                        ? 'Confirm Simulated Resolution (DEMO)'
                        : 'Sign resolve_market on Solana Devnet'}
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-400">
                    Restricted to disclosed authority wallet ({shortenAddress(market.authorityPubkey, 6)}) after{' '}
                    {new Date(market.closingTime).toLocaleString()}.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Community Discussion & Audit Log */}
          <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-sky-400" />
              Market Commentary ({relatedComments.length})
            </h2>

            <form onSubmit={handleCommentSubmit} className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {(['NEUTRAL', 'YES', 'NO'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setCommentStance(st)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                      commentStance === st
                        ? 'bg-violet-600 text-white'
                        : 'bg-[#07080D] border border-white/15 text-slate-300'
                    }`}
                  >
                    Stance: {st}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Share analysis, evidence links, or commentary..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
                >
                  Post
                </button>
              </div>
            </form>

            <div className="divide-y divide-white/10">
              {topLevelComments.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">No comments yet. Start the discussion above.</p>
              ) : (
                topLevelComments.map((c) => {
                  const childReplies = repliesByParent[c.id] || [];
                  return (
                    <div key={c.id} className="py-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white">
                          {c.authorNickname || `@${c.authorUsername}`}{' '}
                          {c.sideStance && c.sideStance !== 'NEUTRAL' && (
                            <span
                              className={
                                c.sideStance === 'YES' ? 'text-emerald-300' : 'text-rose-300'
                              }
                            >
                              · Backing {c.sideStance}
                            </span>
                          )}
                        </span>
                        <span className="text-slate-500">{new Date(c.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{c.body}</p>
                      <div className="flex items-center gap-3 text-[11px] text-slate-400">
                        <button
                          type="button"
                          onClick={() => {
                            setReplyToId(replyToId === c.id ? null : c.id);
                            setReplyBody('');
                          }}
                          className="hover:text-sky-300 inline-flex items-center gap-1"
                        >
                          <Reply className="w-3 h-3" />
                          Reply
                        </button>
                        {!c.reported ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReportingId(reportingId === c.id ? null : c.id);
                              setReportReason('');
                            }}
                            className="hover:text-rose-300 inline-flex items-center gap-1"
                          >
                            <Flag className="w-3 h-3" />
                            Report
                          </button>
                        ) : (
                          <span className="text-amber-300">Reported for review</span>
                        )}
                      </div>

                      {replyToId === c.id && (
                        <div className="flex gap-2 pt-1 pl-3 border-l border-violet-500/35">
                          <input
                            type="text"
                            value={replyBody}
                            onChange={(e) => setReplyBody(e.target.value)}
                            placeholder={`Reply to ${c.authorNickname || `@${c.authorUsername}`}...`}
                            className="flex-1 px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/15 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await addMarketComment(market.id, replyBody, 'NEUTRAL', c.id);
                              if (ok) {
                                setReplyBody('');
                                setReplyToId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
                          >
                            Send Reply
                          </button>
                        </div>
                      )}

                      {reportingId === c.id && (
                        <div className="flex gap-2 pt-1 pl-3 border-l border-rose-500/40">
                          <input
                            type="text"
                            value={reportReason}
                            onChange={(e) => setReportReason(e.target.value)}
                            placeholder="Reason for reporting this comment..."
                            className="flex-1 px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/15 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await reportMarketComment(c.id, market.id, reportReason);
                              if (ok) {
                                setReportReason('');
                                setReportingId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
                          >
                            Submit Report
                          </button>
                        </div>
                      )}

                      {childReplies.length > 0 && (
                        <div className="pl-4 ml-1 border-l border-white/10 space-y-2 pt-1">
                          {childReplies.map((r) => (
                            <div key={r.id} className="rounded-lg bg-[#07080D] p-2.5 text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-slate-200">
                                  {r.authorNickname || `@${r.authorUsername}`}
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {new Date(r.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-slate-300">{r.body}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Order Ticket + User Position + Recent Market Trades + Disputes/Audit */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Trade Outcome Shares</h2>
              <span className="text-xs text-slate-400 font-mono-tabular">
                {isSimulatedMarket
                  ? `SIMULATED · DEMO ${market.collateralSymbol}`
                  : `${market.collateralSymbol} Collateral`}
              </span>
            </div>

            {isSimulatedMarket && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-[11px] text-amber-200">
                Simulated trade ticket: uses DEMO USDC and updates your simulated portfolio without sending a real Solana transaction.
              </div>
            )}

            {/* Buy / Sell Mode */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#07080D] border border-white/10">
              <button
                type="button"
                onClick={() => setTradeMode('buy')}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  tradeMode === 'buy' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Buy Shares
              </button>
              <button
                type="button"
                onClick={() => setTradeMode('sell')}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  tradeMode === 'sell' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Sell Shares
              </button>
            </div>

            {/* YES / NO Side */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTradeSide('yes')}
                className={`py-3 px-3 rounded-xl border text-left transition-colors ${
                  tradeSide === 'yes'
                    ? 'bg-emerald-600/20 border-emerald-500 text-white'
                    : 'bg-[#07080D] border-white/10 text-slate-300'
                }`}
              >
                <p className="text-xs text-emerald-300 font-semibold">YES</p>
                <p className="text-base font-bold font-mono-tabular">{yesPct}%</p>
              </button>
              <button
                type="button"
                onClick={() => setTradeSide('no')}
                className={`py-3 px-3 rounded-xl border text-left transition-colors ${
                  tradeSide === 'no'
                    ? 'bg-rose-600/20 border-rose-500 text-white'
                    : 'bg-[#07080D] border-white/10 text-slate-300'
                }`}
              >
                <p className="text-xs text-rose-300 font-semibold">NO</p>
                <p className="text-base font-bold font-mono-tabular">{noPct}%</p>
              </button>
            </div>

            <form onSubmit={handleTradeSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                  <label htmlFor="trade-amount">
                    {tradeMode === 'buy'
                      ? `Spend (${isSimulatedMarket ? `DEMO ${market.collateralSymbol}` : market.collateralSymbol})`
                      : `Sell (${tradeSide.toUpperCase()} Shares)`}
                  </label>
                  <span className="font-mono-tabular">
                    {tradeMode === 'buy'
                      ? !isSimulatedMarket && walletTokenBalances
                        ? `Bal: ${formatMicroUnits(
                            market.collateralSymbol === 'USDG'
                              ? walletTokenBalances.usdgRaw
                              : walletTokenBalances.usdcRaw,
                            2
                          )} ${market.collateralSymbol}`
                        : `Bal: ${formatMicroUnits(simulatedWallet.usdcRaw, 2)} DEMO USDC`
                      : `Held: ${formatMicroUnits(
                          tradeSide === 'yes' ? pos.yesRaw : pos.noRaw,
                          2
                        )}`}
                  </span>
                </div>
                <input
                  id="trade-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white font-mono-tabular"
                />
              </div>

              {/* Pre-confirmation Quote Breakdown */}
              {tradeMode === 'buy' && buyQuote && (
                <div className="rounded-xl bg-[#07080D] border border-white/10 p-4 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Expected {tradeSide.toUpperCase()} Shares</span>
                    <span className="font-mono-tabular font-semibold text-white">
                      {formatMicroUnits(buyQuote.expectedSharesRaw, 4)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Avg Share Price</span>
                    <span className="font-mono-tabular">
                      {buyQuote.avgPricePerShare.toFixed(4)} {market.collateralSymbol}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Pool Fee ({(market.feeBps / 100).toFixed(2)}%)</span>
                    <span className="font-mono-tabular text-amber-300">
                      {formatMicroUnits(buyQuote.feeRaw, 4)} {market.collateralSymbol}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Est. Probability Shift</span>
                    <span className="font-mono-tabular">
                      {(buyQuote.probBefore * 100).toFixed(1)}% → {(buyQuote.probAfter * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-300 font-semibold pt-2 border-t border-white/10">
                    <span>Max Payout if {tradeSide.toUpperCase()} Wins</span>
                    <span className="font-mono-tabular">
                      {formatMicroUnits(buyQuote.maxPayoutRaw, 2)} {market.collateralSymbol}
                    </span>
                  </div>
                </div>
              )}

              {tradeMode === 'sell' && sellQuote && (
                <div className="rounded-xl bg-[#07080D] border border-white/10 p-4 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Estimated {market.collateralSymbol} Received</span>
                    <span className="font-mono-tabular font-semibold text-emerald-300">
                      {formatMicroUnits(sellQuote.expectedCollateralOutRaw, 4)} {market.collateralSymbol}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Pool Fee ({(market.feeBps / 100).toFixed(2)}%)</span>
                    <span className="font-mono-tabular text-amber-300">
                      {formatMicroUnits(sellQuote.feeRaw, 4)} {market.collateralSymbol}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Est. Probability Shift</span>
                    <span className="font-mono-tabular">
                      {(sellQuote.probBefore * 100).toFixed(1)}% → {(sellQuote.probAfter * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              )}

              {!market.hasPool && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>This on-chain market has not initialized a pm-AMM liquidity pool yet.</span>
                </div>
              )}

              {!isSimulatedMarket && !currentUser.connectedSolanaPubkey ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('wallet')}
                  className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
                >
                  Connect Phantom / Solflare to Trade on Devnet
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={tradingBusy || market.resolved || !market.hasPool}
                  className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white"
                >
                  {tradingBusy
                    ? isSimulatedMarket
                      ? 'Executing Simulated Trade...'
                      : 'Awaiting Wallet Signature...'
                    : market.resolved
                    ? 'Market Resolved'
                    : isSimulatedMarket
                    ? `${tradeMode === 'buy' ? 'Confirm Simulated Buy' : 'Confirm Simulated Sell'} ${tradeSide.toUpperCase()} (DEMO)`
                    : `${tradeMode === 'buy' ? 'Confirm Buy' : 'Confirm Sell'} ${tradeSide.toUpperCase()} on Devnet`}
                </button>
              )}
            </form>
          </section>

          {/* User Position */}
          <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              {isSimulatedMarket ? 'Your Simulated Position (DEMO)' : 'Your On-Chain Position'}
            </h2>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <p className="text-slate-400">YES Shares</p>
                <p className="text-base font-bold text-emerald-300 font-mono-tabular">
                  {formatMicroUnits(pos.yesRaw, 2)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">NO Shares</p>
                <p className="text-base font-bold text-rose-300 font-mono-tabular">
                  {formatMicroUnits(pos.noRaw, 2)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">LP Tokens</p>
                <p className="text-base font-bold text-sky-300 font-mono-tabular">
                  {formatMicroUnits(pos.lpRaw, 2)}
                </p>
              </div>
            </div>
          </section>

          {/* Recent Verified Trades + Audit Trail */}
          <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">
              Audit & Verification Trail ({relatedLogs.length + relatedDisputes.length + relatedTrades.length})
            </h2>
            <div className="space-y-2.5 text-xs">
              {relatedDisputes.map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1">
                  <p className="font-semibold text-amber-200">
                    Dispute ({d.status}) by @{d.challengerUsername}
                  </p>
                  <p className="text-slate-300">{d.reason}</p>
                </div>
              ))}
              {relatedLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl bg-[#07080D] border border-white/10 space-y-1">
                  <p className="font-semibold text-violet-300">
                    {log.action} · {log.actorLabel}
                  </p>
                  <p className="text-slate-300">{log.details}</p>
                </div>
              ))}
              {relatedTrades.slice(0, 4).map((t) => {
                const isSim = Boolean(t.isSimulated || t.status === 'simulated' || !t.explorerUrl);
                return (
                  <div key={t.id} className="flex items-center justify-between py-1.5 border-b border-white/5 last:border-0">
                    <span className="text-slate-300 flex items-center gap-1.5">
                      <span>@{t.traderUsername} · {t.action.replace('_', ' ')}</span>
                      {isSim && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-[10px] font-semibold text-amber-300">
                          SIMULATED
                        </span>
                      )}
                    </span>
                    {!isSim && t.explorerUrl && isSafeExplorerTarget(t.explorerUrl) ? (
                      <a
                        href={t.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-400 hover:text-sky-300 font-mono-tabular"
                      >
                        {formatMicroUnits(t.collateralAmountRaw, 2)} {market.collateralSymbol}
                      </a>
                    ) : (
                      <span className="text-amber-200 font-mono-tabular">
                        {formatMicroUnits(t.collateralAmountRaw, 2)} DEMO {market.collateralSymbol}
                      </span>
                    )}
                  </div>
                );
              })}
              {relatedDisputes.length === 0 && relatedLogs.length === 0 && relatedTrades.length === 0 && (
                <p className="text-slate-400">
                  {isSimulatedMarket
                    ? `Simulated market ${market.marketPda} (DEMO). Session simulated trades and disputes appear here once submitted.`
                    : `On-chain PDA ${shortenAddress(market.marketPda, 6)} synced from Devnet. Session trades and disputes appear here once submitted.`}
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
