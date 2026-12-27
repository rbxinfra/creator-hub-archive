import { useCallback } from 'react';
import type { ChartSelectionCallbackFunction } from 'highcharts';
import { useStableCallback } from '@rbx/react-utilities';

export type SelectionCallback<X> = ({ minX, maxX }: { minX: X; maxX: X }) => void;

const useOnSelectChartRegion = <X>(
  selectionCallback?: SelectionCallback<X>,
): ChartSelectionCallbackFunction | undefined => {
  const selectRegion = useStableCallback((range: { minX: X; maxX: X }) =>
    selectionCallback?.(range),
  );
  const onSelectChartRegion: ChartSelectionCallbackFunction = useCallback(
    (ev) => {
      let min;
      let max;
      try {
        min = ev.xAxis[0].min;
        max = ev.xAxis[0].max;
      } catch {
        // NOTE(gperkins@20241031): highcharts sometimes (very rarely) fails to provide the x-axis (see DSA-3739)
        // unknown what case causes this; we probably don't need to do anything.
      }

      if (min !== undefined && max !== undefined) {
        // Highcharts supplies numeric axis bounds; the existing generic chart API types them as X.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Preserve the existing selection callback contract.
        selectRegion({ minX: min as X, maxX: max as X });
      }
      // NOTE(shumingxu, 02/07/2024): Return false to prevent default highcharts event
      // See https://api.highcharts.com/highcharts/chart.events.selection
      return false;
    },
    [selectRegion],
  );
  return selectionCallback ? onSelectChartRegion : undefined;
};

export default useOnSelectChartRegion;
