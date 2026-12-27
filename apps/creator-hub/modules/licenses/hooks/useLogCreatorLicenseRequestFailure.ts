import { useCallback, useEffect, useRef } from 'react';
import {
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
} from '@modules/ip/license-manager/utils/logger';
import {
  buildCreatorLicenseRequestFailureParams,
  type CreatorLicenseRequestFailureContext,
} from '../utils/creatorLicenseRequestFailure';

export function useLogCreatorLicenseRequestFailure() {
  const { logEvent } = useLicenseManagerLogger();

  return useCallback(
    (error: unknown, context: CreatorLicenseRequestFailureContext) => {
      logEvent(
        LicenseManagerImpressionEvent.CreatorLicenseRequestFailureImpressionEvent,
        buildCreatorLicenseRequestFailureParams(error, context),
      );
    },
    [logEvent],
  );
}

/**
 * Logs a failure that stays on screen, such as a query error. A repeat render of the same
 * failure does not emit another event. Clearing the error allows the next failure to log.
 */
export function useLogCreatorLicenseRequestFailureOnce(
  error: unknown,
  context: CreatorLicenseRequestFailureContext,
): void {
  const logFailure = useLogCreatorLicenseRequestFailure();
  const lastKeyRef = useRef<string | null>(null);
  const { step, operation, licenseId, creatorId, creatorType, experienceId } = context;

  useEffect(() => {
    if (error == null) {
      lastKeyRef.current = null;
      return;
    }

    const failureContext = {
      step,
      operation,
      licenseId,
      creatorId,
      creatorType,
      experienceId,
    };
    const params = buildCreatorLicenseRequestFailureParams(error, failureContext);
    const key = `${params.step}:${params.operation}:${String(params.errorMessage)}`;
    if (lastKeyRef.current === key) {
      return;
    }

    lastKeyRef.current = key;
    logFailure(error, failureContext);
  }, [creatorId, creatorType, error, experienceId, licenseId, logFailure, operation, step]);
}
