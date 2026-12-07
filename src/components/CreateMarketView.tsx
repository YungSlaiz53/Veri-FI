import React, { useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink, ShieldCheck, Wallet } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import type { PredictionCategoryId, ResolverRole } from '../types/verifi';
import {
  formatMicroUnits,
  formatResolverRoleLabel,
  PREDICTION_CATEGORIES,
} from '../utils/pmAmmMath';
import { formatSol } from '../utils/escrowLogic';

export function CreateMarketView() {
  const {
    currentUser,
    walletTokenBalances,
    simulatedWallet,
    devnetInfo,
    isSimulatedMode,
    approvedSources,
    createPredictionMarket,
    setActiveTab,
  } = useVeriFi();

  const canUseOnChainPmAmm = Boolean(
    !isSimulatedMode &&
      devnetInfo.pmAmmConfigured &&
      devnetInfo.rpcConfigured &&
      currentUser.connectedSolanaPubkey &&
      devnetInfo.usdcMint
  );

  const defaultClose = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PredictionCategoryId>('crypto');
  const [imageUrl, setImageUrl] = useState('');
  const [openingLocal, setOpeningLocal] = useState('');
  const [closingLocal, setClosingLocal] = useState(defaultClose);
  const [resolutionDeadlineLocal, setResolutionDeadlineLocal] = useState('');
  const [resolutionRules, setResolutionRules] = useState('');
  const [approvedSourceId, setApprovedSourceId] = useState('');
  const [evidenceSource, setEvidenceSource] = useState('');
  const [resolverRole, setResolverRole] = useState<ResolverRole>('market_creator_authority');
  const [disputeWindowHours, setDisputeWindowHours] = useState('24');
  const [collateralMint, setCollateralMint] = useState(
    canUseOnChainPmAmm && devnetInfo.usdcMint ? devnetInfo.usdcMint : 'SIM_DEMO_USDC'
  );

  useEffect(() => {
    if (canUseOnChainPmAmm && devnetInfo.usdcMint && collateralMint === 'SIM_DEMO_USDC') {
      setCollateralMint(devnetInfo.usdcMint);
    } else if (!canUseOnChainPmAmm && collateralMint !== 'SIM_DEMO_USDC') {
      setCollateralMint('SIM_DEMO_USDC');
    }
  }, [canUseOnChainPmAmm, devnetInfo.usdcMint]);
  const [initialLiquidity, setInitialLiquidity] = useState('10');
  const [initialProbPct, setInitialProbPct] = useState('50');
  const [feeBps, setFeeBps] = useState('100');
  const [isDynamic, setIsDynamic] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const activeSources = approvedSources.filter((s) => s.active);

  const handleApprovedSourcePick = (srcId: string) => {
    setApprovedSourceId(srcId);
    const found = activeSources.find((s) => s.id === srcId);
    if (found && !evidenceSource.trim()) {
      setEvidenceSource(found.domain.startsWith('http') ? found.domain : `https://${found.domain}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const chosenSrc = activeSources.find((s) => s.id === approvedSourceId);
    await createPredictionMarket({
      title,
      description,
      category,
      imageUrl: imageUrl.trim() || undefined,
      openingTimeIso: openingLocal ? new Date(openingLocal).toISOString() : undefined,
      closingTimeIso: new Date(closingLocal).toISOString(),
      resolutionDeadlineIso: resolutionDeadlineLocal
        ? new Date(resolutionDeadlineLocal).toISOString()
        : undefined,
      resolutionRules,
      evidenceSource,
      approvedSourceId: chosenSrc?.id,
      approvedSourceLabel: chosenSrc?.name,
      resolverRole,
      disputeWindowHours: Number(disputeWindowHours),
      collateralMint,
      initialLiquidityUsdc: Number(initialLiquidity),
      initialProbPct: Number(initialProbPct),
      feeBps: Number(feeBps),
      isDynamic,
    });
    setSubmitting(false);
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Create Prediction Market</h1>
        <p className="text-xs text-slate-400 mt-1">
          {canUseOnChainPmAmm
            ? 'Deploy a real PREDICT Gaussian pm-AMM market & liquidity pool on Solana Devnet with disclosed resolution rules and evidence sources.'
            : 'DEMO MODE: Create a simulated Gaussian pm-AMM market seeded with DEMO USDC liquidity without requiring external Solana Devnet keys.'}
        </p>
      </div>

      {/* Wallet & Devnet Collateral Check */}
      <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
            <Wallet className="w-4 h-4" />
            {canUseOnChainPmAmm
              ? 'On-Chain Deployment Wallet (Solana Devnet)'
              : 'Simulated Demo Deployment Wallet (DEMO MODE)'}
          </p>
          {canUseOnChainPmAmm && currentUser.connectedSolanaPubkey ? (
            <p className="text-xs text-slate-300 font-mono-tabular">
              {currentUser.walletProvider}: {currentUser.connectedSolanaPubkey.slice(0, 8)}...{' '}
              · {walletTokenBalances ? `${formatSol(walletTokenBalances.solLamports, 3)} SOL` : '...'}{' '}
              · {walletTokenBalances ? `${formatMicroUnits(walletTokenBalances.usdcRaw, 2)} USDC` : '...'}
            </p>
          ) : (
            <p className="text-xs text-amber-200">
              Available simulated balance:{' '}
              <span className="font-mono-tabular font-semibold text-amber-300">
                {formatMicroUnits(simulatedWallet.usdcRaw, 2)} DEMO USDC
              </span>
              . Markets created here are tagged <span className="font-semibold">DEMO</span> and settled by the simulated adapter.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {devnetInfo.pmAmmConfigured && (
            <a
              href="https://faucet.circle.com/"
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/15 text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1"
            >
              Circle Devnet USDC Faucet
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className="px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
          >
            {currentUser.connectedSolanaPubkey ? 'Wallet & Adapter' : 'Connect Wallet'}
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-5"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="pm-title" className="block text-xs text-slate-300 mb-1.5">
              Market Question (6–128 chars, stored on-chain)
            </label>
            <input
              id="pm-title"
              type="text"
              required
              maxLength={128}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Will Solana Mainnet TVL exceed $12B before Jan 1, 2027?"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white"
            />
          </div>

          <div>
            <label htmlFor="pm-category" className="block text-xs text-slate-300 mb-1.5">
              Category
            </label>
            <select
              id="pm-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as PredictionCategoryId)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white"
            >
              {PREDICTION_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pm-open" className="block text-xs text-slate-300 mb-1.5">
              Opening Time <span className="text-slate-500">(optional)</span>
            </label>
            <input
              id="pm-open"
              type="datetime-local"
              value={openingLocal}
              onChange={(e) => setOpeningLocal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white font-mono-tabular"
            />
          </div>

          <div>
            <label htmlFor="pm-close" className="block text-xs text-slate-300 mb-1.5">
              Closing / Resolution Eligibility Time
            </label>
            <input
              id="pm-close"
              type="datetime-local"
              required
              value={closingLocal}
              onChange={(e) => setClosingLocal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white font-mono-tabular"
            />
          </div>

          <div>
            <label htmlFor="pm-res-deadline" className="block text-xs text-slate-300 mb-1.5">
              Final Resolution Deadline <span className="text-slate-500">(optional)</span>
            </label>
            <input
              id="pm-res-deadline"
              type="datetime-local"
              value={resolutionDeadlineLocal}
              onChange={(e) => setResolutionDeadlineLocal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white font-mono-tabular"
            />
          </div>

          <div>
            <label htmlFor="pm-image-url" className="block text-xs text-slate-300 mb-1.5">
              Cover Image URL <span className="text-slate-500">(optional)</span>
            </label>
            <input
              id="pm-image-url"
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://... or /src/assets/images/..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white"
            />
          </div>
        </div>

        {category === 'politics' && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>
              Politics & Public Events Disclosure: Ensure this market complies with applicable regional laws and uses public, objective government/institutional records as its resolution source.
            </span>
          </div>
        )}

        <div>
          <label htmlFor="pm-desc" className="block text-xs text-slate-300 mb-1.5">
            Event Context &amp; Scope
          </label>
          <textarea
            id="pm-desc"
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the background, exact scope, and edge cases..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white"
          />
        </div>

        {/* pm-AMM Liquidity & Pricing Parameters */}
        <div className="pt-4 border-t border-white/10 space-y-4">
          <h2 className="text-sm font-semibold text-white">PREDICT pm-AMM Pool Parameters</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="pm-collateral" className="block text-xs text-slate-400 mb-1">
                Collateral Token
              </label>
              <select
                id="pm-collateral"
                value={collateralMint}
                onChange={(e) => setCollateralMint(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              >
                {canUseOnChainPmAmm && devnetInfo.usdcMint ? (
                  <>
                    <option value={devnetInfo.usdcMint}>Circle Devnet USDC (SPL)</option>
                    {devnetInfo.usdgMint && (
                      <option value={devnetInfo.usdgMint}>Devnet USDG (Token-2022)</option>
                    )}
                  </>
                ) : (
                  <option value="SIM_DEMO_USDC">Simulated DEMO USDC (Demo Adapter)</option>
                )}
              </select>
            </div>
            <div>
              <label htmlFor="pm-liq" className="block text-xs text-slate-400 mb-1">
                Initial Liquidity (USDC)
              </label>
              <input
                id="pm-liq"
                type="number"
                step="0.5"
                min="1"
                required
                value={initialLiquidity}
                onChange={(e) => setInitialLiquidity(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="pm-prob" className="block text-xs text-slate-400 mb-1">
                Initial YES Probability (5–95%)
              </label>
              <input
                id="pm-prob"
                type="number"
                min="5"
                max="95"
                required
                value={initialProbPct}
                onChange={(e) => setInitialProbPct(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="pm-fee" className="block text-xs text-slate-400 mb-1">
                Trading Fee (bps, 100 = 1%)
              </label>
              <input
                id="pm-fee"
                type="number"
                min="0"
                max="500"
                required
                value={feeBps}
                onChange={(e) => setFeeBps(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white font-mono-tabular"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isDynamic}
              onChange={(e) => setIsDynamic(e.target.checked)}
              className="rounded border-white/20 bg-[#07080D]"
            />
            <span>
              Enable Dynamic Liquidity Decay (<span className="font-mono-tabular">L_t = L₀√((T-t)/T)</span>) to minimize LP loss-versus-rebalancing near expiry
            </span>
          </label>
        </div>

        {/* Security & Verification Disclosure */}
        <div className="pt-4 border-t border-white/10 space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Resolution Rules, Evidence & Authority Disclosure
          </h2>

          <div>
            <label htmlFor="pm-rules" className="block text-xs text-slate-300 mb-1.5">
              Objective Resolution Criteria
            </label>
            <textarea
              id="pm-rules"
              rows={2}
              required
              value={resolutionRules}
              onChange={(e) => setResolutionRules(e.target.value)}
              placeholder="Resolves YES if the official source below confirms..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4 items-end">
            <div>
              <label htmlFor="pm-approved-src" className="block text-xs text-slate-300 mb-1.5">
                Approved Source Preset <span className="text-slate-500">(optional)</span>
              </label>
              <select
                id="pm-approved-src"
                value={approvedSourceId}
                onChange={(e) => handleApprovedSourcePick(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white"
              >
                <option value="">Custom source URL</option>
                {activeSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.name} ({src.domain})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pm-source" className="block text-xs text-slate-300 mb-1.5">
                Authoritative Evidence Source URL / Feed
              </label>
              <input
                id="pm-source"
                type="text"
                required
                value={evidenceSource}
                onChange={(e) => setEvidenceSource(e.target.value)}
                placeholder="https://defillama.com/chain/Solana"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label htmlFor="pm-dispute-win" className="block text-xs text-slate-300 mb-1.5">
                Dispute Window (Hours)
              </label>
              <input
                id="pm-dispute-win"
                type="number"
                min="1"
                max="168"
                required
                value={disputeWindowHours}
                onChange={(e) => setDisputeWindowHours(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pm-resolver-role" className="block text-xs text-slate-300 mb-1.5">
              Disclosed Resolver Role (Transparent On-Chain Authority)
            </label>
            <select
              id="pm-resolver-role"
              value={resolverRole}
              onChange={(e) => setResolverRole(e.target.value as ResolverRole)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white"
            >
              <option value="market_creator_authority">
                {formatResolverRoleLabel('market_creator_authority')}
              </option>
              <option value="designated_oracle_verifier">
                {formatResolverRoleLabel('designated_oracle_verifier')}
              </option>
              <option value="community_dispute_panel">
                {formatResolverRoleLabel('community_dispute_panel')}
              </option>
            </select>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Note: PREDICT pm-AMM restricts on-chain resolution strictly to the market creator&apos;s connected Solana authority pubkey after closing time. Silent administrator outcome overrides are disabled.
            </p>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className="px-4 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs font-medium text-slate-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white"
          >
            {submitting
              ? canUseOnChainPmAmm
                ? 'Awaiting Wallet Signature...'
                : 'Creating Simulated Market...'
              : canUseOnChainPmAmm
              ? 'Deploy Market & Seed Liquidity'
              : 'Create Simulated Market (DEMO)'}
          </button>
        </div>
      </form>
    </div>
  );
}
