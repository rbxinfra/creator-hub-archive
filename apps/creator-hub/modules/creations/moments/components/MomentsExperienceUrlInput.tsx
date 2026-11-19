import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useFlag } from '@rbx/flags';
import { Button, TextInput } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { isMomentsSitetestUrlParsingEnabled } from '@generated/flags/creatorCreations';
import gamesClient from '@modules/clients/games';
import type { TExperience } from '@modules/home/providers/ExperienceProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  logMomentsCreationsError,
  MomentsCreationsErrorOperation,
} from '../logging/momentsCreationsErrorLogging';
import {
  logMomentsCreationsAttempt,
  logMomentsCreationsSuccess,
  MomentsCreationsOperation,
} from '../logging/momentsCreationsEventLogging';
import {
  getMomentsExperienceUrlRegexMatches,
  UrlIdType,
} from '../utils/momentsExperienceUrlPatterns';

type MomentsExperienceUrlInputProps = {
  onExperienceResolved: (experience: TExperience) => void;
  isDisabled?: boolean;
};

const getUniverseIdForPlace = async (placeId: number) => {
  const placeDetails = await gamesClient.multigetPlaceDetails([placeId]);
  return placeDetails[0]?.universeId;
};

const getGameDetail = async (universeId: number) => {
  const gameDetailsResponse = await gamesClient.getDetails([universeId]);
  return gameDetailsResponse.data?.find((detail) => detail.id === universeId);
};

const MomentsExperienceUrlInput: FC<MomentsExperienceUrlInputProps> = ({
  onExperienceResolved,
  isDisabled = false,
}) => {
  const { translate } = useTranslation();
  const { ready: isSitetestUrlParsingFlagReady, value: isSitetestUrlParsingEnabled } = useFlag(
    isMomentsSitetestUrlParsingEnabled,
  );
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | undefined>();

  const regexMatches = useMemo(() => {
    const includeSitetestUrls =
      isSitetestUrlParsingFlagReady && (isSitetestUrlParsingEnabled ?? false);

    return getMomentsExperienceUrlRegexMatches(includeSitetestUrls);
  }, [isSitetestUrlParsingEnabled, isSitetestUrlParsingFlagReady]);

  const isValidInput = useMemo(
    () => url.trim().length > 0 && regexMatches.some(({ regex }) => regex.test(url.trim())),
    [regexMatches, url],
  );

  const resolveExperience = useCallback(async () => {
    const trimmed = url.trim();
    const match = regexMatches.find(({ regex }) => regex.test(trimmed));
    if (!match) {
      return;
    }

    const matchId = Number(match.regex.exec(trimmed)?.[1]);

    // IDs past Number.MAX_SAFE_INTEGER lose precision and would look up a different ID.
    if (!Number.isSafeInteger(matchId) || matchId <= 0) {
      setErrorMessage(translate('Error.ExperienceNotFound'));
      return;
    }

    const resolveContext = {
      inputValue: trimmed,
      idType: match.idType,
      matchedId: matchId,
    };

    setIsLoading(true);
    setErrorMessage(undefined);
    logMomentsCreationsAttempt(MomentsCreationsOperation.ResolveExperience, resolveContext);

    // Set once a place lookup resolves, so every log after that point carries both IDs.
    let universeIdFromPlace: number | undefined;

    try {
      let gameDetail: Awaited<ReturnType<typeof getGameDetail>>;
      let isAmbiguousId: boolean | undefined;

      if (match.idType === UrlIdType.PlaceId) {
        universeIdFromPlace = await getUniverseIdForPlace(matchId);
        if (!universeIdFromPlace) {
          logMomentsCreationsError(
            MomentsCreationsErrorOperation.ResolveExperience,
            'Experience not found',
            {
              ...resolveContext,
              placeId: matchId,
              reason: 'ExperienceNotFound',
            },
          );
          setErrorMessage(translate('Error.ExperienceNotFound'));
          setIsLoading(false);
          return;
        }
        gameDetail = await getGameDetail(universeIdFromPlace);
      } else if (match.idType === UrlIdType.UniverseOrPlaceId) {
        // A typed ID is usually a universe ID, but may be a place ID (the number in a /games/ URL).
        // Both lookups run in parallel; a universe match wins, and the place is the fallback.
        const [universeResult, placeResult] = await Promise.allSettled([
          getGameDetail(matchId),
          getUniverseIdForPlace(matchId),
        ]);
        // Only fall back to the place once the universe lookup has succeeded without a match. If it
        // failed, the ID may still be a valid universe, and the place could be a different experience.
        if (universeResult.status === 'rejected') {
          throw universeResult.reason;
        }

        if (universeResult.value) {
          gameDetail = universeResult.value;
          // Left unset when the place lookup failed, since a tie can't be ruled in or out. A place
          // in the same universe points at the same experience, so it isn't a tie.
          if (placeResult.status === 'fulfilled') {
            isAmbiguousId = placeResult.value != null && placeResult.value !== matchId;
          }
        } else {
          if (placeResult.status === 'rejected') {
            throw placeResult.reason;
          }
          universeIdFromPlace = placeResult.value;
          // The universe lookup already covered this ID; refetching it would miss again.
          if (universeIdFromPlace && universeIdFromPlace !== matchId) {
            gameDetail = await getGameDetail(universeIdFromPlace);
          }
        }
      } else {
        gameDetail = await getGameDetail(matchId);
      }

      if (!gameDetail?.id) {
        logMomentsCreationsError(
          MomentsCreationsErrorOperation.ResolveExperience,
          'Experience not found',
          {
            ...resolveContext,
            experienceId: universeIdFromPlace ?? matchId,
            placeId: universeIdFromPlace != null ? matchId : undefined,
            reason: 'ExperienceNotFound',
          },
        );
        setErrorMessage(translate('Error.ExperienceNotFound'));
        setIsLoading(false);
        return;
      }

      onExperienceResolved({
        id: gameDetail.id,
        name: gameDetail.name ?? undefined,
        description: gameDetail.description ?? undefined,
        rootPlaceId: gameDetail.rootPlaceId ?? undefined,
      });
      logMomentsCreationsSuccess(MomentsCreationsOperation.ResolveExperience, {
        ...resolveContext,
        experienceId: gameDetail.id,
        placeId: gameDetail.id === universeIdFromPlace ? matchId : undefined,
        isAmbiguousId,
      });
      setUrl('');
    } catch (resolveError) {
      logMomentsCreationsError(MomentsCreationsErrorOperation.ResolveExperience, resolveError, {
        ...resolveContext,
        experienceId:
          universeIdFromPlace ?? (match.idType !== UrlIdType.PlaceId ? matchId : undefined),
        placeId:
          universeIdFromPlace != null || match.idType === UrlIdType.PlaceId ? matchId : undefined,
      });
      setErrorMessage(translate('Error.ExperienceNotFound'));
    } finally {
      setIsLoading(false);
    }
  }, [onExperienceResolved, regexMatches, translate, url]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter' && isValidInput) {
        void resolveExperience();
        event.preventDefault();
      }
    },
    [isValidInput, resolveExperience],
  );

  return (
    <div className='flex flex-row gap-x-medium items-end width-full'>
      <div className='grow-1 min-width-0'>
        <TextInput
          label={translate('CreateMomentModal.ExperienceInput.Label')}
          placeholder={translate('CreateMomentModal.ExperienceInput.Placeholder')}
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            setErrorMessage(undefined);
          }}
          onKeyDown={handleKeyDown}
          hasError={errorMessage != null}
          error={errorMessage}
          isDisabled={isDisabled || isLoading}
          size='Medium'
        />
      </div>
      <Button
        variant='Emphasis'
        size='Medium'
        // Since the TextInput and this button share a flex row with `items-end`,
        // when an error renders below the input, the button needs compensating
        // bottom margin to stay aligned. This value depends on foundation-ui
        // sizing and may need to be updated if that changes.
        className={errorMessage ? 'margin-bottom-[22px]' : undefined}
        isDisabled={!isValidInput || isLoading}
        isLoading={isLoading}
        onClick={() => {
          void resolveExperience();
        }}>
        {translate('Action.Add')}
      </Button>
    </div>
  );
};

export default withTranslation(MomentsExperienceUrlInput, [
  TranslationNamespace.Creations,
  TranslationNamespace.Controls,
]);
