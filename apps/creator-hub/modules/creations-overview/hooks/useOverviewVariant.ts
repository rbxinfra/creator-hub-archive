import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';

/**
 * The variant of experience overview page to display to users
 */
export enum OverviewVariant {
  // User sees only the header, nothing else.
  HeaderOnly,
  // User sees insights returned from the backend.
  Insights,
  // User sees static insight cards instead of results from backend.
  StaticInsights,
}

/**
 * Returns the variant of the overview page.
 * @param universeId - universe ID that we are querying.
 */
const useOverviewVariant = (universeId: number) => {
  const { experienceHasInsightsAccess, isError, isPending, userCanViewAnalyticsForUniverse } =
    useAnalyticsExperiencePermissions(universeId);

  let variant = OverviewVariant.HeaderOnly;
  if (userCanViewAnalyticsForUniverse) {
    variant = experienceHasInsightsAccess
      ? OverviewVariant.Insights
      : OverviewVariant.StaticInsights;
  }

  return { isLoading: isPending, isError, variant };
};

export default useOverviewVariant;
