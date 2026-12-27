import type { FC } from 'react';
import { useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { withTranslation } from '@rbx/intl';
import { isBandwidthNetworkTabEnabled as isBandwidthNetworkTabEnabledFlag } from '@generated/flags/engineNetworking';
import { enableExperienceLaunchTimeChart } from '@generated/flags/gameEngineStreaming';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useGetExtendedServicesComputeInsightConfigs from './insights/useGetExtendedServicesComputeInsightConfigs';
import getPerformancePageConfig from './performancePageConfig';

const PerformancePageContent: FC = () => {
  const { id: universeId } = useUniverseResource();
  // Network (bandwidth) tab is gated to the DeveloperAnalyticsAdmin and
  // DeveloperAnalyticsLimited roles while in development.
  const { ready: isNetworkTabReady, value: isNetworkTabEnabledValue } = useFlag(
    isBandwidthNetworkTabEnabledFlag,
  );
  const isNetworkTabEnabled = isNetworkTabReady && isNetworkTabEnabledValue;
  const {
    ready: isExperienceLaunchTimeChartReady,
    value: isExperienceLaunchTimeChartEnabledValue,
  } = useFlag(enableExperienceLaunchTimeChart, { universeId });
  const isExperienceLaunchTimeChartEnabled =
    isExperienceLaunchTimeChartReady && isExperienceLaunchTimeChartEnabledValue;

  const extendedServicesComputeInsightConfigs = useGetExtendedServicesComputeInsightConfigs();

  const performancePageConfig = useMemo(() => {
    return getPerformancePageConfig(
      isNetworkTabEnabled,
      extendedServicesComputeInsightConfigs,
      isExperienceLaunchTimeChartEnabled,
    );
  }, [
    isNetworkTabEnabled,
    extendedServicesComputeInsightConfigs,
    isExperienceLaunchTimeChartEnabled,
  ]);

  return <CreatorAnalyticsLayout config={performancePageConfig} />;
};

export default withTranslation(PerformancePageContent, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.Insights,
  TranslationNamespace.Navigation,
]);
