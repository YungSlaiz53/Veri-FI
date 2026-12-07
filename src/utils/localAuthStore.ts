import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  deriveSafeUsername,
  normalizeReferralCode,
  validateAuthLoginInput,
  validateAuthRegistrationInput,
  type AuthRegistrationDraft,
} from './authConfig.ts';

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
  createdAt: string;
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function toPublicAccount(account: StoredLocalAccount): PublicLocalAccount {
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
    createdAt: account.createdAt,
  };
}

export class LocalAuthStore {
  private readonly accounts = new Map<string, StoredLocalAccount>();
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
      createdAt: new Date().toISOString(),
    };

    this.accounts.set(clean.gmail, record);
    this.save();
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
        error: 'No account found for this Gmail. Register first or use Sign in with Google.',
      };
    }

    const computedHex = hashPassword(check.password, existing.passwordSalt);
    const computedBuf = Buffer.from(computedHex, 'hex');
    const storedBuf = Buffer.from(existing.passwordHash, 'hex');
    if (computedBuf.length !== storedBuf.length || !crypto.timingSafeEqual(computedBuf, storedBuf)) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid Gmail or password.',
      };
    }

    return { ok: true, account: toPublicAccount(existing) };
  }
}
