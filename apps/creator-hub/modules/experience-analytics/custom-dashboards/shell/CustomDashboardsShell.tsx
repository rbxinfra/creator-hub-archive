'use memo';

import React, { type FC, type ReactNode, useMemo } from 'react';
import { WatermarkSurface } from '@rbx/ownership-watermark';
import wellKnownAnalyticsTranslationNamespaces from '@modules/analytics-translations/wellKnownAnalyticsTranslationNamespaces';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { WatermarkSurfaceProvider } from '@modules/experience-analytics-shared/context/WatermarkSurfaceContext';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { TextFilterProvider } from '@modules/experience-analytics-shared/text-filter/TextFilterContext';
import { filterCustomDashboardText } from '../textFilter';

/**
 * Custom-dashboards page shell: permission gate and text-filter provider.
 * Service provider and cross-tab invalidation live in `ExperienceCustomDashboardsProviders`, mounted by the experience layouts.
 *
 * The default `fallback` is `null` (empty body). Routes that want a 404 pass
 * their own `fallback={<PageNotFound />}`.
 */
type CustomDashboardsShellProps = {
  readonly children: ReactNode;
  readonly universeId: number;
  readonly fallback?: ReactNode;
  readonly loading?: ReactNode;
};

const CustomDashboardsShell: FC<CustomDashboardsShellProps> = ({
  children,
  universeId,
  fallback = null,
  loading = null,
}) => {
  const {
    userCanViewAnalyticsForUniverse,
    isPending: isPermissionPending,
    isError: isPermissionError,
  } = useAnalyticsExperiencePermissions(universeId);
  const filterText = useMemo(() => filterCustomDashboardText(universeId), [universeId]);

  if (isPermissionPending) {
    return loading;
  }

  if (isPermissionError || !userCanViewAnalyticsForUniverse) {
    return fallback;
  }

  return (
    <WatermarkSurfaceProvider value={WatermarkSurface.CustomDashboard}>
      <TextFilterProvider filterText={filterText}>{children}</TextFilterProvider>
    </WatermarkSurfaceProvider>
  );
};

export default withNamespaceSwitchedTranslation(
  CustomDashboardsShell,
  wellKnownAnalyticsTranslationNamespaces,
);
