import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { ComputeFunctionFormError } from '../utils/computeFunctionForm';

const useFormErrorMessage = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  const messages: Record<ComputeFunctionFormError, string> = useMemo(
    () => ({
      [ComputeFunctionFormError.NameRequired]: tPendingTranslation(
        'Enter a name.',
        'Validation error when the compute function name is empty',
        translationKey('Error.NameRequired', TranslationNamespace.ComputeFunctions),
      ),
      [ComputeFunctionFormError.NameTaken]: tPendingTranslation(
        'A compute function with this name already exists in this experience.',
        'Validation error when another compute function in the experience has the same name',
        translationKey('Error.NameTaken', TranslationNamespace.ComputeFunctions),
      ),
      [ComputeFunctionFormError.EntrypointInvalid]: tPendingTranslation(
        'Entrypoint must be a .lua file name, such as main.lua.',
        'Validation error when the entrypoint is not a root-level .lua file name',
        translationKey('Error.EntrypointInvalid', TranslationNamespace.ComputeFunctions),
      ),
      [ComputeFunctionFormError.TriggerTypeRequired]: tPendingTranslation(
        'Select a trigger type.',
        'Validation error when no trigger type is selected',
        translationKey('Error.TriggerTypeRequired', TranslationNamespace.ComputeFunctions),
      ),
      [ComputeFunctionFormError.QueueNameRequired]: tPendingTranslation(
        'Enter a queue name.',
        'Validation error when the trigger queue name is empty',
        translationKey('Error.QueueNameRequired', TranslationNamespace.ComputeFunctions),
      ),
      [ComputeFunctionFormError.QueueNameTooLong]: tPendingTranslation(
        'Queue name must be 128 characters or fewer.',
        'Validation error when the trigger queue name exceeds the maximum length',
        translationKey('Error.QueueNameTooLong', TranslationNamespace.ComputeFunctions),
      ),
      [ComputeFunctionFormError.QueueNameInvalid]: tPendingTranslation(
        "Queue name can only contain letters, numbers, underscores, hyphens, and periods, and can't start with a period.",
        'Validation error when the trigger queue name contains characters Queue Service does not allow',
        translationKey('Error.QueueNameInvalid', TranslationNamespace.ComputeFunctions),
      ),
      [ComputeFunctionFormError.ApiKeySecretNameInvalid]: tPendingTranslation(
        'Secret name must start with a letter and contain only letters, numbers, and underscores, up to 64 characters.',
        'Validation error when the API key secret name is not a valid Secrets Store secret name',
        translationKey('Error.ApiKeySecretNameInvalid', TranslationNamespace.ComputeFunctions),
      ),
      [ComputeFunctionFormError.CodeRequired]: tPendingTranslation(
        'Add code before saving.',
        'Validation error when the compute function code editor is empty',
        translationKey('Error.CodeRequired', TranslationNamespace.ComputeFunctions),
      ),
    }),
    [tPendingTranslation],
  );

  return useCallback(
    (error: ComputeFunctionFormError | undefined): string | undefined =>
      error === undefined ? undefined : messages[error],
    [messages],
  );
};

export default useFormErrorMessage;
