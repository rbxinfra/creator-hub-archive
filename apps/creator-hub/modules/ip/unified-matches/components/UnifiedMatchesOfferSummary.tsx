import { useCallback, useMemo } from 'react';
import {
  Alert,
  Badge,
  Button,
  Icon,
  Link,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
  Tooltip,
  TooltipTrigger,
  type TBadgeProps,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Thumbnail2d } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { IPH_AGREEMENT_DETAILS_HREF } from '../../license-manager/urls';
import {
  UnifiedMatchesOfferResultStatus,
  type UnifiedMatchesOfferResult,
} from '../selection/types';
import getUnifiedMatchesSelectionThumbnailProps from '../utils/getUnifiedMatchesSelectionThumbnailProps';

interface UnifiedMatchesOfferSummaryProps {
  results: readonly UnifiedMatchesOfferResult[];
  retryingSelectionIds: readonly string[];
  hasRetryError: boolean;
  onRetry: (selectionIds: readonly string[]) => void;
  onDismiss: () => void;
  getErrorLabel?: (result: UnifiedMatchesOfferResult) => string | undefined;
}

const statusBadgeVariant: Record<UnifiedMatchesOfferResultStatus, TBadgeProps['variant']> = {
  [UnifiedMatchesOfferResultStatus.Succeeded]: 'Success',
  [UnifiedMatchesOfferResultStatus.RetryableFailed]: 'Warning',
  [UnifiedMatchesOfferResultStatus.TerminalFailed]: 'Alert',
  [UnifiedMatchesOfferResultStatus.Indeterminate]: 'Warning',
  [UnifiedMatchesOfferResultStatus.NotAttempted]: 'Neutral',
};

const UnifiedMatchesOfferResultRow = ({
  result,
  isRetryPending,
  isRetrying,
  onRetry,
  getErrorLabel,
}: {
  result: UnifiedMatchesOfferResult;
  isRetryPending: boolean;
  isRetrying: boolean;
  onRetry: (selectionIds: readonly string[]) => void;
  getErrorLabel?: (result: UnifiedMatchesOfferResult) => string | undefined;
}) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { selection, status, agreementId, errorCode, isRetryable } = result;
  const thumbnailProps = getUnifiedMatchesSelectionThumbnailProps(selection);
  const handleRetry = useCallback(() => {
    onRetry([selection.id]);
  }, [onRetry, selection.id]);
  const statusLabel =
    status === UnifiedMatchesOfferResultStatus.Succeeded
      ? translation.translate('Label.OfferSent')
      : status === UnifiedMatchesOfferResultStatus.Indeterminate
        ? translation.translate('Label.Unknown')
        : translation.translate('Label.NoOfferSent');
  const errorLabel =
    getErrorLabel?.(result) ??
    (() => {
      switch (errorCode) {
        case 'TARGET_NOT_FOUND_OR_INACCESSIBLE':
          return tPendingTranslation(
            'This game is no longer available.',
            'Reason a selected game could not receive a license offer.',
            translationKey(
              'Error.GameUnavailableForLicenseOffer',
              TranslationNamespace.AgreementsManager,
            ),
          );
        case 'TARGET_NOT_ELIGIBLE':
          return tPendingTranslation(
            'This game can’t receive a license offer.',
            'Reason a selected game is not eligible for a license offer.',
            translationKey(
              'Error.GameIneligibleForLicenseOffer',
              TranslationNamespace.AgreementsManager,
            ),
          );
        case 'AGREEMENT_CONFLICT':
          return tPendingTranslation(
            'This game already has a different license offer.',
            'Reason a selected game could not receive another license offer.',
            translationKey(
              'Error.GameLicenseOfferConflict',
              TranslationNamespace.AgreementsManager,
            ),
          );
        case 'WRITE_OUTCOME_UNKNOWN':
          return tPendingTranslation(
            'We couldn’t confirm whether this offer was sent. Try again.',
            'Message shown when a license offer result could not be confirmed.',
            translationKey('Error.OfferOutcomeUnknown', TranslationNamespace.AgreementsManager),
          );
        case 'BATCH_STOPPED':
          return tPendingTranslation(
            'We couldn’t finish an earlier offer, so this one wasn’t sent. Try again.',
            'Message shown when a license offer was not attempted after an earlier offer stopped the request.',
            translationKey('Error.OfferNotAttempted', TranslationNamespace.AgreementsManager),
          );
        case 'DEPENDENCY_UNAVAILABLE':
        case 'CONCURRENCY_CONFLICT':
        case 'INTERNAL_ERROR':
          return tPendingTranslation(
            'We couldn’t send this offer. Try again.',
            'Message shown when a license offer can be retried.',
            translationKey('Error.OfferRetryable', TranslationNamespace.AgreementsManager),
          );
        case undefined:
        default:
          return status === UnifiedMatchesOfferResultStatus.Succeeded
            ? undefined
            : tPendingTranslation(
                'We couldn’t confirm the result. Try again.',
                'Fallback message shown when a license offer result is unknown.',
                translationKey('Error.OfferResultUnknown', TranslationNamespace.AgreementsManager),
              );
      }
    })();
  const tryAgainLabel = tPendingTranslation(
    'Try again',
    'Button that retries one license offer.',
    translationKey('Action.TryOfferAgain', TranslationNamespace.AgreementsManager),
  );
  const notSentTooltipLabel = tPendingTranslation(
    'We couldn’t send this offer.',
    'Tooltip shown for a license offer that was not sent.',
    translationKey('Tooltip.OfferNotSent', TranslationNamespace.AgreementsManager),
  );

  const isSucceeded = status === UnifiedMatchesOfferResultStatus.Succeeded && !!agreementId;
  const isNotSent =
    status !== UnifiedMatchesOfferResultStatus.Succeeded &&
    status !== UnifiedMatchesOfferResultStatus.Indeterminate;

  return (
    <li
      className={
        isSucceeded || isNotSent
          ? 'flex items-center gap-small padding-medium stroke-standard stroke-muted'
          : 'flex flex-col gap-small padding-medium stroke-standard stroke-muted'
      }>
      <div className='flex min-width-0 grow-1 items-center gap-small'>
        {selection.thumbnailTargetId !== undefined ? (
          <Thumbnail2d
            alt=''
            targetId={selection.thumbnailTargetId}
            size={thumbnailProps.size}
            skeletonVariant='square'
            containerClass='block size-[42px] shrink-0 padding-none'
            type={thumbnailProps.type}
          />
        ) : null}
        <div className='flex min-width-0 grow-1 flex-col gap-xsmall'>
          <span className='text-body-medium content-default'>{selection.displayName}</span>
          {selection.creatorDisplayName ? (
            <span className='text-body-small content-muted'>
              {tPendingTranslation(
                'By {creatorName}',
                'Creator attribution shown below a collectible item name.',
                translationKey('Description.ByCreator', TranslationNamespace.AgreementsManager),
                { creatorName: selection.creatorDisplayName },
              )}
            </span>
          ) : null}
        </div>
      </div>
      {isSucceeded ? (
        <>
          <Icon
            name='icon-regular-circle-check'
            size='Medium'
            className='shrink-0 content-system-success'
            aria-label={statusLabel}
          />
          <Button asChild variant='Standard' size='Small'>
            <Link href={IPH_AGREEMENT_DETAILS_HREF(agreementId)}>
              {translation.translate('Action.ViewAgreement')}
            </Link>
          </Button>
        </>
      ) : isNotSent ? (
        <>
          <Tooltip title={notSentTooltipLabel} position='top-center' delayDurationMs={100}>
            <TooltipTrigger asChild>
              <Icon
                name='icon-regular-triangle-exclamation'
                size='Medium'
                className='shrink-0 content-system-warning'
                aria-label={statusLabel}
              />
            </TooltipTrigger>
          </Tooltip>
          {isRetryable ? (
            <Button
              variant='Standard'
              size='Small'
              isDisabled={isRetryPending}
              isLoading={isRetrying}
              onClick={handleRetry}>
              {tryAgainLabel}
            </Button>
          ) : (
            <span aria-hidden='true'>—</span>
          )}
        </>
      ) : (
        <div className='flex items-start justify-between gap-small'>
          <div className='flex max-width-[360px] flex-col items-start gap-xsmall'>
            <Badge label={statusLabel} variant={statusBadgeVariant[status]} shape='Box' />
            {errorLabel ? (
              <span className='text-body-small content-muted'>{errorLabel}</span>
            ) : null}
          </div>
          <div className='shrink-0'>
            {isRetryable ? (
              <Button
                variant='Standard'
                size='Small'
                isDisabled={isRetryPending}
                isLoading={isRetrying}
                onClick={handleRetry}>
                {tryAgainLabel}
              </Button>
            ) : (
              <span aria-hidden='true'>—</span>
            )}
          </div>
        </div>
      )}
    </li>
  );
};

const UnifiedMatchesOfferSummary = ({
  results,
  retryingSelectionIds,
  hasRetryError,
  onRetry,
  onDismiss,
  getErrorLabel,
}: UnifiedMatchesOfferSummaryProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const retryingSelectionIdSet = useMemo(
    () => new Set(retryingSelectionIds),
    [retryingSelectionIds],
  );
  const retryableSelectionIds = useMemo(
    () => results.filter(({ isRetryable }) => isRetryable).map(({ selection }) => selection.id),
    [results],
  );
  const successfulOfferCount = results.filter(
    ({ status }) => status === UnifiedMatchesOfferResultStatus.Succeeded,
  ).length;
  const isRetryPending = retryingSelectionIds.length > 0;
  const handleRetryAll = useCallback(() => {
    onRetry(retryableSelectionIds);
  }, [onRetry, retryableSelectionIds]);
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen && !isRetryPending) {
        onDismiss();
      }
    },
    [isRetryPending, onDismiss],
  );
  const title = tPendingTranslation(
    'License offer results',
    'Heading above the results of bulk license offers.',
    translationKey('Heading.BulkOfferResults', TranslationNamespace.AgreementsManager),
  );
  const resultCountLabel = tPendingTranslation(
    'Offers sent: {successCount} of {totalCount}',
    'Summary count of successfully sent bulk license offers.',
    translationKey('Description.BulkOffersSentCount', TranslationNamespace.AgreementsManager),
    { successCount: String(successfulOfferCount), totalCount: String(results.length) },
  );
  const tryAllAgainLabel = tPendingTranslation(
    'Try all again',
    'Button that retries every eligible license offer.',
    translationKey('Action.TryAllOffersAgain', TranslationNamespace.AgreementsManager),
  );
  const backToMatchesLabel = tPendingTranslation(
    'Back to matches',
    'Button that closes license offer results and returns to matches.',
    translationKey('Action.BackToMatches', TranslationNamespace.AgreementsManager),
  );
  const retryErrorLabel = tPendingTranslation(
    'We couldn’t try those offers again. Try again.',
    'Message shown when retrying bulk license offers fails.',
    translationKey('Error.BulkOfferRetryFailed', TranslationNamespace.AgreementsManager),
  );

  return (
    <SheetRoot open onOpenChange={handleOpenChange}>
      <SheetContent
        largeScreenVariant='side'
        largeScreenClassName='!width-[440px] !max-width-[440px]'
        closeLabel={translate('Action.Close')}>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>{resultCountLabel}</SheetDescription>
        <SheetBody className='flex min-height-0 flex-col gap-medium'>
          <p className='margin-none text-body-medium content-default'>{resultCountLabel}</p>
          {hasRetryError ? (
            <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
              {retryErrorLabel}
            </Alert>
          ) : null}
          <ul className='margin-none flex flex-col padding-none stroke-standard stroke-default radius-medium'>
            {results.map((result) => (
              <UnifiedMatchesOfferResultRow
                key={result.selection.id}
                result={result}
                isRetryPending={isRetryPending}
                isRetrying={retryingSelectionIdSet.has(result.selection.id)}
                onRetry={onRetry}
                getErrorLabel={getErrorLabel}
              />
            ))}
          </ul>
        </SheetBody>
        <SheetActions className='flex flex-col gap-small'>
          {retryableSelectionIds.length > 1 ? (
            <Button
              className='width-full'
              variant='Emphasis'
              size='Medium'
              isDisabled={isRetryPending}
              isLoading={isRetryPending}
              onClick={handleRetryAll}>
              {tryAllAgainLabel}
            </Button>
          ) : null}
          <Button
            className='width-full'
            variant='Standard'
            size='Medium'
            isDisabled={isRetryPending}
            onClick={onDismiss}>
            {backToMatchesLabel}
          </Button>
        </SheetActions>
      </SheetContent>
    </SheetRoot>
  );
};

export default UnifiedMatchesOfferSummary;
