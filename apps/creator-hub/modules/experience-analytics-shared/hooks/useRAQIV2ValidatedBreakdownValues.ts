'use memo';

import { useMemo } from 'react';
import type { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import type { RAQIV2BreakdownValue } from '@modules/clients/analytics';

type TValidatedRAQIV2BreakdownValue<T extends RAQIV2Dimension, TDimValues extends string> = {
  dimension: T;
  value: TDimValues;
  displayValue?: string;
};

const useRAQIV2ValidatedBreakdownValues = <T extends RAQIV2Dimension, TDimValues extends string>(
  dimension: T,
  breakdownValues: RAQIV2BreakdownValue[],
): TValidatedRAQIV2BreakdownValue<T, TDimValues>[] => {
  const validatedBreakdownValues: TValidatedRAQIV2BreakdownValue<T, TDimValues>[] = useMemo(
    () =>
      breakdownValues.filter(
        (value): value is TValidatedRAQIV2BreakdownValue<T, TDimValues> =>
          value.dimension === dimension && value.value !== undefined,
      ),
    [breakdownValues, dimension],
  );

  return validatedBreakdownValues;
};

export default useRAQIV2ValidatedBreakdownValues;
