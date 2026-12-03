import type { FunctionComponent } from 'react';
import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { StatusCodes } from '@rbx/core';
import { useFlag } from '@rbx/flags';
import { Alert } from '@rbx/foundation-ui';
import {
  CreatorTypes as GroupManagementCreatorTypes,
  EntityTypes as GroupManagementEntityTypes,
  GroupManagementProvider,
  GroupManagementSurface,
  PermissionsContainer as UnifiedPermissionsContainer,
} from '@rbx/group-management';
import { withTranslation } from '@rbx/intl';
import { useMediaQuery, useSnackbar } from '@rbx/ui';
import { enableGroupGameEarlyTesters } from '@generated/flags/groups';
import { useAuthentication } from '@modules/authentication/providers';
import useCurrentGroup from '@modules/group/hooks/useCurrentGroup';
import { CreatorType, toastDurationTime } from '@modules/miscellaneous/common';
import { PageLoading } from '@modules/miscellaneous/components';
import { ErrorPage } from '@modules/miscellaneous/error';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { EStudioTaskType, useStudio } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { useUniverseId } from '@modules/monetization-shared/route/useUniverseId';
import { PermissionsContainer } from '@modules/permissions/containers/PermissionsContainer';
import { CreatorTypes, EntityTypes } from '@modules/permissions/utils/enums';
import { useCreatorGameopsFlags } from '@modules/player-support/flags/useCreatorGameopsFlags';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useGroupRolesResolvedPermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';
import { useIsCreatorAgeEligible } from '../hooks/useIsCreatorAgeEligible';

type CollaboratorPermissionsContentProps = {
  universeId: number;
};

const CollaboratorPermissionsContent: FunctionComponent<CollaboratorPermissionsContentProps> = ({
  universeId,
}) => {
  const { gameDetails, isLoadingGame, isErrorLoadingGame } = useCurrentGame();
  const { group: currentGroup, permissions = null } = useCurrentGroup();
  const router = useRouter();
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down('Medium'));
  const { user } = useAuthentication();
  const { open: openStudio, dialog } = useStudio();
  const { enqueue, close } = useSnackbar();
  const { enablePlayerSupport, ready: isPlayerSupportFlagReady } = useCreatorGameopsFlags(
    'enablePlayerSupport',
    { universeId },
  );
  const { ready: isEarlyTestersFlagReady, value: isEarlyTestersEnabled } = useFlag(
    enableGroupGameEarlyTesters,
  );
  const groupId = currentGroup?.id;
  const hasGroupManagementContext = groupId != null && user != null;
  const { data: rolePermissions } = useGroupRolesResolvedPermissions(groupId);
  const {
    eligibilityResponse: ownerAgeEligibility,
    isError: isOwnerAgeVerifiedError,
    refetch: refetchOwnerAgeEligibility,
  } = useIsCreatorAgeEligible(
    hasGroupManagementContext && isEarlyTestersFlagReady && isEarlyTestersEnabled
      ? universeId
      : undefined,
  );
  const retryOwnerAgeVerification = useCallback(() => {
    void refetchOwnerAgeEligibility();
  }, [refetchOwnerAgeEligibility]);

  const uiConfig = useMemo(() => {
    return {
      showRevokeAllButton: false,
      showMobileView: isMobile,
      showConfirmationOnSave: false,
      showUniverseTicketReviewerPermission:
        isPlayerSupportFlagReady && enablePlayerSupport === true,
      showEarlyTestersTab: isEarlyTestersFlagReady && isEarlyTestersEnabled,
    };
  }, [
    enablePlayerSupport,
    isMobile,
    isPlayerSupportFlagReady,
    isEarlyTestersEnabled,
    isEarlyTestersFlagReady,
  ]);

  const reload = useCallback(() => {
    router.reload();
  }, [router]);

  const group = useMemo(() => ({ id: groupId ?? 0 }), [groupId]);

  const navigateToRole = useCallback(
    (roleId: string) => router.replace(creatorHub.getGroupRoleUrl(roleId)),
    [router],
  );

  const navigation = useMemo(() => ({ currentRoleId: null, navigateToRole }), [navigateToRole]);

  const groupUser = useMemo(() => ({ id: user?.id ?? 0 }), [user]);

  const openStudioFn = useCallback(
    () => openStudio({ task: EStudioTaskType.Default }),
    [openStudio],
  );

  const studio = useMemo(() => ({ open: openStudioFn, dialog }), [openStudioFn, dialog]);

  const showToast = useCallback(
    (message: string, isError?: boolean) => {
      enqueue({
        children: (
          <Alert
            severity={isError ? 'Error' : 'Success'}
            variant='Feedback'
            hasCloseAffordance={false}>
            {message}
          </Alert>
        ),
        anchorOrigin: { vertical: 'top', horizontal: 'center' },
        autoHideDuration: toastDurationTime,
        autoHide: true,
        onClose: close,
      });
    },
    [enqueue, close],
  );

  if (isLoadingGame || (gameDetails?.creator?.type === CreatorType.Group && !permissions)) {
    return <PageLoading />;
  }

  if (isErrorLoadingGame || !gameDetails) {
    return <LoadError onReload={reload} />;
  }

  if (
    gameDetails.creator?.type === CreatorType.Group &&
    !hasGroupManagementContext &&
    !rolePermissions?.some(
      (role) =>
        role.permissions?.canAssign === true ||
        role.permissions?.canEditPermissions === true ||
        role.permissions?.canEditMetadata === true,
    )
  ) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  const entity = {
    id: universeId.toString(),
    type: EntityTypes.UNIVERSE,
    name: gameDetails.name,
    owner: gameDetails.creator && {
      id: `${gameDetails.creator.id ?? ''}`,
      name: gameDetails.creator.name ?? '',
      type: gameDetails.creator.type === CreatorType.User ? CreatorTypes.USER : CreatorTypes.GROUP,
      subtext:
        gameDetails.creator.type === CreatorType.User ? `@${gameDetails.creator.name}` : undefined,
    },
  };

  const unifiedEntity = {
    ...entity,
    type: GroupManagementEntityTypes.UNIVERSE,
  };

  const isGroupOwned = gameDetails.creator?.type === CreatorType.Group;
  const creatorFilter = isGroupOwned
    ? [CreatorTypes.ROLE, CreatorTypes.USER]
    : [CreatorTypes.ROLE, CreatorTypes.USER, CreatorTypes.LEGACY_ROLE];
  const unifiedCreatorFilter = isGroupOwned
    ? [GroupManagementCreatorTypes.ROLE, GroupManagementCreatorTypes.USER]
    : [
        GroupManagementCreatorTypes.ROLE,
        GroupManagementCreatorTypes.USER,
        GroupManagementCreatorTypes.LEGACY_ROLE,
      ];

  if (hasGroupManagementContext) {
    return (
      <GroupManagementProvider
        surface={GroupManagementSurface.Creator}
        group={group}
        navigation={navigation}
        user={groupUser}
        showToast={showToast}
        studio={studio}
        ownerCanInvitePlaytesters={ownerAgeEligibility?.canInvitePlaytesters ?? null}
        isOwnerAgeEstimationVerified={ownerAgeEligibility?.isAgeEstimationVerified ?? null}
        isOwnerAgeVerifiedError={isOwnerAgeVerifiedError}
        retryOwnerAgeVerification={retryOwnerAgeVerification}>
        <UnifiedPermissionsContainer
          entity={unifiedEntity}
          creatorFilter={unifiedCreatorFilter}
          uiConfig={uiConfig}
        />
      </GroupManagementProvider>
    );
  }

  return <PermissionsContainer entity={entity} creatorFilter={creatorFilter} uiConfig={uiConfig} />;
};

const CollaboratorPermissionsAccessContainer: FunctionComponent = () => {
  const router = useRouter();
  const route = useUniverseId();
  const reload = useCallback(() => {
    router.reload();
  }, [router]);

  if (route.isLoading) {
    return <PageLoading />;
  }

  if (route.isError) {
    return <LoadError onReload={reload} />;
  }

  return <CollaboratorPermissionsContent universeId={route.universeId} />;
};

export default withTranslation(CollaboratorPermissionsAccessContainer, [
  TranslationNamespace.Creations,
  TranslationNamespace.Error,
]);
