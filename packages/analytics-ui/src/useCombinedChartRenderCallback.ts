import { useCallback } from 'react';
import type { Chart, ChartRenderCallbackFunction } from 'highcharts';

const useCombinedChartRenderCallback = (
  firstCallback: ChartRenderCallbackFunction | undefined,
  secondCallback: (() => void) | undefined,
): ChartRenderCallbackFunction | undefined => {
  // Propagate a new telemetry attempt into chart options so unchanged cached series
  // still render with the new handler. Capturing both callbacks also avoids a stale
  // handler when Highcharts renders before the parent layout effects.
  const combinedCallback = useCallback(
    function combinedChartRenderCallback(this: Chart, event: Event) {
      firstCallback?.call(this, event);
      secondCallback?.();
    },
    [firstCallback, secondCallback],
  );

  return firstCallback !== undefined || secondCallback !== undefined ? combinedCallback : undefined;
};

export default useCombinedChartRenderCallback;
