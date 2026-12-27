import { isValidQueueResourceName } from '@modules/cloud-services/queue-service/utils/queueConfigForm';
import {
  ApiKeySecretNamePattern,
  ComputeFunctionTriggerTypes,
  EntrypointPattern,
  QueueNameMaxLength,
} from '../constants/computeFunctionConstants';
import type { ComputeFunctionConfig, ComputeFunctionFormValues } from '../types/ComputeFunction';
import { isComputeFunctionEnabled } from './computeFunctionBundle';

export const EmptyComputeFunctionFormValues: ComputeFunctionFormValues = {
  name: '',
  entrypoint: '',
  triggerType: '',
  queueName: '',
  apiKeySecretName: '',
  enabled: true,
};

export enum ComputeFunctionFormError {
  NameRequired = 'NameRequired',
  NameTaken = 'NameTaken',
  EntrypointInvalid = 'EntrypointInvalid',
  TriggerTypeRequired = 'TriggerTypeRequired',
  QueueNameRequired = 'QueueNameRequired',
  QueueNameTooLong = 'QueueNameTooLong',
  QueueNameInvalid = 'QueueNameInvalid',
  ApiKeySecretNameInvalid = 'ApiKeySecretNameInvalid',
  CodeRequired = 'CodeRequired',
}

export type ComputeFunctionFormErrors = Partial<
  Record<keyof ComputeFunctionFormValues | 'code', ComputeFunctionFormError>
>;

export const configToFormValues = (
  name: string,
  config: ComputeFunctionConfig,
): ComputeFunctionFormValues => ({
  name,
  entrypoint: config.entrypoint ?? '',
  triggerType: config.trigger.type,
  queueName: config.trigger.queueName,
  apiKeySecretName: config.apiKeySecretName ?? '',
  enabled: isComputeFunctionEnabled(config),
});

const normalizeName = (name: string) => name.trim().toLocaleLowerCase();

/**
 * Validates the form. `requireName` is false in view mode, where the name
 * is the asset display name and is not edited here. `takenNames` are the experience's
 * other functions; the platform doesn't enforce unique names, so only this form does.
 */
export const validateComputeFunctionForm = (
  values: ComputeFunctionFormValues,
  code: string,
  requireName: boolean,
  takenNames: readonly string[] = [],
): ComputeFunctionFormErrors => {
  const errors: ComputeFunctionFormErrors = {};
  const name = normalizeName(values.name);
  if (requireName && name === '') {
    errors.name = ComputeFunctionFormError.NameRequired;
  } else if (requireName && takenNames.some((taken) => normalizeName(taken) === name)) {
    errors.name = ComputeFunctionFormError.NameTaken;
  }
  const entrypoint = values.entrypoint.trim();
  if (entrypoint !== '' && !EntrypointPattern.test(entrypoint)) {
    errors.entrypoint = ComputeFunctionFormError.EntrypointInvalid;
  }
  if (!ComputeFunctionTriggerTypes.some((type) => type === values.triggerType)) {
    errors.triggerType = ComputeFunctionFormError.TriggerTypeRequired;
  }
  const queueName = values.queueName.trim();
  if (queueName === '') {
    errors.queueName = ComputeFunctionFormError.QueueNameRequired;
  } else if (queueName.length > QueueNameMaxLength) {
    errors.queueName = ComputeFunctionFormError.QueueNameTooLong;
  } else if (!isValidQueueResourceName(queueName)) {
    errors.queueName = ComputeFunctionFormError.QueueNameInvalid;
  }
  const apiKeySecretName = values.apiKeySecretName.trim();
  if (apiKeySecretName !== '' && !ApiKeySecretNamePattern.test(apiKeySecretName)) {
    errors.apiKeySecretName = ComputeFunctionFormError.ApiKeySecretNameInvalid;
  }
  if (code.trim() === '') {
    errors.code = ComputeFunctionFormError.CodeRequired;
  }
  return errors;
};

/** Converts validated form values to `config.json`. Call only when validation passes. */
export const formValuesToConfig = (
  universeId: number,
  values: ComputeFunctionFormValues,
): ComputeFunctionConfig => {
  const entrypoint = values.entrypoint.trim();
  const apiKeySecretName = values.apiKeySecretName.trim();
  const triggerType = ComputeFunctionTriggerTypes.find((type) => type === values.triggerType);
  if (!triggerType) {
    throw new Error('Trigger type is required');
  }
  return {
    universeId,
    ...(entrypoint !== '' ? { entrypoint } : {}),
    trigger: { type: triggerType, queueName: values.queueName.trim() },
    // The processor rejects a null or empty name, so a function without a key omits it.
    ...(apiKeySecretName !== '' ? { apiKeySecretName } : {}),
    enabled: values.enabled,
  };
};

export const hasFormErrors = (errors: ComputeFunctionFormErrors) => Object.keys(errors).length > 0;
