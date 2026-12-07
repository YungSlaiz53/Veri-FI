import React, { useState } from 'react';
import { Copy, Flag, Lock, MessageSquare, Plus, Reply, Sparkles, Users } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import type { PredictionCategoryId } from '../types/verifi';
import { isGroupMember } from '../utils/crowdCallLogic';
import { formatPredictionCategory, PREDICTION_CATEGORIES } from '../utils/pmAmmMath';
import { SocialView } from './SocialView';

export function CommunityView() {
  const {
    currentUser,
    markets,
    marketComments,
    predictionGroups,
    addMarketComment,
    reportMarketComment,
    createPredictionGroup,
    joinPredictionGroup,
    openMarketDetail,
    setActiveTab,
    pushToast,
  } = useVeriFi();

  const [section, setSection] = useState<'discussions' | 'predictors' | 'groups'>('discussions');
  const [selectedMarketForPost, setSelectedMarketForPost] = useState(markets[0]?.id || '');
  const [stance, setStance] = useState<'YES' | 'NO' | 'NEUTRAL'>('NEUTRAL');
  const [body, setBody] = useState('');
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  // Group creation state
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupCat, setGroupCat] = useState<PredictionCategoryId | 'all'>('all');
  const [groupPrivacy, setGroupPrivacy] = useState<'public' | 'private'>('public');
  const [inviteInputs, setInviteInputs] = useState<Record<string, string>>({});

  const effectiveMarketId = selectedMarketForPost || markets[0]?.id || '';
  const visibleComments = marketComments.filter((c) => c.moderationStatus !== 'hidden');
  const topComments = visibleComments.filter((c) => !c.parentCommentId);
  const repliesByParent = visibleComments.reduce<Record<string, typeof visibleComments>>((acc, c) => {
    if (c.parentCommentId) {
      if (!acc[c.parentCommentId]) acc[c.parentCommentId] = [];
      acc[c.parentCommentId].push(c);
    }
    return acc;
  }, {});

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveMarketId) return;
    const ok = await addMarketComment(effectiveMarketId, body, stance);
    if (ok) {
      setBody('');
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await createPredictionGroup({
      name: groupName,
      description: groupDesc,
      category: groupCat,
      privacy: groupPrivacy,
    });
    if (created) {
      setGroupName('');
      setGroupDesc('');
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

        <div className="flex flex-wrap items-center gap-2">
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
            Market Discussions ({visibleComments.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('groups')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'groups'
                ? 'bg-violet-600 text-white'
                : 'bg-[#0D101B] border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Prediction Groups ({predictionGroups.length})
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

      {section === 'discussions' && (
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
            {topComments.length === 0 ? (
              <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-8 text-center space-y-2">
                <p className="text-sm text-slate-300">No community commentary posted yet.</p>
                <p className="text-xs text-slate-400">
                  Select a live Solana Devnet market on the left to share analysis or reference evidence.
                </p>
              </div>
            ) : (
              topComments.map((c) => {
                const targetMarket = markets.find((m) => m.id === c.marketId);
                const replies = repliesByParent[c.id] || [];
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-2.5"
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
                        <span className="text-amber-300">Reported for Admin review</span>
                      )}
                    </div>

                    {replyToId === c.id && (
                      <div className="flex gap-2 pt-1 pl-3 border-l border-violet-500/35">
                        <input
                          type="text"
                          value={replyBody}
                          onChange={(e) => setReplyBody(e.target.value)}
                          placeholder="Write a threaded reply..."
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/15 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await addMarketComment(c.marketId, replyBody, 'NEUTRAL', c.id);
                            if (ok) {
                              setReplyBody('');
                              setReplyToId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-violet-600 text-xs font-semibold text-white"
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
                          placeholder="Why should moderators review this comment?"
                          className="flex-1 px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/15 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await reportMarketComment(c.id, c.marketId, reportReason);
                            if (ok) {
                              setReportReason('');
                              setReportingId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-xs font-semibold text-white"
                        >
                          Submit Report
                        </button>
                      </div>
                    )}

                    {replies.length > 0 && (
                      <div className="pl-4 border-l border-white/10 space-y-2 pt-1">
                        {replies.map((r) => (
                          <div key={r.id} className="rounded-lg bg-[#07080D] p-2.5 text-xs space-y-1">
                            <div className="flex items-center justify-between">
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
      )}

      {section === 'groups' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateGroup}
            className="lg:col-span-5 rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-violet-400" />
              New Prediction Group
            </h2>
            <input
              type="text"
              required
              minLength={3}
              maxLength={60}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
            />
            <textarea
              rows={2}
              required
              maxLength={240}
              value={groupDesc}
              onChange={(e) => setGroupDesc(e.target.value)}
              placeholder="Describe the group's prediction focus..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={groupCat}
                onChange={(e) => setGroupCat(e.target.value as PredictionCategoryId | 'all')}
                className="px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              >
                <option value="all">All Markets</option>
                {PREDICTION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={groupPrivacy}
                onChange={(e) => setGroupPrivacy(e.target.value as 'public' | 'private')}
                className="px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              >
                <option value="public">Public</option>
                <option value="private">Private (Invite Code)</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
            >
              Create Group
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {predictionGroups.map((g) => {
              const isMember = isGroupMember(g, currentUser.uid);
              const isJoined =
                g.ownerUid === currentUser.uid || g.memberUids.includes(currentUser.uid);
              return (
                <div
                  key={g.id}
                  className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-400">
                        {g.privacy === 'private' ? (
                          <span className="text-amber-300 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Private Invite-Only
                          </span>
                        ) : (
                          <span className="text-sky-300">Public</span>
                        )}
                        {' · '}
                        {g.category === 'all' ? 'All Categories' : formatPredictionCategory(g.category)}
                        {' · '}
                        {g.memberCount} members
                      </p>
                      <h3 className="text-base font-semibold text-white">{g.name}</h3>
                    </div>
                    {isJoined ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('crowdcall')}
                        className="px-3 py-1.5 rounded-lg bg-[#07080D] border border-sky-500/35 text-xs text-sky-300"
                      >
                        Predict in CrowdCall
                      </button>
                    ) : g.privacy === 'public' ? (
                      <button
                        type="button"
                        onClick={() => void joinPredictionGroup({ groupId: g.id })}
                        className="px-3.5 py-1.5 rounded-lg bg-violet-600 text-xs font-semibold text-white"
                      >
                        Join Group
                      </button>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-300">{g.description}</p>
                  {g.privacy === 'private' && isMember && g.inviteCode && (
                    <div className="flex items-center justify-between rounded-xl bg-[#07080D] px-3 py-2 text-xs">
                      <span className="font-mono-tabular text-slate-300">
                        Code: <strong className="text-white">{g.inviteCode}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(g.inviteCode || '');
                            pushToast('success', 'Invite code copied');
                          } catch {
                            pushToast('info', 'Invite code', g.inviteCode);
                          }
                        }}
                        className="text-sky-400 inline-flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                    </div>
                  )}
                  {g.privacy === 'private' && !isJoined && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={inviteInputs[g.id] || ''}
                        onChange={(e) =>
                          setInviteInputs((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                        placeholder="Enter private invite code..."
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/15 text-xs text-white font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void joinPredictionGroup({ groupId: g.id, inviteCode: inviteInputs[g.id] })
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-violet-600 text-xs font-semibold text-white"
                      >
                        Join with Code
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {section === 'predictors' && <SocialView />}
    </div>
  );
}
