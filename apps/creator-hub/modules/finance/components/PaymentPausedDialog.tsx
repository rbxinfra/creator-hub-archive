import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import {
  createIdempotencyKey,
  CreatorTaxRestrictionState,
  CreatorWalletsApiError,
  type OptOutTaxRestrictionCaseRequest,
} from '@rbx/creator-wallets/core';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  IconButton,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { WalletTaxProfileHref } from '@modules/creator-wallets/consts/walletSetupNavigation';
import {
  useOptOutTaxRestrictionCase,
  useTaxRestrictionState,
} from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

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
  const [step, setStep] = useState<'issue' | 'confirm'>('issue');
  /** The current consent to opt out. Retries resend it unchanged so tax-service can deduplicate them. */
  const attemptRef = useRef<OptOutTaxRestrictionCaseRequest | null>(null);
  const { data: restrictionData, isFetching: isRestrictionFetching } = useTaxRestrictionState();
  const { mutate, reset, isPending, isError } = useOptOutTaxRestrictionCase();
  const isPaused = restrictionData?.state === CreatorTaxRestrictionState.PaymentPaused;
  const caseId = isPaused ? restrictionData.caseId : undefined;
  const versionId = isPaused ? restrictionData.versionId : undefined;
  const canOptOut = Boolean(caseId && versionId);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setStep('issue');
        attemptRef.current = null;
        reset();
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange, reset],
  );
  const showIssue = useCallback(() => setStep('issue'), []);
  const continueOrClose = useCallback(
    () => (canOptOut ? setStep('confirm') : handleOpenChange(false)),
    [canOptOut, handleOpenChange],
  );

  const confirmOptOut = useCallback(() => {
    if (!caseId || !versionId) {
      return;
    }
    if (!attemptRef.current) {
      const key = createIdempotencyKey();
      attemptRef.current = {
        caseId,
        expectedCaseVersionId: versionId,
        clientIdempotencyKey: key,
        occurredTime: new Date(),
        consentRef: `creator-hub:tax-pause-opt-out:${key}`,
      };
    }
    mutate(attemptRef.current, {
      onSuccess: () => {
        attemptRef.current = null;
        handleOpenChange(false);
      },
      onError: (error) => {
        // A 4xx means the case changed or the request can never succeed, so the next consent is
        // a new attempt against the re-read case. Anything else may have committed; retry it as is.
        if (error instanceof CreatorWalletsApiError && error.status >= 400 && error.status < 500) {
          attemptRef.current = null;
        }
      },
    });
  }, [caseId, versionId, mutate, handleOpenChange]);

  const closeLabel = tPendingTranslation(
    'Close',
    'Accessible label for closing a Roblox Wallet dialog.',
    translationKey('Action.CloseWalletDialog', TranslationNamespace.Wallet),
  );
  const continueWithPayoutLabel = tPendingTranslation(
    'Continue with payout',
    'Button that cancels the payout pause so daily wallet payouts continue without updated tax information',
    translationKey('Action.ContinueWithPayout', TranslationNamespace.Wallet),
  );
  const backLabel = tPendingTranslation(
    'Back',
    'Button that returns to the paused wallet payout explanation.',
    translationKey('Action.BackToPayoutPaused', TranslationNamespace.Wallet),
    undefined,
    { fallbackToEnglishWhenMissing: true },
  );

  return (
    <Dialog
      size='Medium'
      open={open}
      isModal
      hasCloseAffordance
      closeLabel={closeLabel}
      onOpenChange={handleOpenChange}>
      <DialogContent>
        {step === 'confirm' ? (
          <>
            <DialogBody>
              <div className='flex items-center gap-small margin-bottom-medium padding-right-xxlarge'>
                <IconButton
                  variant='Utility'
                  size='Small'
                  icon='icon-regular-chevron-large-left'
                  ariaLabel={backLabel}
                  isDisabled={isPending}
                  onClick={showIssue}
                />
                <DialogTitle className='text-heading-small margin-none padding-none'>
                  {tPendingTranslation(
                    'Are you sure?',
                    'Title of the dialog confirming that the creator wants to continue a paused wallet payout.',
                    translationKey('Heading.ConfirmContinuePayout', TranslationNamespace.Wallet),
                  )}
                </DialogTitle>
              </div>
              <p className='margin-none text-body-medium content-default'>
                {tPendingTranslation(
                  'If you continue the payout, Roblox may be required to apply a default U.S. backup withholding rate of 24% to your U.S. source income.',
                  'Warning shown before the creator continues their paused wallet payout.',
                  translationKey(
                    'Description.ConfirmContinuePayoutWithholding',
                    TranslationNamespace.Wallet,
                  ),
                  undefined,
                  { fallbackToEnglishWhenMissing: true },
                )}
              </p>
              {isError && (
                <p
                  role='alert'
                  className='text-body-small content-system-alert margin-top-small margin-bottom-none'>
                  {tPendingTranslation(
                    'We couldn’t continue your payout. Try again.',
                    'Error shown when continuing a paused wallet payout fails.',
                    translationKey('Error.ContinuePayoutFailed', TranslationNamespace.Wallet),
                    undefined,
                    { fallbackToEnglishWhenMissing: true },
                  )}
                </p>
              )}
            </DialogBody>
            <DialogFooter className='flex gap-small padding-top-large'>
              <Button
                variant='Standard'
                size='Medium'
                className='grow-1 basis-0'
                isLoading={isPending}
                isDisabled={isPending || isRestrictionFetching || !canOptOut}
                onClick={confirmOptOut}>
                {continueWithPayoutLabel}
              </Button>
              <Button
                variant='Standard'
                size='Medium'
                className='grow-1 basis-0'
                isDisabled={isPending}
                onClick={showIssue}>
                {backLabel}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogBody>
              <DialogTitle className='text-heading-small margin-top-none margin-bottom-medium padding-bottom-none padding-right-xxlarge'>
                {tPendingTranslation(
                  'Your wallet payout is paused',
                  'Title of the dialog explaining why the creator’s wallet payout is paused.',
                  translationKey('Heading.WalletPayoutPaused', TranslationNamespace.Wallet),
                )}
              </DialogTitle>
              <div className='flex flex-col gap-large text-body-medium content-default'>
                <p className='margin-none'>
                  {reason === 'taxTreaty'
                    ? tPendingTranslation(
                        'Your tax form suggests you live in a country that has a tax treaty with the U.S. Tax treaties reduce U.S. tax withholding rates on payments. Go to your tax profile and update it to resume payouts and apply your correct U.S. tax withholding rate.',
                        'Explanation shown when wallet payouts are paused because the creator’s tax form needs treaty information.',
                        translationKey(
                          'Description.TaxTreatyPayoutPaused',
                          TranslationNamespace.Wallet,
                        ),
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
                {canOptOut && (
                  <p className='margin-none'>
                    {tPendingTranslation(
                      'You can continue your payout now, but Roblox may be required to apply a default U.S. backup withholding rate of 24% on your U.S. source income.',
                      'Explains that the creator can continue a paused wallet payout with backup withholding.',
                      translationKey(
                        'Description.ContinuePayoutWithholding',
                        TranslationNamespace.Wallet,
                      ),
                      undefined,
                      { fallbackToEnglishWhenMissing: true },
                    )}
                  </p>
                )}
              </div>
            </DialogBody>
            <DialogFooter className='flex gap-small padding-top-large'>
              <Button asChild variant='Emphasis' size='Medium' className='grow-1 basis-0'>
                <Link href={WalletTaxProfileHref}>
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
                onClick={continueOrClose}>
                {canOptOut
                  ? continueWithPayoutLabel
                  : tPendingTranslation(
                      'Cancel',
                      'Button that closes the paused wallet payout dialog.',
                      translationKey(
                        'Action.CancelPayoutPausedDialog',
                        TranslationNamespace.Wallet,
                      ),
                    )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(PaymentPausedDialog, [TranslationNamespace.Wallet]);
