import React from 'react';
import Link from 'next/link';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const TAX_PROFILE_HREF = '/dashboard/devex/taxes';

type PaymentPausedDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const PaymentPausedDialog: React.FC<PaymentPausedDialogProps> = ({ open, onOpenChange }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <Dialog
      size='Medium'
      open={open}
      isModal
      hasCloseAffordance
      closeLabel={tPendingTranslation(
        'Close',
        'Accessible label for closing a Roblox Wallet dialog.',
        translationKey('Action.CloseWalletDialog', TranslationNamespace.Wallet),
      )}
      onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-top-none margin-bottom-medium padding-bottom-none padding-right-xxlarge'>
            {tPendingTranslation(
              'Complete tax info to resume payouts',
              'Title of the dialog explaining how to resume paused wallet payouts',
              translationKey('Heading.CompleteTaxInfo', TranslationNamespace.Wallet),
            )}
          </DialogTitle>
          <div className='flex flex-col gap-large text-body-medium content-default'>
            <p className='margin-none'>
              {tPendingTranslation(
                'Your daily payout is paused because your tax information is incomplete. Update it to resume payouts and apply your correct U.S. tax withholding rate.',
                'Explanation shown when daily wallet payouts are paused due to incomplete tax information',
                translationKey('Description.IncompleteTaxInfo', TranslationNamespace.Wallet),
              )}
            </p>
            <p className='margin-none'>
              {tPendingTranslation(
                'You can cancel the pause now, but Roblox may be required to apply a default U.S. backup withholding rate of 24% to your payments.',
                'Warning about canceling a tax-information payout pause',
                translationKey('Description.CancelTaxPauseWarning', TranslationNamespace.Wallet),
              )}
            </p>
          </div>
        </DialogBody>
        <DialogFooter className='flex gap-small padding-top-large'>
          <Button asChild variant='Emphasis' size='Medium' className='grow-1 basis-0'>
            <Link href={TAX_PROFILE_HREF}>
              {tPendingTranslation(
                'View tax profile',
                'Button that opens the creator’s tax profile',
                translationKey('Action.ViewTaxProfile', TranslationNamespace.Wallet),
              )}
            </Link>
          </Button>
          {/* TODO: Call the cancel-pause API once available; this currently only closes the dialog. */}
          <Button
            variant='Standard'
            size='Medium'
            className='grow-1 basis-0'
            onClick={() => onOpenChange(false)}>
            {tPendingTranslation(
              'Cancel pause',
              'Button that dismisses the paused-payout dialog and cancels the pause',
              translationKey('Action.CancelPayoutPause', TranslationNamespace.Wallet),
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(PaymentPausedDialog, [TranslationNamespace.Wallet]);
