import type { NextLayoutPage } from 'next';
import { analyticsSubscriptionsNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import UrlRedirectProvider from '@modules/experience-analytics-shared/context/UrlRedirectProvider';
import getAnalyticsPageLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsPageLayout';
import { ProgressCircleLoader } from '@modules/monetization-shared/loaders';

/**
 * Deprecated route, now redirects to monetization subscriptions page.
 * [See redirected route here]({@link ../../monetization/subscriptions.tsx})
 */
const ExperienceSubscriptionsAnalyticsPage: NextLayoutPage = () => {
  return (
    <UrlRedirectProvider>
      <ProgressCircleLoader />
    </UrlRedirectProvider>
  );
};

ExperienceSubscriptionsAnalyticsPage.getPageLayout = (page) =>
  getAnalyticsPageLayout(page, { navigationItem: analyticsSubscriptionsNavigationItem });
ExperienceSubscriptionsAnalyticsPage.loggerConfig = { rosId: RosTeams.Analytics };

export default ExperienceSubscriptionsAnalyticsPage;
