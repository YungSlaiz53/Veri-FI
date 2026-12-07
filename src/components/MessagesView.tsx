import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Flag,
  Image as ImageIcon,
  Inbox,
  LogOut,
  Mail,
  Mic,
  RefreshCw,
  Search,
  Send,
  ShieldBan,
  Sparkles,
  Swords,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  fetchGmailMessages,
  fetchGmailProfile,
  sendGmailMessage,
  type GmailMessageSummary,
  type GmailProfileSummary,
} from '../lib/gmail';
import { firebaseProjectId } from '../lib/firebase';
import { useVeriFi } from '../lib/store';
import { validateGmailComposeDraft, type GmailComposeDraft } from '../utils/gmailHelpers';
import { GoogleSignInButton } from './GoogleSignInButton';

export function MessagesView() {
  const {
    conversations,
    messages,
    currentUser,
    users,
    challenges,
    markets,
    crowdCallPredictions,
    gmailAccessToken,
    gmailAuthError,
    connectGmailAccount,
    disconnectGmailSession,
    sendChatMessage,
    markConversationRead,
    reportMessage,
    toggleBlockUser,
    toggleFollowUser,
    openMarketDetail,
    setActiveTab,
    pushToast,
  } = useVeriFi();

  const [viewMode, setViewMode] = useState<'chats' | 'gmail'>('chats');
  const [selectedConvId, setSelectedConvId] = useState<string>(conversations[0]?.id || '');
  const [draft, setDraft] = useState('');
  const [typingSim, setTypingSim] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  // Gmail workspace state
  const [gmailProfile, setGmailProfile] = useState<GmailProfileSummary | null>(null);
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>([]);
  const [gmailSearch, setGmailSearch] = useState('');
  const [gmailLoading, setGmailLoading] = useState(false);
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [pendingSendConfirm, setPendingSendConfirm] = useState<GmailComposeDraft | null>(null);
  const [sendingGmail, setSendingGmail] = useState(false);

  const activeConv = conversations.find((c) => c.id === selectedConvId) || conversations[0];
  const threadMessages = messages.filter((m) => m.conversationId === activeConv?.id);
  const getPeerLabel = (peerUid: string, fallbackDisplay: string) => {
    const u = users.find((x) => x.uid === peerUid);
    return u?.nickname?.trim() || fallbackDisplay;
  };

  useEffect(() => {
    if (activeConv) {
      markConversationRead(activeConv.id);
    }
  }, [activeConv?.id]);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [threadMessages.length, activeConv?.id]);

  const loadGmailInbox = async (token: string, queryOverride?: string) => {
    setGmailLoading(true);
    setGmailError(null);
    try {
      const [profile, msgs] = await Promise.all([
        fetchGmailProfile(token),
        fetchGmailMessages(token, { maxResults: 8, query: queryOverride ?? gmailSearch }),
      ]);
      setGmailProfile(profile);
      setGmailMessages(msgs);
    } catch (err) {
      setGmailError(err instanceof Error ? err.message : 'Unable to fetch Gmail messages.');
    } finally {
      setGmailLoading(false);
    }
  };

  useEffect(() => {
    if (viewMode === 'gmail' && gmailAccessToken) {
      void loadGmailInbox(gmailAccessToken);
    } else if (!gmailAccessToken) {
      setGmailProfile(null);
      setGmailMessages([]);
    }
  }, [viewMode, gmailAccessToken]);

  const handleConnectGmail = async () => {
    const token = await connectGmailAccount();
    if (token) {
      await loadGmailInbox(token);
    }
  };

  const handlePrefillChallengeInvite = () => {
    const sample = challenges[0];
    if (!sample) return;
    setComposeSubject(`Veri-Fi Challenge Invite: ${sample.title}`);
    setComposeBody(
      `Hey! I challenged you on Veri-Fi:\n\n` +
        `${sample.title}\n` +
        `Stake: ${(sample.stakeLamports / 1_000_000_000).toFixed(2)} SOL\n` +
        `Rules: ${sample.rules}\n\n` +
        `Open Veri-Fi to review and accept.`
    );
  };

  const handlePrefillMarketInvite = () => {
    const sampleMarket = markets[0];
    if (!sampleMarket) return;
    setComposeSubject(`Veri-Fi CrowdCall: ${sampleMarket.title}`);
    setComposeBody(
      `What's your prediction on Veri-Fi?\n\n` +
        `Market: ${sampleMarket.title}\n` +
        `Current YES probability: ${Math.round(sampleMarket.yesProbability * 100)}%\n\n` +
        `Make your CrowdCall or trade YES/NO shares on Veri-Fi.`
    );
  };

  const handleReviewGmailSend = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateGmailComposeDraft({
      to: composeTo,
      subject: composeSubject,
      body: composeBody,
    });
    if (!check.ok) {
      pushToast('error', 'Check email details', check.error);
      return;
    }
    setPendingSendConfirm(check.value);
  };

  const handleConfirmedGmailSend = async () => {
    if (!pendingSendConfirm || !gmailAccessToken) return;
    setSendingGmail(true);
    try {
      await sendGmailMessage(gmailAccessToken, pendingSendConfirm);
      pushToast('success', 'Email sent via Gmail', `Sent to ${pendingSendConfirm.to}.`);
      setPendingSendConfirm(null);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      await loadGmailInbox(gmailAccessToken);
    } catch (err) {
      pushToast(
        'error',
        'Failed to send Gmail message',
        err instanceof Error ? err.message : 'Unable to send email.'
      );
    } finally {
      setSendingGmail(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draft.trim()) return;
    await sendChatMessage(activeConv.id, {
      kind: 'text',
      body: draft,
    });
    setDraft('');
    setTypingSim(false);
  };

  const handleSendChallengeCard = async () => {
    if (!activeConv) return;
    const sample = challenges[0];
    if (!sample) return;
    await sendChatMessage(activeConv.id, {
      kind: 'challenge_invite',
      body: `Challenge Invite: ${sample.title}`,
      challengeId: sample.id,
      challengeTitle: sample.title,
      challengeStakeSol: sample.stakeLamports / 1_000_000_000,
    });
  };

  const handleSendMarketOrPredictionCard = async () => {
    if (!activeConv) return;
    const myCall = crowdCallPredictions.find((p) => p.userId === currentUser.uid);
    if (myCall) {
      await sendChatMessage(activeConv.id, {
        kind: 'prediction_card',
        body: `CrowdCall Card: ${myCall.originalSide} (${myCall.originalConfidence}%) on ${myCall.marketTitle}`,
        marketId: myCall.marketId,
        marketTitle: myCall.marketTitle,
        predictionId: myCall.id,
        predictionSide: myCall.originalSide,
        predictionConfidence: myCall.originalConfidence,
      });
      return;
    }
    const sampleMarket = markets[0];
    if (!sampleMarket) return;
    await sendChatMessage(activeConv.id, {
      kind: 'market_share',
      body: `Market Share: ${sampleMarket.title}`,
      marketId: sampleMarket.id,
      marketTitle: sampleMarket.title,
    });
  };

  const handleImageAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConv) return;
    if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) {
      pushToast('error', 'Invalid file', 'Only image files under 10 MB are permitted.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      await sendChatMessage(activeConv.id, {
        kind: 'image',
        body: `Shared image evidence: ${file.name}`,
        mediaUrl: typeof reader.result === 'string' ? reader.result : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleVoiceNote = async () => {
    if (!activeConv) return;
    await sendChatMessage(activeConv.id, {
      kind: 'voice',
      body: 'Voice note attachment (0:14 audio memo)',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Private Messages &amp; Gmail</h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time 1-to-1 conversations, challenge cards, and connected Gmail inbox &amp; email invites.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#0D101B] border border-white/10">
          <button
            type="button"
            onClick={() => setViewMode('chats')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
              viewMode === 'chats'
                ? 'bg-violet-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            Direct Chats
          </button>
          <button
            type="button"
            onClick={() => setViewMode('gmail')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
              viewMode === 'gmail'
                ? 'bg-violet-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            Gmail Inbox &amp; Invites
            {gmailAccessToken && (
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-label="Gmail connected" />
            )}
          </button>
        </div>
      </div>

      {viewMode === 'gmail' ? (
        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-6">
          {!gmailAccessToken ? (
            <div className="max-w-md mx-auto py-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-violet-600/15 border border-violet-500/30 flex items-center justify-center mx-auto text-violet-300">
                <Mail className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-semibold text-white">Connect Your Gmail Account</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Authorize Gmail access to read your recent emails and send Veri-Fi Challenge or CrowdCall invitations from your Gmail address. Access tokens stay strictly in memory and are cleared when you sign out.
                </p>
              </div>
              <div className="pt-1">
                <GoogleSignInButton onClick={handleConnectGmail} label="Sign in with Google" />
              </div>
              {gmailAuthError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 leading-relaxed text-left space-y-2">
                  <p>{gmailAuthError}</p>
                  {gmailAuthError.toLowerCase().includes('authorized domains') && firebaseProjectId && (
                    <a
                      href={`https://console.firebase.google.com/project/${encodeURIComponent(firebaseProjectId)}/authentication/settings`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-[11px]"
                    >
                      Open Firebase Authorized Domains
                    </a>
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Inbox className="w-4 h-4 text-emerald-400" />
                    <span className="text-sm font-semibold text-white">
                      {gmailProfile?.emailAddress || currentUser.email || 'Connected Gmail'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-semibold text-emerald-300">
                      Connected
                    </span>
                  </div>
                  {gmailProfile && (
                    <p className="text-xs text-slate-400">
                      {gmailProfile.messagesTotal.toLocaleString()} messages · {gmailProfile.threadsTotal.toLocaleString()} threads
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadGmailInbox(gmailAccessToken)}
                    disabled={gmailLoading}
                    className="px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/10 text-xs text-slate-200 hover:text-white inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${gmailLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={disconnectGmailSession}
                    className="px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/10 text-xs text-slate-300 hover:text-rose-300 inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Disconnect
                  </button>
                </div>
              </div>

              {gmailError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-center justify-between gap-3">
                  <span>{gmailError}</span>
                  <button
                    type="button"
                    onClick={handleConnectGmail}
                    className="px-3 py-1 rounded-lg bg-white text-slate-900 font-semibold shrink-0"
                  >
                    Reconnect
                  </button>
                </div>
              )}

              <div className="grid lg:grid-cols-12 gap-6">
                {/* Recent Gmail Messages */}
                <div className="lg:col-span-7 space-y-3">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void loadGmailInbox(gmailAccessToken, gmailSearch);
                    }}
                    className="flex items-center gap-2"
                  >
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={gmailSearch}
                        onChange={(e) => setGmailSearch(e.target.value)}
                        placeholder="Search Gmail (e.g. from:friend@gmail.com or challenge)"
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs font-medium text-slate-200 hover:text-white"
                    >
                      Search
                    </button>
                  </form>

                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {gmailLoading && gmailMessages.length === 0 ? (
                      <p className="text-xs text-slate-400 py-8 text-center">Loading Gmail inbox...</p>
                    ) : gmailMessages.length === 0 ? (
                      <p className="text-xs text-slate-400 py-8 text-center">
                        No Gmail messages matched this view.
                      </p>
                    ) : (
                      gmailMessages.map((email) => (
                        <div
                          key={email.id}
                          className="p-3.5 rounded-xl bg-[#07080D] border border-white/10 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-white line-clamp-1">
                              {email.subject}
                            </p>
                            <span className="text-[10px] text-slate-500 shrink-0">
                              {email.date ? email.date.split(',')[1]?.trim().slice(0, 12) || email.date : ''}
                            </span>
                          </div>
                          <p className="text-[11px] text-sky-300 truncate">{email.from}</p>
                          <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                            {email.snippet}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Compose & Send Gmail Invite */}
                <form
                  onSubmit={handleReviewGmailSend}
                  className="lg:col-span-5 rounded-xl bg-[#07080D] border border-white/10 p-4 space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">Send Email via Gmail</h3>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handlePrefillChallengeInvite}
                      className="px-2.5 py-1 rounded-lg bg-violet-600/15 border border-violet-500/30 text-[11px] text-violet-200 hover:bg-violet-600/25 inline-flex items-center gap-1"
                    >
                      <Swords className="w-3 h-3" />
                      Prefill Challenge Invite
                    </button>
                    <button
                      type="button"
                      onClick={handlePrefillMarketInvite}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/30 text-[11px] text-sky-200 hover:bg-sky-500/25 inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      Prefill CrowdCall
                    </button>
                  </div>

                  <div>
                    <label htmlFor="gmail-compose-to" className="block text-[11px] text-slate-300 mb-1">
                      Recipient Email
                    </label>
                    <input
                      id="gmail-compose-to"
                      type="email"
                      value={composeTo}
                      onChange={(e) => setComposeTo(e.target.value)}
                      placeholder="friend@gmail.com"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="gmail-compose-subject" className="block text-[11px] text-slate-300 mb-1">
                      Subject
                    </label>
                    <input
                      id="gmail-compose-subject"
                      type="text"
                      value={composeSubject}
                      onChange={(e) => setComposeSubject(e.target.value)}
                      placeholder="Veri-Fi Challenge Invitation"
                      className="w-full px-3 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="gmail-compose-body" className="block text-[11px] text-slate-300 mb-1">
                      Message
                    </label>
                    <textarea
                      id="gmail-compose-body"
                      rows={5}
                      value={composeBody}
                      onChange={(e) => setComposeBody(e.target.value)}
                      placeholder="Write your email or challenge invite..."
                      className="w-full px-3 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500 resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Review &amp; Send Email
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 rounded-2xl bg-[#0D101B] border border-white/10 overflow-hidden min-h-[540px]">
          {/* Conversation List */}
          <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/10 divide-y divide-white/10">
            {conversations.map((conv) => {
              const peerLabel = getPeerLabel(conv.peerUid, conv.peerDisplayName);
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedConvId(conv.id)}
                  className={`w-full p-4 text-left flex items-center gap-3 transition-colors ${
                    activeConv?.id === conv.id ? 'bg-violet-600/15' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <img
                    src={conv.peerAvatarUrl}
                    alt={peerLabel}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white truncate">{peerLabel}</p>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {conv.peerOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{conv.lastMessageText}</p>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Thread Viewport */}
          {activeConv ? (
            <div className="lg:col-span-8 flex flex-col justify-between">
              <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">
                    {getPeerLabel(activeConv.peerUid, activeConv.peerDisplayName)}{' '}
                    <span className="text-xs font-normal text-slate-400">@{activeConv.peerUsername}</span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {typingSim ? 'Typing...' : activeConv.peerOnline ? 'Active now' : 'Offline'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFollowUser(activeConv.peerUid)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${
                      currentUser.followingIds.includes(activeConv.peerUid)
                        ? 'bg-sky-500/15 border border-sky-400/40 text-sky-300'
                        : 'bg-[#07080D] border border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {currentUser.followingIds.includes(activeConv.peerUid) ? (
                      <UserCheck className="w-3.5 h-3.5" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    {currentUser.followingIds.includes(activeConv.peerUid) ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleBlockUser(activeConv.peerUid)}
                    className="px-3 py-1.5 rounded-lg bg-[#07080D] border border-white/10 text-xs text-slate-300 hover:text-rose-300 inline-flex items-center gap-1.5"
                  >
                    <ShieldBan className="w-3.5 h-3.5" />
                    {currentUser.blockedUserIds.includes(activeConv.peerUid) ? 'Unblock' : 'Block'}
                  </button>
                </div>
              </div>

              <div
                ref={messagesContainerRef}
                className="flex-1 p-5 space-y-3.5 overflow-y-auto max-h-[380px]"
              >
                {threadMessages.map((msg) => {
                  const isMine = msg.senderId === currentUser.uid;
                  const isRead = msg.readBy.includes(activeConv.peerUid);
                  return (
                    <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm space-y-2 ${
                          isMine
                            ? 'bg-violet-600 text-white'
                            : 'bg-[#121728] border border-white/10 text-slate-100'
                        }`}
                      >
                        {msg.kind === 'challenge_invite' && (
                          <div className="p-2.5 rounded-xl bg-black/25 border border-white/15 space-y-1">
                            <p className="text-xs font-semibold text-sky-300">Challenge Invitation</p>
                            <p className="text-xs font-medium">{msg.challengeTitle}</p>
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-[11px] font-mono-tabular">
                                Stake: {msg.challengeStakeSol} SOL
                              </span>
                              <button
                                type="button"
                                onClick={() => setActiveTab('challenge_arena')}
                                className="text-[11px] underline text-sky-200"
                              >
                                Open Lobby
                              </button>
                            </div>
                          </div>
                        )}

                        {(msg.kind === 'prediction_card' || msg.kind === 'market_share') && (
                          <div className="p-2.5 rounded-xl bg-black/25 border border-sky-400/25 space-y-1">
                            <p className="text-xs font-semibold text-sky-300 inline-flex items-center gap-1">
                              {msg.kind === 'prediction_card' ? (
                                <Sparkles className="w-3 h-3" />
                              ) : (
                                <Compass className="w-3 h-3" />
                              )}
                              {msg.kind === 'prediction_card' ? 'CrowdCall Prediction Card' : 'Shared Market'}
                            </p>
                            <p className="text-xs font-medium">{msg.marketTitle}</p>
                            <div className="flex items-center justify-between gap-3 pt-1">
                              {msg.predictionSide ? (
                                <span className="text-[11px] font-mono-tabular">
                                  Call: {msg.predictionSide} ({msg.predictionConfidence}%)
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-300">Solana Devnet Market</span>
                              )}
                              {msg.marketId && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openMarketDetail(
                                      msg.marketId!,
                                      msg.kind === 'prediction_card' ? 'crowdcall' : 'market_detail'
                                    )
                                  }
                                  className="text-[11px] underline text-sky-200"
                                >
                                  Open
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {msg.kind === 'image' && msg.mediaUrl && (
                          <img
                            src={msg.mediaUrl}
                            alt="Chat attachment"
                            className="rounded-xl max-h-48 object-cover"
                          />
                        )}

                        <p className="leading-relaxed">{msg.body}</p>
                      </div>

                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                        <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {isMine && <span>· {isRead ? 'Read' : 'Sent'}</span>}
                        {!isMine && !msg.reported && (
                          <button
                            type="button"
                            onClick={() => reportMessage(msg.id)}
                            className="hover:text-rose-300 inline-flex items-center gap-1"
                          >
                            <Flag className="w-3 h-3" />
                            Report
                          </button>
                        )}
                        {msg.reported && <span className="text-amber-300">· Reported</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSend} className="p-4 border-t border-white/10 flex flex-wrap items-center gap-2">
                <label className="p-2.5 rounded-xl bg-[#07080D] border border-white/10 text-slate-300 hover:text-white cursor-pointer">
                  <ImageIcon className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageAttachment}
                  />
                </label>
                <button
                  type="button"
                  aria-label="Send voice note"
                  onClick={handleVoiceNote}
                  className="p-2.5 rounded-xl bg-[#07080D] border border-white/10 text-slate-300 hover:text-white"
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Share challenge invitation card"
                  onClick={handleSendChallengeCard}
                  className="p-2.5 rounded-xl bg-[#07080D] border border-white/10 text-violet-300 hover:text-violet-200"
                >
                  <Swords className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Share CrowdCall prediction or market card"
                  onClick={handleSendMarketOrPredictionCard}
                  className="p-2.5 rounded-xl bg-[#07080D] border border-white/10 text-sky-300 hover:text-sky-200"
                >
                  <Sparkles className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  aria-label="Message input"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    setTypingSim(e.target.value.length > 0);
                  }}
                  placeholder="Write a private message..."
                  className="flex-1 min-w-[180px] px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </form>
            </div>
          ) : (
            <div className="lg:col-span-8 flex items-center justify-center p-10 text-sm text-slate-400">
              Select a user from Social to start messaging.
            </div>
          )}
        </div>
      )}

      {pendingSendConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gmail-confirm-heading"
            className="w-full max-w-md rounded-2xl bg-[#0D101B] border border-white/15 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 id="gmail-confirm-heading" className="text-base font-semibold text-white">
                  Confirm Send Email via Gmail
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  This will send a real email from{' '}
                  <span className="text-slate-200 font-medium">
                    {gmailProfile?.emailAddress || currentUser.email || 'your connected Gmail'}
                  </span>
                  .
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#07080D] border border-white/10 p-3.5 space-y-2 text-xs">
              <div>
                <span className="text-slate-400">To: </span>
                <span className="text-white font-medium">{pendingSendConfirm.to}</span>
              </div>
              <div>
                <span className="text-slate-400">Subject: </span>
                <span className="text-white font-medium">{pendingSendConfirm.subject}</span>
              </div>
              <div className="pt-1 border-t border-white/10 text-slate-300 whitespace-pre-wrap max-h-40 overflow-y-auto">
                {pendingSendConfirm.body}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={sendingGmail}
                onClick={() => setPendingSendConfirm(null)}
                className="px-4 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendingGmail}
                onClick={handleConfirmedGmailSend}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white disabled:opacity-60"
              >
                {sendingGmail ? 'Sending...' : 'Confirm & Send Email'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
