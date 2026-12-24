import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';

import { config } from './config';

/**
 * Invite links are always web links, so they work for people without the app:
 * getreliveapp.com/W3MS6BTQ opens the app when it's installed (universal
 * links), otherwise the website's invite page, which shows the event and links
 * to the App Store. Older 32-character tokens use /join/TOKEN.
 */
export function inviteUrl(token: string): string {
  const site = config.inviteBaseUrl || config.inviteWebUrl;
  if (!site) return Linking.createURL(`join/${token}`);
  return isShortCode(token) ? `${site}/${token}` : `${site}/join/${token}`;
}

/** Invites made before short codes: 32 URL-safe characters. */
const LONG_TOKEN = /^[A-Za-z0-9_-]{32}$/;
/** Short codes: 8 symbols without 0/O or 1/I (matches the server's alphabet). */
const SHORT_CODE = /^[A-HJ-NP-Z2-9]{8}$/;

/**
 * Pulls an invite out of whatever was pasted or opened: a link (…/join/X,
 * …/join/?t=X, relive://join/X), a long token, or a short code typed in any
 * case, with or without the dash. Returns the long token or the canonical code.
 */
export function parseInviteToken(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const fromLink =
    text.match(/[?&]t=([^&#\s]+)/)?.[1] ??
    text.match(/\/(?:join|j)\/([^/?#\s]+)/)?.[1] ??
    // getreliveapp.com/W3MS6BTQ (with or without https://)
    text.match(/^(?:https?:\/\/)?[a-z0-9.-]+\.[a-z]{2,}\/([A-Za-z0-9-]{8,9})\/?(?:[?#]\S*)?$/i)?.[1];
  let candidate = fromLink ?? text;
  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    return null;
  }
  if (LONG_TOKEN.test(candidate)) return candidate;
  const code = candidate.replace(/[\s-]/g, '').toUpperCase();
  return SHORT_CODE.test(code) ? code : null;
}

export function isShortCode(token: string): boolean {
  return SHORT_CODE.test(token);
}

/** W3MS6BTQ → W3MS-6BTQ, for showing and reading out. */
export function formatInviteCode(code: string): string {
  return isShortCode(code) ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

// The server keeps only a hash of each token, so the device remembers the
// link it created and reuses it instead of minting a new one every time.
const key = (tripId: string) => `invite.${tripId}`;

export async function cachedInvite(tripId: string): Promise<string | null> {
  return SecureStore.getItemAsync(key(tripId)).catch(() => null);
}

export async function cacheInvite(tripId: string, token: string | null) {
  if (token) await SecureStore.setItemAsync(key(tripId), token).catch(() => undefined);
  else await SecureStore.deleteItemAsync(key(tripId)).catch(() => undefined);
}
