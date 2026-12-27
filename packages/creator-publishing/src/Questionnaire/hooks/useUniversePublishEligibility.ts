import { useQuery } from '@tanstack/react-query';
import { getUniversePublishEligibilityQueryOptions } from '../../queries/coreContentQueries';

const useUniversePublishEligibility = (universeId: number) =>
  useQuery(getUniversePublishEligibilityQueryOptions(universeId));

export default useUniversePublishEligibility;
