'use memo';

import type { SelectionCallback } from '@rbx/analytics-ui';
import { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import { useStableCallback } from '@rbx/react-utilities';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';

type OnSelectCustomDateRange = (startDate: Date, endDate: Date) => void;

/**
 * Returns a selection callback whose identity never changes; it reads the latest committed
 * handlers when called. `onChangeDateRangeParams` (from `PageConfigAwareDateRangeProvider`)
 * changes on every route or query param change, and charts pass this callback into their
 * Highcharts options, so a changing identity would rebuild those options and call
 * `chart.update` on every chart. Callers don't need to memoize `onSelectCustomDateRange`.
 */
const useOnSelectChartRegion = (
  onSelectCustomDateRange?: OnSelectCustomDateRange,
): SelectionCallback<number> => {
  const { onChangeDateRangeParams } = useAnalyticsCurrentDateRangeBundle();
  return useStableCallback(({ minX, maxX }: { minX: number; maxX: number }) => {
    const min = new Date(minX);
    const max = new Date(maxX);

    if (Number.isFinite(min.getTime()) && Number.isFinite(max.getTime())) {
      if (onSelectCustomDateRange) {
        onSelectCustomDateRange(min, max);
        return;
      }
      onChangeDateRangeParams(min, max, RAQIV2DateRangeType.Custom);
    }
  });
};

export default useOnSelectChartRegion;
