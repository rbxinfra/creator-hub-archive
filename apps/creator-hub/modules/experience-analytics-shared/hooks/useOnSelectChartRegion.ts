'use memo';

import { useCallback } from 'react';
import type { SelectionCallback } from '@rbx/analytics-ui';
import { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';

type OnSelectCustomDateRange = (startDate: Date, endDate: Date) => void;

const useOnSelectChartRegion = (
  onSelectCustomDateRange?: OnSelectCustomDateRange,
): SelectionCallback<number> => {
  const { onChangeDateRangeParams } = useAnalyticsCurrentDateRangeBundle();

  return useCallback(
    ({ minX, maxX }: { minX: number; maxX: number }) => {
      const min = new Date(minX);
      const max = new Date(maxX);

      if (Number.isFinite(min.getTime()) && Number.isFinite(max.getTime())) {
        if (onSelectCustomDateRange) {
          onSelectCustomDateRange(min, max);
          return;
        }
        onChangeDateRangeParams(min, max, RAQIV2DateRangeType.Custom);
      }
    },
    [onChangeDateRangeParams, onSelectCustomDateRange],
  );
};

export default useOnSelectChartRegion;
