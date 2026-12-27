import { z } from 'zod';
import {
  ClientSessionBrowserSortSchema,
  type ClientSessionBrowserSort,
} from '../types/ClientSessionBrowserSort';

/**
 * Holds where the session browser was while a creator looks at one of its sessions, its filters'
 * query string and its table's page and sort, so the browser can put them back when they return
 * through a link that drops them, such as the "Client sessions" breadcrumb. `useSessionBrowserReturn`
 * explains the full flow.
 *
 * sessionStorage rather than localStorage: the filters belong to the triage happening in one tab.
 * A new tab, or a visit days later, should open the browser on its defaults, not on filters the
 * creator has forgotten setting. Keyed by experience, because each experience has its own browser.
 */
const SessionBrowserReturnSchema = z.object({
  search: z.string(),
  /** Zero-based page of the session table. */
  page: z.number().int().nonnegative(),
  /**
   * The order that page was counted in. Entries saved before the table could sort have none, and a
   * sort that no longer parses is dropped on its own rather than costing the creator their page.
   */
  sort: z.preprocess(
    (value) => ClientSessionBrowserSortSchema.safeParse(value).data ?? null,
    ClientSessionBrowserSortSchema.nullable(),
  ),
});

export type SessionBrowserReturnState = {
  readonly search: string;
  readonly page: number;
  readonly sort: ClientSessionBrowserSort | null;
};

const getStorageKey = (universeId: number) =>
  `creator-hub:client-session-browser-return:${universeId}`;

/** Saves where the session browser was as a creator left it for a session. */
export const saveSessionBrowserReturn = (
  universeId: number,
  state: SessionBrowserReturnState,
): void => {
  try {
    window.sessionStorage.setItem(getStorageKey(universeId), JSON.stringify(state));
  } catch {
    // sessionStorage can be unavailable, e.g. blocked by browser privacy settings. Restoring
    // filters is a convenience, so the browser just opens on its defaults instead.
  }
};

export const readSessionBrowserReturn = (universeId: number): SessionBrowserReturnState | null => {
  // Read during render, which also happens on the server, where there's no storage to read.
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const saved = window.sessionStorage.getItem(getStorageKey(universeId));
    if (saved === null) {
      return null;
    }
    const parsed = SessionBrowserReturnSchema.safeParse(JSON.parse(saved));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

export const clearSessionBrowserReturn = (universeId: number): void => {
  try {
    window.sessionStorage.removeItem(getStorageKey(universeId));
  } catch {
    // sessionStorage can be unavailable, e.g. blocked by browser privacy settings.
  }
};
