import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, X } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import { firebaseProjectId } from '../lib/firebase';
import {
  LOCATION_OPTIONS,
  normalizeReferralCode,
  shouldOfferAuthenticatorFallback,
  validateAuthLoginInput,
  validateAuthRegistrationInput,
  validateGmailAddress,
} from '../utils/authConfig';
import { AuthenticatorSetupBox } from './AuthenticatorSetupBox';
import { GoogleSignInButton } from './GoogleSignInButton';

interface AuthModalProps {
  initialMode?: 'signin' | 'register' | 'authenticator' | 'reset';
  isOpen: boolean;
  onClose: () => void;
}

type AuthTabMode = 'register' | 'signin' | 'authenticator' | 'reset';
type AuthenticatorStep = 'email' | 'totp-login' | 'link-password' | 'quick-register' | 'verify-setup';

export function AuthModal({ initialMode = 'register', isOpen, onClose }: AuthModalProps) {
  const {
    registerWithEmail,
    loginWithEmail,
    requestPasswordReset,
    signInWithGoogle,
    checkAuthenticatorStatus,
    beginAuthenticatorRegistration,
    completeAuthenticatorRegistration,
    loginWithAuthenticator,
    linkPasswordAccountToAuthenticator,
    confirmAuthenticatorSetup,
  } = useVeriFi();

  const [mode, setMode] = useState<AuthTabMode>(initialMode);
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [gmail, setGmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [location, setLocation] = useState('');
  const [enrollAuthenticatorOnRegister, setEnrollAuthenticatorOnRegister] = useState(false);

  // Authenticator state
  const [authStep, setAuthStep] = useState<AuthenticatorStep>('email');
  const [totpCode, setTotpCode] = useState('');
  const [pendingEnrollmentToken, setPendingEnrollmentToken] = useState<string | null>(null);
  const [setupData, setSetupData] = useState<{
    gmail: string;
    secretGrouped: string;
    otpauthUri: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setInfoMsg(null);
    if (typeof window !== 'undefined') {
      const refParam = new URLSearchParams(window.location.search).get('ref');
      if (refParam && !referralCode) {
        setReferralCode(normalizeReferralCode(refParam));
      }
    }
  }, [isOpen, referralCode]);

  if (!isOpen) return null;

  const switchMode = (next: AuthTabMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setTotpCode('');
    if (next !== 'authenticator') {
      setAuthStep('email');
      setPendingEnrollmentToken(null);
      setSetupData(null);
    }
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await signInWithGoogle({
        name: name.trim(),
        nickname: nickname.trim(),
        gmail: gmail.trim(),
        referralCode: normalizeReferralCode(referralCode) || undefined,
        location: location.trim() || 'GLOBAL',
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthenticatorContinueEmail = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const gmailCheck = validateGmailAddress(gmail);
    if (!gmailCheck.ok) {
      setErrorMsg(gmailCheck.error);
      return;
    }

    setSubmitting(true);
    try {
      const status = await checkAuthenticatorStatus(gmailCheck.gmail);
      setGmail(gmailCheck.gmail);
      if (status.registered && status.authenticatorEnabled) {
        setAuthStep('totp-login');
        setInfoMsg(`Enter the 6-digit code from your authenticator app for ${gmailCheck.gmail}.`);
      } else if (status.registered) {
        setAuthStep('link-password');
        setInfoMsg(
          `${gmailCheck.gmail} is already registered. Verify your password once to generate your Authenticator QR code.`
        );
      } else {
        setAuthStep('quick-register');
        setInfoMsg(
          `Set up a new Veri-Fi account for ${gmailCheck.gmail} with built-in Authenticator (bypasses Google's 403 tester block).`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to check authenticator status.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthenticatorVerifyLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const gmailCheck = validateGmailAddress(gmail);
    if (!gmailCheck.ok) {
      setErrorMsg(gmailCheck.error);
      return;
    }
    if (totpCode.trim().length !== 6) {
      setErrorMsg('Enter the 6-digit authenticator code.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithAuthenticator(gmailCheck.gmail, totpCode.trim());
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid authenticator code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLinkPasswordAccount = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const loginCheck = validateAuthLoginInput(gmail, password);
    if (!loginCheck.ok) {
      setErrorMsg(loginCheck.error);
      return;
    }
    setSubmitting(true);
    try {
      const setup = await linkPasswordAccountToAuthenticator(loginCheck.gmail, loginCheck.password);
      setPendingEnrollmentToken(null);
      setSetupData({
        gmail: loginCheck.gmail,
        secretGrouped: setup.secretGrouped,
        otpauthUri: setup.otpauthUri,
      });
      setTotpCode('');
      setAuthStep('verify-setup');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to link authenticator.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBeginAuthenticatorRegister = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const check = validateAuthRegistrationInput({
      name,
      nickname,
      gmail,
      password,
      referralCode,
      location,
    });
    if (!check.ok) {
      setErrorMsg(check.error);
      return;
    }

    setSubmitting(true);
    try {
      const setup = await beginAuthenticatorRegistration(check.value);
      setPendingEnrollmentToken(setup.enrollmentToken);
      setSetupData({
        gmail: setup.gmail,
        secretGrouped: setup.secretGrouped,
        otpauthUri: setup.otpauthUri,
      });
      setTotpCode('');
      setMode('authenticator');
      setAuthStep('verify-setup');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start authenticator enrollment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSetup = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (totpCode.trim().length !== 6) {
      setErrorMsg('Enter the 6-digit code shown in your authenticator app.');
      return;
    }
    setSubmitting(true);
    try {
      if (pendingEnrollmentToken) {
        await completeAuthenticatorRegistration(pendingEnrollmentToken, totpCode.trim());
      } else {
        await confirmAuthenticatorSetup(totpCode.trim());
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (mode === 'register') {
      if (enrollAuthenticatorOnRegister) {
        await handleBeginAuthenticatorRegister();
        return;
      }

      const check = validateAuthRegistrationInput({
        name,
        nickname,
        gmail,
        password,
        referralCode,
        location,
      });
      if (!check.ok) {
        setErrorMsg(check.error);
        return;
      }

      setSubmitting(true);
      try {
        await registerWithEmail(check.value);
        onClose();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'authenticator') {
      if (authStep === 'email') {
        await handleAuthenticatorContinueEmail();
      } else if (authStep === 'totp-login') {
        await handleAuthenticatorVerifyLogin();
      } else if (authStep === 'link-password') {
        await handleLinkPasswordAccount();
      } else if (authStep === 'quick-register') {
        await handleBeginAuthenticatorRegister();
      } else if (authStep === 'verify-setup') {
        await handleConfirmSetup();
      }
      return;
    }

    if (mode === 'reset') {
      const gmailCheck = validateGmailAddress(gmail);
      if (!gmailCheck.ok) {
        setErrorMsg(gmailCheck.error);
        return;
      }
      setSubmitting(true);
      try {
        await requestPasswordReset(gmailCheck.gmail);
        setInfoMsg(`Password reset link sent to ${gmailCheck.gmail}.`);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to send reset email.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const loginCheck = validateAuthLoginInput(gmail, password);
    if (!loginCheck.ok) {
      setErrorMsg(loginCheck.error);
      return;
    }

    setSubmitting(true);
    try {
      await loginWithEmail(loginCheck.gmail, loginCheck.password);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const isGoogleAccessBlocked = shouldOfferAuthenticatorFallback(errorMsg);
  const showAuthorizedDomainsLink = Boolean(
    errorMsg && errorMsg.toLowerCase().includes('authorized domains') && firebaseProjectId
  );

  const renderRegistrationFields = (includeAuthToggle: boolean) => (
    <div className="space-y-3.5">
      <div>
        <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300 mb-1">
          1. Name
        </label>
        <input
          id="auth-name"
          type="text"
          maxLength={64}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your full name"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
        />
      </div>

      <div>
        <label htmlFor="auth-nickname" className="block text-xs font-medium text-slate-300 mb-1">
          2. Nickname
        </label>
        <input
          id="auth-nickname"
          type="text"
          maxLength={32}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="Choose a display nickname"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
        />
      </div>

      <div>
        <label htmlFor="auth-gmail" className="block text-xs font-medium text-slate-300 mb-1">
          3. Gmail
        </label>
        <input
          id="auth-gmail"
          type="email"
          autoComplete="email"
          maxLength={254}
          value={gmail}
          onChange={(e) => setGmail(e.target.value)}
          placeholder="you@gmail.com"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
        />
      </div>

      <div>
        <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300 mb-1">
          4. Password
        </label>
        <div className="relative">
          <input
            id="auth-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
          />
          <button
            type="button"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="auth-ref-code" className="block text-xs font-medium text-slate-300 mb-1">
          5. Referral Code <span className="text-slate-500">(optional)</span>
        </label>
        <input
          id="auth-ref-code"
          type="text"
          maxLength={24}
          value={referralCode}
          onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
          placeholder="e.g. VERI-MAYA99"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white font-mono-tabular placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
        />
      </div>

      <div>
        <label htmlFor="auth-location" className="block text-xs font-medium text-slate-300 mb-1">
          6. Location
        </label>
        <select
          id="auth-location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white focus:outline-none focus:border-violet-500"
        >
          <option value="">Select your location...</option>
          {LOCATION_OPTIONS.map((loc) => (
            <option key={loc.code} value={loc.code}>
              {loc.label}
            </option>
          ))}
        </select>
      </div>

      {includeAuthToggle && (
        <label className="flex items-center gap-2.5 pt-1 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={enrollAuthenticatorOnRegister}
            onChange={(e) => setEnrollAuthenticatorOnRegister(e.target.checked)}
            className="rounded border-white/20 bg-[#07080D]"
          />
          <span>Also link Veri-Fi Authenticator (6-digit TOTP code login)</span>
        </label>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-heading"
        className="w-full max-w-md max-h-[90vh] flex flex-col bg-[#0D101B] border border-white/15 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <img
              src="/src/assets/images/verifi_logo_mark_1795017981359.jpg"
              alt="Veri-Fi mark"
              className="w-7 h-7 rounded-lg object-cover"
            />
            <h2 id="auth-modal-heading" className="text-lg font-semibold text-white">
              {mode === 'register'
                ? 'Register for Veri-Fi'
                : mode === 'authenticator'
                ? 'Veri-Fi Authenticator'
                : mode === 'reset'
                ? 'Reset Password'
                : 'Sign In to Veri-Fi'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close authentication modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {mode !== 'reset' && (
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#07080D] border border-white/10">
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'register'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Register
              </button>
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'signin'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('authenticator')}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1 ${
                  mode === 'authenticator'
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <KeyRound className="w-3 h-3" />
                Authenticator
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 leading-relaxed space-y-2">
              <p>{errorMsg}</p>
              <div className="flex flex-wrap items-center gap-2">
                {isGoogleAccessBlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setInfoMsg(
                        'Enter your Gmail below to sign in or enroll with your 6-digit Veri-Fi Authenticator code.'
                      );
                      setMode('authenticator');
                      setAuthStep('email');
                    }}
                    disabled={submitting}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-semibold text-[11px] inline-flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Use Veri-Fi Authenticator Instead
                  </button>
                )}
                {showAuthorizedDomainsLink && (
                  <a
                    href={`https://console.firebase.google.com/project/${encodeURIComponent(firebaseProjectId)}/authentication/settings`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-[11px]"
                  >
                    Open Firebase Authorized Domains
                  </a>
                )}
              </div>
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 leading-relaxed">
              {infoMsg}
            </div>
          )}

          {mode === 'register' && renderRegistrationFields(true)}

          {mode === 'signin' && (
            <div className="space-y-3.5">
              <div>
                <label htmlFor="auth-signin-gmail" className="block text-xs font-medium text-slate-300 mb-1">
                  Gmail
                </label>
                <input
                  id="auth-signin-gmail"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  value={gmail}
                  onChange={(e) => setGmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-signin-password" className="block text-xs font-medium text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-xs text-sky-400 hover:text-sky-300"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="auth-signin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          )}

          {mode === 'authenticator' && (
            <div className="space-y-3.5">
              {authStep === 'email' && (
                <>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Sign in or register directly with your <span className="text-white">@gmail.com</span> using an RFC 6238 Authenticator app (Google Authenticator, Authy, or 1Password)—no external OAuth tester whitelist required.
                  </p>
                  <div>
                    <label htmlFor="auth-totp-gmail" className="block text-xs font-medium text-slate-300 mb-1">
                      Gmail
                    </label>
                    <input
                      id="auth-totp-gmail"
                      type="email"
                      autoComplete="email"
                      maxLength={254}
                      value={gmail}
                      onChange={(e) => setGmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                </>
              )}

              {authStep === 'totp-login' && (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{gmail}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthStep('email');
                        setTotpCode('');
                        setErrorMsg(null);
                      }}
                      className="text-sky-400 hover:text-sky-300"
                    >
                      Change Gmail
                    </button>
                  </div>
                  <div>
                    <label htmlFor="auth-totp-code" className="block text-xs font-medium text-slate-300 mb-1">
                      6-Digit Authenticator Code
                    </label>
                    <input
                      id="auth-totp-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-center text-base tracking-[0.35em] font-mono-tabular text-white placeholder:text-slate-600 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                </>
              )}

              {authStep === 'link-password' && (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{gmail}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthStep('email');
                        setErrorMsg(null);
                      }}
                      className="text-sky-400 hover:text-sky-300"
                    >
                      Change Gmail
                    </button>
                  </div>
                  <div>
                    <label htmlFor="auth-link-password" className="block text-xs font-medium text-slate-300 mb-1">
                      Account Password
                    </label>
                    <input
                      id="auth-link-password"
                      type="password"
                      autoComplete="current-password"
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your Veri-Fi password"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                    />
                  </div>
                </>
              )}

              {authStep === 'quick-register' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">New Authenticator Account</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthStep('email');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="text-sky-400 hover:text-sky-300"
                    >
                      Change Gmail
                    </button>
                  </div>
                  {renderRegistrationFields(false)}
                </div>
              )}

              {authStep === 'verify-setup' && setupData && (
                <AuthenticatorSetupBox
                  gmail={setupData.gmail}
                  otpauthUri={setupData.otpauthUri}
                  secretGrouped={setupData.secretGrouped}
                  code={totpCode}
                  onCodeChange={setTotpCode}
                  onCancel={() => {
                    setAuthStep(pendingEnrollmentToken ? 'quick-register' : 'link-password');
                    setTotpCode('');
                    setErrorMsg(null);
                  }}
                  submitting={submitting}
                />
              )}
            </div>
          )}

          {mode === 'reset' && (
            <div className="space-y-3.5">
              <div>
                <label htmlFor="auth-reset-gmail" className="block text-xs font-medium text-slate-300 mb-1">
                  Gmail
                </label>
                <input
                  id="auth-reset-gmail"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  value={gmail}
                  onChange={(e) => setGmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {submitting
              ? mode === 'register'
                ? enrollAuthenticatorOnRegister
                  ? 'Preparing Authenticator...'
                  : 'Creating Account...'
                : mode === 'authenticator'
                ? 'Verifying...'
                : mode === 'reset'
                ? 'Sending Reset Link...'
                : 'Signing In...'
              : mode === 'register'
              ? enrollAuthenticatorOnRegister
                ? 'Continue to Authenticator QR'
                : 'Register'
              : mode === 'authenticator'
              ? authStep === 'email'
                ? 'Continue with Authenticator'
                : authStep === 'totp-login'
                ? 'Verify 6-Digit Code & Sign In'
                : authStep === 'link-password'
                ? 'Generate Authenticator QR'
                : authStep === 'quick-register'
                ? 'Generate Authenticator QR & Key'
                : 'Verify & Complete Sign In'
              : mode === 'reset'
              ? 'Send Reset Email'
              : 'Sign In'}
          </button>

          {mode !== 'reset' && !(mode === 'authenticator' && authStep === 'verify-setup') && (
            <>
              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-white/10" />
                <span className="shrink mx-3 text-[11px] text-slate-400">
                  or continue with Google OAuth
                </span>
                <div className="flex-grow border-t border-white/10" />
              </div>

              <GoogleSignInButton
                onClick={handleGoogleAuth}
                disabled={submitting}
                label="Sign in with Google"
              />
            </>
          )}

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="w-full text-center text-xs text-slate-400 hover:text-white"
            >
              Back to Sign In
            </button>
          )}

          <p className="text-[11px] text-slate-400 leading-relaxed text-center">
            By registering or signing in, you confirm you are 18+ years old, eligible in your selected location, and accept the Veri-Fi Terms and Responsible Use rules.
          </p>
        </form>
      </div>
    </div>
  );
}
