import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Copy,
  Eye,
  EyeOff,
  History,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import { useVeriFi } from '../lib/store';
import type {
  CrowdCallSide,
  PredictionCategoryId,
  PredictionGroup,
} from '../types/verifi';
import {
  computeCrowdConsensus,
  isGroupMember,
  MAX_CROWDCALL_CONFIDENCE,
  MIN_CROWDCALL_CONFIDENCE,
} from '../utils/crowdCallLogic';
import { formatPredictionCategory, PREDICTION_CATEGORIES } from '../utils/pmAmmMath';

export function CrowdCallView() {
  const {
    currentUser,
    users,
    markets,
    selectedMarketId,
    setSelectedMarketId,
    crowdCallPredictions,
    predictionGroups,
    submitCrowdCallPrediction,
    updateCrowdCallStance,
    createPredictionGroup,
    joinPredictionGroup,
    shareToUserChat,
    openMarketDetail,
    setActiveTab,
    pushToast,
  } = useVeriFi();

  const [section, setSection] = useState<'markets' | 'groups'>('markets');
  const [catFilter, setCatFilter] = useState<'all' | PredictionCategoryId>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Call submission form
  const [callSide, setCallSide] = useState<CrowdCallSide>('YES');
  const [callConfidence, setCallConfidence] = useState(70);
  const [callRationale, setCallRationale] = useState('');
  const [callVisibility, setCallVisibility] = useState<'public' | 'group'>('public');
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [submittingCall, setSubmittingCall] = useState(false);

  // Versioned stance update form
  const [updateOpen, setUpdateOpen] = useState(false);
  const [updateSide, setUpdateSide] = useState<CrowdCallSide>('YES');
  const [updateConfidence, setUpdateConfidence] = useState(75);
  const [updateNote, setUpdateNote] = useState('');
  const [submittingUpdate, setSubmittingUpdate] = useState(false);

  // Share to user chat
  const [sharePeerUid, setSharePeerUid] = useState(() => {
    const peer = users.find((u) => u.uid !== currentUser.uid && u.status === 'active');
    return peer?.uid || '';
  });

  // Group creation & join
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupCat, setGroupCat] = useState<PredictionCategoryId | 'all'>('all');
  const [groupPrivacy, setGroupPrivacy] = useState<'public' | 'private'>('public');
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [inviteInputs, setInviteInputs] = useState<Record<string, string>>({});

  const groupsById = useMemo(
    () => new Map<string, PredictionGroup>(predictionGroups.map((g) => [g.id, g])),
    [predictionGroups]
  );

  const memberGroups = useMemo(
    () => predictionGroups.filter((g) => isGroupMember(g, currentUser.uid)),
    [predictionGroups, currentUser.uid]
  );

  const filteredMarkets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return markets.filter((m) => {
      if (catFilter !== 'all' && m.category !== catFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        String(m.onChainMarketId).includes(q)
      );
    });
  }, [markets, catFilter, searchTerm]);

  const activeMarket =
    markets.find((m) => m.id === selectedMarketId) ||
    filteredMarkets[0] ||
    markets[0] ||
    null;

  const consensus = useMemo(() => {
    if (!activeMarket) return null;
    return computeCrowdConsensus({
      market: activeMarket,
      predictions: crowdCallPredictions,
      viewerUid: currentUser.uid,
      groupsById,
    });
  }, [activeMarket, crowdCallPredictions, currentUser.uid, groupsById]);

  const authorizedMarketCalls = useMemo(() => {
    if (!activeMarket || !consensus?.revealed) return [];
    return crowdCallPredictions.filter((p) => {
      if (p.marketId !== activeMarket.id) return false;
      if (p.visibility === 'public') return true;
      if (!p.groupId) return false;
      const grp = groupsById.get(p.groupId);
      if (!grp) return p.userId === currentUser.uid;
      return isGroupMember(grp, currentUser.uid);
    });
  }, [activeMarket, consensus?.revealed, crowdCallPredictions, groupsById, currentUser.uid]);

  const shareablePeers = useMemo(
    () => users.filter((u) => u.uid !== currentUser.uid && u.status === 'active'),
    [users, currentUser.uid]
  );

  const handleSubmitCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMarket) return;
    setSubmittingCall(true);
    const created = await submitCrowdCallPrediction({
      marketId: activeMarket.id,
      side: callSide,
      confidence: callConfidence,
      rationale: callRationale.trim() || undefined,
      visibility: callVisibility,
      groupId: callVisibility === 'group' ? selectedGroupId || memberGroups[0]?.id : undefined,
    });
    setSubmittingCall(false);
    if (created) {
      setCallRationale('');
      setUpdateSide(created.originalSide);
      setUpdateConfidence(created.originalConfidence);
    }
  };

  const handleUpdateStance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consensus?.viewerCall) return;
    setSubmittingUpdate(true);
    const updated = await updateCrowdCallStance({
      predictionId: consensus.viewerCall.id,
      side: updateSide,
      confidence: updateConfidence,
      note: updateNote.trim() || undefined,
    });
    setSubmittingUpdate(false);
    if (updated) {
      setUpdateNote('');
      setUpdateOpen(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingGroup(true);
    const created = await createPredictionGroup({
      name: groupName,
      description: groupDesc,
      category: groupCat,
      privacy: groupPrivacy,
    });
    setCreatingGroup(false);
    if (created) {
      setGroupName('');
      setGroupDesc('');
    }
  };

  const handleCopyLink = async (url: string, label: string) => {
    try {
      await navigator.clipboard.writeText(url);
      pushToast('success', `${label} copied`);
    } catch {
      pushToast('info', label, url);
    }
  };

  const handleShareCardToChat = async () => {
    if (!activeMarket || !consensus?.viewerCall) return;
    const targetUid = sharePeerUid || shareablePeers[0]?.uid;
    if (!targetUid) {
      pushToast('error', 'No peers available to message');
      return;
    }
    const call = consensus.viewerCall;
    await shareToUserChat(targetUid, {
      kind: 'prediction_card',
      body: `My CrowdCall on "${activeMarket.title}": ${call.originalSide} (${call.originalConfidence}% confidence)${
        call.rationale ? ` — "${call.rationale}"` : ''
      }`,
      marketId: activeMarket.id,
      marketTitle: activeMarket.title,
      predictionId: call.id,
      predictionSide: call.originalSide,
      predictionConfidence: call.originalConfidence,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-sky-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Call First, Reveal Later · Social Prediction Markets
          </p>
          <h1 className="text-2xl font-bold text-white">CrowdCall</h1>
          <p className="text-xs text-slate-400 max-w-2xl">
            Lock an independent YES/NO prediction and confidence score before crowd consensus is revealed. Original timestamps and calls remain immutable; compare your call with crowd consensus and live Solana pm-AMM odds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSection('markets')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'markets'
                ? 'bg-violet-600 text-white'
                : 'bg-[#07080D] border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Call Markets ({markets.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('groups')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              section === 'groups'
                ? 'bg-violet-600 text-white'
                : 'bg-[#07080D] border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Prediction Groups ({predictionGroups.length})
          </button>
        </div>
      </div>

      {section === 'markets' ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Rail: Market List */}
          <div className="lg:col-span-5 space-y-3">
            <input
              type="search"
              aria-label="Search CrowdCall markets"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter markets by topic or #ID..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
            />

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCatFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                  catFilter === 'all'
                    ? 'bg-violet-600 text-white'
                    : 'bg-[#0D101B] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                All
              </button>
              {PREDICTION_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCatFilter(cat.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium ${
                    catFilter === cat.id
                      ? 'bg-violet-600 text-white'
                      : 'bg-[#0D101B] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {filteredMarkets.length === 0 ? (
              <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 text-center space-y-2">
                <p className="text-xs text-slate-300">No prediction markets match this filter.</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('create_market')}
                  className="px-3.5 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white"
                >
                  Create Market
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
                {filteredMarkets.map((m) => {
                  const mConsensus = computeCrowdConsensus({
                    market: m,
                    predictions: crowdCallPredictions,
                    viewerUid: currentUser.uid,
                    groupsById,
                  });
                  const isSelected = activeMarket?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMarketId(m.id)}
                      className={`w-full text-left rounded-2xl p-4 border transition-colors space-y-2 ${
                        isSelected
                          ? 'bg-[#121728] border-violet-500/60'
                          : 'bg-[#0D101B] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-400">
                          #{m.onChainMarketId} · {formatPredictionCategory(m.category)}
                        </span>
                        {mConsensus.viewerCall ? (
                          <span className="text-emerald-300 font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Called {mConsensus.viewerCall.originalSide}
                          </span>
                        ) : mConsensus.revealed ? (
                          <span className="text-sky-300">Resolved · Revealed</span>
                        ) : (
                          <span className="text-amber-300 inline-flex items-center gap-1">
                            <EyeOff className="w-3 h-3" />
                            Consensus Hidden
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-white line-clamp-2">{m.title}</p>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{mConsensus.totalCalls} CrowdCalls</span>
                        {mConsensus.revealed && mConsensus.yesPct !== null ? (
                          <span className="font-mono-tabular text-sky-300">
                            Crowd {mConsensus.yesPct}% YES · pm-AMM {mConsensus.pmAmmYesPct}%
                          </span>
                        ) : (
                          <span className="text-slate-500">Call first to reveal %</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Active Market CrowdCall Workbench */}
          <div className="lg:col-span-7 space-y-5">
            {activeMarket && consensus ? (
              <>
                <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
                  {activeMarket.imageUrl && (
                    <div className="h-44 rounded-xl overflow-hidden border border-white/10 bg-[#07080D]">
                      <img
                        src={activeMarket.imageUrl}
                        alt={activeMarket.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-400">
                        Market #{activeMarket.onChainMarketId} ·{' '}
                        {formatPredictionCategory(activeMarket.category)} · Closes{' '}
                        {new Date(activeMarket.closingTime).toLocaleString()}
                      </p>
                      <h2 className="text-xl font-bold text-white">{activeMarket.title}</h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => openMarketDetail(activeMarket.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#07080D] hover:bg-white/5 border border-white/15 text-xs font-medium text-sky-300 shrink-0"
                    >
                      Trade YES / NO on pm-AMM →
                    </button>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activeMarket.description}
                  </p>

                  {/* CALL FIRST, REVEAL LATER PANEL */}
                  {!consensus.revealed ? (
                    <form
                      onSubmit={handleSubmitCall}
                      className="rounded-xl bg-[#07080D] border border-violet-500/35 p-5 space-y-4"
                      data-testid="crowdcall-submit-form"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                            <EyeOff className="w-4 h-4 text-amber-300" />
                            Step 1: Lock Your Independent Prediction First
                          </h3>
                          <p className="text-xs text-slate-400">
                            {consensus.totalCalls} predictor{consensus.totalCalls === 1 ? '' : 's'} already locked calls. Crowd consensus percentages stay hidden until you submit yours.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setCallSide('YES')}
                          className={`py-3 px-4 rounded-xl border text-left transition-colors ${
                            callSide === 'YES'
                              ? 'bg-emerald-600/25 border-emerald-500 text-white'
                              : 'bg-[#0D101B] border-white/10 text-slate-300'
                          }`}
                        >
                          <p className="text-xs font-semibold text-emerald-300">Prediction</p>
                          <p className="text-base font-bold">YES</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCallSide('NO')}
                          className={`py-3 px-4 rounded-xl border text-left transition-colors ${
                            callSide === 'NO'
                              ? 'bg-rose-600/25 border-rose-500 text-white'
                              : 'bg-[#0D101B] border-white/10 text-slate-300'
                          }`}
                        >
                          <p className="text-xs font-semibold text-rose-300">Prediction</p>
                          <p className="text-base font-bold">NO</p>
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <label htmlFor="cc-confidence" className="text-slate-300 font-medium">
                            Confidence Level ({MIN_CROWDCALL_CONFIDENCE}%–{MAX_CROWDCALL_CONFIDENCE}%)
                          </label>
                          <span className="font-mono-tabular font-bold text-violet-300">
                            {callConfidence}%
                          </span>
                        </div>
                        <input
                          id="cc-confidence"
                          type="range"
                          min={MIN_CROWDCALL_CONFIDENCE}
                          max={MAX_CROWDCALL_CONFIDENCE}
                          value={callConfidence}
                          onChange={(e) => setCallConfidence(Number(e.target.value))}
                          className="w-full accent-violet-500"
                        />
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3 items-end">
                        <div>
                          <label htmlFor="cc-visibility" className="block text-xs text-slate-300 mb-1">
                            Call Visibility
                          </label>
                          <select
                            id="cc-visibility"
                            value={callVisibility}
                            onChange={(e) =>
                              setCallVisibility(e.target.value as 'public' | 'group')
                            }
                            className="w-full px-3 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white"
                          >
                            <option value="public">Public CrowdCall Feed</option>
                            <option value="group" disabled={memberGroups.length === 0}>
                              Prediction Group Only ({memberGroups.length} joined)
                            </option>
                          </select>
                        </div>
                        {callVisibility === 'group' && (
                          <div>
                            <label htmlFor="cc-group" className="block text-xs text-slate-300 mb-1">
                              Target Group
                            </label>
                            <select
                              id="cc-group"
                              value={selectedGroupId || memberGroups[0]?.id || ''}
                              onChange={(e) => setSelectedGroupId(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white"
                            >
                              {memberGroups.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name} ({g.privacy})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      <div>
                        <label htmlFor="cc-rationale" className="block text-xs text-slate-300 mb-1">
                          Optional Rationale (visible after others reveal)
                        </label>
                        <textarea
                          id="cc-rationale"
                          rows={2}
                          maxLength={500}
                          value={callRationale}
                          onChange={(e) => setCallRationale(e.target.value)}
                          placeholder="Why does the evidence favor your call?"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <span className="text-[11px] text-slate-400">
                          Server timestamped · Original call cannot be altered
                        </span>
                        <button
                          type="submit"
                          disabled={submittingCall}
                          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white"
                        >
                          {submittingCall ? 'Locking Call...' : 'Lock Prediction & Reveal Crowd'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-4" data-testid="crowdcall-revealed-panel">
                      <div className="rounded-xl bg-[#07080D] border border-emerald-500/35 p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                            <Eye className="w-4 h-4" />
                            Step 2: Crowd Consensus Revealed ({consensus.totalCalls} Call
                            {consensus.totalCalls === 1 ? '' : 's'})
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Original calls permanently timestamped
                          </span>
                        </div>

                        <div className="grid sm:grid-cols-3 gap-3">
                          <div className="rounded-xl bg-[#0D101B] border border-white/10 p-3.5 space-y-1">
                            <p className="text-[11px] text-slate-400">Your Original Call</p>
                            {consensus.viewerCall ? (
                              <>
                                <p
                                  className={`text-lg font-bold font-mono-tabular ${
                                    consensus.viewerCall.originalSide === 'YES'
                                      ? 'text-emerald-300'
                                      : 'text-rose-300'
                                  }`}
                                >
                                  {consensus.viewerCall.originalSide} ·{' '}
                                  {consensus.viewerCall.originalConfidence}%
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  Locked{' '}
                                  {new Date(consensus.viewerCall.createdAt).toLocaleString()}
                                </p>
                              </>
                            ) : (
                              <p className="text-xs text-slate-300">
                                Market resolved before you submitted a call.
                              </p>
                            )}
                          </div>

                          <div className="rounded-xl bg-[#0D101B] border border-white/10 p-3.5 space-y-1">
                            <p className="text-[11px] text-slate-400">CrowdCall Consensus</p>
                            <p className="text-lg font-bold font-mono-tabular text-white">
                              {consensus.yesPct ?? 50}% YES
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono-tabular">
                              {consensus.yesCount} YES / {consensus.noCount} NO · Avg{' '}
                              {consensus.avgConfidencePct ?? 0}%
                            </p>
                          </div>

                          <div className="rounded-xl bg-[#0D101B] border border-white/10 p-3.5 space-y-1">
                            <p className="text-[11px] text-slate-400">Solana pm-AMM Odds</p>
                            <p className="text-lg font-bold font-mono-tabular text-sky-300">
                              {consensus.pmAmmYesPct}% YES
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Live on-chain pool pricing
                            </p>
                          </div>
                        </div>

                        <div className="h-2 rounded-full bg-rose-500/30 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${consensus.yesPct ?? 50}%` }}
                          />
                        </div>

                        {/* Share Prediction Card & Link */}
                        {consensus.viewerCall && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyLink(
                                    `${window.location.origin}/?market=${activeMarket.id}&crowdcall=1`,
                                    'CrowdCall link'
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-[#0D101B] border border-white/15 text-xs text-slate-200 hover:text-white inline-flex items-center gap-1.5"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                Copy Market Link
                              </button>
                              {!activeMarket.resolved && activeMarket.status === 'Open' && (
                                <button
                                  type="button"
                                  onClick={() => setUpdateOpen((v) => !v)}
                                  className="px-3 py-1.5 rounded-lg bg-[#0D101B] border border-violet-500/40 text-xs text-violet-200 hover:text-white inline-flex items-center gap-1.5"
                                >
                                  <History className="w-3.5 h-3.5" />
                                  {updateOpen ? 'Close Stance Update' : 'Add Stance Version'}
                                </button>
                              )}
                            </div>

                            {shareablePeers.length > 0 && (
                              <div className="flex items-center gap-1.5">
                                <select
                                  aria-label="Select friend to share prediction card"
                                  value={sharePeerUid}
                                  onChange={(e) => setSharePeerUid(e.target.value)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#0D101B] border border-white/15 text-xs text-white"
                                >
                                  {shareablePeers.map((u) => (
                                    <option key={u.uid} value={u.uid}>
                                      {u.nickname || `@${u.username}`}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => void handleShareCardToChat()}
                                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white inline-flex items-center gap-1"
                                >
                                  <Send className="w-3 h-3" />
                                  Share Card
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Separate Versioned Stance Update Form */}
                      {updateOpen && consensus.viewerCall && (
                        <form
                          onSubmit={handleUpdateStance}
                          className="rounded-xl bg-[#07080D] border border-white/15 p-4 space-y-3"
                        >
                          <p className="text-xs font-semibold text-white">
                            Record New Stance Version (Original{' '}
                            {consensus.viewerCall.originalSide} @{' '}
                            {consensus.viewerCall.originalConfidence}% stays locked for accuracy)
                          </p>
                          <div className="grid sm:grid-cols-3 gap-3 items-end">
                            <div>
                              <label htmlFor="upd-side" className="block text-[11px] text-slate-400 mb-1">
                                Updated Side
                              </label>
                              <select
                                id="upd-side"
                                value={updateSide}
                                onChange={(e) => setUpdateSide(e.target.value as CrowdCallSide)}
                                className="w-full px-3 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white"
                              >
                                <option value="YES">YES</option>
                                <option value="NO">NO</option>
                              </select>
                            </div>
                            <div>
                              <label htmlFor="upd-conf" className="block text-[11px] text-slate-400 mb-1">
                                Updated Confidence ({updateConfidence}%)
                              </label>
                              <input
                                id="upd-conf"
                                type="range"
                                min={MIN_CROWDCALL_CONFIDENCE}
                                max={MAX_CROWDCALL_CONFIDENCE}
                                value={updateConfidence}
                                onChange={(e) => setUpdateConfidence(Number(e.target.value))}
                                className="w-full accent-violet-500"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={submittingUpdate}
                              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
                            >
                              {submittingUpdate
                                ? 'Saving...'
                                : `Save v${consensus.viewerCall.versions.length + 1}`}
                            </button>
                          </div>
                          <input
                            type="text"
                            maxLength={300}
                            value={updateNote}
                            onChange={(e) => setUpdateNote(e.target.value)}
                            placeholder="Reason for updating your latest stance..."
                            className="w-full px-3 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white"
                          />
                        </form>
                      )}

                      {/* Authorized Individual Calls Feed */}
                      <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                          Authorized Calls &amp; Rationales ({authorizedMarketCalls.length})
                        </h3>
                        {authorizedMarketCalls.length === 0 ? (
                          <p className="text-xs text-slate-400">No calls recorded for this market yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {authorizedMarketCalls.map((c) => (
                              <div
                                key={c.id}
                                className="rounded-xl bg-[#07080D] border border-white/10 p-3.5 space-y-1.5 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-white">
                                    {c.nickname || `@${c.username}`}
                                    {c.groupName && (
                                      <span className="text-sky-300 font-normal">
                                        {' '}· Group: {c.groupName}
                                      </span>
                                    )}
                                  </span>
                                  <div className="flex items-center gap-2 font-mono-tabular">
                                    <span
                                      className={
                                        c.originalSide === 'YES'
                                          ? 'text-emerald-300 font-semibold'
                                          : 'text-rose-300 font-semibold'
                                      }
                                    >
                                      Original: {c.originalSide} ({c.originalConfidence}%)
                                    </span>
                                    {c.versions.length > 1 && (
                                      <span className="text-violet-300">
                                        · Latest v{c.versions.length}: {c.currentSide} (
                                        {c.currentConfidence}%)
                                      </span>
                                    )}
                                  </div>
                                </div>
                                {c.rationale && (
                                  <p className="text-slate-300 leading-relaxed">{c.rationale}</p>
                                )}
                                <p className="text-[11px] text-slate-500">
                                  Timestamp: {new Date(c.createdAt).toLocaleString()}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              </>
            ) : (
              <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-10 text-center space-y-3">
                <p className="text-sm text-slate-300">
                  Syncing live Solana Devnet markets for CrowdCall...
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Prediction Groups Section */
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateGroup}
            className="lg:col-span-5 rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-violet-400" />
              Create Prediction Group
            </h2>
            <div>
              <label htmlFor="grp-name" className="block text-xs text-slate-300 mb-1">
                Group Name
              </label>
              <input
                id="grp-name"
                type="text"
                required
                minLength={3}
                maxLength={60}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="e.g., Champions League Callers"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
            </div>
            <div>
              <label htmlFor="grp-desc" className="block text-xs text-slate-300 mb-1">
                Description
              </label>
              <textarea
                id="grp-desc"
                rows={2}
                required
                maxLength={240}
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
                placeholder="What topics does this group predict together?"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label htmlFor="grp-cat" className="block text-xs text-slate-300 mb-1">
                  Topic Focus
                </label>
                <select
                  id="grp-cat"
                  value={groupCat}
                  onChange={(e) =>
                    setGroupCat(e.target.value as PredictionCategoryId | 'all')
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                >
                  <option value="all">All Markets</option>
                  {PREDICTION_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="grp-privacy" className="block text-xs text-slate-300 mb-1">
                  Access Mode
                </label>
                <select
                  id="grp-privacy"
                  value={groupPrivacy}
                  onChange={(e) => setGroupPrivacy(e.target.value as 'public' | 'private')}
                  className="w-full px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white"
                >
                  <option value="public">Public (Open Join)</option>
                  <option value="private">Private (Invite Code)</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={creatingGroup}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white"
            >
              {creatingGroup ? 'Creating...' : 'Create Group'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {predictionGroups.map((g) => {
              const isMember = isGroupMember(g, currentUser.uid);
              const isExactJoined =
                g.ownerUid === currentUser.uid || g.memberUids.includes(currentUser.uid);
              return (
                <div
                  key={g.id}
                  className="rounded-2xl bg-[#0D101B] border border-white/10 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-400 flex items-center gap-1.5">
                        {g.privacy === 'private' ? (
                          <span className="text-amber-300 inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            Private Invite-Only
                          </span>
                        ) : (
                          <span className="text-sky-300">Public Group</span>
                        )}
                        {' · '}
                        <span>
                          {g.category === 'all'
                            ? 'All Categories'
                            : formatPredictionCategory(g.category)}
                        </span>
                        {' · '}
                        <span>{g.memberCount} members</span>
                      </p>
                      <h3 className="text-base font-semibold text-white">{g.name}</h3>
                    </div>

                    {isExactJoined ? (
                      <span className="text-xs font-semibold text-emerald-300">
                        {g.ownerUid === currentUser.uid ? 'Owner' : 'Joined'}
                      </span>
                    ) : g.privacy === 'public' ? (
                      <button
                        type="button"
                        onClick={() => void joinPredictionGroup({ groupId: g.id })}
                        className="px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
                      >
                        Join Group
                      </button>
                    ) : null}
                  </div>

                  <p className="text-xs text-slate-300">{g.description}</p>

                  {g.privacy === 'private' && isMember && g.inviteCode && (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#07080D] border border-white/10 px-3 py-2 text-xs">
                      <span className="text-slate-300 font-mono-tabular">
                        Invite Code: <strong className="text-white">{g.inviteCode}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(g.inviteCode || '', 'Invite code')}
                        className="text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </button>
                    </div>
                  )}

                  {g.privacy === 'private' && !isExactJoined && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        aria-label={`Invite code for ${g.name}`}
                        value={inviteInputs[g.id] || ''}
                        onChange={(e) =>
                          setInviteInputs((prev) => ({
                            ...prev,
                            [g.id]: e.target.value,
                          }))
                        }
                        placeholder="Enter invite code (e.g., VERI-2026)"
                        className="flex-1 px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white font-mono-tabular"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void joinPredictionGroup({
                            groupId: g.id,
                            inviteCode: inviteInputs[g.id],
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white whitespace-nowrap"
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
    </div>
  );
}
