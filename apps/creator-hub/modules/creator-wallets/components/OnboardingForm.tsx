import type { ComponentProps } from 'react';
import { useCallback, useEffect, useMemo } from 'react';
import { captureException } from '@sentry/nextjs';
import { Button, Divider, ProgressCircle } from '@rbx/foundation-ui';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import {
  CreatorWalletsOnboardingProvider,
  useCreatorWalletsOnboarding,
} from '../context/CreatorWalletsOnboardingContext';
import { useWalletTranslation } from '../hooks/useWalletTranslation';
import type { FormValues, TranslationDescriptor } from '../types/formSchema';
import validateFormSchema from '../utils/jsonValidator';
import FormRenderer from './FormRenderer';

const Copy: Record<string, TranslationDescriptor> = {
  Continue: {
    source: 'Continue',
    key: 'Action.ContinueOnboarding',
    description: 'Button that advances wallet onboarding.',
  },
  Previous: {
    source: 'Previous',
    key: 'Action.PreviousOnboarding',
    description: 'Button that returns to the previous onboarding step.',
  },
  Exit: {
    source: 'Exit',
    key: 'Action.ExitOnboarding',
    description: 'Button that exits wallet onboarding.',
  },
  Submit: {
    source: 'Submit',
    key: 'Action.SubmitOnboarding',
    description: 'Button that submits wallet onboarding.',
  },
  Loading: {
    source: 'Loading wallet onboarding',
    key: 'Label.OnboardingLoading',
    description: 'Accessible label while wallet onboarding translations load.',
  },
};

const reloadPage = () => window.location.reload();

export interface OnboardingFormProps {
  schema: unknown;
  skipStepKeys?: readonly string[];
  onSaveAndExit?: () => void;
  onSubmit: (values: FormValues) => void | Promise<void>;
}

const OnboardingFormContent = ({
  onSaveAndExit,
  onSubmit,
}: Pick<OnboardingFormProps, 'onSaveAndExit' | 'onSubmit'>) => {
  const {
    currentStep,
    isFirstStep,
    isLastStep,
    visibleValues,
    form,
    goToNextStep,
    goToPreviousStep,
  } = useCreatorWalletsOnboarding();
  const { ready, translateDescriptor } = useWalletTranslation();
  const { handleSubmit: submitForm } = form;
  const handleValidSubmit = useCallback(() => onSubmit(visibleValues), [onSubmit, visibleValues]);
  const handleSaveAndExit = useCallback(() => {
    onSaveAndExit?.();
  }, [onSaveAndExit]);
  const handleSubmit = useCallback<NonNullable<ComponentProps<'form'>['onSubmit']>>(
    (event) => {
      if (isLastStep) {
        void submitForm(handleValidSubmit)(event);
      } else {
        event.preventDefault();
        void goToNextStep();
      }
    },
    [goToNextStep, handleValidSubmit, isLastStep, submitForm],
  );

  if (!ready) {
    return (
      <div className='flex justify-center padding-large'>
        <ProgressCircle
          variant='Indeterminate'
          size='Large'
          ariaLabel={translateDescriptor(Copy.Loading)}
        />
      </div>
    );
  }

  return (
    <div className='flex justify-center width-full'>
      <form className='flex flex-col max-width-[560px] width-full' onSubmit={handleSubmit}>
        <FormRenderer fields={currentStep.fields} />
        <Divider orientation='horizontal' variant='Standard' />
        <div className='height-[48px]' aria-hidden />
        <div className='flex items-center justify-between'>
          <Button
            className='min-width-[120px]'
            type='button'
            variant='Standard'
            size='Large'
            onClick={isFirstStep ? handleSaveAndExit : goToPreviousStep}>
            {translateDescriptor(isFirstStep ? Copy.Exit : Copy.Previous)}
          </Button>
          <div className='flex gap-medium'>
            <Button
              className='min-width-[120px]'
              type='submit'
              variant='Emphasis'
              size='Large'
              isLoading={form.formState.isSubmitting}
              isDisabled={form.formState.isSubmitting}>
              {translateDescriptor(isLastStep ? Copy.Submit : Copy.Continue)}
            </Button>
            {!isFirstStep && (
              <Button
                className='min-width-[120px]'
                type='button'
                variant='Standard'
                size='Large'
                onClick={handleSaveAndExit}>
                {translateDescriptor(Copy.Exit)}
              </Button>
            )}
          </div>
        </div>
        <div className='height-[24px]' aria-hidden />
      </form>
    </div>
  );
};

export const OnboardingForm = ({
  schema,
  skipStepKeys,
  onSaveAndExit,
  onSubmit,
}: OnboardingFormProps) => {
  const validation = useMemo(() => validateFormSchema(schema), [schema]);
  const hasVisibleStep =
    validation.valid &&
    validation.schema.creatorHubOnboardingFlow.steps.some(
      (step) => !skipStepKeys?.includes(step.stepKey),
    );
  const invalidPaths = useMemo(
    () =>
      validation.valid
        ? ['creatorHubOnboardingFlow.steps']
        : validation.errors.map((error) => error.path),
    [validation],
  );
  useEffect(() => {
    if (!validation.valid || !hasVisibleStep) {
      captureException(
        new Error(`Invalid wallet onboarding schema at: ${invalidPaths.join(', ')}`),
      );
    }
  }, [hasVisibleStep, invalidPaths, validation.valid]);
  if (!validation.valid || !hasVisibleStep) {
    return <LoadError onReload={reloadPage} />;
  }
  return (
    <CreatorWalletsOnboardingProvider schema={validation.schema} skipStepKeys={skipStepKeys}>
      <OnboardingFormContent onSaveAndExit={onSaveAndExit} onSubmit={onSubmit} />
    </CreatorWalletsOnboardingProvider>
  );
};

export default withNamespaceSwitchedTranslation(OnboardingForm, [TranslationNamespace.Wallet]);
