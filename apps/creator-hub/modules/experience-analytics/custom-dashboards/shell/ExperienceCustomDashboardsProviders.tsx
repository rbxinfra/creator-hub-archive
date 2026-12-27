import React, { type FC, type PropsWithChildren } from 'react';
import { useCustomDashboardServiceSubscription } from '../hooks/useServiceSubscription';
import {
  CustomDashboardServiceProvider,
  UniverseFlaggedCustomDashboardProvider,
} from '../service/CustomDashboardServiceProvider';

const CustomDashboardServiceSubscription: FC<PropsWithChildren> = ({ children }) => {
  useCustomDashboardServiceSubscription();
  return <>{children}</>;
};

/**
 * Service seam, universe-flagged backend selection, and the change-event →
 * React-Query invalidation bridge for custom dashboards.
 *
 * Mount this once per experience route, above both the experience left
 * navigation (which lists pinned dashboards) and the page body, so the two
 * share one service instance and one subscription. Routes with no experience
 * in scope, such as the landing page and creator settings, cannot open a
 * dashboard, so mounting it there only costs them the service graph.
 */
const ExperienceCustomDashboardsProviders: FC<PropsWithChildren> = ({ children }) => (
  <CustomDashboardServiceProvider>
    <UniverseFlaggedCustomDashboardProvider>
      <CustomDashboardServiceSubscription>{children}</CustomDashboardServiceSubscription>
    </UniverseFlaggedCustomDashboardProvider>
  </CustomDashboardServiceProvider>
);

export default ExperienceCustomDashboardsProviders;
