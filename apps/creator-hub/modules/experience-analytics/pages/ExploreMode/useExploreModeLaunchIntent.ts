import { useCallback, useMemo, useReducer } from 'react';
import {
  analyticsUserAcquisitionRFYNavigationItem,
  getAnalyticsNavigationItemFromPath,
} from '@modules/charts-generic/constants/analyticsNavigationItems';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import type { TRAQIV2PredefinedChartKey } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import { isCentralizedPredefinedChartKey } from '@modules/experience-analytics-shared/constants/RAQIV2PredefinedChartConfig';
import { useQueryParams } from '@modules/miscellaneous/hooks';

const ExploreModeLaunchIntentQueryKeys = [
  AnalyticsQueryParams.Preset,
  AnalyticsQueryParams.Referrer,
] as const;

type QueryParamValue = string | string[] | null | undefined;

type ExploreModeLaunchQuery = {
  readonly preset: string | null;
  readonly referrer: string | null;
};

type ExploreModeLaunchIntentState = {
  readonly observedPreset: string | null;
  readonly observedReferrer: string | null;
  readonly preset: TRAQIV2PredefinedChartKey | null;
  readonly priorUri: string | null;
  readonly clearedPreset: string | null;
};

type ExploreModeLaunchIntentAction =
  | { readonly type: 'synchronize'; query: ExploreModeLaunchQuery }
  | { readonly type: 'clearPreset' };

export type ExploreModeLaunchIntent = Readonly<{
  preset: TRAQIV2PredefinedChartKey | null;
  priorUri: string | null;
  clearPreset: () => void;
}>;

const getStringQueryParam = (value: QueryParamValue): string | null =>
  typeof value === 'string' ? value : null;

const decodeAndValidateReferrer = (encodedReferrer: string): string | null => {
  let decodedReferrer: string;
  try {
    decodedReferrer = atob(encodedReferrer);
  } catch {
    return null;
  }

  if (!decodedReferrer.startsWith('/') || decodedReferrer.startsWith('//')) {
    return null;
  }

  let parsedReferrer: URL;
  try {
    parsedReferrer = new URL(decodedReferrer, 'https://creator-hub.invalid');
  } catch {
    return null;
  }

  if (parsedReferrer.origin !== 'https://creator-hub.invalid') {
    return null;
  }

  const path = `${parsedReferrer.pathname}${parsedReferrer.search}${parsedReferrer.hash}`;
  const page =
    parsedReferrer.pathname === '/analytics/acquisition' &&
    parsedReferrer.searchParams.get('tab') === 'homeRecommendations'
      ? analyticsUserAcquisitionRFYNavigationItem
      : getAnalyticsNavigationItemFromPath(parsedReferrer.pathname);
  return page ? path : null;
};

const createLaunchIntentState = (query: ExploreModeLaunchQuery): ExploreModeLaunchIntentState => {
  const preset =
    query.preset && isCentralizedPredefinedChartKey(query.preset) ? query.preset : null;
  const priorUri = query.referrer ? decodeAndValidateReferrer(query.referrer) : null;
  return {
    observedPreset: query.preset,
    observedReferrer: query.referrer,
    preset,
    priorUri,
    clearedPreset: null,
  };
};

const synchronizeLaunchIntent = (
  state: ExploreModeLaunchIntentState,
  query: ExploreModeLaunchQuery,
): ExploreModeLaunchIntentState => {
  const isPresetChanged = state.observedPreset !== query.preset;
  const isReferrerChanged = state.observedReferrer !== query.referrer;
  const nextPreset =
    isPresetChanged &&
    query.preset &&
    query.preset !== state.clearedPreset &&
    isCentralizedPredefinedChartKey(query.preset)
      ? query.preset
      : state.preset;
  const nextReferrerUri = isReferrerChanged
    ? query.referrer
      ? decodeAndValidateReferrer(query.referrer)
      : null
    : null;

  return {
    ...state,
    observedPreset: query.preset,
    observedReferrer: query.referrer,
    preset: nextPreset,
    priorUri: nextReferrerUri ?? state.priorUri,
    // Keep the tombstone until a different preset value appears. Dropping it
    // when the URL is empty lets a stale router.query snapshot re-add the
    // same preset and look like a new launch.
    clearedPreset:
      query.preset != null && query.preset !== state.clearedPreset ? null : state.clearedPreset,
  };
};

const launchIntentReducer = (
  state: ExploreModeLaunchIntentState,
  action: ExploreModeLaunchIntentAction,
): ExploreModeLaunchIntentState => {
  switch (action.type) {
    case 'synchronize':
      return synchronizeLaunchIntent(state, action.query);
    case 'clearPreset':
      return {
        ...state,
        preset: null,
        // URL cleanup normally runs before the user edits the preset-backed
        // chart, so observedPreset may already be null here. Preserve the
        // accepted preset as the tombstone to reject a stale router snapshot.
        clearedPreset: state.preset ?? state.clearedPreset,
      };
    default: {
      const exhaustiveCheck: never = action;
      throw new Error(`Unhandled Explore Mode launch intent action ${String(exhaustiveCheck)}`);
    }
  }
};

export default function useExploreModeLaunchIntent(): ExploreModeLaunchIntent {
  const [queryParams] = useQueryParams(ExploreModeLaunchIntentQueryKeys);
  const query = useMemo(
    (): ExploreModeLaunchQuery => ({
      preset: getStringQueryParam(queryParams[AnalyticsQueryParams.Preset]),
      referrer: getStringQueryParam(queryParams[AnalyticsQueryParams.Referrer]),
    }),
    [queryParams],
  );
  const [state, dispatch] = useReducer(launchIntentReducer, query, createLaunchIntentState);

  if (state.observedPreset !== query.preset || state.observedReferrer !== query.referrer) {
    dispatch({ type: 'synchronize', query });
  }

  const clearPreset = useCallback(() => {
    dispatch({ type: 'clearPreset' });
  }, []);

  return {
    preset: state.preset,
    priorUri: state.priorUri,
    clearPreset,
  };
}
