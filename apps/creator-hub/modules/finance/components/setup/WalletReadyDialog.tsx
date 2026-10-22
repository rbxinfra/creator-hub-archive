'use client';

import React from 'react';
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

type WalletReadyDialogProps = {
  open: boolean;
  onClose: () => void;
};

/**
 * Celebrates a finished wallet setup once account security is on and tax information is in.
 *
 * Figma: 35416:498173.
 */
const WalletReadyDialog: React.FC<WalletReadyDialogProps> = ({ open, onClose }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <Dialog
      size='Small'
      open={open}
      isModal
      hasCloseAffordance={false}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}>
      <DialogContent>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-top-none margin-bottom-medium padding-bottom-none'>
            {tPendingTranslation(
              'Your Roblox Wallet is ready',
              'Title of the dialog shown once Roblox Wallet setup is complete.',
              translationKey('Heading.WalletSetupReady', TranslationNamespace.Wallet),
            )}
          </DialogTitle>
          <p className='margin-none text-body-medium content-default'>
            {tPendingTranslation(
              'Your account is set up. Earnings will land in your available balance.',
              'Body of the dialog shown once Roblox Wallet setup is complete.',
              translationKey('Description.WalletSetupReady', TranslationNamespace.Wallet),
            )}
          </p>
        </DialogBody>
        <DialogFooter className='flex padding-top-large'>
          <Button variant='Emphasis' size='Medium' className='width-full' onClick={onClose}>
            {tPendingTranslation(
              'OK',
              'Button that acknowledges a Roblox Wallet confirmation dialog.',
              translationKey('Action.AcknowledgeWalletDialog', TranslationNamespace.Wallet),
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(WalletReadyDialog, [TranslationNamespace.Wallet]);
