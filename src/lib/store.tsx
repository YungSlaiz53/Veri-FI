import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import {
  connectExternalWallet,
  disconnectExternalWallet,
  signOwnershipMessage,
  type WalletProviderName,
} from './solana';
import {
  DEMO_AUDIT_LOGS,
  DEMO_CHALLENGES,
  DEMO_CONVERSATIONS,
  DEMO_CURRENT_USER,
  DEMO_LEDGER,
  DEMO_LOCATION_PROMPTS,
  DEMO_MESSAGES,
  DEMO_MOVIE_PREDICTIONS,
  DEMO_REDEMPTIONS,
  DEMO_REFERRALS,
  DEMO_SPORTS_FIXTURES,
  DEMO_TOD_PROMPTS,
  DEMO_USERS,
  DEMO_WALLET_ACCOUNT,
  INITIAL_CATEGORIES,
} from './seedData';
import type {
  ActiveCategoryId,
  AdminAuditLog,
  AppNotification,
  CategoryConfig,
  Challenge,
  ChallengeEvidence,
  ChatMessage,
  Conversation,
  LocationPrompt,
  MarketAuditEntry,
  MarketComment,
  MarketDispute,
  MarketTradeRecord,
  MoviePredictionItem,
  NavTab,
  PredictionCategoryId,
  PredictionMarket,
  RedemptionRecord,
  ReferralRecord,
  ResolverRole,
  SportsFixture,
  TruthOrDarePrompt,
  UserProfile,
  VerificationMethod,
  WalletAccount,
  WalletLedgerEntry,
  WalletTokenBalances,
} from '../types/verifi';
import {
  calculateWithdrawalBreakdown,
  canAcceptChallenge,
  canCancelChallenge,
  computeChallengePoolLamports,
  DEFAULT_APP_FEE_BPS,
  LAMPORTS_PER_SOL,
  solToLamports,
  validateChallengeCreation,
  validateInternalTransfer,
} from '../utils/escrowLogic';
import {
  canDisputePredictionMarket,
  canResolvePredictionMarket,
  computeEffectiveLiquidityFloat,
  quoteBuyOutcome,
  quoteSellOutcome,
  TOKEN_DECIMALS_FACTOR,
  validatePredictionMarketInput,
} from '../utils/pmAmmMath';
import {
  createPmAmmMarketAndPoolTx,
  DEVNET_USDC_MINT,
  executePmAmmBuyTx,
  executePmAmmRedeemTx,
  executePmAmmResolveTx,
  executePmAmmSellTx,
  fetchUserPositionsForMarkets,
} from './pmAmm';
import {
  deriveSafeUsername,
  normalizeReferralCode,
  type AuthRegistrationDraft,
} from '../utils/authConfig';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export interface DevnetInfo {
  online: boolean;
  cluster: string;
  rpcUrl: string;
  programId: string;
  treasuryPubkey: string;
  appFeeBps: number;
  slot: number | null;
  explorerBaseUrl: string;
}

interface CreateChallengeInput {
  category: ActiveCategoryId;
  title: string;
  description: string;
  challengeType: string;
  rules: string;
  stakeSol: number;
  verificationMethod: VerificationMethod;
  expiresAt: string;
}

interface VeriFiContextValue {
  authMode: 'unauthenticated' | 'firebase' | 'demo';
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  currentUser: UserProfile;
  wallet: WalletAccount;
  ledger: WalletLedgerEntry[];
  challenges: Challenge[];
  users: UserProfile[];
  categories: CategoryConfig[];
  conversations: Conversation[];
  messages: ChatMessage[];
  referrals: ReferralRecord[];
  redemptions: RedemptionRecord[];
  sportsFixtures: SportsFixture[];
  moviePredictions: MoviePredictionItem[];
  locationPrompts: LocationPrompt[];
  todPrompts: TruthOrDarePrompt[];
  auditLogs: AdminAuditLog[];
  notifications: AppNotification[];
  toasts: ToastMessage[];
  devnetInfo: DevnetInfo;
  appFeeBps: number;
  treasuryBalanceLamports: number;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  sharedChallengeId: string | null;
  setSharedChallengeId: (id: string | null) => void;
  loadChallengeById: (id: string) => Promise<Challenge | null>;
  veriBotOpen: boolean;
  setVeriBotOpen: (open: boolean) => void;
  veriBotContextChallenge: Challenge | null;
  setVeriBotContextChallenge: (c: Challenge | null) => void;
  pushToast: (tone: ToastMessage['tone'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;

  // Auth actions
  enterDemoSandbox: () => void;
  signInWithGoogle: (draft?: AuthRegistrationDraft) => Promise<void>;
  loginAdminPortal: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerWithEmail: (input: AuthRegistrationDraft) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshEmailVerificationStatus: () => Promise<boolean>;
  updateAccountPassword: (newPassword: string) => Promise<void>;
  logout: () => Promise<void>;

  // Challenge actions
  createChallenge: (input: CreateChallengeInput) => Promise<Challenge | null>;
  acceptChallenge: (challengeId: string) => Promise<boolean>;
  cancelChallenge: (challengeId: string) => Promise<boolean>;
  submitEvidence: (
    challengeId: string,
    input: { summary: string; mediaUrl?: string; locationLat?: number; locationLng?: number; isDispute?: boolean }
  ) => Promise<boolean>;
  resolveChallenge: (challengeId: string, winnerId: string, reason: string) => Promise<boolean>;

  // Wallet & Solana actions
  connectPrivateWallet: (provider: WalletProviderName) => Promise<boolean>;
  disconnectPrivateWallet: () => Promise<void>;
  verifyPrivateWalletOwnership: () => Promise<boolean>;
  verifyDevnetDeposit: (signature: string, amountSol: number) => Promise<boolean>;
  requestWithdrawal: (grossSol: number, destinationPubkey: string) => Promise<boolean>;
  sendInternalTransfer: (recipientUid: string, amountSol: number, note?: string) => Promise<boolean>;

  // Social & Chat actions
  startConversationWith: (peerUid: string) => string;
  sendChatMessage: (
    conversationId: string,
    input: {
      kind: ChatMessage['kind'];
      body: string;
      mediaUrl?: string;
      challengeId?: string;
      challengeTitle?: string;
      challengeStakeSol?: number;
    }
  ) => Promise<void>;
  markConversationRead: (conversationId: string) => void;
  reportMessage: (messageId: string) => void;
  toggleBlockUser: (targetUid: string) => void;
  toggleFollowUser: (targetUid: string) => Promise<void>;

  // Prediction Markets (PREDICT pm-AMM)
  markets: PredictionMarket[];
  selectedMarketId: string | null;
  setSelectedMarketId: (id: string | null) => void;
  openMarketDetail: (marketId: string) => void;
  marketTrades: MarketTradeRecord[];
  marketComments: MarketComment[];
  marketDisputes: MarketDispute[];
  marketAuditLogs: MarketAuditEntry[];
  walletTokenBalances: WalletTokenBalances | null;
  userPositions: Record<string, { yesRaw: number; noRaw: number; lpRaw: number }>;
  pmAmmMarketCount: number;
  pmAmmSyncLoading: boolean;
  pmAmmRpcError: string | null;
  refreshOnChainMarkets: (force?: boolean) => Promise<void>;
  refreshWalletBalances: () => Promise<void>;
  createPredictionMarket: (input: {
    title: string;
    description: string;
    category: PredictionCategoryId;
    closingTimeIso: string;
    resolutionRules: string;
    evidenceSource: string;
    resolverRole: ResolverRole;
    disputeWindowHours: number;
    collateralMint?: string;
    initialLiquidityUsdc: number;
    initialProbPct: number;
    feeBps: number;
    isDynamic: boolean;
  }) => Promise<PredictionMarket | null>;
  tradePredictionMarket: (input: {
    marketId: string;
    mode: 'buy' | 'sell';
    side: 'yes' | 'no';
    amountUi: number;
  }) => Promise<boolean>;
  redeemPredictionMarket: (marketId: string) => Promise<boolean>;
  resolvePredictionMarket: (input: {
    marketId: string;
    winningOutcome: boolean;
    evidenceUrl: string;
    notes?: string;
  }) => Promise<boolean>;
  submitMarketDispute: (input: {
    marketId: string;
    reason: string;
    evidenceUrl: string;
  }) => Promise<boolean>;
  reviewMarketDispute: (
    disputeId: string,
    status: 'Under Review' | 'Upheld' | 'Dismissed',
    note: string
  ) => Promise<boolean>;
  addMarketComment: (
    marketId: string,
    body: string,
    sideStance?: 'YES' | 'NO' | 'NEUTRAL'
  ) => Promise<boolean>;

  // Profile, Referrals & Admin actions
  updateUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
  requestAccountDeletion: () => Promise<void>;
  redeemReward: (rewardTitle: string, pointsCost: number) => Promise<boolean>;
  adminToggleUserSuspension: (targetUid: string) => void;
  adminUpdateAppFeeBps: (newFeeBps: number) => void;
  adminAddSportsFixture: (fixture: Omit<SportsFixture, 'id'>) => void;
  adminAddMoviePrediction: (movie: Omit<MoviePredictionItem, 'id'>) => void;
  adminSettleMoviePrediction: (movieId: string, officialOutcome: string) => void;
}

const VeriFiContext = createContext<VeriFiContextValue | null>(null);

export function VeriFiProvider({ children }: { children: React.ReactNode }) {
  const [authMode, setAuthMode] = useState<'unauthenticated' | 'firebase' | 'demo'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'demo';
      }
    }
    return 'unauthenticated';
  });
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);

  const [currentUser, setCurrentUser] = useState<UserProfile>(DEMO_CURRENT_USER);
  const [wallet, setWallet] = useState<WalletAccount>(DEMO_WALLET_ACCOUNT);
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>(DEMO_LEDGER);
  const [challenges, setChallenges] = useState<Challenge[]>(DEMO_CHALLENGES);
  const [users, setUsers] = useState<UserProfile[]>(DEMO_USERS);
  const [categories, setCategories] = useState<CategoryConfig[]>(INITIAL_CATEGORIES);
  const [conversations, setConversations] = useState<Conversation[]>(DEMO_CONVERSATIONS);
  const [messages, setMessages] = useState<ChatMessage[]>(DEMO_MESSAGES);
  const [referrals, setReferrals] = useState<ReferralRecord[]>(DEMO_REFERRALS);
  const [redemptions, setRedemptions] = useState<RedemptionRecord[]>(DEMO_REDEMPTIONS);
  const [sportsFixtures, setSportsFixtures] = useState<SportsFixture[]>(DEMO_SPORTS_FIXTURES);
  const [moviePredictions, setMoviePredictions] = useState<MoviePredictionItem[]>(DEMO_MOVIE_PREDICTIONS);
  const [locationPrompts] = useState<LocationPrompt[]>(DEMO_LOCATION_PROMPTS);
  const [todPrompts] = useState<TruthOrDarePrompt[]>(DEMO_TOD_PROMPTS);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>(DEMO_AUDIT_LOGS);
  const [notifications, setNotifications] = useState<AppNotification[]>([
    {
      id: 'notif_1',
      uid: 'demo_user_alex',
      title: 'Challenge Invitation',
      body: 'maya_k invited you to North London vs Milan: Both Teams to Score.',
      read: false,
      linkTab: 'explore',
      createdAt: '2026-11-17T18:05:00.000Z',
    },
  ]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [initialDeepMarketId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('market');
    }
    return null;
  });
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('market')) {
      return 'market_detail';
    }
    return 'home';
  });
  const [markets, setMarkets] = useState<PredictionMarket[]>([]);
  const [firestoreMarketMeta, setFirestoreMarketMeta] = useState<Record<string, Partial<PredictionMarket>>>({});
  const [selectedMarketId, setSelectedMarketId] = useState<string | null>(initialDeepMarketId);
  const [marketTrades, setMarketTrades] = useState<MarketTradeRecord[]>([]);
  const [marketComments, setMarketComments] = useState<MarketComment[]>([]);
  const [marketDisputes, setMarketDisputes] = useState<MarketDispute[]>([]);
  const [marketAuditLogs, setMarketAuditLogs] = useState<MarketAuditEntry[]>([]);
  const [walletTokenBalances, setWalletTokenBalances] = useState<WalletTokenBalances | null>(null);
  const [userPositions, setUserPositions] = useState<
    Record<string, { yesRaw: number; noRaw: number; lpRaw: number }>
  >({});
  const [pmAmmMarketCount, setPmAmmMarketCount] = useState(0);
  const [pmAmmSyncLoading, setPmAmmSyncLoading] = useState(false);
  const [pmAmmRpcError, setPmAmmRpcError] = useState<string | null>(null);
  const [sharedChallengeId, setSharedChallengeIdState] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('challenge');
      if (fromUrl) {
        try {
          sessionStorage.setItem('verifi_pending_challenge', fromUrl);
        } catch {
          // ignore storage restrictions
        }
        return fromUrl;
      }
      try {
        return sessionStorage.getItem('verifi_pending_challenge');
      } catch {
        return null;
      }
    }
    return null;
  });
  const [veriBotOpen, setVeriBotOpen] = useState(false);
  const [veriBotContextChallenge, setVeriBotContextChallenge] = useState<Challenge | null>(null);
  const [appFeeBps, setAppFeeBps] = useState<number>(DEFAULT_APP_FEE_BPS);

  const setSharedChallengeId = (id: string | null) => {
    setSharedChallengeIdState(id);
    if (typeof window !== 'undefined') {
      try {
        if (id) {
          sessionStorage.setItem('verifi_pending_challenge', id);
        } else {
          sessionStorage.removeItem('verifi_pending_challenge');
          const url = new URL(window.location.href);
          if (url.searchParams.has('challenge')) {
            url.searchParams.delete('challenge');
            window.history.replaceState({}, '', url.pathname + url.search + url.hash);
          }
        }
      } catch {
        // ignore history/storage errors
      }
    }
  };
  const [treasuryBalanceLamports, setTreasuryBalanceLamports] = useState<number>(
    Math.round(0.02 * LAMPORTS_PER_SOL)
  );
  const [devnetInfo, setDevnetInfo] = useState<DevnetInfo>({
    online: false,
    cluster: 'devnet',
    rpcUrl: 'https://api.devnet.solana.com',
    programId: '8yAq46dHnn4yFYcas3JhdUzToacpb1F2qdJqW1hrmaPJ',
    treasuryPubkey: '8yAq46dHnn3LY2Ue8U7qGc3a5tUKvFvo7xVnzryujPip',
    appFeeBps: DEFAULT_APP_FEE_BPS,
    slot: null,
    explorerBaseUrl: 'https://explorer.solana.com',
  });

  const pushToast = (tone: ToastMessage['tone'], title: string, description?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Boot connection checks + Live Devnet pm-AMM sync
  const mergeMarketWithMeta = (
    onChain: PredictionMarket,
    meta?: Partial<PredictionMarket>
  ): PredictionMarket => {
    if (!meta) return onChain;
    const isResolvedOnChain = onChain.resolved;
    const status = isResolvedOnChain
      ? 'Resolved'
      : meta.status === 'Disputed'
      ? 'Disputed'
      : onChain.status;
    return {
      ...onChain,
      description: meta.description || onChain.description,
      category: meta.category || onChain.category,
      resolutionRules: meta.resolutionRules || onChain.resolutionRules,
      evidenceSource: meta.evidenceSource || onChain.evidenceSource,
      resolverRole: meta.resolverRole || onChain.resolverRole,
      resolverDisclosure: meta.resolverDisclosure || onChain.resolverDisclosure,
      disputeWindowHours: meta.disputeWindowHours ?? onChain.disputeWindowHours,
      creatorUid: meta.creatorUid || onChain.creatorUid,
      creatorUsername: meta.creatorUsername || onChain.creatorUsername,
      resolvedEvidenceUrl: meta.resolvedEvidenceUrl || onChain.resolvedEvidenceUrl,
      resolvedNotes: meta.resolvedNotes || onChain.resolvedNotes,
      resolvedTxSignature: meta.resolvedTxSignature || onChain.resolvedTxSignature,
      status,
    };
  };

  const refreshOnChainMarkets = async (force = false) => {
    setPmAmmSyncLoading(true);
    setPmAmmRpcError(null);
    try {
      const res = await fetch(`/api/markets/onchain${force ? '?force=1' : ''}`);
      const json = await res.json();
      if (!res.ok && (!json.markets || json.markets.length === 0)) {
        throw new Error(json.error || 'Unable to sync Solana Devnet pm-AMM markets.');
      }
      const rawMarkets: PredictionMarket[] = Array.isArray(json.markets) ? json.markets : [];
      const merged = rawMarkets.map((m) => mergeMarketWithMeta(m, firestoreMarketMeta[m.id]));
      setMarkets(merged);
      setPmAmmMarketCount(Number(json.marketCount || merged.length));
      if (merged.length > 0 && !selectedMarketId) {
        setSelectedMarketId(merged[0].id);
      }
      if (json.error) {
        setPmAmmRpcError(json.error);
      }
    } catch (err) {
      setPmAmmRpcError(
        err instanceof Error ? err.message : 'Unable to reach Solana Devnet RPC.'
      );
    } finally {
      setPmAmmSyncLoading(false);
    }
  };

  const refreshWalletBalances = async () => {
    if (!currentUser.connectedSolanaPubkey) {
      setWalletTokenBalances(null);
      setUserPositions({});
      return;
    }
    try {
      const res = await fetch(
        `/api/markets/wallet-balances/${encodeURIComponent(currentUser.connectedSolanaPubkey)}`
      );
      const json = await res.json();
      if (res.ok && json.balances) {
        setWalletTokenBalances(json.balances);
      }
      if (markets.length > 0) {
        const pos = await fetchUserPositionsForMarkets(currentUser.connectedSolanaPubkey, markets);
        setUserPositions(pos);
      }
    } catch {
      // Keep prior state on transient RPC error
    }
  };

  useEffect(() => {
    void testFirestoreConnection();
    void refreshOnChainMarkets(false);
    fetch('/api/solana/devnet-info')
      .then((r) => r.json())
      .then((data) => {
        if (data?.programId) {
          setDevnetInfo(data);
        }
      })
      .catch(() => {
        // Keep defaults if offline
      });
  }, []);

  useEffect(() => {
    if (Object.keys(firestoreMarketMeta).length === 0) return;
    setMarkets((prev) => prev.map((m) => mergeMarketWithMeta(m, firestoreMarketMeta[m.id])));
  }, [firestoreMarketMeta]);

  useEffect(() => {
    void refreshWalletBalances();
  }, [currentUser.connectedSolanaPubkey, markets.length]);

  const pendingAuthDraftRef = React.useRef<Omit<AuthRegistrationDraft, 'password'> | null>(null);

  const loadCachedRegDraft = (uid: string): Omit<AuthRegistrationDraft, 'password'> | null => {
    if (pendingAuthDraftRef.current) return pendingAuthDraftRef.current;
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(`verifi_reg_draft_${uid}`);
      if (!raw) return null;
      return JSON.parse(raw) as Omit<AuthRegistrationDraft, 'password'>;
    } catch {
      return null;
    }
  };

  const persistUserDocsFromDraft = async (
    user: FirebaseUser,
    draft: Omit<AuthRegistrationDraft, 'password'> | null
  ) => {
    const userRef = doc(db, 'users', user.uid);
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    const [snap, privateSnap] = await Promise.all([getDoc(userRef), getDoc(privateRef)]);
    const fallbackName = (user.displayName || user.email?.split('@')[0] || 'challenger').replace(
      /[^a-zA-Z0-9_]/g,
      '_'
    );
    const chosenDisplayName = draft?.name?.trim() || user.displayName || fallbackName;
    const chosenNickname = draft?.nickname?.trim() || '';
    const chosenLocation = draft?.location?.trim().toUpperCase() || '';
    const chosenUsername = deriveSafeUsername(
      chosenNickname,
      chosenDisplayName,
      draft?.gmail || user.email || '',
      user.uid.slice(0, 6)
    );

    if (!snap.exists() && user.emailVerified) {
      const refCode = `VERI-${user.uid.slice(0, 6).toUpperCase()}`;
      await setDoc(userRef, {
        uid: user.uid,
        username: chosenUsername,
        displayName: chosenDisplayName.slice(0, 64),
        nickname: chosenNickname.slice(0, 32),
        bio: 'Veri-Fi Predictor on Solana Devnet.',
        avatarUrl: user.photoURL || '/src/assets/images/verifi_logo_mark_1795017981359.jpg',
        showStats: true,
        completedChallenges: 0,
        wins: 0,
        losses: 0,
        followingIds: [],
        referralCode: refCode,
        status: 'active',
        isOnline: true,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(privateRef, {
        uid: user.uid,
        email: user.email || draft?.gmail || '',
        ageVerified: true,
        jurisdictionCode: (chosenLocation || 'GLOBAL').slice(0, 16),
        dailyStakeLimitSol: 10,
        blockedUserIds: [],
        walletVerified: false,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'wallet_accounts', user.uid), {
        uid: user.uid,
        availableLamports: 0,
        lockedLamports: 0,
        pendingLamports: 0,
        totalWinningsLamports: 0,
        updatedAt: serverTimestamp(),
      });

      const normRef = normalizeReferralCode(draft?.referralCode);
      if (normRef) {
        try {
          const refSnap = await getDocs(
            query(collection(db, 'users'), where('referralCode', '==', normRef), limit(1))
          );
          if (!refSnap.empty) {
            const referrerDoc = refSnap.docs[0];
            if (referrerDoc.id !== user.uid) {
              const referralId = `ref_${user.uid}`;
              await setDoc(doc(db, 'referrals', referralId), {
                id: referralId,
                referrerUid: referrerDoc.id,
                referredUid: user.uid,
                referredUsername: chosenNickname || chosenDisplayName || 'member',
                pointsAwarded: 100,
                milestone: 'registered',
                status: 'pending',
                createdAt: serverTimestamp(),
              });
            }
          }
        } catch {
          // Optional referral code attribution should not block user bootstrap
        }
      }

      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem(`verifi_reg_draft_${user.uid}`);
        } catch {
          // ignore
        }
      }
    }
    return { snap, privateSnap, chosenUsername, chosenDisplayName, chosenNickname, chosenLocation };
  };

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setAuthMode('firebase');
        const draft = loadCachedRegDraft(user.uid);
        try {
          const {
            snap,
            privateSnap,
            chosenUsername,
            chosenDisplayName,
            chosenNickname,
            chosenLocation,
          } = await persistUserDocsFromDraft(user, draft);

          if (snap.exists()) {
            const d = snap.data();
            const priv = privateSnap.exists() ? privateSnap.data() : null;
            setCurrentUser((prev) => ({
              ...prev,
              uid: user.uid,
              username: d.username || chosenUsername,
              displayName: draft?.name?.trim() || d.displayName || user.displayName || 'Veri-Fi User',
              nickname: draft?.nickname?.trim() || d.nickname || '',
              email: user.email || undefined,
              jurisdictionCode:
                chosenLocation || (priv?.jurisdictionCode as string) || prev.jurisdictionCode || 'GLOBAL',
              bio: d.bio || '',
              avatarUrl: d.avatarUrl || '/src/assets/images/verifi_logo_mark_1795017981359.jpg',
              showStats: Boolean(d.showStats ?? true),
              completedChallenges: Number(d.completedChallenges || 0),
              wins: Number(d.wins || 0),
              losses: Number(d.losses || 0),
              followingIds: Array.isArray(d.followingIds) ? d.followingIds : [],
              referralCode: d.referralCode || `VERI-${user.uid.slice(0, 6).toUpperCase()}`,
              status: d.status || 'active',
              isAdmin: user.email === 'blessedogle52@gmail.com',
              emailVerified: user.emailVerified,
            }));
          } else {
            setCurrentUser((prev) => ({
              ...prev,
              uid: user.uid,
              username: chosenUsername,
              displayName: chosenDisplayName,
              nickname: chosenNickname,
              followingIds: [],
              email: user.email || undefined,
              jurisdictionCode: chosenLocation || prev.jurisdictionCode || 'GLOBAL',
              isAdmin: user.email === 'blessedogle52@gmail.com',
              emailVerified: user.emailVerified,
              referralCode: `VERI-${user.uid.slice(0, 6).toUpperCase()}`,
            }));
          }
        } catch (err) {
          console.warn('Firestore profile bootstrap warning:', err);
        }
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Firestore real-time subscriptions when signed into Firebase
  useEffect(() => {
    if (authMode !== 'firebase' || !firebaseUser) return;

    const unsubChallenges = onSnapshot(
      query(
        collection(db, 'challenges'),
        where('category', 'in', ['sports', 'location', 'truth_or_dare', 'movie_predictions', 'other'])
      ),
      (snap) => {
        if (!snap.empty) {
          const live = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              creatorId: d.creatorId,
              creatorUsername: d.creatorUsername,
              opponentId: d.opponentId,
              opponentUsername: d.opponentUsername,
              category: d.category,
              title: d.title,
              description: d.description,
              challengeType: d.challengeType,
              rules: d.rules,
              stakeLamports: Number(d.stakeLamports),
              verificationMethod: d.verificationMethod,
              status: d.status,
              escrowPda: d.escrowPda,
              escrowTxSignature: d.escrowTxSignature,
              winnerId: d.winnerId,
              expiresAt:
                d.expiresAt instanceof Timestamp
                  ? d.expiresAt.toDate().toISOString()
                  : String(d.expiresAt),
              createdAt:
                d.createdAt instanceof Timestamp
                  ? d.createdAt.toDate().toISOString()
                  : new Date().toISOString(),
              updatedAt:
                d.updatedAt instanceof Timestamp
                  ? d.updatedAt.toDate().toISOString()
                  : new Date().toISOString(),
              evidence: [],
              isDemoData: false,
            } as Challenge;
          });
          setChallenges(live);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'challenges')
    );

    const unsubWallet = onSnapshot(
      doc(db, 'wallet_accounts', firebaseUser.uid),
      (docSnap) => {
        if (docSnap.exists()) {
          const d = docSnap.data();
          setWallet({
            uid: firebaseUser.uid,
            availableLamports: Number(d.availableLamports || 0),
            lockedLamports: Number(d.lockedLamports || 0),
            pendingLamports: Number(d.pendingLamports || 0),
            totalWinningsLamports: Number(d.totalWinningsLamports || 0),
            updatedAt: new Date().toISOString(),
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `wallet_accounts/${firebaseUser.uid}`)
    );

    const unsubLedger = onSnapshot(
      query(
        collection(db, 'wallet_ledger'),
        where('uid', '==', firebaseUser.uid),
        orderBy('createdAt', 'desc')
      ),
      (snap) => {
        const items = snap.docs.map((dSnap) => {
          const d = dSnap.data();
          return {
            id: dSnap.id,
            uid: d.uid,
            type: d.type,
            grossLamports: Number(d.grossLamports),
            appFeeLamports: Number(d.appFeeLamports),
            netLamports: Number(d.netLamports),
            status: d.status,
            idempotencyKey: d.idempotencyKey,
            txSignature: d.txSignature,
            counterparty: d.counterparty,
            challengeId: d.challengeId,
            createdAt:
              d.createdAt instanceof Timestamp
                ? d.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          } as WalletLedgerEntry;
        });
        setLedger(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'wallet_ledger')
    );

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), where('status', '==', 'active')),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((uDoc) => {
            const d = uDoc.data();
            return {
              ...DEMO_CURRENT_USER,
              uid: uDoc.id,
              username: d.username,
              displayName: d.displayName,
              nickname: d.nickname || '',
              bio: d.bio || '',
              avatarUrl: d.avatarUrl || '/src/assets/images/verifi_logo_mark_1795017981359.jpg',
              showStats: Boolean(d.showStats),
              completedChallenges: Number(d.completedChallenges || 0),
              wins: Number(d.wins || 0),
              losses: Number(d.losses || 0),
              followingIds: Array.isArray(d.followingIds) ? d.followingIds : [],
              referralCode: d.referralCode,
              status: d.status,
              isOnline: Boolean(d.isOnline),
              joinedAt:
                d.joinedAt instanceof Timestamp
                  ? d.joinedAt.toDate().toISOString()
                  : new Date().toISOString(),
            } as UserProfile;
          });
          setUsers(list);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const unsubMarketsMeta = onSnapshot(
      collection(db, 'prediction_markets'),
      (snap) => {
        const map: Record<string, Partial<PredictionMarket>> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          map[docSnap.id] = {
            description: d.description,
            category: d.category,
            resolutionRules: d.resolutionRules,
            evidenceSource: d.evidenceSource,
            resolverRole: d.resolverRole,
            resolverDisclosure: d.resolverDisclosure,
            disputeWindowHours: Number(d.disputeWindowHours || 24),
            creatorUid: d.creatorUid,
            creatorUsername: d.creatorUsername,
            status: d.status,
            resolvedEvidenceUrl: d.resolvedEvidenceUrl,
            resolvedNotes: d.resolvedNotes,
            resolvedTxSignature: d.resolvedTxSignature,
          };
        });
        setFirestoreMarketMeta(map);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'prediction_markets')
    );

    const unsubTrades = onSnapshot(
      query(collection(db, 'market_trades'), orderBy('createdAt', 'desc')),
      (snap) => {
        const list = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            marketId: d.marketId,
            onChainMarketId: Number(d.onChainMarketId),
            marketTitle: d.marketTitle,
            traderUid: d.traderUid,
            traderUsername: d.traderUsername,
            walletPubkey: d.walletPubkey,
            action: d.action,
            collateralAmountRaw: Number(d.collateralAmountRaw),
            sharesAmountRaw: Number(d.sharesAmountRaw),
            feeAmountRaw: Number(d.feeAmountRaw),
            impliedProbabilityAfter: Number(d.impliedProbabilityAfter),
            txSignature: d.txSignature,
            explorerUrl: `https://explorer.solana.com/tx/${d.txSignature}?cluster=devnet`,
            status: 'confirmed' as const,
            createdAt:
              d.createdAt instanceof Timestamp
                ? d.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          } as MarketTradeRecord;
        });
        setMarketTrades(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'market_trades')
    );

    const unsubComments = onSnapshot(
      query(collection(db, 'market_comments'), orderBy('createdAt', 'desc')),
      (snap) => {
        const list = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            marketId: d.marketId,
            authorUid: d.authorUid,
            authorUsername: d.authorUsername,
            authorNickname: d.authorNickname || '',
            authorAvatarUrl: '/src/assets/images/verifi_logo_mark_1795017981359.jpg',
            sideStance: d.sideStance || 'NEUTRAL',
            body: d.body,
            createdAt:
              d.createdAt instanceof Timestamp
                ? d.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          } as MarketComment;
        });
        setMarketComments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'market_comments')
    );

    const unsubDisputes = onSnapshot(
      query(collection(db, 'market_disputes'), orderBy('createdAt', 'desc')),
      (snap) => {
        const list = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            marketId: d.marketId,
            onChainMarketId: Number(d.onChainMarketId),
            marketTitle: d.marketTitle,
            challengerUid: d.challengerUid,
            challengerUsername: d.challengerUsername,
            reason: d.reason,
            evidenceUrl: d.evidenceUrl,
            status: d.status,
            resolutionNote: d.resolutionNote,
            reviewedBy: d.reviewedBy,
            createdAt:
              d.createdAt instanceof Timestamp
                ? d.createdAt.toDate().toISOString()
                : new Date().toISOString(),
            updatedAt:
              d.updatedAt instanceof Timestamp
                ? d.updatedAt.toDate().toISOString()
                : new Date().toISOString(),
          } as MarketDispute;
        });
        setMarketDisputes(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'market_disputes')
    );

    const unsubMarketAudit = onSnapshot(
      query(collection(db, 'market_audit_logs'), orderBy('createdAt', 'desc')),
      (snap) => {
        const list = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            marketId: d.marketId,
            onChainMarketId: Number(d.onChainMarketId),
            actorUid: d.actorUid,
            actorLabel: d.actorLabel,
            actorRole: d.actorRole,
            action: d.action,
            details: d.details,
            txSignature: d.txSignature,
            createdAt:
              d.createdAt instanceof Timestamp
                ? d.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          } as MarketAuditEntry;
        });
        setMarketAuditLogs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'market_audit_logs')
    );

    return () => {
      unsubChallenges();
      unsubWallet();
      unsubLedger();
      unsubUsers();
      unsubMarketsMeta();
      unsubTrades();
      unsubComments();
      unsubDisputes();
      unsubMarketAudit();
    };
  }, [authMode, firebaseUser]);

  // Auth methods
  const enterDemoSandbox = () => {
    setCurrentUser(DEMO_CURRENT_USER);
    setWallet(DEMO_WALLET_ACCOUNT);
    setLedger(DEMO_LEDGER);
    setChallenges(DEMO_CHALLENGES);
    setUsers(DEMO_USERS);
    setConversations(DEMO_CONVERSATIONS);
    setMessages(DEMO_MESSAGES);
    setAuthMode('demo');
    setActiveTab('home');
    pushToast(
      'info',
      'Entered Demo Sandbox Preview',
      'Balances and challenges below are clearly marked demonstration records.'
    );
  };

  const signInWithGoogle = async (draft?: AuthRegistrationDraft) => {
    pendingAuthDraftRef.current = draft || null;
    try {
      const provider = new GoogleAuthProvider();
      if (draft?.gmail) {
        provider.setCustomParameters({ login_hint: draft.gmail });
      }
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;

      if (draft && user.emailVerified) {
        const userRef = doc(db, 'users', user.uid);
        const privateRef = doc(db, 'users', user.uid, 'private', 'info');
        const patchName = draft.name.trim();
        const patchNick = draft.nickname.trim();
        const patchLocation = draft.location.trim().toUpperCase();

        if (patchName || patchNick) {
          const existingSnap = await getDoc(userRef);
          if (existingSnap.exists()) {
            await updateDoc(userRef, {
              ...(patchName ? { displayName: patchName.slice(0, 64) } : {}),
              ...(patchNick ? { nickname: patchNick.slice(0, 32) } : {}),
              updatedAt: serverTimestamp(),
            });
          }
        }

        if (patchLocation) {
          const privSnap = await getDoc(privateRef);
          if (privSnap.exists()) {
            await updateDoc(privateRef, {
              jurisdictionCode: patchLocation.slice(0, 16),
              updatedAt: serverTimestamp(),
            });
          }
        }

        const normRef = normalizeReferralCode(draft.referralCode);
        if (normRef) {
          try {
            const refSnap = await getDocs(
              query(collection(db, 'users'), where('referralCode', '==', normRef), limit(1))
            );
            if (!refSnap.empty) {
              const referrerDoc = refSnap.docs[0];
              if (referrerDoc.id !== user.uid) {
                const referralId = `ref_${user.uid}`;
                await setDoc(doc(db, 'referrals', referralId), {
                  id: referralId,
                  referrerUid: referrerDoc.id,
                  referredUid: user.uid,
                  referredUsername: patchNick || patchName || user.email?.split('@')[0] || 'member',
                  pointsAwarded: 100,
                  milestone: 'registered',
                  status: 'pending',
                  createdAt: serverTimestamp(),
                });
              }
            }
          } catch {
            // Optional referral code attribution should not block login
          }
        }

        setCurrentUser((prev) => ({
          ...prev,
          ...(patchName ? { displayName: patchName.slice(0, 64) } : {}),
          ...(patchNick ? { nickname: patchNick.slice(0, 32) } : {}),
          ...(patchLocation ? { jurisdictionCode: patchLocation.slice(0, 16) } : {}),
        }));
      }

      setActiveTab('home');
      pushToast('success', 'Signed in with Gmail', 'Connected to Firebase Authentication & Firestore.');
    } finally {
      pendingAuthDraftRef.current = null;
    }
  };

  const loginAdminPortal = async (
    username: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        return { ok: false, error: json.error || 'Invalid administrator login or password.' };
      }

      if (authMode === 'unauthenticated') {
        setAuthMode('demo');
      }
      setCurrentUser((prev) => ({
        ...prev,
        isAdmin: true,
        displayName: prev.uid === DEMO_CURRENT_USER.uid ? 'ADMIN01' : prev.displayName,
        username: prev.uid === DEMO_CURRENT_USER.uid ? 'admin01' : prev.username,
        email: json.adminEmail || 'blessedogle52@gmail.com',
      }));
      setAuditLogs((prev) => [
        {
          id: `aud_${Date.now()}`,
          adminUid: currentUser.uid,
          adminEmail: json.adminEmail || 'blessedogle52@gmail.com',
          action: 'ADMIN_PORTAL_LOGIN',
          targetId: json.adminUsername || 'ADMIN01',
          details: 'Authenticated via Veri-Fi Admin Login Portal.',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setActiveTab('admin');
      pushToast('success', 'Admin Console Unlocked', `Signed in as ${json.adminUsername || 'ADMIN01'}.`);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to reach admin verification server.',
      };
    }
  };

  const loadChallengeById = async (id: string): Promise<Challenge | null> => {
    const cleanId = id.trim();
    if (!cleanId) return null;
    const local = challenges.find((c) => c.id === cleanId);
    if (local) return local;
    if (authMode === 'firebase') {
      try {
        const snap = await getDoc(doc(db, 'challenges', cleanId));
        if (snap.exists()) {
          const d = snap.data();
          const loaded: Challenge = {
            id: snap.id,
            creatorId: d.creatorId,
            creatorUsername: d.creatorUsername,
            opponentId: d.opponentId,
            opponentUsername: d.opponentUsername,
            category: d.category,
            title: d.title,
            description: d.description,
            challengeType: d.challengeType,
            rules: d.rules,
            stakeLamports: Number(d.stakeLamports),
            verificationMethod: d.verificationMethod,
            status: d.status,
            escrowPda: d.escrowPda,
            escrowTxSignature: d.escrowTxSignature,
            winnerId: d.winnerId,
            expiresAt:
              d.expiresAt instanceof Timestamp
                ? d.expiresAt.toDate().toISOString()
                : String(d.expiresAt),
            createdAt:
              d.createdAt instanceof Timestamp
                ? d.createdAt.toDate().toISOString()
                : new Date().toISOString(),
            updatedAt:
              d.updatedAt instanceof Timestamp
                ? d.updatedAt.toDate().toISOString()
                : new Date().toISOString(),
            evidence: [],
            isDemoData: false,
          };
          setChallenges((prev) => (prev.some((c) => c.id === loaded.id) ? prev : [loaded, ...prev]));
          return loaded;
        }
      } catch {
        // Return null if inaccessible or missing
      }
    }
    return null;
  };

  const registerWithEmail = async (input: AuthRegistrationDraft) => {
    const safeDraft: Omit<AuthRegistrationDraft, 'password'> = {
      name: input.name.trim(),
      nickname: input.nickname.trim(),
      gmail: input.gmail.trim().toLowerCase(),
      referralCode: normalizeReferralCode(input.referralCode) || undefined,
      location: input.location.trim().toUpperCase(),
    };
    pendingAuthDraftRef.current = safeDraft;
    try {
      const cred = await createUserWithEmailAndPassword(auth, safeDraft.gmail, input.password);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(`verifi_reg_draft_${cred.user.uid}`, JSON.stringify(safeDraft));
        } catch {
          // ignore storage quota errors
        }
      }
      await updateProfile(cred.user, { displayName: safeDraft.name });
      await sendEmailVerification(cred.user);
      setCurrentUser((prev) => ({
        ...prev,
        uid: cred.user.uid,
        username: deriveSafeUsername(
          safeDraft.nickname,
          safeDraft.name,
          safeDraft.gmail,
          cred.user.uid.slice(0, 6)
        ),
        displayName: safeDraft.name,
        nickname: safeDraft.nickname,
        email: cred.user.email || safeDraft.gmail,
        jurisdictionCode: safeDraft.location,
        emailVerified: cred.user.emailVerified,
      }));
      setActiveTab('home');
      pushToast(
        'success',
        'Account registered',
        'Verification email sent to your Gmail. Verify your email link to unlock full Firestore syncing.'
      );
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password login is disabled in Firebase Console. Enable Authentication -> Sign-in method -> Email/Password in your Firebase project.'
        );
      }
      if (code === 'auth/email-already-in-use') {
        throw new Error('This Gmail is already registered. Switch to Sign In and enter your password.');
      }
      throw err;
    } finally {
      pendingAuthDraftRef.current = null;
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      if (cred.user.emailVerified) {
        const draft = loadCachedRegDraft(cred.user.uid);
        await persistUserDocsFromDraft(cred.user, draft);
      }
      setActiveTab('home');
      pushToast('success', 'Welcome back to Veri-Fi');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/operation-not-allowed') {
        throw new Error(
          'Email/Password login is disabled in Firebase Console. Enable Authentication -> Sign-in method -> Email/Password in your Firebase project.'
        );
      }
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        throw new Error('Invalid Gmail or password.');
      }
      throw err;
    }
  };

  const requestPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
    pushToast('success', 'Password reset email sent', `Check ${email} for recovery instructions.`);
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
      pushToast('success', 'Verification email sent', 'Check your inbox to verify your account.');
    }
  };

  const refreshEmailVerificationStatus = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    if (updatedUser.emailVerified) {
      const draft = loadCachedRegDraft(updatedUser.uid);
      await persistUserDocsFromDraft(updatedUser, draft);
      setCurrentUser((prev) => ({ ...prev, emailVerified: true }));
      pushToast('success', 'Gmail verified', 'Your account and profile are now synced to Firestore.');
      return true;
    }
    pushToast('info', 'Still awaiting verification', 'Open the verification link sent to your Gmail, then click Refresh Status.');
    return false;
  };

  const updateAccountPassword = async (newPassword: string) => {
    if (authMode === 'demo') {
      pushToast('info', 'Demo Preview Mode', 'Password changes require a live Firebase Auth session.');
      return;
    }
    if (!auth.currentUser) throw new Error('Not signed in.');
    await updatePassword(auth.currentUser, newPassword);
    pushToast('success', 'Password updated');
  };

  const logout = async () => {
    if (authMode === 'firebase') {
      await signOut(auth);
    }
    setAuthMode('unauthenticated');
    setActiveTab('home');
    pushToast('info', 'Signed out of Veri-Fi');
  };

  // Challenge creation
  const createChallenge = async (input: CreateChallengeInput): Promise<Challenge | null> => {
    if (currentUser.status === 'suspended') {
      pushToast('error', 'Account suspended', 'Suspended accounts cannot create challenges.');
      return null;
    }
    const validation = validateChallengeCreation({
      category: input.category,
      title: input.title,
      description: input.description,
      rules: input.rules,
      stakeSol: input.stakeSol,
      availableLamports: wallet.availableLamports,
      expiresAtIso: input.expiresAt,
    });
    if (!validation.ok) {
      pushToast('error', 'Cannot publish challenge', validation.error);
      return null;
    }

    const challengeId = `chl_${Date.now().toString(36)}`;
    let escrowPda = `Pda_${challengeId}`;
    let vaultPda = `Vault_${challengeId}`;

    try {
      const pdaRes = await fetch('/api/solana/derive-escrow-pda', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          creatorPubkey: currentUser.connectedSolanaPubkey,
        }),
      });
      if (pdaRes.ok) {
        const pdaJson = await pdaRes.json();
        escrowPda = pdaJson.challengePda;
        vaultPda = pdaJson.vaultPda;
      }
    } catch {
      // Fallback deterministic string
    }

    const nowIso = new Date().toISOString();
    const newChallenge: Challenge = {
      id: challengeId,
      creatorId: currentUser.uid,
      creatorUsername: currentUser.username,
      category: validation.category,
      title: input.title.trim(),
      description: input.description.trim(),
      challengeType: input.challengeType.trim(),
      rules: input.rules.trim(),
      stakeLamports: validation.stakeLamports,
      verificationMethod: input.verificationMethod,
      status: 'Open',
      escrowPda,
      vaultPda,
      expiresAt: input.expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
      evidence: [],
      isDemoData: authMode === 'demo',
    };

    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await setDoc(doc(db, 'challenges', challengeId), {
          id: challengeId,
          creatorId: currentUser.uid,
          creatorUsername: currentUser.username,
          category: validation.category,
          title: newChallenge.title,
          description: newChallenge.description,
          challengeType: newChallenge.challengeType,
          rules: newChallenge.rules,
          stakeLamports: validation.stakeLamports,
          verificationMethod: newChallenge.verificationMethod,
          status: 'Open',
          escrowPda,
          expiresAt: Timestamp.fromDate(new Date(input.expiresAt)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `challenges/${challengeId}`);
      }
    }

    setChallenges((prev) => [newChallenge, ...prev]);
    setWallet((prev) => ({
      ...prev,
      availableLamports: prev.availableLamports - validation.stakeLamports,
      lockedLamports: prev.lockedLamports + validation.stakeLamports,
      updatedAt: nowIso,
    }));
    setLedger((prev) => [
      {
        id: `led_${Date.now()}`,
        uid: currentUser.uid,
        type: 'escrow_lock',
        grossLamports: validation.stakeLamports,
        appFeeLamports: 0,
        netLamports: validation.stakeLamports,
        status: 'confirmed',
        idempotencyKey: `lock_${challengeId}_${currentUser.uid}`,
        challengeId,
        note: `Stake locked in Escrow PDA (${escrowPda.slice(0, 10)}...)`,
        createdAt: nowIso,
      },
      ...prev,
    ]);
    pushToast('success', 'Challenge published', `${input.stakeSol} SOL locked in challenge escrow.`);
    return newChallenge;
  };

  const acceptChallenge = async (challengeId: string): Promise<boolean> => {
    const target = challenges.find((c) => c.id === challengeId);
    if (!target) return false;

    const check = canAcceptChallenge(target, currentUser.uid, wallet.availableLamports);
    if (!check.ok) {
      pushToast('error', 'Cannot accept challenge', check.error);
      return false;
    }

    const nowIso = new Date().toISOString();
    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await updateDoc(doc(db, 'challenges', challengeId), {
          opponentId: currentUser.uid,
          opponentUsername: currentUser.username,
          status: 'Active',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `challenges/${challengeId}`);
      }
    }

    setChallenges((prev) =>
      prev.map((c) =>
        c.id === challengeId
          ? {
              ...c,
              opponentId: currentUser.uid,
              opponentUsername: currentUser.username,
              status: 'Active',
              updatedAt: nowIso,
            }
          : c
      )
    );
    setWallet((prev) => ({
      ...prev,
      availableLamports: prev.availableLamports - target.stakeLamports,
      lockedLamports: prev.lockedLamports + target.stakeLamports,
      updatedAt: nowIso,
    }));
    setLedger((prev) => [
      {
        id: `led_${Date.now()}`,
        uid: currentUser.uid,
        type: 'escrow_lock',
        grossLamports: target.stakeLamports,
        appFeeLamports: 0,
        netLamports: target.stakeLamports,
        status: 'confirmed',
        idempotencyKey: `accept_${challengeId}_${currentUser.uid}`,
        challengeId,
        note: `Matched stake for "${target.title}"`,
        createdAt: nowIso,
      },
      ...prev,
    ]);
    pushToast('success', 'Challenge accepted', 'Both stakes are now locked in Solana PDA escrow.');
    return true;
  };

  const cancelChallenge = async (challengeId: string): Promise<boolean> => {
    const target = challenges.find((c) => c.id === challengeId);
    if (!target) return false;
    const check = canCancelChallenge(target, currentUser.uid);
    if (!check.ok) {
      pushToast('error', 'Cannot cancel challenge', check.error);
      return false;
    }

    const nowIso = new Date().toISOString();
    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await updateDoc(doc(db, 'challenges', challengeId), {
          status: 'Cancelled',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `challenges/${challengeId}`);
      }
    }

    setChallenges((prev) =>
      prev.map((c) => (c.id === challengeId ? { ...c, status: 'Cancelled', updatedAt: nowIso } : c))
    );
    setWallet((prev) => ({
      ...prev,
      availableLamports: prev.availableLamports + target.stakeLamports,
      lockedLamports: Math.max(0, prev.lockedLamports - target.stakeLamports),
      updatedAt: nowIso,
    }));
    setLedger((prev) => [
      {
        id: `led_${Date.now()}`,
        uid: currentUser.uid,
        type: 'escrow_refund',
        grossLamports: target.stakeLamports,
        appFeeLamports: 0,
        netLamports: target.stakeLamports,
        status: 'confirmed',
        idempotencyKey: `cancel_${challengeId}_${currentUser.uid}`,
        challengeId,
        note: `Cancelled open challenge "${target.title}" and refunded stake`,
        createdAt: nowIso,
      },
      ...prev,
    ]);
    pushToast('success', 'Challenge cancelled', 'Your locked stake has been refunded to Available balance.');
    return true;
  };

  const submitEvidence = async (
    challengeId: string,
    input: { summary: string; mediaUrl?: string; locationLat?: number; locationLng?: number; isDispute?: boolean }
  ): Promise<boolean> => {
    const target = challenges.find((c) => c.id === challengeId);
    if (!target) return false;
    const summary = input.summary.trim();
    if (summary.length < 3) {
      pushToast('error', 'Evidence summary required', 'Provide at least 3 characters.');
      return false;
    }

    const nowIso = new Date().toISOString();
    const counterpartyId =
      target.creatorId === currentUser.uid ? target.opponentId || target.creatorId : target.creatorId;
    const newEv: ChallengeEvidence = {
      id: `ev_${Date.now().toString(36)}`,
      challengeId,
      submitterId: currentUser.uid,
      submitterUsername: currentUser.username,
      counterpartyId,
      summary,
      mediaUrl: input.mediaUrl,
      locationLat: input.locationLat,
      locationLng: input.locationLng,
      isDispute: Boolean(input.isDispute),
      createdAt: nowIso,
    };

    const nextStatus = input.isDispute ? 'Disputed' : 'Under Review';

    setChallenges((prev) =>
      prev.map((c) =>
        c.id === challengeId
          ? { ...c, status: nextStatus, evidence: [...c.evidence, newEv], updatedAt: nowIso }
          : c
      )
    );
    pushToast(
      input.isDispute ? 'info' : 'success',
      input.isDispute ? 'Dispute raised' : 'Evidence submitted',
      input.isDispute
        ? 'Funds remain locked in escrow until authorized dispute resolution.'
        : 'Challenge moved to Under Review.'
    );
    return true;
  };

  const resolveChallenge = async (
    challengeId: string,
    winnerId: string,
    reason: string
  ): Promise<boolean> => {
    if (!currentUser.isAdmin) {
      pushToast('error', 'Unauthorized', 'Only authorized resolution mechanisms can settle escrow.');
      return false;
    }
    const target = challenges.find((c) => c.id === challengeId);
    if (!target || !target.opponentId) return false;
    if (winnerId !== target.creatorId && winnerId !== target.opponentId) {
      pushToast('error', 'Invalid winner', 'Winner must be one of the challenge participants.');
      return false;
    }

    const nowIso = new Date().toISOString();
    const poolLamports = computeChallengePoolLamports(target.stakeLamports);

    setChallenges((prev) =>
      prev.map((c) =>
        c.id === challengeId
          ? { ...c, status: 'Completed', winnerId, updatedAt: nowIso }
          : c
      )
    );

    // Update current user's wallet if they were in this challenge
    if (target.creatorId === currentUser.uid || target.opponentId === currentUser.uid) {
      const userWon = winnerId === currentUser.uid;
      setWallet((prev) => ({
        ...prev,
        lockedLamports: Math.max(0, prev.lockedLamports - target.stakeLamports),
        availableLamports: userWon ? prev.availableLamports + poolLamports : prev.availableLamports,
        totalWinningsLamports: userWon
          ? prev.totalWinningsLamports + poolLamports
          : prev.totalWinningsLamports,
        updatedAt: nowIso,
      }));
      if (userWon) {
        setLedger((prev) => [
          {
            id: `led_${Date.now()}`,
            uid: currentUser.uid,
            type: 'escrow_payout',
            grossLamports: poolLamports,
            appFeeLamports: 0,
            netLamports: poolLamports,
            status: 'confirmed',
            idempotencyKey: `payout_${challengeId}_${winnerId}`,
            challengeId,
            note: `Authorized escrow settlement: ${reason}`,
            createdAt: nowIso,
          },
          ...prev,
        ]);
      }
      setCurrentUser((prev) => ({
        ...prev,
        completedChallenges: prev.completedChallenges + 1,
        wins: userWon ? prev.wins + 1 : prev.wins,
        losses: userWon ? prev.losses : prev.losses + 1,
      }));
    }

    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || 'admin@verifi.app',
        action: 'CHALLENGE_RESOLVED',
        targetId: challengeId,
        details: `Settled to ${winnerId}: ${reason}`,
        createdAt: nowIso,
      },
      ...prev,
    ]);
    pushToast('success', 'Challenge resolved', 'Escrow pool settled to verified winner.');
    return true;
  };

  // Private External Wallet (Phantom / Solflare)
  const connectPrivateWallet = async (provider: WalletProviderName): Promise<boolean> => {
    try {
      const res = await connectExternalWallet(provider);
      setCurrentUser((prev) => ({
        ...prev,
        connectedSolanaPubkey: res.pubkey,
        walletProvider: res.provider,
        walletVerified: false,
      }));
      pushToast('success', `${provider} connected`, `Address: ${res.pubkey.slice(0, 8)}...`);
      return true;
    } catch (err) {
      pushToast('error', `${provider} connection failed`, err instanceof Error ? err.message : 'Unable to connect');
      return false;
    }
  };

  const disconnectPrivateWallet = async () => {
    if (currentUser.walletProvider) {
      await disconnectExternalWallet(currentUser.walletProvider).catch(() => {});
    }
    setCurrentUser((prev) => ({
      ...prev,
      connectedSolanaPubkey: undefined,
      walletProvider: undefined,
      walletVerified: false,
    }));
    pushToast('info', 'Private wallet disconnected');
  };

  const verifyPrivateWalletOwnership = async (): Promise<boolean> => {
    if (!currentUser.connectedSolanaPubkey || !currentUser.walletProvider) {
      pushToast('error', 'No private wallet connected');
      return false;
    }
    try {
      const signed = await signOwnershipMessage(
        currentUser.walletProvider,
        currentUser.connectedSolanaPubkey
      );
      const res = await fetch('/api/solana/verify-wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pubkey: currentUser.connectedSolanaPubkey,
          message: signed.message,
          signature: signed.signatureBase58,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.verified) {
        throw new Error(json.error || 'Signature verification failed.');
      }
      setCurrentUser((prev) => ({ ...prev, walletVerified: true }));
      pushToast('success', 'Wallet ownership verified', 'Ed25519 signature validated on backend.');
      return true;
    } catch (err) {
      pushToast('error', 'Verification failed', err instanceof Error ? err.message : 'Unknown error');
      return false;
    }
  };

  const verifyDevnetDeposit = async (signature: string, amountSol: number): Promise<boolean> => {
    const cleanSig = signature.trim();
    if (!cleanSig) {
      pushToast('error', 'Transaction signature required');
      return false;
    }
    const idempotencyKey = `dep_${cleanSig}`;
    try {
      const res = await fetch('/api/solana/verify-transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signature: cleanSig, idempotencyKey }),
      });
      const json = await res.json();
      if (!res.ok || !json.verified) {
        pushToast('error', 'Deposit not verified', json.error || 'Transaction could not be confirmed on Devnet.');
        return false;
      }

      const lamports = solToLamports(amountSol);
      const nowIso = new Date().toISOString();
      setWallet((prev) => ({
        ...prev,
        availableLamports: prev.availableLamports + lamports,
        updatedAt: nowIso,
      }));
      setLedger((prev) => [
        {
          id: `led_${Date.now()}`,
          uid: currentUser.uid,
          type: 'deposit',
          grossLamports: lamports,
          appFeeLamports: 0,
          netLamports: lamports,
          status: 'confirmed',
          idempotencyKey,
          txSignature: cleanSig,
          note: 'Verified Solana Devnet deposit',
          createdAt: nowIso,
        },
        ...prev,
      ]);
      pushToast('success', 'Devnet deposit credited', `+${amountSol.toFixed(4)} SOL added to App Wallet.`);
      return true;
    } catch (err) {
      pushToast('error', 'RPC verification error', err instanceof Error ? err.message : 'Network error');
      return false;
    }
  };

  const requestWithdrawal = async (grossSol: number, destinationPubkey: string): Promise<boolean> => {
    if (!destinationPubkey || destinationPubkey.trim().length < 32) {
      pushToast('error', 'Valid Solana destination address required');
      return false;
    }
    let breakdown;
    try {
      breakdown = calculateWithdrawalBreakdown(grossSol, appFeeBps);
    } catch (err) {
      pushToast('error', 'Invalid withdrawal amount', err instanceof Error ? err.message : 'Check amount');
      return false;
    }
    if (breakdown.grossLamports > wallet.availableLamports) {
      pushToast('error', 'Insufficient Available balance');
      return false;
    }

    const nowIso = new Date().toISOString();
    const idempotencyKey = `wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setWallet((prev) => ({
      ...prev,
      availableLamports: prev.availableLamports - breakdown.grossLamports,
      updatedAt: nowIso,
    }));
    setTreasuryBalanceLamports((prev) => prev + breakdown.appFeeLamports);
    setLedger((prev) => [
      {
        id: `led_${Date.now()}`,
        uid: currentUser.uid,
        type: 'withdrawal',
        grossLamports: breakdown.grossLamports,
        appFeeLamports: breakdown.appFeeLamports,
        netLamports: breakdown.netLamports,
        status: 'confirmed',
        idempotencyKey,
        counterparty: destinationPubkey.trim(),
        note: `App Fee: ${breakdown.appFeePercent}% (${breakdown.appFeeSol.toFixed(4)} SOL) -> Admin Treasury; Net ${breakdown.netSol.toFixed(4)} SOL`,
        createdAt: nowIso,
      },
      ...prev,
    ]);
    pushToast(
      'success',
      'Withdrawal processed',
      `Net ${breakdown.netSol.toFixed(4)} SOL sent; App Fee (${breakdown.appFeePercent}%): ${breakdown.appFeeSol.toFixed(4)} SOL.`
    );
    return true;
  };

  const sendInternalTransfer = async (
    recipientUid: string,
    amountSol: number,
    note?: string
  ): Promise<boolean> => {
    const check = validateInternalTransfer(
      currentUser.uid,
      recipientUid,
      amountSol,
      wallet.availableLamports
    );
    if (!check.ok) {
      pushToast('error', 'Transfer rejected', check.error);
      return false;
    }
    const recipient = users.find((u) => u.uid === recipientUid);
    if (!recipient) {
      pushToast('error', 'Recipient not found');
      return false;
    }

    const idempotencyKey = `txf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      const res = await fetch('/api/finance/validate-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderUid: currentUser.uid,
          recipientUid,
          amountSol,
          availableLamports: wallet.availableLamports,
          idempotencyKey,
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        pushToast('error', 'Transfer rejected', j.error || 'Validation failed');
        return false;
      }
    } catch {
      // Allow offline validation fallback already ran
    }

    const nowIso = new Date().toISOString();
    setWallet((prev) => ({
      ...prev,
      availableLamports: prev.availableLamports - check.amountLamports,
      updatedAt: nowIso,
    }));
    setLedger((prev) => [
      {
        id: `led_${Date.now()}`,
        uid: currentUser.uid,
        type: 'transfer_out',
        grossLamports: check.amountLamports,
        appFeeLamports: 0,
        netLamports: check.amountLamports,
        status: 'confirmed',
        idempotencyKey,
        counterparty: `@${recipient.username}`,
        note: note?.trim() || `Internal App Wallet transfer to @${recipient.username}`,
        createdAt: nowIso,
      },
      ...prev,
    ]);
    pushToast('success', 'Internal transfer complete', `Sent ${amountSol.toFixed(4)} SOL to @${recipient.username}.`);
    return true;
  };

  // Social & Messaging
  const startConversationWith = (peerUid: string): string => {
    const existing = conversations.find((c) => c.peerUid === peerUid);
    if (existing) return existing.id;
    const peer = users.find((u) => u.uid === peerUid);
    const id = `conv_${currentUser.uid.slice(0, 6)}_${peerUid.slice(0, 6)}`;
    const newConv: Conversation = {
      id,
      participantA: currentUser.uid,
      participantB: peerUid,
      peerUid,
      peerUsername: peer?.username || 'challenger',
      peerDisplayName: peer?.displayName || 'Veri-Fi Member',
      peerAvatarUrl: peer?.avatarUrl || '/src/assets/images/verifi_logo_mark_1795017981359.jpg',
      peerOnline: Boolean(peer?.isOnline),
      lastMessageText: 'Conversation started',
      updatedAt: new Date().toISOString(),
    };
    setConversations((prev) => [newConv, ...prev]);
    return id;
  };

  const sendChatMessage = async (
    conversationId: string,
    input: {
      kind: ChatMessage['kind'];
      body: string;
      mediaUrl?: string;
      challengeId?: string;
      challengeTitle?: string;
      challengeStakeSol?: number;
    }
  ) => {
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    if (currentUser.blockedUserIds.includes(conv.peerUid)) {
      pushToast('error', 'User blocked', 'Unblock this user in Settings before sending messages.');
      return;
    }

    const nowIso = new Date().toISOString();
    const msgId = `msg_${Date.now().toString(36)}`;
    const msg: ChatMessage = {
      id: msgId,
      conversationId,
      senderId: currentUser.uid,
      recipientId: conv.peerUid,
      kind: input.kind,
      body: input.body.trim(),
      mediaUrl: input.mediaUrl,
      challengeId: input.challengeId,
      challengeTitle: input.challengeTitle,
      challengeStakeSol: input.challengeStakeSol,
      readBy: [currentUser.uid],
      reported: false,
      createdAt: nowIso,
    };

    setMessages((prev) => [...prev, msg]);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, lastMessageText: msg.body.slice(0, 120), updatedAt: nowIso } : c
      )
    );
  };

  const markConversationRead = (conversationId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.conversationId === conversationId && !m.readBy.includes(currentUser.uid)
          ? { ...m, readBy: [...m.readBy, currentUser.uid] }
          : m
      )
    );
  };

  const reportMessage = (messageId: string) => {
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, reported: true } : m)));
    pushToast('info', 'Message reported', 'Moderators will review this message.');
  };

  const toggleBlockUser = (targetUid: string) => {
    setCurrentUser((prev) => {
      const exists = prev.blockedUserIds.includes(targetUid);
      const next = exists
        ? prev.blockedUserIds.filter((id) => id !== targetUid)
        : [...prev.blockedUserIds, targetUid];
      return { ...prev, blockedUserIds: next };
    });
    pushToast('info', 'Privacy block list updated');
  };

  const toggleFollowUser = async (targetUid: string) => {
    if (targetUid === currentUser.uid) return;
    const targetUser = users.find((u) => u.uid === targetUid);
    const alreadyFollowing = currentUser.followingIds.includes(targetUid);
    const nextFollowing = alreadyFollowing
      ? currentUser.followingIds.filter((id) => id !== targetUid)
      : [...currentUser.followingIds, targetUid];

    setCurrentUser((prev) => ({ ...prev, followingIds: nextFollowing }));
    setUsers((prev) =>
      prev.map((u) => (u.uid === currentUser.uid ? { ...u, followingIds: nextFollowing } : u))
    );

    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          followingIds: nextFollowing,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }

    const label = targetUser?.nickname?.trim() || (targetUser ? `@${targetUser.username}` : 'user');
    pushToast(
      'success',
      alreadyFollowing ? `Unfollowed ${label}` : `Following ${label}`,
      alreadyFollowing ? undefined : 'You can filter Followed users and chat with them directly.'
    );
  };

  // Profile, Referrals & Admin
  const updateUserProfile = async (patch: Partial<UserProfile>) => {
    setCurrentUser((prev) => ({ ...prev, ...patch }));
    setUsers((prev) =>
      prev.map((u) => (u.uid === currentUser.uid ? { ...u, ...patch } : u))
    );
    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
          ...(patch.nickname !== undefined ? { nickname: patch.nickname } : {}),
          ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
          ...(patch.showStats !== undefined ? { showStats: patch.showStats } : {}),
          ...(patch.followingIds !== undefined ? { followingIds: patch.followingIds } : {}),
          updatedAt: serverTimestamp(),
        });
        if (patch.jurisdictionCode !== undefined) {
          await updateDoc(doc(db, 'users', firebaseUser.uid, 'private', 'info'), {
            jurisdictionCode: patch.jurisdictionCode.slice(0, 16),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }
    pushToast('success', 'Profile & settings saved');
  };

  const requestAccountDeletion = async () => {
    setCurrentUser((prev) => ({ ...prev, status: 'deletion_requested' }));
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || 'user@verifi.app',
        action: 'ACCOUNT_DELETION_REQUESTED',
        targetId: currentUser.uid,
        details: 'Deletion requested; financial ledger, escrow, and audit records preserved for compliance.',
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    pushToast(
      'info',
      'Account deletion queued',
      'Financial, escrow, and audit records remain preserved for compliance.'
    );
  };

  const redeemReward = async (rewardTitle: string, pointsCost: number): Promise<boolean> => {
    if (currentUser.referralPoints < pointsCost) {
      pushToast('error', 'Insufficient referral points');
      return false;
    }
    const nowIso = new Date().toISOString();
    setCurrentUser((prev) => ({ ...prev, referralPoints: prev.referralPoints - pointsCost }));
    setRedemptions((prev) => [
      {
        id: `red_${Date.now()}`,
        uid: currentUser.uid,
        rewardTitle,
        pointsCost,
        status: 'pending',
        createdAt: nowIso,
      },
      ...prev,
    ]);
    pushToast('success', 'Redemption requested', `${rewardTitle} (-${pointsCost} pts)`);
    return true;
  };

  const adminToggleUserSuspension = (targetUid: string) => {
    if (!currentUser.isAdmin) return;
    setUsers((prev) =>
      prev.map((u) =>
        u.uid === targetUid
          ? { ...u, status: u.status === 'suspended' ? 'active' : 'suspended' }
          : u
      )
    );
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || 'admin@verifi.app',
        action: 'USER_STATUS_TOGGLED',
        targetId: targetUid,
        details: `Toggled suspension status for ${targetUid}`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    pushToast('success', 'User status updated');
  };

  const adminUpdateAppFeeBps = (newFeeBps: number) => {
    if (!currentUser.isAdmin) return;
    if (newFeeBps < 0 || newFeeBps > 500) {
      pushToast('error', 'Fee out of bounds', 'App Fee must be between 0% and 5% (0-500 bps).');
      return;
    }
    setAppFeeBps(newFeeBps);
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || 'admin@verifi.app',
        action: 'APP_FEE_UPDATED',
        targetId: 'app_settings/global',
        details: `Updated withdrawal App Fee to ${(newFeeBps / 100).toFixed(2)}% (${newFeeBps} bps)`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    pushToast('success', 'App Fee updated', `Withdrawal App Fee set to ${(newFeeBps / 100).toFixed(2)}%.`);
  };

  const adminAddSportsFixture = (fixture: Omit<SportsFixture, 'id'>) => {
    if (!currentUser.isAdmin) return;
    const id = `fix_${Date.now().toString(36)}`;
    setSportsFixtures((prev) => [{ id, ...fixture }, ...prev]);
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || 'admin@verifi.app',
        action: 'SPORTS_FIXTURE_PUBLISHED',
        targetId: id,
        details: `${fixture.homeTeam} vs ${fixture.awayTeam} (${fixture.league})`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    pushToast('success', 'Sports fixture published');
  };

  const adminAddMoviePrediction = (movie: Omit<MoviePredictionItem, 'id'>) => {
    if (!currentUser.isAdmin) return;
    const id = `mov_${Date.now().toString(36)}`;
    setMoviePredictions((prev) => [{ id, ...movie }, ...prev]);
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || 'admin@verifi.app',
        action: 'MOVIE_PREDICTION_PUBLISHED',
        targetId: id,
        details: `${movie.movieTitle}: ${movie.question}`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    pushToast('success', 'Movie prediction published');
  };

  const adminSettleMoviePrediction = (movieId: string, officialOutcome: string) => {
    if (!currentUser.isAdmin) return;
    setMoviePredictions((prev) =>
      prev.map((m) => (m.id === movieId ? { ...m, status: 'settled', officialOutcome } : m))
    );
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || 'admin@verifi.app',
        action: 'MOVIE_OUTCOME_RECORDED',
        targetId: movieId,
        details: `Official outcome: ${officialOutcome}`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    pushToast('success', 'Official movie outcome published');
  };

  // Prediction Market Actions (PREDICT pm-AMM on Solana Devnet)
  const openMarketDetail = (marketId: string) => {
    setSelectedMarketId(marketId);
    setActiveTab('market_detail');
  };

  const appendMarketAudit = async (entry: Omit<MarketAuditEntry, 'id' | 'createdAt'>) => {
    const id = `mal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const record: MarketAuditEntry = { id, ...entry, createdAt: nowIso };
    setMarketAuditLogs((prev) => [record, ...prev]);

    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await setDoc(doc(db, 'market_audit_logs', id), {
          id,
          marketId: entry.marketId,
          onChainMarketId: entry.onChainMarketId,
          actorUid: currentUser.uid,
          actorLabel: entry.actorLabel.slice(0, 64),
          actorRole: entry.actorRole.slice(0, 64),
          action: entry.action,
          details: entry.details.slice(0, 1200),
          ...(entry.txSignature ? { txSignature: entry.txSignature } : {}),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `market_audit_logs/${id}`);
      }
    }
  };

  const recordVerifiedMarketTrade = async (trade: Omit<MarketTradeRecord, 'id' | 'explorerUrl' | 'status' | 'createdAt'>) => {
    const id = `mtr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const rec: MarketTradeRecord = {
      id,
      ...trade,
      explorerUrl: `https://explorer.solana.com/tx/${trade.txSignature}?cluster=devnet`,
      status: 'confirmed',
      createdAt: nowIso,
    };
    setMarketTrades((prev) => [rec, ...prev]);

    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await setDoc(doc(db, 'market_trades', id), {
          id,
          marketId: trade.marketId,
          onChainMarketId: trade.onChainMarketId,
          marketTitle: trade.marketTitle.slice(0, 128),
          traderUid: currentUser.uid,
          traderUsername: trade.traderUsername.slice(0, 32),
          walletPubkey: trade.walletPubkey,
          action: trade.action,
          collateralAmountRaw: Math.round(trade.collateralAmountRaw),
          sharesAmountRaw: Math.round(trade.sharesAmountRaw),
          feeAmountRaw: Math.round(trade.feeAmountRaw),
          impliedProbabilityAfter: Math.min(1, Math.max(0, trade.impliedProbabilityAfter)),
          txSignature: trade.txSignature,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `market_trades/${id}`);
      }
    }
  };

  const createPredictionMarket = async (input: {
    title: string;
    description: string;
    category: PredictionCategoryId;
    closingTimeIso: string;
    resolutionRules: string;
    evidenceSource: string;
    resolverRole: ResolverRole;
    disputeWindowHours: number;
    collateralMint?: string;
    initialLiquidityUsdc: number;
    initialProbPct: number;
    feeBps: number;
    isDynamic: boolean;
  }): Promise<PredictionMarket | null> => {
    const validation = validatePredictionMarketInput({
      title: input.title,
      description: input.description,
      category: input.category,
      resolutionRules: input.resolutionRules,
      evidenceSource: input.evidenceSource,
      closingTimeIso: input.closingTimeIso,
      initialLiquidityUsdc: input.initialLiquidityUsdc,
      initialProbPct: input.initialProbPct,
      feeBps: input.feeBps,
    });
    if (!validation.ok) {
      pushToast('error', 'Invalid market configuration', validation.error);
      return null;
    }

    if (!currentUser.connectedSolanaPubkey || !currentUser.walletProvider) {
      pushToast(
        'error',
        'Connect Phantom or Solflare on Devnet',
        'Creating a prediction market requires signing a real Solana Devnet create_market + initialize_pool transaction.'
      );
      return null;
    }

    const resolutionTimeUnix = Math.floor(Date.parse(input.closingTimeIso) / 1000);
    const collateralMint = input.collateralMint || DEVNET_USDC_MINT;

    try {
      const txResult = await createPmAmmMarketAndPoolTx({
        providerName: currentUser.walletProvider,
        authorityPubkeyStr: currentUser.connectedSolanaPubkey,
        title: input.title.trim(),
        resolutionTimeUnix,
        collateralMintStr: collateralMint,
        initialLiquidityUi: input.initialLiquidityUsdc,
        feeBps: input.feeBps,
        initialProbPct: input.initialProbPct,
        isDynamic: input.isDynamic,
      });

      await fetch('/api/markets/verify-tx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signature: txResult.signature }),
      }).catch(() => {});

      const marketId = `pm_${txResult.onChainMarketId}`;
      const resolverDisclosure = `Disclosed authority ${currentUser.connectedSolanaPubkey} (@${currentUser.username}) signs on-chain resolution after closing time (${input.disputeWindowHours}h dispute window).`;
      const nowIso = new Date().toISOString();

      if (authMode === 'firebase' && firebaseUser?.emailVerified) {
        try {
          await setDoc(doc(db, 'prediction_markets', marketId), {
            id: marketId,
            onChainMarketId: txResult.onChainMarketId,
            marketPda: txResult.marketPda,
            poolPda: txResult.poolPda,
            yesMint: txResult.yesMint,
            noMint: txResult.noMint,
            collateralMint,
            authorityPubkey: currentUser.connectedSolanaPubkey,
            creatorUid: currentUser.uid,
            creatorUsername: currentUser.username,
            title: input.title.trim(),
            description: input.description.trim(),
            category: input.category,
            closingTime: Timestamp.fromDate(new Date(input.closingTimeIso)),
            resolutionRules: input.resolutionRules.trim(),
            evidenceSource: input.evidenceSource.trim(),
            resolverRole: input.resolverRole,
            resolverDisclosure,
            disputeWindowHours: input.disputeWindowHours,
            status: 'Open',
            resolved: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `prediction_markets/${marketId}`);
        }
      }

      setFirestoreMarketMeta((prev) => ({
        ...prev,
        [marketId]: {
          description: input.description.trim(),
          category: input.category,
          resolutionRules: input.resolutionRules.trim(),
          evidenceSource: input.evidenceSource.trim(),
          resolverRole: input.resolverRole,
          resolverDisclosure,
          disputeWindowHours: input.disputeWindowHours,
          creatorUid: currentUser.uid,
          creatorUsername: currentUser.username,
        },
      }));

      await recordVerifiedMarketTrade({
        marketId,
        onChainMarketId: txResult.onChainMarketId,
        marketTitle: input.title.trim(),
        traderUid: currentUser.uid,
        traderUsername: currentUser.username,
        walletPubkey: currentUser.connectedSolanaPubkey,
        action: 'create_market',
        collateralAmountRaw: Math.floor(input.initialLiquidityUsdc * TOKEN_DECIMALS_FACTOR),
        sharesAmountRaw: 0,
        feeAmountRaw: 0,
        impliedProbabilityAfter: input.initialProbPct / 100,
        txSignature: txResult.signature,
      });

      await appendMarketAudit({
        marketId,
        onChainMarketId: txResult.onChainMarketId,
        actorUid: currentUser.uid,
        actorLabel: `@${currentUser.username}`,
        actorRole: input.resolverRole,
        action: 'MARKET_CREATED',
        details: `Created on-chain pm-AMM market #${txResult.onChainMarketId} with ${input.initialLiquidityUsdc} USDC liquidity and evidence source ${input.evidenceSource.trim()}.`,
        txSignature: txResult.signature,
      });

      await refreshOnChainMarkets(true);
      await refreshWalletBalances();

      const created: PredictionMarket = {
        id: marketId,
        onChainMarketId: txResult.onChainMarketId,
        marketPda: txResult.marketPda,
        poolPda: txResult.poolPda,
        yesMint: txResult.yesMint,
        noMint: txResult.noMint,
        lpMint: txResult.lpMint,
        collateralMint,
        collateralSymbol: 'USDC',
        collateralDecimals: 6,
        authorityPubkey: currentUser.connectedSolanaPubkey,
        creatorUid: currentUser.uid,
        creatorUsername: currentUser.username,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category,
        closingTime: input.closingTimeIso,
        resolutionTimeUnix,
        resolutionRules: input.resolutionRules.trim(),
        evidenceSource: input.evidenceSource.trim(),
        resolverRole: input.resolverRole,
        resolverDisclosure,
        disputeWindowHours: input.disputeWindowHours,
        status: 'Open',
        resolved: false,
        winningOutcome: null,
        hasPool: true,
        isDynamic: input.isDynamic,
        feeBps: input.feeBps,
        yesReserveRaw: 0,
        noReserveRaw: 0,
        totalCollateralRaw: Math.floor(input.initialLiquidityUsdc * TOKEN_DECIMALS_FACTOR),
        liquidityParamRaw: '0',
        initialLiquidityRaw: '0',
        creationTimeUnix: Math.floor(Date.now() / 1000),
        yesProbability: input.initialProbPct / 100,
        noProbability: 1 - input.initialProbPct / 100,
        createdAt: nowIso,
        updatedAt: nowIso,
        onChainSynced: true,
      };

      pushToast(
        'success',
        'Prediction market deployed on Solana Devnet',
        `Market #${txResult.onChainMarketId} live on PREDICT pm-AMM.`
      );
      openMarketDetail(marketId);
      return created;
    } catch (err) {
      pushToast(
        'error',
        'Market deployment failed',
        err instanceof Error ? err.message : 'Transaction rejected or failed on Devnet.'
      );
      return null;
    }
  };

  const tradePredictionMarket = async (input: {
    marketId: string;
    mode: 'buy' | 'sell';
    side: 'yes' | 'no';
    amountUi: number;
  }): Promise<boolean> => {
    const market = markets.find((m) => m.id === input.marketId);
    if (!market) {
      pushToast('error', 'Market not found');
      return false;
    }
    if (market.resolved) {
      pushToast('error', 'Market already resolved', 'Redeem winning shares in Portfolio or Market Details.');
      return false;
    }
    if (!currentUser.connectedSolanaPubkey || !currentUser.walletProvider) {
      pushToast(
        'error',
        'Connect Phantom or Solflare on Devnet',
        'Trades execute directly against PREDICT pm-AMM on Solana Devnet using your connected wallet.'
      );
      return false;
    }
    if (!Number.isFinite(input.amountUi) || input.amountUi <= 0) {
      pushToast('error', 'Enter a positive trade amount');
      return false;
    }

    const effL = computeEffectiveLiquidityFloat({
      liquidityParamRaw: market.liquidityParamRaw,
      isDynamic: market.isDynamic,
      creationTimeUnix: market.creationTimeUnix,
      maturityTimeUnix: market.resolutionTimeUnix,
    });

    try {
      if (input.mode === 'buy') {
        const quote = quoteBuyOutcome({
          side: input.side,
          collateralInUi: input.amountUi,
          feeBps: market.feeBps,
          yesReserveRaw: market.yesReserveRaw,
          noReserveRaw: market.noReserveRaw,
          effectiveLiquidityFloat: effL,
        });
        if (!quote) throw new Error('Unable to compute pm-AMM buy quote for this pool.');

        const availColRaw =
          market.collateralSymbol === 'USDG'
            ? walletTokenBalances?.usdgRaw ?? 0
            : walletTokenBalances?.usdcRaw ?? 0;
        if (walletTokenBalances && availColRaw < quote.collateralInRaw) {
          throw new Error(
            `Insufficient Devnet ${market.collateralSymbol} in wallet. Need ${input.amountUi.toFixed(2)} ${market.collateralSymbol}.`
          );
        }

        const expectedSwapOut = Math.max(0, quote.expectedSharesRaw - quote.netCollateralRaw);
        const minSwapOutRaw = Math.floor(expectedSwapOut * 0.96);

        const sig = await executePmAmmBuyTx({
          providerName: currentUser.walletProvider,
          userPubkeyStr: currentUser.connectedSolanaPubkey,
          market,
          side: input.side,
          collateralAmountRaw: quote.collateralInRaw,
          minSwapOutRaw,
        });

        await fetch('/api/markets/verify-tx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ signature: sig }),
        }).catch(() => {});

        await recordVerifiedMarketTrade({
          marketId: market.id,
          onChainMarketId: market.onChainMarketId,
          marketTitle: market.title,
          traderUid: currentUser.uid,
          traderUsername: currentUser.username,
          walletPubkey: currentUser.connectedSolanaPubkey,
          action: input.side === 'yes' ? 'buy_yes' : 'buy_no',
          collateralAmountRaw: quote.collateralInRaw,
          sharesAmountRaw: quote.expectedSharesRaw,
          feeAmountRaw: quote.feeRaw,
          impliedProbabilityAfter: input.side === 'yes' ? quote.probAfter : 1 - quote.probAfter,
          txSignature: sig,
        });

        await refreshOnChainMarkets(true);
        await refreshWalletBalances();
        pushToast(
          'success',
          `Bought ${input.side.toUpperCase()} position on Devnet`,
          `Confirmed tx ${sig.slice(0, 8)}...`
        );
        return true;
      } else {
        const quote = quoteSellOutcome({
          side: input.side,
          sharesInUi: input.amountUi,
          feeBps: market.feeBps,
          yesReserveRaw: market.yesReserveRaw,
          noReserveRaw: market.noReserveRaw,
          effectiveLiquidityFloat: effL,
        });
        if (!quote) throw new Error('Unable to compute pm-AMM sell quote for this pool.');

        const pos = userPositions[market.id];
        const heldRaw = input.side === 'yes' ? pos?.yesRaw ?? 0 : pos?.noRaw ?? 0;
        if (heldRaw < quote.sharesInRaw) {
          throw new Error(
            `Insufficient ${input.side.toUpperCase()} shares in wallet to sell ${input.amountUi} shares.`
          );
        }

        const sig = await executePmAmmSellTx({
          providerName: currentUser.walletProvider,
          userPubkeyStr: currentUser.connectedSolanaPubkey,
          market,
          side: input.side,
          swapKRaw: quote.optimalSwapKRaw,
          mergedPairsRaw: quote.mergedPairsRaw,
        });

        await fetch('/api/markets/verify-tx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ signature: sig }),
        }).catch(() => {});

        await recordVerifiedMarketTrade({
          marketId: market.id,
          onChainMarketId: market.onChainMarketId,
          marketTitle: market.title,
          traderUid: currentUser.uid,
          traderUsername: currentUser.username,
          walletPubkey: currentUser.connectedSolanaPubkey,
          action: input.side === 'yes' ? 'sell_yes' : 'sell_no',
          collateralAmountRaw: quote.expectedCollateralOutRaw,
          sharesAmountRaw: quote.sharesInRaw,
          feeAmountRaw: quote.feeRaw,
          impliedProbabilityAfter: input.side === 'yes' ? quote.probAfter : 1 - quote.probAfter,
          txSignature: sig,
        });

        await refreshOnChainMarkets(true);
        await refreshWalletBalances();
        pushToast(
          'success',
          `Sold ${input.side.toUpperCase()} shares on Devnet`,
          `Confirmed tx ${sig.slice(0, 8)}...`
        );
        return true;
      }
    } catch (err) {
      pushToast(
        'error',
        'On-chain trade failed',
        err instanceof Error ? err.message : 'Transaction rejected or failed.'
      );
      return false;
    }
  };

  const redeemPredictionMarket = async (marketId: string): Promise<boolean> => {
    const market = markets.find((m) => m.id === marketId);
    if (!market) return false;
    if (!market.resolved) {
      pushToast('error', 'Market not resolved yet', 'Redemption opens after on-chain outcome resolution.');
      return false;
    }
    if (!currentUser.connectedSolanaPubkey || !currentUser.walletProvider) {
      pushToast('error', 'Connect Phantom or Solflare to redeem winning shares');
      return false;
    }
    try {
      const sig = await executePmAmmRedeemTx({
        providerName: currentUser.walletProvider,
        userPubkeyStr: currentUser.connectedSolanaPubkey,
        market,
      });

      await fetch('/api/markets/verify-tx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signature: sig }),
      }).catch(() => {});

      const pos = userPositions[market.id];
      const winningSharesRaw = market.winningOutcome ? pos?.yesRaw ?? 0 : pos?.noRaw ?? 0;

      await recordVerifiedMarketTrade({
        marketId: market.id,
        onChainMarketId: market.onChainMarketId,
        marketTitle: market.title,
        traderUid: currentUser.uid,
        traderUsername: currentUser.username,
        walletPubkey: currentUser.connectedSolanaPubkey,
        action: 'redeem',
        collateralAmountRaw: winningSharesRaw,
        sharesAmountRaw: winningSharesRaw,
        feeAmountRaw: 0,
        impliedProbabilityAfter: market.winningOutcome ? 1 : 0,
        txSignature: sig,
      });

      await refreshOnChainMarkets(true);
      await refreshWalletBalances();
      pushToast('success', 'Winnings redeemed on Solana Devnet', `Confirmed tx ${sig.slice(0, 8)}...`);
      return true;
    } catch (err) {
      pushToast(
        'error',
        'Redemption failed',
        err instanceof Error ? err.message : 'Unable to redeem winning shares.'
      );
      return false;
    }
  };

  const resolvePredictionMarket = async (input: {
    marketId: string;
    winningOutcome: boolean;
    evidenceUrl: string;
    notes?: string;
  }): Promise<boolean> => {
    const market = markets.find((m) => m.id === input.marketId);
    if (!market) return false;

    const guard = canResolvePredictionMarket({
      resolved: market.resolved,
      resolutionTimeUnix: market.resolutionTimeUnix,
      authorityPubkey: market.authorityPubkey,
      signerPubkey: currentUser.connectedSolanaPubkey,
      evidenceUrl: input.evidenceUrl,
    });
    if (!guard.ok) {
      pushToast('error', 'Resolution blocked', guard.error);
      return false;
    }
    if (!currentUser.walletProvider || !currentUser.connectedSolanaPubkey) {
      pushToast('error', 'Connect the disclosed authority wallet to sign resolve_market');
      return false;
    }

    try {
      const sig = await executePmAmmResolveTx({
        providerName: currentUser.walletProvider,
        authorityPubkeyStr: currentUser.connectedSolanaPubkey,
        marketPdaStr: market.marketPda,
        winningOutcome: input.winningOutcome,
      });

      await fetch('/api/markets/verify-tx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signature: sig }),
      }).catch(() => {});

      if (authMode === 'firebase' && firebaseUser?.emailVerified && market.creatorUid === currentUser.uid) {
        try {
          await updateDoc(doc(db, 'prediction_markets', market.id), {
            status: 'Resolved',
            resolved: true,
            winningOutcome: input.winningOutcome,
            resolvedEvidenceUrl: input.evidenceUrl.trim(),
            resolvedNotes: input.notes?.trim() || '',
            resolvedTxSignature: sig,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `prediction_markets/${market.id}`);
        }
      }

      await appendMarketAudit({
        marketId: market.id,
        onChainMarketId: market.onChainMarketId,
        actorUid: currentUser.uid,
        actorLabel: `@${currentUser.username}`,
        actorRole: market.resolverRole,
        action: 'MARKET_RESOLVED_ONCHAIN',
        details: `Resolved on-chain as ${input.winningOutcome ? 'YES' : 'NO'} with evidence ${input.evidenceUrl.trim()}.`,
        txSignature: sig,
      });

      await refreshOnChainMarkets(true);
      pushToast(
        'success',
        `Market #${market.onChainMarketId} resolved on-chain`,
        `Outcome: ${input.winningOutcome ? 'YES' : 'NO'} · Holders can now redeem.`
      );
      return true;
    } catch (err) {
      pushToast(
        'error',
        'On-chain resolution failed',
        err instanceof Error ? err.message : 'Transaction rejected or failed.'
      );
      return false;
    }
  };

  const submitMarketDispute = async (input: {
    marketId: string;
    reason: string;
    evidenceUrl: string;
  }): Promise<boolean> => {
    const market = markets.find((m) => m.id === input.marketId);
    if (!market) return false;
    const guard = canDisputePredictionMarket({
      status: market.status,
      resolved: market.resolved,
      reason: input.reason,
      evidenceUrl: input.evidenceUrl,
    });
    if (!guard.ok) {
      pushToast('error', 'Cannot file dispute', guard.error);
      return false;
    }

    const id = `disp_${Date.now().toString(36)}`;
    const nowIso = new Date().toISOString();
    const dispute: MarketDispute = {
      id,
      marketId: market.id,
      onChainMarketId: market.onChainMarketId,
      marketTitle: market.title,
      challengerUid: currentUser.uid,
      challengerUsername: currentUser.username,
      reason: input.reason.trim(),
      evidenceUrl: input.evidenceUrl.trim(),
      status: 'Open',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setMarketDisputes((prev) => [dispute, ...prev]);
    if (!market.resolved) {
      setMarkets((prev) =>
        prev.map((m) => (m.id === market.id ? { ...m, status: 'Disputed', updatedAt: nowIso } : m))
      );
    }

    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await setDoc(doc(db, 'market_disputes', id), {
          id,
          marketId: market.id,
          onChainMarketId: market.onChainMarketId,
          marketTitle: market.title.slice(0, 128),
          challengerUid: currentUser.uid,
          challengerUsername: currentUser.username,
          reason: input.reason.trim(),
          evidenceUrl: input.evidenceUrl.trim(),
          status: 'Open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `market_disputes/${id}`);
      }
    }

    await appendMarketAudit({
      marketId: market.id,
      onChainMarketId: market.onChainMarketId,
      actorUid: currentUser.uid,
      actorLabel: `@${currentUser.username}`,
      actorRole: 'market_participant',
      action: 'DISPUTE_FILED',
      details: `Dispute submitted: ${input.reason.trim()} (Evidence: ${input.evidenceUrl.trim()})`,
    });

    pushToast('info', 'Dispute submitted for public verification', 'Recorded in immutable audit trail.');
    return true;
  };

  const reviewMarketDispute = async (
    disputeId: string,
    status: 'Under Review' | 'Upheld' | 'Dismissed',
    note: string
  ): Promise<boolean> => {
    if (!currentUser.isAdmin) {
      pushToast('error', 'Unauthorized', 'Only governance reviewers can update dispute status.');
      return false;
    }
    const target = marketDisputes.find((d) => d.id === disputeId);
    if (!target) return false;
    const nowIso = new Date().toISOString();
    setMarketDisputes((prev) =>
      prev.map((d) =>
        d.id === disputeId
          ? {
              ...d,
              status,
              resolutionNote: note.trim(),
              reviewedBy: currentUser.email || 'ADMIN01',
              updatedAt: nowIso,
            }
          : d
      )
    );

    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await updateDoc(doc(db, 'market_disputes', disputeId), {
          status,
          resolutionNote: note.trim(),
          reviewedBy: currentUser.email || 'ADMIN01',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `market_disputes/${disputeId}`);
      }
    }

    await appendMarketAudit({
      marketId: target.marketId,
      onChainMarketId: target.onChainMarketId,
      actorUid: currentUser.uid,
      actorLabel: currentUser.email || 'ADMIN01',
      actorRole: 'community_dispute_panel',
      action: 'DISPUTE_REVIEWED',
      details: `Dispute ${disputeId} marked ${status}: ${note.trim()}. (On-chain market outcome cannot be silently altered.)`,
    });

    pushToast('success', 'Dispute review logged', `Marked ${status} in public audit log.`);
    return true;
  };

  const addMarketComment = async (
    marketId: string,
    body: string,
    sideStance: 'YES' | 'NO' | 'NEUTRAL' = 'NEUTRAL'
  ): Promise<boolean> => {
    const text = body.trim();
    if (text.length < 2) {
      pushToast('error', 'Comment too short');
      return false;
    }
    const id = `mc_${Date.now().toString(36)}`;
    const nowIso = new Date().toISOString();
    const comment: MarketComment = {
      id,
      marketId,
      authorUid: currentUser.uid,
      authorUsername: currentUser.username,
      authorNickname: currentUser.nickname,
      authorAvatarUrl: currentUser.avatarUrl,
      sideStance,
      body: text,
      createdAt: nowIso,
    };
    setMarketComments((prev) => [comment, ...prev]);

    if (authMode === 'firebase' && firebaseUser?.emailVerified) {
      try {
        await setDoc(doc(db, 'market_comments', id), {
          id,
          marketId,
          authorUid: currentUser.uid,
          authorUsername: currentUser.username,
          authorNickname: currentUser.nickname || '',
          sideStance,
          body: text,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `market_comments/${id}`);
      }
    }
    return true;
  };

  const value = useMemo<VeriFiContextValue>(
    () => ({
      authMode,
      authReady,
      firebaseUser,
      currentUser,
      wallet,
      ledger,
      challenges,
      users,
      categories,
      conversations,
      messages,
      referrals,
      redemptions,
      sportsFixtures,
      moviePredictions,
      locationPrompts,
      todPrompts,
      auditLogs,
      notifications,
      toasts,
      devnetInfo,
      appFeeBps,
      treasuryBalanceLamports,
      activeTab,
      setActiveTab,
      sharedChallengeId,
      setSharedChallengeId,
      loadChallengeById,
      veriBotOpen,
      setVeriBotOpen,
      veriBotContextChallenge,
      setVeriBotContextChallenge,
      pushToast,
      dismissToast,
      enterDemoSandbox,
      signInWithGoogle,
      loginAdminPortal,
      registerWithEmail,
      loginWithEmail,
      requestPasswordReset,
      resendVerificationEmail,
      refreshEmailVerificationStatus,
      updateAccountPassword,
      logout,
      createChallenge,
      acceptChallenge,
      cancelChallenge,
      submitEvidence,
      resolveChallenge,
      connectPrivateWallet,
      disconnectPrivateWallet,
      verifyPrivateWalletOwnership,
      verifyDevnetDeposit,
      requestWithdrawal,
      sendInternalTransfer,
      startConversationWith,
      sendChatMessage,
      markConversationRead,
      reportMessage,
      toggleBlockUser,
      toggleFollowUser,
      markets,
      selectedMarketId,
      setSelectedMarketId,
      openMarketDetail,
      marketTrades,
      marketComments,
      marketDisputes,
      marketAuditLogs,
      walletTokenBalances,
      userPositions,
      pmAmmMarketCount,
      pmAmmSyncLoading,
      pmAmmRpcError,
      refreshOnChainMarkets,
      refreshWalletBalances,
      createPredictionMarket,
      tradePredictionMarket,
      redeemPredictionMarket,
      resolvePredictionMarket,
      submitMarketDispute,
      reviewMarketDispute,
      addMarketComment,
      updateUserProfile,
      requestAccountDeletion,
      redeemReward,
      adminToggleUserSuspension,
      adminUpdateAppFeeBps,
      adminAddSportsFixture,
      adminAddMoviePrediction,
      adminSettleMoviePrediction,
    }),
    [
      authMode,
      authReady,
      firebaseUser,
      currentUser,
      wallet,
      ledger,
      challenges,
      users,
      categories,
      conversations,
      messages,
      referrals,
      redemptions,
      sportsFixtures,
      moviePredictions,
      locationPrompts,
      todPrompts,
      auditLogs,
      notifications,
      toasts,
      devnetInfo,
      appFeeBps,
      treasuryBalanceLamports,
      activeTab,
      sharedChallengeId,
      veriBotOpen,
      veriBotContextChallenge,
      markets,
      selectedMarketId,
      marketTrades,
      marketComments,
      marketDisputes,
      marketAuditLogs,
      walletTokenBalances,
      userPositions,
      pmAmmMarketCount,
      pmAmmSyncLoading,
      pmAmmRpcError,
    ]
  );

  return <VeriFiContext.Provider value={value}>{children}</VeriFiContext.Provider>;
}

export function useVeriFi() {
  const ctx = useContext(VeriFiContext);
  if (!ctx) throw new Error('useVeriFi must be used inside VeriFiProvider');
  return ctx;
}
