import React, { useState } from 'react';
import { ExternalLink, Lock, Scale, ShieldCheck } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import { formatResolverRoleLabel } from '../utils/pmAmmMath';
import { getExplorerTxUrl, isSafeExplorerTarget, isSimulatedIdentifier, shortenAddress } from '../lib/solana';

export function MarketVerificationView() {
  const {
    markets,
    marketDisputes,
    marketAuditLogs,
    submitMarketDispute,
    openMarketDetail,
  } = useVeriFi();

  const [disputeMarketId, setDisputeMarketId] = useState(markets[0]?.id || '');
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeEvidenceUrl, setDisputeEvidenceUrl] = useState('');

  const effectiveMarketId = disputeMarketId || markets[0]?.id || '';
  const awaitingResolution = markets.filter((m) => !m.resolved);

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveMarketId) return;
    const ok = await submitMarketDispute({
      marketId: effectiveMarketId,
      reason: disputeReason,
      evidenceUrl: disputeEvidenceUrl,
    });
    if (ok) {
      setDisputeReason('');
      setDisputeEvidenceUrl('');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          Market Verification &amp; Audit Center
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Transparent resolution criteria, disclosed on-chain authorities, public dispute filings, and immutable outcome audit logs.
        </p>
      </div>

      {/* Security & Anti-Tampering Guarantees */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-2">
          <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
            <Lock className="w-4 h-4" />
            No Silent Outcome Edits
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            Once a market is resolved on Solana Devnet (<span className="font-mono-tabular">resolve_market</span>), both the smart contract and Firestore security rules permanently lock <span className="font-mono-tabular">winningOutcome</span>.
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-2">
          <p className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Disclosed Authority Role
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            Every market discloses its exact <span className="font-mono-tabular">authorityPubkey</span>, closing timestamp, and authoritative evidence URL before any trade is placed.
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-2">
          <p className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
            <Scale className="w-4 h-4" />
            Evidence-Backed Disputes
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            Participants can submit public dispute evidence within the configured dispute window. All filings and review notes are permanently recorded below.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Submit Dispute + Active Disputes Queue */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSubmitDispute}
            className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-white">File Resolution Dispute</h2>
            <div>
              <label htmlFor="ver-disp-mkt" className="block text-xs text-slate-400 mb-1">
                Market
              </label>
              <select
                id="ver-disp-mkt"
                value={effectiveMarketId}
                onChange={(e) => setDisputeMarketId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              >
                {markets.length === 0 ? (
                  <option value="">No markets available</option>
                ) : (
                  markets.map((m) => (
                    <option key={m.id} value={m.id}>
                      #{m.onChainMarketId} · {m.title}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label htmlFor="ver-disp-reason" className="block text-xs text-slate-400 mb-1">
                Dispute Explanation
              </label>
              <textarea
                id="ver-disp-reason"
                rows={3}
                required
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="Describe rule ambiguity or contradicting official evidence..."
                className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
            </div>
            <div>
              <label htmlFor="ver-disp-url" className="block text-xs text-slate-400 mb-1">
                Public Evidence URL
              </label>
              <input
                id="ver-disp-url"
                type="text"
                required
                value={disputeEvidenceUrl}
                onChange={(e) => setDisputeEvidenceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              disabled={!effectiveMarketId}
              className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-xs font-semibold text-white"
            >
              Submit Dispute to Audit Trail
            </button>
          </form>

          <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-3">
            <h2 className="text-base font-semibold text-white">
              Dispute Queue ({marketDisputes.length})
            </h2>
            {marketDisputes.length === 0 ? (
              <p className="text-xs text-slate-400">No disputes filed in this session.</p>
            ) : (
              <div className="space-y-3">
                {marketDisputes.map((d) => (
                  <div
                    key={d.id}
                    className="p-3.5 rounded-xl bg-[#07080D] border border-amber-500/25 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-amber-300">
                        #{d.onChainMarketId} · {d.status}
                      </span>
                      <span className="text-slate-400">@{d.challengerUsername}</span>
                    </div>
                    <p className="text-white font-medium">{d.marketTitle}</p>
                    <p className="text-slate-300">{d.reason}</p>
                    <p className="text-sky-400 break-all">{d.evidenceUrl}</p>
                    {d.resolutionNote && (
                      <p className="text-emerald-300 pt-1 border-t border-white/10">
                        Review Note: {d.resolutionNote} ({d.reviewedBy})
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Disclosed Resolution Schedule + Public Audit Log */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">
              Disclosed Resolver Schedule ({awaitingResolution.length} Active / Pending)
            </h2>
            <div className="divide-y divide-white/10 text-xs">
              {awaitingResolution.slice(0, 8).map((m) => (
                <div
                  key={m.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="font-semibold text-white truncate flex items-center gap-1.5">
                      {(m.isDemoData || m.executionMode === 'simulated') && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300 shrink-0">
                          DEMO
                        </span>
                      )}
                      <span>#{m.onChainMarketId} · {m.title}</span>
                    </p>
                    <p className="text-slate-400">
                      Closes {new Date(m.closingTime).toLocaleString()} · Authority:{' '}
                      <span className="font-mono-tabular text-slate-200">
                        {isSimulatedIdentifier(m.authorityPubkey)
                          ? `${m.authorityPubkey} (SIMULATED)`
                          : shortenAddress(m.authorityPubkey, 6)}
                      </span>
                    </p>
                    <p className="text-slate-400 truncate">
                      Role: {formatResolverRoleLabel(m.resolverRole)} · Source: {m.evidenceSource}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openMarketDetail(m.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/15 text-slate-200 hover:text-white shrink-0 self-start sm:self-auto"
                  >
                    Inspect Rules
                  </button>
                </div>
              ))}
              {awaitingResolution.length === 0 && (
                <p className="text-slate-400 py-2">All synced markets are currently resolved.</p>
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-3">
            <h2 className="text-base font-semibold text-white">
              Immutable Market Audit Log ({marketAuditLogs.length})
            </h2>
            {marketAuditLogs.length === 0 ? (
              <p className="text-xs text-slate-400">
                Market creations, on-chain resolutions, dispute filings, and governance reviews are appended here automatically.
              </p>
            ) : (
              <div className="divide-y divide-white/10 text-xs">
                {marketAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-violet-300">
                        {log.action} · Market #{log.onChainMarketId}
                      </p>
                      <p className="text-slate-300">{log.details}</p>
                    </div>
                    <div className="sm:text-right shrink-0 space-y-0.5">
                      <p className="text-slate-400">
                        {log.actorLabel} ({log.actorRole})
                      </p>
                      {log.txSignature && isSafeExplorerTarget(log.txSignature) ? (
                        <a
                          href={getExplorerTxUrl(log.txSignature)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                        >
                          Solana Tx
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : log.txSignature && isSimulatedIdentifier(log.txSignature) ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-300">
                          SIMULATED
                        </span>
                      ) : (
                        <p className="text-slate-500">{new Date(log.createdAt).toLocaleString()}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
