export type RobloxAppPlatform = 'android' | 'ios';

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
