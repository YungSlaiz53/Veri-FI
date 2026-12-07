export const GMAIL_SCOPES: readonly string[] = [
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
];

export interface GmailComposeDraft {
  to: string;
  subject: string;
  body: string;
}

export function encodeUtf8Base64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function validateGmailComposeDraft(draft: GmailComposeDraft):
  | { ok: true; value: GmailComposeDraft }
  | { ok: false; error: string } {
  const to = sanitizeHeaderValue(draft.to);
  const subject = sanitizeHeaderValue(draft.subject);
  const body = draft.body.trim();

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { ok: false, error: 'Enter a valid recipient email address.' };
  }
  if (!subject) {
    return { ok: false, error: 'Enter an email subject.' };
  }
  if (!body) {
    return { ok: false, error: 'Email message body cannot be empty.' };
  }
  return {
    ok: true,
    value: { to, subject, body },
  };
}

export function buildRawGmailMessage(draft: GmailComposeDraft): string {
  const to = sanitizeHeaderValue(draft.to);
  const subject = sanitizeHeaderValue(draft.subject);
  const rfc2822 = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'MIME-Version: 1.0',
    '',
    draft.body.trim(),
  ].join('\r\n');

  return encodeUtf8Base64Url(rfc2822);
}

export function extractGmailHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  headerName: string
): string {
  if (!headers) return '';
  const target = headerName.toLowerCase();
  const found = headers.find((h) => h.name?.toLowerCase() === target);
  return found?.value?.trim() || '';
}
