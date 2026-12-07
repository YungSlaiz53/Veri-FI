import assert from 'node:assert/strict';
import test from 'node:test';
import {
  base32Decode,
  base32Encode,
  buildOtpAuthUri,
  formatTotpSecretGrouped,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} from './totp.ts';

test('Base32 encodes and decodes RFC 4648 test vectors accurately', () => {
  const raw = new TextEncoder().encode('12345678901234567890');
  const encoded = base32Encode(raw);
  assert.equal(encoded, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  const decoded = base32Decode(encoded);
  assert.equal(new TextDecoder().decode(decoded), '12345678901234567890');
});

test('RFC 6238 SHA1 TOTP test vector at T=59s matches 94287082 mod 1e6 = 287082', () => {
  const secret = base32Encode(new TextEncoder().encode('12345678901234567890'));
  const code = generateTotpCode(secret, 59_000, 30, 6);
  assert.equal(code, '287082');

  const ok = verifyTotpCode(secret, '287082', { timestampMs: 59_000, window: 0 });
  assert.equal(ok.valid, true);
  assert.equal(ok.matchedStep, 1);
});

test('verifyTotpCode allows ±1 step clock skew and blocks step replay', () => {
  const secret = generateTotpSecret();
  const t0 = 1_700_000_010_000;
  const codeAtT0 = generateTotpCode(secret, t0);

  // Within next 30s step (drift +1)
  const driftAccept = verifyTotpCode(secret, codeAtT0, {
    timestampMs: t0 + 30_000,
    window: 1,
  });
  assert.equal(driftAccept.valid, true);
  assert.ok(typeof driftAccept.matchedStep === 'number');

  // Replaying same step after lastAcceptedStep recorded is rejected
  const replay = verifyTotpCode(secret, codeAtT0, {
    timestampMs: t0 + 30_000,
    window: 1,
    lastAcceptedStep: driftAccept.matchedStep,
  });
  assert.equal(replay.valid, false);

  // Invalid format rejected
  assert.equal(verifyTotpCode(secret, 'abc123', { timestampMs: t0 }).valid, false);
});

test('buildOtpAuthUri produces Google Authenticator compatible otpauth URI', () => {
  const secret = 'JBSWY3DPEHPK3PXP';
  const uri = buildOtpAuthUri({ accountName: 'oglekwudavid@gmail.com', secret });
  assert.equal(
    uri,
    'otpauth://totp/Veri-Fi:oglekwudavid%40gmail.com?secret=JBSWY3DPEHPK3PXP&issuer=Veri-Fi&algorithm=SHA1&digits=6&period=30'
  );
  assert.equal(formatTotpSecretGrouped(secret), 'JBSW Y3DP EHPK 3PXP');
});
