import {
  ANALYTICS_TRANSLATION_NAMESPACE,
  type DimensionMetadata,
  type TranslationDescriptor,
} from '../types/metadata';

export const DEFAULT_FILTER_GROUP_DESCRIPTOR: TranslationDescriptor = {
  key: 'Label.Metric',
  namespace: ANALYTICS_TRANSLATION_NAMESPACE,
};

export type GroupedFilterCategory<TDimId extends string = string, TKey = TranslationDescriptor> = {
  readonly groupKey: TKey;
  readonly dimensions: TDimId[];
};

export const groupDimensionsByFilterCategory = <
  TDimId extends string = string,
  TKey extends TranslationDescriptor = TranslationDescriptor,
>({
  dimensions,
  resolveFilterGroup,
}: {
  dimensions: readonly TDimId[];
  resolveFilterGroup: (dimension: TDimId) => TKey;
}): Map<string, GroupedFilterCategory<TDimId, TKey>> => {
  const grouped = new Map<string, GroupedFilterCategory<TDimId, TKey>>();

  for (const dimension of dimensions) {
    const groupKey = resolveFilterGroup(dimension);
    const mapKey = `${groupKey.key}::${groupKey.namespace ?? ''}`;
    let entry = grouped.get(mapKey);
    if (!entry) {
      entry = { groupKey, dimensions: [] };
      grouped.set(mapKey, entry);
    }
    entry.dimensions.push(dimension);
  }

  return grouped;
};

export const getDimensionFilterGroupDescriptor = (
  meta: Pick<DimensionMetadata, 'filterGroup'> | undefined,
): TranslationDescriptor => meta?.filterGroup ?? DEFAULT_FILTER_GROUP_DESCRIPTOR;
