import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(raw: string): Uint8Array {
  const cleaned = raw.replace(/[\s=-]+/g, '').toUpperCase();
  if (!cleaned) {
    throw new Error('Authenticator secret cannot be empty.');
  }

  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < cleaned.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) {
      throw new Error('Invalid Base32 character in authenticator secret.');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return new Uint8Array(output);
}

export function generateTotpSecret(byteLength = 20): string {
  return base32Encode(crypto.randomBytes(byteLength));
}

export function formatTotpSecretGrouped(secret: string): string {
  const clean = secret.replace(/[\s=-]+/g, '').toUpperCase();
  return clean.replace(/(.{4})/g, '$1 ').trim();
}

export function normalizeTotpCode(raw: string): string {
  return raw.replace(/[\s-]+/g, '').trim();
}

export function buildOtpAuthUri(params: {
  accountName: string;
  secret: string;
  issuer?: string;
}): string {
  const issuer = (params.issuer || 'Veri-Fi').trim();
  const account = params.accountName.trim();
  const cleanSecret = params.secret.replace(/[\s=-]+/g, '').toUpperCase();
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  return `otpauth://totp/${label}?secret=${cleanSecret}&issuer=${encodeURIComponent(
    issuer
  )}&algorithm=SHA1&digits=6&period=30`;
}

export function computeHotpForCounter(secretBytes: Uint8Array, counter: number, digits = 6): string {
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);

  const hmac = crypto.createHmac('sha1', Buffer.from(secretBytes)).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const mod = 10 ** digits;
  return String(binary % mod).padStart(digits, '0');
}

export function generateTotpCode(
  secret: string,
  timestampMs = Date.now(),
  periodSeconds = 30,
  digits = 6
): string {
  const secretBytes = base32Decode(secret);
  const step = Math.floor(timestampMs / 1000 / periodSeconds);
  return computeHotpForCounter(secretBytes, step, digits);
}

export function verifyTotpCode(
  secret: string,
  rawToken: string,
  options?: {
    timestampMs?: number;
    periodSeconds?: number;
    digits?: number;
    window?: number;
    lastAcceptedStep?: number;
  }
): { valid: boolean; matchedStep?: number } {
  const token = normalizeTotpCode(rawToken);
  const digits = options?.digits ?? 6;
  if (!new RegExp(`^\\d{${digits}}$`).test(token)) {
    return { valid: false };
  }

  let secretBytes: Uint8Array;
  try {
    secretBytes = base32Decode(secret);
  } catch {
    return { valid: false };
  }

  const periodSeconds = options?.periodSeconds ?? 30;
  const timestampMs = options?.timestampMs ?? Date.now();
  const window = options?.window ?? 1;
  const currentStep = Math.floor(timestampMs / 1000 / periodSeconds);
  const tokenBuf = Buffer.from(token, 'utf8');

  let matchedStep: number | undefined;
  for (let delta = -window; delta <= window; delta += 1) {
    const candidateStep = currentStep + delta;
    if (candidateStep < 0) continue;
    const expected = computeHotpForCounter(secretBytes, candidateStep, digits);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (expectedBuf.length === tokenBuf.length && crypto.timingSafeEqual(expectedBuf, tokenBuf)) {
      matchedStep = candidateStep;
    }
  }

  if (matchedStep === undefined) {
    return { valid: false };
  }

  if (options?.lastAcceptedStep !== undefined && matchedStep <= options.lastAcceptedStep) {
    return { valid: false };
  }

  return { valid: true, matchedStep };
}
