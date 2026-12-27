export const moveTableColumnKey = <TColumnKey>(
  columnKeys: readonly TColumnKey[],
  sourceKey: TColumnKey,
  targetKey: TColumnKey,
): TColumnKey[] | null => {
  const sourceIndex = columnKeys.indexOf(sourceKey);
  const targetIndex = columnKeys.indexOf(targetKey);
  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
    return null;
  }
  const nextKeys = [...columnKeys];
  nextKeys.splice(targetIndex, 0, ...nextKeys.splice(sourceIndex, 1));
  return nextKeys;
};

/**
 * Rearranges the items whose keys appear in `orderedKeys` into that order.
 * Every other item keeps its slot, so fixed columns never move.
 */
export const applyTableColumnOrder = <TItem, TColumnKey>(
  items: readonly TItem[],
  orderedKeys: readonly TColumnKey[],
  getKey: (item: TItem) => TColumnKey,
): TItem[] => {
  const orderedKeySet = new Set(orderedKeys);
  const itemsByKey = new Map(items.map((item) => [getKey(item), item]));
  const orderedItems = orderedKeys.flatMap((key) => {
    const item = itemsByKey.get(key);
    return item === undefined ? [] : [item];
  });
  let nextOrderedItemIndex = 0;
  return items.map((item) => {
    if (!orderedKeySet.has(getKey(item))) {
      return item;
    }
    const orderedItem = orderedItems[nextOrderedItemIndex];
    nextOrderedItemIndex += 1;
    return orderedItem ?? item;
  });
};

export const isSameTableColumnOrder = <TColumnKey>(
  left: readonly TColumnKey[],
  right: readonly TColumnKey[],
): boolean => left.length === right.length && left.every((key, index) => key === right[index]);
