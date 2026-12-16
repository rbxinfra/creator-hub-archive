import type { ParsedUrlQuery } from 'node:querystring';
import type { ComponentType, FunctionComponent, ReactElement } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import NextLink from 'next/link';
import { useRouter } from 'next/router';
import type { TStepperStep, TStepperStepState } from '@rbx/foundation-ui';
import { Button, Card, ProgressCircle, Stepper } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useIpLayoutContext } from '../../../IpAppNavigationLayout';
import IpListingsBreadcrumbs from '../../ipListings/components/IpListingsBreadcrumbs';
import { useIpListingQuery } from '../../ipListings/hooks/ipListings';
import { IP_LISTING_DETAILS_HREF, IP_LISTINGS_HREF } from '../../urls';
import useLicenseOfferingLabels from '../hooks/useLicenseOfferingLabels';
import type { LicenseOfferingDraft, WizardStep, WizardStepProps } from '../licenseOfferingsTypes';
import { WIZARD_STEPS } from '../licenseOfferingsTypes';
import { createEmptyDraft, isWizardStepComplete } from '../utils/licenseOfferingDraft';

const LAST_STEP_INDEX = WIZARD_STEPS.length - 1;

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

const WIZARD_STEP_COMPONENTS = new Map<WizardStep, ComponentType<WizardStepProps>>();

/** The component for a step, or nothing while the wizard has no steps. */
const getStepComponent = (step: WizardStep): ComponentType<WizardStepProps> | undefined =>
  WIZARD_STEP_COMPONENTS.get(step);

const renderWizardStep = (step: WizardStep, props: WizardStepProps): ReactElement | null => {
  const StepComponent = getStepComponent(step);
  return StepComponent === undefined ? null : <StepComponent {...props} />;
};

type LicenseOfferingCreateFormProps = {
  listingId: string;
};

const LicenseOfferingCreateForm: FunctionComponent<LicenseOfferingCreateFormProps> = ({
  listingId,
}) => {
  const translation = useTranslation();
  const { translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const labels = useLicenseOfferingLabels();
  const listingQuery = useIpListingQuery(listingId);

  const [draft, setDraft] = useState(createEmptyDraft);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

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

  const stepperSteps = useMemo<TStepperStep[]>(
    () =>
      WIZARD_STEPS.map((step, index) => ({
        id: step,
        label: labels.steps.get(step) ?? '',
        state: getStepState(index, currentStepIndex, isWizardStepComplete(draft, step)),
      })),
    [currentStepIndex, draft, labels.steps],
  );

  const isLastStep = currentStepIndex >= LAST_STEP_INDEX;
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
        <div className='flex wrap items-center gap-small margin-top-large'>
          {!isLastStep && (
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
