import { createContext, useContext } from 'react';

export type AnalyticsRequestTrigger = 'eager' | 'viewport' | 'tab-selection' | 'fallback';

export type AnalyticsRequestEligibility = {
  isEligible: boolean;
  trigger: AnalyticsRequestTrigger | null;
};

const EagerAnalyticsRequestEligibility: AnalyticsRequestEligibility = {
  isEligible: true,
  trigger: 'eager',
};

export const AnalyticsRequestEligibilityContext = createContext<AnalyticsRequestEligibility>(
  EagerAnalyticsRequestEligibility,
);

export const useAnalyticsRequestEligibility = (): AnalyticsRequestEligibility =>
  useContext(AnalyticsRequestEligibilityContext);
