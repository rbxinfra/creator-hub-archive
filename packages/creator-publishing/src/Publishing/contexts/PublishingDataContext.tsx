import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type FunctionComponent,
  type PropsWithChildren,
} from 'react';
import { useQuery, useQueryClient, useSuspenseQueries } from '@tanstack/react-query';
import {
  getUniverseAudienceReachQueryOptions,
  type TUniverseAudienceReach,
} from '../../queries/coreContentQueries';
import {
  getPlaytestersQueryKey,
  getPlaytestersQueryOptions,
  getUniverseConfigurationQueryOptions,
} from '../../queries/developQueries';
import { getExperienceGenreQueryOptions } from '../../queries/experienceGenreQueries';
import {
  getAgeRecommendationsQueryOptions,
  hasContentRatingFromAgeRecommendations,
} from '../../queries/experienceGuidelinesQueries';
import { getGamesDetailsQueryOptions } from '../../queries/gamesQueries';
import { getGroupOwnerQueryOptions } from '../../queries/groupsQueries';
import {
  getGameIconQueryOptions,
  getGameThumbnailQueryOptions,
} from '../../queries/thumbnailQueries';
import { getPlacePublishStatusQueryOptions } from '../../queries/universesQueries';
import { getAuthenticatedUserQueryOptions } from '../../queries/usersQueries';
import {
  PublishingPlatform,
  type PublishingTelemetryLogger,
  type TPublishingAgeVerificationStatus,
  type TPublishingEventContext,
  type TPublishingPlatform,
  type TPublishingUiVersion,
} from '../../telemetry/publishingEvents';
import { PublishingTelemetryProvider } from '../../telemetry/PublishingTelemetryContext';
import {
  HttpStatusFallbackTranslationKey,
  getHttpStatusFallbackTranslationKey,
} from '../../utils/getHttpStatusFallbackTranslationKey';
import useAgeVerificationStatus, {
  type TAgeVerificationStatusResult,
} from '../age-verification/useAgeVerificationStatus';
import {
  DontShowPublishingModalTreatment,
  getDontShowPublishingModalTreatment,
  type TDontShowPublishingModalTreatment,
} from '../dontShowPublishingModalExperiment';
import {
  getExperienceGenreSelection,
  type TExperienceGenre,
  type TExperienceSubgenre,
} from '../game-details/experienceGenres';
import useStudioAuthenticatedUser from '../hooks/useStudioAuthenticatedUser';
import { PublishingAccessDeniedError } from '../PublishingAccessDeniedError';
import type { TPublishStatusVariant } from '../status/PublishStatus';
import {
  audienceReachToPublicStatusVariant,
  audiencesToReleaseType,
  type TPublishReleaseType,
} from '../utils/audienceUtils';
import { getPublishStatusVariant } from '../utils/publishingState';

export type TPublishingExperience = {
  rootPlaceId: number;
  name?: string;
  description?: string;
  genre?: TExperienceGenre;
  subgenre?: TExperienceSubgenre;
  isGenreLocked?: boolean;
  genreLockExpirationTime?: Date;
  creator?: {
    name?: string;
    hasVerifiedBadge?: boolean;
  };
};

export type TPublishingData = {
  universeId: number;
  experience: TPublishingExperience;
  experienceOwnerId: number | undefined;
  currentReleaseType: TPublishReleaseType | undefined;
  isUnpublished: boolean;
  iconUrl: string | undefined;
  thumbnailUrl: string | undefined;
  thumbnailIds: number[];
  publishStatusVariant: TPublishStatusVariant;
  ageVerification: TAgeVerificationStatusResult;
  isAgeVerificationBlocked?: boolean;
  skipAgeVerification?: boolean;
  hasContentRating?: boolean;
  isGroupOwned?: boolean;
  groupId?: number;
  isGroupMemberNotOwner?: boolean;
  /** `null` when the lookup failed. */
  audienceReach?: TUniverseAudienceReach | null;
  /** Genre query state. An in-flight or failed lookup is not an empty genre. */
  isExperienceGenrePending?: boolean;
  isExperienceGenreError?: boolean;
  /** Set when the status card cannot be shown. The checklist can still render. */
  statusSectionError?: TPublishingStatusSectionError;
  retryStatusSection?: () => Promise<void>;
  dontShowPublishingModalTreatment?: TDontShowPublishingModalTreatment;
  isDontShowPublishingModalTreatmentReady?: boolean;
};

export type TPublishingStatusSectionError = 'forbidden' | 'load';

const isForbiddenQueryError = (error: Error): boolean =>
  getHttpStatusFallbackTranslationKey(error) === HttpStatusFallbackTranslationKey.Forbidden;

export const PublishingDataContext = createContext<TPublishingData | undefined>(undefined);

export const usePublishingData = (): TPublishingData => {
  const publishingData = useContext(PublishingDataContext);
  if (publishingData === undefined) {
    throw new Error('usePublishingData must be used within PublishingDataProvider.');
  }
  return publishingData;
};

const EmptyThumbnailIds: number[] = [];

const isGenreUpdateLocked = (updateLockExpirationTime: string | null | undefined): boolean =>
  updateLockExpirationTime !== null &&
  updateLockExpirationTime !== undefined &&
  new Date(updateLockExpirationTime) > new Date();

type TPublishingTelemetryWrapperProps = PropsWithChildren<{
  universeId: number;
  platform: TPublishingPlatform;
  unifiedLoggerClient: PublishingTelemetryLogger;
  publishStatusVariant: TPublishingData['publishStatusVariant'];
  ageVerificationStatus: TPublishingAgeVerificationStatus | undefined;
  uiVersion?: TPublishingUiVersion;
}>;

const PublishingTelemetryWrapper: FunctionComponent<TPublishingTelemetryWrapperProps> = ({
  universeId,
  platform,
  unifiedLoggerClient,
  publishStatusVariant,
  ageVerificationStatus,
  uiVersion,
  children,
}) => {
  const eventContext = useMemo<TPublishingEventContext | undefined>(() => {
    if (ageVerificationStatus === undefined) {
      return undefined;
    }

    return {
      universeId,
      initialPublishState: publishStatusVariant,
      ageVerified: ageVerificationStatus,
      platform,
      uiVersion,
    };
  }, [ageVerificationStatus, platform, publishStatusVariant, uiVersion, universeId]);

  return (
    <PublishingTelemetryProvider
      key={universeId}
      logger={unifiedLoggerClient}
      eventContext={eventContext}>
      {children}
    </PublishingTelemetryProvider>
  );
};

type TGameDetails = {
  rootPlaceId?: number;
  name?: string;
  description?: string;
  creator?: {
    type?: string;
    id?: number;
    name?: string;
    hasVerifiedBadge?: boolean;
  };
};

type TPublishingConfigurationLoaderProps = PropsWithChildren<{
  universeId: number;
  platform: TPublishingPlatform;
  unifiedLoggerClient: PublishingTelemetryLogger;
  gameDetails: TGameDetails;
  rootPlaceId: number;
  iconUrl: string | undefined;
  thumbnailUrl: string | undefined;
  thumbnailIds: number[];
  ageVerification: TAgeVerificationStatusResult;
  uiVersion?: TPublishingUiVersion;
}>;

const PublishingConfigurationLoader: FunctionComponent<TPublishingConfigurationLoaderProps> = ({
  universeId,
  gameDetails,
  rootPlaceId,
  iconUrl,
  thumbnailUrl,
  thumbnailIds,
  ageVerification,
  platform,
  unifiedLoggerClient,
  uiVersion,
  children,
}) => {
  const queryClient = useQueryClient();
  // Kept out of the games/icon suspense batch so a failure stays on this section.
  const {
    data: audienceReachData,
    error: audienceReachError,
    isPending: isAudienceReachPending,
  } = useQuery(getUniverseAudienceReachQueryOptions(universeId));
  const audienceReach = audienceReachData ?? null;
  const publicStatusVariant = audienceReachToPublicStatusVariant(
    audienceReach?.universeAudienceReach,
  );
  const universeConfigurationQueryOptions = getUniverseConfigurationQueryOptions(
    universeId,
    rootPlaceId,
  );
  // Studio prefetches publishing data and needs Suspense to retain its loading page if the cache is
  // cold. Creator Hub does not prefetch, so keep its configuration query non-suspense to start it in
  // parallel with the other queries below.
  const studioUniverseConfigurationQueries =
    platform === PublishingPlatform.Studio ? [universeConfigurationQueryOptions] : [];
  const [studioUniverseConfigurationQuery] = useSuspenseQueries({
    queries: studioUniverseConfigurationQueries,
  });
  const creatorHubUniverseConfigurationQuery = useQuery({
    ...universeConfigurationQueryOptions,
    enabled: platform === PublishingPlatform.CreatorHub,
  });
  const universeConfiguration =
    platform === PublishingPlatform.Studio
      ? studioUniverseConfigurationQuery?.data
      : creatorHubUniverseConfigurationQuery.data;
  const universeConfigurationError =
    platform === PublishingPlatform.Studio
      ? studioUniverseConfigurationQuery?.error
      : creatorHubUniverseConfigurationQuery.error;
  const {
    data: hasPublishedVersion,
    error: publishStatusError,
    isPending: isPublishStatusPending,
  } = useQuery({
    ...getPlacePublishStatusQueryOptions(rootPlaceId),
    enabled: platform === PublishingPlatform.CreatorHub,
  });

  const groupId = gameDetails.creator?.type === 'Group' ? gameDetails.creator.id : undefined;
  const groupOwnerQueryOptions: ReturnType<typeof getGroupOwnerQueryOptions>[] =
    groupId === undefined ? [] : [getGroupOwnerQueryOptions(groupId)];
  const authenticatedUserQueryOptions: ReturnType<typeof getAuthenticatedUserQueryOptions>[] =
    groupId === undefined ? [] : [getAuthenticatedUserQueryOptions()];

  const [groupOwnerQuery] = useSuspenseQueries({
    queries: groupOwnerQueryOptions,
  });
  const [authenticatedUserQuery] = useSuspenseQueries({
    queries: authenticatedUserQueryOptions,
  });
  const { data: authenticatedUser } = useStudioAuthenticatedUser(platform);
  const dontShowPublishingModalTreatment =
    platform !== PublishingPlatform.Studio
      ? undefined
      : authenticatedUser?.id === undefined
        ? DontShowPublishingModalTreatment.Control
        : getDontShowPublishingModalTreatment(authenticatedUser.id);
  const isDontShowPublishingModalTreatmentReady =
    platform === PublishingPlatform.Studio && authenticatedUser?.id !== undefined;

  // Playtesters stays non-suspense so Invite can read the rejection. Studio treats a failure as
  // no playtesters. Creator Hub reports it on the status section instead of guessing that state.
  const {
    data: playtesters,
    error: playtestersError,
    isPending: isPlaytestersPending,
  } = useQuery(getPlaytestersQueryOptions(universeId));
  const { data: ageRecommendations } = useQuery(getAgeRecommendationsQueryOptions(universeId));
  // A failed background refresh still supplies the last successful response. Preserve that
  // rating; only a lookup with no data leaves eligibility unknown.
  const hasContentRating =
    ageRecommendations === undefined
      ? undefined
      : hasContentRatingFromAgeRecommendations(ageRecommendations, universeId);
  // Genre is optional for the rest of the publishing flow, so a failed fetch must not
  // take down publish status. Game details just opens with empty genre fields.
  const {
    data: experienceGenre,
    isPending: isExperienceGenrePending,
    isError: isExperienceGenreError,
  } = useQuery(getExperienceGenreQueryOptions(universeId));

  const currentReleaseType = audiencesToReleaseType(
    universeConfiguration?.audiences,
    universeConfiguration?.privacyType,
  );
  const hasPlaytesters = (playtesters?.playtesters?.length ?? 0) > 0;
  const publishStatusVariant = getPublishStatusVariant(
    currentReleaseType,
    hasPlaytesters,
    publicStatusVariant,
  );
  const experienceOwnerId =
    groupId === undefined ? gameDetails.creator?.id : (groupOwnerQuery?.data ?? undefined);
  // Only the group owner can verify the group's age, so everyone else publishes without FAE.
  const isGroupMemberNotOwner =
    groupId !== undefined &&
    authenticatedUserQuery?.data?.id !== undefined &&
    experienceOwnerId !== authenticatedUserQuery.data.id;
  const genreSelection = useMemo(
    () => getExperienceGenreSelection(experienceGenre?.genre ?? undefined),
    [experienceGenre?.genre],
  );
  const genreUpdateLockExpirationTime = experienceGenre?.details?.updateLockExpirationTime;
  const genreLockExpirationTime = useMemo(() => {
    if (genreUpdateLockExpirationTime == null) {
      return undefined;
    }
    const expirationTime = new Date(genreUpdateLockExpirationTime);
    return Number.isNaN(expirationTime.getTime()) ? undefined : expirationTime;
  }, [genreUpdateLockExpirationTime]);
  const experience = useMemo(
    () => ({
      ...gameDetails,
      rootPlaceId,
      name: universeConfiguration?.name ?? gameDetails.name,
      description: universeConfiguration?.description ?? gameDetails.description,
      genre: genreSelection.genre,
      subgenre: genreSelection.subgenre,
      isGenreLocked: isGenreUpdateLocked(genreUpdateLockExpirationTime),
      genreLockExpirationTime,
    }),
    [
      gameDetails,
      genreLockExpirationTime,
      genreSelection,
      genreUpdateLockExpirationTime,
      rootPlaceId,
      universeConfiguration?.description,
      universeConfiguration?.name,
    ],
  );

  const retryStatusSection = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: getUniverseConfigurationQueryOptions(universeId, rootPlaceId).queryKey,
      }),
      queryClient.invalidateQueries({
        queryKey: getPlacePublishStatusQueryOptions(rootPlaceId).queryKey,
      }),
      queryClient.invalidateQueries({
        queryKey: getPlaytestersQueryKey(universeId),
      }),
    ]);
  }, [queryClient, rootPlaceId, universeId]);
  const statusErrors = [
    platform === PublishingPlatform.CreatorHub && universeConfiguration === undefined
      ? universeConfigurationError
      : null,
    platform === PublishingPlatform.CreatorHub && hasPublishedVersion === undefined
      ? publishStatusError
      : null,
    platform === PublishingPlatform.CreatorHub && playtesters === undefined
      ? playtestersError
      : null,
  ].filter((error): error is Error => error instanceof Error);
  const statusSectionError: TPublishingStatusSectionError | undefined =
    statusErrors.length > 0
      ? statusErrors.every(isForbiddenQueryError)
        ? 'forbidden'
        : 'load'
      : undefined;

  const publishingData = useMemo<TPublishingData>(
    () => ({
      universeId,
      experience,
      experienceOwnerId,
      isAgeVerificationBlocked: isGroupMemberNotOwner,
      skipAgeVerification: isGroupMemberNotOwner,
      isGroupOwned: groupId !== undefined,
      groupId,
      isGroupMemberNotOwner,
      audienceReach,
      currentReleaseType,
      isUnpublished:
        platform === PublishingPlatform.CreatorHub &&
        hasPublishedVersion !== undefined &&
        !hasPublishedVersion,
      iconUrl,
      thumbnailUrl,
      thumbnailIds,
      publishStatusVariant,
      ageVerification,
      hasContentRating,
      statusSectionError,
      retryStatusSection,
      dontShowPublishingModalTreatment,
      isDontShowPublishingModalTreatmentReady,
      isExperienceGenrePending,
      isExperienceGenreError,
    }),
    [
      ageVerification,
      audienceReach,
      currentReleaseType,
      dontShowPublishingModalTreatment,
      isDontShowPublishingModalTreatmentReady,
      experience,
      experienceOwnerId,
      groupId,
      hasContentRating,
      hasPublishedVersion,
      iconUrl,
      isExperienceGenreError,
      isExperienceGenrePending,
      isGroupMemberNotOwner,
      platform,
      publishStatusVariant,
      retryStatusSection,
      statusSectionError,
      thumbnailIds,
      thumbnailUrl,
      universeId,
    ],
  );

  // Hold the status card back until required data and playtesters settle so it doesn't
  // flash the wrong variant. The details check owns the in-flight genre lookup.
  if (
    (platform === PublishingPlatform.CreatorHub &&
      creatorHubUniverseConfigurationQuery.isPending) ||
    (platform === PublishingPlatform.CreatorHub && isPublishStatusPending) ||
    isPlaytestersPending ||
    isAudienceReachPending
  ) {
    return null;
  }

  if (
    platform === PublishingPlatform.Studio &&
    universeConfiguration === undefined &&
    universeConfigurationError
  ) {
    throw universeConfigurationError;
  }
  if (
    statusErrors.length > 0 &&
    audienceReachData === undefined &&
    audienceReachError instanceof Error
  ) {
    const failures = [...statusErrors, audienceReachError];
    if (failures.every(isForbiddenQueryError)) {
      throw new PublishingAccessDeniedError();
    }
    throw failures.find((error) => !isForbiddenQueryError(error)) ?? failures[0];
  }

  return (
    <PublishingTelemetryWrapper
      universeId={universeId}
      platform={platform}
      unifiedLoggerClient={unifiedLoggerClient}
      publishStatusVariant={publishStatusVariant}
      ageVerificationStatus={ageVerification.status}
      uiVersion={uiVersion}>
      <PublishingDataContext.Provider value={publishingData}>
        {children}
      </PublishingDataContext.Provider>
    </PublishingTelemetryWrapper>
  );
};

export type TPublishingDataProviderProps = PropsWithChildren<{
  universeId: number;
  platform: TPublishingPlatform;
  unifiedLoggerClient: PublishingTelemetryLogger;
  uiVersion?: TPublishingUiVersion;
}>;

export const PublishingDataProvider: FunctionComponent<TPublishingDataProviderProps> = ({
  universeId,
  platform,
  unifiedLoggerClient,
  uiVersion,
  children,
}) => {
  const [{ data: gamesDetails }, { data: iconUrl }, { data: thumbnail }] = useSuspenseQueries({
    queries: [
      getGamesDetailsQueryOptions([universeId]),
      getGameIconQueryOptions(universeId),
      getGameThumbnailQueryOptions(universeId),
    ],
  });

  const ageVerification = useAgeVerificationStatus(universeId);

  const gameDetails = gamesDetails?.data?.[0];
  const rootPlaceId = gameDetails?.rootPlaceId;

  if (!gameDetails || rootPlaceId === undefined) {
    return null;
  }

  return (
    <PublishingConfigurationLoader
      universeId={universeId}
      gameDetails={gameDetails}
      rootPlaceId={rootPlaceId}
      iconUrl={iconUrl}
      thumbnailUrl={thumbnail?.imageUrl}
      thumbnailIds={thumbnail?.thumbnailIds ?? EmptyThumbnailIds}
      ageVerification={ageVerification}
      platform={platform}
      unifiedLoggerClient={unifiedLoggerClient}
      uiVersion={uiVersion}>
      {children}
    </PublishingConfigurationLoader>
  );
};
