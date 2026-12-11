import type { FunctionComponent } from 'react';
import { StatusCodes } from '@rbx/core';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type ApprovalViewState =
  | 'disabled'
  | 'loading'
  | 'none'
  | 'pending'
  | 'approved'
  | 'stale'
  | 'rejected'
  | 'unknown';

export type ApprovalStaleReason = 'agreementInvalid' | 'publishInvalidated';

export interface ApprovalStatusBannerProps {
  status: ApprovalViewState;
  staleReason?: ApprovalStaleReason;
  decisionNote?: string | null;
  errorStatus?: number;
  onReset?: () => void;
  onRetry?: () => void;
  /** Optional action rendered on the Pending banner (e.g. Cancel approval in follow-up). */
  pendingActionLabel?: string;
  onPendingAction?: () => void;
}

const ApprovalStatusBanner: FunctionComponent<ApprovalStatusBannerProps> = ({
  status,
  staleReason = 'agreementInvalid',
  decisionNote,
  errorStatus,
  onReset,
  onRetry,
  pendingActionLabel,
  onPendingAction,
}) => {
  const intl = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(intl);

  if (status === 'disabled' || status === 'loading' || status === 'none') {
    return null;
  }

  if (status === 'pending') {
    const title = tPendingTranslation(
      'Pending IP holder approval',
      'Heading of the status banner shown on the Configure page when an item is awaiting IP holder review',
      translationKey('Title.ApprovalPending', TranslationNamespace.ConfigureItem),
    );
    const description = tPendingTranslation(
      'This item is awaiting IP holder review. Approval-gated fields are locked until the review is complete.',
      'Body text of the status banner shown while an item is awaiting IP holder approval',
      translationKey('Description.ApprovalPending', TranslationNamespace.ConfigureItem),
    );

    return (
      <div className='margin-bottom-medium'>
        <Alert
          variant='Feedback'
          severity='Info'
          className='width-full'
          hasCloseAffordance={false}
          primaryActionLabel={pendingActionLabel}
          onPrimaryAction={onPendingAction}>
          <div className='flex flex-col gap-xsmall'>
            <span className='text-title-small'>{title}</span>
            <span className='text-body-medium'>{description}</span>
          </div>
        </Alert>
      </div>
    );
  }

  if (status === 'approved') {
    const title = tPendingTranslation(
      'Approved by IP holder',
      'Heading of the status banner shown when an item has been approved by the IP holder',
      translationKey('Title.ApprovalApproved', TranslationNamespace.ConfigureItem),
    );
    const description = tPendingTranslation(
      'This item has been approved by the IP holder and is ready to publish.',
      'Body text of the status banner shown when an item has been approved by the IP holder',
      translationKey('Description.ApprovalApproved', TranslationNamespace.ConfigureItem),
    );

    return (
      <div className='margin-bottom-medium'>
        <Alert
          variant='Feedback'
          severity='Success'
          className='width-full'
          hasCloseAffordance={false}>
          <div className='flex flex-col gap-xsmall'>
            <span className='text-title-small'>{title}</span>
            <span className='text-body-medium'>{description}</span>
          </div>
        </Alert>
      </div>
    );
  }

  if (status === 'stale') {
    const title = tPendingTranslation(
      'Approval is no longer valid',
      'Heading of the warning banner shown when a previously approved item can no longer be published',
      translationKey('Title.ApprovalStale', TranslationNamespace.ConfigureItem),
    );
    const description =
      staleReason === 'publishInvalidated'
        ? tPendingTranslation(
            'Item details or the uploaded asset version changed after approval. Reset to unlock these details and resubmit for approval.',
            'Body text of the warning banner shown when publishing fails because approved metadata or asset version drifted',
            translationKey('Description.ApprovalStaleMismatch', TranslationNamespace.ConfigureItem),
          )
        : tPendingTranslation(
            'The license agreement linked to this approval is no longer active. Reset to unlock these details and choose a valid agreement before resubmitting. Reloading before resubmitting restores this state.',
            'Body text of the warning banner shown when an approved item is linked to an expired or blocked agreement',
            translationKey(
              'Description.ApprovalStaleAgreement',
              TranslationNamespace.ConfigureItem,
            ),
          );
    const resetLabel = tPendingTranslation(
      'Reset',
      'Action button label to unlock a stale approval on the Configure page',
      translationKey('Action.ResetApproval', TranslationNamespace.ConfigureItem),
    );

    return (
      <div className='margin-bottom-medium'>
        <Alert
          variant='Feedback'
          severity='Warning'
          className='width-full'
          hasCloseAffordance={false}
          primaryActionLabel={onReset ? resetLabel : undefined}
          onPrimaryAction={onReset}>
          <div className='flex flex-col gap-xsmall'>
            <span className='text-title-small'>{title}</span>
            <span className='text-body-medium'>{description}</span>
          </div>
        </Alert>
      </div>
    );
  }

  if (status === 'rejected') {
    const trimmedNote = decisionNote?.trim() ?? '';
    const title = tPendingTranslation(
      'Rejected by IP holder',
      'Heading of the banner shown when an item approval request was rejected by the IP holder',
      translationKey('Title.ApprovalRejected', TranslationNamespace.ConfigureItem),
    );
    const description = tPendingTranslation(
      'Your previous approval request was rejected by the IP holder. Update your item details and submit again.',
      'Body text of the banner shown when an item approval request was rejected by the IP holder',
      translationKey('Description.ApprovalRejected', TranslationNamespace.ConfigureItem),
    );
    const noteText = trimmedNote
      ? tPendingTranslation(
          'Feedback: {note}',
          'Feedback note provided by the IP holder explaining why an approval was rejected; {note} is the reviewer comment',
          translationKey('Label.ApprovalDecisionNote', TranslationNamespace.ConfigureItem),
          { note: trimmedNote },
        )
      : undefined;

    return (
      <div className='margin-bottom-medium'>
        <Alert
          variant='Feedback'
          severity='Error'
          className='width-full'
          hasCloseAffordance={false}>
          <div className='flex flex-col gap-xsmall'>
            <span className='text-title-small'>{title}</span>
            <span className='text-body-medium'>{description}</span>
            {noteText ? <span className='text-body-medium'>{noteText}</span> : null}
          </div>
        </Alert>
      </div>
    );
  }

  // status === 'unknown'
  const title = tPendingTranslation(
    'Unable to load approval status',
    'Heading of the error banner shown when checking IP holder approval status fails',
    translationKey('Title.ApprovalStatusUnavailable', TranslationNamespace.ConfigureItem),
  );
  const description =
    errorStatus === StatusCodes.FORBIDDEN
      ? tPendingTranslation(
          "You don't have permission to view the IP holder approval status for this account. Try again or contact the account owner.",
          'Body text of the error banner shown when approval status lookup returns 403 Forbidden',
          translationKey('Description.ApprovalStatusForbidden', TranslationNamespace.ConfigureItem),
        )
      : tPendingTranslation(
          "We couldn't check the IP holder approval status for this item. Try again to continue with a licensed publish.",
          'Body text of the error banner shown when approval status lookup fails due to a service or network error',
          translationKey('Description.ApprovalStatusError', TranslationNamespace.ConfigureItem),
        );
  const retryLabel = tPendingTranslation(
    'Retry',
    'Action button label to retry loading IP holder approval status',
    translationKey('Action.RetryApprovalStatus', TranslationNamespace.ConfigureItem),
  );

  return (
    <div className='margin-bottom-medium'>
      <Alert
        variant='Feedback'
        severity='Error'
        className='width-full'
        hasCloseAffordance={false}
        primaryActionLabel={onRetry ? retryLabel : undefined}
        onPrimaryAction={onRetry}>
        <div className='flex flex-col gap-xsmall'>
          <span className='text-title-small'>{title}</span>
          <span className='text-body-medium'>{description}</span>
        </div>
      </Alert>
    </div>
  );
};

export default ApprovalStatusBanner;
