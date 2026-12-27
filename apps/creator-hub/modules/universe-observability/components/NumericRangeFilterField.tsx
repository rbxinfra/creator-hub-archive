import type { FieldPathByValue, FieldValues, Control } from 'react-hook-form';
import { useController } from 'react-hook-form';
import type { FormattedText } from '@modules/analytics-translations/types';
import {
  NumericRangeField,
  type NumericRangeMaxDecimalPlaces,
} from '@modules/charts-generic/components/NumericRangeField';
import {
  EMPTY_SESSION_FILTER_NUMERIC_RANGE,
  type SessionFilterNumericRange,
} from '../types/filterSchemaHelpers';

export type NumericRangeFilterFieldProps<TFieldValues extends FieldValues> = {
  readonly control: Control<TFieldValues>;
  readonly label: FormattedText;
  readonly maxPlaceholder: string;
  readonly minPlaceholder: string;
  readonly error?: string;
  readonly maxDecimalPlaces?: NumericRangeMaxDecimalPlaces;
  readonly name: FieldPathByValue<TFieldValues, SessionFilterNumericRange | undefined>;
  readonly unitSuffix?: string;
};

const NumericRangeFilterField = <TFieldValues extends FieldValues>({
  control,
  error,
  label,
  maxDecimalPlaces,
  maxPlaceholder,
  minPlaceholder,
  name,
  unitSuffix,
}: NumericRangeFilterFieldProps<TFieldValues>) => {
  const {
    field: { onChange, value: rangeValue },
  } = useController({ control, name });

  return (
    <NumericRangeField
      size='Small'
      label={label}
      minPlaceholder={minPlaceholder}
      maxPlaceholder={maxPlaceholder}
      unitSuffix={unitSuffix}
      maxDecimalPlaces={maxDecimalPlaces}
      error={error}
      value={rangeValue ?? EMPTY_SESSION_FILTER_NUMERIC_RANGE}
      onChange={onChange}
    />
  );
};

export default NumericRangeFilterField;
