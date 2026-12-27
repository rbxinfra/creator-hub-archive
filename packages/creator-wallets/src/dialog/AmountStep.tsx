import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  type FunctionComponent,
  type ReactNode,
} from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Icon } from '@rbx/foundation-ui';
import type { Currency, MoneyAttos } from '../core/types';
import type { WalletTransferCopy } from './copy';
import { InfoTooltip } from './InfoTooltip';
import { minorUnitsToMoneyAttos, parseTransferAmount } from './moneyInput';

interface AmountFormValues {
  amount: string;
}

interface AmountStepProps {
  formId: string;
  copy: WalletTransferCopy;
  currency: Currency;
  currencyScale: number;
  initialValue: string;
  balance: MoneyAttos | undefined;
  fee: MoneyAttos;
  balanceMinorUnits: bigint | null;
  isBalanceCapValid: boolean;
  /** What is left of the recipient's daily withdrawal limit, or null when no limit applies. */
  dailyLimit: MoneyAttos | null;
  dailyLimitMinorUnits: bigint | null;
  feeMinorUnits: bigint;
  minimumWithdrawal: MoneyAttos | null;
  minimumMinorUnits: bigint | null;
  onAmountInputChange: (amountInput: string) => void;
  onContinue: (amountInput: string) => void;
}

const smallerOf = (a: bigint | null, b: bigint | null): bigint | null => {
  if (a === null) {
    return b;
  }
  return b === null || a <= b ? a : b;
};

const BalanceAmountToken = '__wallet_transfer_available_amount__';
const VisuallyHiddenStyle = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: 1,
  margin: -1,
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: 1,
} as const;

const ContentsStyle = { display: 'contents' } as const;

const replaceBalanceAmountToken = (node: ReactNode, renderAmount: () => ReactNode): ReactNode => {
  if (typeof node === 'string') {
    const tokenIndex = node.indexOf(BalanceAmountToken);
    if (tokenIndex === -1) {
      return node;
    }
    return (
      <>
        <span style={ContentsStyle}>{node.slice(0, tokenIndex)}</span>
        <span style={ContentsStyle}>{renderAmount()}</span>
        <span style={ContentsStyle}>
          {replaceBalanceAmountToken(
            node.slice(tokenIndex + BalanceAmountToken.length),
            renderAmount,
          )}
        </span>
      </>
    );
  }
  if (Array.isArray(node)) {
    return Children.map(node, (child: ReactNode) => replaceBalanceAmountToken(child, renderAmount));
  }
  if (isValidElement<{ children?: ReactNode }>(node) && node.props.children !== undefined) {
    // oxlint-disable-next-line react/no-clone-element -- The localized sentence may wrap its interpolated amount in host markup that must be preserved.
    return cloneElement(
      node,
      undefined,
      replaceBalanceAmountToken(node.props.children, renderAmount),
    );
  }
  return node;
};

const minorUnitsToDecimalInput = (minorUnits: bigint, currencyScale: number): string => {
  if (currencyScale === 0) {
    return minorUnits.toString();
  }
  const decimalScale = 10n ** BigInt(currencyScale);
  const units = minorUnits / decimalScale;
  const fraction = (minorUnits % decimalScale).toString().padStart(currencyScale, '0');
  return `${units}.${fraction}`;
};

const BreakdownRow: FunctionComponent<{
  leading: ReactNode;
  label: string;
  value: ReactNode;
}> = ({ leading, label, value }) => (
  <div className='flex items-center' style={{ minHeight: 40, paddingRight: 12, width: '100%' }}>
    <div
      className='flex items-center justify-center content-muted'
      style={{ width: 40, flexShrink: 0 }}>
      {leading}
    </div>
    <span className='text-body-medium content-muted' style={{ flex: '1 1 0%', minWidth: 0 }}>
      {value}
    </span>
    <span className='text-body-medium content-muted' style={{ textAlign: 'right' }}>
      {label}
    </span>
  </div>
);

const SectionLabel: FunctionComponent<{ children: ReactNode }> = ({ children }) => (
  <span className='text-title-medium content-emphasis' style={{ display: 'block' }}>
    {children}
  </span>
);

export const AmountStep: FunctionComponent<AmountStepProps> = ({
  formId,
  copy,
  currency,
  currencyScale,
  initialValue,
  balance,
  fee,
  balanceMinorUnits,
  isBalanceCapValid,
  dailyLimit,
  dailyLimitMinorUnits,
  feeMinorUnits,
  minimumWithdrawal,
  minimumMinorUnits,
  onAmountInputChange,
  onContinue,
}) => {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
    getValues,
    setValue,
    trigger,
  } = useForm<AmountFormValues>({
    defaultValues: { amount: initialValue },
    mode: 'onChange',
  });

  // `onChange` mode skips the default value, so an amount kept from an earlier visit to this step
  // would otherwise stay blocked without showing why.
  useEffect(() => {
    if (initialValue !== '') {
      void trigger('amount');
    }
  }, [initialValue, trigger]);

  const currentInput = useWatch({ control, name: 'amount' });
  const parsed = parseTransferAmount(currentInput, currency, currencyScale);
  const recipientMinorUnits =
    parsed && parsed.minorUnits > feeMinorUnits ? parsed.minorUnits - feeMinorUnits : null;
  const recipientMoney =
    recipientMinorUnits === null
      ? null
      : minorUnitsToMoneyAttos(recipientMinorUnits, currency, currencyScale);
  const formattedBalance = balance ? copy.formatMoney(balance) : copy.unavailableAmount;
  const formattedMinimum = minimumWithdrawal ? copy.formatMoney(minimumWithdrawal) : null;
  const amountBelowMinimumError =
    formattedMinimum === null ? null : copy.amountBelowMinimumError(formattedMinimum);
  const amountExceedsCap =
    errors.amount?.message === copy.amountExceedsBalanceError ||
    errors.amount?.message === copy.amountExceedsDailyLimitError;
  const amountBelowMinimum =
    amountBelowMinimumError !== null && errors.amount?.message === amountBelowMinimumError;
  const hasVisibleAmountError = amountExceedsCap || amountBelowMinimum;
  const capMinorUnits = smallerOf(balanceMinorUnits, dailyLimitMinorUnits);
  // Show the cap that actually blocks the amount; a tie is the balance.
  const shownDailyLimit =
    dailyLimit !== null && capMinorUnits !== balanceMinorUnits ? dailyLimit : null;

  const fillCap = useCallback(() => {
    if (capMinorUnits !== null) {
      const nextAmount = minorUnitsToDecimalInput(capMinorUnits, currencyScale);
      setValue('amount', nextAmount, { shouldDirty: true, shouldValidate: true });
      onAmountInputChange(nextAmount);
    }
  }, [capMinorUnits, currencyScale, onAmountInputChange, setValue]);

  // The limit can load or change after this step opens, so check a kept amount against the new cap.
  useEffect(() => {
    if (getValues('amount') !== '') {
      void trigger('amount');
    }
  }, [capMinorUnits, getValues, trigger]);

  const validateAmount = (value: string): string | true => {
    const valueParsed = parseTransferAmount(value, currency, currencyScale);
    if (!valueParsed) {
      return copy.invalidAmountError;
    }
    if (!isBalanceCapValid) {
      return copy.amountExceedsBalanceError;
    }
    if (capMinorUnits !== null && valueParsed.minorUnits > capMinorUnits) {
      // Name whichever cap is tighter; a tie is the balance.
      return capMinorUnits === balanceMinorUnits
        ? copy.amountExceedsBalanceError
        : copy.amountExceedsDailyLimitError;
    }
    if (
      amountBelowMinimumError !== null &&
      minimumMinorUnits !== null &&
      valueParsed.minorUnits < minimumMinorUnits
    ) {
      return amountBelowMinimumError;
    }
    if (valueParsed.minorUnits <= feeMinorUnits) {
      return copy.amountMustExceedFeeError;
    }
    return true;
  };
  const amountRegistration = register('amount', { validate: validateAmount });

  return (
    <form
      id={formId}
      className='flex flex-col'
      style={{ gap: 16, paddingTop: 16, width: '100%' }}
      onSubmit={handleSubmit(({ amount }) => onContinue(amount))}>
      <div className='flex flex-col' style={{ width: '100%' }}>
        <div className='padding-bottom-small'>
          <label htmlFor='wallet-transfer-amount'>
            <SectionLabel>{copy.totalAmountLabel}</SectionLabel>
          </label>
        </div>
        <div
          className='bg-shift-200 radius-medium flex items-center justify-between'
          style={{
            border: hasVisibleAmountError
              ? '1px solid var(--color-system-alert, #DF281F)'
              : undefined,
            boxSizing: 'border-box',
            gap: 16,
            padding: 16,
            width: '100%',
          }}>
          <input
            id='wallet-transfer-amount'
            inputMode='decimal'
            placeholder={copy.amountPlaceholder}
            aria-invalid={Boolean(errors.amount)}
            aria-describedby={errors.amount ? 'wallet-transfer-amount-error' : undefined}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--color-content-emphasis)',
              flex: '1 1 0%',
              fontFamily: 'var(--font-family-display)',
              fontSize: 28,
              fontWeight: 700,
              lineHeight: '34px',
              minWidth: 0,
              outline: 'none',
            }}
            {...amountRegistration}
            onChange={(event) => {
              void amountRegistration.onChange(event);
              onAmountInputChange(event.target.value);
            }}
          />
          <span
            className='content-emphasis'
            style={{ fontSize: 28, fontWeight: 700, lineHeight: '34px' }}>
            {copy.currencyCode(fee)}
          </span>
        </div>
        <div className='padding-top-small'>
          <div className='flex items-center gap-xsmall'>
            <span
              className={
                amountExceedsCap
                  ? 'text-label-small content-system-alert'
                  : 'text-label-small content-default'
              }>
              {replaceBalanceAmountToken(
                shownDailyLimit
                  ? copy.dailyLimit(BalanceAmountToken)
                  : copy.availableBalance(BalanceAmountToken),
                () => (
                  <button
                    type='button'
                    className={amountExceedsCap ? 'content-system-alert' : 'content-default'}
                    disabled={capMinorUnits === null}
                    onClick={fillCap}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      cursor: capMinorUnits === null ? 'default' : 'pointer',
                      font: 'inherit',
                      padding: 0,
                      textDecoration: 'underline',
                    }}>
                    {shownDailyLimit ? copy.formatMoney(shownDailyLimit) : formattedBalance}
                  </button>
                ),
              )}
            </span>
            {shownDailyLimit ? (
              <InfoTooltip
                ariaLabel={copy.newAccountLimitDetailsLabel}
                title={copy.dailyLimitTooltip}
              />
            ) : null}
          </div>
          {amountBelowMinimum ? (
            <span aria-hidden='true' className='block text-label-small content-system-alert'>
              {amountBelowMinimumError}
            </span>
          ) : null}
        </div>
        {errors.amount ? (
          <span id='wallet-transfer-amount-error' role='alert' style={VisuallyHiddenStyle}>
            {errors.amount.message}
          </span>
        ) : null}
      </div>
      <div className='flex flex-col' style={{ width: '100%' }}>
        <div className='padding-bottom-small'>
          <SectionLabel>{copy.breakdownLabel}</SectionLabel>
        </div>
        <div
          className='stroke-thin stroke-emphasis radius-medium'
          style={{ padding: '4px 0', width: '100%', boxSizing: 'border-box' }}>
          <BreakdownRow
            leading={<Icon name='icon-filled-plus-small' size='Small' />}
            value={copy.formatMoney(fee)}
            label={copy.transferFeeLabel}
          />
          <BreakdownRow
            leading={<span style={{ fontSize: 18, fontWeight: 700 }}>=</span>}
            value={recipientMoney ? copy.formatMoney(recipientMoney) : copy.unavailableAmount}
            label={copy.recipientGetsLabel}
          />
        </div>
      </div>
    </form>
  );
};
