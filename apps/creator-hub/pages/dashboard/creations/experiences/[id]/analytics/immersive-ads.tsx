import type { NextLayoutPage } from 'next';
import { analyticsImmersiveAdsNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import UrlRedirectProvider from '@modules/experience-analytics-shared/context/UrlRedirectProvider';
import getAnalyticsPageLayout from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsPageLayout';
import ImmersiveAdsPageContentV2 from '@modules/immersive-ads/pages/ImmersiveAdsPageContentV2';

const ImmersiveAdsAnalyticsPage: NextLayoutPage = () => {
  return (
    <UrlRedirectProvider>
      <ImmersiveAdsPageContentV2 />
    </UrlRedirectProvider>
  );
};

ImmersiveAdsAnalyticsPage.getPageLayout = (page) =>
  getAnalyticsPageLayout(page, { navigationItem: analyticsImmersiveAdsNavigationItem });
ImmersiveAdsAnalyticsPage.loggerConfig = { rosId: RosTeams.Analytics };

export default ImmersiveAdsAnalyticsPage;
