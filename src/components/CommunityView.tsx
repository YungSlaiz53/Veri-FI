import React, { useState } from 'react';
import { MessageSquare, Users } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import { SocialView } from './SocialView';

export function CommunityView() {
  const {
    markets,
    marketComments,
    addMarketComment,
    openMarketDetail,
  } = useVeriFi();

  const [section, setSection] = useState<'discussions' | 'predictors'>('discussions');
  const [selectedMarketForPost, setSelectedMarketForPost] = useState(markets[0]?.id || '');
  const [stance, setStance] = useState<'YES' | 'NO' | 'NEUTRAL'>('NEUTRAL');
  const [body, setBody] = useState('');

  const effectiveMarketId = selectedMarketForPost || markets[0]?.id || '';

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveMarketId) return;
    const ok = await addMarketComment(effectiveMarketId, body, stance);
    if (ok) {
      setBody('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Community Hub</h1>
          <p className="text-xs text-slate-400 mt-1">
            Discuss live prediction markets with fellow traders, follow predictors, and challenge friends.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('discussions')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'discussions'
                ? 'bg-violet-600 text-white'
                : 'bg-[#0D101B] border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Market Discussions ({marketComments.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('predictors')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'predictors'
                ? 'bg-violet-600 text-white'
                : 'bg-[#0D101B] border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Predictors &amp; Friends
          </button>
        </div>
      </div>

      {section === 'discussions' ? (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5">
            <form
              onSubmit={handlePost}
              className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4"
            >
              <h2 className="text-base font-semibold text-white">Share Market Commentary</h2>
              <div>
                <label htmlFor="comm-market" className="block text-xs text-slate-400 mb-1">
                  Target Prediction Market
                </label>
                <select
                  id="comm-market"
                  value={effectiveMarketId}
                  onChange={(e) => setSelectedMarketForPost(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                >
                  {markets.length === 0 ? (
                    <option value="">No markets synced yet</option>
                  ) : (
                    markets.map((m) => (
                      <option key={m.id} value={m.id}>
                        #{m.onChainMarketId} · {m.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="flex items-center gap-2">
                {(['NEUTRAL', 'YES', 'NO'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStance(st)}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${
                      stance === st
                        ? 'bg-violet-600/25 border-violet-500 text-white'
                        : 'bg-[#07080D] border-white/10 text-slate-400'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="comm-body" className="block text-xs text-slate-400 mb-1">
                  Analysis or Evidence Link
                </label>
                <textarea
                  id="comm-body"
                  rows={3}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share probability reasoning, data feeds, or evidence sources..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                disabled={!effectiveMarketId}
                className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white"
              >
                Post to Market Feed
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {marketComments.length === 0 ? (
              <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-8 text-center space-y-2">
                <p className="text-sm text-slate-300">No community commentary posted yet.</p>
                <p className="text-xs text-slate-400">
                  Select a live Solana Devnet market on the left to share analysis or reference evidence.
                </p>
              </div>
            ) : (
              marketComments.map((c) => {
                const targetMarket = markets.find((m) => m.id === c.marketId);
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-semibold text-white">
                        {c.authorNickname || `@${c.authorUsername}`}
                        {c.sideStance && c.sideStance !== 'NEUTRAL' && (
                          <span
                            className={
                              c.sideStance === 'YES' ? ' text-emerald-300' : ' text-rose-300'
                            }
                          >
                            {' '}· Stance: {c.sideStance}
                          </span>
                        )}
                      </span>
                      <span className="text-slate-500">{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">{c.body}</p>
                    {targetMarket && (
                      <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                        <span className="text-slate-400 truncate">
                          Market #{targetMarket.onChainMarketId}: {targetMarket.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => openMarketDetail(targetMarket.id)}
                          className="text-sky-400 hover:text-sky-300 font-medium shrink-0 ml-3"
                        >
                          Open Market →
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <SocialView />
      )}
    </div>
  );
}
