'use client';

import React from 'react';
import { Button, Icon } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import FinanceActionSkeleton from '../FinanceActionSkeleton';
import FinanceLoadError from '../FinanceLoadError';

type WalletSetupCardProps = {
  isSecurityOn: boolean;
  isTaxSubmitted: boolean;
  isError: boolean;
  onRetry: () => void;
  onStart: () => void;
  canManageActions: boolean;
  isManageActionsLoading: boolean;
};

type SetupTaskProps = {
  label: string;
  isComplete: boolean;
};

const SetupTask: React.FC<SetupTaskProps> = ({ label, isComplete }) => (
  <li className='flex items-center gap-small'>
    <Icon
      name={isComplete ? 'icon-filled-circle-check' : 'icon-regular-circle-check'}
      size='Medium'
      className={isComplete ? 'content-default' : 'content-muted'}
      aria-hidden='true'
    />
    <span
      className={`text-body-medium ${isComplete ? 'content-default line-through' : 'content-emphasis'}`}
      data-complete={isComplete}>
      {label}
    </span>
  </li>
);

/**
 * "Set up your wallet" checklist for an active self wallet that still needs account security
 * and tax information before it can be verified.
 *
 * Figma: `Creator Wallets MVP` — null state (31056:129502), one step done (31058:136273),
 * both done (35416:498173).
 */
const WalletSetupCard: React.FC<WalletSetupCardProps> = ({
  isSecurityOn,
  isTaxSubmitted,
  isError,
  onRetry,
  onStart,
  canManageActions,
  isManageActionsLoading,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const completedCount = Number(isSecurityOn) + Number(isTaxSubmitted);
  const isSetupComplete = completedCount === 2;

  const actionLabel = isSetupComplete
    ? tPendingTranslation(
        'Completed',
        'Disabled button shown once every wallet setup step is complete.',
        translationKey('Action.WalletSetupCompleted', TranslationNamespace.Wallet),
      )
    : completedCount === 0
      ? tPendingTranslation(
          'Get started',
          'Button that starts the wallet setup steps.',
          translationKey('Action.StartWalletSetup', TranslationNamespace.Wallet),
        )
      : tPendingTranslation(
          'Continue',
          'Button that continues the remaining wallet setup steps.',
          translationKey('Action.ContinueWalletSetup', TranslationNamespace.Wallet),
        );

  return (
    <>
      <div className='flex flex-col gap-large'>
        <h2 className='margin-none text-heading-small content-emphasis'>
          {tPendingTranslation(
            'Set up your wallet',
            'Heading for the wallet setup checklist card.',
            translationKey('Heading.SetUpYourWallet', TranslationNamespace.Wallet),
          )}
        </h2>
        {isError ? (
          <FinanceLoadError onRetry={onRetry} />
        ) : (
          <ul className='margin-none padding-none flex flex-col gap-medium [list-style:none]'>
            <SetupTask
              isComplete={isSecurityOn}
              label={tPendingTranslation(
                'Secure your account',
                'Wallet setup checklist item for turning on account security.',
                translationKey('Label.SecureYourAccount', TranslationNamespace.Wallet),
              )}
            />
            <SetupTask
              isComplete={isTaxSubmitted}
              label={tPendingTranslation(
                'Complete tax information',
                'Account setup checklist item for completing tax information',
                translationKey('Action.CompleteTaxInformation', TranslationNamespace.Wallet),
              )}
            />
          </ul>
        )}
      </div>
      {isManageActionsLoading ? (
        <FinanceActionSkeleton />
      ) : canManageActions ? (
        <Button
          variant={isSetupComplete ? 'Standard' : 'Emphasis'}
          size='Medium'
          className='width-full'
          isDisabled={isSetupComplete || isError}
          onClick={onStart}>
          {actionLabel}
        </Button>
      ) : null}
    </>
  );
};

export default withTranslation(WalletSetupCard, [TranslationNamespace.Wallet]);
