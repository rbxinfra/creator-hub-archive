export type RobloxAppPlatform = 'android' | 'ios';

export type SystemBrowserCandidateId = 'roblox_open_external' | 'safari' | 'chrome' | 'firefox';

export type SystemBrowserCandidate = {
  id: SystemBrowserCandidateId;
  url: string;
};

export type EnabledSystemBrowserPlatforms = Record<RobloxAppPlatform, boolean>;

export type OpenInSystemBrowserResult = {
  opened: boolean;
  candidate?: SystemBrowserCandidateId;
};

// The Android app handles roblox://open-external from 2.743 (MOBAPP-3220).
const MIN_ANDROID_OPEN_EXTERNAL_MINOR_VERSION = 743;
export const DEFAULT_ATTEMPT_TIMEOUT_MS = 1200;

/** The mobile Roblox app's platform, or null for browsers, Studio and desktop clients. */
export const getRobloxAppPlatform = (userAgent: string): RobloxAppPlatform | null => {
  // Studio WebViews also send a `RobloxApp/` token.
  if (/RobloxStudio/i.test(userAgent) || !/RobloxApp\/|ROBLOX\s+\w+\s+App/i.test(userAgent)) {
    return null;
  }
  if (/ROBLOX\s+Android\s+App|Android/i.test(userAgent)) {
    return 'android';
  }
  if (/ROBLOX\s+iOS\s+App|iPhone|iPad|iPod/i.test(userAgent)) {
    return 'ios';
  }
  return null;
};

/** The `745` in `RobloxApp/2.745.56`, or null when the user agent has no app version. */
export const getRobloxAppMinorVersion = (userAgent: string): number | null => {
  const match = /RobloxApp\/\d+\.(\d+)/i.exec(userAgent);
  if (match?.[1] == null) {
    return null;
  }
  const minor = Number.parseInt(match[1], 10);
  return Number.isNaN(minor) ? null : minor;
};

/** Ordered links that may hand `absoluteUrl` to the device's browser from a Roblox app WebView. */
export const getSystemBrowserCandidates = (
  absoluteUrl: string,
  userAgent: string,
  enabled: EnabledSystemBrowserPlatforms,
): SystemBrowserCandidate[] => {
  const platform = getRobloxAppPlatform(userAgent);
  const url = new URL(absoluteUrl);
  const encodedUrl = encodeURIComponent(url.href);
  if (platform === 'android' && enabled.android) {
    const minorVersion = getRobloxAppMinorVersion(userAgent);
    if (minorVersion === null || minorVersion < MIN_ANDROID_OPEN_EXTERNAL_MINOR_VERSION) {
      return [];
    }
    return [{ id: 'roblox_open_external', url: `roblox://open-external?url=${encodedUrl}` }];
  }
  if (platform === 'ios' && enabled.ios) {
    const hostAndPath = `${url.host}${url.pathname}${url.search}${url.hash}`;
    return [
      { id: 'safari', url: `x-safari-https://${hostAndPath}` },
      { id: 'chrome', url: `googlechromes://${hostAndPath}` },
      { id: 'firefox', url: `firefox://open-url?url=${encodedUrl}` },
    ];
  }
  return [];
};

const navigateTo = (url: string) => {
  window.location.href = url;
};

/** Navigates to `url` and resolves true if the page is hidden, meaning another app took over. */
const attemptOpen = (url: string, timeoutMs: number, navigate: (url: string) => void) =>
  new Promise<boolean>((resolve) => {
    const finish = (opened: boolean) => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      resolve(opened);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        finish(true);
      }
    };
    const handlePageHide = () => finish(true);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    const timer = setTimeout(() => finish(document.visibilityState === 'hidden'), timeoutMs);
    navigate(url);
  });

let inFlight: Promise<OpenInSystemBrowserResult> | null = null;

/**
 * Tries each candidate until one sends the app to the background. A WebView that rejects a scheme
 * leaves the page visible, so the next candidate is tried after `timeoutMs`.
 */
export const openInSystemBrowser = (
  candidates: SystemBrowserCandidate[],
  {
    timeoutMs = DEFAULT_ATTEMPT_TIMEOUT_MS,
    onAttempt,
    navigate = navigateTo,
  }: {
    timeoutMs?: number;
    onAttempt?: (candidate: SystemBrowserCandidateId, opened: boolean) => void;
    navigate?: (url: string) => void;
  } = {},
): Promise<OpenInSystemBrowserResult> => {
  if (inFlight) {
    return inFlight;
  }
  const run = async (): Promise<OpenInSystemBrowserResult> => {
    for (const candidate of candidates) {
      // Attempts must run one at a time so only one scheme is in flight.
      const opened = await attemptOpen(candidate.url, timeoutMs, navigate);
      onAttempt?.(candidate.id, opened);
      if (opened) {
        return { opened, candidate: candidate.id };
      }
    }
    return { opened: false };
  };
  inFlight = run().finally(() => {
    inFlight = null;
  });
  return inFlight;
};
