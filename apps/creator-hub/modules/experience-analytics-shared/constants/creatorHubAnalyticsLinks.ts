import CreatorDashboardLink from '@modules/miscellaneous/components/CreatorDashboardLink';
import { docs } from '@modules/miscellaneous/urls/creatorHub';

// The synchronous renderer getter also runs outside React, so it and the
// provider share these host capabilities without requiring a context hook.
export const creatorHubAnalyticsLinks = {
  LinkComponent: CreatorDashboardLink,
  docUrls: { filterByMetricsGuideUrl: docs.getAnalyticsFilterByMetricsGuideUrl() },
} as const;
