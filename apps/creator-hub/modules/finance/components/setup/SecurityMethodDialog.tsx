'use client';

import React, { useCallback, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Icon,
  OptionSelector,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type SecurityMethodDialogVariant = 'setup' | 'unlock';
export type SecurityMethod = 'enhancedProtection' | 'twoStepVerification';

type SecurityMethodDialogProps = {
  open: boolean;
  variant: SecurityMethodDialogVariant;
  /** Shown after the creator returns from Roblox.com without turning security on. */
  showReturnWarning: boolean;
  onOpenChange: (open: boolean) => void;
  onContinue: (method: SecurityMethod) => void;
};

/**
 * Asks the creator to pick a security method before sending them to that method's Roblox.com
 * account security page.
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
  const [selectedMethod, setSelectedMethod] = useState<SecurityMethod>('enhancedProtection');

  const recommendedBadge = (
    <Badge
      variant='Standard'
      size='Small'
      shape='Box'
      label={tPendingTranslation(
        'Recommended',
        'Badge marking the recommended account security method.',
        translationKey('Label.RecommendedSecurity', TranslationNamespace.Wallet),
      )}
    />
  );

  const handleContinue = useCallback(() => {
    onContinue(selectedMethod);
  }, [selectedMethod, onContinue]);

  return (
    <Dialog
      size='Large'
      open={open}
      isModal
      hasCloseAffordance
      hasMarginBottom={false}
      closeLabel={tPendingTranslation(
        'Close',
        'Accessible label for closing a Roblox Wallet dialog.',
        translationKey('Action.CloseWalletDialog', TranslationNamespace.Wallet),
      )}
      onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-large'>
          <div className='flex flex-col gap-xsmall padding-right-xxlarge'>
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
          {/*
            OptionSelector applies its focus ring on any focus, so a mouse click leaves it next to the
            selected stroke. Keep the ring for keyboard focus only.
          */}
          <div className='flex flex-col gap-medium [&_button:focus:not(:focus-visible)]:outline-none'>
            {/*
              OptionSelector has no trailing slot, so the badge is centered over its right edge.
              Its largest size uses text-title-medium (14px); titles are wrapped to match the 16px
              design.
            */}
            <div className='relative'>
              <OptionSelector
                layout='Horizontal'
                size='Medium'
                type='Radio'
                hideSelectedIndicator
                isSelected={selectedMethod === 'enhancedProtection'}
                onSelect={() => setSelectedMethod('enhancedProtection')}
                label={
                  <span className='text-title-large'>
                    {tPendingTranslation(
                      'Enhanced protection',
                      'Name of the passkey or security key account security method.',
                      translationKey('Label.EnhancedProtection', TranslationNamespace.Wallet),
                    )}
                  </span>
                }
                description={
                  <span className='flex gap-large'>
                    <span className='grow-1'>
                      {tPendingTranslation(
                        'Turn on our strongest protection against targeted attacks. Set it up with a passkey.',
                        'Description of the passkey account security method.',
                        translationKey(
                          'Description.EnhancedProtectionPasskey',
                          TranslationNamespace.Wallet,
                        ),
                      )}
                    </span>
                    {/* Reserves the localized badge width so text stays clear of it. */}
                    <span aria-hidden className='invisible shrink-0'>
                      {recommendedBadge}
                    </span>
                  </span>
                }
              />
              <div className='absolute [inset-block:0] [right:0] flex items-center padding-right-xlarge pointer-events-none'>
                {recommendedBadge}
              </div>
            </div>
            <OptionSelector
              layout='Horizontal'
              size='Medium'
              type='Radio'
              hideSelectedIndicator
              isSelected={selectedMethod === 'twoStepVerification'}
              onSelect={() => setSelectedMethod('twoStepVerification')}
              label={
                <span className='text-title-large'>
                  {tPendingTranslation(
                    'Two-step verification',
                    'Name of the 2-step verification account security method.',
                    translationKey('Label.TwoStepVerificationMethod', TranslationNamespace.Wallet),
                  )}
                </span>
              }
              description={tPendingTranslation(
                'Add an extra layer of security with a code from your email or authenticator app. For stronger protection, we recommend an authenticator app.',
                'Description of the 2-step verification account security method. Recommends authenticator app',
                translationKey(
                  'Description.TwoStepVerificationAuthApp',
                  TranslationNamespace.Wallet,
                ),
              )}
            />
          </div>
        </DialogBody>
        <DialogFooter className='flex padding-top-large'>
          <Button variant='Emphasis' size='Medium' className='width-full' onClick={handleContinue}>
            <span className='flex items-center gap-small'>
              <span>
                {tPendingTranslation(
                  'Continue',
                  'Button that opens Roblox.com account security in a new tab.',
                  translationKey('Action.ContinueToAccountSecurity', TranslationNamespace.Wallet),
                )}
              </span>
              <Icon name='icon-regular-arrow-up-right-from-square' />
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(SecurityMethodDialog, [TranslationNamespace.Wallet]);
