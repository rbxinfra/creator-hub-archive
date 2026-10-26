import { memo } from 'react';
import { Checkbox } from '@rbx/foundation-ui';
import {
  useHeaderSelection,
  useItemSelection,
  useSelectionActions,
} from '@modules/monetization-shared/table-selection/hooks';
import type { FreeTrialPass } from '../types';

type HeaderProps = { 'aria-label': string };

export const FreeTrialsTableHeaderCheckbox = memo((props: HeaderProps) => {
  const { checked, indeterminate, disabled } = useHeaderSelection();
  const actions = useSelectionActions<number, FreeTrialPass>();

  return (
    <Checkbox
      placement='Start'
      color='secondary'
      aria-label={props['aria-label']}
      isChecked={indeterminate ? 'indeterminate' : checked}
      isDisabled={disabled}
      size='Medium'
      onCheckedChange={(isChecked) => actions.toggleBulk(indeterminate ? false : !!isChecked)}
    />
  );
});
FreeTrialsTableHeaderCheckbox.displayName = 'FreeTrialsTableHeaderCheckbox';

type RowProps = { pass: FreeTrialPass; 'aria-label': string };

export const FreeTrialsTableRowCheckbox = memo(({ pass, ...props }: RowProps) => {
  const { checked, disabled } = useItemSelection(pass);
  const actions = useSelectionActions<number, FreeTrialPass>();

  return (
    <Checkbox
      placement='Start'
      color='secondary'
      aria-label={props['aria-label']}
      isChecked={checked}
      isDisabled={disabled}
      size='Medium'
      onCheckedChange={(isChecked) => actions.toggleItem(pass, !!isChecked)}
    />
  );
});
FreeTrialsTableRowCheckbox.displayName = 'FreeTrialsTableRowCheckbox';
