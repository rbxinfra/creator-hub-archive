/**
 * Holds the session browser's query string while a creator looks at one of its sessions, so the
 * browser can put its filters back when they return through a link that drops them, such as the
 * "Client sessions" breadcrumb. `useSessionBrowserReturn` explains the full flow.
 *
 * sessionStorage rather than localStorage: the filters belong to the triage happening in one tab.
 * A new tab, or a visit days later, should open the browser on its defaults, not on filters the
 * creator has forgotten setting. Keyed by experience, because each experience has its own browser.
 */
const getStorageKey = (universeId: number) =>
  `creator-hub:client-session-browser-return-search:${universeId}`;

/** Saves the query string the session browser was showing as a creator left it for a session. */
export const saveSessionBrowserReturnSearch = (universeId: number, search: string): void => {
  try {
    window.sessionStorage.setItem(getStorageKey(universeId), search);
  } catch {
    // sessionStorage can be unavailable, e.g. blocked by browser privacy settings. Restoring
    // filters is a convenience, so the browser just opens on its defaults instead.
  }
};

export const readSessionBrowserReturnSearch = (universeId: number): string | null => {
  // Read during render, which also happens on the server, where there's no storage to read.
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.sessionStorage.getItem(getStorageKey(universeId));
  } catch {
    return null;
  }
};

export const clearSessionBrowserReturnSearch = (universeId: number): void => {
  try {
    window.sessionStorage.removeItem(getStorageKey(universeId));
  } catch {
    // sessionStorage can be unavailable, e.g. blocked by browser privacy settings.
  }
};
