'use memo';

import type { FC } from 'react';
import React, { useMemo, useCallback, useEffect, useRef } from 'react';
import { resolveSurfaceBreakdownState } from '@rbx/creator-analytics/core';
import type { TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import {
  toSelectableBreakdownDimension,
  toSupportedReplacementDimension,
} from '../../chartConfigurator/ChartConfiguratorDimensions';
import type { CreatorAnalyticsPageSurfaceConfig } from '../../types/RAQIV2PageConfig';
import { AnalyticsCurrentBreakdownContext } from '../AnalyticsCurrentBreakdownBundleProvider';
import { useRawAnalyticsQueryParams } from '../rawQueryParams/RawAnalyticsQueryParamsProvider';
import type { ExperienceAnalyticsBreakdownBundle } from '../useQueryBasedBreakdownBundle';

type PageConfigAwareBreakdownProviderProps = {
  children: React.ReactNode;
  config?: CreatorAnalyticsPageSurfaceConfig;
};

export const PageConfigAwareBreakdownProvider: FC<PageConfigAwareBreakdownProviderProps> = ({
  children,
  config,
}) => {
  const rawParams = useRawAnalyticsQueryParams();
  const hasAppliedDefaultsRef = useRef(false);

  const supportedDimensions = useMemo(() => config?.breakdownDimensions ?? [], [config]);
  const defaultBreakdown = useMemo(() => config?.defaultBreakdown ?? [], [config]);

  const breakdown = useMemo<TRAQIV2Dimension[]>(
    () =>
      resolveSurfaceBreakdownState({
        rawBreakdown: rawParams.breakdown,
        supportedDimensions,
        defaultBreakdown,
        mapSelectableDimension: toSelectableBreakdownDimension,
        resolveReplacementDimension: toSupportedReplacementDimension,
      }),
    [rawParams, supportedDimensions, defaultBreakdown],
  );

  useEffect(() => {
    if (
      rawParams.breakdown === undefined &&
      defaultBreakdown.length > 0 &&
      !hasAppliedDefaultsRef.current
    ) {
      rawParams.setBreakdown([...defaultBreakdown]);
      hasAppliedDefaultsRef.current = true;
    }
  }, [rawParams, defaultBreakdown]);

  const hasCanonicalizedRef = useRef(false);
  useEffect(() => {
    if (hasCanonicalizedRef.current || rawParams.breakdown === undefined) {
      return;
    }
    const raw = rawParams.breakdown;
    if (breakdown.length === raw.length && breakdown.every((dim, i) => dim === raw[i])) {
      return;
    }
    rawParams.setBreakdown(breakdown);
    hasCanonicalizedRef.current = true;
  }, [rawParams, breakdown]);

  const setBreakdown = useCallback(
    (newBreakdown: TRAQIV2Dimension[]) => {
      rawParams.setBreakdown(newBreakdown);
    },
    [rawParams],
  );

  const bundle = useMemo<ExperienceAnalyticsBreakdownBundle>(
    () => ({
      breakdown,
      setBreakdown,
    }),
    [breakdown, setBreakdown],
  );

  return (
    <AnalyticsCurrentBreakdownContext.Provider value={bundle}>
      {children}
    </AnalyticsCurrentBreakdownContext.Provider>
  );
};
