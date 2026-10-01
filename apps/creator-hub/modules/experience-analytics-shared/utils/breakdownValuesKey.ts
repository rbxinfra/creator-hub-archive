import type { Branded } from '@modules/charts-generic/types/Branded';
import { brandString } from '@modules/charts-generic/types/Branded';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';
import compareOptionalBreakdownValue from './compareOptionalBreakdownValue';

export type BreakdownValuesKey = Branded<string, 'BreakdownValuesKey'>;

const compareBreakdownValues = (a: RAQIV2BreakdownValue, b: RAQIV2BreakdownValue): number => {
  const dimensionOrder = compareOptionalBreakdownValue(a.dimension, b.dimension);
  return dimensionOrder || compareOptionalBreakdownValue(a.value, b.value);
};

/** Canonical identity for breakdown tuples; display values are not part of the key. */
export const breakdownValuesKey = (
  breakdownValues: readonly RAQIV2BreakdownValue[],
): BreakdownValuesKey =>
  brandString<BreakdownValuesKey>(
    [...breakdownValues]
      .sort(compareBreakdownValues)
      .map(({ dimension, value }) => JSON.stringify([dimension, value]))
      .join(';'),
  );
