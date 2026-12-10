import { z } from 'zod';
import type { TLoginArgs } from '@rbx/auth';

/**
 * Carries an API key setup link through sign-in. SSO limits the return URL to 256 characters, which is shorter than
 * many setup links, so the original query waits in sessionStorage and the return URL carries only a random ID.
 *
 * sessionStorage rather than localStorage: the setup belongs to one tab. One record per tab; a new setup link
 * replaces it. Repeated sign-in attempts for the same link reuse the record, so an in-flight return URL stays valid.
 */
export const PrefillHandoffParam = 'prefillHandoff';
const prefillHandoffUnavailable = 'unavailable';
export const PrefillHandoffMaxAgeMs = 30 * 60 * 1000;

// 128 random bits identify a tab-local record; this is not an authentication token.
const handoffIdByteLength = 16;
// SSO validates the serialized redirect URI's character length.
const maximumRedirectUriLength = 256;

const storageKey = 'creator-hub:api-key-prefill-handoff';

const HandoffRecordSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{32}$/),
  search: z.string(),
  createdAt: z.number(),
});

type HandoffRecord = z.infer<typeof HandoffRecordSchema>;

const isFresh = (record: HandoffRecord, now: number) => {
  const age = now - record.createdAt;
  return age >= 0 && age < PrefillHandoffMaxAgeMs;
};

const parseRecord = (saved: string | null): HandoffRecord | null => {
  if (saved === null) {
    return null;
  }
  try {
    const parsed = HandoffRecordSchema.safeParse(JSON.parse(saved));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

const createId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(handoffIdByteLength)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

/**
 * Login arguments for the credentials page. Returns undefined unless the current URL is a setup link, so sign-in
 * otherwise behaves as before, including a reload of the short handoff URL.
 */
export const getPrefillLoginArgs = (): TLoginArgs | undefined => {
  if (typeof window === 'undefined' || process.env.buildTarget === 'luobu') {
    return undefined;
  }
  const { origin, pathname, search } = window.location;
  if (!new URLSearchParams(search).has('prefill')) {
    return undefined;
  }
  const returnUrl = `${origin}${pathname}?${PrefillHandoffParam}=`;
  try {
    const now = Date.now();
    const existing = parseRecord(window.sessionStorage.getItem(storageKey));
    // Reuse does not extend expiry
    if (existing && existing.search === search && isFresh(existing, now)) {
      return { redirectUri: returnUrl + existing.id };
    }
    const record: HandoffRecord = { id: createId(), search, createdAt: now };
    window.sessionStorage.setItem(storageKey, JSON.stringify(record));
    return { redirectUri: returnUrl + record.id };
  } catch {
    // Preserve a short link (including its selected tab) if privacy settings block storage. Long links cannot
    // survive SSO's redirect limit, so use the short failure URL to let the enabled page explain how to recover.
    const originalReturnUrl = `${origin}${pathname}${search}`;
    return {
      redirectUri:
        originalReturnUrl.length <= maximumRedirectUriLength
          ? originalReturnUrl
          : returnUrl + prefillHandoffUnavailable,
    };
  }
};

/** Reads the matching unexpired record without consuming it. */
export const readPrefillHandoff = (id: string, now: number): { search: string } | null => {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const record = parseRecord(window.sessionStorage.getItem(storageKey));
    if (record === null || record.id !== id || !isFresh(record, now)) {
      return null;
    }
    return { search: record.search };
  } catch {
    return null;
  }
};

/** Clears the record only if it still has this ID, so a late caller cannot delete a newer setup. */
export const clearPrefillHandoff = (expectedId: string): void => {
  try {
    const record = parseRecord(window.sessionStorage.getItem(storageKey));
    if (record?.id === expectedId) {
      window.sessionStorage.removeItem(storageKey);
    }
  } catch {
    // The record expires on its own; restoration already succeeded.
  }
};
