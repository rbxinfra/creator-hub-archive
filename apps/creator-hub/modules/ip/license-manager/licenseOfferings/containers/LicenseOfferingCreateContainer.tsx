import type { ParsedUrlQuery } from 'node:querystring';
import type { ComponentType, FunctionComponent, ReactElement } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import type { TStepperStep, TStepperStepState } from '@rbx/foundation-ui';
import { Alert, Button, Card, ProgressCircle, Stepper } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useIpLayoutContext } from '../../../IpAppNavigationLayout';
import IpListingsBreadcrumbs from '../../ipListings/components/IpListingsBreadcrumbs';
import { useIpListingQuery } from '../../ipListings/hooks/ipListings';
import { IP_LISTING_DETAILS_HREF, IP_LISTINGS_HREF } from '../../urls';
import DetailsStep from '../components/wizard/DetailsStep';
import TermsStep from '../components/wizard/TermsStep';
import { useCreateLicenseOfferingMutation } from '../hooks/useCreateLicenseOfferingMutation';
import useLicenseOfferingLabels from '../hooks/useLicenseOfferingLabels';
import type { LicenseOfferingDraft, WizardStep, WizardStepProps } from '../licenseOfferingsTypes';
import { WIZARD_STEPS } from '../licenseOfferingsTypes';
import {
  createEmptyDraft,
  isDraftComplete,
  isWizardStepComplete,
} from '../utils/licenseOfferingDraft';

const LAST_STEP_INDEX = WIZARD_STEPS.length - 1;

const WIZARD_STEP_COMPONENTS: Record<WizardStep, ComponentType<WizardStepProps>> = {
  details: DetailsStep,
  terms: TermsStep,
};

/** Passed steps show as complete only once their required fields are filled. */
const getStepState = (
  index: number,
  currentStepIndex: number,
  isComplete: boolean,
): TStepperStepState => {
  if (index === currentStepIndex) {
    return 'current';
  }
  return index < currentStepIndex && isComplete ? 'complete' : 'upcoming';
};

const getListingId = (query: ParsedUrlQuery): string | undefined => {
  const { id } = query;
  return typeof id === 'string' ? id : undefined;
};

const renderWizardStep = (step: WizardStep, props: WizardStepProps): ReactElement => {
  const StepComponent = WIZARD_STEP_COMPONENTS[step];
  return <StepComponent {...props} />;
};

type LicenseOfferingCreateFormProps = {
  listingId: string;
};

const LicenseOfferingCreateForm: FunctionComponent<LicenseOfferingCreateFormProps> = ({
  listingId,
}) => {
  const router = useRouter();
  const translation = useTranslation();
  const { translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const labels = useLicenseOfferingLabels();
  const listingQuery = useIpListingQuery(listingId);

  const [draft, setDraft] = useState(createEmptyDraft);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const {
    mutate: createLicenseOffering,
    isPending: isCreatePending,
    isSuccess: isCreateSuccess,
    isError: isCreateError,
  } = useCreateLicenseOfferingMutation();
  const canCreate = isDraftComplete(draft);

  const headingText = translateWithNamespace(
    TranslationNamespace.AgreementsManager,
    'Heading.CreateLicense',
  );
  const progressLabel = tPendingTranslation(
    'Create license offering progress',
    'Accessible label of the wizard progress stepper',
    translationKey('Label.CreateOfferingProgress', TranslationNamespace.Licenses),
  );

  const { setPageTitle } = useIpLayoutContext();
  const listingName = listingQuery.data?.name ?? '';
  useEffect(() => {
    setPageTitle(
      <IpListingsBreadcrumbs
        pages={[
          { href: IP_LISTING_DETAILS_HREF(listingId), title: listingName },
          { title: headingText },
        ]}
      />,
    );
  }, [headingText, listingId, listingName, setPageTitle]);

  const handleDraftChange = useCallback((patch: Partial<LicenseOfferingDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
  }, []);
  const handleBack = useCallback(() => {
    setCurrentStepIndex((index) => Math.max(index - 1, 0));
  }, []);
  const handleContinue = useCallback(() => {
    setCurrentStepIndex((index) => Math.min(index + 1, LAST_STEP_INDEX));
  }, []);
  const handleCreate = useCallback(() => {
    createLicenseOffering(
      { draft, listingId },
      {
        onSuccess: () => {
          void router.push(IP_LISTING_DETAILS_HREF(listingId));
        },
      },
    );
  }, [createLicenseOffering, draft, listingId, router]);

  const stepperSteps = useMemo<TStepperStep[]>(
    () =>
      WIZARD_STEPS.map((step, index) => ({
        id: step,
        label: labels.steps[step],
        state: getStepState(index, currentStepIndex, isWizardStepComplete(draft, step)),
      })),
    [currentStepIndex, draft, labels.steps],
  );

  const isLastStep = currentStepIndex === LAST_STEP_INDEX;
  const currentStep = WIZARD_STEPS[currentStepIndex];

  return (
    <div className='flex flex-col gap-large'>
      <div className='flex flex-col gap-large max-width-[708px]'>
        <div className='flex flex-col gap-xsmall'>
          <h1 className='text-heading-large'>{headingText}</h1>
        </div>
      </div>
      <Stepper
        steps={stepperSteps}
        currentStepIndex={currentStepIndex}
        size='Small'
        borderPosition='Bottom'
        aria-label={progressLabel}
      />
      <div className='flex flex-col gap-large max-width-[708px]'>
        {renderWizardStep(currentStep, { draft, onChange: handleDraftChange })}
        {isCreateError && (
          <Alert hasCloseAffordance={false} severity='Error' variant='Feedback'>
            {tPendingTranslation(
              "The license offering couldn't be created. Try again.",
              'Error shown when the license offering fails to create',
              translationKey('Message.CreateLicenseOfferingError', TranslationNamespace.Licenses),
            )}
          </Alert>
        )}
        <div className='flex wrap items-center gap-small margin-top-large'>
          {isLastStep ? (
            <Button
              isDisabled={!canCreate || isCreatePending || isCreateSuccess}
              isLoading={isCreatePending}
              variant='Emphasis'
              onClick={handleCreate}>
              {translateWithNamespace(TranslationNamespace.Controls, 'Action.Create')}
            </Button>
          ) : (
            <Button variant='Emphasis' onClick={handleContinue}>
              {translateWithNamespace(TranslationNamespace.Controls, 'Action.Continue')}
            </Button>
          )}
          {currentStepIndex > 0 && (
            <Button variant='Standard' onClick={handleBack}>
              {translateWithNamespace(TranslationNamespace.Controls, 'Action.Back')}
            </Button>
          )}
          <Button asChild variant='Utility'>
            <NextLink href={IP_LISTING_DETAILS_HREF(listingId)}>
              {translateWithNamespace(TranslationNamespace.Controls, 'Action.Cancel')}
            </NextLink>
          </Button>
        </div>
      </div>
    </div>
  );
};

const LicenseOfferingCreateContainer: FunctionComponent = () => {
  const router = useRouter();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const listingId = getListingId(router.query);

  if (!router.isReady) {
    return (
      <ProgressCircle
        ariaLabel={tPendingTranslation(
          'Loading license offering',
          'Accessible label while the license offering page loads',
          translationKey('Label.LoadingOfferingWizard', TranslationNamespace.Licenses),
        )}
      />
    );
  }

  if (!listingId) {
    return (
      <Card
        description={tPendingTranslation(
          "This IP listing doesn't exist.",
          'Message shown when the license offering listing id is unknown',
          translationKey('Description.CreateListingNotFound', TranslationNamespace.Licenses),
        )}>
        <Button asChild variant='Standard'>
          <NextLink href={IP_LISTINGS_HREF}>
            {tPendingTranslation(
              'Back to IP listings',
              'Link back to the IP listings list',
              translationKey('Action.ReturnToIpListings', TranslationNamespace.Licenses),
            )}
          </NextLink>
        </Button>
      </Card>
    );
  }

  return <LicenseOfferingCreateForm listingId={listingId} />;
};

export default withTranslation(LicenseOfferingCreateContainer, [
  TranslationNamespace.Licenses,
  TranslationNamespace.Controls,
  TranslationNamespace.AgreementsManager,
]);
