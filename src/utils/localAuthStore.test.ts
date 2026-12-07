import assert from 'node:assert/strict';
import test from 'node:test';
import { LocalAuthStore } from './localAuthStore.ts';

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
  assert.equal('passwordHash' in reg.account, false);
  assert.equal('passwordSalt' in reg.account, false);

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
