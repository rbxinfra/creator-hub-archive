import { useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { SystemBanner } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import { enableGroupModerationPage } from '@generated/flags/groups';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useGetGroupFeaturesStatus } from '@modules/react-query/groupFeatures/groupFeaturesQueries';
import useCurrentOrganization from '../../hooks/useCurrentOrganization';

const GroupFeaturesStatus = () => {
  const { organization, permissions } = useCurrentOrganization();
  const { ready: isModerationFlagReady, value: isGroupModerationPageEnabled } =
    useFlag(enableGroupModerationPage);
  const { translate } = useTranslation();

  const {
    data: groupFeaturesStatus,
    isFetching: isFeaturesStatusFetching,
    isError: isFeaturesStatusError,
  } = useGetGroupFeaturesStatus(organization?.groupId);

  const isGroupBlocked = useMemo(() => {
    return groupFeaturesStatus?.hasFeaturesBlocked;
  }, [groupFeaturesStatus]);

  if (
    isFeaturesStatusFetching ||
    isFeaturesStatusError ||
    !isModerationFlagReady ||
    !isGroupBlocked
  ) {
    return null;
  }

  return (
    // oxlint-disable-next-line typescript/no-deprecated -- pre-existing SystemBanner usage; migration is out of scope for the flag migration
    <SystemBanner
      title={translate('Heading.GroupFeatureStatusWarning')}
      description={
        permissions?.canManageGroupFeatures && isGroupModerationPageEnabled
          ? translate('Description.GroupFeatureStatusWarningOwner')
          : translate('Description.GroupFeatureStatusWarning')
      }
      variant='Standard'
      severity='Warning'
      primaryActionLabel={
        permissions?.canManageGroupFeatures && isGroupModerationPageEnabled
          ? translate('Action.GoToModeration')
          : undefined
      }
      onPrimaryAction={() => window.open(`/dashboard/group/moderation`)}
    />
  );
};

export default withTranslation(GroupFeaturesStatus, [TranslationNamespace.Organization]);
