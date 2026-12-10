import type { FunctionComponent, ReactNode } from 'react';
import React from 'react';
import { Grid, Typography } from '@rbx/ui';
import { PageLoading } from '@modules/miscellaneous/components';
import {
  eagerGridRowCount,
  gridGapThemeValue,
  gridGapThemeValueCompact,
  imgSize,
  numberOfColumnsCompact,
  wideImgSize,
} from '../constants/commonConstants';
import useNumberOfColumns from '../hooks/useNumberOfColumns';
import type { ItemDetails } from '../interfaces/ItemDetails';
import ItemGridItem from './ItemGridItem';
import useItemGridStyles from './Items.styles';

export interface ItemGridProps<T> {
  data: T[];
  getItemKey: (item: T) => number | string;
  GridItemComponent: FunctionComponent<React.PropsWithChildren<ItemDetails<T>>>;
  removeItemAtIndex: (index: number) => void;
  updateItemAtIndex: (index: number, item: T) => void;
  isLoading: boolean;
  emptyMessage: ReactNode;
  useWideIcons?: boolean;
  toggleEnableItem?: (item: T, enable: boolean) => void;
}

function ItemGrid<T>({
  data,
  getItemKey,
  GridItemComponent,
  removeItemAtIndex,
  updateItemAtIndex,
  isLoading,
  emptyMessage,
  useWideIcons,
  toggleEnableItem,
}: ItemGridProps<T>) {
  const {
    classes: { itemGrid, itemGridContent },
  } = useItemGridStyles({ useWideIcons: useWideIcons ?? false });

  // Estimate which cards should load their thumbnails eagerly using the same math as the pager.
  const numColumns = useNumberOfColumns(
    useWideIcons ? wideImgSize : imgSize,
    numberOfColumnsCompact,
    gridGapThemeValue,
    gridGapThemeValueCompact,
  );
  const eagerItemCount = numColumns * eagerGridRowCount;

  if (isLoading && data.length === 0) {
    return <PageLoading />;
  }

  if (data.length === 0) {
    if (typeof emptyMessage === 'string') {
      return (
        <Grid
          className={itemGridContent}
          item
          container
          justifyContent='center'
          alignItems='center'>
          <Typography color='secondary' align='center'>
            {emptyMessage}
          </Typography>
        </Grid>
      );
    }
    return emptyMessage;
  }

  return (
    <Grid container className={itemGrid}>
      {data.map((item, index) => (
        <ItemGridItem
          key={getItemKey(item)}
          item={item}
          index={index}
          isLoading={isLoading}
          GridItemComponent={GridItemComponent}
          removeItemAtIndex={removeItemAtIndex}
          updateItemAtIndex={updateItemAtIndex}
          toggleEnableItem={toggleEnableItem}
          deferThumbnail={index >= eagerItemCount}
        />
      ))}
    </Grid>
  );
}

export default ItemGrid;
