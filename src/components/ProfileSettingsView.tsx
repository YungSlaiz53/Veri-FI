import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, KeyRound, ShieldAlert } from 'lucide-react';
import { useVeriFi } from '../lib/store';
import { formatLocationLabel, LOCATION_OPTIONS } from '../utils/authConfig';
import { formatPredictionCategory } from '../utils/pmAmmMath';
import { AuthenticatorSetupBox } from './AuthenticatorSetupBox';

export function ProfileSettingsView({ mode }: { mode: 'profile' | 'settings' }) {
  const {
    currentUser,
    users,
    userStatsByUid,
    crowdCallPredictions,
    authenticatorEnabled,
    hasAppBearerSession,
    beginAuthenticatorSetup,
    linkPasswordAccountToAuthenticator,
    confirmAuthenticatorSetup,
    disableAuthenticator,
    updateUserProfile,
    resendVerificationEmail,
    refreshEmailVerificationStatus,
    updateAccountPassword,
    toggleBlockUser,
    requestAccountDeletion,
    setActiveTab,
    openMarketDetail,
  } = useVeriFi();

  const myStats = userStatsByUid[currentUser.uid];
  const myCalls = crowdCallPredictions.filter((p) => p.userId === currentUser.uid);

  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [nickname, setNickname] = useState(currentUser.nickname || '');
  const [jurisdictionCode, setJurisdictionCode] = useState(currentUser.jurisdictionCode || 'US');
  const [bio, setBio] = useState(currentUser.bio);
  const [showStats, setShowStats] = useState(currentUser.showStats);
  const [notificationsEnabled, setNotificationsEnabled] = useState(currentUser.notificationsEnabled);
  const [dailyLimit, setDailyLimit] = useState(String(currentUser.dailyStakeLimitSol));
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [authSetup, setAuthSetup] = useState<{
    gmail: string;
    secretGrouped: string;
    otpauthUri: string;
  } | null>(null);
  const [authCode, setAuthCode] = useState('');
  const [verifyPassForAuth, setVerifyPassForAuth] = useState('');
  const [needsPassVerifyForAuth, setNeedsPassVerifyForAuth] = useState(false);
  const [authStatusMsg, setAuthStatusMsg] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [disableAuthOpen, setDisableAuthOpen] = useState(false);
  const [disableAuthCode, setDisableAuthCode] = useState('');

  useEffect(() => {
    setDisplayName(currentUser.displayName);
    setNickname(currentUser.nickname || '');
    setJurisdictionCode(currentUser.jurisdictionCode || 'US');
    setBio(currentUser.bio);
    setShowStats(currentUser.showStats);
    setNotificationsEnabled(currentUser.notificationsEnabled);
    setDailyLimit(String(currentUser.dailyStakeLimitSol));
  }, [
    currentUser.displayName,
    currentUser.nickname,
    currentUser.jurisdictionCode,
    currentUser.bio,
    currentUser.showStats,
    currentUser.notificationsEnabled,
    currentUser.dailyStakeLimitSol,
  ]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserProfile({
      displayName: displayName.trim(),
      nickname: nickname.trim().slice(0, 32),
      jurisdictionCode: jurisdictionCode.trim().toUpperCase(),
      bio: bio.trim(),
      showStats,
      notificationsEnabled,
      dailyStakeLimitSol: Number(dailyLimit) || 10,
    });
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-white">
          {mode === 'profile' ? 'Public Profile' : 'Account & Responsible-Use Settings'}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Set your nickname so friends can find, follow, and chat with you, and manage privacy & responsible betting limits.
        </p>
      </div>

      {/* Profile Header Card */}
      <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={currentUser.avatarUrl}
            alt={currentUser.displayName}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-white/15"
          />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white">
              {currentUser.nickname ? currentUser.nickname : currentUser.displayName}
              {currentUser.nickname && (
                <span className="text-xs font-normal text-slate-400 ml-2">({currentUser.displayName})</span>
              )}
            </h2>
            <p className="text-xs text-slate-400">
              @{currentUser.username} · {formatLocationLabel(currentUser.jurisdictionCode)} · Joined {new Date(currentUser.joinedAt).toLocaleDateString()} · Referral: {currentUser.referralCode}
            </p>
            <p className="text-xs text-sky-300">
              Challenge Someone: {currentUser.completedChallenges} completed ({currentUser.wins}W / {currentUser.losses}L) · CrowdCall:{' '}
              {myStats?.accuracyPct !== null && myStats?.accuracyPct !== undefined
                ? `${myStats.accuracyPct}% accuracy`
                : `${myStats?.totalPredictions ?? 0} calls`}{' '}
              · {currentUser.followingIds.length} following
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('wallet')}
          className="px-4 py-2 rounded-xl bg-[#121728] border border-white/15 text-xs font-medium text-white self-start sm:self-center"
        >
          {currentUser.connectedSolanaPubkey ? 'Wallet Connected' : 'Connect Private Wallet'}
        </button>
      </div>

      {/* CrowdCall Prediction Accuracy & History (Separate from Challenge Someone W/L) */}
      <section className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-400" />
            <h2 className="text-base font-semibold text-white">CrowdCall Accuracy &amp; Prediction Track Record</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('crowdcall')}
            className="text-xs text-sky-300 hover:text-sky-200 font-medium"
          >
            Open CrowdCall Hub
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-[#07080D] border border-white/10 p-3.5">
            <p className="text-slate-400">Original Call Accuracy</p>
            <p className="text-lg font-bold text-emerald-300 font-mono-tabular mt-1">
              {myStats?.accuracyPct !== null && myStats?.accuracyPct !== undefined ? `${myStats.accuracyPct}%` : 'Pending'}
            </p>
          </div>
          <div className="rounded-xl bg-[#07080D] border border-white/10 p-3.5">
            <p className="text-slate-400">Correct / Resolved</p>
            <p className="text-lg font-bold text-white font-mono-tabular mt-1">
              {myStats?.correctPredictions ?? 0} / {myStats?.resolvedPredictions ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-[#07080D] border border-white/10 p-3.5">
            <p className="text-slate-400">Total CrowdCalls</p>
            <p className="text-lg font-bold text-sky-300 font-mono-tabular mt-1">
              {myStats?.totalPredictions ?? 0}
            </p>
          </div>
          <div className="rounded-xl bg-[#07080D] border border-white/10 p-3.5">
            <p className="text-slate-400">Avg Confidence</p>
            <p className="text-lg font-bold text-violet-300 font-mono-tabular mt-1">
              {myStats?.avgConfidencePct ?? 0}%
            </p>
          </div>
        </div>

        {myStats && myStats.categoryBreakdown.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Category Accuracy Breakdown</p>
            <div className="grid sm:grid-cols-3 gap-2 text-xs">
              {myStats.categoryBreakdown.map((cat) => (
                <div
                  key={cat.category}
                  className="rounded-xl bg-[#07080D] border border-white/10 px-3 py-2 flex items-center justify-between"
                >
                  <span className="text-slate-200">{formatPredictionCategory(cat.category)}</span>
                  <span className="font-mono-tabular text-sky-300">
                    {cat.accuracyPct !== null ? `${cat.accuracyPct}%` : 'Open'} ({cat.correct}/{cat.resolved})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Recent Original Calls</p>
          {myCalls.length === 0 ? (
            <p className="text-xs text-slate-400">
              No CrowdCall predictions locked yet. Submit a blind call before consensus is revealed to start your verified track record.
            </p>
          ) : (
            <div className="divide-y divide-white/10 rounded-xl bg-[#07080D] border border-white/10">
              {myCalls.slice(0, 5).map((call) => {
                const outcomePoint = myStats?.timeline.find((t) => t.marketId === call.marketId);
                return (
                  <div
                    key={call.id}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => openMarketDetail(call.marketId)}
                      className="text-left font-medium text-white hover:text-sky-300 truncate max-w-md"
                    >
                      {call.marketTitle}
                    </button>
                    <div className="flex items-center gap-2 font-mono-tabular">
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          call.originalSide === 'YES'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {call.originalSide} · {call.originalConfidence}%
                      </span>
                      {outcomePoint ? (
                        <span className={outcomePoint.isCorrect ? 'text-emerald-300' : 'text-rose-300'}>
                          {outcomePoint.isCorrect ? 'Correct' : 'Missed'}
                        </span>
                      ) : (
                        <span className="text-slate-400">Open</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Profile & Privacy Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-white">Profile & Nickname</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label htmlFor="prof-nickname" className="block text-xs text-slate-400 mb-1">
              Nickname <span className="text-slate-500">(Followers &amp; Chat)</span>
            </label>
            <input
              id="prof-nickname"
              type="text"
              maxLength={32}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="e.g., AlexSol"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
            />
          </div>
          <div>
            <label htmlFor="prof-name" className="block text-xs text-slate-400 mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white focus:outline-none focus:border-violet-500"
            />
          </div>
          <div>
            <label htmlFor="prof-location" className="block text-xs text-slate-400 mb-1">
              Location
            </label>
            <select
              id="prof-location"
              value={jurisdictionCode}
              onChange={(e) => setJurisdictionCode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white focus:outline-none focus:border-violet-500"
            >
              {LOCATION_OPTIONS.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="prof-limit" className="block text-xs text-slate-400 mb-1">
              Daily Stake Limit (SOL)
            </label>
            <input
              id="prof-limit"
              type="number"
              min="0.1"
              step="0.1"
              value={dailyLimit}
              onChange={(e) => setDailyLimit(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white font-mono-tabular focus:outline-none focus:border-violet-500"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-xs text-slate-400 mb-1">
            Bio
          </label>
          <textarea
            id="prof-bio"
            rows={2}
            maxLength={280}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080D] border border-white/15 text-sm text-white focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-4 pt-1">
          <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showStats}
              onChange={(e) => setShowStats(e.target.checked)}
              className="rounded border-white/20 bg-[#07080D]"
            />
            Show public Win/Loss statistics on Social profile
          </label>
          <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="rounded border-white/20 bg-[#07080D]"
            />
            Enable real-time challenge & message alerts
          </label>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
        >
          Save Profile & Privacy
        </button>
      </form>

      {/* Account Security & Blocked Users */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Account Security &amp; Authenticator</h2>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">Authentication Method</span>
            <span className="text-sky-300 font-medium">
              {authenticatorEnabled ? 'Gmail + Authenticator (TOTP)' : 'Gmail & Password'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-300">Email Verification</span>
            {currentUser.emailVerified ? (
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verified
              </span>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={resendVerificationEmail}
                  className="text-sky-400 hover:text-sky-300"
                >
                  Resend Link
                </button>
                <button
                  type="button"
                  onClick={() => void refreshEmailVerificationStatus()}
                  className="text-emerald-300 hover:text-emerald-200 font-medium"
                >
                  Refresh Status
                </button>
              </div>
            )}
          </div>

          {/* Veri-Fi Authenticator (TOTP) Management */}
          <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-slate-200 font-medium">
                <KeyRound className="w-3.5 h-3.5 text-violet-400" />
                <span>Veri-Fi Authenticator (6-Digit TOTP)</span>
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  authenticatorEnabled ? 'text-emerald-300' : 'text-slate-400'
                }`}
              >
                {authenticatorEnabled ? 'Enabled' : 'Not Configured'}
              </span>
            </div>

            {!authSetup && !needsPassVerifyForAuth && (
              <div className="flex flex-wrap gap-2">
                {!authenticatorEnabled ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={async () => {
                      setAuthStatusMsg(null);
                      if (!hasAppBearerSession) {
                        setNeedsPassVerifyForAuth(true);
                        return;
                      }
                      setAuthBusy(true);
                      try {
                        const setup = await beginAuthenticatorSetup();
                        setAuthSetup(setup);
                        setAuthCode('');
                      } catch (err) {
                        setAuthStatusMsg(err instanceof Error ? err.message : 'Unable to start setup.');
                      } finally {
                        setAuthBusy(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    Enable Veri-Fi Authenticator
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={async () => {
                      setAuthStatusMsg(null);
                      if (!hasAppBearerSession) {
                        setAuthStatusMsg(
                          'Sign out and sign back in with your 6-digit code to modify Authenticator settings.'
                        );
                        return;
                      }
                      setAuthBusy(true);
                      try {
                        const setup = await beginAuthenticatorSetup();
                        setAuthSetup(setup);
                        setAuthCode('');
                      } catch (err) {
                        setAuthStatusMsg(err instanceof Error ? err.message : 'Unable to rotate key.');
                      } finally {
                        setAuthBusy(false);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200"
                  >
                    Rotate Authenticator Key
                  </button>
                )}

                {authenticatorEnabled && hasAppBearerSession && (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      setDisableAuthOpen((prev) => !prev);
                      setDisableAuthCode('');
                      setAuthStatusMsg(null);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-xs font-medium text-rose-200"
                  >
                    Disable
                  </button>
                )}
              </div>
            )}

            {disableAuthOpen && !authSetup && (
              <div className="rounded-xl bg-[#07080D] border border-rose-500/30 p-3 space-y-2">
                <p className="text-[11px] text-rose-200">
                  Enter your current 6-digit Authenticator code to disable TOTP login:
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={disableAuthCode}
                    onChange={(e) => setDisableAuthCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-32 px-3 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-center text-xs font-mono-tabular text-white"
                  />
                  <button
                    type="button"
                    disabled={authBusy || disableAuthCode.length !== 6}
                    onClick={async () => {
                      setAuthBusy(true);
                      setAuthStatusMsg(null);
                      try {
                        await disableAuthenticator({ code: disableAuthCode });
                        setDisableAuthOpen(false);
                        setDisableAuthCode('');
                        setAuthStatusMsg('Authenticator disabled.');
                      } catch (err) {
                        setAuthStatusMsg(err instanceof Error ? err.message : 'Unable to disable.');
                      } finally {
                        setAuthBusy(false);
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    Confirm Disable
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDisableAuthOpen(false);
                      setDisableAuthCode('');
                    }}
                    className="px-2.5 py-2 rounded-xl text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {needsPassVerifyForAuth && !authSetup && (
              <div className="rounded-xl bg-[#07080D] border border-white/10 p-3 space-y-2">
                <p className="text-[11px] text-slate-300">
                  Verify your password for {currentUser.email || 'your account'} to generate an Authenticator QR code:
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={verifyPassForAuth}
                    onChange={(e) => setVerifyPassForAuth(e.target.value)}
                    placeholder="Current password"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#0D101B] border border-white/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    disabled={authBusy || !verifyPassForAuth}
                    onClick={async () => {
                      if (!currentUser.email) return;
                      setAuthBusy(true);
                      setAuthStatusMsg(null);
                      try {
                        const setup = await linkPasswordAccountToAuthenticator(
                          currentUser.email,
                          verifyPassForAuth
                        );
                        setAuthSetup({
                          gmail: currentUser.email,
                          secretGrouped: setup.secretGrouped,
                          otpauthUri: setup.otpauthUri,
                        });
                        setNeedsPassVerifyForAuth(false);
                        setVerifyPassForAuth('');
                        setAuthCode('');
                      } catch (err) {
                        setAuthStatusMsg(err instanceof Error ? err.message : 'Verification failed.');
                      } finally {
                        setAuthBusy(false);
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
                  >
                    Verify
                  </button>
                </div>
              </div>
            )}

            {authSetup && (
              <AuthenticatorSetupBox
                gmail={authSetup.gmail}
                otpauthUri={authSetup.otpauthUri}
                secretGrouped={authSetup.secretGrouped}
                code={authCode}
                onCodeChange={setAuthCode}
                submitting={authBusy}
                onConfirm={async () => {
                  setAuthBusy(true);
                  setAuthStatusMsg(null);
                  try {
                    await confirmAuthenticatorSetup(authCode);
                    setAuthSetup(null);
                    setAuthCode('');
                    setAuthStatusMsg('Veri-Fi Authenticator is active.');
                  } catch (err) {
                    setAuthStatusMsg(err instanceof Error ? err.message : 'Invalid 6-digit code.');
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                onCancel={() => {
                  setAuthSetup(null);
                  setAuthCode('');
                }}
              />
            )}

            {authStatusMsg && <p className="text-[11px] text-slate-300">{authStatusMsg}</p>}
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2">
            <label htmlFor="prof-new-password" className="block text-xs text-slate-400">
              Update Password
            </label>
            <div className="flex gap-2">
              <input
                id="prof-new-password"
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (6+ chars)"
                className="flex-1 px-3 py-2 rounded-xl bg-[#07080D] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
              />
              <button
                type="button"
                onClick={async () => {
                  setPasswordStatus(null);
                  if (newPassword.length < 6) {
                    setPasswordStatus('Password must be at least 6 characters.');
                    return;
                  }
                  try {
                    await updateAccountPassword(newPassword);
                    setNewPassword('');
                    setPasswordStatus('Password updated.');
                  } catch (err) {
                    setPasswordStatus(err instanceof Error ? err.message : 'Unable to update password.');
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white whitespace-nowrap"
              >
                Update
              </button>
            </div>
            {passwordStatus && <p className="text-[11px] text-slate-300">{passwordStatus}</p>}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Blocked Users & Account Deletion</h2>
          {currentUser.blockedUserIds.length === 0 ? (
            <p className="text-xs text-slate-400">No blocked users.</p>
          ) : (
            <div className="space-y-2">
              {currentUser.blockedUserIds.map((uid) => {
                const u = users.find((x) => x.uid === uid);
                return (
                  <div key={uid} className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{u?.nickname || `@${u?.username || uid}`}</span>
                    <button
                      type="button"
                      onClick={() => toggleBlockUser(uid)}
                      className="text-sky-400 hover:text-sky-300"
                    >
                      Unblock
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-white/10 space-y-2">
            <p className="text-xs text-slate-400 leading-relaxed">
              Requesting deletion removes social profile access while preserving financial, escrow, and audit records required for compliance.
            </p>
            <button
              type="button"
              onClick={requestAccountDeletion}
              disabled={currentUser.status === 'deletion_requested'}
              className="px-4 py-2 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              {currentUser.status === 'deletion_requested'
                ? 'Deletion Request Submitted'
                : 'Request Account Deletion'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
