import { useController, useFormContext } from 'react-hook-form';
import { useWalletTranslation } from '../../hooks/useWalletTranslation';
import type {
  DateInputField,
  FormValues,
  TranslationDescriptor,
  ValidationErrorCode,
} from '../../types/formSchema';
import { validateBirthDate } from '../../utils/fieldValidation';
import DateTimeInput from '../DateTimeInput';

const ValidationMessages: Record<ValidationErrorCode, TranslationDescriptor> = {
  Required: {
    source: 'This field is required.',
    key: 'Error.RequiredField',
    description: 'Error shown when a required onboarding field is empty.',
  },
  InvalidDate: {
    source: 'Enter a valid date (MM/DD/YYYY).',
    key: 'Error.InvalidBirthDate',
    description: 'Error shown when a birth date has an invalid format or value.',
  },
  Underage: {
    source: 'You must be at least 18 years old.',
    key: 'Error.CreatorUnderage',
    description: 'Error shown when a creator is too young for wallet onboarding.',
  },
  InvalidAge: {
    source: 'Enter a valid age.',
    key: 'Error.InvalidCreatorAge',
    description: 'Error shown when a birth date implies an invalid age.',
  },
};

const DatePickerCopy = {
  PickerLabel: {
    source: 'Date picker',
    key: 'Label.DatePicker',
    description: 'Accessible label for the wallet onboarding date picker.',
  },
  OpenPicker: {
    source: 'Open date picker',
    key: 'Label.OpenDatePicker',
    description: 'Accessible label for the button that opens the birth date picker.',
  },
  PreviousMonth: {
    source: 'Previous month',
    key: 'Label.PreviousMonth',
    description: 'Accessible label that returns the date picker one month.',
  },
  NextMonth: {
    source: 'Next month',
    key: 'Label.NextMonth',
    description: 'Accessible label that advances the date picker one month.',
  },
} satisfies Record<string, TranslationDescriptor>;

const isValidationErrorCode = (value: string | undefined): value is ValidationErrorCode =>
  value !== undefined && value in ValidationMessages;

interface InputFieldControllerProps {
  field: DateInputField;
}

const InputFieldController = ({ field }: InputFieldControllerProps) => {
  const { control } = useFormContext<FormValues>();
  const { translateDescriptor } = useWalletTranslation();
  const {
    field: controllerField,
    fieldState: { error },
  } = useController({
    control,
    name: field.id,
    rules: {
      validate: (value) => {
        if (!field.required && (value === null || value === '')) {
          return true;
        }
        return validateBirthDate(value);
      },
    },
  });
  const errorCode = isValidationErrorCode(error?.message) ? error.message : undefined;

  return (
    <DateTimeInput
      label={translateDescriptor(field.label)}
      placeholder={translateDescriptor(field.placeholder)}
      size='Medium'
      value={typeof controllerField.value === 'string' ? controllerField.value : ''}
      onChange={controllerField.onChange}
      onBlur={controllerField.onBlur}
      pickerLabels={{
        previousMonth: translateDescriptor(DatePickerCopy.PreviousMonth),
        nextMonth: translateDescriptor(DatePickerCopy.NextMonth),
      }}
      openPickerLabel={translateDescriptor(DatePickerCopy.OpenPicker)}
      pickerAriaLabel={translateDescriptor(DatePickerCopy.PickerLabel)}
      isRequired={field.required}
      helperText={field.helperText ? translateDescriptor(field.helperText) : undefined}
      error={errorCode ? translateDescriptor(ValidationMessages[errorCode]) : undefined}
    />
  );
};

export default InputFieldController;
