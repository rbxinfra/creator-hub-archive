export enum UnifiedMatchesTab {
  Games = 'games',
  Avatar = 'avatar',
  Development = 'development',
}

export const DEFAULT_UNIFIED_MATCHES_TAB = UnifiedMatchesTab.Games;

export const UNIFIED_MATCHES_TABS = [
  {
    value: UnifiedMatchesTab.Games,
    translationKey: 'Heading.Games',
  },
  {
    value: UnifiedMatchesTab.Avatar,
    translationKey: 'Heading.AvatarItems',
  },
  {
    value: UnifiedMatchesTab.Development,
    translationKey: 'Heading.DevelopmentItems',
  },
] as const;

export const getUnifiedMatchesTab = (
  tab: string | string[] | null | undefined,
): UnifiedMatchesTab => {
  if (tab === 'avatar') {
    return UnifiedMatchesTab.Avatar;
  }

  if (tab === 'development') {
    return UnifiedMatchesTab.Development;
  }

  return DEFAULT_UNIFIED_MATCHES_TAB;
};
