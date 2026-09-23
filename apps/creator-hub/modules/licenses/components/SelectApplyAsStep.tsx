import type { FunctionComponent } from 'react';
import { useCallback, useContext } from 'react';
import type { LicenseResponse } from '@rbx/client-content-licensing-api/v1';
import { CreatorEarningsBucket, LicenseType } from '@rbx/client-content-licensing-api/v1';
import { Alert, Icon, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Button, Grid, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import type Creator from '@modules/miscellaneous/common/interfaces/Creator';
import { PageLoading } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import SelectedCreatorContext from '../context/SelectedCreatorContext';
import useApplyAsLicenseOwners from '../hooks/useApplyAsLicenseOwners';
import { getCreatorEarningsRequirementText } from '../utils/creatorEarningsRequirementText';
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
  const { translate } = translation;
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
    refetch,
  } = useApplyAsLicenseOwners({
    user: authenticatedUser,
    selectedCreator,
    minimumEarningsBucket,
    hasMinimumEarningsRequirement,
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
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        onReload={refetch}
      />
    );
  }

  return (
    <div className='flex flex-col gap-large padding-medium width-full medium:width-[50%]'>
      {earningsRequirement != null && (
        <section
          className='flex flex-col gap-small'
          data-testid='apply-as-eligibility-requirements'>
          <Typography variant='h6' component='h2' color='primary'>
            {tPendingTranslation(
              'Your account and groups you own have been filtered to match the following eligibility requirements:',
              'Heading above the pre-filtered list of accounts and groups on the license target select step.',
              translationKey(
                'Label.LicenseOwnerEligibilityRequirements',
                TranslationNamespace.Licenses,
              ),
            )}
          </Typography>
          <div className='flex items-center gap-xsmall'>
            <Typography variant='body2' color='secondary'>
              {tPendingTranslation(
                'Creator minimum last 90 days earning requirement: {minCreatorEarnings}',
                'Description for the creator minimum last 90 earning requirement during the application step.',
                translationKey(
                  'Description.CreatorEarningsDescription',
                  TranslationNamespace.Licenses,
                ),
                { minCreatorEarnings: earningsRequirement.value },
              )}
            </Typography>
            <Tooltip
              title={earningsRequirement.label}
              description={earningsRequirement.tooltip}
              position='right-center'>
              <TooltipTrigger asChild>
                <span
                  className='inline-flex items-center content-muted'
                  data-testid='creator-earnings-eligibility-info-icon'
                  aria-label={earningsRequirement.tooltip}>
                  <Icon name='icon-regular-circle-i' size='Small' aria-hidden />
                </span>
              </TooltipTrigger>
            </Tooltip>
          </div>
        </section>
      )}
      {currentCreator == null ? (
        <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
          {tPendingTranslation(
            'None of your accounts or groups meet the eligibility requirements',
            'Error shown when none of the user or group accounts available as a license owner meet the license eligibility requirements.',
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
            variant='text'
            color='secondary'
            onClick={onCancel}
            data-testid='apply-to-license-step-cancel'>
            {translate('Action.Cancel')}
          </Button>
          <Button
            variant='contained'
            onClick={onClickNext}
            disabled={currentCreator == null}
            data-testid='apply-to-license-step-next'>
            {translate('Action.Next')}
          </Button>
        </Flex>
      </Grid>
    </div>
  );
};

export default SelectApplyAsStep;
