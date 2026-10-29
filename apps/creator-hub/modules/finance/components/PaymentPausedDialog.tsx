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
  /** Why the payout is paused. @default 'taxIncomplete' */
  reason?: 'taxIncomplete' | 'taxTreaty';
};

const PaymentPausedDialog: React.FC<PaymentPausedDialogProps> = ({
  open,
  onOpenChange,
  reason = 'taxIncomplete',
}) => {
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
              'Your wallet payout is paused',
              'Title of the dialog explaining why the creator’s wallet payout is paused.',
              translationKey('Heading.WalletPayoutPaused', TranslationNamespace.Wallet),
            )}
          </DialogTitle>
          <p className='margin-none text-body-medium content-default'>
            {reason === 'taxTreaty'
              ? tPendingTranslation(
                  'Your tax form suggests you live in a country that has a tax treaty with the U.S. Tax treaties reduce U.S. tax withholding rates on payments. Go to your tax profile and update it to resume payouts and apply your correct U.S. tax withholding rate.',
                  'Explanation shown when wallet payouts are paused because the creator’s tax form needs treaty information.',
                  translationKey('Description.TaxTreatyPayoutPaused', TranslationNamespace.Wallet),
                )
              : tPendingTranslation(
                  'Your wallet payout is paused because your tax information is incomplete. Go to your tax profile and update it to resume payouts and apply your correct U.S. tax withholding rate.',
                  'Explanation shown when wallet payouts are paused because the creator’s tax information is incomplete or needs to be resubmitted.',
                  translationKey(
                    'Description.IncompleteTaxInfoPayoutPaused',
                    TranslationNamespace.Wallet,
                  ),
                )}
          </p>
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
          <Button
            variant='Standard'
            size='Medium'
            className='grow-1 basis-0'
            onClick={() => onOpenChange(false)}>
            {tPendingTranslation(
              'Cancel',
              'Button that closes the paused wallet payout dialog.',
              translationKey('Action.CancelPayoutPausedDialog', TranslationNamespace.Wallet),
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(PaymentPausedDialog, [TranslationNamespace.Wallet]);
