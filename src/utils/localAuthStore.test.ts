import assert from 'node:assert/strict';
import test from 'node:test';
import { LocalAuthStore, SessionTokenAuthority } from './localAuthStore.ts';
import { generateTotpCode } from './totp.ts';

function extractSecretFromOtpAuthUri(uri: string): string {
  const match = uri.match(/secret=([A-Z2-7]+)/);
  assert.ok(match && match[1], 'otpauth URI must include Base32 secret');
  return match[1];
}

test('LocalAuthStore registers with scrypt hashing, rejects duplicate emails, and verifies login', () => {
  const store = new LocalAuthStore();

  const reg = store.register({
    name: 'Amara Okafor',
    nickname: 'AmaraSol',
    gmail: 'Amara.Okafor@gmail.com',
    password: 'StrongPassword99!',
    referralCode: 'veri-maya99',
    location: 'ng',
  });

  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  assert.equal(reg.account.gmail, 'amara.okafor@gmail.com');
  assert.equal(reg.account.location, 'NG');
  assert.equal(reg.account.referredByCode, 'VERI-MAYA99');
  assert.equal(reg.account.authenticatorEnabled, false);
  assert.equal('passwordHash' in reg.account, false);
  assert.equal('passwordSalt' in reg.account, false);
  assert.equal('authenticatorSecret' in reg.account, false);

  const dup = store.register({
    name: 'Amara Two',
    nickname: 'Amara2',
    gmail: 'amara.okafor@gmail.com',
    password: 'AnotherPassword12',
    location: 'US',
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.status, 409);

  const badPass = store.login('amara.okafor@gmail.com', 'WrongPass123');
  assert.equal(badPass.ok, false);
  if (!badPass.ok) assert.equal(badPass.status, 401);

  const okLogin = store.login('AMARA.OKAFOR@gmail.com', 'StrongPassword99!');
  assert.equal(okLogin.ok, true);
  if (okLogin.ok) {
    assert.equal(okLogin.account.uid, reg.account.uid);
    assert.equal(okLogin.account.nickname, 'AmaraSol');
  }
});

test('LocalAuthStore Authenticator registration, TOTP login, replay guard, and disable flow', () => {
  const store = new LocalAuthStore();
  const baseTime = 1_700_000_040_000;

  const begin = store.beginAuthenticatorRegistration(
    {
      name: 'David Oglekwu',
      nickname: 'DavidSol',
      gmail: 'oglekwudavid@gmail.com',
      password: 'Password1234!',
      location: 'NG',
    },
    baseTime
  );
  assert.equal(begin.ok, true);
  if (!begin.ok) return;

  const secret = extractSecretFromOtpAuthUri(begin.otpauthUri);
  const setupCode = generateTotpCode(secret, baseTime);

  const badComplete = store.completeAuthenticatorRegistration(begin.enrollmentToken, '000000', baseTime);
  assert.equal(badComplete.ok, false);

  const completed = store.completeAuthenticatorRegistration(begin.enrollmentToken, setupCode, baseTime);
  assert.equal(completed.ok, true);
  if (!completed.ok) return;
  assert.equal(completed.account.gmail, 'oglekwudavid@gmail.com');
  assert.equal(completed.account.authenticatorEnabled, true);
  assert.equal('authenticatorSecret' in completed.account, false);

  // Replaying the same 30s code step on login is blocked
  const replayLogin = store.loginWithAuthenticator('oglekwudavid@gmail.com', setupCode, baseTime);
  assert.equal(replayLogin.ok, false);

  // Next 30s step succeeds
  const nextTime = baseTime + 30_000;
  const nextCode = generateTotpCode(secret, nextTime);
  const okLogin = store.loginWithAuthenticator('oglekwudavid@gmail.com', nextCode, nextTime);
  assert.equal(okLogin.ok, true);
  if (okLogin.ok) {
    assert.equal(okLogin.account.uid, completed.account.uid);
    assert.equal(okLogin.account.authenticatorEnabled, true);
  }

  // Disabling with wrong code fails, valid code in next step succeeds
  const disableTime = nextTime + 30_000;
  const badDisable = store.disableAuthenticatorByUid(completed.account.uid, { code: '111111' }, disableTime);
  assert.equal(badDisable.ok, false);

  const disableCode = generateTotpCode(secret, disableTime);
  const okDisable = store.disableAuthenticatorByUid(completed.account.uid, { code: disableCode }, disableTime);
  assert.equal(okDisable.ok, true);
  if (okDisable.ok) {
    assert.equal(okDisable.account.authenticatorEnabled, false);
  }
});

test('SessionTokenAuthority signs, verifies, and rejects tampered or expired Bearer tokens', () => {
  const authority = new SessionTokenAuthority();
  const token = authority.issue('app_1234', 'oglekwudavid@gmail.com', 60_000);
  const verified = authority.verify(token);
  assert.deepEqual(verified, { uid: 'app_1234', gmail: 'oglekwudavid@gmail.com' });

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(authority.verify(tampered), null);

  const expired = authority.issue('app_1234', 'oglekwudavid@gmail.com', -1000);
  assert.equal(authority.verify(expired), null);
});
