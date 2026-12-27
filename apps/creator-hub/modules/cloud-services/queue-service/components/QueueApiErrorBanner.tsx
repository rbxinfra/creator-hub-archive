import type { FunctionComponent } from 'react';
import { StatusCodes } from '@rbx/core';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import getQueueApiErrorStatus from '../utils/getQueueApiErrorStatus';

type QueueApiErrorBannerProps = {
  error: unknown;
  /** Shows a Try again action, except for errors a retry can't fix. */
  onRetry?: () => unknown;
};

const NON_RETRYABLE_STATUSES: ReadonlySet<number> = new Set([
  StatusCodes.BAD_REQUEST,
  StatusCodes.FORBIDDEN,
  StatusCodes.NOT_FOUND,
  StatusCodes.CONFLICT,
]);

const QueueApiErrorBanner: FunctionComponent<QueueApiErrorBannerProps> = ({ error, onRetry }) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const status = getQueueApiErrorStatus(error);
  const canRetry = onRetry != null && (status == null || !NON_RETRYABLE_STATUSES.has(status));

  const getMessage = () => {
    switch (status) {
      case StatusCodes.BAD_REQUEST:
        return tPendingTranslation(
          "Some values aren't valid. Check the form and try again.",
          "Some values aren't valid. Check the form and try again.",
          translationKey('Error.QueueServiceInvalidRequest', TranslationNamespace.CloudServices),
        );
      case StatusCodes.FORBIDDEN:
        return tPendingTranslation(
          "You don't have permission to manage queues for this experience.",
          "You don't have permission to manage queues for this experience.",
          translationKey('Error.QueueServiceForbidden', TranslationNamespace.CloudServices),
        );
      case StatusCodes.NOT_FOUND:
        return tPendingTranslation(
          "This queue doesn't exist.",
          "This queue doesn't exist.",
          translationKey('Error.QueueServiceNotFound', TranslationNamespace.CloudServices),
        );
      case StatusCodes.CONFLICT:
        return tPendingTranslation(
          'A queue with this name already exists.',
          'A queue with this name already exists.',
          translationKey('Error.QueueServiceNameInUse', TranslationNamespace.CloudServices),
        );
      case StatusCodes.TOO_MANY_REQUESTS:
        return tPendingTranslation(
          "You've reached the queue or consumer group limit, or you're making changes too quickly. Try again later.",
          "You've reached the queue or consumer group limit, or you're making changes too quickly. Try again later.",
          translationKey('Error.QueueServiceLimitReached', TranslationNamespace.CloudServices),
        );
      case StatusCodes.SERVICE_UNAVAILABLE:
        return tPendingTranslation(
          'Queues are temporarily unavailable. Try again later.',
          'Queues are temporarily unavailable. Try again later.',
          translationKey('Error.QueueServiceUnavailable', TranslationNamespace.CloudServices),
        );
      case undefined:
      default:
        return tPendingTranslation(
          'Something went wrong. Try again.',
          'Something went wrong. Try again.',
          translationKey('Error.QueueServiceRequestFailed', TranslationNamespace.CloudServices),
        );
    }
  };

  return (
    <Alert
      severity='Error'
      variant='Feedback'
      hasCloseAffordance={false}
      {...(canRetry && {
        primaryActionLabel: translate(
          translationKey('Action.TryAgain', TranslationNamespace.Analytics),
        ),
        onPrimaryAction: onRetry,
      })}>
      <span>{getMessage()}</span>
    </Alert>
  );
};

export default QueueApiErrorBanner;
