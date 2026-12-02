import type { FunctionComponent, ReactNode } from 'react';
import type { MoneyAttos } from '../core/types';
import type { WalletTransferCopy } from './copy';
import { formatExpectedArrival } from './expectedArrival';
import { getTransferMethodLabel } from './transferMethod';
import type { WalletTransferRecipientAccount, WalletTransferSourceWallet } from './transferTypes';

const ReviewRow: FunctionComponent<{
  label: string;
  value: ReactNode;
  emphasized?: boolean;
  divider?: boolean;
}> = ({ label, value, emphasized, divider }) => {
  const textClassName = emphasized
    ? 'text-title-medium content-emphasis'
    : 'text-body-medium content-muted';

  return (
    <div style={{ width: '100%' }}>
      <div
        className='flex items-center justify-between'
        style={{ gap: 16, minHeight: 28, padding: '4px 0', width: '100%' }}>
        <span className={textClassName}>{label}</span>
        <span className={textClassName} style={{ textAlign: 'right' }}>
          {value}
        </span>
      </div>
      {divider ? (
        <hr
          aria-hidden='true'
          style={{
            height: 1,
            border: 'none',
            backgroundColor: 'var(--color-stroke-default)',
            margin: '8px 0',
          }}
        />
      ) : null}
    </div>
  );
};

const legalLinkStyle = {
  background: 'transparent',
  border: 'none',
  cursor: 'pointer',
  font: 'inherit',
  padding: 0,
  textDecoration: 'underline',
} as const;

interface ReviewStepProps {
  copy: WalletTransferCopy;
  amount: MoneyAttos;
  fee: MoneyAttos;
  recipientAmount: MoneyAttos;
  sourceWallet: WalletTransferSourceWallet;
  account: WalletTransferRecipientAccount;
  initiatedAt: Date;
  onTermsOpen?: () => void;
}

export const ReviewStep: FunctionComponent<ReviewStepProps> = ({
  copy,
  amount,
  fee,
  recipientAmount,
  sourceWallet,
  account,
  initiatedAt,
  onTermsOpen,
}) => {
  const transferMethod = getTransferMethodLabel(account.beneficiary, copy);

  return (
    <div className='flex flex-col' style={{ gap: 16, paddingTop: 20, width: '100%' }}>
      <div className='flex flex-col' style={{ width: '100%' }}>
        <ReviewRow label={copy.totalAmountLabel} value={copy.formatMoney(amount)} emphasized />
        <ReviewRow label={copy.transferFeeLabel} value={copy.formatMoney(fee)} />
        <ReviewRow
          label={copy.recipientGetsLabel}
          value={copy.formatMoney(recipientAmount)}
          divider
        />
        <ReviewRow
          label={copy.fromLabel}
          value={
            sourceWallet.last4
              ? `${sourceWallet.label} - ${sourceWallet.last4}`
              : sourceWallet.label
          }
          emphasized
          divider
        />
        <ReviewRow label={copy.toLabel} value={account.label} emphasized divider />
        {transferMethod ? (
          <ReviewRow label={copy.transferMethodLabel} value={transferMethod} emphasized divider />
        ) : null}
        <ReviewRow
          label={copy.initiationDateLabel}
          value={copy.formatDate(initiatedAt)}
          emphasized
          divider
        />
        <ReviewRow
          label={copy.estimatedArrivalLabel}
          value={formatExpectedArrival(account.beneficiary.expectedArrival, copy)}
          emphasized
        />
      </div>
      <p className='text-body-medium content-default margin-none'>
        {copy.reviewLegal((label) =>
          onTermsOpen ? (
            <button
              type='button'
              className='content-link'
              style={legalLinkStyle}
              onClick={onTermsOpen}>
              {label}
            </button>
          ) : (
            label
          ),
        )}
      </p>
    </div>
  );
};
