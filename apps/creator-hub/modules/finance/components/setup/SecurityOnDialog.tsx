'use client';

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

export type SecurityOnDialogVariant = 'nextTax' | 'unlocked';

type SecurityOnDialogProps = {
  open: boolean;
  variant: SecurityOnDialogVariant;
  /** Destination of Continue in the `nextTax` variant. */
  taxHref: string;
  onOpenChange: (open: boolean) => void;
};

/**
 * Confirms account security is on. During setup it points the creator to tax information next;
 * for a verified wallet it confirms the wallet is unlocked again.
 *
 * Figma: next tax step (31058:136273), unlocked (37737:12059).
 */
const SecurityOnDialog: React.FC<SecurityOnDialogProps> = ({
  open,
  variant,
  taxHref,
  onOpenChange,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const isNextTax = variant === 'nextTax';
  const closeLabel = tPendingTranslation(
    'Close',
    'Accessible label for closing a Roblox Wallet dialog.',
    translationKey('Action.CloseWalletDialog', TranslationNamespace.Wallet),
  );

  return (
    <Dialog
      size={isNextTax ? 'Medium' : 'Small'}
      open={open}
      isModal
      hasCloseAffordance={isNextTax}
      hasMarginBottom={false}
      closeLabel={closeLabel}
      onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogBody>
          <DialogTitle
            className={`text-heading-small margin-y-none padding-bottom-xsmall${isNextTax ? ' padding-right-xxlarge' : ''}`}>
            {tPendingTranslation(
              'Account security is on',
              'Title of the dialog confirming account security was turned on.',
              translationKey('Heading.AccountSecurityOn', TranslationNamespace.Wallet),
            )}
          </DialogTitle>
          <p className='margin-none text-body-medium content-default'>
            {isNextTax
              ? tPendingTranslation(
                  'Next, add your tax information so we can apply the correct U.S. withholding rate to your payout.',
                  'Tells the creator that tax information is the next wallet setup step.',
                  translationKey('Description.AddTaxInformationNext', TranslationNamespace.Wallet),
                )
              : tPendingTranslation(
                  'Your wallet is unlocked.',
                  'Confirms the Roblox Wallet is unlocked after account security was turned back on.',
                  translationKey('Description.WalletUnlocked', TranslationNamespace.Wallet),
                )}
          </p>
        </DialogBody>
        <DialogFooter className='flex gap-small padding-top-large'>
          {isNextTax ? (
            <>
              <Button asChild variant='Emphasis' size='Medium' className='grow-1 basis-0'>
                <Link href={taxHref}>
                  {tPendingTranslation(
                    'Continue',
                    'Button that opens the tax information form during wallet setup.',
                    translationKey('Action.ContinueToTaxInformation', TranslationNamespace.Wallet),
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
                  'Button that closes a Roblox Wallet setup dialog.',
                  translationKey('Action.CancelWalletSetupDialog', TranslationNamespace.Wallet),
                )}
              </Button>
            </>
          ) : (
            <Button
              variant='Emphasis'
              size='Medium'
              className='width-full'
              onClick={() => onOpenChange(false)}>
              {tPendingTranslation(
                'OK',
                'Button that acknowledges a Roblox Wallet confirmation dialog.',
                translationKey('Action.AcknowledgeWalletDialog', TranslationNamespace.Wallet),
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(SecurityOnDialog, [TranslationNamespace.Wallet]);
