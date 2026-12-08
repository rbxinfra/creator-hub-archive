import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { usePageSettled } from '@rbx/unified-logger/react';
import {
  isExperienceNameCharacterValidationEnabled,
  isPromotionalTextEnabled as isPromotionalTextEnabledFlag,
} from '@generated/flags/contentPublishing';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import genreToSubgenre from '@modules/experience-genre/constants/taxonomy';
import { getGenreAndSubgenre } from '@modules/experience-genre/utils/genreTypeUtils';
import useCurrentGroup from '@modules/group/hooks/useCurrentGroup';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  useGetExperienceGenre,
  useUpdateExperienceGenre,
} from '@modules/react-query/experienceGenre/experienceGenreQueries';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';
import {
  useGameDetailsPageData,
  useUpdateGameDetailsConfiguration,
} from '../hooks/useGameDetailsPageData';
import { getConfigureUniverseErrorKey } from '../utils/getConfigureUniverseErrorKey';
import GameDetailsPageForm, {
  getGameDetailsGenre,
  toGenreType,
  type TGameDetailsPageFormValues,
} from './GameDetailsPageForm';

const GameDetailsPageContainer: FunctionComponent = () => {
  const { translate, ready: areTranslationsReady } = useTranslation();
  const router = useRouter();
  const [loadedAt] = useState(Date.now);
  const {
    gameDetails,
    canConfigure,
    refreshGameDetails,
    configuration,
    iconUrl,
    thumbnailUrl,
    experienceCreator,
    isOwnerOrGroupOwner,
    isMeshTextureApiAllowed,
    isMeshTextureApiActionable,
    isLoading,
    isError,
  } = useGameDetailsPageData();
  const { permissions: groupPermissions } = useCurrentGroup();
  const { userCanViewAnalyticsForUniverse, isPending: isPendingAnalyticsExperiencePermissions } =
    useAnalyticsExperiencePermissions(gameDetails?.id ?? uninitializedUniverseId);
  const { data: universePermissions, isPending: isPendingUniversePermissions } =
    useUniversePermissions(gameDetails?.id);
  const canViewAudienceReach =
    userCanViewAnalyticsForUniverse || universePermissions?.canPublish === true;
  const canViewEventsAndUpdates =
    isOwnerOrGroupOwner ||
    groupPermissions?.canManageExperienceEvents === true ||
    userCanViewAnalyticsForUniverse;
  const promotionalTextFlag = useFlag(isPromotionalTextEnabledFlag);
  const isPromotionalTextEnabled =
    promotionalTextFlag.ready &&
    promotionalTextFlag.value &&
    configuration?.promotionalText !== undefined;
  const nameValidationFlag = useFlag(isExperienceNameCharacterValidationEnabled);
  const isNameCharacterValidationEnabled = nameValidationFlag.value === true;
  const genreQuery = useGetExperienceGenre(gameDetails?.id);
  const { refetch: refetchGenre } = genreQuery;
  const handleGenreReload = useCallback(() => {
    void refetchGenre();
  }, [refetchGenre]);
  const updateConfiguration = useUpdateGameDetailsConfiguration(gameDetails?.id);
  const updateGenre = useUpdateExperienceGenre();
  const [submissionErrorKey, setSubmissionErrorKey] = useState<string | null>(null);
  const subgenreToGenre = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(genreToSubgenre).flatMap(([genre, subgenres]) =>
          subgenres.map((subgenre) => [subgenre, genre]),
        ),
      ),
    [],
  );

  const initialGenre = useMemo(
    () =>
      getGenreAndSubgenre(toGenreType(genreQuery.data?.genre), genreToSubgenre, subgenreToGenre),
    [genreQuery.data?.genre, subgenreToGenre],
  );
  const initialValues = useMemo<TGameDetailsPageFormValues>(
    () => ({
      name: gameDetails?.name ?? '',
      promotionalText: configuration?.promotionalText ?? '',
      description: gameDetails?.description ?? '',
      genre: initialGenre.genre,
      subgenre: initialGenre.subgenre,
      isStudioAccessToApisAllowed: configuration?.isStudioAccessToApisAllowed ?? false,
      isMeshTextureApiAccessAllowed: configuration?.isMeshTextureApiAccessAllowed ?? false,
    }),
    [configuration, gameDetails?.description, gameDetails?.name, initialGenre],
  );

  const handleSave = useCallback(
    async (values: TGameDetailsPageFormValues) => {
      const universeId = gameDetails?.id;
      if (universeId === undefined) {
        return;
      }
      setSubmissionErrorKey(null);
      try {
        await updateConfiguration.mutateAsync({
          ...values,
          promotionalText: isPromotionalTextEnabled ? values.promotionalText : undefined,
        });
        const genreChanged =
          values.genre !== initialGenre.genre || values.subgenre !== initialGenre.subgenre;
        if (genreChanged) {
          await updateGenre.mutateAsync({
            universeId,
            genre: getGameDetailsGenre(values.genre, values.subgenre, genreToSubgenre),
          });
        }
        await refreshGameDetails();
      } catch (error) {
        setSubmissionErrorKey(await getConfigureUniverseErrorKey(error));
      }
    },
    [
      gameDetails,
      initialGenre.genre,
      initialGenre.subgenre,
      isPromotionalTextEnabled,
      refreshGameDetails,
      updateConfiguration,
      updateGenre,
    ],
  );

  const isPageLoading =
    isLoading ||
    genreQuery.isLoading ||
    isPendingAnalyticsExperiencePermissions ||
    isPendingUniversePermissions;
  const isPageError =
    isError ||
    gameDetails == null ||
    genreQuery.isError ||
    !canConfigure ||
    configuration === undefined ||
    gameDetails.id === undefined ||
    gameDetails.rootPlaceId === undefined;
  const isTelemetryPending =
    isPageLoading ||
    !areTranslationsReady ||
    (gameDetails?.id !== undefined && String(gameDetails.id) !== router.query.id) ||
    (!isPageError && (!promotionalTextFlag.ready || !nameValidationFlag.ready));
  usePageSettled(isTelemetryPending ? undefined : isPageError ? 'error' : 'ready');

  if (isPageLoading) {
    return <PageLoading />;
  }
  if (isError || gameDetails === null || gameDetails === undefined) {
    return <PageNotFound />;
  }
  if (genreQuery.isError) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={handleGenreReload}
      />
    );
  }
  if (
    !canConfigure ||
    configuration === undefined ||
    gameDetails.id === undefined ||
    gameDetails.rootPlaceId === undefined
  ) {
    return <AccessDeniedPage />;
  }

  const genreLockExpirationTime = genreQuery.data?.details?.updateLockExpirationTime;
  const isGenreLocked =
    genreLockExpirationTime != null && genreLockExpirationTime.getTime() > loadedAt;

  return (
    <GameDetailsPageForm
      universeId={gameDetails.id}
      rootPlaceId={gameDetails.rootPlaceId}
      iconUrl={iconUrl}
      thumbnailUrl={thumbnailUrl}
      initialValues={initialValues}
      experienceCreator={experienceCreator}
      isOwnerOrGroupOwner={isOwnerOrGroupOwner}
      isMeshTextureApiAllowed={isMeshTextureApiAllowed}
      isMeshTextureApiActionable={isMeshTextureApiActionable}
      isGenreLocked={isGenreLocked}
      genreLockExpirationTime={genreLockExpirationTime ?? undefined}
      isPromotionalTextEnabled={isPromotionalTextEnabled}
      isNameCharacterValidationEnabled={isNameCharacterValidationEnabled}
      canViewAudienceReach={canViewAudienceReach}
      canViewEventsAndUpdates={canViewEventsAndUpdates}
      isSaving={updateConfiguration.isPending || updateGenre.isPending}
      submissionErrorKey={submissionErrorKey}
      onSave={handleSave}
    />
  );
};

export default withTranslation(GameDetailsPageContainer, [
  TranslationNamespace.Error,
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Controls,
  TranslationNamespace.Creations,
  TranslationNamespace.Genres,
  TranslationNamespace.OwnershipTransfer,
  TranslationNamespace.Payouts,
  TranslationNamespace.Publishing,
]);
