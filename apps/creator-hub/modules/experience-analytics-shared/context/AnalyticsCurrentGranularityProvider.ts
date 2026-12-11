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

// This is to be a superset of LegacyPageGranularity, which will be deleted
export enum QueryParamGranularity {
  Weekly = 'Weekly',
  Daily = 'Daily',
  Hourly = 'Hourly',
  Minutely = 'Minutely',
  ThirtyMinutely = 'ThirtyMinutely',
  Cumulative = 'Cumulative',
  Monthly = 'Monthly',
}

export const uiGranularityToQueryGranularity: Record<TUIGranularity, QueryParamGranularity> = {
  [RAQIV2MetricGranularity.OneMonth]: QueryParamGranularity.Monthly,
  [RAQIV2MetricGranularity.OneWeek]: QueryParamGranularity.Weekly,
  [RAQIV2MetricGranularity.OneDay]: QueryParamGranularity.Daily,
  [RAQIV2MetricGranularity.OneHour]: QueryParamGranularity.Hourly,
  [RAQIV2MetricGranularity.HalfHour]: QueryParamGranularity.ThirtyMinutely,
  [RAQIV2MetricGranularity.OneMinute]: QueryParamGranularity.Minutely,
  [RAQIV2MetricGranularity.None]: QueryParamGranularity.Cumulative,
};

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
