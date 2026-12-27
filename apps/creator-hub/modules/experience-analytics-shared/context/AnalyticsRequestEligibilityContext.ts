import { createContext, useContext } from 'react';

/**
 * How a chart became eligible to request data. `eager` means no deferred-request boundary applies.
 * A boundary that does not defer still latches its own trigger: `flag-off` when the rollout flag is
 * off, `flag-timeout` when the flag never became ready and the boundary failed open, and
 * `fallback` when IntersectionObserver is unavailable.
 */
export type AnalyticsRequestTrigger =
  | 'eager'
  | 'viewport'
  | 'tab-selection'
  | 'fallback'
  | 'flag-off'
  | 'flag-timeout';

export type AnalyticsRequestEligibility =
  | { isEligible: true; trigger: AnalyticsRequestTrigger }
  | { isEligible: false; trigger: null };

const EagerAnalyticsRequestEligibility: AnalyticsRequestEligibility = {
  isEligible: true,
  trigger: 'eager',
};

export const AnalyticsRequestEligibilityContext = createContext<AnalyticsRequestEligibility>(
  EagerAnalyticsRequestEligibility,
);

export const useAnalyticsRequestEligibility = (): AnalyticsRequestEligibility =>
  useContext(AnalyticsRequestEligibilityContext);
