'use memo';

import { createContext, useContext, useMemo } from 'react';
import type { TRAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import type { ExperienceAnalyticsBreakdownBundle } from './useQueryBasedBreakdownBundle';

const setBreakdown = async () => {};

const DefaultAnalyticsCurrentBreakdownContext = {
  breakdown: [],
  setBreakdown,
};

// Exported so that Layer 2 (PageConfigAwareBreakdownProvider) can provide to this same context
export const AnalyticsCurrentBreakdownContext = createContext<ExperienceAnalyticsBreakdownBundle>(
  DefaultAnalyticsCurrentBreakdownContext,
);
AnalyticsCurrentBreakdownContext.displayName = 'ExperienceAnalyticsCurrentBreakdown';

export const useAnalyticsCurrentBreakdownBundleUnfiltered = () => {
  return useContext(AnalyticsCurrentBreakdownContext);
};

export const useAnalyticsCurrentBreakdownBundle = (
  supportedDimensions: readonly TRAQIV2Dimension[],
) => {
  const { breakdown, setBreakdown: setBreakdownFromContext } = useContext(
    AnalyticsCurrentBreakdownContext,
  );
  return useMemo(() => {
    return {
      breakdown: breakdown.filter((dimension) => supportedDimensions.includes(dimension)),
      setBreakdown: setBreakdownFromContext,
    };
  }, [breakdown, setBreakdownFromContext, supportedDimensions]);
};
