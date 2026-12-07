import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRawGmailMessage,
  encodeUtf8Base64Url,
  extractGmailHeader,
  GMAIL_SCOPES,
  sanitizeHeaderValue,
  validateGmailComposeDraft,
} from './gmailHelpers.ts';

test('GMAIL_SCOPES includes all configured Gmail OAuth scopes', () => {
  assert.equal(GMAIL_SCOPES.length, 14);
  assert.ok(GMAIL_SCOPES.includes('https://mail.google.com/'));
  assert.ok(GMAIL_SCOPES.includes('https://www.googleapis.com/auth/gmail.readonly'));
  assert.ok(GMAIL_SCOPES.includes('https://www.googleapis.com/auth/gmail.send'));
  assert.ok(GMAIL_SCOPES.includes('https://www.googleapis.com/auth/gmail.modify'));
});

test('sanitizeHeaderValue strips CRLF header injection characters', () => {
  assert.equal(
    sanitizeHeaderValue('Hello\r\nBcc: attacker@example.com'),
    'Hello Bcc: attacker@example.com'
  );
});

test('validateGmailComposeDraft enforces valid recipient, subject, and body', () => {
  const badEmail = validateGmailComposeDraft({
    to: 'not-an-email',
    subject: 'Hi',
    body: 'Body',
  });
  assert.equal(badEmail.ok, false);

  const emptySubject = validateGmailComposeDraft({
    to: 'friend@gmail.com',
    subject: '   ',
    body: 'Body',
  });
  assert.equal(emptySubject.ok, false);

  const valid = validateGmailComposeDraft({
    to: 'friend@gmail.com',
    subject: 'Veri-Fi Challenge Invite',
    body: 'Accept my Solana Devnet challenge!',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.to, 'friend@gmail.com');
  }
});

test('buildRawGmailMessage produces RFC 2822 base64url payload without + / =', () => {
  const raw = buildRawGmailMessage({
    to: 'player@gmail.com',
    subject: 'CrowdCall Prediction — ETH $5k',
    body: 'Check out this binary market on Veri-Fi.',
  });
  assert.ok(raw.length > 20);
  assert.ok(!raw.includes('+'));
  assert.ok(!raw.includes('/'));
  assert.ok(!raw.includes('='));

  const decoded = Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  assert.ok(decoded.includes('To: player@gmail.com\r\n'));
  assert.ok(decoded.includes('Subject: CrowdCall Prediction — ETH $5k\r\n'));
  assert.ok(decoded.includes('Check out this binary market on Veri-Fi.'));
});

test('encodeUtf8Base64Url encodes Unicode characters accurately', () => {
  const encoded = encodeUtf8Base64Url('Veri-Fi • 100% ✅');
  const decoded = Buffer.from(encoded.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  assert.equal(decoded, 'Veri-Fi • 100% ✅');
});

test('extractGmailHeader matches case-insensitively', () => {
  const headers = [
    { name: 'Subject', value: 'Welcome to Veri-Fi' },
    { name: 'From', value: 'Alice <alice@gmail.com>' },
  ];
  assert.equal(extractGmailHeader(headers, 'subject'), 'Welcome to Veri-Fi');
  assert.equal(extractGmailHeader(headers, 'FROM'), 'Alice <alice@gmail.com>');
  assert.equal(extractGmailHeader(headers, 'Date'), '');
});
