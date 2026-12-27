'use memo';

import { useQuery } from '@tanstack/react-query';
import { placeSafetyStatusQueryOptions } from '@modules/react-query/placeSafetyStatus/placeSafetyStatusQueries';
import { useExperienceAnalyticsGameDetails } from '../context/ExperienceAnalyticsGameDetailsProvider';
import { ExperienceSafetyStatus } from '../enums/ExperienceSafetyStatus';

const useGetExperienceSafetyStatus = (): ExperienceSafetyStatus | undefined => {
  const { rootPlaceId } = useExperienceAnalyticsGameDetails();

  const { data } = useQuery({
    ...placeSafetyStatusQueryOptions(rootPlaceId),
    select: (placeSafetyStatus): ExperienceSafetyStatus => {
      if (!placeSafetyStatus) {
        return ExperienceSafetyStatus.Green;
      }

      const { userPlayabilityRestrictions, discoveryBlocked } = placeSafetyStatus;

      if (userPlayabilityRestrictions === 'RestrictedForAll') {
        return ExperienceSafetyStatus.Red;
      }

      if (userPlayabilityRestrictions === 'RestrictedToOwner') {
        return ExperienceSafetyStatus.Orange;
      }

      if (discoveryBlocked === true) {
        return ExperienceSafetyStatus.Yellow;
      }

      // no restrictions
      return ExperienceSafetyStatus.Green;
    },
  });

  return data;
};
export default useGetExperienceSafetyStatus;
