import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type FunctionComponent,
  type ReactNode,
} from 'react';
import { Icon, type TIconProps } from '@rbx/foundation-ui';
import type { MoneyAttos } from '../core/types';
import type { WalletTransferCopy } from './copy';
import { InfoTooltip } from './InfoTooltip';
import { getTransferMethodLabel } from './transferMethod';
import type { WalletTransferRecipientAccount, WalletTransferSourceWallet } from './transferTypes';

interface ChooseAccountStepProps {
  copy: WalletTransferCopy;
  sourceWallet: WalletTransferSourceWallet;
  balance?: MoneyAttos;
  /** The selected recipient's minimum transfer, set only when the balance cannot cover it. */
  unmetMinimum: MoneyAttos | null;
  selectedAccount: WalletTransferRecipientAccount | null;
  /** Whether the selected recipient has a daily withdrawal limit. */
  hasDailyLimit: boolean;
  onSelectRecipient: () => void;
}

interface AccountRowProps extends Omit<ComponentPropsWithoutRef<'button'>, 'title'> {
  icon: TIconProps['name'];
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  titleTone?: 'emphasis' | 'default';
  interactive?: boolean;
  wrapSubtitle?: boolean;
}

export const AccountRow = forwardRef<HTMLButtonElement, AccountRowProps>(
  (
    {
      icon,
      title,
      subtitle,
      trailing,
      titleTone = 'emphasis',
      interactive,
      wrapSubtitle = false,
      onClick,
      style,
      ...rest
    },
    ref,
  ) => {
    const isInteractive = interactive ?? Boolean(onClick);
    const titleColorClass = titleTone === 'default' ? 'content-default' : 'content-emphasis';
    const sharedStyle = {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '12px 16px',
      width: '100%',
      minHeight: 48,
      textAlign: 'left' as const,
      cursor: isInteractive ? 'pointer' : 'default',
      font: 'inherit',
      color: 'inherit',
      background: 'transparent',
      boxSizing: 'border-box' as const,
      ...style,
    };
    const content = (
      <>
        <Icon name={icon} size='Large' className='content-default shrink-0' aria-hidden='true' />
        <div className='flex flex-col clip' style={{ flex: '1 1 0%', minWidth: 0, gap: 2 }}>
          <span
            className={titleColorClass}
            style={{
              display: 'block',
              fontSize: 14,
              fontWeight: 700,
              lineHeight: '140%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}>
            {title}
          </span>
          {subtitle ? (
            <span
              className='content-default'
              style={{
                display: 'block',
                fontSize: 14,
                fontWeight: 400,
                lineHeight: '140%',
                ...(wrapSubtitle
                  ? { overflowWrap: 'anywhere' as const }
                  : {
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap' as const,
                    }),
              }}>
              {subtitle}
            </span>
          ) : null}
        </div>
        {trailing ? <div className='shrink-0 flex items-center'>{trailing}</div> : null}
      </>
    );

    return isInteractive ? (
      <button
        {...rest}
        ref={ref}
        type='button'
        onClick={onClick}
        className='stroke-thin stroke-default radius-medium'
        style={sharedStyle}>
        {content}
      </button>
    ) : (
      <div className='stroke-thin stroke-default radius-medium' style={sharedStyle}>
        {content}
      </div>
    );
  },
);
AccountRow.displayName = 'AccountRow';

const getRecipientSubtitle = (
  copy: WalletTransferCopy,
  account: WalletTransferRecipientAccount | null,
): string | undefined => {
  if (!account) {
    return undefined;
  }
  const transferMethod = getTransferMethodLabel(account.beneficiary, copy);
  const { transferFee } = account.beneficiary;
  if (!transferFee) {
    return transferMethod;
  }
  const formattedFee = copy.formatMoney(transferFee);
  return transferMethod
    ? copy.recipientAccountSummary(transferMethod, formattedFee)
    : copy.transferFeeSummary(formattedFee);
};

const SectionLabel: FunctionComponent<{ children: ReactNode }> = ({ children }) => (
  <span className='text-title-medium content-emphasis' style={{ display: 'block' }}>
    {children}
  </span>
);

export const ChooseAccountStep: FunctionComponent<ChooseAccountStepProps> = ({
  copy,
  sourceWallet,
  balance,
  unmetMinimum,
  selectedAccount,
  hasDailyLimit,
  onSelectRecipient,
}) => {
  const sourceLabel = sourceWallet.last4
    ? `${sourceWallet.label} - ${sourceWallet.last4}`
    : sourceWallet.label;
  const balanceText = copy.availableBalance(
    balance ? copy.formatMoney(balance) : copy.unavailableAmount,
  );

  return (
    <div className='flex flex-col' style={{ gap: 16, paddingTop: 16, width: '100%' }}>
      <div className='flex flex-col' style={{ gap: 8 }}>
        <SectionLabel>{copy.fromLabel}</SectionLabel>
        <AccountRow
          icon='icon-regular-wallet'
          titleTone='default'
          title={sourceLabel}
          subtitle={balanceText}
        />
        {unmetMinimum ? (
          <span role='alert' className='text-label-small content-system-alert'>
            {copy.balanceBelowMinimumError(copy.formatMoney(unmetMinimum))}
          </span>
        ) : null}
      </div>
      <div className='flex flex-col' style={{ gap: 8 }}>
        <SectionLabel>{copy.toLabel}</SectionLabel>
        <AccountRow
          interactive
          wrapSubtitle
          icon={selectedAccount ? 'icon-regular-building-bank' : 'icon-filled-plus-small'}
          title={selectedAccount?.label ?? copy.addRecipientAction}
          subtitle={getRecipientSubtitle(copy, selectedAccount)}
          onClick={onSelectRecipient}
          trailing={
            <Icon
              name='icon-regular-chevron-large-right'
              size='Medium'
              className='content-muted block'
              aria-hidden='true'
            />
          }
        />
        {hasDailyLimit ? (
          <div className='flex items-center gap-xsmall'>
            <span className='text-label-small content-default'>{copy.newAccountLimitNotice}</span>
            <InfoTooltip
              ariaLabel={copy.newAccountLimitDetailsLabel}
              title={copy.newAccountLimitTooltip}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
};
