import type { FunctionComponent, ReactNode } from 'react';
import React, { memo, useCallback } from 'react';
import type { ItemDetails } from '../interfaces/ItemDetails';

export interface ItemGridItemProps<T> {
  item: T;
  index: number;
  isLoading: boolean;
  GridItemComponent: FunctionComponent<React.PropsWithChildren<ItemDetails<T>>>;
  removeItemAtIndex: (index: number) => void;
  updateItemAtIndex: (index: number, item: T) => void;
  toggleEnableItem?: (item: T, enable: boolean) => void;
  deferThumbnail: boolean;
}

/**
 * Binds one grid slot to its index so the handlers it hands the card keep their identity across
 * renders. Building them in `ItemGrid`'s map allocated three closures per card on every render and
 * re-rendered every card, even when only one item changed.
 */
function ItemGridItem<T>({
  item,
  index,
  isLoading,
  GridItemComponent,
  removeItemAtIndex,
  updateItemAtIndex,
  toggleEnableItem,
  deferThumbnail,
}: ItemGridItemProps<T>) {
  const removeItem = useCallback(() => {
    removeItemAtIndex(index);
  }, [removeItemAtIndex, index]);

  const updateItem = useCallback(
    (updatedItem: T) => {
      updateItemAtIndex(index, updatedItem);
    },
    [updateItemAtIndex, index],
  );

  // Stays defined even when the parent passes no handler: ItemCardContextMenu decides whether to
  // show the enable/disable row on `!!toggleEnableItem`, so narrowing this to undefined would
  // silently drop that menu item.
  const toggleEnable = useCallback(
    (enable: boolean) => {
      toggleEnableItem?.(item, enable);
    },
    [toggleEnableItem, item],
  );

  return (
    <GridItemComponent
      item={item}
      removeItem={removeItem}
      updateItem={updateItem}
      isLoading={isLoading}
      toggleEnableItem={toggleEnable}
      deferThumbnail={deferThumbnail}
    />
  );
}

// A plain function signature lets TypeScript retain the link between an item and its card.
function memoizeComponent<Props extends object>(
  component: (props: Props) => ReactNode,
): (props: Props) => ReactNode {
  return memo(component);
}

export default memoizeComponent(ItemGridItem);
