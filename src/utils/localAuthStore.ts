import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  deriveSafeUsername,
  normalizeReferralCode,
  validateAuthLoginInput,
  validateAuthRegistrationInput,
  validateGmailAddress,
  validatePasswordInput,
  type AuthRegistrationDraft,
} from './authConfig.ts';
import {
  buildOtpAuthUri,
  formatTotpSecretGrouped,
  generateTotpSecret,
  verifyTotpCode,
} from './totp.ts';

export interface StoredLocalAccount {
  uid: string;
  name: string;
  nickname: string;
  username: string;
  gmail: string;
  location: string;
  referredByCode?: string;
  ownReferralCode: string;
  passwordSalt: string;
  passwordHash: string;
  authenticatorEnabled?: boolean;
  authenticatorSecret?: string;
  authenticatorPendingSecret?: string;
  authenticatorEnabledAt?: string;
  lastTotpStep?: number;
  createdAt: string;
}

export interface PublicLocalAccount {
  uid: string;
  name: string;
  nickname: string;
  username: string;
  gmail: string;
  location: string;
  referredByCode?: string;
  ownReferralCode: string;
  isAdmin: boolean;
  authenticatorEnabled: boolean;
  createdAt: string;
}

interface PendingAuthenticatorEnrollment {
  draft: AuthRegistrationDraft;
  secret: string;
  expiresAtMs: number;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function toPublicAccount(account: StoredLocalAccount): PublicLocalAccount {
  return {
    uid: account.uid,
    name: account.name,
    nickname: account.nickname,
    username: account.username,
    gmail: account.gmail,
    location: account.location,
    referredByCode: account.referredByCode,
    ownReferralCode: account.ownReferralCode,
    isAdmin: account.gmail === 'blessedogle52@gmail.com',
    authenticatorEnabled: Boolean(account.authenticatorEnabled),
    createdAt: account.createdAt,
  };
}

export class LocalAuthStore {
  private readonly accounts = new Map<string, StoredLocalAccount>();
  private readonly pendingEnrollments = new Map<string, PendingAuthenticatorEnrollment>();
  private readonly persistPath?: string;

  constructor(persistPath?: string) {
    this.persistPath = persistPath;
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && typeof item.gmail === 'string' && typeof item.passwordHash === 'string') {
              this.accounts.set(item.gmail.toLowerCase(), item as StoredLocalAccount);
            }
          }
        }
      } catch {
        // Ignore corrupt runtime auth cache and start clean
      }
    }
  }

  private save() {
    if (!this.persistPath) return;
    try {
      const payload = JSON.stringify(Array.from(this.accounts.values()), null, 2);
      fs.writeFileSync(this.persistPath, payload, { mode: 0o600 });
    } catch {
      // Non-fatal if container path is read-only
    }
  }

  private findByUid(uid: string): StoredLocalAccount | undefined {
    for (const acc of this.accounts.values()) {
      if (acc.uid === uid) return acc;
    }
    return undefined;
  }

  private verifyPasswordForAccount(account: StoredLocalAccount, password: string): boolean {
    const computedHex = hashPassword(password, account.passwordSalt);
    const computedBuf = Buffer.from(computedHex, 'hex');
    const storedBuf = Buffer.from(account.passwordHash, 'hex');
    return computedBuf.length === storedBuf.length && crypto.timingSafeEqual(computedBuf, storedBuf);
  }

  private createRecord(
    clean: AuthRegistrationDraft,
    extra?: { authenticatorSecret?: string; authenticatorEnabled?: boolean; lastTotpStep?: number }
  ): StoredLocalAccount {
    const emailDigest = crypto.createHash('sha256').update(clean.gmail).digest('hex');
    const uid = `app_${emailDigest.slice(0, 16)}`;
    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(clean.password, passwordSalt);
    const username = deriveSafeUsername(clean.nickname, clean.name, clean.gmail, uid.slice(4, 10));
    const ownReferralCode = `VERI-${uid.slice(4, 10).toUpperCase()}`;

    const record: StoredLocalAccount = {
      uid,
      name: clean.name,
      nickname: clean.nickname,
      username,
      gmail: clean.gmail,
      location: clean.location,
      referredByCode: normalizeReferralCode(clean.referralCode) || undefined,
      ownReferralCode,
      passwordSalt,
      passwordHash,
      authenticatorEnabled: Boolean(extra?.authenticatorEnabled),
      authenticatorSecret: extra?.authenticatorSecret,
      authenticatorEnabledAt: extra?.authenticatorEnabled ? new Date().toISOString() : undefined,
      lastTotpStep: extra?.lastTotpStep,
      createdAt: new Date().toISOString(),
    };

    this.accounts.set(clean.gmail, record);
    this.save();
    return record;
  }

  getAccountByUid(uid: string): PublicLocalAccount | null {
    const found = this.findByUid(uid);
    return found ? toPublicAccount(found) : null;
  }

  getAuthenticatorStatus(rawGmail: string):
    | { ok: true; registered: boolean; authenticatorEnabled: boolean }
    | { ok: false; status: number; error: string } {
    const check = validateGmailAddress(rawGmail);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }
    const existing = this.accounts.get(check.gmail);
    return {
      ok: true,
      registered: Boolean(existing),
      authenticatorEnabled: Boolean(existing?.authenticatorEnabled),
    };
  }

  register(input: AuthRegistrationDraft):
    | { ok: true; account: PublicLocalAccount }
    | { ok: false; status: number; error: string } {
    const check = validateAuthRegistrationInput(input);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }

    const clean = check.value;
    if (this.accounts.has(clean.gmail)) {
      return {
        ok: false,
        status: 409,
        error: 'This Gmail is already registered. Switch to Sign In and enter your password.',
      };
    }

    const record = this.createRecord(clean);
    return { ok: true, account: toPublicAccount(record) };
  }

  login(gmail: string, password: string):
    | { ok: true; account: PublicLocalAccount }
    | { ok: false; status: number; error: string } {
    const check = validateAuthLoginInput(gmail, password);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }

    const existing = this.accounts.get(check.gmail);
    if (!existing) {
      return {
        ok: false,
        status: 401,
        error: 'No account found for this Gmail. Register first or use the Authenticator tab.',
      };
    }

    if (!this.verifyPasswordForAccount(existing, check.password)) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid Gmail or password.',
      };
    }

    return { ok: true, account: toPublicAccount(existing) };
  }

  beginAuthenticatorRegistration(
    input: AuthRegistrationDraft,
    nowMs = Date.now()
  ):
    | {
        ok: true;
        enrollmentToken: string;
        gmail: string;
        secretGrouped: string;
        otpauthUri: string;
      }
    | { ok: false; status: number; error: string } {
    const check = validateAuthRegistrationInput(input);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }
    const clean = check.value;
    if (this.accounts.has(clean.gmail)) {
      return {
        ok: false,
        status: 409,
        error: 'This Gmail is already registered. Sign in with your 6-digit Authenticator code or password.',
      };
    }

    // Purge expired enrollment records
    for (const [token, entry] of this.pendingEnrollments.entries()) {
      if (entry.expiresAtMs <= nowMs) {
        this.pendingEnrollments.delete(token);
      }
    }

    const enrollmentToken = crypto.randomBytes(24).toString('hex');
    const secret = generateTotpSecret(20);
    this.pendingEnrollments.set(enrollmentToken, {
      draft: clean,
      secret,
      expiresAtMs: nowMs + 15 * 60_000,
    });

    return {
      ok: true,
      enrollmentToken,
      gmail: clean.gmail,
      secretGrouped: formatTotpSecretGrouped(secret),
      otpauthUri: buildOtpAuthUri({ accountName: clean.gmail, secret }),
    };
  }

  completeAuthenticatorRegistration(
    enrollmentToken: string,
    code: string,
    nowMs = Date.now()
  ):
    | { ok: true; account: PublicLocalAccount }
    | { ok: false; status: number; error: string } {
    const entry = this.pendingEnrollments.get(enrollmentToken);
    if (!entry || entry.expiresAtMs <= nowMs) {
      this.pendingEnrollments.delete(enrollmentToken);
      return {
        ok: false,
        status: 400,
        error: 'Authenticator setup session expired. Please generate a new setup key.',
      };
    }

    if (this.accounts.has(entry.draft.gmail)) {
      this.pendingEnrollments.delete(enrollmentToken);
      return {
        ok: false,
        status: 409,
        error: 'This Gmail is already registered.',
      };
    }

    const verified = verifyTotpCode(entry.secret, code, { timestampMs: nowMs, window: 1 });
    if (!verified.valid) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid 6-digit authenticator code. Check your clock and enter the current code.',
      };
    }

    this.pendingEnrollments.delete(enrollmentToken);
    const record = this.createRecord(entry.draft, {
      authenticatorSecret: entry.secret,
      authenticatorEnabled: true,
      lastTotpStep: verified.matchedStep,
    });
    return { ok: true, account: toPublicAccount(record) };
  }

  beginAuthenticatorSetupForPasswordAccount(
    gmail: string,
    password: string
  ):
    | {
        ok: true;
        account: PublicLocalAccount;
        secretGrouped: string;
        otpauthUri: string;
      }
    | { ok: false; status: number; error: string } {
    const loginRes = this.login(gmail, password);
    if (!loginRes.ok) {
      return loginRes;
    }
    const setupRes = this.beginAuthenticatorSetupByUid(loginRes.account.uid);
    if (!setupRes.ok) {
      return setupRes;
    }
    return {
      ok: true,
      account: loginRes.account,
      secretGrouped: setupRes.secretGrouped,
      otpauthUri: setupRes.otpauthUri,
    };
  }

  beginAuthenticatorSetupByUid(uid: string):
    | {
        ok: true;
        gmail: string;
        secretGrouped: string;
        otpauthUri: string;
      }
    | { ok: false; status: number; error: string } {
    const existing = this.findByUid(uid);
    if (!existing) {
      return { ok: false, status: 404, error: 'Account not found.' };
    }
    const secret = generateTotpSecret(20);
    existing.authenticatorPendingSecret = secret;
    this.save();

    return {
      ok: true,
      gmail: existing.gmail,
      secretGrouped: formatTotpSecretGrouped(secret),
      otpauthUri: buildOtpAuthUri({ accountName: existing.gmail, secret }),
    };
  }

  confirmAuthenticatorSetupByUid(
    uid: string,
    code: string,
    nowMs = Date.now()
  ):
    | { ok: true; account: PublicLocalAccount }
    | { ok: false; status: number; error: string } {
    const existing = this.findByUid(uid);
    if (!existing) {
      return { ok: false, status: 404, error: 'Account not found.' };
    }
    if (!existing.authenticatorPendingSecret) {
      return {
        ok: false,
        status: 400,
        error: 'No pending authenticator setup found. Start setup first to get a QR code.',
      };
    }

    const verified = verifyTotpCode(existing.authenticatorPendingSecret, code, {
      timestampMs: nowMs,
      window: 1,
    });
    if (!verified.valid) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid 6-digit authenticator code. Enter the current code from your authenticator app.',
      };
    }

    existing.authenticatorSecret = existing.authenticatorPendingSecret;
    existing.authenticatorPendingSecret = undefined;
    existing.authenticatorEnabled = true;
    existing.authenticatorEnabledAt = new Date(nowMs).toISOString();
    existing.lastTotpStep = verified.matchedStep;
    this.save();

    return { ok: true, account: toPublicAccount(existing) };
  }

  disableAuthenticatorByUid(
    uid: string,
    verification: { code?: string; password?: string },
    nowMs = Date.now()
  ):
    | { ok: true; account: PublicLocalAccount }
    | { ok: false; status: number; error: string } {
    const existing = this.findByUid(uid);
    if (!existing) {
      return { ok: false, status: 404, error: 'Account not found.' };
    }

    const codeValid =
      Boolean(verification.code) &&
      Boolean(existing.authenticatorSecret) &&
      verifyTotpCode(existing.authenticatorSecret!, verification.code!, {
        timestampMs: nowMs,
        window: 1,
      }).valid;

    const passValid =
      Boolean(verification.password) &&
      this.verifyPasswordForAccount(existing, verification.password!);

    if (!codeValid && !passValid) {
      return {
        ok: false,
        status: 401,
        error: 'Enter your current 6-digit authenticator code or password to disable Authenticator.',
      };
    }

    existing.authenticatorEnabled = false;
    existing.authenticatorSecret = undefined;
    existing.authenticatorPendingSecret = undefined;
    existing.authenticatorEnabledAt = undefined;
    existing.lastTotpStep = undefined;
    this.save();

    return { ok: true, account: toPublicAccount(existing) };
  }

  loginWithAuthenticator(
    rawGmail: string,
    code: string,
    nowMs = Date.now()
  ):
    | { ok: true; account: PublicLocalAccount }
    | { ok: false; status: number; error: string } {
    const check = validateGmailAddress(rawGmail);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }

    const existing = this.accounts.get(check.gmail);
    if (!existing) {
      return {
        ok: false,
        status: 401,
        error: 'No account found for this Gmail. Register with Authenticator below to create your account.',
      };
    }

    if (!existing.authenticatorEnabled || !existing.authenticatorSecret) {
      return {
        ok: false,
        status: 400,
        error: 'Authenticator is not enabled for this Gmail yet. Verify your password once to link your authenticator app.',
      };
    }

    const verified = verifyTotpCode(existing.authenticatorSecret, code, {
      timestampMs: nowMs,
      window: 1,
      lastAcceptedStep: existing.lastTotpStep,
    });
    if (!verified.valid) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid or already used 6-digit authenticator code. Wait for the next code and try again.',
      };
    }

    existing.lastTotpStep = verified.matchedStep;
    this.save();
    return { ok: true, account: toPublicAccount(existing) };
  }

  updatePasswordByUid(
    uid: string,
    newPassword: string
  ): { ok: true } | { ok: false; status: number; error: string } {
    const check = validatePasswordInput(newPassword);
    if (!check.ok) {
      return { ok: false, status: 400, error: check.error };
    }
    const existing = this.findByUid(uid);
    if (!existing) {
      return { ok: false, status: 404, error: 'Account not found.' };
    }
    const newSalt = crypto.randomBytes(16).toString('hex');
    existing.passwordSalt = newSalt;
    existing.passwordHash = hashPassword(newPassword, newSalt);
    this.save();
    return { ok: true };
  }
}

export class SessionTokenAuthority {
  private readonly secretKey: Buffer;

  constructor(envSecret?: string) {
    this.secretKey =
      envSecret && envSecret.trim().length >= 16
        ? crypto.createHash('sha256').update(envSecret.trim()).digest()
        : crypto.randomBytes(32);
  }

  issue(uid: string, gmail: string, ttlMs = 24 * 60 * 60 * 1000): string {
    const payload = {
      uid,
      gmail: gmail.toLowerCase(),
      exp: Date.now() + ttlMs,
    };
    const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', this.secretKey).update(body).digest('base64url');
    return `${body}.${sig}`;
  }

  verify(token: string | undefined | null): { uid: string; gmail: string } | null {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    if (!body || !sig) return null;

    const expectedSig = crypto.createHmac('sha256', this.secretKey).update(body).digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
        uid?: string;
        gmail?: string;
        exp?: number;
      };
      if (!parsed.uid || !parsed.gmail || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
        return null;
      }
      return { uid: parsed.uid, gmail: parsed.gmail };
    } catch {
      return null;
    }
  }
}
