import { memo } from 'react';
import { Checkbox } from '@rbx/foundation-ui';
import {
  useHeaderSelection,
  useItemSelection,
  useSelectionActions,
} from '@modules/monetization-shared/table-selection/hooks';
import type { ShopItem } from '../../types';

type HeaderProps = {
  'aria-label': string;
};

export const ExternalEligibilityReportTableHeaderCheckbox = memo((props: HeaderProps) => {
  const { checked, indeterminate, disabled } = useHeaderSelection<string, ShopItem>();
  const actions = useSelectionActions<string, ShopItem>();

  return (
    <Checkbox
      placement='Start'
      color='secondary'
      aria-label={props['aria-label']}
      isChecked={indeterminate ? 'indeterminate' : checked}
      isDisabled={disabled}
      size='Medium'
      onCheckedChange={(isChecked) =>
        disabled ? null : actions.toggleBulk(indeterminate ? false : !!isChecked)
      }
    />
  );
});
ExternalEligibilityReportTableHeaderCheckbox.displayName =
  'ExternalEligibilityReportTableHeaderCheckbox';

type RowProps = {
  item: ShopItem;
  'aria-label': string;
};

export const ExternalEligibilityReportTableRowCheckbox = memo(({ item, ...props }: RowProps) => {
  const { checked, disabled } = useItemSelection<string, ShopItem>(item);
  const actions = useSelectionActions<string, ShopItem>();

  return (
    <Checkbox
      placement='Start'
      color='secondary'
      aria-label={props['aria-label']}
      isChecked={checked}
      isDisabled={disabled}
      size='Medium'
      onCheckedChange={(isChecked) => (disabled ? null : actions.toggleItem(item, !!isChecked))}
    />
  );
});
ExternalEligibilityReportTableRowCheckbox.displayName = 'ExternalEligibilityReportTableRowCheckbox';
