import { useRef, useState } from 'react';
import { ArrowRight, Link2, Lock, Shield, Wallet } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import { AuthModal } from './AuthModal';
import { LegalModal, type LegalDocType } from './LegalModal';
import { AdminLoginModal } from './AdminLoginModal';

export function LandingPage() {
  const { categories, sharedChallengeId } = useVeriFi();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);

  const supportClickCountRef = useRef(0);
  const supportSingleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const supportResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openAuth = () => {
    setAuthModalOpen(true);
  };

  const handleSupportClick = () => {
    supportClickCountRef.current += 1;

    if (supportSingleTimerRef.current) {
      clearTimeout(supportSingleTimerRef.current);
      supportSingleTimerRef.current = null;
    }
    if (supportResetTimerRef.current) {
      clearTimeout(supportResetTimerRef.current);
      supportResetTimerRef.current = null;
    }

    if (supportClickCountRef.current >= 3) {
      supportClickCountRef.current = 0;
      setLegalDoc(null);
      setAdminLoginOpen(true);
      return;
    }

    if (supportClickCountRef.current === 1) {
      supportSingleTimerRef.current = setTimeout(() => {
        supportSingleTimerRef.current = null;
        if (supportClickCountRef.current === 1) {
          setLegalDoc('support');
          supportClickCountRef.current = 0;
        }
      }, 420);
    }

    supportResetTimerRef.current = setTimeout(() => {
      supportClickCountRef.current = 0;
      supportResetTimerRef.current = null;
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-[#07080D] text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#07080D]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="flex items-center gap-2.5 text-xl font-bold text-white whitespace-nowrap shrink-0 font-display">
            <img
              src="/src/assets/images/verifi_logo_mark_1795017981359.jpg"
              alt="Veri-Fi"
              className="w-8 h-8 rounded-lg object-cover"
            />
            <span>Veri-Fi</span>
          </a>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#categories" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Categories
            </a>
            <a href="#escrow" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Solana Escrow
            </a>
            <a href="#wallets" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Two Wallets
            </a>
            <a href="#about" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              About
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={openAuth}
              className="px-4 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Register / Sign In
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {sharedChallengeId && (
          <div className="bg-violet-600/15 border-b border-violet-500/30">
            <div className="max-w-7xl mx-auto px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-violet-100">
                <Link2 className="w-4 h-4 text-violet-300 shrink-0" />
                <span>
                  You opened a shared challenge link (<span className="font-mono-tabular text-sky-300">{sharedChallengeId}</span>). Register or sign in with your Gmail and password to review and accept the challenge.
                </span>
              </div>
              <button
                type="button"
                onClick={openAuth}
                className="px-4 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white whitespace-nowrap self-start sm:self-auto"
              >
                Register / Sign In
              </button>
            </div>
          </div>
        )}

        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium tracking-wide text-sky-400">
                Bet. Chat. Win. · Challenge Someone &amp; CrowdCall
              </p>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.08] text-balance">
                Challenge friends, make CrowdCalls, and trade on Solana.
              </h1>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={openAuth}
                  className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  Register
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-white/10 bg-[#0D101B] relative">
                <img
                  src="/src/assets/images/hero_verifi_arena_1795017982464.jpg"
                  alt="Veri-Fi Solana prediction markets and challenge arena"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07080D]/85 via-[#07080D]/20 to-transparent flex items-end p-6">
                  <div className="space-y-1">
                    <p className="text-xs text-sky-300 font-medium">Transparent On-Chain Resolution</p>
                    <p className="text-sm text-slate-200 max-w-md">
                      Every market executes directly on Solana Devnet with disclosed resolution rules, evidence sources, and immutable outcome locks.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How Veri-Fi Works */}
        <section id="how-it-works" className="border-t border-white/10 bg-[#0D101B]/60 py-20">
          <div className="max-w-7xl mx-auto px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-3xl font-bold text-white">How Veri-Fi Works</h2>
              <p className="text-sm sm:text-base text-slate-300">
                Real on-chain prediction markets paired with social discussion and verifiable resolution rules.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  step: '01. Discover or Launch',
                  body: 'Browse live Devnet markets across Sports, Crypto, Tech, Entertainment, Politics, and Community, or deploy your own pool with USDC liquidity.',
                },
                {
                  step: '02. Buy or Sell YES/NO',
                  body: 'Review expected shares, pool fees, and probability impact calculated from the Gaussian pm-AMM invariant before signing with Phantom or Solflare.',
                },
                {
                  step: '03. Verify & Dispute',
                  body: 'Every market discloses its closing timestamp, objective rules, evidence source, and authority wallet. Submit evidence-backed disputes openly.',
                },
                {
                  step: '04. Redeem Winnings',
                  body: 'Once resolved on-chain by the disclosed authority, winning shares redeem 1:1 for collateral directly to your connected Solana wallet.',
                },
              ].map((item) => (
                <div key={item.step} className="rounded-2xl bg-[#07080D] border border-white/10 p-6 space-y-3">
                  <h3 className="text-base font-semibold text-white">{item.step}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Prediction Market & Challenge Categories */}
        <section id="categories" className="border-t border-white/10 py-20">
          <div className="max-w-7xl mx-auto px-6 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <h2 className="text-3xl font-bold text-white">Markets &amp; Challenge Arena</h2>
                <p className="text-sm sm:text-base text-slate-300">
                  Trade six prediction-market categories on Solana Devnet or create custom 1-on-1 challenges in the Challenge Arena.
                </p>
              </div>
              <button
                type="button"
                onClick={openAuth}
                className="text-sm font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
              >
                Register / Sign In →
              </button>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className={`rounded-2xl border p-6 flex flex-col justify-between space-y-4 ${
                    cat.comingSoon
                      ? 'bg-[#0D101B]/40 border-white/10 opacity-80'
                      : 'bg-[#0D101B] border-white/10'
                  }`}
                >
                  <div className="space-y-3">
                    {cat.bannerUrl && (
                      <div className="h-36 rounded-xl overflow-hidden border border-white/10 bg-[#07080D]">
                        <img
                          src={cat.bannerUrl}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-semibold text-white">{cat.name}</h3>
                      {cat.comingSoon && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                          <Lock className="w-3.5 h-3.5" />
                          COMING SOON
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">{cat.tagline}</p>
                    <p className="text-sm text-slate-300 leading-relaxed">{cat.description}</p>
                  </div>

                  {cat.comingSoon ? (
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="w-full py-2.5 px-4 rounded-xl bg-white/5 text-slate-400 text-xs font-semibold cursor-not-allowed"
                    >
                      Disabled · Coming Soon
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={openAuth}
                      className="w-full py-2.5 px-4 rounded-xl bg-violet-600/15 hover:bg-violet-600/25 border border-violet-500/30 text-violet-200 text-xs font-semibold transition-colors"
                    >
                      Explore {cat.name}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Secure Solana pm-AMM & Two-Wallet System */}
        <section id="escrow" className="border-t border-white/10 bg-[#0D101B]/60 py-20">
          <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-8">
            <div className="rounded-2xl bg-[#07080D] border border-white/10 p-8 space-y-4">
              <div className="flex items-center gap-2.5 text-violet-400">
                <Shield className="w-5 h-5" />
                <span className="text-xs font-semibold tracking-wide">On-Chain Outcome Integrity</span>
              </div>
              <h2 className="text-2xl font-bold text-white">PREDICT pm-AMM &amp; Dispute Transparency</h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Prediction markets execute against PREDICT&apos;s Solana Devnet pm-AMM program using SPL and Token-2022 collateral vaults. Administrators cannot silently override market outcomes, and all disputes and resolutions are logged transparently.
              </p>
              <div className="pt-2 text-xs text-slate-400 space-y-1.5">
                <p>· Gaussian pm-AMM invariant with optional dynamic liquidity decay</p>
                <p>· Verifiable transaction signatures on Solana Explorer (Devnet)</p>
                <p>· Full audit trail for evidence sources, disputes, and settlements</p>
              </div>
            </div>

            <div id="wallets" className="rounded-2xl bg-[#07080D] border border-white/10 p-8 space-y-4">
              <div className="flex items-center gap-2.5 text-sky-400">
                <Wallet className="w-5 h-5" />
                <span className="text-xs font-semibold tracking-wide">Two-Wallet Architecture</span>
              </div>
              <h2 className="text-2xl font-bold text-white">Self-Custody + App Wallet</h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Trade prediction markets directly from your connected Phantom or Solflare Devnet wallet using Circle USDC, while Veri-Fi&apos;s App Wallet powers the P2P Challenge Arena with a transparent <strong className="text-white">App Fee: 2%</strong> on withdrawals.
              </p>
              <div className="pt-2 text-xs text-slate-400 space-y-1.5">
                <p>· Private Wallet: Phantom &amp; Solflare (SOL, USDC, USDG, YES/NO shares)</p>
                <p>· Veri-Fi App Wallet: Available, Locked, Pending &amp; Auditable Ledger</p>
                <p>· Never asks for seed phrases or private keys</p>
              </div>
            </div>
          </div>
        </section>

        {/* About Veri-Fi */}
        <section id="about" className="border-t border-white/10 py-20">
          <div className="max-w-4xl mx-auto px-6 text-center space-y-5">
            <h2 className="text-3xl font-bold text-white">About Veri-Fi</h2>
            <p className="text-base text-slate-300 leading-relaxed">
              Veri-Fi unites social prediction markets powered by PREDICT&apos;s Solana pm-AMM, transparent verification &amp; dispute governance, private real-time chat, AI guidance from VeriBot, and P2P Challenge Arena escrow in one cohesive Devnet platform.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <a
                href="https://solana.com"
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-sky-400 hover:text-sky-300"
              >
                Explore Solana →
              </a>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <a
                href="https://explorer.solana.com/?cluster=devnet"
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-sky-400 hover:text-sky-300"
              >
                Solana Explorer (Devnet) →
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/10 bg-[#07080D] py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-white">Veri-Fi</span>
            <span>·</span>
            <span>Bet. Chat. Win.</span>
            <span>·</span>
            <span>Solana Devnet Release</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => setLegalDoc('terms')} className="hover:text-white transition-colors">
              Terms
            </button>
            <button type="button" onClick={() => setLegalDoc('privacy')} className="hover:text-white transition-colors">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setLegalDoc('responsible')} className="hover:text-white transition-colors">
              Responsible Use
            </button>
            <button
              type="button"
              onClick={handleSupportClick}
              data-testid="footer-support-button"
              className="hover:text-white transition-colors select-none"
            >
              Support
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
      <AdminLoginModal isOpen={adminLoginOpen} onClose={() => setAdminLoginOpen(false)} />
    </div>
  );
}
