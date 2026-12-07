export type CategoryId =
  | 'sports'
  | 'location'
  | 'truth_or_dare'
  | 'movie_predictions'
  | 'chess_games'
  | 'coding'
  | 'skill'
  | 'fitness'
  | 'general_knowledge'
  | 'other'
  | 'casino'
  | 'poker';

export type ActiveCategoryId =
  | 'sports'
  | 'location'
  | 'truth_or_dare'
  | 'movie_predictions'
  | 'chess_games'
  | 'coding'
  | 'skill'
  | 'fitness'
  | 'general_knowledge'
  | 'other';

export type ChallengeStatus =
  | 'Open'
  | 'Awaiting Acceptance'
  | 'Pending Deposit'
  | 'Active'
  | 'Awaiting Evidence'
  | 'Under Review'
  | 'Completed'
  | 'Won'
  | 'Lost'
  | 'Disputed'
  | 'Cancelled'
  | 'Refunded';

export type VerificationMethod =
  | 'sports_feed'
  | 'geolocation_evidence'
  | 'participant_evidence'
  | 'admin_official_outcome';

export type LedgerEntryType =
  | 'deposit'
  | 'withdrawal'
  | 'app_fee'
  | 'transfer_out'
  | 'transfer_in'
  | 'escrow_lock'
  | 'escrow_payout'
  | 'escrow_refund';

export type LedgerStatus = 'pending' | 'confirmed' | 'simulated' | 'failed' | 'expired';

export type NavTab =
  | 'home'
  | 'explore'
  | 'crowdcall'
  | 'create_market'
  | 'market_detail'
  | 'portfolio'
  | 'my_activity'
  | 'community'
  | 'leaderboard'
  | 'verification'
  | 'challenge_arena'
  | 'categories'
  | 'my_bets'
  | 'social'
  | 'messages'
  | 'wallet'
  | 'referrals'
  | 'profile'
  | 'about'
  | 'settings'
  | 'admin';

export type PredictionCategoryId =
  | 'sports'
  | 'crypto'
  | 'technology'
  | 'entertainment'
  | 'politics'
  | 'community';

export type MarketStatus =
  | 'Open'
  | 'Closed'
  | 'Disputed'
  | 'Resolved'
  | 'Cancelled';

export type ResolverRole =
  | 'market_creator_authority'
  | 'designated_oracle_verifier'
  | 'community_dispute_panel';

export interface PredictionMarket {
  id: string; // e.g., pm_263 or firestore doc ID
  onChainMarketId: number; // u64 registry ID on EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV
  marketPda: string;
  poolPda?: string;
  yesMint: string;
  noMint: string;
  lpMint?: string;
  collateralMint: string; // Circle Devnet USDC or USDG
  collateralSymbol: 'USDC' | 'USDG' | 'SPL';
  collateralDecimals: number;
  authorityPubkey: string;
  creatorUid?: string;
  creatorUsername?: string;
  title: string;
  description: string;
  category: PredictionCategoryId;
  closingTime: string; // ISO timestamp matching on-chain resolution_time
  resolutionTimeUnix: number;
  resolutionRules: string;
  evidenceSource: string;
  resolverRole: ResolverRole;
  resolverDisclosure: string;
  disputeWindowHours: number;
  status: MarketStatus;
  resolved: boolean;
  winningOutcome: boolean | null; // true = YES, false = NO, null = unresolved
  hasPool: boolean;
  isDynamic: boolean;
  feeBps: number;
  yesReserveRaw: number;
  noReserveRaw: number;
  totalCollateralRaw: number;
  liquidityParamRaw: string; // u128 string
  initialLiquidityRaw: string; // u128 string
  creationTimeUnix: number;
  yesProbability: number; // 0..1 computed from pm-AMM Gaussian invariant
  noProbability: number; // 1 - yesProbability
  imageUrl?: string;
  openingTime?: string;
  resolutionDeadline?: string;
  approvedSourceId?: string;
  approvedSourceLabel?: string;
  featured?: boolean;
  resolvedEvidenceUrl?: string;
  resolvedNotes?: string;
  resolvedTxSignature?: string;
  createdAt: string;
  updatedAt: string;
  onChainSynced: boolean;
  isDemoData?: boolean;
  executionMode?: 'solana_devnet' | 'simulated';
}

export interface MarketPosition {
  marketId: string;
  marketPda: string;
  marketTitle: string;
  collateralSymbol: 'USDC' | 'USDG' | 'SPL';
  collateralDecimals: number;
  yesSharesRaw: number;
  noSharesRaw: number;
  lpTokensRaw: number;
  yesProbability: number;
  resolved: boolean;
  winningOutcome: boolean | null;
  redeemableRaw: number;
}

export interface MarketTradeRecord {
  id: string;
  marketId: string;
  onChainMarketId: number;
  marketTitle: string;
  traderUid: string;
  traderUsername: string;
  walletPubkey: string;
  action: 'buy_yes' | 'buy_no' | 'sell_yes' | 'sell_no' | 'redeem' | 'create_market' | 'resolve';
  collateralAmountRaw: number;
  sharesAmountRaw: number;
  feeAmountRaw: number;
  impliedProbabilityAfter: number;
  txSignature: string;
  explorerUrl?: string;
  status: 'confirmed' | 'simulated';
  isSimulated?: boolean;
  createdAt: string;
}

export interface MarketComment {
  id: string;
  marketId: string;
  authorUid: string;
  authorUsername: string;
  authorNickname?: string;
  authorAvatarUrl: string;
  sideStance?: 'YES' | 'NO' | 'NEUTRAL';
  body: string;
  parentCommentId?: string;
  reported?: boolean;
  reportReason?: string;
  reportedByUid?: string;
  moderationStatus?: 'visible' | 'flagged' | 'hidden';
  createdAt: string;
}

export interface MarketDispute {
  id: string;
  marketId: string;
  onChainMarketId: number;
  marketTitle: string;
  challengerUid: string;
  challengerUsername: string;
  reason: string;
  evidenceUrl: string;
  status: 'Open' | 'Under Review' | 'Upheld' | 'Dismissed';
  resolutionNote?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MarketAuditEntry {
  id: string;
  marketId: string;
  onChainMarketId: number;
  actorUid: string;
  actorLabel: string;
  actorRole: string;
  action: 'MARKET_CREATED' | 'EVIDENCE_ATTACHED' | 'DISPUTE_FILED' | 'DISPUTE_REVIEWED' | 'MARKET_RESOLVED_ONCHAIN';
  details: string;
  txSignature?: string;
  createdAt: string;
}

export interface WalletTokenBalances {
  solLamports: number;
  usdcRaw: number;
  usdgRaw: number;
  usdcAtaExists: boolean;
  usdgAtaExists: boolean;
  lastFetchedAt: string;
}

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  nickname?: string;
  email?: string;
  bio: string;
  avatarUrl: string;
  showStats: boolean;
  completedChallenges: number;
  wins: number;
  losses: number;
  referralCode: string;
  referralPoints: number;
  status: 'active' | 'suspended' | 'deletion_requested';
  isOnline: boolean;
  joinedAt: string;
  isAdmin?: boolean;
  ageVerified: boolean;
  jurisdictionCode: string;
  dailyStakeLimitSol: number;
  selfExcludedUntil?: string;
  blockedUserIds: string[];
  followingIds: string[];
  connectedSolanaPubkey?: string;
  walletProvider?: 'Phantom' | 'Solflare';
  walletVerified?: boolean;
  emailVerified?: boolean;
  notificationsEnabled: boolean;
}

export interface WalletAccount {
  uid: string;
  availableLamports: number;
  lockedLamports: number;
  pendingLamports: number;
  totalWinningsLamports: number;
  updatedAt: string;
}

export interface WalletLedgerEntry {
  id: string;
  uid: string;
  type: LedgerEntryType;
  grossLamports: number;
  appFeeLamports: number;
  netLamports: number;
  status: LedgerStatus;
  idempotencyKey: string;
  txSignature?: string;
  counterparty?: string;
  challengeId?: string;
  note?: string;
  isSimulated?: boolean;
  createdAt: string;
}

export interface ChallengeEvidence {
  id: string;
  challengeId: string;
  submitterId: string;
  submitterUsername: string;
  counterpartyId: string;
  summary: string;
  mediaUrl?: string;
  locationLat?: number;
  locationLng?: number;
  isDispute: boolean;
  createdAt: string;
}

export interface Challenge {
  id: string;
  creatorId: string;
  creatorUsername: string;
  opponentId?: string;
  opponentUsername?: string;
  invitedUid?: string;
  invitedUsername?: string;
  hasDeadline?: boolean;
  category: ActiveCategoryId;
  title: string;
  description: string;
  challengeType: string;
  rules: string;
  stakeLamports: number;
  verificationMethod: VerificationMethod;
  status: ChallengeStatus;
  escrowPda?: string;
  vaultPda?: string;
  escrowTxSignature?: string;
  winnerId?: string;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  evidence: ChallengeEvidence[];
  isDemoData?: boolean;
}

export interface CategoryConfig {
  id: CategoryId;
  name: string;
  tagline: string;
  description: string;
  enabled: boolean;
  comingSoon: boolean;
  bannerUrl?: string;
  activeCount: number;
}

export interface Conversation {
  id: string;
  participantA: string;
  participantB: string;
  peerUid: string;
  peerUsername: string;
  peerDisplayName: string;
  peerAvatarUrl: string;
  peerOnline: boolean;
  lastMessageText: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  recipientId: string;
  kind:
    | 'text'
    | 'image'
    | 'voice'
    | 'challenge_invite'
    | 'challenge_status'
    | 'evidence'
    | 'prediction_card'
    | 'market_share';
  body: string;
  mediaUrl?: string;
  challengeId?: string;
  challengeTitle?: string;
  challengeStakeSol?: number;
  marketId?: string;
  marketTitle?: string;
  predictionId?: string;
  predictionSide?: 'YES' | 'NO';
  predictionConfidence?: number;
  readBy: string[];
  reported: boolean;
  createdAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  referredUid: string;
  referredUsername: string;
  pointsAwarded: number;
  milestone: 'registered' | 'verified' | 'first_challenge';
  status: 'pending' | 'credited';
  createdAt: string;
}

export interface RedemptionItem {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  category: 'fee_voucher' | 'badge' | 'merch';
  available: boolean;
}

export interface RedemptionRecord {
  id: string;
  uid: string;
  rewardTitle: string;
  pointsCost: number;
  status: 'pending' | 'fulfilled' | 'rejected';
  createdAt: string;
}

export interface SportsFixture {
  id: string;
  league: string;
  homeTeam: string;
  awayTeam: string;
  kickoffAt: string;
  markets: string[];
  status: 'scheduled' | 'in_play' | 'final';
  officialOutcome?: string;
  isDemoData?: boolean;
}

export interface MoviePredictionItem {
  id: string;
  movieTitle: string;
  releaseWindow: string;
  question: string;
  posterUrl: string;
  deadlineAt: string;
  status: 'open' | 'locked' | 'settled';
  officialOutcome?: string;
}

export interface LocationPrompt {
  id: string;
  title: string;
  landmark: string;
  city: string;
  radiusMeters: number;
  imageUrl: string;
  active: boolean;
}

export interface TruthOrDarePrompt {
  id: string;
  mode: 'Truth' | 'Dare';
  prompt: string;
  safetyTier: 'standard' | 'public_verified';
  active: boolean;
}

export interface AdminAuditLog {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  uid: string;
  title: string;
  body: string;
  read: boolean;
  linkTab?: NavTab;
  createdAt: string;
}

export type CrowdCallSide = 'YES' | 'NO';

export interface CrowdCallVersion {
  version: number;
  side: CrowdCallSide;
  confidence: number;
  note?: string;
  updatedAt: string;
}

export interface CrowdCallPrediction {
  id: string;
  marketId: string;
  marketTitle: string;
  marketCategory: PredictionCategoryId;
  userId: string;
  username: string;
  nickname?: string;
  userAvatarUrl: string;
  originalSide: CrowdCallSide;
  originalConfidence: number;
  currentSide: CrowdCallSide;
  currentConfidence: number;
  rationale?: string;
  visibility: 'public' | 'group';
  groupId?: string;
  groupName?: string;
  versions: CrowdCallVersion[];
  createdAt: string;
  updatedAt: string;
  isDemoData?: boolean;
}

export interface PredictionGroup {
  id: string;
  name: string;
  description: string;
  category: PredictionCategoryId | 'all';
  privacy: 'public' | 'private';
  inviteCode?: string;
  ownerUid: string;
  ownerUsername: string;
  memberUids: string[];
  memberCount: number;
  createdAt: string;
  updatedAt: string;
  isDemoData?: boolean;
}

export interface CrowdCallConsensus {
  marketId: string;
  revealed: boolean;
  totalCalls: number;
  yesCount: number;
  noCount: number;
  yesPct: number | null;
  noPct: number | null;
  avgConfidencePct: number | null;
  pmAmmYesPct: number;
  viewerCall: CrowdCallPrediction | null;
}

export interface ApprovedResolutionSource {
  id: string;
  name: string;
  domain: string;
  categories: PredictionCategoryId[];
  active: boolean;
}

export interface UserPredictionCategoryStat {
  category: PredictionCategoryId;
  total: number;
  resolved: number;
  correct: number;
  incorrect: number;
  accuracyPct: number | null;
}

export interface UserPredictionTimelinePoint {
  marketId: string;
  marketTitle: string;
  category: PredictionCategoryId;
  side: CrowdCallSide;
  confidence: number;
  outcome: CrowdCallSide;
  isCorrect: boolean;
  resolvedAt: string;
  cumulativeAccuracyPct: number;
}

export interface UserPredictionStats {
  uid: string;
  totalPredictions: number;
  resolvedPredictions: number;
  pendingPredictions: number;
  correctPredictions: number;
  incorrectPredictions: number;
  accuracyPct: number | null;
  avgConfidencePct: number;
  meetsMinSample: boolean;
  categoryBreakdown: UserPredictionCategoryStat[];
  timeline: UserPredictionTimelinePoint[];
  contributorScore: number;
}

export type LeaderboardTabId =
  | 'accuracy'
  | 'sports'
  | 'analysts'
  | 'challenges'
  | 'contributors';
