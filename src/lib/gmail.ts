import { GoogleAuthProvider } from 'firebase/auth';
import {
  buildRawGmailMessage,
  extractGmailHeader,
  GMAIL_SCOPES,
  type GmailComposeDraft,
} from '../utils/gmailHelpers';

// Strictly in-memory OAuth access token store (never stored in localStorage/sessionStorage).
let cachedGmailAccessToken: string | null = null;

export function setGmailAccessToken(token: string | null): void {
  cachedGmailAccessToken = token && token.trim() ? token.trim() : null;
}

export function getGmailAccessToken(): string | null {
  return cachedGmailAccessToken;
}

export function clearGmailAccessToken(): void {
  cachedGmailAccessToken = null;
}

export function createBasicGoogleSignInProvider(loginHint?: string): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  const params: Record<string, string> = {
    prompt: 'select_account',
  };
  if (loginHint && loginHint.trim()) {
    params.login_hint = loginHint.trim();
  }
  provider.setCustomParameters(params);
  return provider;
}

export function createGmailGoogleProvider(loginHint?: string): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of GMAIL_SCOPES) {
    provider.addScope(scope);
  }
  const params: Record<string, string> = {
    prompt: 'select_account consent',
  };
  if (loginHint && loginHint.trim()) {
    params.login_hint = loginHint.trim();
  }
  provider.setCustomParameters(params);
  return provider;
}

export interface GmailProfileSummary {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  labelIds: string[];
}

async function gmailFetchJson<T>(accessToken: string, url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiMsg =
      (payload as { error?: { message?: string } })?.error?.message ||
      `Gmail API request failed (${res.status})`;
    if (res.status === 401) {
      clearGmailAccessToken();
      throw new Error('Gmail session expired or unauthorized. Please reconnect your Google account.');
    }
    throw new Error(apiMsg);
  }
  return payload as T;
}

export async function fetchGmailProfile(accessToken: string): Promise<GmailProfileSummary> {
  const data = await gmailFetchJson<{
    emailAddress?: string;
    messagesTotal?: number;
    threadsTotal?: number;
  }>(accessToken, 'https://gmail.googleapis.com/gmail/v1/users/me/profile');

  return {
    emailAddress: data.emailAddress || '',
    messagesTotal: Number(data.messagesTotal || 0),
    threadsTotal: Number(data.threadsTotal || 0),
  };
}

export async function fetchGmailMessages(
  accessToken: string,
  options?: { maxResults?: number; query?: string }
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams();
  params.set('maxResults', String(options?.maxResults ?? 8));
  if (options?.query?.trim()) {
    params.set('q', options.query.trim());
  }

  const list = await gmailFetchJson<{
    messages?: Array<{ id: string; threadId: string }>;
  }>(accessToken, `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`);

  const refs = Array.isArray(list.messages) ? list.messages : [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.map((ref) =>
      gmailFetchJson<{
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        payload?: { headers?: Array<{ name?: string; value?: string }> };
      }>(
        accessToken,
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          ref.id
        )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`
      )
    )
  );

  return details.map((item) => {
    const headers = item.payload?.headers;
    return {
      id: item.id,
      threadId: item.threadId,
      subject: extractGmailHeader(headers, 'Subject') || '(No subject)',
      from: extractGmailHeader(headers, 'From') || 'Unknown sender',
      date: extractGmailHeader(headers, 'Date') || '',
      snippet: item.snippet || '',
      labelIds: Array.isArray(item.labelIds) ? item.labelIds : [],
    };
  });
}

export async function sendGmailMessage(
  accessToken: string,
  draft: GmailComposeDraft
): Promise<{ id: string; threadId: string }> {
  const raw = buildRawGmailMessage(draft);
  const res = await gmailFetchJson<{ id: string; threadId: string }>(
    accessToken,
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    }
  );
  return res;
}
