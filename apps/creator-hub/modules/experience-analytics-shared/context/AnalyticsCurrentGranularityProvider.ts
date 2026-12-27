'use memo';

import { createContext, useContext } from 'react';
import { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import emptyFunction from '../emptyFunction';
import type { LoggingTarget } from '../logging/LoggingTarget';
import type { TUIGranularity } from '../utils/seriesGranularities';

type AnalyticsCurrentGranularityBundle = {
  granularity: TUIGranularity;
  onChangeGranularity: (granularity: TUIGranularity) => void;
};

export const DefaultAnalyticsCurrentGranularityBundle: AnalyticsCurrentGranularityBundle = {
  granularity: RAQIV2MetricGranularity.OneHour,
  onChangeGranularity: emptyFunction,
};

export const AnalyticsCurrentGranularityBundleContext =
  createContext<AnalyticsCurrentGranularityBundle>(DefaultAnalyticsCurrentGranularityBundle);
AnalyticsCurrentGranularityBundleContext.displayName = 'AnalyticsCurrentGranularityBundleContext';

export type AnalyticsCurrentGranularityProviderSpec = {
  loggingTarget?: LoggingTarget;
};

export {
  QueryParamGranularity,
  uiGranularityToQueryGranularity,
} from '../exploreMode/chartNavigationParams';

export const useAnalyticsCurrentGranularityNullable = (): TUIGranularity | null => {
  const result = useContext(AnalyticsCurrentGranularityBundleContext);
  if (!result) {
    return null;
  }
  return result.granularity;
};

export const useAnalyticsCurrentGranularityBundle = (): AnalyticsCurrentGranularityBundle => {
  const bundle = useContext(AnalyticsCurrentGranularityBundleContext);
  if (!bundle) {
    throw new Error('Must be within an AnalyticsCurrentGranularityBundleContext');
  }
  return bundle;
};
