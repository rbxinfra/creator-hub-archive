import type { FC } from 'react';
import { lazy, Suspense, useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { WatermarkSurface } from '@rbx/ownership-watermark';
import {
  isRotraceMetricEnabled as isRotraceMetricEnabledFlag,
  isTelemetryMigrationEnabled as isTelemetryMigrationEnabledFlag,
} from '@generated/flags/creatorAnalytics';
import { isBadgeServiceAnalyticsEnabled as isBadgeServiceAnalyticsEnabledFlag } from '@generated/flags/extendedServices';
import { enableExperienceLaunchTimeChart } from '@generated/flags/gameEngineStreaming';
import gameUpdateNotificationsClient from '@modules/clients/gameUpdateNotifications';
import type { TChartConfiguratorMetrics } from '@modules/experience-analytics-shared/chartConfigurator/chartConfiguratorMetricsConfig';
import getEnabledChartConfiguratorMetrics from '@modules/experience-analytics-shared/chartConfigurator/getEnabledChartConfiguratorMetrics';
import RecommendedEventsLiveStatsClientProvider from '@modules/experience-analytics-shared/context/RecommendedEventsLiveStatsClientProvider';
import { WatermarkSurfaceProvider } from '@modules/experience-analytics-shared/context/WatermarkSurfaceContext';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import {
  TextFilterProvider,
  type TextFilterFn,
} from '@modules/experience-analytics-shared/text-filter/TextFilterContext';
import ExploreModePageSkeleton from './components/ExploreModePageSkeleton';
import type { ExploreModeLaunchIntent } from './useExploreModeLaunchIntent';
import useExploreModeLaunchIntent from './useExploreModeLaunchIntent';

const ExploreModeSidebarPage = lazy(() => import('./sidebar/ExploreModeSidebarPage'));

// Defined at module scope so the reference is stable across renders — the
// downstream `useTextFilterValidation` hook treats identity churn as a
// debounce reset, which we don't want for the production wiring.
const filterTextThroughGameUpdateNotifications: TextFilterFn = async (text) => {
  const response = await gameUpdateNotificationsClient.filterGameUpdateText({ body: text });
  // The generated client types `isFiltered` as optional; treat a missing
  // flag as not-filtered (fail open) so a malformed response can't strand
  // the user. Real moderation hits always populate the field.
  return { isFiltered: response.isFiltered === true };
};

const ExperienceAnalyticsExploreModePageContent: FC<{
  allowedMetrics: readonly TChartConfiguratorMetrics[];
}> = ({ allowedMetrics }) => {
  const launchIntent: ExploreModeLaunchIntent = useExploreModeLaunchIntent();

  return (
    <Suspense fallback={<ExploreModePageSkeleton />}>
      <ExploreModeSidebarPage allowedMetrics={allowedMetrics} launchIntent={launchIntent} />
    </Suspense>
  );
};

const ExperienceAnalyticsExploreModePageWithFlags: FC<{ universeId: number }> = ({
  universeId,
}) => {
  'use memo';

  const { ready: isRotraceMetricReady, value: isRotraceMetricEnabledValue } = useFlag(
    isRotraceMetricEnabledFlag,
    {
      universeId,
    },
  );
  const { ready: isTelemetryMigrationReady, value: isTelemetryMigrationEnabledValue } = useFlag(
    isTelemetryMigrationEnabledFlag,
    { universeId },
  );
  const {
    ready: isExperienceLaunchTimeChartReady,
    value: isExperienceLaunchTimeChartEnabledValue,
  } = useFlag(enableExperienceLaunchTimeChart, { universeId });
  const { ready: isBadgeServiceAnalyticsReady, value: isBadgeServiceAnalyticsEnabledValue } =
    useFlag(isBadgeServiceAnalyticsEnabledFlag);
  const isRotraceMetricEnabled = isRotraceMetricReady && isRotraceMetricEnabledValue;
  const isTelemetryMigrationEnabled = isTelemetryMigrationReady && isTelemetryMigrationEnabledValue;
  const isExperienceLaunchTimeChartEnabled =
    isExperienceLaunchTimeChartReady && isExperienceLaunchTimeChartEnabledValue;
  const isBadgeServiceAnalyticsEnabled =
    isBadgeServiceAnalyticsReady && isBadgeServiceAnalyticsEnabledValue;
  const featureFlagsFetched =
    isExperienceLaunchTimeChartReady &&
    isRotraceMetricReady &&
    isTelemetryMigrationReady &&
    isBadgeServiceAnalyticsReady;
  const allowedMetrics = useMemo(() => {
    const metrics = getEnabledChartConfiguratorMetrics({
      isBadgeServiceAnalyticsEnabled,
      isExperienceLaunchTimeChartEnabled,
      isRotraceMetricEnabled,
      isTelemetryMigrationEnabled,
    });
    return metrics;
  }, [
    isBadgeServiceAnalyticsEnabled,
    isExperienceLaunchTimeChartEnabled,
    isRotraceMetricEnabled,
    isTelemetryMigrationEnabled,
  ]);

  // Do not initialize URL-backed configurator state against the default flag
  // values. Otherwise a gated metric can be treated as unavailable during the
  // first render and replaced by the user's last selected metric before its
  // flag resolves. The skeleton holds the route's shape in the meantime, so
  // keeping the real tree unmounted no longer costs a blank paint.
  if (!featureFlagsFetched) {
    return <ExploreModePageSkeleton />;
  }

  return (
    <WatermarkSurfaceProvider value={WatermarkSurface.Explore}>
      <TextFilterProvider filterText={filterTextThroughGameUpdateNotifications}>
        <RecommendedEventsLiveStatsClientProvider>
          <ExperienceAnalyticsExploreModePageContent allowedMetrics={allowedMetrics} />
        </RecommendedEventsLiveStatsClientProvider>
      </TextFilterProvider>
    </WatermarkSurfaceProvider>
  );
};

const ExperienceAnalyticsExploreModePageContainer: FC = () => {
  'use memo';

  const { id: universeId, isLoading: isUniverseLoading } = useUniverseResource();

  // Contextual flags must not be evaluated with the placeholder universe ID.
  // Mounting the flag-consuming component only after the resource resolves also
  // ensures URL-backed configurator state is initialized exactly once against
  // the final universe-scoped allowlist. The skeleton evaluates no flag, so it
  // can cover this window as well as the one below.
  if (isUniverseLoading) {
    return <ExploreModePageSkeleton />;
  }

  return <ExperienceAnalyticsExploreModePageWithFlags universeId={universeId} />;
};

export default ExperienceAnalyticsExploreModePageContainer;
