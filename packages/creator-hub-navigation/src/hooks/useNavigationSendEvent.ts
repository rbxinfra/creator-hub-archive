import { useCallback, useMemo } from 'react';
import type { TrackerClientRequest } from '../event/eventConstants';
import type { TBuildTarget, TProductKey, TTargetEnvironment } from '../types';
import getNavigationUnifiedLogger from '../utils/getNavigationUnifiedLogger';
import logEventToUnifiedLogger from '../utils/logEventToUnifiedLogger';

/** Binds the shared shell logger to the product that owns the current route tree. */
export default function useNavigationSendEvent(
  currentProduct: TProductKey,
  target: TBuildTarget,
  environment: TTargetEnvironment,
) {
  const unifiedLoggerClient = useMemo(
    () => getNavigationUnifiedLogger(target, environment),
    [environment, target],
  );

  return useCallback(
    (clientRequest: TrackerClientRequest) => {
      logEventToUnifiedLogger(unifiedLoggerClient, currentProduct, clientRequest);
    },
    [currentProduct, unifiedLoggerClient],
  );
}
