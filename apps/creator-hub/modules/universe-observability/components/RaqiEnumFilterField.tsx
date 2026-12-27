import { useCallback, useMemo } from 'react';
import type { Control, FieldPathByValue, FieldValues } from 'react-hook-form';
import { useController } from 'react-hook-form';
import ControlledFilterEnumChoice from '@modules/charts-generic/components/ControlledFilterEnumChoice';
import getDimensionRenderer from '@modules/experience-analytics-shared/components/getDimensionRenderer';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import type { EnumType } from '@modules/miscellaneous/utils/enumUtils';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import useObservabilityDimensionOptions, {
  type ObservabilityEnumDimension,
  type ObservabilitySelectOption,
} from '../hooks/useObservabilityDimensionOptions';

const EMPTY_SELECTED_OPTIONS: string[] = [];
const FILTER_OVERFLOW_CLASS_NAME = 'min-width-0';

export type RaqiEnumFilterFieldProps<TFieldValues extends FieldValues, TEnum extends string> = {
  readonly allowedEnum: EnumType<TEnum>;
  readonly allowedValues: readonly TEnum[];
  readonly control: Control<TFieldValues>;
  readonly dimension: ObservabilityEnumDimension;
  readonly multiple: boolean;
  readonly name: FieldPathByValue<TFieldValues, TEnum[] | undefined>;
};

const RaqiEnumFilterField = <TFieldValues extends FieldValues, TEnum extends string>({
  allowedEnum,
  allowedValues,
  control,
  dimension,
  multiple,
  name,
}: RaqiEnumFilterFieldProps<TFieldValues, TEnum>) => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const {
    field: { onChange, value: selectedValues },
  } = useController({ control, name });
  const convertOptions = useCallback(
    (options: readonly ObservabilitySelectOption[]) => {
      const optionsByValue = new Map(options.map((option) => [option.value, option]));
      return allowedValues.flatMap((value) => {
        const option = optionsByValue.get(value);
        return option === undefined ? [] : [option];
      });
    },
    [allowedValues],
  );
  const { label, options: dimensionOptions } = useObservabilityDimensionOptions(
    dimension,
    convertOptions,
  );
  const options = useMemo(() => dimensionOptions.map((option) => option.value), [dimensionOptions]);
  const { getBreakdownValueName } = getDimensionRenderer(dimension);
  const selectedOptions = selectedValues ?? EMPTY_SELECTED_OPTIONS;

  const formatOption = useCallback(
    (option: string) => getBreakdownValueName({ value: option }, translationDependencies),
    [getBreakdownValueName, translationDependencies],
  );

  const handleChange = useCallback(
    (nextValues: string[]) => {
      onChange(nextValues.filter((value): value is TEnum => isValidEnumValue(allowedEnum, value)));
    },
    [allowedEnum, onChange],
  );

  return (
    <ControlledFilterEnumChoice
      className={FILTER_OVERFLOW_CLASS_NAME}
      label={label}
      multiple={multiple}
      selectedOptions={selectedOptions}
      options={options}
      formatOption={formatOption}
      onChange={handleChange}
    />
  );
};

export default RaqiEnumFilterField;
