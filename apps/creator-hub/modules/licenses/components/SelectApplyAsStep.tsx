import type { FunctionComponent } from 'react';
import { useCallback, useContext } from 'react';
import type { LicenseResponse } from '@rbx/client-content-licensing-api/v1';
import { CreatorEarningsBucket, LicenseType } from '@rbx/client-content-licensing-api/v1';
import { Alert, Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Button, Grid, Typography, Tooltip } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import { CreatorType } from '@modules/miscellaneous/common';
import type Creator from '@modules/miscellaneous/common/interfaces/Creator';
import { PageLoading } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import SelectedCreatorContext from '../context/SelectedCreatorContext';
import useApplyAsLicenseOwners from '../hooks/useApplyAsLicenseOwners';
import { useLogCreatorLicenseRequestFailureOnce } from '../hooks/useLogCreatorLicenseRequestFailure';
import { getCreatorEarningsRequirementText } from '../utils/creatorEarningsRequirementText';
import {
  CreatorLicenseRequestFailureOperation,
  CreatorLicenseRequestFailureStep,
} from '../utils/creatorLicenseRequestFailure';
import CreatorSelect from './CreatorSelect';

/** Full width on narrow screens, fixed width once there is room; literals required for Tailwind JIT. */
const LICENSE_OWNER_SELECT_CLASSNAME = 'width-full medium:width-[256px]';

interface SelectApplyAsStepProps {
  license: LicenseResponse;
  effectiveLicenseType: LicenseType;
  onNext: () => void;
  onCancel: () => void;
}

/** First step for avatar license applications where the creator chooses user or group apply-as. */
const SelectApplyAsStep: FunctionComponent<SelectApplyAsStepProps> = ({
  license,
  effectiveLicenseType,
  onNext,
  onCancel,
}) => {
  const translation = useTranslation();
  const { translate, translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { selectedCreator, setSelectedCreator } = useContext(SelectedCreatorContext);
  const { user: authenticatedUser } = useAuthentication();

  const selectLicenseOwnerLabel = tPendingTranslation(
    'Select license owner',
    'Stepper label and apply-as dropdown/heading',
    translationKey('Label.ApplyAs', TranslationNamespace.Licenses),
  );

  // Only Avatar Marketplace licenses carry an earnings requirement, so the whole section is hidden
  // for the license types that return no requirement text.
  const earningsRequirement = getCreatorEarningsRequirementText(
    license,
    effectiveLicenseType,
    translate,
    tPendingTranslation,
  );
  const minimumEarningsBucket = license.licenseTerms?.minimumCreatorEarningsBucket;
  const hasMinimumEarningsRequirement =
    effectiveLicenseType === LicenseType.MarketplaceSale &&
    minimumEarningsBucket != null &&
    minimumEarningsBucket !== CreatorEarningsBucket.NotApplicable &&
    minimumEarningsBucket !== CreatorEarningsBucket.Invalid;
  const {
    authenticatedUser: eligibleAuthenticatedUser,
    groups: eligibleGroups,
    currentCreator,
    isPending,
    error,
    errorOperation,
    earningsPartialFailure,
    refetch,
  } = useApplyAsLicenseOwners({
    user: authenticatedUser,
    selectedCreator,
    minimumEarningsBucket,
    hasMinimumEarningsRequirement,
  });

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
  const couldNotVerifyGroupOwnershipTitle = tPendingTranslation(
    "Couldn't verify group ownership",
    'Title shown when the creator license request flow cannot check which groups the signed-in user owns.',
    translationKey('Heading.CouldNotVerifyGroupOwnership', TranslationNamespace.Licenses),
  );
  const couldNotVerifyGroupOwnershipMessage = tPendingTranslation(
    'Something went wrong while checking which groups you own. Try again.',
    'Message shown when the creator license request flow cannot check which groups the signed-in user owns.',
    translationKey('Message.CouldNotVerifyGroupOwnership', TranslationNamespace.Licenses),
  );
  const couldNotCheckEarningsTitle = tPendingTranslation(
    "Couldn't check Marketplace earnings",
    'Title shown when the creator license request flow cannot check Marketplace earnings.',
    translationKey('Heading.CouldNotCheckEarnings', TranslationNamespace.Licenses),
  );
  const couldNotCheckEarningsMessage = tPendingTranslation(
    'Something went wrong while checking Marketplace earnings. Try again.',
    'Message shown when the creator license request flow cannot check Marketplace earnings.',
    translationKey('Message.CouldNotCheckEarnings', TranslationNamespace.Licenses),
  );

  const failureContext = {
    step: CreatorLicenseRequestFailureStep.SelectApplyAs,
    licenseId: license.id,
    creatorId: authenticatedUser?.id,
    creatorType: authenticatedUser?.id != null ? CreatorType.User : undefined,
  };
  useLogCreatorLicenseRequestFailureOnce(error, {
    ...failureContext,
    operation: errorOperation ?? CreatorLicenseRequestFailureOperation.LoadGroupRoles,
  });
  useLogCreatorLicenseRequestFailureOnce(earningsPartialFailure?.error ?? null, {
    ...failureContext,
    operation: CreatorLicenseRequestFailureOperation.CheckMarketplaceEarningsPartial,
    creatorId: earningsPartialFailure?.creatorId ?? failureContext.creatorId,
    creatorType: earningsPartialFailure?.creatorType ?? failureContext.creatorType,
  });

  const onSelectCreator = useCallback(
    (creator: Creator) => {
      setSelectedCreator?.(creator);
    },
    [setSelectedCreator],
  );

  // The step can land on a different creator than the context default when the signed-in user is
  // ineligible, so the resolved creator is committed when the creator advances past this step.
  const onClickNext = useCallback(() => {
    if (currentCreator != null) {
      setSelectedCreator?.(currentCreator);
    }
    onNext();
  }, [currentCreator, onNext, setSelectedCreator]);

  if (isPending) {
    return <PageLoading />;
  }

  if (error) {
    let failureTitle = couldNotLoadGroupsTitle;
    let failureMessage = couldNotLoadGroupsMessage;
    if (errorOperation === CreatorLicenseRequestFailureOperation.LoadGroupOwnership) {
      failureTitle = couldNotVerifyGroupOwnershipTitle;
      failureMessage = couldNotVerifyGroupOwnershipMessage;
    } else if (errorOperation === CreatorLicenseRequestFailureOperation.CheckMarketplaceEarnings) {
      failureTitle = couldNotCheckEarningsTitle;
      failureMessage = couldNotCheckEarningsMessage;
    }

    return <FailureView title={failureTitle} message={failureMessage} onReload={refetch} />;
  }

  return (
    <div className='flex flex-col gap-large padding-medium width-full medium:width-[50%]'>
      {earningsRequirement != null && (
        <section
          className='flex flex-col gap-small'
          data-testid='apply-as-eligibility-requirements'>
          <Typography variant='h6' component='h2' color='primary'>
            {tPendingTranslation(
              'Your account and groups you own have been filtered to match the following license requirements:',
              'Heading above the pre-filtered list of accounts and groups on the license target select step.',
              translationKey(
                'Label.LicenseOwnerEligibilityRequirements',
                TranslationNamespace.Licenses,
              ),
            )}
          </Typography>
          <div className='flex items-center gap-xsmall'>
            <Typography variant='body1'>
              {tPendingTranslation(
                'Minimum last 90 days Marketplace earnings requirement: {minCreatorEarnings}',
                'Description for the creator minimum last 90 earning requirement during the application step.',
                translationKey(
                  'Description.CreatorEarningsDescription',
                  TranslationNamespace.Licenses,
                ),
                { minCreatorEarnings: earningsRequirement.value },
              )}
            </Typography>
            <Tooltip title={earningsRequirement.tooltip} arrow placement='right'>
              <span
                className='inline-flex items-center content-muted'
                data-testid='creator-earnings-eligibility-info-icon'
                aria-label={earningsRequirement.tooltip}>
                <Icon name='icon-regular-circle-i' size='Small' aria-hidden />
              </span>
            </Tooltip>
          </div>
        </section>
      )}
      {currentCreator == null ? (
        <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
          {tPendingTranslation(
            'None of your accounts or groups meet the license requirements',
            'Error shown when none of the user or group accounts available as a license owner meet the license requirements.',
            translationKey(
              'Message.NoAccountsMatchEligibilityRequirements',
              TranslationNamespace.Licenses,
            ),
          )}
        </Alert>
      ) : (
        <CreatorSelect
          authenticatedUser={eligibleAuthenticatedUser}
          groups={eligibleGroups}
          currentCreator={currentCreator}
          setCurrentCreator={onSelectCreator}
          label={selectLicenseOwnerLabel}
          className={LICENSE_OWNER_SELECT_CLASSNAME}
        />
      )}
      <Grid item>
        <Flex flexDirection='row' gap={10}>
          <Button
            variant='contained'
            onClick={onClickNext}
            disabled={currentCreator == null}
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
    </div>
  );
};

export default SelectApplyAsStep;
