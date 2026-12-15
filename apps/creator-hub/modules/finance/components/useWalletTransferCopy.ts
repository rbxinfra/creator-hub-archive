import { useMemo } from 'react';
import { moneyAttosToNumber } from '@rbx/creator-wallets/core';
import type { WalletTransferCopy } from '@rbx/creator-wallets/transfer';
import { useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

const DefaultLocale = 'en-US';
const NewAccountDailyWithdrawalLimitUsd = 500;

export const useWalletTransferCopy = (): {
  copy: WalletTransferCopy;
  ready: boolean;
} => {
  const translation = useTranslation();
  const { locale } = useLocalization();
  const { ready, tPendingTranslation } = useTranslationWrapper(translation);

  const copy = useMemo<WalletTransferCopy>(() => {
    const formatMoney: WalletTransferCopy['formatMoney'] = (money) => {
      const amount = moneyAttosToNumber(money) ?? 0;
      const currency = money.currency?.replace('CURRENCY_', '');
      return new Intl.NumberFormat(
        locale ?? DefaultLocale,
        currency ? { style: 'currency', currency } : { maximumFractionDigits: 2 },
      ).format(amount);
    };

    const formatCount = (count: number) =>
      new Intl.NumberFormat(locale ?? DefaultLocale).format(count);

    return {
      chooseAccountTitle: tPendingTranslation(
        'Choose account',
        'Title for choosing the source and recipient accounts.',
        translationKey('Heading.ChooseAccount', TranslationNamespace.Wallet),
      ),
      selectRecipientTitle: tPendingTranslation(
        'Select recipient account',
        'Title for selecting a wallet transfer recipient.',
        translationKey('Heading.SelectRecipient', TranslationNamespace.Wallet),
      ),
      amountTitle: tPendingTranslation(
        'Enter amount',
        'Title for entering a wallet transfer amount.',
        translationKey('Heading.EnterTransferAmount', TranslationNamespace.Wallet),
      ),
      addRecipientTitle: tPendingTranslation(
        'Add recipient account',
        'Title for adding a transfer recipient account.',
        translationKey('Heading.AddRecipient', TranslationNamespace.Wallet),
      ),
      reviewTitle: tPendingTranslation(
        'Review transfer',
        'Title for reviewing a wallet transfer.',
        translationKey('Heading.ReviewTransfer', TranslationNamespace.Wallet),
      ),
      errorTitle: tPendingTranslation(
        'Transfer could not be completed',
        'Title shown when a wallet transfer fails.',
        translationKey('Heading.TransferError', TranslationNamespace.Wallet),
      ),
      backAction: tPendingTranslation(
        'Back',
        'Accessible label for the transfer back action.',
        translationKey('Action.Back', TranslationNamespace.Wallet),
      ),
      cancelAction: tPendingTranslation(
        'Cancel',
        'Label for canceling a wallet transfer.',
        translationKey('Action.CancelTransfer', TranslationNamespace.Wallet),
      ),
      closeAction: tPendingTranslation(
        'Close',
        'Accessible label for closing the transfer dialog.',
        translationKey('Action.Close', TranslationNamespace.Wallet),
      ),
      confirmAction: tPendingTranslation(
        'Confirm',
        'Label for confirming a transfer.',
        translationKey('Action.ConfirmTransfer', TranslationNamespace.Wallet),
      ),
      continueAction: tPendingTranslation(
        'Continue',
        'Label for continuing the transfer flow.',
        translationKey('Action.Continue', TranslationNamespace.Wallet),
      ),
      deleteAction: tPendingTranslation(
        'Delete',
        'Label for deleting a recipient account.',
        translationKey('Action.DeleteAccount', TranslationNamespace.Wallet),
      ),
      saveAndContinueAction: tPendingTranslation(
        'Save and continue',
        'Label for saving a recipient and continuing.',
        translationKey('Action.SaveRecipient', TranslationNamespace.Wallet),
      ),
      tryAgainAction: tPendingTranslation(
        'Try again',
        'Label for retrying a failed transfer.',
        translationKey('Action.RetryTransfer', TranslationNamespace.Wallet),
      ),
      fromLabel: tPendingTranslation(
        'From',
        'Label for the transfer source account.',
        translationKey('Label.FromAccount', TranslationNamespace.Wallet),
      ),
      toLabel: tPendingTranslation(
        'To',
        'Label for the transfer recipient account.',
        translationKey('Label.ToAccount', TranslationNamespace.Wallet),
      ),
      availableBalance: (formattedAmount) =>
        tPendingTranslation(
          'Available balance: {formattedAmount}',
          'Available wallet balance with a localized formatted amount.',
          translationKey('Label.AvailableBalance', TranslationNamespace.Wallet),
          { formattedAmount },
        ),
      dailyLimit: (formattedAmount) =>
        tPendingTranslation(
          'Daily limit: {formattedAmount}',
          'Remaining daily transfer limit for a new recipient account with a localized formatted amount.',
          translationKey('Label.DailyLimit', TranslationNamespace.Wallet),
          { formattedAmount },
        ),
      dailyLimitTooltip: tPendingTranslation(
        'The limit lifts for each account after 72 hours and your first payout to it.',
        "Tooltip next to the daily limit on the transfer amount screen explaining when a new account's limit is removed.",
        translationKey('Tooltip.NewAccountDailyLimit', TranslationNamespace.Wallet),
      ),
      selectRecipientAction: tPendingTranslation(
        'Select recipient account',
        'Label for selecting a transfer recipient.',
        translationKey('Action.SelectRecipient', TranslationNamespace.Wallet),
      ),
      addRecipientAction: tPendingTranslation(
        'Add recipient account',
        'Label for adding a transfer recipient.',
        translationKey('Action.AddRecipient', TranslationNamespace.Wallet),
      ),
      loadingRecipientAccounts: tPendingTranslation(
        'Loading recipient accounts',
        'Accessible label while recipient accounts load.',
        translationKey('Label.LoadingRecipients', TranslationNamespace.Wallet),
      ),
      recipientAccountsUnavailable: tPendingTranslation(
        'Recipient accounts are unavailable.',
        'Error shown when recipient accounts cannot load.',
        translationKey('Error.RecipientsUnavailable', TranslationNamespace.Wallet),
      ),
      noRecipientAccounts: tPendingTranslation(
        'No recipient accounts',
        'Message shown when no recipient accounts exist.',
        translationKey('Message.NoRecipients', TranslationNamespace.Wallet),
      ),
      recipientAccountLimitReached: (maxCount) =>
        tPendingTranslation(
          'You can save up to {maxCount} recipient accounts. Remove one to add another.',
          'Message under the recipient list when the saved recipient account limit is reached. maxCount is the localized maximum number of accounts, e.g. 5.',
          translationKey('Message.RecipientLimitReached', TranslationNamespace.Wallet),
          { maxCount: new Intl.NumberFormat(locale ?? DefaultLocale).format(maxCount) },
        ),
      numberedRecipientAccount: (position) =>
        tPendingTranslation(
          'Recipient account {position}',
          'Fallback recipient account label; position is its list number.',
          translationKey('Label.NumberedRecipient', TranslationNamespace.Wallet),
          { position: new Intl.NumberFormat(locale ?? DefaultLocale).format(position) },
        ),
      deleteRecipientAccountLabel: (accountLabel) =>
        tPendingTranslation(
          'Delete {accountLabel}',
          'Accessible label for deleting a named recipient account.',
          translationKey('Action.DeleteNamedRecipient', TranslationNamespace.Wallet),
          { accountLabel },
        ),
      removeAccountTitle: tPendingTranslation(
        'Remove account?',
        'Title for confirming recipient account removal.',
        translationKey('Heading.RemoveAccount', TranslationNamespace.Wallet),
      ),
      removeAccountDescription: tPendingTranslation(
        'You cannot send new transfers to this account after removal. Pending transfers will continue.',
        'Description of what happens after removing a recipient account.',
        translationKey('Description.RemoveAccount', TranslationNamespace.Wallet),
      ),
      totalAmountLabel: tPendingTranslation(
        'Total amount you pay',
        'Label for the total wallet transfer amount.',
        translationKey('Label.TotalTransferAmount', TranslationNamespace.Wallet),
      ),
      amountPlaceholder: tPendingTranslation(
        '0.00',
        'Placeholder for the wallet transfer amount input.',
        translationKey('Placeholder.TransferAmount', TranslationNamespace.Wallet),
      ),
      invalidAmountError: tPendingTranslation(
        'Enter a valid amount.',
        'Error for an invalid wallet transfer amount.',
        translationKey('Error.InvalidAmount', TranslationNamespace.Wallet),
      ),
      amountExceedsBalanceError: tPendingTranslation(
        'This amount exceeds your available balance.',
        'Error when a transfer exceeds the available balance.',
        translationKey('Error.AmountExceedsBalance', TranslationNamespace.Wallet),
      ),
      amountExceedsDailyLimitError: tPendingTranslation(
        'A $500 daily withdrawal limit applies to accounts that are less than 72 hours old and have never been withdrawn to.',
        "Screen reader error when a transfer amount exceeds the new recipient account's daily limit.",
        translationKey('Error.AmountExceedsDailyLimit', TranslationNamespace.Wallet),
      ),
      amountMustExceedFeeError: tPendingTranslation(
        'The amount must be greater than the transfer fee.',
        'Error when the amount does not cover the transfer fee.',
        translationKey('Error.AmountBelowFee', TranslationNamespace.Wallet),
      ),
      amountBelowMinimumError: (formattedMinimum) =>
        tPendingTranslation(
          'The minimum transfer amount is {minimumAmount}.',
          'Error when a wallet transfer is below the minimum for the recipient account. minimumAmount is a formatted currency amount, e.g. $5.00.',
          translationKey('Error.AmountBelowMinimum', TranslationNamespace.Wallet),
          { minimumAmount: formattedMinimum },
        ),
      balanceBelowMinimumError: (formattedMinimum) =>
        tPendingTranslation(
          'Your available balance is below the {minimumAmount} minimum transfer for this account.',
          'Error on the choose account step when the wallet balance is below the minimum transfer for the selected recipient account. minimumAmount is a formatted currency amount, e.g. $5.00.',
          translationKey('Error.BalanceBelowMinimum', TranslationNamespace.Wallet),
          { minimumAmount: formattedMinimum },
        ),
      unavailableAmount: tPendingTranslation(
        'Unavailable',
        'Fallback when a wallet amount is unavailable.',
        translationKey('Label.AmountUnavailable', TranslationNamespace.Wallet),
      ),
      breakdownLabel: tPendingTranslation(
        'Breakdown',
        'Heading for transfer fee details.',
        translationKey('Heading.Breakdown', TranslationNamespace.Wallet),
      ),
      transferFeeLabel: tPendingTranslation(
        'Transfer fee',
        'Label for the transfer fee.',
        translationKey('Label.TransferFee', TranslationNamespace.Wallet),
      ),
      transferFeeSummary: (formattedFee) =>
        tPendingTranslation(
          'Transfer fee: {feeAmount}',
          'Subtitle under the selected recipient account showing its transfer fee. feeAmount is a formatted currency amount, e.g. $2.99.',
          translationKey('Label.TransferFeeSummary', TranslationNamespace.Wallet),
          { feeAmount: formattedFee },
        ),
      recipientAccountSummary: (transferMethod, formattedFee) =>
        tPendingTranslation(
          '{transferMethod} · Transfer fee: {feeAmount}',
          'Subtitle under the selected recipient account showing how money is sent and its transfer fee. transferMethod is a localized transfer method name, e.g. ACH. feeAmount is a formatted currency amount, e.g. $2.99.',
          translationKey('Label.RecipientAccountSummary', TranslationNamespace.Wallet),
          { transferMethod, feeAmount: formattedFee },
        ),
      transferMethodLabel: tPendingTranslation(
        'Transfer method',
        'Label on the transfer review for how money is sent to the recipient bank account, e.g. ACH.',
        translationKey('Label.TransferMethod', TranslationNamespace.Wallet),
      ),
      achTransferMethod: tPendingTranslation(
        'ACH',
        'Name of the US ACH (Automated Clearing House) bank transfer method used to send money to the recipient account. Usually kept as the acronym ACH.',
        translationKey('Value.TransferMethodAch', TranslationNamespace.Wallet),
      ),
      wireTransferMethod: tPendingTranslation(
        'Wire',
        'Name of the US Fedwire wire transfer method used to send money to the recipient account.',
        translationKey('Value.TransferMethodWire', TranslationNamespace.Wallet),
      ),
      newAccountLimitNotice: tPendingTranslation(
        'New bank accounts share a {limitAmount} daily withdrawal limit.',
        'Notice under the recipient account when choosing transfer accounts. limitAmount is a formatted currency amount, e.g. $500.',
        translationKey('Description.NewAccountDailyLimit', TranslationNamespace.Wallet),
        {
          limitAmount: new Intl.NumberFormat(locale ?? DefaultLocale, {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          }).format(NewAccountDailyWithdrawalLimitUsd),
        },
      ),
      newAccountLimitTooltip: tPendingTranslation(
        'A new account is one you added in the last 72 hours and haven’t withdrawn to yet.',
        'Tooltip defining a new bank account for the daily withdrawal limit notice.',
        translationKey('Description.NewAccountDefinition', TranslationNamespace.Wallet),
      ),
      newAccountLimitDetailsLabel: tPendingTranslation(
        'About new account limits',
        'Accessible label for the info icon next to the new account daily withdrawal limit notice.',
        translationKey('Label.NewAccountLimitDetails', TranslationNamespace.Wallet),
      ),
      recipientGetsLabel: tPendingTranslation(
        'Recipient gets',
        'Label for the amount the recipient receives.',
        translationKey('Label.RecipientGets', TranslationNamespace.Wallet),
      ),
      initiationDateLabel: tPendingTranslation(
        'Initiation date',
        'Label for the transfer initiation date.',
        translationKey('Label.InitiationDate', TranslationNamespace.Wallet),
      ),
      estimatedArrivalLabel: tPendingTranslation(
        'Estimated arrival',
        'Label for the estimated transfer arrival.',
        translationKey('Label.EstimatedArrival', TranslationNamespace.Wallet),
      ),
      estimatedArrivalValue: tPendingTranslation(
        'In 1–3 days',
        'Estimated wallet transfer arrival duration.',
        translationKey('Value.EstimatedArrival', TranslationNamespace.Wallet),
      ),
      estimatedArrivalSameDay: tPendingTranslation(
        'Same business day',
        'Estimated wallet transfer arrival when the funds are expected on the business day the transfer starts.',
        translationKey('Value.EstimatedArrivalSameBusinessDay', TranslationNamespace.Wallet),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      ),
      estimatedArrivalWithin: (formattedDuration) =>
        tPendingTranslation(
          'Within {duration}',
          'Estimated wallet transfer arrival when the funds can arrive immediately. duration is a localized duration with its unit, e.g. 4 business hours or 1 business day.',
          translationKey('Value.EstimatedArrivalWithin', TranslationNamespace.Wallet),
          { duration: formattedDuration },
          { fallbackToEnglishWhenMissing: true },
        ),
      formatArrivalDuration: ({ minimum, maximum, unit }) => {
        const options = { fallbackToEnglishWhenMissing: true };
        if (minimum !== maximum) {
          const args = { minimum: formatCount(minimum), maximum: formatCount(maximum) };
          return unit === 'hour'
            ? tPendingTranslation(
                '{minimum}–{maximum} business hours',
                'Range of business hours a wallet transfer takes to arrive, e.g. 2–6 business hours. Business hours exclude weekends and holidays.',
                translationKey('Value.ArrivalBusinessHourRange', TranslationNamespace.Wallet),
                args,
                options,
              )
            : tPendingTranslation(
                '{minimum}–{maximum} business days',
                'Range of business days a wallet transfer takes to arrive, e.g. 1–5 business days. Business days exclude weekends and holidays.',
                translationKey('Value.ArrivalBusinessDayRange', TranslationNamespace.Wallet),
                args,
                options,
              );
        }
        if (maximum === 1) {
          return unit === 'hour'
            ? tPendingTranslation(
                '1 business hour',
                'Duration of one business hour for a wallet transfer arrival. Business hours exclude weekends and holidays.',
                translationKey('Value.ArrivalOneBusinessHour', TranslationNamespace.Wallet),
                undefined,
                options,
              )
            : tPendingTranslation(
                '1 business day',
                'Duration of one business day for a wallet transfer arrival. Business days exclude weekends and holidays.',
                translationKey('Value.ArrivalOneBusinessDay', TranslationNamespace.Wallet),
                undefined,
                options,
              );
        }
        const args = { count: formatCount(maximum) };
        return unit === 'hour'
          ? tPendingTranslation(
              '{count} business hours',
              'Number of business hours, more than one, a wallet transfer takes to arrive. Business hours exclude weekends and holidays.',
              translationKey('Value.ArrivalBusinessHours', TranslationNamespace.Wallet),
              args,
              options,
            )
          : tPendingTranslation(
              '{count} business days',
              'Number of business days, more than one, a wallet transfer takes to arrive. Business days exclude weekends and holidays.',
              translationKey('Value.ArrivalBusinessDays', TranslationNamespace.Wallet),
              args,
              options,
            );
      },
      reviewLegal: tPendingTranslation(
        'By clicking "Confirm", you authorize the transfer. Processing times may vary depending on banking cutoffs, weekends, and public holidays.',
        'Legal text below the Confirm button on the transfer review screen; "Confirm" matches the button label.',
        translationKey('Legal.ReviewAuthorization', TranslationNamespace.Wallet),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      ),
      twoStepVerificationTitle: tPendingTranslation(
        '2-Step Verification',
        'Title for transfer two-step verification.',
        translationKey('Heading.TwoStepVerification', TranslationNamespace.Wallet),
      ),
      beneficiaryFormLoading: tPendingTranslation(
        'Loading recipient account form',
        'Accessible label while the recipient form loads.',
        translationKey('Label.LoadingRecipientForm', TranslationNamespace.Wallet),
      ),
      beneficiaryFormUnavailable: tPendingTranslation(
        'Recipient account form is unavailable. Try again.',
        'Error when the recipient account form cannot load.',
        translationKey('Error.RecipientFormUnavailable', TranslationNamespace.Wallet),
      ),
      transferError: tPendingTranslation(
        'Something went wrong with this transfer. Try again later.',
        'Error shown when a wallet transfer fails.',
        translationKey('Error.TransferFailed', TranslationNamespace.Wallet),
      ),
      withdrawalInProgressNotice: tPendingTranslation(
        'Your last transfer is still being processed. Try again in a minute.',
        'Notice on the Choose account transfer screen when the creator submits a transfer while their previous transfer is still being processed.',
        translationKey('Message.WithdrawalInProgress', TranslationNamespace.Wallet),
      ),
      saveRecipientError: tPendingTranslation(
        'Something went wrong saving this account. Try again.',
        'Error shown when saving a recipient account fails.',
        translationKey('Error.SaveRecipientFailed', TranslationNamespace.Wallet),
      ),
      removeRecipientError: tPendingTranslation(
        'Something went wrong removing this account. Try again.',
        'Error shown when removing a recipient account fails.',
        translationKey('Error.RemoveRecipientFailed', TranslationNamespace.Wallet),
      ),
      formatMoney,
      formatDate: (date) =>
        new Intl.DateTimeFormat(locale ?? DefaultLocale, { dateStyle: 'medium' }).format(date),
      currencyCode: (money) => money.currency?.replace('CURRENCY_', '') ?? '',
    };
  }, [locale, tPendingTranslation]);

  return { copy, ready };
};
