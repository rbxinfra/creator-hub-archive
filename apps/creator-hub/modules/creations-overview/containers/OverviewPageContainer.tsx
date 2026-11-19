import type { FC } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { CreatorType, HoldState, ResourceType } from '@rbx/client-ownership-transfer-api/v1';
import { StatusCodes } from '@rbx/core';
import { useTranslation, withTranslation } from '@rbx/intl';
import type { TPageSettledOutcome } from '@rbx/unified-logger';
import { usePageSettled } from '@rbx/unified-logger/react';
import { useAuthentication } from '@modules/authentication/providers';
import type { GameDetailResponse } from '@modules/clients/games';
import groupsClient from '@modules/clients/groups';
import type { TransferHold } from '@modules/clients/ownershipTransferApi';
import ownershipTransferClient from '@modules/clients/ownershipTransferApi';
import { AnalyticsContextLayerInnerProvider } from '@modules/experience-analytics-shared/context/AnalyticsContextLayerProvider';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { defaultAnalyticsPageSurfaceConfig } from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import ExperienceOverviewPage from '@modules/experience-analytics/pages/ExperienceOverviewPage/ExperienceOverviewPage';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import ErrorPage from '@modules/miscellaneous/error/components/ErrorPage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import InProgressTransferPage from '@modules/ownership-transfer/components/universeTransfer/InProgressTransferPage';
import ReceiveTransferBanner from '@modules/ownership-transfer/components/universeTransfer/ReceiveTransferBanner';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useOwnsAnyGroupQuery } from '@modules/react-query/groups/resolvedPermissionsQueries';
import OverviewHeader from '../components/OverviewHeader';
import useOverviewVariant from '../hooks/useOverviewVariant';

/**
 * Container and entry point for the experience overview page.
 */
const OverviewPageContainer: FC = () => {
  const { ready: areTranslationsReady } = useTranslation();
  const { canConfigure, isLoadingGame, isErrorLoadingGame, gameDetails } = useCurrentGame();
  const { userCanViewAnalyticsForUniverse, isPending: isPendingAnalyticsExperiencePermissions } =
    useAnalyticsExperiencePermissions(gameDetails?.id ?? uninitializedUniverseId);
  const {
    variant,
    isLoading: isVariantLoading,
    isError: isVariantError,
  } = useOverviewVariant(gameDetails?.id ?? uninitializedUniverseId);
  const { status: authenticationStatus, user } = useAuthentication();
  const userId = authenticationStatus === 'success' ? user?.id : undefined;
  // This page only acts on a transfer to a group the viewer owns, and the transfer API
  // rejects viewers who are neither the owner nor a participant, so skip the lookup for
  // viewers who own no group. A failed group lookup falls back to checking the transfer.
  const {
    data: ownsAnyGroup,
    isFetching: isFetchingOwnsAnyGroup,
    isFetchedAfterMount: isOwnsAnyGroupFetchedAfterMount,
    refetch: refetchOwnsAnyGroup,
  } = useOwnsAnyGroupQuery(userId);
  // null: the group lookup failed.
  const mayOwnTransferTarget = userId != null && (ownsAnyGroup === null || ownsAnyGroup === true);
  // A cached "owns no group" can be out of date (the viewer may have just joined a group), so
  // only skip the lookup once the memberships were checked again on this visit.
  const ownsNoGroup = ownsAnyGroup === false && isOwnsAnyGroupFetchedAfterMount;
  useEffect(() => {
    // Runs once per visit: the refetch settles with isFetchedAfterMount, success or failure.
    if (ownsAnyGroup === false && !isOwnsAnyGroupFetchedAfterMount && !isFetchingOwnsAnyGroup) {
      void refetchOwnsAnyGroup();
    }
  }, [ownsAnyGroup, isOwnsAnyGroupFetchedAfterMount, isFetchingOwnsAnyGroup, refetchOwnsAnyGroup]);
  const isTransferCheckReady =
    userId == null
      ? authenticationStatus !== 'initial' && authenticationStatus !== 'loading'
      : mayOwnTransferTarget || ownsNoGroup;

  const router = useRouter();

  const [targetGroupOwnerId, setTargetGroupOwnerId] = useState<number>();
  const [transferDetails, setTransferDetails] = useState<TransferHold>();
  const [transferGameDetails, setTransferGameDetails] = useState<GameDetailResponse | null>(null);
  const [isLoadingTransfer, setIsLoadingTransfer] = useState(true);

  // The games API hides a private experience from its transfer recipient, either returning nothing
  // or a placeholder with an id of 0, so fall back to the URL.
  const isHiddenGame = gameDetails === null || gameDetails.id === 0;
  const routeUniverseId =
    typeof router.query.id === 'string' && /^\d+$/.test(router.query.id)
      ? Number(router.query.id)
      : undefined;
  const universeId = isHiddenGame ? routeUniverseId : gameDetails.id;

  // Reset during render so no frame pairs the new universe with the previous transfer state.
  const [transferUniverseId, setTransferUniverseId] = useState(universeId);
  if (transferUniverseId !== universeId) {
    setTransferUniverseId(universeId);
    setTargetGroupOwnerId(undefined);
    setTransferDetails(undefined);
    setTransferGameDetails(null);
    setIsLoadingTransfer(true);
  }

  const loadTransfer = useCallback(async () => {
    if (universeId && !isTransferCheckReady) {
      return;
    }
    if (universeId && mayOwnTransferTarget) {
      try {
        const getTransferResponse = await ownershipTransferClient.getLatestTransfer({
          resourceType: ResourceType.Universe,
          resourceId: universeId,
        });

        setTransferDetails((prevDetails: TransferHold | undefined) => {
          // If when polling, we have an accepted state transition into a
          // completed state, we should reload in case permissions change.
          if (
            prevDetails?.holdState === HoldState.Accepted &&
            getTransferResponse.holdState === HoldState.Completed
          ) {
            router.reload();
          }
          return getTransferResponse;
        });

        if (
          getTransferResponse.targetCreator.creatorType === CreatorType.Group &&
          (getTransferResponse.holdState === HoldState.Pending ||
            getTransferResponse.holdState === HoldState.Accepted)
        ) {
          const groupInfo = await groupsClient.getGroupInfo(
            getTransferResponse.targetCreator.creatorId,
          );
          const groupOwnerId = groupInfo?.owner?.userId;
          setTargetGroupOwnerId(groupOwnerId);

          // The backend only returns these details to the recipient of a pending transfer.
          if (getTransferResponse.holdState === HoldState.Pending && groupOwnerId === user?.id) {
            setTransferGameDetails(
              await ownershipTransferClient.getUniverseDetails(universeId).catch(() => null),
            );
          }
        }
      } catch {
        // Any error means no valid pending hold
      }
    } else {
      // The viewer can no longer own the target, so drop any transfer shown earlier.
      setTransferDetails(undefined);
    }
    setIsLoadingTransfer(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- NOTE (andrewwan, 11/01/2024): Router should not be part of the dependency list
  }, [universeId, user, isTransferCheckReady, mayOwnTransferTarget]);

  useEffect(() => {
    void loadTransfer();
  }, [loadTransfer]);

  const isTargetGroupOwner = targetGroupOwnerId !== undefined && user?.id === targetGroupOwnerId;

  // TODO (future): support checking for group ownership when the creator is a group.
  // That way, group owners can still see ExperienceOverviewPage for group-owned games.
  const isCurrentOwner =
    gameDetails?.creator?.type === CreatorType.User && user?.id === gameDetails?.creator?.id;

  const recipientGameDetails = transferGameDetails ?? (isHiddenGame ? null : gameDetails);

  // The receive dialog needs the universe details to accept or decline.
  const isTransferPage =
    isTargetGroupOwner &&
    !isCurrentOwner &&
    (transferDetails?.holdState === HoldState.Accepted ||
      (transferDetails?.holdState === HoldState.Pending && recipientGameDetails !== null));

  // Permission queries are disabled without a valid universe; their pending status
  // must not keep a terminal game error in the loading state.
  // A private experience is hidden from its recipient, so wait for the transfer before a 403.
  const isPageLoading =
    isLoadingGame ||
    (isHiddenGame && !isErrorLoadingGame && isLoadingTransfer) ||
    (!isTransferPage &&
      !isHiddenGame &&
      gameDetails.id !== undefined &&
      (isPendingAnalyticsExperiencePermissions || isVariantLoading));
  const isPageError =
    !isTransferPage &&
    ((!isErrorLoadingGame && isHiddenGame) || (!canConfigure && !userCanViewAnalyticsForUniverse));
  const isTelemetryPending =
    isPageLoading ||
    !areTranslationsReady ||
    (!isHiddenGame && gameDetails.id !== undefined && String(gameDetails.id) !== router.query.id);
  let pageSettledOutcome: TPageSettledOutcome | undefined;
  if (isTelemetryPending) {
    pageSettledOutcome = undefined;
  } else if (isPageError) {
    pageSettledOutcome = 'error';
  } else if ((isErrorLoadingGame || isVariantError) && !isTransferPage) {
    pageSettledOutcome = 'degraded';
  } else {
    pageSettledOutcome = 'ready';
  }
  usePageSettled(pageSettledOutcome);

  if (isPageLoading) {
    return <PageLoading />;
  }

  if (isTransferPage) {
    if (transferDetails?.holdState === HoldState.Accepted) {
      return <InProgressTransferPage loadTransfer={loadTransfer} />;
    }
    if (transferDetails?.holdState === HoldState.Pending) {
      return (
        <>
          <ReceiveTransferBanner onSubmit={loadTransfer} gameDetails={recipientGameDetails} />
          {recipientGameDetails && (
            <OverviewHeader universeDetails={recipientGameDetails} disableButtons />
          )}
        </>
      );
    }
  }

  if (!isErrorLoadingGame && isHiddenGame) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} isAgeOrRegionRestricted />;
  }

  if (!canConfigure && !userCanViewAnalyticsForUniverse) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  return (
    // TODO: overview page should have a config
    // https://roblox.atlassian.net/browse/DSA-5206
    <AnalyticsContextLayerInnerProvider config={defaultAnalyticsPageSurfaceConfig}>
      {isTargetGroupOwner && (
        <>
          {transferDetails?.holdState === HoldState.Accepted && (
            <InProgressTransferPage loadTransfer={loadTransfer} compact />
          )}
          {transferDetails?.holdState === HoldState.Pending && (
            <ReceiveTransferBanner onSubmit={loadTransfer} gameDetails={gameDetails} />
          )}
        </>
      )}
      <ExperienceOverviewPage
        variant={variant}
        heroElement={gameDetails ? <OverviewHeader universeDetails={gameDetails} /> : undefined}
      />
    </AnalyticsContextLayerInnerProvider>
  );
};

export default withTranslation(OverviewPageContainer, [
  TranslationNamespace.Creations,
  TranslationNamespace.Analytics,
]);
