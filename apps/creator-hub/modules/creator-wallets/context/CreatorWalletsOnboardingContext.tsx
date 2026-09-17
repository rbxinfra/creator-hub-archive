import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { FormProvider, useForm, useWatch, type UseFormReturn } from 'react-hook-form';
import type { FormSchema, FormStep, FormValues } from '../types/formSchema';
import { isFieldVisible } from '../utils/fieldValidation';
import {
  buildFieldIdsByStep,
  buildFieldMetadata,
  buildFieldMetadataById,
  buildInitialFormValues,
} from '../utils/schemaParser';

export interface CreatorWalletsOnboardingContextValue {
  schema: FormSchema;
  currentStep: FormStep;
  activeStep: number;
  totalSteps: number;
  isFirstStep: boolean;
  isLastStep: boolean;
  visibleValues: FormValues;
  form: UseFormReturn<FormValues>;
  goToNextStep: () => Promise<boolean>;
  goToPreviousStep: () => void;
}

const CreatorWalletsOnboardingContext = createContext<CreatorWalletsOnboardingContextValue | null>(
  null,
);

interface CreatorWalletsOnboardingProviderProps {
  children: ReactNode;
  schema: FormSchema;
  skipStepKeys?: readonly string[];
}

export const CreatorWalletsOnboardingProvider = ({
  children,
  schema,
  skipStepKeys,
}: CreatorWalletsOnboardingProviderProps) => {
  const steps = useMemo(() => {
    const skipped = new Set(skipStepKeys);
    return schema.creatorHubOnboardingFlow.steps.filter((step) => !skipped.has(step.stepKey));
  }, [schema, skipStepKeys]);
  const activeSchema = useMemo<FormSchema>(
    () => ({
      creatorHubOnboardingFlow: {
        ...schema.creatorHubOnboardingFlow,
        steps,
      },
    }),
    [schema, steps],
  );
  const [activeStep, setActiveStep] = useState(0);
  const safeActiveStep = Math.min(activeStep, steps.length - 1);
  const currentStep = steps[safeActiveStep];
  const metadata = useMemo(() => buildFieldMetadata(activeSchema), [activeSchema]);
  const metadataById = useMemo(() => buildFieldMetadataById(metadata), [metadata]);
  const fieldIdsByStep = useMemo(() => buildFieldIdsByStep(metadata), [metadata]);
  const form = useForm<FormValues>({
    defaultValues: buildInitialFormValues(activeSchema),
    mode: 'onChange',
    shouldUnregister: false,
  });
  const watchedValues = useWatch({ control: form.control });
  const formValues = useMemo(
    () =>
      Object.entries(watchedValues).reduce<FormValues>((values, [fieldId, value]) => {
        if (value !== undefined) {
          values[fieldId] = value;
        }
        return values;
      }, {}),
    [watchedValues],
  );
  const visibleValues = useMemo<FormValues>(
    () =>
      Object.fromEntries(
        Object.entries(formValues).filter(([fieldId]) =>
          isFieldVisible(fieldId, formValues, metadataById),
        ),
      ),
    [formValues, metadataById],
  );
  const goToNextStep = useCallback(async () => {
    const stepFieldIds = fieldIdsByStep[currentStep.stepKey] ?? [];
    const visibleFieldIds = stepFieldIds.filter((fieldId) =>
      isFieldVisible(fieldId, formValues, metadataById),
    );
    const isValid = await form.trigger(visibleFieldIds, { shouldFocus: true });
    if (isValid && safeActiveStep < steps.length - 1) {
      setActiveStep(safeActiveStep + 1);
    }
    return isValid;
  }, [
    currentStep.stepKey,
    fieldIdsByStep,
    form,
    metadataById,
    safeActiveStep,
    steps.length,
    formValues,
  ]);
  const goToPreviousStep = useCallback(() => {
    setActiveStep((step) => Math.max(step - 1, 0));
  }, []);
  const value = useMemo<CreatorWalletsOnboardingContextValue>(
    () => ({
      schema: activeSchema,
      currentStep,
      activeStep: safeActiveStep,
      totalSteps: steps.length,
      isFirstStep: safeActiveStep === 0,
      isLastStep: safeActiveStep === steps.length - 1,
      visibleValues,
      form,
      goToNextStep,
      goToPreviousStep,
    }),
    [
      currentStep,
      form,
      goToNextStep,
      goToPreviousStep,
      safeActiveStep,
      activeSchema,
      steps.length,
      visibleValues,
    ],
  );

  return (
    <CreatorWalletsOnboardingContext.Provider value={value}>
      <FormProvider {...form}>{children}</FormProvider>
    </CreatorWalletsOnboardingContext.Provider>
  );
};

export const useCreatorWalletsOnboarding = (): CreatorWalletsOnboardingContextValue => {
  const context = useContext(CreatorWalletsOnboardingContext);
  if (!context) {
    throw new Error('Creator Wallet onboarding context is unavailable');
  }
  return context;
};
