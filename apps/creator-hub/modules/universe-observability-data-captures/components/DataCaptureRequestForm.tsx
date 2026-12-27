import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import type { TStepperStep } from '@rbx/foundation-ui';
import { Divider, Stepper } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { AnalyticsFormPageLayout } from '@modules/charts-generic/layout/AnalyticsFormPageLayout';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { DataCaptureFormStep } from '../constants/dataCaptureFormConstants';
import {
  useGetPublishedDataCaptureKeys,
  useSaveDataCaptureRequest,
} from '../hooks/useDataCaptureClientRequests';
import useDataCaptureServerErrorMessages from '../hooks/useDataCaptureServerErrorMessages';
import {
  defaultDataCaptureRequestFormValues,
  type DataCaptureRequestFormValues,
} from '../types/dataCaptureRequestFormValues';
import { dataCaptureFormValuesToConfig } from '../utils/dataCaptureConfigMapping';
import {
  isDataCaptureServerErrorField,
  isDefineStepField,
  parseDataCaptureSaveError,
} from '../utils/parseDataCaptureSaveError';
import DataCaptureAddToCodeStep from './DataCaptureAddToCodeStep';
import DataCaptureDefineStep from './DataCaptureDefineStep';
import DataCaptureTargetingStep from './DataCaptureTargetingStep';

export type DataCaptureRequestFormMode = 'create' | 'edit';

export type DataCaptureRequestFormProps = {
  mode: DataCaptureRequestFormMode;
  universeId: number;
  defaultValues?: Partial<DataCaptureRequestFormValues>;
  onCancel: () => void;
  onDone: () => void;
};

const DataCaptureRequestForm: FC<DataCaptureRequestFormProps> = ({
  mode,
  universeId,
  defaultValues,
  onCancel,
  onDone,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [activeStep, setActiveStep] = useState<DataCaptureFormStep>(DataCaptureFormStep.Define);
  const [actionBarContainer, setActionBarContainer] = useState<HTMLDivElement | null>(null);
  const formDefaults = useMemo(
    () => ({
      ...defaultDataCaptureRequestFormValues(),
      ...defaultValues,
    }),
    [defaultValues],
  );
  const formMethods = useForm<DataCaptureRequestFormValues>({
    defaultValues: formDefaults,
  });
  const { clearErrors, getValues, setError } = formMethods;
  const { messageFor, saveFailed } = useDataCaptureServerErrorMessages();
  const { mutate: saveRequest, isPending: isSaving } = useSaveDataCaptureRequest(universeId);
  const publishedKeysQuery = useGetPublishedDataCaptureKeys(universeId, mode === 'create');
  // Edit locks the key, so a published key is only an error while creating one. A read that has
  // not succeeded leaves the set unset and the field accepts the key.
  const publishedKeys =
    mode === 'create' && publishedKeysQuery.isSuccess ? publishedKeysQuery.keys : undefined;

  const steps = useMemo<TStepperStep[]>(
    () => [
      {
        label: tPendingTranslation(
          'Define data capture',
          'Label for the first step of the data capture form, where the capture is defined.',
          translationKey('Label.DataCapture.Step.Define', TranslationNamespace.Analytics),
        ),
        description: tPendingTranslation(
          'Required',
          'Label for a required field.',
          translationKey('Label.Required', TranslationNamespace.Analytics),
        ),
      },
      {
        label: tPendingTranslation(
          'Add targeting',
          'Label for the second step of the data capture form, where targeting filters are added.',
          translationKey('Label.DataCapture.Step.Targeting', TranslationNamespace.Analytics),
        ),
        description: tPendingTranslation(
          'Optional',
          'Label for an optional field.',
          translationKey('Label.Optional', TranslationNamespace.Analytics),
        ),
      },
      {
        label: tPendingTranslation(
          'Add to code',
          'Label for the third step of the data capture form, where a code snippet is shown.',
          translationKey('Label.DataCapture.Step.AddToCode', TranslationNamespace.Analytics),
        ),
        description: tPendingTranslation(
          'Required',
          'Label for a required field.',
          translationKey('Label.Required', TranslationNamespace.Analytics),
        ),
      },
    ],
    [tPendingTranslation],
  );
  const nextLabel = translate(translationKey('Action.Next', TranslationNamespace.Controls));
  const backLabel = translate(translationKey('Action.Back', TranslationNamespace.Controls));
  const cancelLabel = translate(translationKey('Action.Cancel', TranslationNamespace.Controls));
  const copyLabel = translate(translationKey('Action.Copy', TranslationNamespace.Controls));
  const doneLabel = translate(translationKey('Action.Done', TranslationNamespace.Controls));
  const stepperLabel = tPendingTranslation(
    'Data capture steps',
    'Accessible name for the data capture form stepper.',
    translationKey('Label.DataCapture.Stepper', TranslationNamespace.Analytics),
  );

  const goToDefine = useCallback(() => {
    setActiveStep(DataCaptureFormStep.Define);
  }, []);
  const goToTargeting = useCallback(() => {
    setActiveStep(DataCaptureFormStep.Targeting);
  }, []);
  const goToAddToCode = useCallback(() => {
    setActiveStep(DataCaptureFormStep.AddToCode);
  }, []);
  const applySaveError = useCallback(
    (error: unknown, entryKey: string) => {
      const parsed = parseDataCaptureSaveError(error, entryKey);
      const fields = Object.keys(parsed.fieldErrors).filter(isDataCaptureServerErrorField);
      let hasDefineFieldError = false;
      for (const field of fields) {
        const code = parsed.fieldErrors[field];
        if (code === undefined) {
          continue;
        }
        setError(field, { type: 'server', message: messageFor(field, code) });
        if (isDefineStepField(field)) {
          hasDefineFieldError = true;
        }
      }
      if (parsed.hasUnmapped || fields.length === 0) {
        setError('root.serverError', { type: 'server', message: saveFailed });
      }
      if (hasDefineFieldError) {
        goToDefine();
      }
    },
    [goToDefine, messageFor, saveFailed, setError],
  );

  // Saves when the targeting step is done, so the Add to code step only shows a request that exists.
  const save = useCallback(() => {
    const values = getValues();
    const config = dataCaptureFormValuesToConfig(values);
    clearErrors();
    if (config === null) {
      setError('root.serverError', { type: 'server', message: saveFailed });
      return;
    }
    saveRequest(
      { key: values.key, config },
      {
        onSuccess: goToAddToCode,
        onError: (error) => {
          applySaveError(error, values.key);
        },
      },
    );
  }, [applySaveError, clearErrors, getValues, goToAddToCode, saveFailed, saveRequest, setError]);

  return (
    <FormProvider {...formMethods}>
      <form
        className='width-full min-height-[calc(100vh-280px)] flex flex-col'
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
        }}>
        <AnalyticsFormPageLayout>
          <div className='gap-xlarge flex flex-col padding-bottom-xlarge'>
            <Stepper
              steps={steps}
              currentStepIndex={activeStep}
              size='Medium'
              aria-label={stepperLabel}
              className='padding-bottom-large'
            />
            {activeStep === DataCaptureFormStep.Define ? (
              <DataCaptureDefineStep
                isKeyLocked={mode === 'edit'}
                universeId={universeId}
                publishedKeys={publishedKeys}
                actionBarContainer={actionBarContainer}
                nextLabel={nextLabel}
                cancelLabel={cancelLabel}
                onNext={goToTargeting}
                onCancel={onCancel}
              />
            ) : null}
            {activeStep === DataCaptureFormStep.Targeting ? (
              <DataCaptureTargetingStep
                universeId={universeId}
                actionBarContainer={actionBarContainer}
                nextLabel={nextLabel}
                backLabel={backLabel}
                isSaving={isSaving}
                onNext={() => {
                  save();
                }}
                onBack={goToDefine}
              />
            ) : null}
            {activeStep === DataCaptureFormStep.AddToCode ? (
              <DataCaptureAddToCodeStep
                actionBarContainer={actionBarContainer}
                copyLabel={copyLabel}
                doneLabel={doneLabel}
                onDone={onDone}
              />
            ) : null}
          </div>
        </AnalyticsFormPageLayout>
        <div className='width-full margin-top-auto shrink-0 sticky bottom-[0px] [z-index:1] bg-surface-0'>
          <Divider variant='Standard' />
          <div
            ref={setActionBarContainer}
            className='wrap items-center padding-y-large gap-small flex flex-row'
          />
        </div>
      </form>
    </FormProvider>
  );
};

export default withNamespaceSwitchedTranslation(DataCaptureRequestForm, [
  TranslationNamespace.Analytics,
  TranslationNamespace.AnalyticsObservability,
  TranslationNamespace.ServerManagement,
  TranslationNamespace.Controls,
]);
