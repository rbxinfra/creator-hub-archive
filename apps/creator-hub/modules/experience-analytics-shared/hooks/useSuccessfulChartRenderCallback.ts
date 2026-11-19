import { useCallback, useInsertionEffect, useRef } from 'react';
import { isSuccessfulChartRender } from './useChartLoadTelemetry';
import type { ChartLoadTelemetryBundle, ChartRenderStatus } from './useChartLoadTelemetry';

// Request identity/version changes while pending cannot complete a render. Keep the handler
// stable until readiness changes; the request effect still tracks every pending attempt.
const ignorePendingChartRender = () => {};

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

  // Render again when a ready attempt changes, even if cached series are unchanged.
  const onSuccessfulChartRender = useCallback(() => {
    const currentStatus = statusRef.current;
    if (
      currentStatus.requestIdentity !== requestIdentity ||
      currentStatus.requestVersion !== requestVersion
    ) {
      return;
    }
    telemetryBundle.completeChartRender(currentStatus, target);
  }, [requestIdentity, requestVersion, target, telemetryBundle]);
  return isRenderReady ? onSuccessfulChartRender : ignorePendingChartRender;
};

export default useSuccessfulChartRenderCallback;
