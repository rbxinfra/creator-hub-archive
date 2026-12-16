import type { FunctionComponent } from 'react';
import { useCallback, useState } from 'react';
import { StatusCodes } from '@rbx/core';
import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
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
  /** Cancels the currently pending approval after confirmation. */
  onCancelApproval?: () => Promise<void> | void;
  /** Disables cancel dialog actions and shows loading state while cancelling. */
  isCancellingApproval?: boolean;
  /** Optional custom action rendered on the Pending banner when onCancelApproval is not passed. */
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
  onCancelApproval,
  isCancellingApproval = false,
  pendingActionLabel,
  onPendingAction,
}) => {
  const intl = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const [showCancelDialog, setShowCancelDialog] = useState(false);

  const handleOpenCancelDialog = useCallback(() => {
    setShowCancelDialog(true);
  }, []);

  const handleCloseCancelDialog = useCallback(() => {
    setShowCancelDialog(false);
  }, []);

  const handleCancelDialogOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && !isCancellingApproval) {
        setShowCancelDialog(false);
      }
    },
    [isCancellingApproval],
  );

  const handleConfirmCancelClick = useCallback(() => {
    if (!onCancelApproval) {
      return;
    }
    void (async () => {
      try {
        await onCancelApproval();
      } finally {
        setShowCancelDialog(false);
      }
    })();
  }, [onCancelApproval]);

  if (status === 'disabled' || status === 'loading' || status === 'none') {
    return null;
  }

  const cancelApprovalLabel = tPendingTranslation(
    'Cancel request',
    'Action button label to cancel a pending IP holder approval request',
    translationKey('Action.CancelApproval', TranslationNamespace.ConfigureItem),
  );
  const cancelDialogTitle = tPendingTranslation(
    'Cancel request?',
    'Heading of the confirmation dialog shown when cancelling a pending IP holder approval request',
    translationKey('Title.ConfirmCancelApproval', TranslationNamespace.ConfigureItem),
  );
  const cancelDialogDescription = tPendingTranslation(
    'Cancelling withdraws this request from IP holder approval, clears the license field, and resets item details to their defaults.',
    'Body text of the confirmation dialog explaining what happens when a pending IP holder approval is cancelled',
    translationKey('Description.ConfirmCancelApproval', TranslationNamespace.ConfigureItem),
  );
  const keepRequestLabel = tPendingTranslation(
    'Keep request',
    'Secondary button label in the cancel approval confirmation dialog to dismiss without cancelling',
    translationKey('Action.KeepApprovalRequest', TranslationNamespace.ConfigureItem),
  );

  const cancelApprovalDialog = onCancelApproval ? (
    <Dialog
      open={showCancelDialog}
      onOpenChange={handleCancelDialogOpenChange}
      size='Medium'
      isModal
      hasCloseAffordance={false}>
      <DialogContent>
        <DialogBody>
          <DialogTitle className='text-heading-medium margin-y-none padding-bottom-small'>
            {cancelDialogTitle}
          </DialogTitle>
          <span className='text-body-medium'>{cancelDialogDescription}</span>
        </DialogBody>
        <DialogFooter>
          <div className='flex justify-end gap-small'>
            <Button
              variant='Standard'
              type='button'
              isDisabled={isCancellingApproval}
              onClick={handleCloseCancelDialog}>
              {keepRequestLabel}
            </Button>
            <Button
              variant='Alert'
              type='button'
              isLoading={isCancellingApproval}
              isDisabled={isCancellingApproval}
              onClick={handleConfirmCancelClick}>
              {cancelApprovalLabel}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ) : null;

  if (status === 'pending') {
    const title = tPendingTranslation(
      'Pending IP holder approval',
      'Heading of the status banner shown on the Configure page when an item is awaiting IP holder review',
      translationKey('Title.ApprovalPending', TranslationNamespace.ConfigureItem),
    );
    const description = tPendingTranslation(
      "This item is awaiting IP holder approval. You won't be able to modify these item details until IP holder approval is complete.",
      'Body text of the status banner shown while an item is awaiting IP holder approval',
      translationKey('Description.ApprovalPending', TranslationNamespace.ConfigureItem),
    );

    const resolvedActionLabel = onCancelApproval ? cancelApprovalLabel : pendingActionLabel;
    const resolvedActionHandler = onCancelApproval ? handleOpenCancelDialog : onPendingAction;

    return (
      <>
        <div className='margin-bottom-medium'>
          <Alert
            variant='Feedback'
            severity='Info'
            className='width-full'
            hasCloseAffordance={false}
            primaryActionLabel={resolvedActionLabel}
            onPrimaryAction={resolvedActionHandler}>
            <div className='flex flex-col gap-xsmall'>
              <span className='text-title-small'>{title}</span>
              <span className='text-body-medium'>{description}</span>
            </div>
          </Alert>
        </div>
        {cancelApprovalDialog}
      </>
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
    const title =
      staleReason === 'publishInvalidated'
        ? tPendingTranslation(
            'Additional approval required',
            'Heading of the warning banner shown when publishing fails because approved metadata or asset version drifted',
            translationKey('Title.ApprovalStaleMismatch', TranslationNamespace.ConfigureItem),
          )
        : tPendingTranslation(
            'Approval is no longer valid',
            'Heading of the warning banner shown when a previously approved item can no longer be published',
            translationKey('Title.ApprovalStale', TranslationNamespace.ConfigureItem),
          );
    const description =
      staleReason === 'publishInvalidated'
        ? tPendingTranslation(
            'Item details or the uploaded asset version changed after approval. Unlock these details to make changes and resubmit for approval.',
            'Body text of the warning banner shown when publishing fails because approved metadata or asset version drifted',
            translationKey('Description.ApprovalStaleMismatch', TranslationNamespace.ConfigureItem),
          )
        : tPendingTranslation(
            'The license agreement linked to this approval is no longer active. Unlock these details to choose a valid agreement and resubmit for approval.',
            'Body text of the warning banner shown when an approved item is linked to an expired or blocked agreement',
            translationKey(
              'Description.ApprovalStaleAgreement',
              TranslationNamespace.ConfigureItem,
            ),
          );
    const resetLabel = tPendingTranslation(
      'Unlock details',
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
          'Rejection reason: {note}',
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
          "We're having trouble checking the IP holder approval status for this item. Please try again later to continue with a licensed publish.",
          'Body text of the error banner shown when approval status lookup fails due to a service or network error',
          translationKey('Description.ApprovalStatusError', TranslationNamespace.ConfigureItem),
        );
  const retryLabel = tPendingTranslation(
    'Retry',
    'Action button label to retry loading IP holder approval status',
    translationKey('Action.RetryApprovalStatus', TranslationNamespace.ConfigureItem),
  );

  const primaryActionLabel = onRetry
    ? retryLabel
    : onCancelApproval
      ? cancelApprovalLabel
      : undefined;
  const primaryActionHandler = onRetry ?? (onCancelApproval ? handleOpenCancelDialog : undefined);
  const secondaryActionLabel = onRetry && onCancelApproval ? cancelApprovalLabel : undefined;
  const secondaryActionHandler = onRetry && onCancelApproval ? handleOpenCancelDialog : undefined;

  return (
    <>
      <div className='margin-bottom-medium'>
        <Alert
          variant='Feedback'
          severity='Error'
          className='width-full'
          hasCloseAffordance={false}
          primaryActionLabel={primaryActionLabel}
          onPrimaryAction={primaryActionHandler}
          secondaryActionLabel={secondaryActionLabel}
          onSecondaryAction={secondaryActionHandler}>
          <div className='flex flex-col gap-xsmall'>
            <span className='text-title-small'>{title}</span>
            <span className='text-body-medium'>{description}</span>
          </div>
        </Alert>
      </div>
      {cancelApprovalDialog}
    </>
  );
};

export default ApprovalStatusBanner;
