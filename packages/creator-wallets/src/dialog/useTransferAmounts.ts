import { useMemo } from 'react';
import type { MoneyAttos } from '../core/types';
import { minorUnitsToMoneyAttos, moneyAttosToMinorUnits, parseTransferAmount } from './moneyInput';
import type { WalletTransferRecipientAccount } from './transferTypes';

export const useTransferAmounts = (
  account: WalletTransferRecipientAccount | null,
  maxWithdrawAmount: MoneyAttos | undefined,
  amountInput: string,
  currencyScale: number,
) =>
  useMemo(() => {
    const fee = account?.beneficiary.transferFee;
    const currency = fee?.currency;
    const feeMinorUnits = moneyAttosToMinorUnits(fee, currencyScale);
    const balanceMinorUnits =
      maxWithdrawAmount?.currency === currency
        ? moneyAttosToMinorUnits(maxWithdrawAmount, currencyScale)
        : null;
    const isBalanceCapValid = maxWithdrawAmount === undefined || balanceMinorUnits !== null;
    const parsedAmount =
      currency === undefined ? null : parseTransferAmount(amountInput, currency, currencyScale);
    const recipientMinorUnits =
      parsedAmount && feeMinorUnits !== null && parsedAmount.minorUnits > feeMinorUnits
        ? parsedAmount.minorUnits - feeMinorUnits
        : null;
    const recipientAmount =
      recipientMinorUnits !== null && currency !== undefined
        ? minorUnitsToMoneyAttos(recipientMinorUnits, currency, currencyScale)
        : null;

    return {
      balanceMinorUnits,
      currency,
      fee,
      feeMinorUnits,
      isBalanceCapValid,
      parsedAmount,
      recipientAmount,
    };
  }, [account, amountInput, currencyScale, maxWithdrawAmount]);
