import { isWalletTranslationKey } from '../types/formSchema';
import type { FormField, FormSchema, TranslationDescriptor } from '../types/formSchema';

export type SchemaValidationError = {
  path: string;
  message: string;
};

export type SchemaValidationResult =
  | { valid: true; schema: FormSchema }
  | { valid: false; errors: SchemaValidationError[] };

const hasNoSchemaErrors = (value: unknown, errors: SchemaValidationError[]): value is FormSchema =>
  errors.length === 0;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const validateTranslation = (
  value: unknown,
  path: string,
  errors: SchemaValidationError[],
): value is TranslationDescriptor => {
  if (!isRecord(value)) {
    errors.push({ path, message: 'Expected a translation descriptor' });
    return false;
  }
  for (const property of ['source', 'key', 'description'] as const) {
    if (typeof value[property] !== 'string' || value[property].length === 0) {
      errors.push({ path: `${path}.${property}`, message: 'Expected a non-empty string' });
    }
  }
  if (typeof value.key === 'string' && value.key.length > 60) {
    errors.push({
      path: `${path}.key`,
      message: 'Wallet translation keys must be 60 chars or fewer',
    });
  } else if (typeof value.key === 'string' && !isWalletTranslationKey(value.key)) {
    errors.push({
      path: `${path}.key`,
      message: `Unknown Wallet translation key "${value.key}"`,
    });
  }
  return errors.every((error) => !error.path.startsWith(path));
};

const validateFields = (
  fields: unknown,
  path: string,
  errors: SchemaValidationError[],
  ids: Set<string>,
): fields is FormField[] => {
  if (!Array.isArray(fields)) {
    errors.push({ path, message: 'Expected an array' });
    return false;
  }
  fields.forEach((value, index) => {
    const fieldPath = `${path}[${index}]`;
    if (!isRecord(value) || typeof value.type !== 'string') {
      errors.push({ path: fieldPath, message: 'Expected a field with a type' });
      return;
    }
    if (value.type === 'div' || value.type === 'list') {
      validateFields(value.children, `${fieldPath}.children`, errors, ids);
      if (value.type === 'div' && !['Column', 'Row', 'Actions'].includes(String(value.layout))) {
        errors.push({ path: `${fieldPath}.layout`, message: 'Unknown layout' });
      }
      return;
    }
    if (value.type === 'text') {
      validateTranslation(value.text, `${fieldPath}.text`, errors);
      if (!['Heading', 'Body', 'Label'].includes(String(value.variant))) {
        errors.push({ path: `${fieldPath}.variant`, message: 'Unknown text variant' });
      }
      return;
    }
    if (value.type === 'dateInput' || value.type === 'listItemVerify') {
      if (typeof value.id !== 'string' || value.id.length === 0) {
        errors.push({ path: `${fieldPath}.id`, message: 'Expected a non-empty id' });
      } else if (ids.has(value.id)) {
        errors.push({ path: `${fieldPath}.id`, message: `Duplicate id "${value.id}"` });
      } else {
        ids.add(value.id);
      }
      validateTranslation(value.label ?? value.title, `${fieldPath}.label`, errors);
      if (value.type === 'dateInput') {
        validateTranslation(value.placeholder, `${fieldPath}.placeholder`, errors);
      } else {
        validateTranslation(value.description, `${fieldPath}.description`, errors);
        validateTranslation(value.buttonText, `${fieldPath}.buttonText`, errors);
        validateTranslation(value.completedText, `${fieldPath}.completedText`, errors);
      }
      return;
    }
    if (value.type === 'spacer') {
      if (!['Small', 'Medium', 'Large', 'XLarge'].includes(String(value.size))) {
        errors.push({ path: `${fieldPath}.size`, message: 'Unknown spacer size' });
      }
      return;
    }
    if (value.type === 'onboardingPreparationScreen') {
      return;
    }
    if (value.type !== 'divider') {
      errors.push({ path: `${fieldPath}.type`, message: `Unknown field type "${value.type}"` });
    }
  });
  return true;
};

export const validateFormSchema = (value: unknown): SchemaValidationResult => {
  const errors: SchemaValidationError[] = [];
  if (!isRecord(value) || !isRecord(value.creatorHubOnboardingFlow)) {
    return { valid: false, errors: [{ path: 'root', message: 'Missing onboarding flow' }] };
  }
  const flow = value.creatorHubOnboardingFlow;
  if (flow.version !== 1) {
    errors.push({
      path: 'creatorHubOnboardingFlow.version',
      message: 'Unsupported schema version',
    });
  }
  if (!Array.isArray(flow.steps) || flow.steps.length === 0) {
    errors.push({ path: 'creatorHubOnboardingFlow.steps', message: 'Expected at least one step' });
  } else {
    const ids = new Set<string>();
    const stepKeys = new Set<string>();
    flow.steps.forEach((step, index) => {
      const path = `creatorHubOnboardingFlow.steps[${index}]`;
      if (!isRecord(step)) {
        errors.push({ path, message: 'Expected a step' });
        return;
      }
      if (
        typeof step.stepKey !== 'string' ||
        step.stepKey.length === 0 ||
        stepKeys.has(step.stepKey)
      ) {
        errors.push({ path: `${path}.stepKey`, message: 'Expected a unique step key' });
      } else {
        stepKeys.add(step.stepKey);
      }
      validateTranslation(step.stepLabel, `${path}.stepLabel`, errors);
      validateFields(step.fields, `${path}.fields`, errors, ids);
    });
  }
  if (hasNoSchemaErrors(value, errors)) {
    return { valid: true, schema: value };
  }
  return { valid: false, errors };
};

export default validateFormSchema;
