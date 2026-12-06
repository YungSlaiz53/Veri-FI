import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveSafeUsername,
  formatLocationLabel,
  LOCATION_OPTIONS,
  normalizeReferralCode,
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
