import type { FC } from 'react';
import { useCallback, useState } from 'react';
import { ReleaseStatus, ReleaseTransitionError } from '@rbx/client-experience-releases-api/v1';
import { useFlag } from '@rbx/flags';
import { Alert, Toggle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { isUpdatedSettingsNavigationEnabled as isUpdatedSettingsNavigationEnabledFlag } from '@generated/flags/creatorPlatform';
import { Audience } from '@modules/creations/common/audiences';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useGetUniverseConfiguration } from '@modules/react-query/develop';
import {
  useCanSetExperienceReleasesQuery,
  useGetExperienceReleaseStatusQuery,
} from '@modules/react-query/experience-releases/experienceReleasesQueries';
import { useUpdateReleaseStatus } from '../hooks/useUpdateReleaseStatus';
import { toAudiences } from '../utils/changeAccessState';

type ExcludeFromRecommendationsToggleProps = {
  universeId: number;
  canManage: boolean;
};

const ExcludeFromRecommendationsToggle: FC<ExcludeFromRecommendationsToggleProps> = ({
  universeId,
  canManage,
}) => {
  const { translateWithNamespace } = useTranslation();
  const {
    ready: isUpdatedSettingsNavigationEnabledReady,
    value: isUpdatedSettingsNavigationEnabled,
  } = useFlag(isUpdatedSettingsNavigationEnabledFlag);
  const { data: configuration, isLoading: isConfigurationLoading } =
    useGetUniverseConfiguration(universeId);
  const {
    data: releaseStatusData,
    isLoading: isReleaseStatusLoading,
    isError: isReleaseStatusError,
  } = useGetExperienceReleaseStatusQuery(universeId, canManage);
  const {
    data: canSetReleaseStatusData,
    isLoading: isCanSetReleaseStatusLoading,
    isError: isCanSetReleaseStatusError,
  } = useCanSetExperienceReleasesQuery(universeId, canManage);
  const { mutateAsync, isPending } = useUpdateReleaseStatus(universeId);
  const [hasSaveError, setHasSaveError] = useState(false);

  const isFullyPublic = toAudiences(configuration?.audiences)?.includes(Audience.Public) ?? false;
  const releaseStatus = releaseStatusData?.releaseStatus;
  const hasKnownReleaseStatus =
    releaseStatus === ReleaseStatus.Beta || releaseStatus === ReleaseStatus.None;
  const isChecked = releaseStatus === ReleaseStatus.Beta;
  const isInCooldown = canSetReleaseStatusData?.reasonEnum === ReleaseTransitionError.Cooldown;
  const isToggleVisible = (canSetReleaseStatusData?.allowed ?? false) || isInCooldown;

  const handleCheckedChange = useCallback(
    async (checked: boolean) => {
      if (isPending || !hasKnownReleaseStatus || isInCooldown) {
        return;
      }
      setHasSaveError(false);
      try {
        await mutateAsync(checked);
      } catch {
        setHasSaveError(true);
      }
    },
    [hasKnownReleaseStatus, isInCooldown, isPending, mutateAsync],
  );

  if (
    !isUpdatedSettingsNavigationEnabledReady ||
    !isUpdatedSettingsNavigationEnabled ||
    !canManage ||
    isConfigurationLoading ||
    isReleaseStatusLoading ||
    isReleaseStatusError ||
    isCanSetReleaseStatusLoading ||
    isCanSetReleaseStatusError ||
    !hasKnownReleaseStatus ||
    !isFullyPublic ||
    !isToggleVisible
  ) {
    return null;
  }

  const unlistedLabel = translateWithNamespace(
    TranslationNamespace.ExperienceReleases,
    'Label.Unlisted',
  );
  const unlistedDescription = translateWithNamespace(
    TranslationNamespace.ExperienceReleases,
    'Description.Unlisted',
  );
  const cooldownMessage = translateWithNamespace(
    TranslationNamespace.ExperienceReleases,
    'Message.CooldownUnlisted',
  );
  const saveErrorLabel = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Error.ChangeAccessFailed',
  );

  return (
    <div className='flex flex-col gap-xsmall'>
      {hasSaveError ? (
        <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
          {saveErrorLabel}
        </Alert>
      ) : null}
      {isInCooldown && !isChecked ? (
        <Alert variant='Feedback' severity='Info' hasCloseAffordance={false}>
          {cooldownMessage}
        </Alert>
      ) : null}
      <div className='text-label-large'>{unlistedLabel}</div>
      <div className='text-body-medium content-muted'>{unlistedDescription}</div>
      <Toggle
        size='Medium'
        placement='Start'
        label={unlistedLabel}
        isChecked={isChecked}
        isDisabled={isPending || isInCooldown}
        onCheckedChange={(checked) => {
          void handleCheckedChange(checked);
        }}
      />
    </div>
  );
};

export default withTranslation(ExcludeFromRecommendationsToggle, [
  TranslationNamespace.AudienceReach,
  TranslationNamespace.ExperienceReleases,
]);
