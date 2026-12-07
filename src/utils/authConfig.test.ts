import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveSafeUsername,
  extractFirebaseAuthCode,
  formatGoogleAuthErrorMessage,
  formatLocationLabel,
  isFirebaseAuthFallbackCode,
  LOCATION_OPTIONS,
  normalizeReferralCode,
  shouldOfferAuthenticatorFallback,
  validateAuthLoginInput,
  validateAuthRegistrationInput,
  validateGmailAddress,
  validatePasswordInput,
} from './authConfig';

test('validateGmailAddress accepts valid gmail and googlemail addresses and rejects non-gmail', () => {
  assert.deepEqual(validateGmailAddress('  Alex.Sol@Gmail.com '), {
    ok: true,
    gmail: 'alex.sol@gmail.com',
  });
  assert.equal(validateGmailAddress('user@googlemail.com').ok, true);
  assert.equal(validateGmailAddress('user@yahoo.com').ok, false);
  assert.equal(validateGmailAddress('').ok, false);
});

test('validateAuthRegistrationInput validates all 6 registration fields with optional referral code', () => {
  const validWithoutRef = validateAuthRegistrationInput({
    name: 'Alex Rivera',
    nickname: 'AlexSol',
    gmail: 'alex@gmail.com',
    password: 'secret123',
    referralCode: '',
    location: 'GB',
  });
  assert.equal(validWithoutRef.ok, true);
  if (validWithoutRef.ok) {
    assert.equal(validWithoutRef.value.referralCode, undefined);
    assert.equal(validWithoutRef.value.location, 'GB');
  }

  const validWithRef = validateAuthRegistrationInput({
    name: 'Alex Rivera',
    nickname: 'AlexSol',
    gmail: 'alex@gmail.com',
    password: 'secret123',
    referralCode: 'veri-maya99',
    location: 'US',
  });
  assert.equal(validWithRef.ok, true);
  if (validWithRef.ok) {
    assert.equal(validWithRef.value.referralCode, 'VERI-MAYA99');
  }

  assert.equal(
    validateAuthRegistrationInput({
      name: 'Alex Rivera',
      nickname: 'AlexSol',
      gmail: 'alex@gmail.com',
      password: '123',
      location: 'US',
    }).ok,
    false
  );
  assert.equal(
    validateAuthRegistrationInput({
      name: 'A',
      nickname: 'AlexSol',
      gmail: 'alex@gmail.com',
      password: 'secret123',
      location: 'US',
    }).ok,
    false
  );
  assert.equal(
    validateAuthRegistrationInput({
      name: 'Alex Rivera',
      nickname: 'X',
      gmail: 'alex@gmail.com',
      password: 'secret123',
      location: 'US',
    }).ok,
    false
  );
  assert.equal(
    validateAuthRegistrationInput({
      name: 'Alex Rivera',
      nickname: 'AlexSol',
      gmail: 'alex@gmail.com',
      password: 'secret123',
      referralCode: 'bad code!',
      location: 'US',
    }).ok,
    false
  );
  assert.equal(
    validateAuthRegistrationInput({
      name: 'Alex Rivera',
      nickname: 'AlexSol',
      gmail: 'alex@gmail.com',
      password: 'secret123',
      location: 'MARS',
    }).ok,
    false
  );
});

test('validateAuthLoginInput and validatePasswordInput enforce gmail and minimum password length', () => {
  assert.equal(validatePasswordInput('12345').ok, false);
  assert.equal(validatePasswordInput('123456').ok, true);
  assert.equal(validateAuthLoginInput('user@gmail.com', '12345').ok, false);
  assert.equal(validateAuthLoginInput('user@outlook.com', 'secret123').ok, false);
  assert.deepEqual(validateAuthLoginInput('User@Gmail.com', 'secret123'), {
    ok: true,
    gmail: 'user@gmail.com',
    password: 'secret123',
  });
});

test('location options and username derivation adhere to Firestore constraints', () => {
  assert.ok(LOCATION_OPTIONS.length >= 10);
  for (const loc of LOCATION_OPTIONS) {
    assert.ok(loc.code.length >= 2 && loc.code.length <= 16);
  }
  assert.equal(formatLocationLabel('NG'), 'Nigeria');
  assert.equal(normalizeReferralCode('  veri-01 '), 'VERI-01');

  const derived = deriveSafeUsername('Al', 'Al', 'al@gmail.com', 'abc123');
  assert.ok(derived.length >= 3 && derived.length <= 32);
  assert.match(derived, /^[a-zA-Z0-9_]+$/);
});

test('extractFirebaseAuthCode and isFirebaseAuthFallbackCode handle unauthorized-domain and operation-not-allowed', () => {
  const unauthErr = Object.assign(new Error('Firebase: Error (auth/unauthorized-domain).'), {
    code: 'auth/unauthorized-domain',
  });
  assert.equal(extractFirebaseAuthCode(unauthErr), 'auth/unauthorized-domain');
  assert.equal(isFirebaseAuthFallbackCode(unauthErr), true);

  const msgOnlyErr = new Error('Firebase: Error (auth/unauthorized-domain).');
  assert.equal(extractFirebaseAuthCode(msgOnlyErr), 'auth/unauthorized-domain');
  assert.equal(isFirebaseAuthFallbackCode(msgOnlyErr), true);

  const opNotAllowed = { code: 'auth/operation-not-allowed' };
  assert.equal(isFirebaseAuthFallbackCode(opNotAllowed), true);

  const wrongPassword = { code: 'auth/wrong-password' };
  assert.equal(isFirebaseAuthFallbackCode(wrongPassword), false);
});

test('formatGoogleAuthErrorMessage explains Firebase domain policy and enables Authenticator fallback CTA', () => {
  const unauthErr = Object.assign(new Error('Firebase: Error (auth/unauthorized-domain).'), {
    code: 'auth/unauthorized-domain',
  });
  const signInMsg = formatGoogleAuthErrorMessage(unauthErr, {
    currentHostname: 'ais-pre-demo.run.app',
    projectId: 'yarling-pottery-czbz0',
    isGmailConnect: false,
  });
  assert.match(signInMsg, /ais-pre-demo\.run\.app/);
  assert.match(signInMsg, /Authorized domains/);
  assert.match(signInMsg, /Veri-Fi Authenticator/);
  assert.equal(shouldOfferAuthenticatorFallback(signInMsg), true);

  const gmailMsg = formatGoogleAuthErrorMessage(unauthErr, {
    currentHostname: 'custom.example.com',
    projectId: 'yarling-pottery-czbz0',
    isGmailConnect: true,
  });
  assert.match(gmailMsg, /custom\.example\.com/);
  assert.match(gmailMsg, /Authorized domains/);
});

