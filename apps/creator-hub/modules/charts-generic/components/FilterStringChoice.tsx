import type { ReactNode, ReactElement } from 'react';
import { AnalyticsFilterStringChoice } from '@rbx/creator-analytics/core';
import { useTranslation } from '@rbx/intl';
import type { TSelectProps } from '@rbx/ui';
import { Tooltip } from '@rbx/ui';
import type { FormattedText } from '@modules/analytics-translations/types';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export enum BlankHandlingType {
  Value,
  Option,
}

export type BlankHandlingConfig<T> =
  | {
      type: BlankHandlingType.Value;
      value: FormattedText;
    }
  | {
      type: BlankHandlingType.Option;
      option: T;
    };

export type FilterStringChoiceProps<T> = {
  label?: FormattedText;
  isLoading?: boolean;
  multiple?: boolean;
  selectedOptions: T[];
  formatOption: 'literal' | ((option: T) => FormattedText);
  options: T[];
  onChange: (newValue: T[]) => void;
  blankHandling?: BlankHandlingConfig<T>;
  helperText?: ReactNode;
  hasError?: boolean;
  size?: TSelectProps['size'];
  tooltipOnDisabled?: ReactNode;
  className?: string;
  maxSelectedOptions?: number;
  pinnedOptions?: readonly T[];
  truncateValue?: boolean;
  showOptionIdAsDescription?: boolean;
};

const renderLegacyDisabledTooltip = (control: ReactElement, tooltip: ReactNode) => (
  <Tooltip title={tooltip} placement='top' arrow>
    <div className='width-full'>{control}</div>
  </Tooltip>
);

function FilterStringChoice<T extends string>({
  label,
  multiple,
  selectedOptions,
  isLoading,
  options,
  formatOption,
  onChange,
  blankHandling,
  helperText,
  hasError,
  size,
  tooltipOnDisabled,
  className,
  maxSelectedOptions,
  pinnedOptions,
  truncateValue,
  showOptionIdAsDescription,
}: FilterStringChoiceProps<T>) {
  const { translateWithNamespace } = useTranslation();
  return (
    <AnalyticsFilterStringChoice
      label={label}
      ariaLabel={
        label
          ? undefined
          : translateWithNamespace(TranslationNamespace.Analytics, 'Action.FilterBy')
      }
      tooltipOnDisabled={tooltipOnDisabled}
      renderDisabledTooltip={renderLegacyDisabledTooltip}
      multiple={multiple}
      selectedOptions={selectedOptions}
      isLoading={isLoading}
      options={options}
      formatOption={formatOption}
      onChange={onChange}
      blankHandling={blankHandling}
      helperText={typeof helperText === 'string' ? helperText : undefined}
      hasError={hasError}
      size={size === 'small' ? 'Small' : 'Medium'}
      className={className}
      maxSelectedOptions={maxSelectedOptions}
      pinnedOptions={pinnedOptions}
      truncateValue={truncateValue}
      showOptionIdAsDescription={showOptionIdAsDescription}
    />
  );
}

export default FilterStringChoice;
