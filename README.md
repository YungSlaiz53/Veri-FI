# Veri-Fi — Bet. Chat. Win.

<p align="center">
  <img src="src/assets/images/verifi_logo_mark_1795017981359.jpg" alt="Veri-Fi Logo" width="84" />
</p>

**Veri-Fi is a Solana-powered social prediction and peer-to-peer challenge platform where people can challenge friends, predict outcomes, compete, socialize, and win securely.**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)
![TypeScript](https://img.shields.io/badge/TypeScript-5%2F7-3178C6?logo=typescript&logoColor=fff)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=fff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=fff)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=fff)
![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?logo=firebase&logoColor=000)
![Solana](https://img.shields.io/badge/Solana-Web3.js_%2F_Devnet-9945FF?logo=solana&logoColor=fff)
![Anchor](https://img.shields.io/badge/Anchor-0.30.1-14F195)
![Rust](https://img.shields.io/badge/Rust-Smart_Contract-000000?logo=rust&logoColor=fff)
![Gemini](https://img.shields.io/badge/Google_Gemini-VeriBot_AI-4285F4?logo=googlegemini&logoColor=fff)

<p align="center">
  <img src="src/assets/images/hero_verifi_arena_1795017982464.jpg" alt="Veri-Fi Platform Artwork" width="760" />
</p>

> **Project Status:** Active development / hackathon-stage build. Veri-Fi ships with an out-of-the-box **Demo Mode** (`DEMO_MODE="true"`) using simulated balances and sample markets alongside optional **Solana Devnet** and **Firebase** integrations. No Mainnet deployment or third-party security audit has been performed.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
  - [Feature Implementation Matrix](#feature-implementation-matrix)
- [How It Works](#how-it-works)
- [What Makes Veri-Fi Different](#what-makes-veri-fi-different)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Demo Mode and Solana Devnet](#demo-mode-and-solana-devnet)
- [Smart Contracts](#smart-contracts)
- [Testing](#testing)
- [Security](#security)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Disclaimer](#disclaimer)
- [License](#license)

---

## Project Overview

Prediction platforms typically force users to choose between impersonal order-book trading and informal group chats with no way to track accuracy or settle friendly wagers cleanly. **Veri-Fi** bridges that gap inside a single web application by uniting two complementary experiences:

1. **Challenge Someone (P2P Challenge Arena):** Direct 1-on-1 competitions between friends or open-lobby participants with explicit rules, evidence submission, dispute handling, and Solana Anchor PDA escrow architecture.
2. **CrowdCall (Social Prediction Markets):** Social forecasting paired with binary YES/NO markets where predictors submit independent calls and confidence levels *before* community sentiment is revealed, then compare their stance against crowd consensus and Gaussian pm-AMM pricing.

Both workflows live side by side with real-time social profiles, direct messaging, reputation leaderboards, verification audit trails, and an AI rules/market assistant (**VeriBot**).

---

## Key Features

- **Peer-to-Peer Challenges (`Challenge Someone`):** Create open or direct friend-invited challenges across active categories (`Sports`, `Location`, `Truth or Dare`, `Movie Predictions`, `Chess & Games`, `Coding`, `Skill`, `Fitness`, `General Knowledge`, and `Custom`). `Casino` and `Poker` remain strictly disabled (`Coming Soon`) across the UI, Express API, Firestore security rules, and Anchor smart contract.
- **CrowdCall Social Prediction Markets:** Make binary `YES` / `NO` forecasts paired with integer confidence scores (`50%–99%`) and optional written rationales (`<= 500` chars).
- **Call First, Reveal Later:** Consensus percentages (`YES %`, `NO %`, average confidence, and peer rationales) stay hidden until the viewer locks their own timestamped original prediction (or until the market resolves). Original calls (`originalSide`, `originalConfidence`, `createdAt`) remain immutable, while optional stance updates are recorded separately as versioned entries.
- **Prediction Groups:** Create and join **Public** open groups or **Private** invite-code-protected groups to share group-scoped CrowdCalls.
- **Market Discovery & Gaussian pm-AMM:** Browse, filter, create, and trade binary `YES` / `NO` prediction markets backed by Gaussian predictive market AMM (`pm-AMM`) math (`src/utils/pmAmmMath.ts`, `src/lib/pmAmm.ts`), including optional dynamic liquidity decay ($L_t = L_0 \sqrt{(T - t)/T}$).
- **Social Interactions & Messaging:** Follow predictors, manage privacy/blocking, share interactive Challenge Invite and CrowdCall Prediction Cards in 1-to-1 Direct Chats, and optionally connect **Gmail** via Google OAuth (`src/lib/gmail.ts`, `src/components/MessagesView.tsx`) to view inbox threads and send challenge/market invites after explicit confirmation.
- **User Profiles & Separate Leaderboards:** Five dedicated leaderboard views (`Best Prediction Accuracy`, `Best Sports Predictors`, `Best Market Analysts`, `Most Successful Challenge Participants`, and `Community Contributors`) strictly separate CrowdCall forecasting accuracy from Challenge Arena win/loss records.
- **Two-Wallet Financial Center & Portfolio:** Separates the in-app **Veri-Fi App Wallet** ledger (`Available`, `Locked`, `Pending`, internal zero-fee transfers, and a transparent `2%` App Fee on withdrawals) from self-custody external Solana wallets (**Phantom** / **Solflare** Devnet connections, Ed25519 signature verification, SOL/USDC/USDG balance checks, and winning share redemptions).
- **VeriBot AI Assistant:** Context-aware drawer (`src/components/VeriBotDrawer.tsx` -> `POST /api/veribot`) powered server-side by `@google/genai` (`gemini-4-hydrogen`) when `GEMINI_API_KEY` is configured, with a deterministic offline demo fallback when no key is set.
- **Market Verification & Dispute Center:** Every prediction market publishes closing timestamps, resolution rules, an authoritative evidence URL, and a disclosed `authorityPubkey`. Users can file evidence-backed disputes, and finalized outcomes lock permanently in `market_audit_logs` and Firestore rules.
- **Admin Governance Console:** Protected operations console for dispute triage, comment abuse moderation, approved resolution source management, user suspension, sports/movie content publishing, App Fee (`0–500` bps) configuration, environment inspection, and immutable admin audit logs—without the ability to silently overwrite resolved market outcomes or withdraw locked escrow vaults.

### Feature Implementation Matrix

| Feature Area | Current Status | Notes |
| --- | --- | --- |
| **Gaussian pm-AMM Math & Quoting** | Implemented (`src/utils/pmAmmMath.ts`) | Verified with `node:test` unit suite (`pmAmmMath.test.ts`). |
| **CrowdCall ("Call First, Reveal Later") & Groups** | Implemented (`server.ts`, `src/components/CrowdCallView.tsx`, `src/utils/crowdCallLogic.ts`) | Server-enforced endpoints persist locally to `.verifi-crowdcall.json` and integrate with UI state; verified by `crowdCallLogic.test.ts`. |
| **P2P Challenge Lifecycle & Ledger Math** | Implemented (`src/utils/escrowLogic.ts`, `src/components/ChallengeArenaView.tsx`) | State machine, 2% App Fee math, and category guards verified by `escrowLogic.test.ts`. |
| **Authentication (Gmail+Password, Google Sign-In, Admin Login)** | Implemented (`src/components/AuthModal.tsx`, `src/utils/localAuthStore.ts`, `src/lib/firebase.ts`) | Uses Firebase Auth when configured; falls back automatically to scrypt-hashed `/api/auth/local/*` accounts if Email/Password is disabled in Firebase Console. |
| **Gmail Inbox & Invite Composer** | Implemented (Client-Side Google OAuth) | Uses `src/lib/gmail.ts` with in-memory OAuth token storage and pre-send confirmation modal. |
| **Simulated Solana Adapter (`DEMO_MODE`)** | Active by Default (`src/utils/simulatedSolanaAdapter.ts`) | Runs when `SOLANA_RPC_URL`, `SOLANA_PROGRAM_ID`, or `SOLANA_PM_AMM_PROGRAM_ID` are omitted; labels funds `DEMO SOL` / `DEMO USDC` and `SIMULATED`. |
| **Solana Devnet RPC, Wallet & pm-AMM Client** | Partially Implemented / Environment-Gated (`src/lib/solana.ts`, `src/lib/pmAmm.ts`) | Requires external Phantom/Solflare wallet extensions, `SOLANA_RPC_URL`, deployed Devnet program IDs, and Devnet USDC/USDG mints to execute live Devnet txs. |
| **Anchor Escrow Program (`verifi_escrow`)** | Source Implemented (`anchor/programs/verifi_escrow/src/lib.rs`) | Rust program and Anchor test script exist in `anchor/`; Devnet deployment is **not verified** in this repository and requires Anchor CLI build/deploy. |
| **External Sports Feed (`SPORTS_DATA_API_KEY`)** | Optional / Demo Sample Fallback (`server.ts`) | Serves `DEMO_SPORTS_FIXTURES` labeled as sample data when API credentials are unset. |
| **VeriBot AI (`GEMINI_API_KEY`)** | Implemented + Offline Demo Fallback (`server.ts`) | Calls `@google/genai` (`gemini-4-hydrogen`) when `GEMINI_API_KEY` is provided; otherwise uses `generateDemoVeriBotReply`. |
| **Casino & Poker Categories** | Intentionally Disabled (`Coming Soon`) | Blocked across UI, `/api/casino*`, `/api/poker*`, `firestore.rules`, and `lib.rs` (`category_code <= 4`). |

---

## How It Works

1. **Creating or Accepting a Challenge:** A user launches a challenge in `Challenge Someone` with title, category, rules, verification method, stake in SOL, optional deadline, and optional friend invite. An opponent reviews the rules and accepts; in **Demo Mode** stakes lock in the simulated ledger, while in **Live Devnet Mode** stakes are structured to lock inside the Challenge Vault PDA.
2. **Creating or Joining a Prediction Market:** Market creators define a binary question, category, closing timestamp, resolution rules, approved evidence source, dispute window, and initial Gaussian pm-AMM liquidity (`DEMO USDC` in Demo Mode or Circle Devnet `USDC`/`USDG` when Devnet pm-AMM env vars are configured). Traders buy or sell `YES`/`NO` shares against the pm-AMM curve.
3. **Submitting an Independent CrowdCall Prediction:** On the **CrowdCall** tab, users select `YES` or `NO`, set a confidence level (`50%–99%`), choose `Public` or `Prediction Group Only` visibility, optionally attach a rationale, and lock their server-timestamped prediction.
4. **Revealing and Comparing Crowd Consensus:** Immediately after submitting an original call (or after market resolution), the UI unlocks the market's CrowdCall consensus breakdown (`YES %`, `NO %`, average confidence, individual rationales) side by side with the pm-AMM's implied probability. Users can append separate versioned stance updates while preserving their immutable original call for accuracy grading.
5. **Resolving Outcomes:** After a market's closing timestamp, the disclosed `authorityPubkey` resolves the market with evidence notes/URL (`resolve_market` when on-chain), or participants file disputes in the Verification Center within the configured dispute window. For P2P challenges, participants submit evidence (text, image, or geolocation) and settle or escalate disputes.
6. **Handling Eligible Blockchain Settlements:**
   - **Simulated (`DEMO_MODE=true`):** Simulated payouts, redemptions, and `sim_*` identifiers are updated in the app state and tagged `SIMULATED` / `DEMO`—never represented as confirmed blockchain transactions.
   - **Solana Devnet (when configured):** External wallet signatures (`Phantom` / `Solflare`), on-chain `redeem` / `resolve_market` transactions, and App Wallet deposit signatures are verified via `Connection.getParsedTransaction` on Devnet and linked to Solana Explorer (`?cluster=devnet`).

---

## What Makes Veri-Fi Different

- **Two Complementary Modes in One Social Graph:** Direct 1-on-1 wagers (`Challenge Someone`) satisfy friendly rivalries and custom side-bets, while `CrowdCall` captures broad public forecasting—and both share profiles, messaging, and notifications without contaminating each other's reputation metrics.
- **Anti-Herd Anchoring via Call First, Reveal Later:** Most prediction interfaces show live odds or crowd sentiment first, biasing users before they think independently. Veri-Fi hides community CrowdCall consensus until the user locks their own immutable, timestamped call, enabling fairer accuracy calibration and post-hoc comparison against pm-AMM market odds.
- **Outcome Integrity Controls:** Resolved markets cannot be silently edited by admins in Firestore (`existing().resolved == false`), and all governance actions write to append-only audit collections.

---

## Technology Stack

Verified directly from `package.json`, `anchor/`, and server/client source files:

- **Frontend:** React `19`, TypeScript, Vite `8`, Tailwind CSS `v4` (`@tailwindcss/vite`), `lucide-react`, `motion`
- **Backend API:** Node.js, Express `4`, `tsx` (development server), `zod` (request validation), `dotenv`
- **Authentication, Database & Storage:** Firebase SDK `13` (Firebase Authentication, Cloud Firestore, Firebase Storage), Google Workspace Gmail REST API (client-side OAuth)
- **Blockchain & Cryptography:** `@solana/web3.js` `v3`, `tweetnacl` (Ed25519 signature verification), `bs58`, Rust + Anchor Framework `0.30.1` (`anchor/programs/verifi_escrow`)
- **AI Integration:** `@google/genai` (`gemini-4-hydrogen` server-side integration for VeriBot)
- **Testing & Linting:** Node built-in test runner (`node:test` via `tsx --test`), TypeScript compiler (`tsc --noEmit`), ESLint + `@firebase/eslint-plugin-security-rules`

---

## Architecture

Veri-Fi runs as a single full-stack TypeScript application (`server.ts`) that serves the Express `/api/*` backend and mounts Vite middleware in development (or serves `dist/` static assets in production):

```mermaid
flowchart TB
    User["Browser Client (React 19 + Vite + Tailwind)"]
    Wallets["Phantom / Solflare Extension"]
    Express["Express API Server (server.ts)"]
    EnvGuard["Env & Mode Resolver (DEMO_MODE / Devnet)"]
    LocalStores["Local Stores (scrypt Auth & CrowdCall JSON)"]
    Firebase["Firebase (Auth, Firestore, Storage)"]
    Gemini["Google Gemini API (@google/genai)"]
    Gmail["Google Gmail API (Client OAuth)"]
    SolanaRPC["Solana Devnet RPC"]
    Anchor["Anchor Escrow Program (anchor/programs/verifi_escrow)"]
    PmAmm["PREDICT pm-AMM Program (Optional Devnet)"]

    User <-->|"REST /api/*"| Express
    User <-->|"Sign Messages & Txs"| Wallets
    User <-->|"Auth, Realtime Data, Media"| Firebase
    User <-->|"In-Memory OAuth Token"| Gmail

    Express --> EnvGuard
    Express --> LocalStores
    Express -->|"VeriBot (/api/veribot)"| Gemini
    Express -->|"Verify Devnet Txs & Fetch Markets"| SolanaRPC
    Wallets -->|"Submit Signed Devnet Txs"| SolanaRPC
    SolanaRPC --- Anchor
    SolanaRPC --- PmAmm
```

### Component Responsibilities

- **Frontend (`src/`):** State orchestration (`src/lib/store.tsx`), pure math/validation modules (`src/utils/*`), UI views (`src/components/*`), and wallet/Firebase/Gmail client wrappers (`src/lib/*`).
- **Backend API (`server.ts`):** Rate-limited routes for health/runtime status (`/api/health`, `/api/config/status`), category enforcement (`/api/categories/status`, HTTP 403 block on `/api/casino*` & `/api/poker*`), admin auth (`/api/admin/login`), local Gmail+password auth fallback (`/api/auth/local/register`, `/api/auth/local/login`), Solana Devnet verification & PDA helpers (`/api/solana/*`), pm-AMM indexing/tx verification (`/api/markets/*`), optional sports feed (`/api/sports/fixtures`), financial math validation (`/api/finance/*`), CrowdCall endpoints (`/api/crowdcall/*`), and VeriBot (`/api/veribot`).
- **Firebase (`firebase.ts`, `firestore.rules`, `storage.rules`):** Handles Google/Email Auth, Firestore persistence with strict schema/role/immutability rules, and media storage limits (`<= 10 MB` evidence/chat media, `<= 5 MB` avatars).
- **Solana & Anchor (`anchor/`, `src/lib/solana.ts`, `src/lib/pmAmm.ts`):** `verifi_escrow` manages peer-to-peer SOL challenge vaults via PDAs, while `pmAmm.ts` encodes/decodes Borsh instructions and accounts for a Devnet Gaussian pm-AMM program when configured.

---

## Project Structure

```text
.
├── anchor/
│   ├── Anchor.toml                         # Anchor 0.30.1 workspace & Devnet/Localnet config
│   ├── Cargo.toml                          # Rust workspace configuration
│   ├── programs/verifi_escrow/
│   │   ├── Cargo.toml
│   │   └── src/lib.rs                      # Anchor P2P challenge escrow smart contract
│   └── tests/verifi_escrow.ts              # Anchor integration test script
├── docs/
│   └── DEPLOYMENT_AND_DEVNET.md            # Devnet, Anchor deployment, & Two-Wallet guide
├── src/
│   ├── assets/images/                      # Veri-Fi logo and category/hero artwork
│   ├── components/                         # 32 React UI views, modals, & VeriBot drawer
│   ├── lib/
│   │   ├── firebase.ts                     # Firebase App, Auth, Firestore, & Storage setup
│   │   ├── gmail.ts                        # Client-side Gmail OAuth API helper
│   │   ├── pmAmm.ts                        # Solana Devnet pm-AMM Borsh client & reader
│   │   ├── seedData.ts                     # Demo challenges, users, & sample sports fixtures
│   │   ├── solana.ts                       # Phantom/Solflare wallet, Ed25519 & Explorer utils
│   │   └── store.tsx                       # Global VeriFiProvider context & state lifecycle
│   ├── types/verifi.ts                     # Shared TypeScript domain interfaces
│   ├── utils/
│   │   ├── authConfig.ts                   # Gmail/location/referral validation helpers
│   │   ├── crowdCallLogic.ts               # Call-First-Reveal-Later & group access logic
│   │   ├── envConfig.ts                    # Environment validation & mainnet blocker
│   │   ├── escrowLogic.ts                  # Challenge states, 2% App Fee & transfer guards
│   │   ├── gmailHelpers.ts                 # RFC 2822 raw email & header sanitization
│   │   ├── localAuthStore.ts               # Scrypt-hashed local account fallback store
│   │   ├── pmAmmMath.ts                    # Gaussian CDF/InvCDF & pm-AMM swap/decay math
│   │   ├── reputationMath.ts               # Separate CrowdCall accuracy & leaderboard ranking
│   │   ├── simulatedSolanaAdapter.ts       # Offline-safe DEMO markets, trades & PDA mocks
│   │   └── *.test.ts                       # Node test suite covering pure utils
│   ├── App.tsx                             # Root auth/shell router
│   └── main.tsx                            # React entrypoint
├── .env.example                            # Template for demo & Devnet env variables
├── firebase-applet-config.json             # Firebase project client config
├── firebase-blueprint.json                 # Entity & Firestore collection schemas
├── firestore.rules                         # Firestore security & immutability rules
├── firestore.rules.test.ts                 # Automated assertions on firestore.rules
├── storage.rules                           # Firebase Storage upload rules
├── security_spec.md                        # Firestore security invariants & threat model
├── server.ts                               # Express API + Vite dev/prod server (port 3000)
├── package.json                            # Scripts and dependencies
├── tsconfig.json                           # TypeScript configuration
└── vite.config.ts                          # Vite + Tailwind v4 configuration
```

---

## Getting Started

### Prerequisites

- **Node.js** (`v20+` or `v22+` recommended) and **npm**
- *(Optional for live smart contracts)* **Rust**, **Solana CLI (`>= 1.18`)**, and **Anchor CLI (`0.30.1`)**
- *(Optional for live Devnet wallet actions)* **Phantom** or **Solflare** browser extension switched to **Solana Devnet**

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd <repository-folder>
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env`. You can leave optional keys empty to start immediately in **Demo Mode**:

```bash
cp .env.example .env
```

### 4. Start the Development Server

```bash
npm run dev
```

This launches `tsx server.ts` on **port 3000**, serving both the Express `/api/*` routes and the Vite React SPA.

### 5. Open the Local Application

Visit:

```text
http://localhost:3000
```

### Production Build & Start

```bash
npm run build
npm start
```

---

## Environment Variables

All environment variables are defined in `.env.example`. Veri-Fi strictly separates **optional demo variables** from **live Devnet / production variables** and never requires secrets just to boot the UI.

### Optional & Demo Mode Variables

| Variable | Default / Example | Purpose |
| --- | --- | --- |
| `DEMO_MODE` | `"true"` | Enables Demo Mode with simulated Solana balances, sample prediction markets, sample sports fixtures, and offline VeriBot fallback. |
| `APP_FEE_BPS` | `"200"` | App Wallet withdrawal fee in basis points (`200` = `2.00%`, hard-capped at `500` = `5.00%`). |
| `SOLANA_PM_AMM_PROGRAM_ID` | `""` | Optional PREDICT Gaussian pm-AMM program ID on Solana Devnet. Leave empty in Demo Mode. |
| `SOLANA_DEVNET_USDC_MINT` | `""` | Optional Solana Devnet USDC SPL mint (e.g. Circle Devnet USDC mint placeholder). |
| `SOLANA_DEVNET_USDG_MINT` | `""` | Optional Solana Devnet USDG Token-2022 mint. |
| `SPORTS_DATA_API_KEY` | `""` | Optional external sports oracle API key. Uses clearly labeled sample fixtures when empty. |
| `SPORTS_DATA_API_URL` | `""` | Optional external sports fixtures HTTP endpoint URL. |

### Production / Live Devnet Variables

| Variable | Example Placeholder | Purpose |
| --- | --- | --- |
| `SOLANA_RPC_URL` | `"https://api.devnet.solana.com"` | Solana Devnet RPC endpoint. Any URL containing `mainnet` is explicitly blocked by `envConfig.ts` and `solana.ts`. |
| `SOLANA_PROGRAM_ID` | `"<DEPLOYED_VERIFI_ESCROW_DEVNET_PROGRAM_ID>"` | Deployed `verifi_escrow` Anchor program ID on Solana Devnet. |
| `VERIFI_TREASURY_PUBKEY` | `"<DEVNET_TREASURY_PUBLIC_KEY>"` | Designated Solana Devnet Treasury public key for App Fee routing. |
| `GEMINI_API_KEY` | `"<YOUR_SERVER_SIDE_GEMINI_API_KEY>"` | Server-side API key used by `POST /api/veribot` for live Gemini responses (`gemini-4-hydrogen`). |
| `APP_URL` | `"http://localhost:3000"` | Public canonical URL where the application is hosted. |

> **Never commit `.env`, private keys, seed phrases, or API secrets to version control.** Optional client-side overrides (`VITE_SOLANA_RPC_URL`, `VITE_SOLANA_PM_AMM_PROGRAM_ID`, `VITE_SOLANA_DEVNET_USDC_MINT`, `VITE_SOLANA_DEVNET_USDG_MINT`) are also supported by Vite if explicitly needed. Admin credentials may also be overridden via server environment variables (`ADMIN_USERNAME`, `ADMIN_PASSWORD`).

---

## Demo Mode and Solana Devnet

Veri-Fi is designed so missing credentials never crash the app or block exploration:

- **When `DEMO_MODE=true` (or when `SOLANA_RPC_URL` / `SOLANA_PROGRAM_ID` are missing):**
  - `resolveVeriFiEnvConfig()` activates the **`simulated` Solana Adapter**.
  - Users receive simulated starting balances (`DEMO SOL` and `DEMO USDC`) and can explore P2P challenges, CrowdCall markets, simulated Gaussian pm-AMM swaps/redemptions, chat, leaderboards, and VeriBot (`demo_offline` mode).
  - Every simulated balance, market, PDA, and ledger row is explicitly labeled **`DEMO`** or **`SIMULATED`** (`sim_*` / `SIM_*`).
  - Backend verification endpoints (`/api/solana/verify-transaction`, `/api/markets/verify-tx`) **reject** simulated signatures and never mark them as confirmed Solana blockchain transactions.
- **Before Live Solana Devnet Interactions Work:**
  1. Deploy `anchor/programs/verifi_escrow` to Solana Devnet (and optionally provide a Devnet pm-AMM program ID + Devnet USDC/USDG mints).
  2. Configure `SOLANA_RPC_URL` (Devnet), `SOLANA_PROGRAM_ID`, `VERIFI_TREASURY_PUBKEY` (and pm-AMM vars if trading on-chain pools) in `.env`.
  3. Connect Phantom or Solflare switched to **Devnet** and fund with test Devnet SOL / Devnet USDC.
- **Mainnet Policy:** Mainnet RPC URLs are actively blocked in `src/utils/envConfig.ts` and `src/lib/solana.ts`. Veri-Fi does **not** support Mainnet or real-money wagering.

---

## Smart Contracts

The repository includes an Anchor escrow program in `anchor/programs/verifi_escrow/src/lib.rs` (targeting Anchor `0.30.1`):

- **Declared Program ID in Source:** `anchor/Anchor.toml` and `lib.rs` contain `declare_id!("8yAq46dHnn4yFYcas3JhdUzToacpb1F2qdJqW1hrmaPJ")`.
- **Deployment Status:** This address is present in the local Anchor workspace configuration, **not verified as deployed on Solana Devnet** from repository inspection, and is **not configured** in `.env.example` by default. Follow `docs/DEPLOYMENT_AND_DEVNET.md` to build, test, and deploy to Devnet with your own keypair, then set `SOLANA_PROGRAM_ID` to your deployed address.

### Escrow Instructions (`verifi_escrow`)

- `initialize_config(treasury, max_app_fee_bps)` — Initializes global config PDA (`["config"]`) enforcing `max_app_fee_bps <= 500` (5% hard cap).
- `create_challenge(challenge_id, stake_lamports, expires_at, category_code)` — Initializes a `ChallengeAccount` PDA (`["challenge", creator, challenge_id]`) and transfers Player A's SOL stake into a challenge-owned Vault PDA (`["vault", challenge]`). Enforces `category_code <= 4` so Casino/Poker remain blocked on-chain.
- `accept_challenge()` — Verifies non-self opponent and expiration, matches the exact `stake_lamports` into the Vault PDA, and transitions status to `Active`.
- `raise_dispute()` — Allows creator or opponent to lock a challenge into `Disputed`.
- `resolve_challenge(winner)` — Restricted to `config.authority`; validates `winner` is creator or opponent, updates state before transfer (checks-effects-interactions), and transfers `total_pool_lamports` from the Vault PDA directly to `winner_account`.
- `cancel_open_challenge()` — Allows the creator to cancel and recover funds only while `Open` and unaccepted.
- `refund_expired_challenge()` — Refunds creator (and opponent if joined) from the Vault PDA once `clock.unix_timestamp >= challenge.expires_at`.

---

## Testing

The following TypeScript / Node checks were run directly against the current repository:

### Verified Passing Checks

```bash
# Run all utility and Firestore security-rule unit tests (Node built-in test runner via tsx)
npx --yes tsx --test src/utils/*.test.ts firestore.rules.test.ts

# Run TypeScript typechecking
npm run lint
```

Observed results in this environment:
- `npx --yes tsx --test src/utils/*.test.ts firestore.rules.test.ts`: **45 tests passed, 0 failed** across `authConfig.test.ts`, `crowdCallLogic.test.ts`, `envConfig.test.ts`, `escrowLogic.test.ts`, `gmailHelpers.test.ts`, `localAuthStore.test.ts`, `pmAmmMath.test.ts`, `reputationMath.test.ts`, and `firestore.rules.test.ts`.
- `npm run lint` (`tsc --noEmit`): **Exited 0 with no TypeScript errors**.

### Additional Repository Tests (Not Executed Here)

- **Anchor Escrow Integration Test (`anchor/tests/verifi_escrow.ts`):** Requires local Rust, Solana CLI, and Anchor CLI (`anchor test` inside `anchor/`). Not run in this Node-only container.

---

## Security

Implemented safeguards verified in the codebase (also see `security_spec.md`):

- **Wallet Ownership & Replay Protection:** External wallets prove ownership via detached Ed25519 signature verification (`tweetnacl` in `POST /api/solana/verify-wallet`). Devnet deposit and market verification endpoints check `getParsedTransaction` on-chain status (`meta.err === null`) and track processed signatures & idempotency keys to reject duplicates.
- **No Seed Phrases or Private Keys:** Wallet integrations rely exclusively on browser extensions (`Phantom` / `Solflare`) and never request private keys or seed phrases. Gmail OAuth access tokens remain strictly in-memory (`src/lib/gmail.ts`) and are cleared on sign-out.
- **API Input Validation & Guards:** Express endpoints validate payloads with `zod`, apply IP rate limiting, enforce `X-Content-Type-Options: nosniff` and `Referrer-Policy`, block `/api/casino*` and `/api/poker*` (`403`), use `crypto.timingSafeEqual` for admin credential verification, and hash local fallback passwords with per-account 16-byte random salts + `crypto.scryptSync`.
- **Eight-Pillar Firestore & Storage Rules (`firestore.rules`, `storage.rules`):** Default-deny catch-all, isolated private PII (`/users/{userId}/private/{docId}`), server-timestamp enforcement (`request.time`), `hasOnly` field whitelists preventing role self-escalation, immutable CrowdCall original calls, private group membership gating, and a lock preventing anyone (including admins) from editing `winningOutcome` once `prediction_markets.resolved == true`.
- **VeriBot Safety Prompting:** Server-side system instructions forbid VeriBot from requesting keys, claiming transaction signing authority, declaring winners, or fabricating blockchain confirmations.

### Known Limitations

- **Un-audited Codebase:** Veri-Fi has **not** undergone a formal smart contract, cryptography, or penetration audit.
- **Client-Assisted & File-Backed State in Demo/Local Flows:** In `DEMO_MODE`, balances and trades are simulated client-side; CrowdCall server state (`.verifi-crowdcall.json`) and the optional local Gmail+password fallback (`os.tmpdir()/verifi_app_local_accounts.json`) use JSON file storage on the server rather than a production database when Firebase Auth/Firestore is bypassed.
- **Single-Admin / Authority Trust Assumptions:** Challenge resolution and market resolution in `verifi_escrow` and `pmAmm.ts` rely on the disclosed single `authority` signer until decentralized oracles or multi-sig governance are added.
- **In-Memory Replay Sets on Server:** `processedTxSignatures` and `processedIdempotencyKeys` in `server.ts` reset if the Node process restarts.

---

## Roadmap

All items below are **Planned** and not yet completed:

- **Planned — CrowdCall Enhancements:** Add richer calibration scoring (e.g., Brier score metrics), streak tracking, and scheduled market/call reminders.
- **Planned — Expanded Prediction Groups:** Persistent Firestore sync and granular group moderation/invite management for private forecasting circles.
- **Planned — Prediction Reputation & Accuracy:** Persistent cross-session accuracy badges and sybil-resistant predictor reputation history.
- **Planned — Stronger Market Resolution:** Multi-sig / decentralized oracle verifier support and automated external sports/data oracle settlement pipelines.
- **Planned — Complete Solana Devnet Integration:** End-to-end verified Devnet deployment scripts, live Anchor client instruction builders from the frontend, and automated Devnet E2E CI testing.
- **Planned — Security & UX Hardening:** Persistent server-side replay/idempotency storage, full Firebase/Firestore production sync for all modules, and enhanced wallet onboarding.
- **Planned — Mainnet Readiness:** Mainnet deployment **only after** comprehensive Devnet testing, legal/compliance review, and independent smart contract & security audits.

---

## Contributing

Contributions are welcome while Veri-Fi is in active development:

1. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. Follow TypeScript strictness and keep pure business/math logic decoupled inside `src/utils/` with unit tests (`*.test.ts`).
3. Keep `Casino` and `Poker` categories disabled and never commit `.env` files, private keys, or credentials.
4. Before opening a pull request, run:
   ```bash
   npx --yes tsx --test src/utils/*.test.ts firestore.rules.test.ts
   npm run lint
   npm run build
   ```
5. Open a pull request clearly describing your changes, test output, and whether any Solana Devnet or Firebase config changes are required.

---

## Disclaimer

Veri-Fi is experimental software under active development intended for hackathon demonstration, testing, and educational use on **Solana Devnet** and in **Demo Mode**. Any `DEMO SOL`, `DEMO USDC`, simulated trades, or Devnet test tokens displayed in the application have **no real-world monetary value** and are **not real funds**. Nothing in Veri-Fi constitutes financial, legal, or investment advice. Users are responsible for complying with applicable local laws and eligibility rules in their jurisdiction.

---

## License

No license file (`LICENSE`) is currently present in this repository, so **no open-source license has been specified**. All rights remain reserved by the repository owner until an explicit license is added.
