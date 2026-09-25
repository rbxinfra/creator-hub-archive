import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import { StatusCodes } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import { enableMeshTextureApiRemoveIdVerification } from '@generated/flags/gameEngineGeometry';
import { useAuthentication } from '@modules/authentication/providers';
import type { TGroup } from '@modules/authentication/types';
import developClient from '@modules/clients/develop';
import groupsClient from '@modules/clients/groups';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import type { User } from '@modules/clients/users';
import usersClient from '@modules/clients/users';
import GenreType from '@modules/experience-genre/enums/GenreType';
import useExperienceGenres from '@modules/experience-genre/hooks/useExperienceGenres';
import {
  getGenreAndSubgenre,
  getPlaceholderGenre,
  isPlaceholderEnum,
} from '@modules/experience-genre/utils/genreTypeUtils';
import { CreatorType } from '@modules/miscellaneous/common';
import { EmptyGrid } from '@modules/miscellaneous/components/EmptyGrid';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { ErrorPage } from '@modules/miscellaneous/error';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useGetExperienceGenre } from '@modules/react-query/experienceGenre';
import { fetchUserAmpStatusOfEnableMeshTextureApi } from '../../utils/checkConfigureEligibility';
import ConfigureExperienceForm from '../ConfigureExperienceForm/ConfigureExperienceForm';
import type { UniverseConfiguration } from '../ConfigureExperienceTypes';

const VALID_AUDIENCE_VALUES = new Set<number>([
  Audience.Editors,
  Audience.PlayTesters,
  Audience.Friends,
  Audience.Public,
]);

const parseAudiences = (raw: unknown): Audience[] | undefined => {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const valid = raw.filter((v): v is Audience => VALID_AUDIENCE_VALUES.has(Number(v)));
  return valid.length > 0 ? valid : undefined;
};
import { Audience, Privacy } from '../ConfigureExperienceTypes';

const ConfigureExperienceContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const {
    params: { enableAudienceControls },
    isFetched: isCreationsPermissionIxpFetched,
  } = useIXPParameters(IXPLayers.CreatorHubCreationsPermission);

  const { gameDetails, isLoadingGame, isErrorLoadingGame, canConfigure, refreshGameDetails } =
    useCurrentGame();
  const { translate } = useTranslation();
  const { ready: isRemoveIdvReady, value: removeIdvValue } = useFlag(
    enableMeshTextureApiRemoveIdVerification,
  );
  const isRemoveIdvEnabled = removeIdvValue === true;
  const [isUniverseDetailReady, setIsUniverseDetailReady] = useState<boolean>(false);
  const [isGetUniverseDetailFailed, setIsGetUniverseDetailFailed] = useState<boolean>(false);
  const [universeConfiguration, setUniverseConfiguration] = useState<UniverseConfiguration | null>(
    null,
  );
  const [ampStatusOfEnableMeshTextureApi, setAmpStatusOfEnableMeshTextureApi] =
    useState<string>('Denied');
  const [isOwnerOrGroupOwner, setIsOwnerOrGroupOwner] = useState<boolean>(false);
  const [experienceCreator, setExperienceCreator] = useState<User | TGroup>();
  const [isPublicConnectionsDisabled, setIsPublicConnectionsDisabled] = useState<boolean>(false);

  const { user } = useAuthentication();

  // oxlint-disable-next-line typescript-eslint/no-unsafe-assignment
  const { genreToSubgenre, subgenreToGenre } = useExperienceGenres();

  const { data: genreResponse, status: genreStatus } = useGetExperienceGenre(gameDetails?.id);

  const universeId = gameDetails?.id;

  const getUniverseDetails = useCallback(async () => {
    setIsUniverseDetailReady(false);
    setIsGetUniverseDetailFailed(false);
    try {
      if (universeId) {
        // Name/description come from develop: the games catalog lags writes, so
        // reading it after a save reverts the form. Genre syncs in its own effect
        // so this only refetches when the universe changes.
        const [developResponse, developResponseV2, universeDetails] = await Promise.all([
          developClient.getUniverseConfiguration(universeId),
          developClient.getUniverseConfigurationV2(universeId),
          developClient.getUniverseDetails(universeId),
        ]);
        if (
          typeof universeDetails.name !== 'undefined' &&
          typeof developResponse.privacyType !== 'undefined' &&
          typeof developResponse.isStudioAccessToApisAllowed !== 'undefined' &&
          typeof developResponse.isMeshTextureApiAccessAllowed !== 'undefined'
        ) {
          let privacy = developResponse.privacyType === 'Public' ? Privacy.Public : Privacy.Private;
          if (developResponseV2?.isFriendsOnly && privacy === Privacy.Public) {
            privacy = Privacy.PublicConnections;
          }
          setIsPublicConnectionsDisabled(
            (developResponseV2?.isForSale ?? false) ||
              (developResponseV2?.isForSaleInFiat ?? false),
          );

          setUniverseConfiguration({
            id: universeId,
            name: universeDetails.name,
            genre: '',
            subgenre: '',
            description: universeDetails.description ?? '',
            promotionalText: developResponse.promotionalText,
            privacy,
            audiences: parseAudiences(developResponse.audiences),
            isStudioAccessToApisAllowed: developResponse.isStudioAccessToApisAllowed,
            isMeshTextureApiAccessAllowed: developResponse.isMeshTextureApiAccessAllowed,
          });
        }
      }
    } catch {
      setIsGetUniverseDetailFailed(true);
    } finally {
      setIsUniverseDetailReady(true);
    }
  }, [universeId]);

  const getAmpStatus = useCallback(async () => {
    // Hold until the flag resolves, and never fetch when the flag removes ID
    // verification (the toggle is ungated then). Only fetch once the flag is off.
    if (!isRemoveIdvReady || isRemoveIdvEnabled) {
      return;
    }
    try {
      const status = await fetchUserAmpStatusOfEnableMeshTextureApi();
      if (typeof status !== 'undefined') {
        setAmpStatusOfEnableMeshTextureApi(status);
      }
    } catch {
      setAmpStatusOfEnableMeshTextureApi('Denied');
    }
  }, [isRemoveIdvReady, isRemoveIdvEnabled]);

  const getOwnershipStatus = useCallback(async () => {
    setIsOwnerOrGroupOwner(false);
    if (gameDetails && gameDetails.id && user) {
      const isGroup = gameDetails.creator?.type === CreatorType.Group;
      if (isGroup) {
        const groupId = gameDetails.creator?.id;
        if (groupId) {
          try {
            const groupInfoResponse = await groupsClient.getGroupInfo(groupId);
            const groupOwnerId = groupInfoResponse.owner?.userId;
            setIsOwnerOrGroupOwner(groupOwnerId === user.id);
            setExperienceCreator(groupInfoResponse);
          } catch {
            setIsOwnerOrGroupOwner(false);
          }
        }
      } else if (user.id === gameDetails.creator?.id) {
        setIsOwnerOrGroupOwner(true);
        setExperienceCreator(user);
      } else {
        setIsOwnerOrGroupOwner(false);
        try {
          if (gameDetails.creator?.id) {
            const ownerResponse = await usersClient.getUserById(gameDetails.creator?.id);
            setExperienceCreator(ownerResponse);
          }
        } catch {
          setExperienceCreator(gameDetails.creator);
        }
      }
    }
  }, [gameDetails, user]);

  const handleSavedUniverseConfiguration = useCallback(
    (savedUniverseId: number, saved: Partial<UniverseConfiguration>) => {
      // A save can finish after navigating to another universe; don't merge it there.
      setUniverseConfiguration((prev) =>
        prev && prev.id === savedUniverseId ? { ...prev, ...saved } : prev,
      );
    },
    [],
  );

  const handlePageReload = useCallback(() => {
    if (gameDetails && isGetUniverseDetailFailed) {
      void getUniverseDetails();
    } else {
      void refreshGameDetails();
    }
  }, [isGetUniverseDetailFailed, gameDetails, getUniverseDetails, refreshGameDetails]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- these async initializers update state
    void getUniverseDetails();
  }, [getUniverseDetails]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- these async initializers update state
    void getOwnershipStatus();
  }, [getOwnershipStatus]);

  // Kept separate from ownership so the flag resolving (which changes getAmpStatus
  // identity) does not re-trigger the ownership fetch.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- these async initializers update state
    void getAmpStatus();
  }, [getAmpStatus]);

  // isUniverseDetailReady re-applies genre onto each freshly loaded configuration.
  useEffect(() => {
    if (genreStatus !== 'success') {
      return;
    }
    const result = getGenreAndSubgenre(
      // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion
      genreResponse.genre as GenreType,
      genreToSubgenre,
      // oxlint-disable-next-line typescript-eslint/no-unsafe-argument
      subgenreToGenre,
    );
    // oxlint-disable-next-line react/set-state-in-effect -- genre query updates merge into local state
    setUniverseConfiguration((prev) => {
      if (
        !prev ||
        prev.id !== universeId ||
        (prev.genre === result.genre && prev.subgenre === result.subgenre)
      ) {
        return prev;
      }
      return { ...prev, genre: result.genre, subgenre: result.subgenre };
    });
  }, [
    universeId,
    isUniverseDetailReady,
    genreResponse,
    genreStatus,
    genreToSubgenre,
    subgenreToGenre,
  ]);

  // Only wait for genre when an id exists: the disabled query pends forever
  // and would hide the error pages below behind the loading grid.
  if (
    (!gameDetails || !universeConfiguration) &&
    (isLoadingGame ||
      !isUniverseDetailReady ||
      (universeId !== undefined && genreStatus === 'pending') ||
      !isCreationsPermissionIxpFetched)
  ) {
    return (
      <EmptyGrid>
        <CircularProgress />
      </EmptyGrid>
    );
  }

  // If the API call did not error but the details are null, the creator is unable to view the creation due to policy reasons
  if (gameDetails === null && !isErrorLoadingGame) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} isAgeOrRegionRestricted />;
  }

  if (!canConfigure) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  // Since the updateLockExpirationTime is explicitly requested, it is an error
  // if no time is returned
  if (
    isErrorLoadingGame ||
    !universeConfiguration ||
    genreStatus === 'error' ||
    !genreResponse?.details?.updateLockExpirationTime ||
    !genreResponse?.details?.creatorSelectedGenre ||
    genreResponse?.details?.notifyGenreChange === undefined
  ) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={handlePageReload}
      />
    );
  }

  // Since these were checked for null/undefined above, the null coalescing values don't matter
  const genreLockExpirationTime = genreResponse?.details?.updateLockExpirationTime ?? new Date(0);
  const creatorSelectedGenre = genreResponse?.details?.creatorSelectedGenre ?? GenreType.NA;
  const notifyGenreChange = genreResponse?.details?.notifyGenreChange ?? false;

  // We don't want to expose the concept of other_{genre}, so coalesce into the
  // upper level genre
  const displayCreatorSelectedGenre = isPlaceholderEnum(creatorSelectedGenre)
    ? getPlaceholderGenre(creatorSelectedGenre)
    : creatorSelectedGenre;
  // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion
  const actualGenreEnum = genreResponse?.genre as GenreType;
  const displayActualGenre = isPlaceholderEnum(actualGenreEnum)
    ? getPlaceholderGenre(actualGenreEnum)
    : actualGenreEnum;

  return (
    <ConfigureExperienceForm
      // Remount per universe: resets keep dirty edits, which must not carry over.
      key={universeConfiguration.id}
      universeConfiguration={universeConfiguration}
      isUniverseConfigurationReady={isUniverseDetailReady}
      isAmpStatusOfEnableMeshTextureApi={ampStatusOfEnableMeshTextureApi}
      isOwnerOrGroupOwner={isOwnerOrGroupOwner}
      genreLockExpirationTime={genreLockExpirationTime}
      updatedGenreBannerProps={{
        displayCreatorSelectedGenre,
        displayActualGenre,
        notifyGenreChange,
      }}
      experienceCreator={experienceCreator}
      isPublicConnectionsDisabled={isPublicConnectionsDisabled}
      enableAudienceControls={Boolean(enableAudienceControls)}
      onSavedUniverseConfiguration={handleSavedUniverseConfiguration}
    />
  );
};

export default withTranslation(ConfigureExperienceContainer, [
  TranslationNamespace.Creations,
  TranslationNamespace.Error,
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Navigation,
  TranslationNamespace.Genres,
  TranslationNamespace.ExperienceReleases,
  TranslationNamespace.PublicPublish,
]);
