'use client';

import React, { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  OptionSelector,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type SecurityMethodDialogVariant = 'setup' | 'unlock';
type SecurityMethod = 'enhancedProtection' | 'twoStepVerification';

type SecurityMethodDialogProps = {
  open: boolean;
  variant: SecurityMethodDialogVariant;
  /** Shown after the creator returns from Roblox.com without turning security on. */
  showReturnWarning: boolean;
  onOpenChange: (open: boolean) => void;
  onContinue: () => void;
};

/**
 * Asks the creator to pick a security method before sending them to Roblox.com account security.
 *
 * Figma: setup (37770:13005), returned without finishing (37116:113852), unlock (37116:120070).
 */
const SecurityMethodDialog: React.FC<SecurityMethodDialogProps> = ({
  open,
  variant,
  showReturnWarning,
  onOpenChange,
  onContinue,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [selectedMethod, setSelectedMethod] = useState<SecurityMethod | null>(null);

  return (
    <Dialog
      size='Large'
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
        <DialogBody className='flex flex-col gap-large'>
          <div className='flex flex-col gap-small padding-right-xxlarge'>
            <DialogTitle className='margin-none padding-none text-heading-small'>
              {variant === 'unlock'
                ? tPendingTranslation(
                    'Turn on account security',
                    'Title of the dialog that asks the creator to turn account security back on.',
                    translationKey('Heading.TurnOnAccountSecurity', TranslationNamespace.Wallet),
                  )
                : tPendingTranslation(
                    'Choose how to secure your account',
                    'Title of the dialog that asks the creator to pick an account security method.',
                    translationKey('Heading.ChooseAccountSecurity', TranslationNamespace.Wallet),
                  )}
            </DialogTitle>
            <p className='margin-none text-body-medium content-default'>
              {variant === 'unlock'
                ? tPendingTranslation(
                    'Choose a method to unlock your wallet.',
                    'Description in the dialog that asks the creator to turn account security back on.',
                    translationKey(
                      'Description.ChooseSecurityToUnlock',
                      TranslationNamespace.Wallet,
                    ),
                  )
                : tPendingTranslation(
                    'Stronger protection helps keep your money and account safe.',
                    'Description in the dialog that asks the creator to pick an account security method.',
                    translationKey(
                      'Description.ChooseAccountSecurity',
                      TranslationNamespace.Wallet,
                    ),
                  )}
            </p>
          </div>
          {showReturnWarning ? (
            <Alert variant='Feedback' severity='Warning' hasCloseAffordance={false}>
              {tPendingTranslation(
                'Head back to Roblox.com to finish your security setup.',
                'Shown when the creator returns from Roblox.com without turning on account security.',
                translationKey('Message.FinishSecuritySetup', TranslationNamespace.Wallet),
              )}
            </Alert>
          ) : null}
          <div className='flex flex-col gap-medium'>
            <OptionSelector
              layout='Horizontal'
              size='Medium'
              type='Radio'
              isSelected={selectedMethod === 'enhancedProtection'}
              onSelect={() => setSelectedMethod('enhancedProtection')}
              label={
                <span className='flex items-center gap-small'>
                  {tPendingTranslation(
                    'Enhanced protection',
                    'Name of the passkey or security key account security method.',
                    translationKey('Label.EnhancedProtection', TranslationNamespace.Wallet),
                  )}
                  <Badge
                    variant='Standard'
                    size='Small'
                    shape='Pill'
                    label={tPendingTranslation(
                      'Recommended',
                      'Badge marking the recommended account security method.',
                      translationKey('Label.RecommendedSecurity', TranslationNamespace.Wallet),
                    )}
                  />
                </span>
              }
              description={tPendingTranslation(
                'The strongest protection against targeted attacks. Uses a passkey or hardware security key.',
                'Description of the passkey or security key account security method.',
                translationKey('Description.EnhancedProtection', TranslationNamespace.Wallet),
              )}
            />
            <OptionSelector
              layout='Horizontal'
              size='Medium'
              type='Radio'
              isSelected={selectedMethod === 'twoStepVerification'}
              onSelect={() => setSelectedMethod('twoStepVerification')}
              label={tPendingTranslation(
                'Two-step verification',
                'Name of the 2-step verification account security method.',
                translationKey('Label.TwoStepVerificationMethod', TranslationNamespace.Wallet),
              )}
              description={tPendingTranslation(
                'Secure logins, account recovery, and transactions with a code from your email or authenticator app.',
                'Description of the 2-step verification account security method.',
                translationKey(
                  'Description.TwoStepVerificationMethod',
                  TranslationNamespace.Wallet,
                ),
              )}
            />
          </div>
        </DialogBody>
        <DialogFooter className='flex padding-top-large'>
          <Button
            variant='Emphasis'
            size='Medium'
            className='width-full'
            isDisabled={selectedMethod === null}
            onClick={onContinue}>
            {tPendingTranslation(
              'Continue',
              'Button that opens Roblox.com account security in a new tab.',
              translationKey('Action.ContinueToAccountSecurity', TranslationNamespace.Wallet),
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(SecurityMethodDialog, [TranslationNamespace.Wallet]);
