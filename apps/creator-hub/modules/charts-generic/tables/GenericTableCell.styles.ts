import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { TTableCellProps } from '@rbx/foundation-ui';
import type { TableColumnConfig } from './types/GenericColumnType';

export const CompactTableQuery = '(max-width: 600.95px)';
export const ScrollableTableQuery = '(min-width: 601px) and (max-width: 1520.95px)';

const getServerSnapshot = () => false;

export const useTableMediaQuery = (query: string) => {
  const media = useMemo(
    () => (typeof window === 'undefined' ? undefined : window.matchMedia?.(query)),
    [query],
  );
  const subscribe = useCallback(
    (onChange: () => void) => {
      media?.addEventListener('change', onChange);
      return () => media?.removeEventListener('change', onChange);
    },
    [media],
  );
  const getSnapshot = useCallback(() => media?.matches ?? false, [media]);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
};

export type TableCellAlignment = TableColumnConfig<string>['columnAlignment'];

export const foundationCellAlignment = (align: TableCellAlignment): TTableCellProps['align'] => {
  if (align === 'right') {
    return 'end';
  }
  if (align === 'center') {
    return 'center';
  }
  return 'start';
};
