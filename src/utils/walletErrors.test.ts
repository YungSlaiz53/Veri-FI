import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractWalletErrorDetails,
  formatWalletExtensionError,
  isRecoverableWalletExtensionRejection,
  isWalletNoAccountError,
} from './walletErrors.ts';

test('formats plain { code: 4001, message: "wallet must has at least one account" } clearly', () => {
  const rawErr = { code: 4001, message: 'wallet must has at least one account' };
  assert.equal(isWalletNoAccountError(rawErr), true);
  assert.equal(isRecoverableWalletExtensionRejection(rawErr), true);

  const formatted = formatWalletExtensionError(rawErr, 'Phantom');
  assert.match(formatted, /Phantom has no active account yet/i);
  assert.match(formatted, /unlock or create an account/i);
});

test('formats user cancellation 4001 rejections without masking standard errors', () => {
  const cancelled = { code: 4001, message: 'User rejected the request.' };
  assert.equal(isWalletNoAccountError(cancelled), false);
  assert.equal(isRecoverableWalletExtensionRejection(cancelled), true);
  assert.equal(
    formatWalletExtensionError(cancelled, 'Solflare'),
    'Solflare request was cancelled in your wallet extension.'
  );

  const appError = new Error('Insufficient SOL balance');
  assert.equal(isRecoverableWalletExtensionRejection(appError), false);
  assert.deepEqual(extractWalletErrorDetails(appError), {
    code: undefined,
    message: 'Insufficient SOL balance',
  });
});
