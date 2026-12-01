import { useMemo } from 'react';
import { useQueries } from '@tanstack/react-query';
import type { AgreementCandidateResponse } from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { getCreatorDisplayName, normalizeCreatorType } from '../../utils/creatorName';
import type {
  UniverseMatchesBulkSelection,
  UniverseMatchesBulkSelectionRow,
} from '../components/UniverseMatchesTable.types';
import { getGameDetailsQueryOptions, NO_GAME_FOUND_FOR_ID } from './games';

const useUniverseMatchesResolvedSelection = (
  candidates: readonly AgreementCandidateResponse[],
  bulkSelection?: UniverseMatchesBulkSelection,
) => {
  const { translate } = useTranslation();
  const experienceIds = useMemo(
    () => Array.from(new Set(candidates.map(({ candidateId }) => Number(candidateId)))),
    [candidates],
  );
  const gameRequests = useQueries({
    queries: experienceIds.map((experienceId) => {
      const options = getGameDetailsQueryOptions(experienceId);
      return {
        ...options,
        enabled: bulkSelection !== undefined && options.enabled,
      };
    }),
    combine: (results) => results,
  });
  const gameRequestsByExperienceId = useMemo(
    () => new Map(experienceIds.map((experienceId, index) => [experienceId, gameRequests[index]])),
    [experienceIds, gameRequests],
  );
  const areAllLoadedRowsResolved = candidates.every((candidate) => {
    if (!candidate.id) {
      return true;
    }
    const request = gameRequestsByExperienceId.get(Number(candidate.candidateId));
    return (
      request !== undefined &&
      !request.isPending &&
      !(request.data === NO_GAME_FOUND_FOR_ID && request.isFetching)
    );
  });
  const resolvedSelectionRows = useMemo(
    () =>
      candidates.flatMap<UniverseMatchesBulkSelectionRow>((candidate) => {
        const request = gameRequestsByExperienceId.get(Number(candidate.candidateId));
        if (
          !candidate.id ||
          request === undefined ||
          request.isPending ||
          request.error ||
          request.data === NO_GAME_FOUND_FOR_ID
        ) {
          return [];
        }
        return [
          {
            candidate,
            displayName: request.data?.name ?? translate('Label.Unknown'),
            creatorDisplayName: request.data?.creator?.name
              ? getCreatorDisplayName(
                  normalizeCreatorType(request.data.creator.type),
                  request.data.creator.name,
                )
              : undefined,
            rootPlaceId: request.data?.rootPlaceId ?? undefined,
          },
        ];
      }),
    [candidates, gameRequestsByExperienceId, translate],
  );
  const areAllResolvedRowsSelected =
    resolvedSelectionRows.length > 0 &&
    resolvedSelectionRows.every(({ candidate }) =>
      candidate.id ? bulkSelection?.isSelected(candidate.id) : false,
    );

  return {
    areAllLoadedRowsResolved,
    areAllResolvedRowsSelected,
    resolvedSelectionRows,
  };
};

export default useUniverseMatchesResolvedSelection;
