import { useCallback } from 'react';
import { useStableCallback } from '@rbx/react-utilities';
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
  // Highcharts can render from a descendant layout effect, so this reads the latest committed status.
  const getStatus = useStableCallback(() => status);
  const { requestIdentity, requestVersion } = status;
  const isRenderReady = isSuccessfulChartRender(status);

  // Render again when a ready attempt changes, even if cached series are unchanged.
  const onSuccessfulChartRender = useCallback(() => {
    const currentStatus = getStatus();
    if (
      currentStatus.requestIdentity !== requestIdentity ||
      currentStatus.requestVersion !== requestVersion
    ) {
      return;
    }
    telemetryBundle.completeChartRender(currentStatus, target);
  }, [getStatus, requestIdentity, requestVersion, target, telemetryBundle]);
  return isRenderReady ? onSuccessfulChartRender : ignorePendingChartRender;
};

export default useSuccessfulChartRenderCallback;
