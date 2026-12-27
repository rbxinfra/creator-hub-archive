import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RobloxWebResponsesThumbnailsThumbnailResponse } from '@rbx/client-thumbnails/v1';
import { ReturnPolicy, ThumbnailClient, ThumbnailFormat, ThumbnailTypes } from '@rbx/thumbnails';
import { useAuthentication } from '@modules/authentication/providers';
import type { TGroup } from '@modules/authentication/types';
import developClient from '@modules/clients/develop';
import groupsClient from '@modules/clients/groups';
import type { User } from '@modules/clients/users';
import usersClient from '@modules/clients/users';
import { CreatorType } from '@modules/miscellaneous/common';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useGetHomepageThumbnailsQuery } from '@modules/react-query/thumbnailPersonalization';
import { fetchUserAmpStatusOfEnableMeshTextureApi } from '../utils/checkConfigureEligibility';

const GameDetailsConfigurationQueryKey = 'gameDetailsConfiguration';
const GameDetailsMediaQueryKey = 'gameDetailsMedia';
const GameDetailsOwnerQueryKey = 'gameDetailsOwner';
const MeshTextureApiEligibilityQueryKey = 'meshTextureApiEligibility';
const IconSize = 512;
const ThumbnailWidth = 576;
const ThumbnailHeight = 324;

export type TGameDetailsConfigurationUpdate = {
  name: string;
  description: string;
  promotionalText?: string;
  isStudioAccessToApisAllowed: boolean;
  isMeshTextureApiAccessAllowed: boolean;
};

const getThumbnailUrl = (response: RobloxWebResponsesThumbnailsThumbnailResponse) =>
  response.imageUrl;

export const useGameDetailsPageData = () => {
  const { gameDetails, isLoadingGame, isErrorLoadingGame, canConfigure, refreshGameDetails } =
    useCurrentGame();
  const { user } = useAuthentication();
  const universeId = gameDetails?.id;
  const rootPlaceId = gameDetails?.rootPlaceId;
  const creatorId = gameDetails?.creator?.id;
  const creatorType = gameDetails?.creator?.type;

  // This GET and the configure check share one server rule, and the page shows Access Denied from
  // `canConfigure`, so a denial skips it without a re-check. A failed check (`null`) still requests.
  const isConfigurationRequestAllowed =
    universeId !== undefined && !isLoadingGame && canConfigure !== false;

  const configurationQuery = useQuery({
    queryKey: [GameDetailsConfigurationQueryKey, universeId],
    queryFn: () => developClient.getUniverseConfigurationV2(universeId ?? 0),
    enabled: isConfigurationRequestAllowed,
  });

  const iconQuery = useQuery({
    queryKey: [GameDetailsMediaQueryKey, 'icon', rootPlaceId],
    queryFn: () =>
      ThumbnailClient.getThumbnailImage(
        ThumbnailTypes.placeIcon,
        rootPlaceId ?? 0,
        ReturnPolicy.PlaceHolder,
        ThumbnailFormat.webp,
        `${IconSize}x${IconSize}`,
      ),
    select: getThumbnailUrl,
    enabled: rootPlaceId !== undefined,
  });

  const thumbnailQuery = useQuery({
    queryKey: [GameDetailsMediaQueryKey, 'thumbnail', universeId],
    queryFn: () =>
      ThumbnailClient.getThumbnailImage(
        ThumbnailTypes.universeThumbnail,
        universeId ?? 0,
        ReturnPolicy.PlaceHolder,
        ThumbnailFormat.webp,
        `${ThumbnailWidth}x${ThumbnailHeight}`,
      ),
    select: getThumbnailUrl,
    enabled: universeId !== undefined,
  });

  // The Configure Experience page shows an active personalized thumbnail when the creator has
  // opted into thumbnail personalization, falling back to the universe thumbnail. A denied
  // configure check shows Access Denied, so it skips the request.
  const homepageThumbnailsQuery = useGetHomepageThumbnailsQuery(
    isConfigurationRequestAllowed ? universeId : undefined,
  );
  const activeThumbnailUrl = useMemo(
    () => homepageThumbnailsQuery.data?.thumbnails.find((thumbnail) => thumbnail.active)?.imageUrl,
    [homepageThumbnailsQuery.data?.thumbnails],
  );

  const meshTextureApiEligibilityQuery = useQuery({
    queryKey: [MeshTextureApiEligibilityQueryKey],
    queryFn: fetchUserAmpStatusOfEnableMeshTextureApi,
  });

  const ownerQuery = useQuery<User | TGroup | undefined>({
    queryKey: [GameDetailsOwnerQueryKey, creatorType, creatorId],
    queryFn: async () => {
      if (creatorId === undefined) {
        return undefined;
      }
      if (creatorType === CreatorType.Group) {
        return groupsClient.getGroupInfo(creatorId);
      }
      if (user?.id === creatorId) {
        return user;
      }
      return usersClient.getUserById(creatorId);
    },
    enabled: creatorId !== undefined,
  });

  const isOwnerOrGroupOwner = useMemo(() => {
    if (user == null || gameDetails?.creator === undefined) {
      return false;
    }
    if (gameDetails.creator.type === CreatorType.User) {
      return gameDetails.creator.id === user.id;
    }
    if (ownerQuery.data == null || !('owner' in ownerQuery.data)) {
      return false;
    }
    const owner = ownerQuery.data.owner;
    return (
      typeof owner === 'object' && owner !== null && 'userId' in owner && owner.userId === user.id
    );
  }, [gameDetails, ownerQuery.data, user]);

  return {
    gameDetails,
    canConfigure,
    refreshGameDetails,
    configuration: configurationQuery.data,
    iconUrl: iconQuery.data,
    thumbnailUrl: activeThumbnailUrl ?? thumbnailQuery.data,
    experienceCreator: ownerQuery.data,
    isOwnerOrGroupOwner,
    isMeshTextureApiAllowed: meshTextureApiEligibilityQuery.data === 'Granted',
    isMeshTextureApiActionable: meshTextureApiEligibilityQuery.data === 'Actionable',
    isLoading:
      (isLoadingGame ?? false) ||
      (isConfigurationRequestAllowed && configurationQuery.isPending) ||
      (rootPlaceId !== undefined && iconQuery.isPending) ||
      (universeId !== undefined && thumbnailQuery.isPending) ||
      (creatorId !== undefined && ownerQuery.isPending),
    isError:
      (isErrorLoadingGame ?? false) ||
      (isConfigurationRequestAllowed && configurationQuery.isError),
  };
};

export const useUpdateGameDetailsConfiguration = (universeId: number | undefined) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (update: TGameDetailsConfigurationUpdate) =>
      developClient.setUniverseConfigurationV2(
        universeId ?? 0,
        update.name,
        update.description,
        update.isStudioAccessToApisAllowed,
        update.isMeshTextureApiAccessAllowed,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        update.promotionalText,
      ),
    // The PATCH returns the v2 settings model while the query holds the v1 GET model, and the
    // two name fields differently (`studioAccessToApisAllowed` vs `isStudioAccessToApisAllowed`),
    // so the response can't seed the cache — refetch instead.
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: [GameDetailsConfigurationQueryKey, universeId],
      }),
  });
};
