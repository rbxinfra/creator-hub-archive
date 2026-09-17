import type {
  DependsOn,
  FieldMetadata,
  FieldValidator,
  FormValues,
  PrimitiveFormValue,
  ValidationErrorCode,
} from '../types/formSchema';

export const requiredFieldValidator: FieldValidator = (value) =>
  value === null || value === '' || value === false ? 'Required' : true;

export const validateBirthDate = (
  value: PrimitiveFormValue,
  today = new Date(),
): true | ValidationErrorCode => {
  if (!value || typeof value !== 'string') {
    return 'Required';
  }

  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) {
    return 'InvalidDate';
  }

  const [, monthString, dayString, yearString] = match;
  const month = Number(monthString);
  const day = Number(dayString);
  const year = Number(yearString);
  const date = new Date(year, month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day || date.getFullYear() !== year) {
    return 'InvalidDate';
  }

  const eighteenthBirthday = new Date(year + 18, month - 1, day);
  if (eighteenthBirthday > today) {
    return 'Underage';
  }

  const oneHundredthBirthday = new Date(year + 100, month - 1, day);
  return oneHundredthBirthday < today ? 'InvalidAge' : true;
};

export const getValidatorForField = (type: FieldMetadata['type']): FieldValidator =>
  type === 'dateInput' ? validateBirthDate : requiredFieldValidator;

export const isFieldRequired = (
  fieldId: string,
  _formValues: FormValues,
  fieldMetadataById: Record<string, FieldMetadata>,
): boolean => fieldMetadataById[fieldId]?.required ?? false;

export const evaluateDependsOn = (
  dependsOn: DependsOn | null | undefined,
  formValues: FormValues,
): boolean => {
  if (!dependsOn) {
    return true;
  }
  const currentValue = formValues[dependsOn.field];
  if (dependsOn.condition === 'equals') {
    return currentValue === dependsOn.value;
  }
  return currentValue !== dependsOn.value;
};

export const isFieldVisible = (
  fieldId: string,
  formValues: FormValues,
  fieldMetadataById: Record<string, FieldMetadata>,
): boolean => evaluateDependsOn(fieldMetadataById[fieldId]?.dependsOn, formValues);
