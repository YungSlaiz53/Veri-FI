import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SYSVAR_RENT_PUBKEY,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import type {
  PredictionCategoryId,
  PredictionMarket,
  WalletTokenBalances,
} from '../types/verifi';
import {
  computeEffectiveLiquidityFloat,
  computeImpliedYesProbability,
  TOKEN_DECIMALS_FACTOR,
} from '../utils/pmAmmMath';
import { DEVNET_RPC_URL, getWalletProvider, type WalletProviderName } from './solana';

export const PM_AMM_PROGRAM_ID = 'EvWE8LGzzyZRDASKLnLBy9qZRuL8iaJYiPf2mRZh75yV';
export const DEVNET_USDC_MINT = '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU';
export const DEVNET_USDG_MINT = '4F6PM96JJxngmHnZLBh9n58RH4aTVNWvDs2nuwrT5BP7';
export const SPL_TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
export const ASSOCIATED_TOKEN_PROGRAM_ID = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';

const DISC = {
  create_market: [103, 226, 97, 235, 200, 188, 251, 254],
  initialize_pool: [95, 180, 10, 172, 84, 174, 232, 40],
  buy_outcome_tokens: [115, 202, 117, 135, 242, 211, 9, 175],
  swap: [248, 198, 158, 145, 225, 117, 135, 200],
  sell_outcome_tokens: [1, 132, 105, 40, 1, 201, 62, 103],
  resolve_market: [155, 23, 80, 173, 46, 74, 23, 239],
  redeem: [184, 12, 86, 149, 70, 196, 97, 225],
} as const;

const ACCOUNT_DISC = {
  Market: [219, 190, 213, 55, 0, 227, 198, 154],
  Pool: [241, 154, 109, 4, 17, 177, 109, 188],
  Registry: [47, 174, 110, 246, 184, 182, 252, 218],
} as const;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesEqualPrefix(data: Uint8Array, prefix: readonly number[]): boolean {
  if (data.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (data[i] !== prefix[i]) return false;
  }
  return true;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function encodeU8(n: number): Uint8Array {
  return new Uint8Array([n & 0xff]);
}

function encodeU16LE(n: number): Uint8Array {
  const buf = new Uint8Array(2);
  new DataView(buf.buffer).setUint16(0, n, true);
  return buf;
}

function encodeU32LE(n: number): Uint8Array {
  const buf = new Uint8Array(4);
  new DataView(buf.buffer).setUint32(0, n, true);
  return buf;
}

function encodeU64LE(n: bigint): Uint8Array {
  const buf = new Uint8Array(8);
  new DataView(buf.buffer).setBigUint64(0, n, true);
  return buf;
}

function encodeI64LE(n: bigint): Uint8Array {
  const buf = new Uint8Array(8);
  new DataView(buf.buffer).setBigInt64(0, n, true);
  return buf;
}

function encodeBorshString(s: string): Uint8Array {
  const strBytes = textEncoder.encode(s);
  return concatBytes([encodeU32LE(strBytes.length), strBytes]);
}

function readU64LE(bytes: Uint8Array, offset: number): bigint {
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 8).getBigUint64(0, true);
}

function readI64LE(bytes: Uint8Array, offset: number): bigint {
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 8).getBigInt64(0, true);
}

function readU128LE(bytes: Uint8Array, offset: number): bigint {
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 16);
  const lo = view.getBigUint64(0, true);
  const hi = view.getBigUint64(8, true);
  return (hi << 64n) | lo;
}

function readU32LE(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0, true);
}

function readU16LE(bytes: Uint8Array, offset: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 2).getUint16(0, true);
}

export async function deriveRegistryPda(): Promise<PublicKey> {
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const [pda] = await PublicKey.findProgramAddress([textEncoder.encode('registry')], programId);
  return pda;
}

export async function deriveMarketPda(marketId: number | bigint): Promise<PublicKey> {
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const [pda] = await PublicKey.findProgramAddress(
    [textEncoder.encode('market'), encodeU64LE(BigInt(marketId))],
    programId
  );
  return pda;
}

export async function deriveYesMintPda(marketPda: PublicKey): Promise<PublicKey> {
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const [pda] = await PublicKey.findProgramAddress(
    [textEncoder.encode('yes_mint'), marketPda.toBytes()],
    programId
  );
  return pda;
}

export async function deriveNoMintPda(marketPda: PublicKey): Promise<PublicKey> {
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const [pda] = await PublicKey.findProgramAddress(
    [textEncoder.encode('no_mint'), marketPda.toBytes()],
    programId
  );
  return pda;
}

export async function derivePoolPda(marketPda: PublicKey): Promise<PublicKey> {
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const [pda] = await PublicKey.findProgramAddress(
    [textEncoder.encode('pool'), marketPda.toBytes()],
    programId
  );
  return pda;
}

export async function deriveLpMintPda(poolPda: PublicKey): Promise<PublicKey> {
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const [pda] = await PublicKey.findProgramAddress(
    [textEncoder.encode('lp_mint'), poolPda.toBytes()],
    programId
  );
  return pda;
}

export async function deriveAta(
  owner: PublicKey,
  tokenProgramId: PublicKey,
  mint: PublicKey
): Promise<PublicKey> {
  const ataProgram = new PublicKey(ASSOCIATED_TOKEN_PROGRAM_ID);
  const [pda] = await PublicKey.findProgramAddress(
    [owner.toBytes(), tokenProgramId.toBytes(), mint.toBytes()],
    ataProgram
  );
  return pda;
}

export function buildCreateIdempotentAtaIx(
  payer: PublicKey,
  ata: PublicKey,
  owner: PublicKey,
  mint: PublicKey,
  tokenProgramId: PublicKey
): TransactionInstruction {
  return new TransactionInstruction({
    programId: new PublicKey(ASSOCIATED_TOKEN_PROGRAM_ID),
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: ata, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: false, isWritable: false },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: tokenProgramId, isSigner: false, isWritable: false },
    ],
    data: new Uint8Array([1]) as unknown as Buffer,
  });
}

export interface DecodedRegistry {
  authority: string;
  marketCount: number;
}

export interface DecodedMarket {
  authority: string;
  yesMint: string;
  noMint: string;
  collateralMint: string;
  resolutionTimeUnix: number;
  resolved: boolean;
  winningOutcome: boolean;
  outcomeSet: boolean;
  marketId: number;
  title: string;
}

export interface DecodedPool {
  market: string;
  yesReserve: string;
  noReserve: string;
  collateralReserve: string;
  lpMint: string;
  liquidityParamRaw: string;
  initialLiquidityRaw: string;
  creationTimeUnix: number;
  maturityTimeUnix: number;
  isDynamic: boolean;
  totalCollateralRaw: number;
  feeBps: number;
}

export function decodeRegistryAccount(raw: Uint8Array): DecodedRegistry | null {
  if (raw.length < 49 || !bytesEqualPrefix(raw, ACCOUNT_DISC.Registry)) return null;
  const authority = new PublicKey(raw.subarray(8, 40)).toBase58();
  const marketCount = Number(readU64LE(raw, 40));
  return { authority, marketCount };
}

export function decodeMarketAccount(raw: Uint8Array): DecodedMarket | null {
  if (raw.length < 160 || !bytesEqualPrefix(raw, ACCOUNT_DISC.Market)) return null;
  const authority = new PublicKey(raw.subarray(8, 40)).toBase58();
  const yesMint = new PublicKey(raw.subarray(40, 72)).toBase58();
  const noMint = new PublicKey(raw.subarray(72, 104)).toBase58();
  const collateralMint = new PublicKey(raw.subarray(104, 136)).toBase58();
  const resolutionTimeUnix = Number(readI64LE(raw, 136));
  const resolved = raw[144] === 1;
  const winningOutcome = raw[145] === 1;
  const outcomeSet = raw[146] === 1;
  const marketId = Number(readU64LE(raw, 147));
  const titleLen = readU32LE(raw, 155);
  if (titleLen > 256 || 159 + titleLen > raw.length) return null;
  const title = textDecoder.decode(raw.subarray(159, 159 + titleLen));
  return {
    authority,
    yesMint,
    noMint,
    collateralMint,
    resolutionTimeUnix,
    resolved,
    winningOutcome,
    outcomeSet,
    marketId,
    title,
  };
}

export function decodePoolAccount(raw: Uint8Array): DecodedPool | null {
  if (raw.length < 228 || !bytesEqualPrefix(raw, ACCOUNT_DISC.Pool)) return null;
  const market = new PublicKey(raw.subarray(8, 40)).toBase58();
  const yesReserve = new PublicKey(raw.subarray(40, 72)).toBase58();
  const noReserve = new PublicKey(raw.subarray(72, 104)).toBase58();
  const collateralReserve = new PublicKey(raw.subarray(104, 136)).toBase58();
  const lpMint = new PublicKey(raw.subarray(136, 168)).toBase58();
  const liquidityParamRaw = readU128LE(raw, 168).toString();
  const initialLiquidityRaw = readU128LE(raw, 184).toString();
  const creationTimeUnix = Number(readI64LE(raw, 200));
  const maturityTimeUnix = Number(readI64LE(raw, 208));
  const isDynamic = raw[216] === 1;
  const totalCollateralRaw = Number(readU64LE(raw, 217));
  const feeBps = readU16LE(raw, 225);
  return {
    market,
    yesReserve,
    noReserve,
    collateralReserve,
    lpMint,
    liquidityParamRaw,
    initialLiquidityRaw,
    creationTimeUnix,
    maturityTimeUnix,
    isDynamic,
    totalCollateralRaw,
    feeBps,
  };
}

export function decodeTokenAccountAmountRaw(raw: Uint8Array | null | undefined): number {
  if (!raw || raw.length < 72) return 0;
  return Number(readU64LE(raw, 64));
}

export function inferCategoryFromTitle(title: string): PredictionCategoryId {
  const t = title.toLowerCase();
  if (
    /sol|btc|eth|crypto|token|defi|tvl|jupiter|phantom|airdrop|usdc|etf|coinbase|binance/.test(t)
  ) {
    return 'crypto';
  }
  if (
    /grand prix|cup|fc|nba|nfl|ufc|tennis|match|league|championship|win|goal|playoff|f1|team/.test(t)
  ) {
    return 'sports';
  }
  if (/ai|gpt|gemini|apple|launch|chip|release|software|model|rocket|spacex|github/.test(t)) {
    return 'technology';
  }
  if (/movie|oscar|box office|album|series|netflix|trailer|actor|character|premiere/.test(t)) {
    return 'entertainment';
  }
  if (/election|senate|bill|president|policy|fed|rate|congress|vote|parliament/.test(t)) {
    return 'politics';
  }
  return 'community';
}

export function resolveCollateralMeta(collateralMint: string): {
  symbol: 'USDC' | 'USDG' | 'SPL';
  tokenProgramId: string;
} {
  if (collateralMint === DEVNET_USDC_MINT) {
    return { symbol: 'USDC', tokenProgramId: SPL_TOKEN_PROGRAM_ID };
  }
  if (collateralMint === DEVNET_USDG_MINT) {
    return { symbol: 'USDG', tokenProgramId: TOKEN_2022_PROGRAM_ID };
  }
  return { symbol: 'SPL', tokenProgramId: TOKEN_2022_PROGRAM_ID };
}

export async function getCollateralTokenProgramId(
  connection: Connection,
  collateralMint: PublicKey
): Promise<PublicKey> {
  const mintStr = collateralMint.toBase58();
  if (mintStr === DEVNET_USDC_MINT) return new PublicKey(SPL_TOKEN_PROGRAM_ID);
  if (mintStr === DEVNET_USDG_MINT) return new PublicKey(TOKEN_2022_PROGRAM_ID);
  const info = await connection.getAccountInfo(collateralMint, 'confirmed');
  if (info?.owner) return info.owner;
  return new PublicKey(SPL_TOKEN_PROGRAM_ID);
}

export async function fetchWalletTokenBalances(
  pubkeyStr: string,
  rpcUrl = DEVNET_RPC_URL
): Promise<WalletTokenBalances> {
  const connection = new Connection(rpcUrl, 'confirmed');
  const owner = new PublicKey(pubkeyStr);
  const usdcMint = new PublicKey(DEVNET_USDC_MINT);
  const usdgMint = new PublicKey(DEVNET_USDG_MINT);
  const splProgram = new PublicKey(SPL_TOKEN_PROGRAM_ID);
  const t22Program = new PublicKey(TOKEN_2022_PROGRAM_ID);

  const [usdcAta, usdgAta] = await Promise.all([
    deriveAta(owner, splProgram, usdcMint),
    deriveAta(owner, t22Program, usdgMint),
  ]);

  const [solLamports, usdcInfo, usdgInfo] = await Promise.all([
    connection.getBalance(owner, 'confirmed'),
    connection.getAccountInfo(usdcAta, 'confirmed'),
    connection.getAccountInfo(usdgAta, 'confirmed'),
  ]);

  return {
    solLamports: Number(solLamports),
    usdcRaw: decodeTokenAccountAmountRaw(usdcInfo?.data),
    usdgRaw: decodeTokenAccountAmountRaw(usdgInfo?.data),
    usdcAtaExists: Boolean(usdcInfo),
    usdgAtaExists: Boolean(usdgInfo),
    lastFetchedAt: new Date().toISOString(),
  };
}

export async function fetchLivePmAmmMarkets(
  limit = 12,
  rpcUrl = DEVNET_RPC_URL
): Promise<{
  marketCount: number;
  markets: PredictionMarket[];
}> {
  const connection = new Connection(rpcUrl, 'confirmed');
  const registryPda = await deriveRegistryPda();
  const regInfo = await connection.getAccountInfo(registryPda, 'confirmed');
  if (!regInfo) {
    return { marketCount: 0, markets: [] };
  }
  const registry = decodeRegistryAccount(regInfo.data);
  if (!registry || registry.marketCount <= 0) {
    return { marketCount: 0, markets: [] };
  }

  const endId = registry.marketCount;
  const startId = Math.max(1, endId - limit + 1);
  const ids: number[] = [];
  for (let id = endId; id >= startId; id--) {
    ids.push(id);
  }

  const marketPdas = await Promise.all(ids.map((id) => deriveMarketPda(id)));
  const poolPdas = await Promise.all(marketPdas.map((m) => derivePoolPda(m)));

  const [marketInfos, poolInfos] = await Promise.all([
    connection.getMultipleAccountsInfo(marketPdas, 'confirmed'),
    connection.getMultipleAccountsInfo(poolPdas, 'confirmed'),
  ]);

  const decodedItems: Array<{
    marketPda: PublicKey;
    poolPda: PublicKey;
    market: DecodedMarket;
    pool: DecodedPool | null;
  }> = [];

  for (let i = 0; i < ids.length; i++) {
    const mInfo = marketInfos[i];
    if (!mInfo) continue;
    const market = decodeMarketAccount(mInfo.data);
    if (!market) continue;
    const pInfo = poolInfos[i];
    const pool = pInfo ? decodePoolAccount(pInfo.data) : null;
    decodedItems.push({
      marketPda: marketPdas[i],
      poolPda: poolPdas[i],
      market,
      pool,
    });
  }

  // Batch fetch yesReserve & noReserve balances
  const reserveKeys: PublicKey[] = [];
  const reserveIndexByMarket = new Map<number, { yesIdx: number; noIdx: number }>();

  for (const item of decodedItems) {
    if (item.pool) {
      const yesIdx = reserveKeys.length;
      reserveKeys.push(new PublicKey(item.pool.yesReserve));
      const noIdx = reserveKeys.length;
      reserveKeys.push(new PublicKey(item.pool.noReserve));
      reserveIndexByMarket.set(item.market.marketId, { yesIdx, noIdx });
    }
  }

  const reserveInfos =
    reserveKeys.length > 0 ? await connection.getMultipleAccountsInfo(reserveKeys, 'confirmed') : [];

  const nowUnix = Math.floor(Date.now() / 1000);
  const markets: PredictionMarket[] = [];

  for (const item of decodedItems) {
    const { market, pool, marketPda, poolPda } = item;
    const indices = reserveIndexByMarket.get(market.marketId);
    const yesReserveRaw = indices ? decodeTokenAccountAmountRaw(reserveInfos[indices.yesIdx]?.data) : 0;
    const noReserveRaw = indices ? decodeTokenAccountAmountRaw(reserveInfos[indices.noIdx]?.data) : 0;

    const effL = pool
      ? computeEffectiveLiquidityFloat({
          liquidityParamRaw: pool.liquidityParamRaw,
          isDynamic: pool.isDynamic,
          creationTimeUnix: pool.creationTimeUnix,
          maturityTimeUnix: pool.maturityTimeUnix,
          nowUnix,
        })
      : 0;

    const yesProbability = market.resolved
      ? market.winningOutcome
        ? 1
        : 0
      : pool
      ? computeImpliedYesProbability(yesReserveRaw, noReserveRaw, effL)
      : 0.5;

    const colMeta = resolveCollateralMeta(market.collateralMint);
    const status = market.resolved
      ? 'Resolved'
      : nowUnix >= market.resolutionTimeUnix
      ? 'Closed'
      : 'Open';

    const closingIso = new Date(market.resolutionTimeUnix * 1000).toISOString();
    const createdIso = pool
      ? new Date(pool.creationTimeUnix * 1000).toISOString()
      : closingIso;

    markets.push({
      id: `pm_${market.marketId}`,
      onChainMarketId: market.marketId,
      marketPda: marketPda.toBase58(),
      poolPda: pool ? poolPda.toBase58() : undefined,
      yesMint: market.yesMint,
      noMint: market.noMint,
      lpMint: pool?.lpMint,
      collateralMint: market.collateralMint,
      collateralSymbol: colMeta.symbol,
      collateralDecimals: 6,
      authorityPubkey: market.authority,
      title: market.title,
      description: `Live on-chain pm-AMM binary prediction market #${market.marketId} indexed from Solana Devnet (${colMeta.symbol} collateral).`,
      category: inferCategoryFromTitle(market.title),
      closingTime: closingIso,
      resolutionTimeUnix: market.resolutionTimeUnix,
      resolutionRules:
        'Resolves YES if the verified event condition occurs before the closing timestamp; otherwise resolves NO. Finalized on-chain by the disclosed market authority.',
      evidenceSource: `https://explorer.solana.com/address/${marketPda.toBase58()}?cluster=devnet`,
      resolverRole: 'market_creator_authority',
      resolverDisclosure: `Market authority ${market.authority} holds single-signer on-chain resolve_market permission after closing time.`,
      disputeWindowHours: 24,
      status,
      resolved: market.resolved,
      winningOutcome: market.outcomeSet ? market.winningOutcome : null,
      hasPool: Boolean(pool),
      isDynamic: pool?.isDynamic ?? false,
      feeBps: pool?.feeBps ?? 100,
      yesReserveRaw,
      noReserveRaw,
      totalCollateralRaw: pool?.totalCollateralRaw ?? 0,
      liquidityParamRaw: pool?.liquidityParamRaw ?? '0',
      initialLiquidityRaw: pool?.initialLiquidityRaw ?? '0',
      creationTimeUnix: pool?.creationTimeUnix ?? market.resolutionTimeUnix,
      yesProbability,
      noProbability: 1 - yesProbability,
      createdAt: createdIso,
      updatedAt: new Date().toISOString(),
      onChainSynced: true,
    });
  }

  return { marketCount: registry.marketCount, markets };
}

export async function fetchUserPositionsForMarkets(
  walletPubkeyStr: string,
  markets: PredictionMarket[],
  rpcUrl = DEVNET_RPC_URL
): Promise<Record<string, { yesRaw: number; noRaw: number; lpRaw: number }>> {
  if (!walletPubkeyStr || markets.length === 0) return {};
  const connection = new Connection(rpcUrl, 'confirmed');
  const owner = new PublicKey(walletPubkeyStr);
  const splProgram = new PublicKey(SPL_TOKEN_PROGRAM_ID);

  const lookups: Array<{ marketId: string; type: 'yes' | 'no' | 'lp'; ata: PublicKey }> = [];
  for (const m of markets) {
    const yesAta = await deriveAta(owner, splProgram, new PublicKey(m.yesMint));
    const noAta = await deriveAta(owner, splProgram, new PublicKey(m.noMint));
    lookups.push({ marketId: m.id, type: 'yes', ata: yesAta });
    lookups.push({ marketId: m.id, type: 'no', ata: noAta });
    if (m.lpMint) {
      const lpAta = await deriveAta(owner, splProgram, new PublicKey(m.lpMint));
      lookups.push({ marketId: m.id, type: 'lp', ata: lpAta });
    }
  }

  // Batch into chunks of 90 keys max per RPC call
  const result: Record<string, { yesRaw: number; noRaw: number; lpRaw: number }> = {};
  for (const m of markets) {
    result[m.id] = { yesRaw: 0, noRaw: 0, lpRaw: 0 };
  }

  for (let i = 0; i < lookups.length; i += 90) {
    const slice = lookups.slice(i, i + 90);
    const infos = await connection.getMultipleAccountsInfo(
      slice.map((s) => s.ata),
      'confirmed'
    );
    slice.forEach((entry, idx) => {
      const amount = decodeTokenAccountAmountRaw(infos[idx]?.data);
      if (!result[entry.marketId]) result[entry.marketId] = { yesRaw: 0, noRaw: 0, lpRaw: 0 };
      if (entry.type === 'yes') result[entry.marketId].yesRaw = amount;
      if (entry.type === 'no') result[entry.marketId].noRaw = amount;
      if (entry.type === 'lp') result[entry.marketId].lpRaw = amount;
    });
  }

  return result;
}

async function signAndSendWithProvider(
  providerName: WalletProviderName,
  connection: Connection,
  tx: Transaction,
  extraSigners: Keypair[] = []
): Promise<string> {
  const provider = getWalletProvider(providerName);
  if (!provider) {
    throw new Error(`${providerName} wallet extension was not detected in this browser.`);
  }
  if (extraSigners.length > 0) {
    await tx.partialSign(...extraSigners);
  }
  let signature: string;
  if (provider.signAndSendTransaction) {
    const res = await provider.signAndSendTransaction(tx);
    signature = res.signature;
  } else if (provider.signTransaction) {
    const signedTx = await provider.signTransaction(tx);
    const serialized = await signedTx.serialize();
    signature = await connection.sendRawTransaction(serialized);
  } else {
    throw new Error(`${providerName} provider does not support transaction signing.`);
  }
  await connection.confirmTransaction(signature, 'confirmed');
  return signature;
}

export async function createPmAmmMarketAndPoolTx(params: {
  providerName: WalletProviderName;
  authorityPubkeyStr: string;
  title: string;
  resolutionTimeUnix: number;
  collateralMintStr: string;
  initialLiquidityUi: number;
  feeBps: number;
  initialProbPct: number;
  isDynamic: boolean;
}): Promise<{
  signature: string;
  onChainMarketId: number;
  marketPda: string;
  poolPda: string;
  yesMint: string;
  noMint: string;
  lpMint: string;
}> {
  const connection = new Connection(DEVNET_RPC_URL, 'confirmed');
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const splProgram = new PublicKey(SPL_TOKEN_PROGRAM_ID);
  const ataProgram = new PublicKey(ASSOCIATED_TOKEN_PROGRAM_ID);
  const payer = new PublicKey(params.authorityPubkeyStr);
  const collateralMint = new PublicKey(params.collateralMintStr);
  const collateralTokenProgram = await getCollateralTokenProgramId(connection, collateralMint);

  const registryPda = await deriveRegistryPda();
  const regInfo = await connection.getAccountInfo(registryPda, 'confirmed');
  const registry = regInfo ? decodeRegistryAccount(regInfo.data) : null;
  if (!registry) {
    throw new Error('pm-AMM Registry PDA not found on Solana Devnet.');
  }

  const nextMarketId = registry.marketCount + 1;
  const marketPda = await deriveMarketPda(nextMarketId);
  const yesMint = await deriveYesMintPda(marketPda);
  const noMint = await deriveNoMintPda(marketPda);
  const poolPda = await derivePoolPda(marketPda);
  const lpMint = await deriveLpMintPda(poolPda);

  const payerCollateral = await deriveAta(payer, collateralTokenProgram, collateralMint);
  const payerColInfo = await connection.getAccountInfo(payerCollateral, 'confirmed');
  const collateralAmountRaw = BigInt(Math.floor(params.initialLiquidityUi * TOKEN_DECIMALS_FACTOR));
  const colBalRaw = BigInt(decodeTokenAccountAmountRaw(payerColInfo?.data));
  if (!payerColInfo || colBalRaw < collateralAmountRaw) {
    throw new Error(
      `Insufficient Devnet ${params.collateralMintStr === DEVNET_USDC_MINT ? 'USDC' : 'collateral'} balance in wallet (need ${params.initialLiquidityUi} USDC). Visit https://faucet.circle.com/ for Solana Devnet USDC.`
    );
  }

  const solBal = Number(await connection.getBalance(payer, 'confirmed'));
  if (solBal < Math.round(0.03 * LAMPORTS_PER_SOL)) {
    throw new Error(
      'Insufficient Devnet SOL for market & pool account rent (~0.03 SOL needed). Request Devnet SOL at https://faucet.solana.com/.'
    );
  }

  const [yesReserve, noReserve] = await Promise.all([Keypair.generate(), Keypair.generate()]);
  const collateralReserve = await deriveAta(poolPda, collateralTokenProgram, collateralMint);
  const payerLp = await deriveAta(payer, splProgram, lpMint);

  const createMarketData = concatBytes([
    new Uint8Array(DISC.create_market),
    encodeI64LE(BigInt(params.resolutionTimeUnix)),
    encodeBorshString(params.title.trim()),
  ]);

  const createMarketIx = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: registryPda, isSigner: false, isWritable: true },
      { pubkey: marketPda, isSigner: false, isWritable: true },
      { pubkey: collateralMint, isSigner: false, isWritable: false },
      { pubkey: yesMint, isSigner: false, isWritable: true },
      { pubkey: noMint, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: splProgram, isSigner: false, isWritable: false },
      { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
    ],
    data: createMarketData as unknown as Buffer,
  });

  const createPoolCollateralAtaIx = buildCreateIdempotentAtaIx(
    payer,
    collateralReserve,
    poolPda,
    collateralMint,
    collateralTokenProgram
  );

  const initialPriceBps = Math.round(params.initialProbPct * 100);
  const initPoolData = concatBytes([
    new Uint8Array(DISC.initialize_pool),
    encodeU64LE(collateralAmountRaw),
    encodeU8(params.isDynamic ? 1 : 0),
    encodeU16LE(params.feeBps),
    encodeU16LE(initialPriceBps),
  ]);

  const initPoolIx = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: marketPda, isSigner: false, isWritable: true },
      { pubkey: poolPda, isSigner: false, isWritable: true },
      { pubkey: lpMint, isSigner: false, isWritable: true },
      { pubkey: yesReserve.publicKey, isSigner: true, isWritable: true },
      { pubkey: noReserve.publicKey, isSigner: true, isWritable: true },
      { pubkey: collateralReserve, isSigner: false, isWritable: true },
      { pubkey: yesMint, isSigner: false, isWritable: true },
      { pubkey: noMint, isSigner: false, isWritable: true },
      { pubkey: collateralMint, isSigner: false, isWritable: false },
      { pubkey: payerCollateral, isSigner: false, isWritable: true },
      { pubkey: payerLp, isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: splProgram, isSigner: false, isWritable: false },
      { pubkey: collateralTokenProgram, isSigner: false, isWritable: false },
      { pubkey: ataProgram, isSigner: false, isWritable: false },
      { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
    ],
    data: initPoolData as unknown as Buffer,
  });

  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: payer });
  tx.add(createMarketIx, createPoolCollateralAtaIx, initPoolIx);

  const signature = await signAndSendWithProvider(
    params.providerName,
    connection,
    tx,
    [yesReserve, noReserve]
  );

  return {
    signature,
    onChainMarketId: nextMarketId,
    marketPda: marketPda.toBase58(),
    poolPda: poolPda.toBase58(),
    yesMint: yesMint.toBase58(),
    noMint: noMint.toBase58(),
    lpMint: lpMint.toBase58(),
  };
}

export async function executePmAmmBuyTx(params: {
  providerName: WalletProviderName;
  userPubkeyStr: string;
  market: PredictionMarket;
  side: 'yes' | 'no';
  collateralAmountRaw: number;
  minSwapOutRaw?: number;
}): Promise<string> {
  const connection = new Connection(DEVNET_RPC_URL, 'confirmed');
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const splProgram = new PublicKey(SPL_TOKEN_PROGRAM_ID);
  const user = new PublicKey(params.userPubkeyStr);
  const marketPda = new PublicKey(params.market.marketPda);
  const poolPda = params.market.poolPda
    ? new PublicKey(params.market.poolPda)
    : await derivePoolPda(marketPda);

  const poolInfo = await connection.getAccountInfo(poolPda, 'confirmed');
  const pool = poolInfo ? decodePoolAccount(poolInfo.data) : null;
  if (!pool) throw new Error('Liquidity pool not found on-chain for this market.');

  const yesMint = new PublicKey(params.market.yesMint);
  const noMint = new PublicKey(params.market.noMint);
  const collateralMint = new PublicKey(params.market.collateralMint);
  const collateralTokenProgram = await getCollateralTokenProgramId(connection, collateralMint);

  const userCollateral = await deriveAta(user, collateralTokenProgram, collateralMint);
  const userYes = await deriveAta(user, splProgram, yesMint);
  const userNo = await deriveAta(user, splProgram, noMint);

  const collateralAmount = BigInt(params.collateralAmountRaw);
  const netAfterFee = BigInt(
    params.collateralAmountRaw - Math.floor((params.collateralAmountRaw * pool.feeBps) / 10_000)
  );
  const isYesToNo = params.side === 'no';

  const buyIx = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: user, isSigner: true, isWritable: true },
      { pubkey: marketPda, isSigner: false, isWritable: false },
      { pubkey: poolPda, isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.collateralReserve), isSigner: false, isWritable: true },
      { pubkey: yesMint, isSigner: false, isWritable: true },
      { pubkey: noMint, isSigner: false, isWritable: true },
      { pubkey: userCollateral, isSigner: false, isWritable: true },
      { pubkey: userYes, isSigner: false, isWritable: true },
      { pubkey: userNo, isSigner: false, isWritable: true },
      { pubkey: collateralMint, isSigner: false, isWritable: false },
      { pubkey: splProgram, isSigner: false, isWritable: false },
      { pubkey: collateralTokenProgram, isSigner: false, isWritable: false },
    ],
    data: concatBytes([
      new Uint8Array(DISC.buy_outcome_tokens),
      encodeU64LE(collateralAmount),
    ]) as unknown as Buffer,
  });

  const swapIx = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: user, isSigner: true, isWritable: true },
      { pubkey: marketPda, isSigner: false, isWritable: false },
      { pubkey: poolPda, isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.yesReserve), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.noReserve), isSigner: false, isWritable: true },
      { pubkey: userYes, isSigner: false, isWritable: true },
      { pubkey: userNo, isSigner: false, isWritable: true },
      { pubkey: yesMint, isSigner: false, isWritable: true },
      { pubkey: noMint, isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.collateralReserve), isSigner: false, isWritable: false },
      { pubkey: splProgram, isSigner: false, isWritable: false },
    ],
    data: concatBytes([
      new Uint8Array(DISC.swap),
      encodeU64LE(netAfterFee),
      encodeU64LE(BigInt(Math.max(0, params.minSwapOutRaw ?? 0))),
      encodeU8(isYesToNo ? 1 : 0),
    ]) as unknown as Buffer,
  });

  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: user });
  tx.add(
    buildCreateIdempotentAtaIx(user, userYes, user, yesMint, splProgram),
    buildCreateIdempotentAtaIx(user, userNo, user, noMint, splProgram),
    buyIx,
    swapIx
  );

  return await signAndSendWithProvider(params.providerName, connection, tx);
}

export async function executePmAmmSellTx(params: {
  providerName: WalletProviderName;
  userPubkeyStr: string;
  market: PredictionMarket;
  side: 'yes' | 'no';
  swapKRaw: number;
  mergedPairsRaw: number;
}): Promise<string> {
  const connection = new Connection(DEVNET_RPC_URL, 'confirmed');
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const splProgram = new PublicKey(SPL_TOKEN_PROGRAM_ID);
  const user = new PublicKey(params.userPubkeyStr);
  const marketPda = new PublicKey(params.market.marketPda);
  const poolPda = params.market.poolPda
    ? new PublicKey(params.market.poolPda)
    : await derivePoolPda(marketPda);

  const poolInfo = await connection.getAccountInfo(poolPda, 'confirmed');
  const pool = poolInfo ? decodePoolAccount(poolInfo.data) : null;
  if (!pool) throw new Error('Liquidity pool not found on-chain for this market.');

  const yesMint = new PublicKey(params.market.yesMint);
  const noMint = new PublicKey(params.market.noMint);
  const collateralMint = new PublicKey(params.market.collateralMint);
  const collateralTokenProgram = await getCollateralTokenProgramId(connection, collateralMint);

  const userCollateral = await deriveAta(user, collateralTokenProgram, collateralMint);
  const userYes = await deriveAta(user, splProgram, yesMint);
  const userNo = await deriveAta(user, splProgram, noMint);

  const isYesToNo = params.side === 'yes';

  const swapIx = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: user, isSigner: true, isWritable: true },
      { pubkey: marketPda, isSigner: false, isWritable: false },
      { pubkey: poolPda, isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.yesReserve), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.noReserve), isSigner: false, isWritable: true },
      { pubkey: userYes, isSigner: false, isWritable: true },
      { pubkey: userNo, isSigner: false, isWritable: true },
      { pubkey: yesMint, isSigner: false, isWritable: true },
      { pubkey: noMint, isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.collateralReserve), isSigner: false, isWritable: false },
      { pubkey: splProgram, isSigner: false, isWritable: false },
    ],
    data: concatBytes([
      new Uint8Array(DISC.swap),
      encodeU64LE(BigInt(params.swapKRaw)),
      encodeU64LE(BigInt(Math.floor(params.mergedPairsRaw * 0.98))),
      encodeU8(isYesToNo ? 1 : 0),
    ]) as unknown as Buffer,
  });

  const sellIx = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: user, isSigner: true, isWritable: true },
      { pubkey: marketPda, isSigner: false, isWritable: false },
      { pubkey: poolPda, isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.collateralReserve), isSigner: false, isWritable: true },
      { pubkey: yesMint, isSigner: false, isWritable: true },
      { pubkey: noMint, isSigner: false, isWritable: true },
      { pubkey: userCollateral, isSigner: false, isWritable: true },
      { pubkey: userYes, isSigner: false, isWritable: true },
      { pubkey: userNo, isSigner: false, isWritable: true },
      { pubkey: collateralMint, isSigner: false, isWritable: false },
      { pubkey: splProgram, isSigner: false, isWritable: false },
      { pubkey: collateralTokenProgram, isSigner: false, isWritable: false },
    ],
    data: concatBytes([
      new Uint8Array(DISC.sell_outcome_tokens),
      encodeU64LE(BigInt(params.mergedPairsRaw)),
    ]) as unknown as Buffer,
  });

  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: user });
  tx.add(
    buildCreateIdempotentAtaIx(user, userCollateral, user, collateralMint, collateralTokenProgram),
    buildCreateIdempotentAtaIx(user, userYes, user, yesMint, splProgram),
    buildCreateIdempotentAtaIx(user, userNo, user, noMint, splProgram),
    swapIx,
    sellIx
  );

  return await signAndSendWithProvider(params.providerName, connection, tx);
}

export async function executePmAmmResolveTx(params: {
  providerName: WalletProviderName;
  authorityPubkeyStr: string;
  marketPdaStr: string;
  winningOutcome: boolean;
}): Promise<string> {
  const connection = new Connection(DEVNET_RPC_URL, 'confirmed');
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const authority = new PublicKey(params.authorityPubkeyStr);
  const marketPda = new PublicKey(params.marketPdaStr);

  const ix = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: authority, isSigner: true, isWritable: false },
      { pubkey: marketPda, isSigner: false, isWritable: true },
    ],
    data: concatBytes([
      new Uint8Array(DISC.resolve_market),
      encodeU8(params.winningOutcome ? 1 : 0),
    ]) as unknown as Buffer,
  });

  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: authority }).add(ix);
  return await signAndSendWithProvider(params.providerName, connection, tx);
}

export async function executePmAmmRedeemTx(params: {
  providerName: WalletProviderName;
  userPubkeyStr: string;
  market: PredictionMarket;
}): Promise<string> {
  const connection = new Connection(DEVNET_RPC_URL, 'confirmed');
  const programId = new PublicKey(PM_AMM_PROGRAM_ID);
  const splProgram = new PublicKey(SPL_TOKEN_PROGRAM_ID);
  const user = new PublicKey(params.userPubkeyStr);
  const marketPda = new PublicKey(params.market.marketPda);
  const poolPda = params.market.poolPda
    ? new PublicKey(params.market.poolPda)
    : await derivePoolPda(marketPda);

  const poolInfo = await connection.getAccountInfo(poolPda, 'confirmed');
  const pool = poolInfo ? decodePoolAccount(poolInfo.data) : null;
  if (!pool) throw new Error('Liquidity pool not found on-chain for redemption.');

  const yesMint = new PublicKey(params.market.yesMint);
  const noMint = new PublicKey(params.market.noMint);
  const collateralMint = new PublicKey(params.market.collateralMint);
  const collateralTokenProgram = await getCollateralTokenProgramId(connection, collateralMint);

  const userYes = await deriveAta(user, splProgram, yesMint);
  const userNo = await deriveAta(user, splProgram, noMint);
  const userCollateral = await deriveAta(user, collateralTokenProgram, collateralMint);

  const ix = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: user, isSigner: true, isWritable: true },
      { pubkey: marketPda, isSigner: false, isWritable: false },
      { pubkey: poolPda, isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.collateralReserve), isSigner: false, isWritable: true },
      { pubkey: new PublicKey(pool.yesReserve), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(pool.noReserve), isSigner: false, isWritable: false },
      { pubkey: yesMint, isSigner: false, isWritable: true },
      { pubkey: noMint, isSigner: false, isWritable: true },
      { pubkey: userYes, isSigner: false, isWritable: true },
      { pubkey: userNo, isSigner: false, isWritable: true },
      { pubkey: userCollateral, isSigner: false, isWritable: true },
      { pubkey: collateralMint, isSigner: false, isWritable: false },
      { pubkey: splProgram, isSigner: false, isWritable: false },
      { pubkey: collateralTokenProgram, isSigner: false, isWritable: false },
    ],
    data: new Uint8Array(DISC.redeem) as unknown as Buffer,
  });

  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  const tx = new Transaction({ recentBlockhash: blockhash, feePayer: user });
  tx.add(
    buildCreateIdempotentAtaIx(user, userCollateral, user, collateralMint, collateralTokenProgram),
    ix
  );

  return await signAndSendWithProvider(params.providerName, connection, tx);
}
