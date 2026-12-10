'use memo';

import type { FC } from 'react';
import React, { useMemo, useCallback, useContext } from 'react';
import { resolveConfiguredSurfaceGranularityState } from '@rbx/creator-analytics/configured';
import AnalyticsQueryDateRangeBundleContext from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import type { CreatorAnalyticsPageSurfaceConfig } from '../../types/RAQIV2PageConfig';
import type { TUIGranularity } from '../../utils/seriesGranularities';
import { AnalyticsCurrentGranularityBundleContext } from '../AnalyticsCurrentGranularityProvider';
import { useRawAnalyticsQueryParams } from '../rawQueryParams/RawAnalyticsQueryParamsProvider';

type PageConfigAwareGranularityProviderProps = {
  children: React.ReactNode;
  config?: CreatorAnalyticsPageSurfaceConfig;
};

export const PageConfigAwareGranularityProvider: FC<PageConfigAwareGranularityProviderProps> = ({
  children,
  config,
}) => {
  const rawParams = useRawAnalyticsQueryParams();
  const granularityConfig = config?.granularity;
  const defaultGranularity = config?.defaultGranularity;
  const { startDate, endDate } = useContext(AnalyticsQueryDateRangeBundleContext);

  const granularity = useMemo<TUIGranularity>(
    () =>
      resolveConfiguredSurfaceGranularityState({
        rawGranularity: rawParams.granularity,
        granularityConfig,
        defaultGranularity,
        startDate,
        endDate,
      }),
    [defaultGranularity, granularityConfig, rawParams.granularity, startDate, endDate],
  );

  const onChangeGranularity = useCallback(
    (newGranularity: TUIGranularity) => {
      rawParams.setGranularity(newGranularity);
    },
    [rawParams],
  );

  const bundle = useMemo(
    () => ({
      granularity,
      onChangeGranularity,
    }),
    [granularity, onChangeGranularity],
  );

  return (
    <AnalyticsCurrentGranularityBundleContext.Provider value={bundle}>
      {children}
    </AnalyticsCurrentGranularityBundleContext.Provider>
  );
};
