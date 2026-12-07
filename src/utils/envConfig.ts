import { DEFAULT_APP_FEE_BPS, MAX_APP_FEE_BPS } from './escrowLogic';

export type SolanaAdapterMode = 'simulated' | 'devnet';

export interface EnvVariableDescriptor {
  key: string;
  tier: 'required_production' | 'optional_demo';
  configured: boolean;
  description: string;
  note?: string;
}

export interface PublicRuntimeConfig {
  appName: 'Veri-Fi';
  cluster: 'devnet';
  demoMode: boolean;
  demoModeExplicit: boolean;
  solanaAdapterMode: SolanaAdapterMode;
  mainnetBlocked: boolean;
  appFeeBps: number;
  services: {
    solanaRpc: {
      configured: boolean;
      url: string | null;
      reason?: string;
    };
    escrowProgram: {
      configured: boolean;
      programId: string | null;
      treasuryPubkey: string | null;
      reason?: string;
    };
    pmAmm: {
      configured: boolean;
      programId: string | null;
      usdcMint: string | null;
      usdgMint: string | null;
      reason?: string;
    };
    sportsData: {
      configured: boolean;
      mode: 'live_api' | 'demo_sample';
      reason?: string;
    };
    geminiAi: {
      configured: boolean;
      mode: 'live_gemini' | 'demo_offline' | 'unconfigured';
      reason?: string;
    };
  };
  notices: string[];
  envChecklist: EnvVariableDescriptor[];
}

export interface ResolvedVeriFiEnvConfig {
  publicConfig: PublicRuntimeConfig;
  secrets: {
    geminiApiKey: string | null;
    sportsDataApiKey: string | null;
    sportsDataApiUrl: string | null;
    adminUsername: string;
    adminPassword: string;
    appUrl: string | null;
  };
}

const BASE58_PUBKEY_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isValidSolanaBase58Address(value: string | undefined | null): value is string {
  if (!value) return false;
  return BASE58_PUBKEY_REGEX.test(value.trim());
}

export function sanitizeOptionalEnv(value: string | undefined | null, placeholders: string[] = []): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (placeholders.includes(trimmed)) return null;
  return trimmed;
}

export function validateDevnetRpcUrl(rawUrl: string | null): {
  configured: boolean;
  url: string | null;
  mainnetBlocked: boolean;
  reason?: string;
} {
  if (!rawUrl) {
    return {
      configured: false,
      url: null,
      mainnetBlocked: false,
      reason: 'SOLANA_RPC_URL is not configured. Using Simulated Solana Adapter.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      configured: false,
      url: null,
      mainnetBlocked: false,
      reason: 'SOLANA_RPC_URL is not a valid HTTP/HTTPS URL. Using Simulated Solana Adapter.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      configured: false,
      url: null,
      mainnetBlocked: false,
      reason: 'SOLANA_RPC_URL must use https:// or http://. Using Simulated Solana Adapter.',
    };
  }

  const normalized = rawUrl.toLowerCase();
  if (normalized.includes('mainnet')) {
    return {
      configured: false,
      url: null,
      mainnetBlocked: true,
      reason:
        'Mainnet RPC URLs are blocked. Veri-Fi only permits Solana Devnet (or local test validator) and never silently switches to mainnet.',
    };
  }

  return {
    configured: true,
    url: rawUrl,
    mainnetBlocked: false,
  };
}

export function resolveVeriFiEnvConfig(
  env: Record<string, string | undefined>
): ResolvedVeriFiEnvConfig {
  const demoFlagRaw = env.DEMO_MODE?.trim().toLowerCase();
  const demoModeExplicit = demoFlagRaw === 'true' || demoFlagRaw === 'false';

  const rawRpc = sanitizeOptionalEnv(env.SOLANA_RPC_URL);
  const rpcCheck = validateDevnetRpcUrl(rawRpc);

  const rawProgramId = sanitizeOptionalEnv(env.SOLANA_PROGRAM_ID);
  const rawTreasury = sanitizeOptionalEnv(env.VERIFI_TREASURY_PUBKEY);
  const validProgramId = isValidSolanaBase58Address(rawProgramId) ? rawProgramId.trim() : null;
  const validTreasury = isValidSolanaBase58Address(rawTreasury) ? rawTreasury.trim() : null;

  const escrowConfigured = rpcCheck.configured && Boolean(validProgramId);
  let escrowReason: string | undefined;
  if (!rpcCheck.configured) {
    escrowReason = rpcCheck.reason;
  } else if (!rawProgramId) {
    escrowReason = 'SOLANA_PROGRAM_ID is not configured. Using Simulated Escrow Adapter.';
  } else if (!validProgramId) {
    escrowReason = 'SOLANA_PROGRAM_ID is not a valid Base58 address. Using Simulated Escrow Adapter.';
  } else if (!validTreasury) {
    escrowReason =
      'VERIFI_TREASURY_PUBKEY is unconfigured; simulated treasury routing will be used for Demo Sandbox withdrawals.';
  }

  const rawPmAmmId = sanitizeOptionalEnv(env.SOLANA_PM_AMM_PROGRAM_ID);
  const rawUsdcMint = sanitizeOptionalEnv(env.SOLANA_DEVNET_USDC_MINT);
  const rawUsdgMint = sanitizeOptionalEnv(env.SOLANA_DEVNET_USDG_MINT);
  const validPmAmmId = isValidSolanaBase58Address(rawPmAmmId) ? rawPmAmmId.trim() : null;
  const validUsdcMint = isValidSolanaBase58Address(rawUsdcMint) ? rawUsdcMint.trim() : null;
  const validUsdgMint = isValidSolanaBase58Address(rawUsdgMint) ? rawUsdgMint.trim() : null;

  const pmAmmConfigured = rpcCheck.configured && Boolean(validPmAmmId) && Boolean(validUsdcMint);
  let pmAmmReason: string | undefined;
  if (!pmAmmConfigured) {
    if (!rpcCheck.configured) {
      pmAmmReason = 'pm-AMM Devnet sync disabled because SOLANA_RPC_URL is not configured. Showing DEMO prediction markets.';
    } else if (!validPmAmmId || !validUsdcMint) {
      pmAmmReason =
        'SOLANA_PM_AMM_PROGRAM_ID or SOLANA_DEVNET_USDC_MINT is not configured. Using Simulated Gaussian pm-AMM DEMO markets.';
    }
  }

  const solanaAdapterMode: SolanaAdapterMode = escrowConfigured ? 'devnet' : 'simulated';
  const demoMode =
    demoFlagRaw === 'true' ? true : demoFlagRaw === 'false' ? solanaAdapterMode === 'simulated' : true;

  const parsedFeeBps = Number(env.APP_FEE_BPS ?? DEFAULT_APP_FEE_BPS);
  const appFeeBps =
    Number.isInteger(parsedFeeBps) && parsedFeeBps >= 0 && parsedFeeBps <= MAX_APP_FEE_BPS
      ? parsedFeeBps
      : DEFAULT_APP_FEE_BPS;

  const geminiApiKey = sanitizeOptionalEnv(env.GEMINI_API_KEY, ['MY_GEMINI_API_KEY']);
  const sportsDataApiKey = sanitizeOptionalEnv(env.SPORTS_DATA_API_KEY);
  const sportsDataApiUrl = sanitizeOptionalEnv(env.SPORTS_DATA_API_URL);
  const appUrl = sanitizeOptionalEnv(env.APP_URL, ['MY_APP_URL']);

  const geminiMode = geminiApiKey
    ? 'live_gemini'
    : demoMode
    ? 'demo_offline'
    : 'unconfigured';

  const notices: string[] = [];
  if (rpcCheck.mainnetBlocked && rpcCheck.reason) {
    notices.push(rpcCheck.reason);
  }
  if (solanaAdapterMode === 'simulated') {
    notices.push(
      'Simulated Solana Adapter is active (SOLANA_RPC_URL or SOLANA_PROGRAM_ID is unconfigured). Balances and transactions are labeled DEMO / SIMULATED and never claimed as confirmed Devnet txs.'
    );
  }
  if (!pmAmmConfigured) {
    notices.push(
      'PREDICT pm-AMM Devnet integration is unconfigured — prediction markets are running on the Simulated Gaussian pm-AMM in DEMO MODE.'
    );
  }
  if (!sportsDataApiKey) {
    notices.push(
      'SPORTS_DATA_API_KEY is not configured — Sports section displays clearly labeled sample fixtures.'
    );
  }
  if (!geminiApiKey) {
    notices.push(
      'GEMINI_API_KEY is not configured — VeriBot runs in DEMO / Offline Assistant mode.'
    );
  }

  const envChecklist: EnvVariableDescriptor[] = [
    {
      key: 'DEMO_MODE',
      tier: 'optional_demo',
      configured: Boolean(demoFlagRaw),
      description: 'Enables DEMO MODE with simulated Solana balances, sample markets, and offline fallbacks.',
      note: demoMode ? 'Active (true)' : 'Disabled (false)',
    },
    {
      key: 'SPORTS_DATA_API_KEY',
      tier: 'optional_demo',
      configured: Boolean(sportsDataApiKey),
      description: 'Optional external sports feed key. Uses clearly labeled sample fixtures when omitted.',
    },
    {
      key: 'SOLANA_PM_AMM_PROGRAM_ID',
      tier: 'optional_demo',
      configured: Boolean(validPmAmmId),
      description: 'Optional PREDICT pm-AMM Devnet program ID for live prediction market pools.',
    },
    {
      key: 'SOLANA_DEVNET_USDC_MINT',
      tier: 'optional_demo',
      configured: Boolean(validUsdcMint),
      description: 'Optional Devnet USDC SPL mint for live pm-AMM collateral.',
    },
    {
      key: 'SOLANA_DEVNET_USDG_MINT',
      tier: 'optional_demo',
      configured: Boolean(validUsdgMint),
      description: 'Optional Devnet USDG Token-2022 mint for live pm-AMM collateral.',
    },
    {
      key: 'APP_FEE_BPS',
      tier: 'optional_demo',
      configured: Boolean(env.APP_FEE_BPS),
      description: 'App withdrawal fee in basis points (defaults to 200 = 2.00%).',
    },
    {
      key: 'SOLANA_RPC_URL',
      tier: 'required_production',
      configured: rpcCheck.configured,
      description: 'Solana Devnet RPC endpoint (required for live Devnet reads & confirmations; mainnet blocked).',
      note: rpcCheck.reason,
    },
    {
      key: 'SOLANA_PROGRAM_ID',
      tier: 'required_production',
      configured: Boolean(validProgramId),
      description: 'Deployed Veri-Fi Escrow Anchor Program ID on Solana Devnet (required for live escrow).',
    },
    {
      key: 'VERIFI_TREASURY_PUBKEY',
      tier: 'required_production',
      configured: Boolean(validTreasury),
      description: 'Admin Treasury Solana Devnet wallet address for live 2% App Fee routing.',
    },
    {
      key: 'GEMINI_API_KEY',
      tier: 'required_production',
      configured: Boolean(geminiApiKey),
      description: 'Server-side Gemini API key for live VeriBot AI responses.',
    },
    {
      key: 'APP_URL',
      tier: 'required_production',
      configured: Boolean(appUrl),
      description: 'Public canonical deployment URL.',
    },
  ];

  return {
    publicConfig: {
      appName: 'Veri-Fi',
      cluster: 'devnet',
      demoMode,
      demoModeExplicit,
      solanaAdapterMode,
      mainnetBlocked: rpcCheck.mainnetBlocked,
      appFeeBps,
      services: {
        solanaRpc: {
          configured: rpcCheck.configured,
          url: rpcCheck.url,
          reason: rpcCheck.reason,
        },
        escrowProgram: {
          configured: escrowConfigured,
          programId: validProgramId,
          treasuryPubkey: validTreasury,
          reason: escrowReason,
        },
        pmAmm: {
          configured: pmAmmConfigured,
          programId: validPmAmmId,
          usdcMint: validUsdcMint,
          usdgMint: validUsdgMint,
          reason: pmAmmReason,
        },
        sportsData: {
          configured: Boolean(sportsDataApiKey),
          mode: sportsDataApiKey ? 'live_api' : 'demo_sample',
          reason: sportsDataApiKey
            ? undefined
            : 'SPORTS_DATA_API_KEY not configured — displaying labeled DEMO sample sports fixtures.',
        },
        geminiAi: {
          configured: Boolean(geminiApiKey),
          mode: geminiMode,
          reason: geminiApiKey
            ? undefined
            : demoMode
            ? 'GEMINI_API_KEY not configured — VeriBot operates in DEMO / Offline Assistant mode.'
            : 'GEMINI_API_KEY is required on the server to enable VeriBot AI.',
        },
      },
      notices,
      envChecklist,
    },
    secrets: {
      geminiApiKey,
      sportsDataApiKey,
      sportsDataApiUrl,
      adminUsername: sanitizeOptionalEnv(env.ADMIN_USERNAME) || 'ADMIN01',
      adminPassword: sanitizeOptionalEnv(env.ADMIN_PASSWORD) || '1234567890',
      appUrl,
    },
  };
}
