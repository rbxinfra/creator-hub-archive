import { AnalyticsMultiComboboxTypeahead } from '@rbx/creator-analytics/core';
import type { TTextInputSize } from '@rbx/foundation-ui';
import type { FormattedText } from '@modules/analytics-translations/types';

export type MultiComboboxTypeaheadProps<TOption extends string> = {
  options: readonly TOption[];
  value: readonly TOption[];
  setValue: (value: TOption[]) => void;
  getOptionLabel: (option: TOption) => FormattedText;
  label?: string;
  placeholder: string;
  isLoading?: boolean;
  size?: TTextInputSize;
  className?: string;
  error?: string;
};

const MultiComboboxTypeahead = <TOption extends string>(
  props: MultiComboboxTypeaheadProps<TOption>,
) => <AnalyticsMultiComboboxTypeahead {...props} />;

export default MultiComboboxTypeahead;
