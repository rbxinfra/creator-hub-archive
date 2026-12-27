'use memo';

import { type FC, useCallback, useState } from 'react';
import {
  IconButton,
  Menu,
  MenuItem,
  MenuSeparator,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@rbx/foundation-ui';
import type { DashboardActionAvailability } from '../../../service/CustomDashboardServiceProvider';
import type { CustomDashboardListItem } from '../../../types';
import type { DashboardActionHandlers } from '../hooks/useDashboardActions';
import { useManagePageTranslations } from '../useManagePageTranslations';

/**
 * Per-row overflow menu: Edit, Rename, Duplicate, Delete.
 * Controlled popover so each item can dismiss after firing its handler.
 *
 * Each item maps to the action the server would enforce: Edit and Rename to
 * `canEdit`, Duplicate to `canCreate` (it writes a new dashboard), Delete to
 * `canDelete`. They are independently deniable, so the menu can render with
 * any subset present.
 */
type DashboardRowOverflowMenuProps = {
  readonly dashboard: CustomDashboardListItem;
  readonly actions: DashboardActionAvailability;
  /**
   * Duplicate writes a new dashboard, so it shares the per-universe cap with
   * Create. At the cap the item stays visible but disabled with the reason.
   */
  readonly isDuplicateAtCap?: boolean;
} & Pick<DashboardActionHandlers, 'onEdit' | 'onRename' | 'onDuplicate' | 'onDelete'>;

const DashboardRowOverflowMenu: FC<DashboardRowOverflowMenuProps> = ({
  dashboard,
  actions,
  isDuplicateAtCap = false,
  onEdit,
  onRename,
  onDuplicate,
  onDelete,
}) => {
  const t = useManagePageTranslations();
  const [open, setOpen] = useState(false);
  // Hybrid server rows are read-only until forked; local copies (and
  // non-hybrid API/local modes, where hybridOrigin is unset) keep full actions.
  const isHybridServerRow = dashboard.hybridOrigin === 'server';

  const onEditSelect = useCallback(() => {
    onEdit(dashboard);
    setOpen(false);
  }, [dashboard, onEdit]);
  const onRenameSelect = useCallback(() => {
    onRename(dashboard);
    setOpen(false);
  }, [dashboard, onRename]);
  const onDuplicateSelect = useCallback(() => {
    if (isDuplicateAtCap) {
      return;
    }
    onDuplicate(dashboard);
    setOpen(false);
  }, [dashboard, isDuplicateAtCap, onDuplicate]);
  const onDeleteSelect = useCallback(() => {
    onDelete(dashboard);
    setOpen(false);
  }, [dashboard, onDelete]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <IconButton
          variant='Standard'
          size='Small'
          ariaLabel={t.rowOverflowMenuLabel}
          icon='icon-regular-three-dots-vertical'
        />
      </PopoverTrigger>
      <PopoverContent ariaLabel={t.rowOverflowMenuLabel} align='end'>
        <Menu size='Medium'>
          {actions.canEdit ? (
            <MenuItem
              value='edit'
              title={isHybridServerRow ? t.rowMenuEditAsLocalCopy : t.rowMenuEdit}
              onSelect={onEditSelect}
            />
          ) : null}
          {isHybridServerRow ? null : (
            <>
              {actions.canEdit ? (
                <MenuItem value='rename' title={t.rowMenuRename} onSelect={onRenameSelect} />
              ) : null}
              {actions.canCreate ? (
                <MenuItem
                  value='duplicate'
                  title={t.rowMenuDuplicate}
                  description={isDuplicateAtCap ? t.rowMenuDuplicateAtCapDescription : undefined}
                  disabled={isDuplicateAtCap}
                  onSelect={onDuplicateSelect}
                />
              ) : null}
              {actions.canDelete ? (
                <>
                  <MenuSeparator />
                  <MenuItem
                    value='delete'
                    title={t.rowMenuDelete}
                    onSelect={onDeleteSelect}
                    className='content-system-alert'
                  />
                </>
              ) : null}
            </>
          )}
        </Menu>
      </PopoverContent>
    </Popover>
  );
};

export default DashboardRowOverflowMenu;
