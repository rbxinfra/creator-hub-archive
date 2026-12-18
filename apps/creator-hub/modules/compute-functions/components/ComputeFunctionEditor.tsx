import type { FC } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ComputeFunctionUploadPendingError } from '../clients/computeFunctionsClient';
import {
  DefaultEntrypoint,
  MaxBundleUncompressedBytes,
} from '../constants/computeFunctionConstants';
import useFormErrorMessage from '../hooks/useFormErrorMessage';
import type { ComputeFunctionBundle, ComputeFunctionFormValues } from '../types/ComputeFunction';
import { getBundleUncompressedSize } from '../utils/computeFunctionBundle';
import type { ComputeFunctionFormErrors } from '../utils/computeFunctionForm';
import {
  formValuesToConfig,
  hasFormErrors,
  validateComputeFunctionForm,
} from '../utils/computeFunctionForm';
import {
  ComputeFunctionUploadRejection,
  getUploadRejection,
} from '../utils/computeFunctionUploadRejection';
import ComputeFunctionCodePane from './ComputeFunctionCodePane';
import ComputeFunctionConfigPane from './ComputeFunctionConfigPane';
import ComputeFunctionStatusChangeDialog from './ComputeFunctionStatusChangeDialog';
import ScriptUploadButton, { ScriptUploadError } from './ScriptUploadButton';

export type ComputeFunctionEditorMode = 'create' | 'edit';

type ComputeFunctionEditorProps = {
  mode: ComputeFunctionEditorMode;
  universeId: number;
  /** Edit mode only. */
  assetId?: number;
  /** Edit mode only. */
  version?: number;
  initialValues: ComputeFunctionFormValues;
  initialCode: string;
  /** Non-entrypoint modules from the existing bundle, preserved on save. */
  modules?: Record<string, string>;
  /** Create mode only. Names of the experience's existing functions, which the new name must not match. */
  takenNames?: readonly string[];
  isSubmitting: boolean;
  onSubmit: (params: { name: string; bundle: ComputeFunctionBundle }) => Promise<void>;
  onCancel?: () => void;
  /** Called when the editor gains or loses unsaved edits, and with `false` on unmount. */
  onDirtyChange?: (isDirty: boolean) => void;
};

enum SubmitError {
  BundleTooLarge = 'BundleTooLarge',
  RequestFailed = 'RequestFailed',
  LimitReached = 'LimitReached',
  UniverseNotEnabled = 'UniverseNotEnabled',
  StillProcessing = 'StillProcessing',
}

type SubmitErrorState = { error: SubmitError; limit?: number };

const NoModules: Record<string, string> = {};
const NoNames: readonly string[] = [];

/**
 * Code and config panes for a compute function. Renders the two panes as siblings
 * so the parent grid controls the layout.
 */
const ComputeFunctionEditor: FC<ComputeFunctionEditorProps> = ({
  mode,
  universeId,
  assetId,
  version,
  initialValues,
  initialCode,
  modules = NoModules,
  takenNames = NoNames,
  isSubmitting,
  onSubmit,
  onCancel,
  onDirtyChange,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const getErrorMessage = useFormErrorMessage();
  const [values, setValues] = useState(initialValues);
  const [code, setCode] = useState(initialCode);
  const [errors, setErrors] = useState<ComputeFunctionFormErrors>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [uploadError, setUploadError] = useState<ScriptUploadError | null>(null);
  const [submitError, setSubmitError] = useState<SubmitErrorState | null>(null);
  const [pendingBundle, setPendingBundle] = useState<ComputeFunctionBundle | null>(null);

  const isCreate = mode === 'create';
  const isDirty =
    code !== initialCode ||
    values.name !== initialValues.name ||
    values.entrypoint !== initialValues.entrypoint ||
    values.triggerType !== initialValues.triggerType ||
    values.queueName !== initialValues.queueName ||
    values.apiKeySecretName !== initialValues.apiKeySecretName ||
    values.enabled !== initialValues.enabled;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  // Re-validate as the user edits, once they have tried to submit.
  const revalidate = useCallback(
    (nextValues: ComputeFunctionFormValues, nextCode: string) => {
      if (hasSubmitted) {
        setErrors(validateComputeFunctionForm(nextValues, nextCode, isCreate, takenNames));
      }
    },
    [hasSubmitted, isCreate, takenNames],
  );

  const handleValuesChange = (nextValues: ComputeFunctionFormValues) => {
    setValues(nextValues);
    revalidate(nextValues, code);
  };

  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    revalidate(values, nextCode);
  };

  const handleUpload = (uploadedCode: string) => {
    setUploadError(null);
    handleCodeChange(uploadedCode);
  };

  const handleReset = () => {
    setValues(initialValues);
    setCode(initialCode);
    setErrors({});
    setHasSubmitted(false);
    setSubmitError(null);
  };

  const submit = async (bundle: ComputeFunctionBundle) => {
    try {
      await onSubmit({ name: values.name.trim(), bundle });
    } catch (error) {
      const rejection = getUploadRejection(error);
      if (error instanceof ComputeFunctionUploadPendingError) {
        setSubmitError({ error: SubmitError.StillProcessing });
      } else if (rejection?.reason === ComputeFunctionUploadRejection.LimitReached) {
        setSubmitError({ error: SubmitError.LimitReached, limit: rejection.limit });
      } else if (rejection?.reason === ComputeFunctionUploadRejection.UniverseNotEnabled) {
        setSubmitError({ error: SubmitError.UniverseNotEnabled });
      } else {
        setSubmitError({ error: SubmitError.RequestFailed });
      }
    }
  };

  const handleSubmit = async () => {
    setHasSubmitted(true);
    setSubmitError(null);
    const nextErrors = validateComputeFunctionForm(values, code, isCreate, takenNames);
    setErrors(nextErrors);
    if (hasFormErrors(nextErrors)) {
      return;
    }
    const bundle: ComputeFunctionBundle = {
      config: formValuesToConfig(universeId, values),
      code,
      modules,
    };
    if (getBundleUncompressedSize(bundle) > MaxBundleUncompressedBytes) {
      setSubmitError({ error: SubmitError.BundleTooLarge });
      return;
    }
    // A save that changes the status starts or stops the function, so confirm it first.
    if (!isCreate && values.enabled !== initialValues.enabled) {
      setPendingBundle(bundle);
      return;
    }
    await submit(bundle);
  };

  const handleConfirmStatusChange = async () => {
    if (pendingBundle) {
      await submit(pendingBundle);
      setPendingBundle(null);
    }
  };

  const uploadErrorMessages: Record<ScriptUploadError, string> = useMemo(
    () => ({
      [ScriptUploadError.InvalidFileType]: tPendingTranslation(
        'Only .lua and .luau files can be uploaded.',
        'Error when the user uploads a script that is not a .lua or .luau file',
        // A new key, not an edit to Error.InvalidScriptFileType: the meaning changed (".luau only"),
        // and editing that key in place would leave stale translations in other locales.
        translationKey(
          'Error.InvalidScriptFileTypeLuaOrLuau',
          TranslationNamespace.ComputeFunctions,
        ),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      ),
      [ScriptUploadError.FileTooLarge]: tPendingTranslation(
        'Script must be 5 MB or smaller.',
        'Error when the uploaded script exceeds the maximum size',
        translationKey('Error.ScriptTooLarge', TranslationNamespace.ComputeFunctions),
      ),
      [ScriptUploadError.ReadFailed]: tPendingTranslation(
        'Could not read the script. Try again.',
        'Error when the browser fails to read the uploaded script file',
        translationKey('Error.ScriptReadFailed', TranslationNamespace.ComputeFunctions),
      ),
    }),
    [tPendingTranslation],
  );

  const getSubmitErrorMessage = useCallback(
    ({ error, limit }: SubmitErrorState): string =>
      ({
        [SubmitError.BundleTooLarge]: tPendingTranslation(
          'Code and configuration must be 5 MB or smaller in total.',
          'Error when the compute function bundle exceeds the maximum size',
          translationKey('Error.BundleTooLarge', TranslationNamespace.ComputeFunctions),
        ),
        [SubmitError.RequestFailed]: isCreate
          ? tPendingTranslation(
              'Could not create the compute function. Try again.',
              'Error when creating a compute function fails',
              translationKey('Error.CreateFailed', TranslationNamespace.ComputeFunctions),
            )
          : tPendingTranslation(
              'Could not save the compute function. Try again.',
              'Error when saving changes to a compute function fails',
              translationKey('Error.SaveFailed', TranslationNamespace.ComputeFunctions),
            ),
        [SubmitError.LimitReached]: tPendingTranslation(
          'You have reached the limit of {limit} compute functions. Disabled functions count toward the limit.',
          'Error when creating a compute function would exceed the per-creator limit',
          translationKey('Error.LimitReached', TranslationNamespace.ComputeFunctions),
          { limit: String(limit ?? '') },
        ),
        [SubmitError.StillProcessing]: isCreate
          ? tPendingTranslation(
              'The compute function is still being created. Check the list in a minute instead of creating it again.',
              'Notice when creating a compute function takes longer than expected; creating it again would make a duplicate',
              translationKey('Error.CreateStillProcessing', TranslationNamespace.ComputeFunctions),
            )
          : tPendingTranslation(
              'Your changes are still saving. Refresh in a minute to see the new version.',
              'Notice when saving a compute function takes longer than expected',
              translationKey('Error.SaveStillProcessing', TranslationNamespace.ComputeFunctions),
            ),
        [SubmitError.UniverseNotEnabled]: tPendingTranslation(
          'This experience is not enabled for compute functions yet.',
          'Error when the experience is not in the compute functions beta',
          translationKey('Error.UniverseNotEnabled', TranslationNamespace.ComputeFunctions),
        ),
      })[error],
    [isCreate, tPendingTranslation],
  );

  const uploadErrorMessage = uploadError ? uploadErrorMessages[uploadError] : undefined;
  const submitErrorMessage = submitError ? getSubmitErrorMessage(submitError) : undefined;
  const fileName = values.entrypoint.trim() || DefaultEntrypoint;

  const submitNotice = submitErrorMessage && (
    <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
      {submitErrorMessage}
    </Alert>
  );

  return (
    <>
      <ComputeFunctionCodePane
        code={code}
        fileName={fileName}
        onChange={handleCodeChange}
        // The bundle is captured when Save is clicked, so later edits would be lost on remount.
        isReadOnly={isSubmitting}
        error={uploadErrorMessage ?? getErrorMessage(errors.code)}
        actions={
          isCreate ? (
            <ScriptUploadButton
              onUpload={handleUpload}
              onError={setUploadError}
              isDisabled={isSubmitting}
            />
          ) : undefined
        }
      />
      <ComputeFunctionConfigPane
        universeId={universeId}
        assetId={assetId}
        version={version}
        values={values}
        errors={errors}
        onChange={handleValuesChange}
        isCreate={isCreate}
        isDisabled={isSubmitting}
        notice={submitNotice}
        actions={
          <>
            {isCreate ? (
              <Button variant='Standard' size='Medium' onClick={onCancel} isDisabled={isSubmitting}>
                {tPendingTranslation(
                  'Cancel',
                  'Button that leaves the create compute function page without saving',
                  translationKey('Action.CancelCreate', TranslationNamespace.ComputeFunctions),
                )}
              </Button>
            ) : (
              <Button
                variant='Standard'
                size='Medium'
                onClick={handleReset}
                isDisabled={isSubmitting || !isDirty}>
                {tPendingTranslation(
                  'Discard changes',
                  'Button that resets unsaved edits to the compute function',
                  translationKey('Action.DiscardChanges', TranslationNamespace.ComputeFunctions),
                )}
              </Button>
            )}
            <Button
              variant='Emphasis'
              size='Medium'
              onClick={handleSubmit}
              isLoading={isSubmitting && pendingBundle === null}
              // A create that's still processing must not be submitted again, or it makes a duplicate.
              isDisabled={
                (!isCreate && !isDirty) ||
                (isCreate && submitError?.error === SubmitError.StillProcessing)
              }>
              {isCreate
                ? tPendingTranslation(
                    'Create',
                    'Button that creates the new compute function',
                    translationKey('Action.Create', TranslationNamespace.ComputeFunctions),
                  )
                : tPendingTranslation(
                    'Save',
                    'Button that saves changes to the compute function',
                    translationKey('Action.Save', TranslationNamespace.ComputeFunctions),
                  )}
            </Button>
          </>
        }
      />
      <ComputeFunctionStatusChangeDialog
        isOpen={pendingBundle !== null}
        isEnabling={values.enabled}
        isSubmitting={isSubmitting}
        onConfirm={() => {
          void handleConfirmStatusChange();
        }}
        onCancel={() => setPendingBundle(null)}
      />
    </>
  );
};

export default ComputeFunctionEditor;
