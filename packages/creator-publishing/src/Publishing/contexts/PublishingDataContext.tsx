import React, {
  createContext,
  useContext,
  useMemo,
  type FunctionComponent,
  type PropsWithChildren,
} from 'react';
import { useQuery, useSuspenseQueries } from '@tanstack/react-query';
import { getUniverseAudienceReachQueryOptions } from '../../queries/coreContentQueries';
import {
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
} from '../../telemetry/publishingEvents';
import { PublishingTelemetryProvider } from '../../telemetry/PublishingTelemetryContext';
import useAgeVerificationStatus, {
  type TAgeVerificationStatusResult,
} from '../age-verification/useAgeVerificationStatus';
import {
  getExperienceGenreSelection,
  type TExperienceGenre,
  type TExperienceSubgenre,
} from '../game-details/experienceGenres';
import type { TPublicPublishStatusVariant, TPublishStatusVariant } from '../status/PublishStatus';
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
};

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
}>;

const PublishingTelemetryWrapper: FunctionComponent<TPublishingTelemetryWrapperProps> = ({
  universeId,
  platform,
  unifiedLoggerClient,
  publishStatusVariant,
  ageVerificationStatus,
  children,
}) => {
  const eventContext = useMemo<TPublishingEventContext | undefined>(() => {
    if (ageVerificationStatus === undefined) {
      return undefined;
    }

    return {
      initialPublishState: publishStatusVariant,
      ageVerified: ageVerificationStatus,
      platform,
    };
  }, [ageVerificationStatus, platform, publishStatusVariant]);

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
  publicStatusVariant: TPublicPublishStatusVariant;
  ageVerification: TAgeVerificationStatusResult;
  waitForContentRating: boolean;
}>;

const PublishingConfigurationLoader: FunctionComponent<TPublishingConfigurationLoaderProps> = ({
  universeId,
  gameDetails,
  rootPlaceId,
  iconUrl,
  thumbnailUrl,
  thumbnailIds,
  publicStatusVariant,
  ageVerification,
  platform,
  unifiedLoggerClient,
  waitForContentRating,
  children,
}) => {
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

  // Playtesters is fetched without suspense so a failure degrades to "no playtesters" here
  // instead of reaching an error boundary, while Invite still sees the rejection it needs.
  const { data: playtesters, isPending: isPlaytestersPending } = useQuery(
    getPlaytestersQueryOptions(universeId),
  );
  // Normal entry keeps the optional rating lookup non-blocking. Questionnaire returns wait
  // below so pending or failed lookups cannot be mistaken for a confirmed unrated experience.
  const { data: ageRecommendations, isPending: isAgeRecommendationsPending } = useQuery(
    getAgeRecommendationsQueryOptions(universeId),
  );
  // A failed background refresh still supplies the last successful response. Preserve that
  // rating; only a lookup with no data leaves eligibility unknown.
  const hasContentRating =
    ageRecommendations === undefined
      ? undefined
      : hasContentRatingFromAgeRecommendations(ageRecommendations, universeId);
  // Genre is optional for the rest of the publishing flow, so a failed fetch must not
  // take down publish status. Game details just opens with empty genre fields.
  const { data: experienceGenre, isPending: isExperienceGenrePending } = useQuery(
    getExperienceGenreQueryOptions(universeId),
  );

  const currentReleaseType = audiencesToReleaseType(universeConfiguration?.audiences);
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

  const publishingData = useMemo<TPublishingData>(
    () => ({
      universeId,
      experience,
      experienceOwnerId,
      isAgeVerificationBlocked: isGroupMemberNotOwner,
      skipAgeVerification: isGroupMemberNotOwner,
      isGroupOwned: groupId !== undefined,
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
    }),
    [
      ageVerification,
      currentReleaseType,
      experience,
      experienceOwnerId,
      groupId,
      hasContentRating,
      hasPublishedVersion,
      iconUrl,
      isGroupMemberNotOwner,
      platform,
      publishStatusVariant,
      thumbnailIds,
      thumbnailUrl,
      universeId,
    ],
  );

  if (universeConfigurationError) {
    throw universeConfigurationError;
  }
  if (platform === PublishingPlatform.CreatorHub && publishStatusError) {
    throw publishStatusError;
  }

  // Hold the status card back until required data, playtesters, and genre settle so it doesn't
  // flash the wrong variant or empty genre fields.
  if (
    (platform === PublishingPlatform.CreatorHub &&
      creatorHubUniverseConfigurationQuery.isPending) ||
    (platform === PublishingPlatform.CreatorHub && isPublishStatusPending) ||
    isPlaytestersPending ||
    isExperienceGenrePending ||
    (waitForContentRating && isAgeRecommendationsPending)
  ) {
    return null;
  }

  return (
    <PublishingTelemetryWrapper
      universeId={universeId}
      platform={platform}
      unifiedLoggerClient={unifiedLoggerClient}
      publishStatusVariant={publishStatusVariant}
      ageVerificationStatus={ageVerification.status}>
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
  waitForContentRating?: boolean;
}>;

export const PublishingDataProvider: FunctionComponent<TPublishingDataProviderProps> = ({
  universeId,
  platform,
  unifiedLoggerClient,
  waitForContentRating = false,
  children,
}) => {
  const [{ data: gamesDetails }, { data: iconUrl }, { data: thumbnail }, { data: audienceReach }] =
    useSuspenseQueries({
      queries: [
        getGamesDetailsQueryOptions([universeId]),
        getGameIconQueryOptions(universeId),
        getGameThumbnailQueryOptions(universeId),
        getUniverseAudienceReachQueryOptions(universeId),
      ],
    });

  const publicStatusVariant = audienceReachToPublicStatusVariant(
    audienceReach?.universeAudienceReach,
  );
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
      publicStatusVariant={publicStatusVariant}
      ageVerification={ageVerification}
      platform={platform}
      waitForContentRating={waitForContentRating}
      unifiedLoggerClient={unifiedLoggerClient}>
      {children}
    </PublishingConfigurationLoader>
  );
};
