export interface LocationOption {
  code: string;
  label: string;
}

export const LOCATION_OPTIONS: LocationOption[] = [
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'NG', label: 'Nigeria' },
  { code: 'GH', label: 'Ghana' },
  { code: 'KE', label: 'Kenya' },
  { code: 'ZA', label: 'South Africa' },
  { code: 'DE', label: 'Germany' },
  { code: 'FR', label: 'France' },
  { code: 'NL', label: 'Netherlands' },
  { code: 'ES', label: 'Spain' },
  { code: 'IT', label: 'Italy' },
  { code: 'SG', label: 'Singapore' },
  { code: 'AU', label: 'Australia' },
  { code: 'JP', label: 'Japan' },
  { code: 'IN', label: 'India' },
  { code: 'BR', label: 'Brazil' },
  { code: 'MX', label: 'Mexico' },
  { code: 'AE', label: 'United Arab Emirates' },
  { code: 'OTHER', label: 'Other / International' },
];

export const VALID_LOCATION_CODES = new Set(LOCATION_OPTIONS.map((loc) => loc.code));

export interface AuthRegistrationDraft {
  name: string;
  nickname: string;
  gmail: string;
  password: string;
  referralCode?: string;
  location: string;
}

export function formatLocationLabel(code?: string): string {
  if (!code) return 'Not specified';
  const normalized = code.trim().toUpperCase();
  const match = LOCATION_OPTIONS.find((item) => item.code === normalized);
  return match ? match.label : code;
}

export function validateGmailAddress(rawGmail: string): { ok: true; gmail: string } | { ok: false; error: string } {
  const cleaned = rawGmail.trim().toLowerCase();
  if (!cleaned) {
    return { ok: false, error: 'Gmail address is required.' };
  }
  const gmailRegex = /^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/i;
  if (!gmailRegex.test(cleaned) || cleaned.length > 254) {
    return { ok: false, error: 'Please enter a valid @gmail.com email address.' };
  }
  return { ok: true, gmail: cleaned };
}

export function validatePasswordInput(password: string): { ok: true } | { ok: false; error: string } {
  if (!password || password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  if (password.length > 128) {
    return { ok: false, error: 'Password must be 128 characters or fewer.' };
  }
  return { ok: true };
}

export function normalizeReferralCode(raw?: string): string {
  return (raw || '').trim().toUpperCase();
}

export function deriveSafeUsername(nickname: string, name: string, gmail: string, uidSuffix = ''): string {
  const candidate = (nickname || name || gmail.split('@')[0] || 'member')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const base = candidate.length >= 3 ? candidate : `${candidate || 'user'}_${uidSuffix || 'vfi'}`;
  const clean = base.replace(/[^a-z0-9_]/g, '_').slice(0, 32);
  return clean.length >= 3 ? clean : `user_${uidSuffix.slice(0, 6) || 'vfi'}`.slice(0, 32);
}

export function validateAuthRegistrationInput(
  input: AuthRegistrationDraft
): { ok: true; value: AuthRegistrationDraft } | { ok: false; error: string } {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 64) {
    return { ok: false, error: 'Name must be between 2 and 64 characters.' };
  }

  const nickname = input.nickname.trim();
  if (nickname.length < 2 || nickname.length > 32) {
    return { ok: false, error: 'Nickname must be between 2 and 32 characters.' };
  }

  const gmailCheck = validateGmailAddress(input.gmail);
  if (!gmailCheck.ok) {
    return gmailCheck;
  }

  const passwordCheck = validatePasswordInput(input.password);
  if (!passwordCheck.ok) {
    return passwordCheck;
  }

  const referralCode = normalizeReferralCode(input.referralCode);
  if (referralCode && (referralCode.length < 4 || referralCode.length > 24 || !/^[A-Z0-9_-]+$/.test(referralCode))) {
    return {
      ok: false,
      error: 'Optional referral code must be 4–24 letters, numbers, hyphens, or underscores.',
    };
  }

  const location = input.location.trim().toUpperCase();
  if (!location || !VALID_LOCATION_CODES.has(location)) {
    return { ok: false, error: 'Please select your location from the list.' };
  }

  return {
    ok: true,
    value: {
      name,
      nickname,
      gmail: gmailCheck.gmail,
      password: input.password,
      referralCode: referralCode || undefined,
      location,
    },
  };
}

export function validateAuthLoginInput(
  gmail: string,
  password: string
): { ok: true; gmail: string; password: string } | { ok: false; error: string } {
  const gmailCheck = validateGmailAddress(gmail);
  if (!gmailCheck.ok) {
    return gmailCheck;
  }
  const passwordCheck = validatePasswordInput(password);
  if (!passwordCheck.ok) {
    return passwordCheck;
  }
  return {
    ok: true,
    gmail: gmailCheck.gmail,
    password,
  };
}
