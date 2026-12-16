'use memo';

import type { FC } from 'react';
import React, { useMemo, useCallback, useEffect, useRef } from 'react';
import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import { resolveSurfaceAnnotationTypes } from '@rbx/creator-analytics/core';
import { useFlag } from '@rbx/flags';
import { adsActivityAnnotationsEnabled } from '@generated/flags/advertiserPublisherExperience';
import { useAuthentication } from '@modules/authentication/providers';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import {
  AnnotationType,
  isAnnotationAlertType,
  RAQIV2ChartResourceType,
} from '@modules/clients/analytics';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import AnalyticsQueryRetry from '../../components/AnalyticsQueryRetry';
import type { AnnotationOptions } from '../../constants/annotationConfig';
import {
  getAnnotationOptionsFromAnnotationTypes,
  getAnnotationTypesFromAnnotationOptions,
} from '../../constants/annotationConfig';
import { useBestSupportedChartResourceOfTypes } from '../../hooks/useChartResourceProvider';
import { useTimeSeriesAnnotations } from '../../hooks/useTimeSeriesAnnotations';
import type { AnalyticsCurrentAnnotationsBundleContextType } from '../../types/AnalyticsCurrentAnnotationsBundleContext';
import type { CreatorAnalyticsPageSurfaceConfig } from '../../types/RAQIV2PageConfig';
import { useRAQIAnalyticsCurrentFilterBundle } from '../AnalyticsCurrentFilterBundleProvider';
import { CreatorAnalyticsCurrentAnnotationsBundleContext } from '../CreatorAnalyticsCurrentAnnotationsBundleProvider';
import { ExperienceAnalyticsCurrentAnnotationsBundleContext } from '../ExperienceAnalyticsCurrentAnnotationsBundleProvider';
import { useRawAnalyticsQueryParams } from '../rawQueryParams/RawAnalyticsQueryParamsProvider';

const DEFAULT_RESOURCE_TYPES: ChartResourceType[] = [
  ChartResourceType.Universe,
  ChartResourceType.Group,
  ChartResourceType.User,
];

function toChartResourceType(raqiType: RAQIV2ChartResourceType): ChartResourceType {
  switch (raqiType) {
    case RAQIV2ChartResourceType.Universe:
      return ChartResourceType.Universe;
    case RAQIV2ChartResourceType.Group:
      return ChartResourceType.Group;
    case RAQIV2ChartResourceType.User:
      return ChartResourceType.User;
    default: {
      const exhaustiveCheck: never = raqiType;
      throw new Error(`Unknown RAQIV2ChartResourceType: ${String(exhaustiveCheck)}`);
    }
  }
}

type AnnotationTypeOrNone = AnnotationType | 'None';

type PageConfigAwareAnnotationProviderProps = {
  children: React.ReactNode;
  config: CreatorAnalyticsPageSurfaceConfig;
};

const dimensionDependencies = [RAQIV2Dimension.Place];

export const PageConfigAwareAnnotationProvider: FC<PageConfigAwareAnnotationProviderProps> = ({
  children,
  config,
}) => {
  const rawParams = useRawAnalyticsQueryParams();
  const { startDate, endDate } = useAnalyticsCurrentDateRangeBundle();
  const hasAppliedDefaultsRef = useRef(false);

  const configuredResourceTypes = config.resourceTypes;
  const resourceTypes = useMemo(() => {
    if (configuredResourceTypes && configuredResourceTypes.length > 0) {
      return configuredResourceTypes.map(toChartResourceType);
    }
    return DEFAULT_RESOURCE_TYPES;
  }, [configuredResourceTypes]);

  const resource = useBestSupportedChartResourceOfTypes(resourceTypes);
  const { user } = useAuthentication();
  const currentGroup = useCurrentGroup();
  const adsScope = user?.id
    ? `${user.id}:${currentGroup?.id ?? 'personal'}:${resource.id}`
    : undefined;

  const isUniverseResourceType = resource.type === ChartResourceType.Universe;

  const { ready: adsActivityFlagReady, value: adsActivityFlagValue } = useFlag(
    adsActivityAnnotationsEnabled,
  );
  const adsActivityEnabled = adsActivityFlagReady && adsActivityFlagValue;
  const { supportedAnnotationTypes, defaultAnnotationTypes } = useMemo(() => {
    const isEnabled = (type: AnnotationType) =>
      type !== AnnotationType.AdsActivity || adsActivityEnabled;
    return {
      supportedAnnotationTypes:
        config.surfaceAnnotationOptions.supportedAnnotationTypes.filter(isEnabled),
      defaultAnnotationTypes:
        config.surfaceAnnotationOptions.defaultAnnotationTypes.filter(isEnabled),
    };
  }, [config.surfaceAnnotationOptions, adsActivityEnabled]);

  const shouldApplyDefaults = !rawParams.annotations?.length;

  const queriedAnnotationTypes = useMemo<AnnotationTypeOrNone[]>(
    () =>
      resolveSurfaceAnnotationTypes({
        rawAnnotations: rawParams.annotations,
        supportedAnnotationTypes,
        defaultAnnotationTypes,
        isAlertType: isAnnotationAlertType,
      }),
    [rawParams.annotations, supportedAnnotationTypes, defaultAnnotationTypes],
  );

  useEffect(() => {
    if (
      shouldApplyDefaults &&
      defaultAnnotationTypes.length > 0 &&
      !hasAppliedDefaultsRef.current
    ) {
      rawParams.setAnnotations([...defaultAnnotationTypes]);
      hasAppliedDefaultsRef.current = true;
    }
  }, [rawParams, defaultAnnotationTypes, shouldApplyDefaults]);

  const requestAnnotationTypes = useMemo(
    () => queriedAnnotationTypes.filter((value) => value !== 'None'),
    [queriedAnnotationTypes],
  );

  const queriedAnnotationWithoutAlertType = useMemo(
    () => queriedAnnotationTypes.filter((type) => type === 'None' || !isAnnotationAlertType(type)),
    [queriedAnnotationTypes],
  );

  const { gameDetails } = useCurrentGame();
  const { filters: placeFilters } = useRAQIAnalyticsCurrentFilterBundle(dimensionDependencies);
  const placeId = useMemo(() => {
    const strNum = placeFilters[0]?.values[0] || gameDetails?.rootPlaceId;
    return strNum ? Number(strNum) : undefined;
  }, [gameDetails?.rootPlaceId, placeFilters]);

  // Page-level annotations remain eager because they also feed the annotation controls. Requests
  // that depend on a chart's context are gated inside AnalyticsConfigChart, where that chart's
  // visibility eligibility is available.
  const {
    timeSeriesAnnotations,
    getCurrentSupportedAnnotations,
    updateTimeSeriesAnnotationsGivenChartContext,
    annotationRetry,
  } = useTimeSeriesAnnotations({
    resource,
    annotationTypes: requestAnnotationTypes,
    startUtc: startDate,
    endUtc: endDate,
    rootPlaceId: gameDetails?.rootPlaceId,
    placeId,
    adsScope: requestAnnotationTypes.includes(AnnotationType.AdsActivity) ? adsScope : undefined,
  });

  const onAnnotationOptionsChange = useCallback(
    (options: AnnotationOptions[] | null) => {
      if (options) {
        const annotationTypes = getAnnotationTypesFromAnnotationOptions(options);
        rawParams.setAnnotations(annotationTypes);
      }
    },
    [rawParams],
  );

  const contextValue = useMemo<AnalyticsCurrentAnnotationsBundleContextType>(
    () => ({
      supportedAnnotationTypes,
      defaultAnnotationTypes,
      selectedAnnotationOptions: getAnnotationOptionsFromAnnotationTypes(
        queriedAnnotationWithoutAlertType,
      ),
      timeSeriesAnnotations: timeSeriesAnnotations ?? undefined,
      getCurrentSupportedAnnotations,
      onAnnotationOptionsChange,
      updateTimeSeriesAnnotationsGivenChartContext,
    }),
    [
      supportedAnnotationTypes,
      defaultAnnotationTypes,
      queriedAnnotationWithoutAlertType,
      timeSeriesAnnotations,
      getCurrentSupportedAnnotations,
      onAnnotationOptionsChange,
      updateTimeSeriesAnnotationsGivenChartContext,
    ],
  );

  const ContextProvider = isUniverseResourceType
    ? ExperienceAnalyticsCurrentAnnotationsBundleContext.Provider
    : CreatorAnalyticsCurrentAnnotationsBundleContext.Provider;

  return (
    <ContextProvider value={contextValue}>
      {annotationRetry && <AnalyticsQueryRetry {...annotationRetry} />}
      <div className='[display:contents]'>{children}</div>
    </ContextProvider>
  );
};
