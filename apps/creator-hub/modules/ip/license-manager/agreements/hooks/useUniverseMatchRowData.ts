import type { AgreementCandidateResponse } from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { useIpFamilyQuery } from '../../../ipFamilies/hooks/ipFamily';
import { getCreatorDisplayName, normalizeCreatorType } from '../../utils/creatorName';
import { getContentMaturityLabelFromEnum } from '../../utils/maturityRating';
import useDebouncedContentMaturity, {
  NO_CONTENT_MATURITY_FOUND_FOR_ID,
} from './experienceGuidelines';
import { NO_GAME_FOUND_FOR_ID, useDebouncedGameDetails } from './games';

const useUniverseMatchRowData = (match: AgreementCandidateResponse) => {
  const { translate } = useTranslation();
  const experienceId = Number(match.candidateId);
  const hasContentMaturityFromMatch = match.universeContentMaturity !== undefined;
  const gameRequest = useDebouncedGameDetails(experienceId);
  const maturityRequest = useDebouncedContentMaturity(experienceId);
  const ipFamilyRequest = useIpFamilyQuery(match.ipFamilyId ?? undefined);
  const isMaturityPending = !hasContentMaturityFromMatch && maturityRequest.isPending;
  const isRevalidatingUnavailableGame =
    gameRequest.data === NO_GAME_FOUND_FOR_ID && gameRequest.isFetching;
  const isPending =
    gameRequest.isPending ||
    isRevalidatingUnavailableGame ||
    isMaturityPending ||
    ipFamilyRequest.isPending;
  const isGameUnavailable = gameRequest.data === NO_GAME_FOUND_FOR_ID;
  const gameData = gameRequest.data === NO_GAME_FOUND_FOR_ID ? undefined : gameRequest.data;
  const displayName =
    !isPending && !gameRequest.error && !isGameUnavailable
      ? (gameData?.name ?? translate('Label.Unknown'))
      : undefined;

  let contentMaturity = '';
  if (hasContentMaturityFromMatch) {
    contentMaturity = translate(getContentMaturityLabelFromEnum(match.universeContentMaturity));
  } else if (maturityRequest.error || maturityRequest.data === NO_CONTENT_MATURITY_FOUND_FOR_ID) {
    contentMaturity = translate('Label.MaturityRatingNoneAvailable');
  } else {
    contentMaturity = maturityRequest.data ?? translate('Label.MaturityRatingNoneAvailable');
  }

  const creatorName = gameData?.creator?.name;
  const normalizedCreatorType = normalizeCreatorType(gameData?.creator?.type);

  return {
    contentMaturity,
    creatorId: gameData?.creator?.id,
    creatorName: creatorName ?? '',
    creatorType: gameData?.creator?.type,
    creatorDisplayName: creatorName
      ? getCreatorDisplayName(normalizedCreatorType, creatorName)
      : '',
    creatorHasVerifiedBadge: gameData?.creator?.hasVerifiedBadge === true,
    normalizedCreatorType,
    displayName,
    experienceId,
    gameName: gameData?.name,
    hasGameError: gameRequest.error != null,
    ipFamilyName: ipFamilyRequest.data?.name ?? translate('Label.Unknown'),
    isGameUnavailable,
    isPending,
    rootPlaceId: gameData?.rootPlaceId ?? undefined,
  };
};

export default useUniverseMatchRowData;
