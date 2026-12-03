import ShareLinksSubTab from '@modules/analytics-home-page/ShareLinksTab/ShareLinksSubTab';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import type { CreatorLinkTarget, CreatorLinkTargetType } from '@modules/clients/creatorLinks';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';

const TARGET_TYPES: readonly string[] = [
  'asset',
  'bundle',
  'look',
] satisfies CreatorLinkTargetType[];

const isTargetType = (value: string): value is CreatorLinkTargetType =>
  TARGET_TYPES.includes(value);

/**
 * Reads the item filter from the URL. Both values are required: creator-links-service ignores the
 * target filter (and lists every link) unless it gets both a type and an id.
 */
export const parseMarketplaceShareLinkTarget = (
  targetType: string | undefined,
  targetId: string | undefined,
): CreatorLinkTarget | undefined =>
  targetType && isTargetType(targetType) && targetId && /^[1-9][0-9]*$/.test(targetId)
    ? { targetType, targetId }
    : undefined;

export const getMarketplaceShareLinksUrl = (
  groupId: number | undefined,
  target?: CreatorLinkTarget,
) => {
  const params = new URLSearchParams({
    [AnalyticsQueryParams.ShareLinksTab]: ShareLinksSubTab.MarketplaceLinks,
    ...target,
  });
  const shareLinksUrl = dashboard.getUrl(
    groupId === undefined ? undefined : String(groupId),
    undefined,
    'ShareLink',
  );
  const [path, query] = shareLinksUrl.split('?');
  const mergedParams = new URLSearchParams(query);
  params.forEach((value, key) => mergedParams.set(key, value));
  return `${path}?${mergedParams.toString()}`;
};
