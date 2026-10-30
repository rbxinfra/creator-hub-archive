import { useCallback, useInsertionEffect, useRef } from 'react';
import { isSuccessfulChartRender } from './useChartLoadTelemetry';
import type { ChartLoadTelemetryBundle, ChartRenderStatus } from './useChartLoadTelemetry';

type SuccessfulChartRenderStatus = Required<
  Pick<ChartRenderStatus, 'hasNoData' | 'isClassificationReady'>
> &
  Omit<ChartRenderStatus, 'hasNoData' | 'isClassificationReady'>;

const useSuccessfulChartRenderCallback = (
  telemetryBundle: ChartLoadTelemetryBundle,
  status: SuccessfulChartRenderStatus,
  target?: string,
): (() => void) => {
  const statusRef = useRef(status);
  const { requestIdentity, requestVersion } = status;
  const isRenderReady = isSuccessfulChartRender(status);

  // Highcharts can render from a descendant layout effect, so refresh the status first.
  useInsertionEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Render again when an attempt changes or becomes ready, even if cached series are unchanged.
  return useCallback(() => {
    const currentStatus = statusRef.current;
    if (
      !isRenderReady ||
      currentStatus.requestIdentity !== requestIdentity ||
      currentStatus.requestVersion !== requestVersion
    ) {
      return;
    }
    telemetryBundle.completeChartRender(currentStatus, target);
  }, [isRenderReady, requestIdentity, requestVersion, target, telemetryBundle]);
};

export default useSuccessfulChartRenderCallback;
