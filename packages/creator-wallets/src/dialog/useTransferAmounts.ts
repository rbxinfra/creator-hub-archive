import { useMemo } from 'react';
import type { MoneyAttos } from '../core/types';
import { minorUnitsToMoneyAttos, moneyAttosToMinorUnits, parseTransferAmount } from './moneyInput';
import type { WalletTransferRecipientAccount } from './transferTypes';

const AttosScale = 18;

/**
 * Rounds an amount finer than the currency scale instead of reading it as none: a minimum up, so a
 * real minimum is kept, and a cap down, so it never allows more than is left.
 */
const boundToMinorUnits = (
  bound: MoneyAttos,
  currencyScale: number,
  rounding: 'up' | 'down',
): bigint | null => {
  const exact = moneyAttosToMinorUnits(bound, currencyScale);
  const attos = bound.attos ?? 0;
  if (exact !== null || !Number.isInteger(attos) || attos < 0) {
    return exact;
  }
  const wholeUnits = moneyAttosToMinorUnits({ ...bound, attos: 0 }, currencyScale);
  if (wholeUnits === null) {
    return null;
  }
  const attosPerMinorUnit = 10n ** BigInt(AttosScale - currencyScale);
  const roundingOffset = rounding === 'up' ? attosPerMinorUnit - 1n : 0n;
  return wholeUnits + (BigInt(attos) + roundingOffset) / attosPerMinorUnit;
};

export const useTransferAmounts = (
  account: WalletTransferRecipientAccount | null,
  maxWithdrawAmount: MoneyAttos | undefined,
  amountInput: string,
  currencyScale: number,
  dailyLimitRemaining?: MoneyAttos,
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
    // A limit in another currency can't be compared, so it is not shown and the server enforces it.
    const dailyLimitMinorUnits =
      dailyLimitRemaining !== undefined && dailyLimitRemaining.currency === currency
        ? boundToMinorUnits(dailyLimitRemaining, currencyScale, 'down')
        : null;
    const dailyLimit =
      dailyLimitMinorUnits !== null && currency !== undefined
        ? minorUnitsToMoneyAttos(dailyLimitMinorUnits, currency, currencyScale)
        : null;
    // Zero means the rail has no minimum. A minimum in another currency can't be compared, so the
    // server enforces it instead.
    const rawMinimum = account?.beneficiary.minimumWithdrawalAmount;
    const rawMinimumMinorUnits =
      rawMinimum !== undefined && rawMinimum.currency === currency
        ? boundToMinorUnits(rawMinimum, currencyScale, 'up')
        : null;
    const minimumMinorUnits =
      rawMinimumMinorUnits !== null && rawMinimumMinorUnits > 0n ? rawMinimumMinorUnits : null;
    const minimumWithdrawal =
      minimumMinorUnits !== null && currency !== undefined
        ? minorUnitsToMoneyAttos(minimumMinorUnits, currency, currencyScale)
        : null;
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
      dailyLimit,
      dailyLimitMinorUnits,
      fee,
      feeMinorUnits,
      isBalanceCapValid,
      minimumMinorUnits,
      minimumWithdrawal,
      parsedAmount,
      recipientAmount,
    };
  }, [account, amountInput, currencyScale, dailyLimitRemaining, maxWithdrawAmount]);
