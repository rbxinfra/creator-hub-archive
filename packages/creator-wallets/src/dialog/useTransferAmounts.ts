import { useMemo } from 'react';
import type { MoneyAttos } from '../core/types';
import { minorUnitsToMoneyAttos, moneyAttosToMinorUnits, parseTransferAmount } from './moneyInput';
import type { WalletTransferRecipientAccount } from './transferTypes';

const AttosScale = 18;

/** Rounds a minimum finer than the currency scale up, so a real minimum is never read as none. */
const minimumToMinorUnits = (minimum: MoneyAttos, currencyScale: number): bigint | null => {
  const exact = moneyAttosToMinorUnits(minimum, currencyScale);
  const attos = minimum.attos ?? 0;
  if (exact !== null || !Number.isInteger(attos) || attos < 0) {
    return exact;
  }
  const wholeUnits = moneyAttosToMinorUnits({ ...minimum, attos: 0 }, currencyScale);
  if (wholeUnits === null) {
    return null;
  }
  const attosPerMinorUnit = 10n ** BigInt(AttosScale - currencyScale);
  return wholeUnits + (BigInt(attos) + attosPerMinorUnit - 1n) / attosPerMinorUnit;
};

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
    // Zero means the rail has no minimum. A minimum in another currency can't be compared, so the
    // server enforces it instead.
    const rawMinimum = account?.beneficiary.minimumWithdrawalAmount;
    const rawMinimumMinorUnits =
      rawMinimum !== undefined && rawMinimum.currency === currency
        ? minimumToMinorUnits(rawMinimum, currencyScale)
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
      fee,
      feeMinorUnits,
      isBalanceCapValid,
      minimumMinorUnits,
      minimumWithdrawal,
      parsedAmount,
      recipientAmount,
    };
  }, [account, amountInput, currencyScale, maxWithdrawAmount]);
