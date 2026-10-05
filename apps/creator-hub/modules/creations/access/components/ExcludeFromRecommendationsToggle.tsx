import type { FC } from 'react';
import { useCallback, useState } from 'react';
import { ReleaseStatus, ReleaseTransitionError } from '@rbx/client-experience-releases-api/v1';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { isUpdatedPublishingFlowEnabled as isUpdatedPublishingFlowEnabledFlag } from '@generated/flags/creatorPlatform';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  useCanSetExperienceReleasesQuery,
  useGetExperienceReleaseStatusQuery,
} from '@modules/react-query/experience-releases/experienceReleasesQueries';
import useUpdateReleaseStatus from '../hooks/useUpdateReleaseStatus';
import ForYouRecommendationsSection from './ForYouRecommendationsSection';

type Props = {
  universeId: number;
  canManage: boolean;
};

const ExcludeFromRecommendationsToggle: FC<Props> = ({ universeId, canManage }) => {
  const { translateWithNamespace } = useTranslation();
  const { ready: isFlagReady, value: isUpdatedPublishingFlowEnabled } = useFlag(
    isUpdatedPublishingFlowEnabledFlag,
  );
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

  const releaseStatus = releaseStatusData?.releaseStatus;
  const hasKnownReleaseStatus =
    releaseStatus === ReleaseStatus.Beta || releaseStatus === ReleaseStatus.None;
  const isChecked = releaseStatus === ReleaseStatus.Beta;
  const isInCooldown = canSetReleaseStatusData?.reasonEnum === ReleaseTransitionError.Cooldown;
  const isToggleVisible = (canSetReleaseStatusData?.allowed ?? false) || isInCooldown;

  const handleCheckedChange = useCallback(
    (checked: boolean) => {
      if (isPending || !hasKnownReleaseStatus || isInCooldown) {
        return;
      }
      setHasSaveError(false);
      void mutateAsync(checked).catch(() => {
        setHasSaveError(true);
      });
    },
    [hasKnownReleaseStatus, isInCooldown, isPending, mutateAsync],
  );

  if (
    !isFlagReady ||
    !isUpdatedPublishingFlowEnabled ||
    !canManage ||
    isReleaseStatusLoading ||
    isReleaseStatusError ||
    isCanSetReleaseStatusLoading ||
    isCanSetReleaseStatusError ||
    !hasKnownReleaseStatus ||
    !isToggleVisible
  ) {
    return null;
  }

  const cooldownMessage =
    isInCooldown && !isChecked
      ? translateWithNamespace(TranslationNamespace.ExperienceReleases, 'Message.CooldownUnlisted')
      : undefined;
  const saveErrorMessage = hasSaveError
    ? translateWithNamespace(TranslationNamespace.AudienceReach, 'Error.ChangeAccessFailed')
    : undefined;

  return (
    <ForYouRecommendationsSection
      isChecked={isChecked}
      isDisabled={isPending || isInCooldown}
      cooldownMessage={cooldownMessage}
      saveErrorMessage={saveErrorMessage}
      onCheckedChange={handleCheckedChange}
    />
  );
};

export default withTranslation(ExcludeFromRecommendationsToggle, [
  TranslationNamespace.Access,
  TranslationNamespace.AudienceReach,
  TranslationNamespace.ExperienceReleases,
]);
