import type { UseQueryResult } from '@tanstack/react-query';
import { useQuery } from '@tanstack/react-query';
import type { SearchUniversesResponse } from '@rbx/client-universes-api/v1';
import universesClient, { type V1SearchUniversesRequest } from '@modules/clients/universes';

export default function useSearchUniverses(
  request: V1SearchUniversesRequest,
): UseQueryResult<SearchUniversesResponse> {
  return useQuery({
    queryKey: ['searchUniverses', JSON.stringify(request)] as const,
    queryFn: async () => {
      return universesClient.searchUniverses(request);
    },
    enabled: !!(request.creatorType && request.creatorTargetId),
  });
}
