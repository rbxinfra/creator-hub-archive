'use memo';

import React, { useMemo } from 'react';
import type {
  ConfiguredAnalyticsContextMetric,
  RAQIV2Dimension,
} from '@rbx/creator-analytics/configured';
import type { BannerConfiguration } from '@modules/charts-generic/components/StatusBanner';
import type { BannerKey } from '../../../constants/statusConfig';
import { BannerCustomTarget } from '../../../constants/statusConfig';
import { AnalyticsContextLayerInnerProvider } from '../../../context/AnalyticsContextLayerProvider';
import { useAnalyticsEnumTabLayoutBundle } from '../../../context/AnalyticsTabLayoutBundleProvider';
import {
  RequestedBenchmarkBannerTargetsProvider,
  useRequestedBenchmarkBannerTargetsState,
} from '../../../context/RequestedBenchmarkBannerTargetsContext';
import { useAnalyticsBannerConfiguration } from '../../../hooks/useStatusConfiguration';
import type {
  CreatorAnalyticsPageSurfaceConfig,
  CreatorAnalyticsPageConfig,
} from '../../../types/RAQIV2PageConfig';
import { CreatorAnalyticsPageMode } from '../../../types/RAQIV2PageConfig';
import getCreatorAnalyticsPageSurfaceConfig from '../../../utils/getCreatorAnalyticsPageSurfaceConfig';
import getPredefinedComponentMetrics from '../../../utils/getPredefinedComponentMetrics';

type RAQIV2ConfigurablePageSurfaceContextType = {
  pageVisibleMetrics: ConfiguredAnalyticsContextMetric[];
  activeBanners: BannerConfiguration<BannerKey>[];
};

const emptyBanners: BannerConfiguration<BannerKey>[] = [];
const emptyTabOrder: readonly never[] = [];

const RAQIV2ConfigurablePageSurfaceContext =
  React.createContext<RAQIV2ConfigurablePageSurfaceContextType>({
    pageVisibleMetrics: [],
    activeBanners: [],
  });

export const useRAQIV2ConfigurablePageSurfaceContext = () => {
  const context = React.useContext(RAQIV2ConfigurablePageSurfaceContext);
  if (!context) {
    throw new Error(
      'RAQIV2PredefinedSurfaceBodyContext must be used within a RAQIV2PredefinedSurfaceBodyContextProvider',
    );
  }
  return context;
};

export const useRAQIV2ConfigurablePageSurfaceContextMetricsOrNull = ():
  | ConfiguredAnalyticsContextMetric[]
  | null => {
  const context = React.useContext(RAQIV2ConfigurablePageSurfaceContext);
  return context.pageVisibleMetrics;
};

type RAQIV2ConfigurablePageSurfaceContextProviderProp<
  TTab extends string,
  TDim extends RAQIV2Dimension,
  TDimValues extends string,
> = {
  config: CreatorAnalyticsPageConfig<TTab, TDim, TDimValues>;
};

/**
 * Lightweight provider that overrides `pageVisibleMetrics` without a full page config.
 * Used by the equation builder to give each source card's filter drawer the correct
 * metric context so `useCurrentAnalyticsPageContextMetrics()` resolves per-source.
 */
export function SourceMetricContextProvider({
  children,
  metrics,
}: React.PropsWithChildren<{ metrics: ConfiguredAnalyticsContextMetric[] }>) {
  const contextValue = useMemo(
    () => ({ pageVisibleMetrics: metrics, activeBanners: emptyBanners }),
    [metrics],
  );
  return (
    <RAQIV2ConfigurablePageSurfaceContext.Provider value={contextValue}>
      {children}
    </RAQIV2ConfigurablePageSurfaceContext.Provider>
  );
}

export function RAQIV2ConfigurablePageSurfaceContextProvider<
  TTab extends string,
  TDim extends RAQIV2Dimension,
  TDimValues extends string,
>({
  children,
  config,
}: React.PropsWithChildren<
  RAQIV2ConfigurablePageSurfaceContextProviderProp<TTab, TDim, TDimValues>
>) {
  const isFixedTab = config.mode === CreatorAnalyticsPageMode.FixedTab;
  const tabOrder: Readonly<TTab[]> = isFixedTab ? config.tabOrder : emptyTabOrder;
  const { tabKey: activeTabKey } = useAnalyticsEnumTabLayoutBundle(tabOrder);

  const surfaceConfig: CreatorAnalyticsPageSurfaceConfig = useMemo(
    () => getCreatorAnalyticsPageSurfaceConfig(config, isFixedTab ? activeTabKey : undefined),
    [activeTabKey, config, isFixedTab],
  );

  const pageVisibleMetrics = useMemo(
    () => surfaceConfig.body.flatMap(getPredefinedComponentMetrics),
    [surfaceConfig.body],
  );
  const { targets: requestedBenchmarkTargets, register: registerBenchmarkTarget } =
    useRequestedBenchmarkBannerTargetsState();
  const bannerTargets = useMemo(
    () => [...pageVisibleMetrics, BannerCustomTarget.AllAnalytics, ...requestedBenchmarkTargets],
    [requestedBenchmarkTargets, pageVisibleMetrics],
  );
  const { data } = useAnalyticsBannerConfiguration(bannerTargets);
  const contextValue = useMemo(
    () => ({ pageVisibleMetrics, activeBanners: data }),
    [data, pageVisibleMetrics],
  );

  return (
    <RAQIV2ConfigurablePageSurfaceContext.Provider value={contextValue}>
      <RequestedBenchmarkBannerTargetsProvider register={registerBenchmarkTarget}>
        <AnalyticsContextLayerInnerProvider config={surfaceConfig}>
          {children}
        </AnalyticsContextLayerInnerProvider>
      </RequestedBenchmarkBannerTargetsProvider>
    </RAQIV2ConfigurablePageSurfaceContext.Provider>
  );
}
