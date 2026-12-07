export interface WalletProviderErrorShape {
  code?: number | string;
  message?: string;
}

export function extractWalletErrorDetails(err: unknown): {
  code?: number | string;
  message: string;
} {
  if (err instanceof Error) {
    const withCode = err as Error & { code?: number | string };
    return { code: withCode.code, message: err.message || String(err) };
  }
  if (err && typeof err === 'object') {
    const obj = err as WalletProviderErrorShape;
    const msg =
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message.trim()
        : JSON.stringify(obj);
    return { code: obj.code, message: msg };
  }
  if (typeof err === 'string' && err.trim()) {
    return { message: err.trim() };
  }
  return { message: 'Unable to communicate with browser wallet extension.' };
}

export function isWalletNoAccountError(err: unknown): boolean {
  const { message } = extractWalletErrorDetails(err);
  const lower = message.toLowerCase();
  return (
    lower.includes('wallet must has at least one account') ||
    lower.includes('wallet must have at least one account') ||
    lower.includes('at least one account') ||
    lower.includes('no accounts found') ||
    lower.includes('no active account')
  );
}

export function isRecoverableWalletExtensionRejection(err: unknown): boolean {
  const { code, message } = extractWalletErrorDetails(err);
  const lower = message.toLowerCase();
  if (isWalletNoAccountError(err)) return true;
  if (Number(code) === 4001 && (lower.includes('wallet') || lower.includes('account') || lower.includes('reject'))) {
    return true;
  }
  return false;
}

export function formatWalletExtensionError(err: unknown, providerName = 'Wallet'): string {
  const { code, message } = extractWalletErrorDetails(err);
  const lower = message.toLowerCase();

  if (isWalletNoAccountError(err)) {
    return `${providerName} has no active account yet. Open your ${providerName} extension, unlock or create an account on Solana Devnet, and try again — or keep exploring with the Simulated Demo Wallet.`;
  }

  if (Number(code) === 4001 || lower.includes('user rejected') || lower.includes('user denied')) {
    return `${providerName} request was cancelled in your wallet extension.`;
  }

  return message || `Unable to connect to ${providerName}.`;
}
