/* oxlint-disable typescript/no-unsafe-enum-comparison -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import { StatusCodes } from '@rbx/core';
/**
 * This network request manager exists because occassionally API Gateway calls
 * fail with a 502 or 504 and retries are needed. We specify that it should retry
 * exactly once if this occurs.
 */
import { getHttpStatusFallbackTranslationKey } from '../../utils/getHttpStatusFallbackTranslationKey';
import { getResponseFromError } from '../clients/getResponseFromError';
import type QuestionnaireNetworkRequestManager from '../interfaces/QuestionnaireNetworkRequestManager';

const networkRequestManager: QuestionnaireNetworkRequestManager = {
  async attemptNetworkRequestWithRetry<T>(callback: () => Promise<T>): Promise<T> {
    try {
      const callbackRes = await callback();
      return callbackRes;
    } catch (e) {
      const status = getResponseFromError(e)?.status;
      if (status === StatusCodes.BAD_GATEWAY || status === StatusCodes.GATEWAY_TIMEOUT) {
        const callbackRes = await callback();
        return callbackRes;
      }
      throw e;
    }
  },
  handleNetworkRequestFailure(
    e: unknown,
    showToastUserError: (titleKey: string, messageKey: string) => void,
  ) {
    showToastUserError(getHttpStatusFallbackTranslationKey(e), 'Message.PleaseTryAgain');
  },
};

export default networkRequestManager;
