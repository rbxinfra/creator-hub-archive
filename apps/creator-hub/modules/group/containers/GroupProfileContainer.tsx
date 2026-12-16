import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo } from 'react';
import { StatusCodes } from '@rbx/core';
import { buildBreadcrumb, buildTitle, HubMeta } from '@rbx/creator-hub-history';
import { useFlag } from '@rbx/flags';
import { UnificationOptInModal } from '@rbx/group-management';
import { withTranslation, useTranslation } from '@rbx/intl';
import { Alert, CircularProgress, Grid } from '@rbx/ui';
import { isAssetDraftStatusEnrollmentEnabled } from '@generated/flags/contentAccessAndInventory';
import { useAuthentication } from '@modules/authentication/providers';
import { ErrorPage } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import {
  AssetPrivacyLevel,
  useGetGroupAssetDraftStatusEnabled,
  useGetGroupAssetPrivacyDefault,
} from '@modules/react-query/assetPermissions';
import {
  useGetGroupDetails,
  useGetGroupSocialLinks,
} from '@modules/react-query/groups/groupQueries';
import useSocialLinksBehavior from '@modules/social-links/hooks/useSocialLinksBehavior';
import ConfigureGroupForm from '../components/profile/ConfigureGroupForm';
import GroupOwnershipTransferAlert from '../components/profile/GroupOwnershipTransferAlert';
import type { GroupConfiguration } from '../ConfigureGroupTypes';
import useCanAccessGroupProfile from '../hooks/useCanAccessGroupProfile';
import useCurrentGroupPermissions from '../hooks/useCurrentGroup';

const GroupProfileContainer: FunctionComponent<React.PropsWithChildren> = () => {
  const { translate } = useTranslation();
  const currentGroup = useCurrentGroup();
  const { user } = useAuthentication();
  const { canAccess, isLoading: isLoadingAccess } = useCanAccessGroupProfile(currentGroup?.id);
  const { permissions, isOwner, isPermissionsLoading } = useCurrentGroupPermissions();
  // Only owners see these settings. Other members get a 403.
  const canReadCreatorSettings = !!currentGroup?.id && !isPermissionsLoading && isOwner;
  const { data: assetPrivacyDefault, isLoading: isAssetPrivacyDefaultLoading } =
    useGetGroupAssetPrivacyDefault(
      currentGroup?.id ?? -1,
      true, // Refetch on window focus
      canReadCreatorSettings,
    );
  const { value: showAssetDraftStatus } = useFlag(isAssetDraftStatusEnrollmentEnabled);
  const {
    data: assetDraftStatusEnabled,
    isLoading: isAssetDraftStatusLoading,
    isError: assetDraftStatusLoadFailed,
  } = useGetGroupAssetDraftStatusEnabled(
    currentGroup?.id ?? -1,
    canReadCreatorSettings && showAssetDraftStatus === true,
  );

  const {
    data: groupDetails,
    isLoading: isGroupDetailsLoading,
    isError: isGroupDetailsError,
    refetch: refetchGroupDetails,
  } = useGetGroupDetails(currentGroup?.id, !!currentGroup?.id && !!currentGroup?.name);

  const {
    data: socialLinksResult,
    isLoading: isSocialLinksLoading,
    isError: isSocialLinksError,
    refetch: refetchSocialLinks,
  } = useGetGroupSocialLinks(currentGroup?.id, !!currentGroup?.id && !!currentGroup?.name);

  const { isLoading: isSocialLinksBehaviorLoading } = useSocialLinksBehavior();

  // Social links are one section of the profile, so a failed request shouldn't block the rest of the page.
  // React Query keeps the last loaded links when a refetch fails (for example, right after a save), so ignore
  // them too: they may be stale, and editing them could duplicate or overwrite the links that were just saved.
  const socialLinksLoadFailed = isSocialLinksError;
  const loadedSocialLinks = socialLinksLoadFailed ? undefined : socialLinksResult;

  const groupConfiguration: GroupConfiguration | null = useMemo(
    () => {
      if (
        !currentGroup?.id ||
        !currentGroup?.name ||
        !groupDetails ||
        (!loadedSocialLinks && !socialLinksLoadFailed)
      ) {
        return null;
      }

      return {
        id: currentGroup.id,
        icon: {
          src: '',
        },
        name: currentGroup.name,
        description: groupDetails.description,
        socialLinks: loadedSocialLinks?.data ?? [],
        groupSocialLinksAgeVerificationStatus:
          loadedSocialLinks?.groupSocialLinksAgeVerificationStatus,
        owner: {
          id: groupDetails.owner?.userId,
          name: groupDetails.owner?.username,
          displayName: groupDetails.owner?.displayName,
        },
        assetPrivacyDefaultRestricted: assetPrivacyDefault === AssetPrivacyLevel.Restricted,
        assetDraftStatusEnabled: assetDraftStatusEnabled === true,
      };
    },
    // oxlint-disable-next-line react/preserve-manual-memoization -- preserve the existing property-level group dependencies.
    [
      currentGroup?.id,
      currentGroup?.name,
      groupDetails,
      loadedSocialLinks,
      socialLinksLoadFailed,
      assetPrivacyDefault,
      assetDraftStatusEnabled,
    ],
  );

  const refreshGroupConfiguration = useCallback(async () => {
    await Promise.all([refetchGroupDetails(), refetchSocialLinks()]);
  }, [refetchGroupDetails, refetchSocialLinks]);

  const isLoading =
    isLoadingAccess ||
    isPermissionsLoading ||
    isGroupDetailsLoading ||
    isSocialLinksLoading ||
    isAssetPrivacyDefaultLoading ||
    isAssetDraftStatusLoading;

  if (isGroupDetailsError) {
    return <ErrorPage errorCode={StatusCodes.BAD_REQUEST} />;
  }

  if (!groupConfiguration || isLoading || isSocialLinksBehaviorLoading) {
    return (
      <Grid container justifyContent='center'>
        <CircularProgress />
      </Grid>
    );
  }

  return (
    <div className='width-full max-width-[1200px]'>
      <HubMeta
        title={buildTitle(translate('Label.GroupProfile'))}
        breadcrumb={buildBreadcrumb(translate('Label.Group'), translate('Label.GroupProfile'))}
      />
      <GroupOwnershipTransferAlert groupConfiguration={groupConfiguration} />
      {currentGroup?.id && user?.id && isOwner && (
        <UnificationOptInModal groupId={currentGroup.id} userId={user.id} />
      )}
      {!canAccess && (
        <Grid container>
          <Grid item XSmall={12} className='padding-bottom-large'>
            <Alert severity='info' variant='standard' data-testid='group-profile-read-only-notice'>
              <strong>{translate('Description.AccessDenied')}</strong>
              <div>{translate('Label.AccessDenied')}</div>
            </Alert>
          </Grid>
        </Grid>
      )}
      <ConfigureGroupForm
        key={groupConfiguration.id}
        groupConfiguration={groupConfiguration}
        refreshGroupConfiguration={refreshGroupConfiguration}
        isGroupConfigurationReady
        enableCreatorPrivacySettings={canAccess === true && isOwner}
        enableAssetDraftStatusSettings={
          showAssetDraftStatus === true && canAccess === true && isOwner
        }
        assetDraftStatusLoadFailed={assetDraftStatusLoadFailed}
        socialLinksLoadFailed={socialLinksLoadFailed}
        disabled={!canAccess || !permissions?.canConfigureGroupProfile}
        readOnly={!canAccess}
      />
    </div>
  );
};

export default withTranslation(GroupProfileContainer, [
  TranslationNamespace.Organization,
  TranslationNamespace.Groups,
  TranslationNamespace.Settings,
  TranslationNamespace.AssetPrivacy,
  TranslationNamespace.AssetDraftStatus,
  TranslationNamespace.OwnershipTransfer,
  TranslationNamespace.SocialLinksAgeVerificationUpsell,
  TranslationNamespace.Error,
]);
