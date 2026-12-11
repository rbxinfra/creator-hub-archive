import type { FC } from 'react';
import {
  AnalyticsDebouncedTextInput,
  type AnalyticsDebouncedTextInputProps,
} from '@rbx/creator-analytics/core';

export type FoundationDebouncedTextInputProps = Omit<
  AnalyticsDebouncedTextInputProps,
  'commitAfterUnmount'
>;

const FoundationDebouncedTextInput: FC<FoundationDebouncedTextInputProps> = (props) => (
  <AnalyticsDebouncedTextInput commitAfterUnmount {...props} />
);

export default FoundationDebouncedTextInput;
