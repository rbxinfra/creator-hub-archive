import type { DimensionMetadata, DimensionValueMetadata } from '../core/types/metadata';
import type { DimensionMetadataInput } from './types';

// 0.1.3 didn't emit axis units. Don't guess for newly introduced bucket IDs.
const V1_DURATION_KINDS: Readonly<
  Partial<Record<string, DimensionMetadata['durationBucketKind']>>
> = { SessionTimeBucket: 'seconds', ServerAgeBucket: 'minuteRange', CohortDay: 'days' };

export function normalizeDimensionMetadata(input: DimensionMetadataInput): DimensionMetadata {
  const durationBucketKind =
    input.durationBucketKind ??
    (input.isDurationBucket && Object.hasOwn(V1_DURATION_KINDS, input.id)
      ? V1_DURATION_KINDS[input.id]
      : undefined);
  if (!input.presetValues && !input.enumOptions && !input.unsupportedFilterValues) {
    return durationBucketKind === input.durationBucketKind
      ? input
      : { ...input, durationBucketKind };
  }

  const { presetValues, enumOptions, unsupportedFilterValues, ...meta } = input;
  const rows = new Map<string, DimensionValueMetadata>();
  // Reserve declaration order before joining facts. An explicit [] means no
  // legacy presets; an enum row outside these declarations is only for returned data.
  for (const declarations of [presetValues ?? enumOptions, meta.values]) {
    for (const row of declarations ?? []) {
      rows.set(row.value, row);
    }
  }
  for (const list of [presetValues, enumOptions, meta.values]) {
    for (const entry of list ?? []) {
      const { value } = entry;
      const previous = rows.get(value);
      const label = entry.label ?? previous?.label;
      const tooltip = entry.tooltip ?? previous?.tooltip;
      rows.set(value, {
        value,
        filterSupported: entry.filterSupported && previous?.filterSupported !== false,
        ...(label && { label }),
        ...(tooltip && { tooltip }),
        ...((!previous || previous.dataOnly || entry.dataOnly) && { dataOnly: true }),
      });
    }
  }
  for (const value of unsupportedFilterValues ?? []) {
    rows.set(value, { ...(rows.get(value) ?? { value, dataOnly: true }), filterSupported: false });
  }
  return { ...meta, ...(durationBucketKind && { durationBucketKind }), values: [...rows.values()] };
}
