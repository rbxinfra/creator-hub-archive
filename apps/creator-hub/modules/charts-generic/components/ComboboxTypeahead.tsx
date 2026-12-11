import type { FC } from 'react';
import {
  AnalyticsComboboxTypeahead,
  COMBOBOX_TYPEAHEAD_LISTBOX_ATTR,
  ComboboxTypeaheadCheckSpacer as CoreComboboxTypeaheadCheckSpacer,
  ComboboxTypeaheadOption as CoreComboboxTypeaheadOption,
  isComboboxTypeaheadListboxTarget,
  isOpenComboboxTypeaheadTarget,
  type AnalyticsComboboxTypeaheadProps,
  type ComboboxTypeaheadOptionProps,
  type ComboboxTypeaheadRenderProps,
} from '@rbx/creator-analytics/core';

export type ComboboxTypeaheadProps = AnalyticsComboboxTypeaheadProps;

export const ComboboxTypeaheadCheckSpacer = () => <CoreComboboxTypeaheadCheckSpacer />;

export const ComboboxTypeaheadOption: FC<ComboboxTypeaheadOptionProps> = (props) => (
  <CoreComboboxTypeaheadOption {...props} />
);

const ComboboxTypeahead: FC<ComboboxTypeaheadProps> = (props) => (
  <AnalyticsComboboxTypeahead {...props} />
);

export {
  COMBOBOX_TYPEAHEAD_LISTBOX_ATTR,
  isComboboxTypeaheadListboxTarget,
  isOpenComboboxTypeaheadTarget,
  type ComboboxTypeaheadOptionProps,
  type ComboboxTypeaheadRenderProps,
};

export default ComboboxTypeahead;
