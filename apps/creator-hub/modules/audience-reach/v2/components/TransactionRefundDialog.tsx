import { useCallback, useRef, useState, type FC } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogTitle,
  Icon,
} from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TransactionVariantEnum } from '@modules/clients/coreContentTransactions';
import coreContentTransactionClient from '@modules/clients/coreContentTransactions';
import ChallengeFrameLayer from '@modules/miscellaneous/components/ChallengeFrameLayer';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { transactionStatusQueryKey } from '../../v1/hooks/useCoreContentTransactionStatus';
import { audienceReachQueryKey } from '../hooks/useUniverseAudienceReach';

interface TransactionRefundDialogProps {
  universeId: number;
  amount: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  openSuccessSnackbar?: (message: string) => void;
}

const TransactionRefundDialog: FC<TransactionRefundDialogProps> = ({
  universeId,
  amount,
  open,
  onOpenChange,
  openSuccessSnackbar,
}) => {
  const { translate } = useTranslationWrapper(useTranslation());
  const { locale } = useLocalization();
  const numberFormatter = new Intl.NumberFormat(locale ?? 'en-us');
  const queryClient = useQueryClient();
  const [isRefundLoading, setIsRefundLoading] = useState(false);
  // Guards against a second click landing before the disabled state renders.
  const isRefundInFlight = useRef(false);
  const [error, setError] = useState(false);
  // Containers open this dialog through `open`, which never calls onOpenChange, so reset here. This
  // also clears an error from a request that failed after the dialog was closed.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setError(false);
    }
  }

  const requestRefund = useCallback(async () => {
    if (isRefundInFlight.current) {
      return;
    }
    isRefundInFlight.current = true;
    setIsRefundLoading(true);
    setError(false);
    try {
      await coreContentTransactionClient.coreContentTransactionRefund({
        universeId,
        variant: TransactionVariantEnum.Expedited, // This is hard coded because at the moment it's the only use case
      });
      openSuccessSnackbar?.(
        translate(
          translationKey('Message.RefundRequestSuccessful', TranslationNamespace.AudienceReach),
        ),
      );
      onOpenChange(false);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: transactionStatusQueryKey(universeId, TransactionVariantEnum.Expedited),
        }),
        queryClient.invalidateQueries({ queryKey: audienceReachQueryKey(universeId) }),
      ]);
    } catch {
      setError(true);
    } finally {
      isRefundInFlight.current = false;
      setIsRefundLoading(false);
    }
  }, [universeId, queryClient, onOpenChange, openSuccessSnackbar, translate]);

  const handleClose = useCallback(() => onOpenChange(false), [onOpenChange]);

  const title = translate(
    translationKey('Heading.ExpeditedReviewRefundModal', TranslationNamespace.AudienceReach),
  );

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        size='Medium'
        isModal
        hasCloseAffordance
        closeLabel={translate(translationKey('Action.Close', TranslationNamespace.AudienceReach))}>
        <DialogContent>
          <DialogBody className='flex flex-col gap-medium padding-large'>
            <DialogTitle className='text-heading-small margin-none'>{title}</DialogTitle>
            {error && (
              <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
                {translate(
                  translationKey(
                    'Description.RefundErrorBanner',
                    TranslationNamespace.AudienceReach,
                  ),
                )}
              </Alert>
            )}
            <span>
              {translate(
                translationKey(
                  'Description.ExpeditedReviewRefundModal',
                  TranslationNamespace.AudienceReach,
                ),
              )}
            </span>
            <div className='flex flex-row gap-small'>
              <Button
                variant='Emphasis'
                size='Medium'
                className='width-full'
                isDisabled={isRefundLoading}
                isLoading={isRefundLoading}
                onClick={requestRefund}>
                {translate(translationKey('Action.Request', TranslationNamespace.AudienceReach))}
              </Button>
              <Button variant='Standard' size='Medium' className='width-full' onClick={handleClose}>
                {translate(translationKey('Action.Cancel', TranslationNamespace.AudienceReach))}
              </Button>
            </div>
            <div className='flex items-center gap-xsmall'>
              <span className='text-body-medium'>
                {`${translate(
                  translationKey('Description.YouWillGet', TranslationNamespace.AudienceReach),
                )}:`}
              </span>
              <Icon
                name='icon-regular-robux'
                size='Small'
                aria-label={translate(
                  translationKey('Label.Robux', TranslationNamespace.Transactions),
                )}
              />
              <span className='text-body-medium'>{numberFormatter.format(amount)}</span>
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
      {open && <ChallengeFrameLayer title={title} />}
    </>
  );
};

export default TransactionRefundDialog;
