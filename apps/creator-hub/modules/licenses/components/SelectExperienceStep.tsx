import type { FunctionComponent } from 'react';
import { useState, useCallback, useContext, useMemo } from 'react';
import type { LicenseResponse } from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import { Button, FormHelperText, Grid, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import { getDauLicenseLabelFromEnum } from '@modules/ip/license-manager/utils/dauEnum';
import {
  LicenseManagerImpressionEvent,
  useLicenseManagerLoggerLogOnce,
} from '@modules/ip/license-manager/utils/logger';
import { getMaturityRatingLabel } from '@modules/ip/license-manager/utils/maturityRating';
import type { Creator } from '@modules/miscellaneous/common';
import { CreatorType } from '@modules/miscellaneous/common';
import { PageLoading } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useApplyToLicenseContainerStyles from '../containers/ApplyToLicenseContainer.styles';
import SelectedCreatorContext from '../context/SelectedCreatorContext';
import SelectedExperienceContext from '../context/SelectedExperienceContext';
import { useGetUsersGroupRolesV2 } from '../hooks/useGetGroupsDetails';
import useGetOwnedGroups from '../hooks/useGetOwnedGroups';
import { useLogCreatorLicenseRequestFailureOnce } from '../hooks/useLogCreatorLicenseRequestFailure';
import {
  CreatorLicenseRequestFailureOperation,
  CreatorLicenseRequestFailureStep,
} from '../utils/creatorLicenseRequestFailure';
import { toLicenseOwnerGroup } from '../utils/toLicenseOwnerGroup';
import CreatorSelect from './CreatorSelect';
import ExperienceSelector from './ExperienceSelector';

interface SelectExperienceStepProps {
  onNext: () => void;
  onCancel: () => void;
  license: LicenseResponse;
}

/** A component that displays a step in the request license flow where the user selects an experience to apply with. */
const SelectExperienceStep: FunctionComponent<SelectExperienceStepProps> = ({
  onNext,
  onCancel,
  license,
}) => {
  const translation = useTranslation();
  const { translate, translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { classes } = useApplyToLicenseContainerStyles();
  const { selectedExperienceId, setSelectedExperienceId } = useContext(SelectedExperienceContext);
  const { selectedCreator, setSelectedCreator } = useContext(SelectedCreatorContext);
  const { user: authenticatedUser } = useAuthentication();
  const {
    data: groupMemberships,
    isPending: isGroupsPending,
    error: groupsError,
    refetch: refetchGroups,
  } = useGetUsersGroupRolesV2({
    userId: authenticatedUser?.id,
  });
  const memberGroups = useMemo(
    () => groupMemberships?.data?.map(toLicenseOwnerGroup) ?? [],
    [groupMemberships],
  );
  const groupIds = useMemo(() => memberGroups.map((group) => group.id), [memberGroups]);
  const {
    data: ownedGroupIds,
    isLoading: isOwnershipLoading,
    error: ownershipError,
    refetch: refetchOwnership,
  } = useGetOwnedGroups({
    userId: authenticatedUser?.id,
    groupIds,
    enabled: !isGroupsPending && !groupsError,
  });
  const ownedGroups = useMemo(() => {
    const ownedIds = new Set(ownedGroupIds ?? []);
    return memberGroups.filter((group) => ownedIds.has(group.id));
  }, [memberGroups, ownedGroupIds]);
  const groupLookupError = groupsError ?? ownershipError;
  const couldNotLoadGroupsTitle = tPendingTranslation(
    "Couldn't load your groups",
    'Title shown when the creator license request flow cannot load the groups the signed-in user belongs to.',
    translationKey('Heading.CouldNotLoadGroups', TranslationNamespace.Licenses),
  );
  const couldNotLoadGroupsMessage = tPendingTranslation(
    'Something went wrong while loading the groups you belong to. Try again.',
    'Message shown when the creator license request flow cannot load the groups the signed-in user belongs to.',
    translationKey('Message.CouldNotLoadGroups', TranslationNamespace.Licenses),
  );
  const licenseRequirementsDescription = tPendingTranslation(
    'Games have been filtered to match the following license requirements:',
    'Heading above the games that meet the selected license requirements.',
    translationKey('Description.SelectExperience', TranslationNamespace.Licenses),
  );

  useLogCreatorLicenseRequestFailureOnce(groupLookupError, {
    step: CreatorLicenseRequestFailureStep.SelectExperience,
    operation: groupsError
      ? CreatorLicenseRequestFailureOperation.LoadGroupRoles
      : CreatorLicenseRequestFailureOperation.LoadGroupOwnership,
    licenseId: license.id,
    creatorId: authenticatedUser?.id,
    creatorType: authenticatedUser?.id != null ? CreatorType.User : undefined,
  });

  const { logOnce } = useLicenseManagerLoggerLogOnce();
  logOnce(LicenseManagerImpressionEvent.SelectExperienceStepImpressionEvent);

  const [hasAttemptedNext, setHasAttemptedNext] = useState(false);
  const [currentCreator, setCurrentCreator] = useState<Creator>(
    () =>
      selectedCreator ?? {
        creatorId: authenticatedUser?.id,
        creatorName: authenticatedUser?.name,
        creatorType: CreatorType.User,
      },
  );

  const errorMessage =
    hasAttemptedNext && selectedExperienceId === null
      ? translate('Label.ErrorExperienceNotSelected')
      : '';

  const onClickNext = useCallback(() => {
    if (selectedExperienceId === null) {
      setHasAttemptedNext(true);
      return;
    }
    onNext();
  }, [selectedExperienceId, onNext]);

  const onSelectCreator = useCallback(
    (creator: Creator) => {
      if (setSelectedExperienceId !== null) {
        setSelectedExperienceId(null);
      }
      setCurrentCreator(creator);
      setSelectedCreator?.(creator);
    },
    [setSelectedCreator, setSelectedExperienceId],
  );

  if (groupLookupError) {
    return (
      <FailureView
        title={couldNotLoadGroupsTitle}
        message={couldNotLoadGroupsMessage}
        onReload={() => {
          if (groupsError) {
            void refetchGroups();
          } else {
            void refetchOwnership();
          }
        }}
      />
    );
  }

  if (isGroupsPending || isOwnershipLoading || !currentCreator.creatorId) {
    return <PageLoading />;
  }

  return (
    <Grid container flexDirection='column' padding={1.5} spacing={1} alignItems='left'>
      <Grid item marginBottom={2}>
        <Typography variant='h6' color='primary'>
          {licenseRequirementsDescription}
        </Typography>
      </Grid>
      <Grid item container flexDirection='column'>
        <Grid item>
          <Typography variant='body1'>
            {translate('Label.LicenseNameValue', {
              name: license.name ?? '',
            })}
          </Typography>
        </Grid>
        <Grid item>
          <Typography variant='body1'>
            {translate('Label.MaxMaturityRatingValue', {
              maturity: translate(getMaturityRatingLabel(license.maxAgeRating)),
            })}
          </Typography>
        </Grid>
        <Grid item>
          <Typography variant='body1'>
            {translate('Label.MinAvgDausValue', {
              minDau: translate(getDauLicenseLabelFromEnum(license.dau7DayThreshold)),
            })}
          </Typography>
        </Grid>
        <Grid item>
          <Typography variant='body1'>{translate('Label.PublicExperience')}</Typography>
        </Grid>
        {errorMessage && (
          <Grid item>
            <FormHelperText error classes={{ root: classes.errorMessageStyle }}>
              {errorMessage}
            </FormHelperText>
          </Grid>
        )}
      </Grid>
      <Grid item container spacing={1.5} justifyContent='flex-end' alignItems='center'>
        <Grid item>
          <CreatorSelect
            authenticatedUser={authenticatedUser}
            groups={ownedGroups}
            currentCreator={currentCreator}
            setCurrentCreator={onSelectCreator}
          />
        </Grid>
      </Grid>
      <Grid item container>
        <ExperienceSelector
          licenseId={license.id ?? ''}
          creatorId={currentCreator.creatorId}
          creatorType={currentCreator.creatorType}
          loadPageSize={50}
        />
      </Grid>
      <Grid item marginTop={6}>
        <Flex flexDirection='row' gap={10}>
          <Button
            variant='contained'
            onClick={onClickNext}
            data-testid='apply-to-license-step-next'>
            {translateWithNamespace(TranslationNamespace.Controls, 'Action.Continue')}
          </Button>
          <Button
            variant='text'
            color='secondary'
            onClick={onCancel}
            data-testid='apply-to-license-step-cancel'>
            {translate('Action.Cancel')}
          </Button>
        </Flex>
      </Grid>
    </Grid>
  );
};

export default SelectExperienceStep;
