import { useState } from 'react';
import { Info, Plus, RefreshCw, Search } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import type { MarketStatus, PredictionCategoryId } from '../types/verifi';
import {
  formatMicroUnits,
  formatPredictionCategory,
  PREDICTION_CATEGORIES,
} from '../utils/pmAmmMath';

export function ExploreMarketsView() {
  const {
    markets,
    isSimulatedMode,
    pmAmmSyncLoading,
    refreshOnChainMarkets,
    openMarketDetail,
    setActiveTab,
  } = useVeriFi();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | PredictionCategoryId>('all');
  const [selectedStatus, setSelectedStatus] = useState<'All' | MarketStatus>('All');

  const filtered = markets.filter((m) => {
    if (selectedCategory !== 'all' && m.category !== selectedCategory) return false;
    if (selectedStatus !== 'All' && m.status !== selectedStatus) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      m.description.toLowerCase().includes(q) ||
      m.marketPda.toLowerCase().includes(q) ||
      String(m.onChainMarketId).includes(q)
    );
  });

  const politicsSelected = selectedCategory === 'politics';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Explore Prediction Markets</h1>
          <p className="text-xs text-slate-400 mt-1">
            {isSimulatedMode
              ? 'Simulated Gaussian pm-AMM sample markets (DEMO MODE — simulated collateral and trades).'
              : 'Live Gaussian pm-AMM binary markets indexed directly from Solana Devnet.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshOnChainMarkets(true)}
            disabled={pmAmmSyncLoading}
            className="px-3.5 py-2.5 rounded-xl bg-[#0D101B] hover:bg-[#141A2E] border border-white/15 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${pmAmmSyncLoading ? 'animate-spin' : ''}`} />
            {isSimulatedMode ? 'Refresh Markets' : 'Refresh Devnet'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('create_market')}
            className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Create Market
          </button>
        </div>
      </div>

      {/* Category Pills & Search */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-violet-600 text-white'
                : 'bg-[#0D101B] border border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            All Categories ({markets.length})
          </button>
          {PREDICTION_CATEGORIES.map((cat) => {
            const count = markets.filter((m) => m.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? 'bg-violet-600 text-white'
                    : 'bg-[#0D101B] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {cat.name} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="search"
              aria-label="Search prediction markets"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by question, market #, or PDA..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0D101B] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Open', 'Closed', 'Disputed', 'Resolved'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStatus(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  selectedStatus === st
                    ? 'bg-sky-600 text-white'
                    : 'bg-[#0D101B] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isSimulatedMode && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-2.5 text-xs text-amber-200 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            DEMO MODE: Sample markets labeled <strong className="text-amber-300">DEMO</strong> use the simulated Solana adapter and DEMO USDC balances. Trades are recorded locally and are not confirmed Solana transactions.
          </span>
        </div>
      )}

      {politicsSelected && (
        <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 px-4 py-3 text-xs text-sky-200 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
          <span>
            Politics &amp; Public Events markets are subject to applicable regional legal requirements and participant jurisdiction eligibility. All markets execute using test or simulated collateral only.
          </span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-10 text-center space-y-3">
          <p className="text-sm text-slate-300">
            No prediction markets match your current category or search filter.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSelectedStatus('All');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-xl bg-[#121728] border border-white/15 text-xs font-semibold text-white"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('create_market')}
              className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white"
            >
              Create Market
            </button>
          </div>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((m) => {
            const yesPct = Math.round(m.yesProbability * 100);
            const noPct = 100 - yesPct;
            return (
              <div
                key={m.id}
                className="rounded-2xl bg-[#0D101B] border border-white/10 hover:border-violet-500/40 p-5 flex flex-col justify-between space-y-4 transition-colors"
              >
                <div className="space-y-2">
                  {m.imageUrl && (
                    <div className="h-32 rounded-xl overflow-hidden border border-white/10 bg-[#07080D]">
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
                      Market #{m.onChainMarketId} · {formatPredictionCategory(m.category)} ·{' '}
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
                      {' · '}
                      <span>{m.isDynamic ? 'Dynamic L_t' : 'Static L'}</span>
                      {m.featured && <span className="text-violet-300"> · Featured</span>}
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-white">{m.title}</h2>
                  <p className="text-xs text-slate-400 line-clamp-2">{m.description}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tabular text-emerald-300 font-semibold">
                      YES {yesPct}% ({(yesPct / 100).toFixed(2)} {m.collateralSymbol})
                    </span>
                    <span className="font-mono-tabular text-rose-300 font-semibold">
                      NO {noPct}% ({(noPct / 100).toFixed(2)} {m.collateralSymbol})
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-rose-500/25 overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${yesPct}%` }} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1">
                    <span className="font-mono-tabular">
                      Pool: {formatMicroUnits(m.totalCollateralRaw, 2)} {m.collateralSymbol} · Fee{' '}
                      {(m.feeBps / 100).toFixed(2)}%
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openMarketDetail(m.id, 'crowdcall')}
                        className="px-3 py-2 rounded-xl bg-[#07080D] hover:bg-white/5 border border-sky-500/35 text-xs font-semibold text-sky-300 whitespace-nowrap"
                      >
                        CrowdCall
                      </button>
                      <button
                        type="button"
                        onClick={() => openMarketDetail(m.id)}
                        className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white whitespace-nowrap"
                      >
                        {m.resolved ? 'View Outcome' : 'Trade Market'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
