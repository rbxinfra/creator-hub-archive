import {
  type CSSProperties,
  type FunctionComponent,
  type ReactNode,
  useCallback,
  useMemo,
  useState,
} from 'react';
import Link from 'next/link';
import type { GetWalletBalanceResponse, MoneyAttos, WalletTarget } from '@rbx/creator-wallets/core';
import { WalletTransferDialog } from '@rbx/creator-wallets/transfer';
import { Button, Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { RobuxIcon, Skeleton } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useWorkspaceRobuxBalance } from '@modules/creator-wallets/hooks/useWorkspaceRobuxBalance';
import ThemedImage from '@modules/miscellaneous/components/ThemedImage';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import CashIllustrationDark from '../../images/cash_dark.svg';
import CashIllustrationLight from '../../images/cash_light.svg';
import LineChartIllustrationDark from '../../images/line_chart_dark.svg';
import LineChartIllustrationLight from '../../images/line_chart_light.svg';
import { useWalletTransferCopy } from '../useWalletTransferCopy';
import WalletCardCarousel, { WalletCardSlot } from '../WalletCardCarousel';

const FiatCurrencyScale = 2;
const WalletCardHeight = 222;
const BuyRobuxHref = `https://${process.env.robloxSiteDomain}/upgrades/robux?ctx=nav`;
const WalletCurrencySymbol = '$';

const BalanceNumberStyle: CSSProperties = {
  fontFamily: 'var(--font-family-display)',
  fontWeight: 700,
  fontSize: 28,
  lineHeight: '32px',
  letterSpacing: '-0.24px',
};

const RobuxIconStyle: CSSProperties = {
  fontSize: 35,
};

const RobuxSkeletonStyle: CSSProperties = {
  borderRadius: '4px/6.7px',
  display: 'inline-block',
  transform: 'scale(1, 0.6)',
  verticalAlign: 'middle',
};

const svgHref = (value: unknown): string => (typeof value === 'string' ? value : '');

interface ActiveOverviewViewProps {
  balanceData: GetWalletBalanceResponse;
  showNewTransactionLinks: boolean;
  walletTarget?: WalletTarget;
}

interface OverviewSectionProps {
  title: ReactNode;
  body: ReactNode;
  lightSrc: string;
  darkSrc: string;
}

const OverviewSection: FunctionComponent<OverviewSectionProps> = ({
  title,
  body,
  lightSrc,
  darkSrc,
}) => (
  <div className='flex width-full flex-col' style={{ gap: 24 }}>
    <div className='flex items-center gap-small'>
      <span className='text-heading-small content-emphasis'>{title}</span>
      <Icon name='icon-regular-chevron-large-right' size='Medium' aria-hidden='true' />
    </div>
    <div
      className='flex width-full flex-col items-center justify-center text-align-x-center stroke-standard stroke-emphasis radius-medium'
      style={{ boxSizing: 'border-box', gap: 16, padding: '32px 24px' }}>
      <ThemedImage
        lightSrc={lightSrc}
        darkSrc={darkSrc}
        alt=''
        style={{ display: 'block', height: 'auto', maxWidth: '100%', width: 220 }}
      />
      <span
        className='text-body-medium content-default'
        style={{ maxWidth: 480, textAlign: 'center' }}>
        {body}
      </span>
    </div>
  </div>
);

const ActiveOverviewView: FunctionComponent<ActiveOverviewViewProps> = ({
  balanceData,
  showNewTransactionLinks,
  walletTarget,
}) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { copy: transferCopy, ready: isTransferCopyReady } = useWalletTransferCopy();
  const workspaceRobuxBalance = useWorkspaceRobuxBalance();
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const balance = useMemo(
    () =>
      balanceData.balances?.find(
        ({ availableAmount, pendingAmount }) =>
          availableAmount !== undefined || pendingAmount !== undefined,
      ),
    [balanceData.balances],
  );
  const availableAmount = balance?.availableAmount;
  const pendingAmount = balance?.pendingAmount;
  const formattedRobux = useMemo(
    () =>
      workspaceRobuxBalance.robux === null
        ? null
        : new Intl.NumberFormat().format(workspaceRobuxBalance.robux),
    [workspaceRobuxBalance.robux],
  );
  const sourceLabel = walletTarget?.groupId
    ? tPendingTranslation(
        'Group Roblox Wallet',
        'Label for a group Roblox Wallet.',
        translationKey('Label.GroupWallet', TranslationNamespace.Wallet),
      )
    : tPendingTranslation(
        'Roblox Wallet',
        'Label for a personal Roblox Wallet.',
        translationKey('Label.PersonalWallet', TranslationNamespace.Wallet),
      );
  const transactionHref = walletTarget?.groupId
    ? `/dashboard/transactions?tab=wallet&groupId=${walletTarget.groupId}`
    : '/dashboard/transactions?tab=wallet';
  const retryRobuxBalance = useCallback(() => {
    workspaceRobuxBalance.refetch().catch(() => undefined);
  }, [workspaceRobuxBalance]);
  const formatAmount = (amount?: MoneyAttos) =>
    amount
      ? transferCopy.formatMoney(amount)
      : tPendingTranslation(
          'Unavailable',
          'Fallback shown when a wallet balance is unavailable.',
          translationKey('Label.BalanceUnavailable', TranslationNamespace.Wallet),
        );
  const formattedAvailableAmount = formatAmount(availableAmount);
  const availableAmountWithoutSymbol = formattedAvailableAmount.startsWith(WalletCurrencySymbol)
    ? formattedAvailableAmount.slice(WalletCurrencySymbol.length)
    : formattedAvailableAmount;
  const previousCardLabel = tPendingTranslation(
    'Show previous wallet card',
    'Accessible label for the previous wallet summary card button.',
    translationKey('Action.PreviousWalletCard', TranslationNamespace.Wallet),
  );
  const nextCardLabel = tPendingTranslation(
    'Show next wallet card',
    'Accessible label for the next wallet summary card button.',
    translationKey('Action.NextWalletCard', TranslationNamespace.Wallet),
  );

  if (workspaceRobuxBalance.isError) {
    return <LoadError onReload={retryRobuxBalance} />;
  }

  return (
    <div className='flex width-full flex-col' style={{ gap: 32 }}>
      <WalletCardCarousel previousLabel={previousCardLabel} nextLabel={nextCardLabel}>
        <WalletCardSlot
          className='flex flex-col justify-between bg-shift-300 radius-large clip'
          style={{ height: WalletCardHeight, padding: 20 }}>
          <span className='text-heading-small content-emphasis'>
            {tPendingTranslation(
              'Complete account setting',
              'Heading for the account setup checklist.',
              translationKey('Heading.CompleteAccountSetting', TranslationNamespace.Wallet),
            )}
          </span>
          <div className='flex flex-col gap-small'>
            <div className='flex items-center gap-small'>
              <Icon
                name='icon-regular-circle-check'
                size='Small'
                className='content-muted'
                aria-hidden='true'
              />
              <span className='text-body-medium content-emphasis'>
                {tPendingTranslation(
                  'Set up 2FA',
                  'Account checklist item for two-step verification.',
                  translationKey('Label.SetUpTwoFactorAuthentication', TranslationNamespace.Wallet),
                )}
              </span>
            </div>
            <div className='flex items-center gap-small'>
              <Icon
                name='icon-regular-circle-check'
                size='Small'
                className='content-muted'
                aria-hidden='true'
              />
              <span className='text-body-medium content-emphasis'>
                {tPendingTranslation(
                  'Link an external bank account',
                  'Account checklist item for linking a bank account.',
                  translationKey('Label.LinkExternalBankAccount', TranslationNamespace.Wallet),
                )}
              </span>
            </div>
            <div className='flex items-center gap-small'>
              <Icon
                name='icon-regular-circle-check'
                size='Small'
                className='content-muted'
                aria-hidden='true'
              />
              <span className='text-body-medium content-emphasis'>
                {tPendingTranslation(
                  'Complete tax documents',
                  'Account checklist item for completing tax documents.',
                  translationKey('Label.CompleteTaxDocuments', TranslationNamespace.Wallet),
                )}
              </span>
            </div>
          </div>
          <Button asChild variant='Emphasis' size='Medium' className='width-full'>
            <Link href='/dashboard/account-information'>
              {tPendingTranslation(
                'Start',
                'Button that starts account setup from the account checklist.',
                translationKey('Action.FinishAccountSetup', TranslationNamespace.Wallet),
              )}
            </Link>
          </Button>
        </WalletCardSlot>

        <WalletCardSlot
          className='flex flex-col justify-between bg-shift-300 radius-large clip'
          style={{ gap: 12, height: WalletCardHeight, padding: 20 }}>
          <div className='flex flex-col gap-small'>
            <span className='text-title-medium content-muted'>
              {tPendingTranslation(
                'Available balance',
                'Heading for available Roblox Wallet funds.',
                translationKey('Heading.AvailableWalletBalance', TranslationNamespace.Wallet),
              )}
            </span>
            <div className='flex items-baseline gap-xsmall'>
              <span className='content-emphasis' style={BalanceNumberStyle}>
                {WalletCurrencySymbol}
              </span>
              <span className='content-emphasis' style={BalanceNumberStyle}>
                {availableAmountWithoutSymbol}
              </span>
            </div>
          </div>
          <div className='flex width-full flex-col gap-medium'>
            <div className='flex items-center gap-xsmall'>
              <Icon
                name='icon-regular-circle-i'
                size='XSmall'
                className='content-default'
                aria-hidden='true'
              />
              <span className='text-label-small content-default'>
                {tPendingTranslation(
                  'Pending: {amount}',
                  'Pending wallet amount beneath the available balance.',
                  translationKey('Label.PendingBalanceAmount', TranslationNamespace.Wallet),
                  { amount: formatAmount(pendingAmount) },
                )}
              </span>
            </div>
            <div className='grid gap-small [grid-template-columns:repeat(2,minmax(0,1fr))]'>
              <Button
                variant='Standard'
                size='Medium'
                icon='icon-regular-lock-closed'
                isDisabled={!availableAmount || !isTransferCopyReady}
                onClick={() => setIsTransferOpen(true)}>
                {tPendingTranslation(
                  'Transfer',
                  'Button for transferring between wallets.',
                  translationKey('Action.WalletTransfer', TranslationNamespace.Wallet),
                )}
              </Button>
              <Button variant='Standard' size='Medium' icon='icon-regular-lock-closed' isDisabled>
                {tPendingTranslation(
                  'Transfer',
                  'Button for transferring between wallets.',
                  translationKey('Action.WalletTransfer', TranslationNamespace.Wallet),
                )}
              </Button>
            </div>
          </div>
        </WalletCardSlot>

        <WalletCardSlot
          className='flex flex-col justify-between bg-shift-300 radius-large clip'
          style={{ gap: 12, height: WalletCardHeight, padding: 20 }}>
          <div className='flex flex-col gap-small'>
            <span className='text-title-medium content-muted'>
              {tPendingTranslation(
                'Robux balance',
                'Heading for the current workspace Robux balance.',
                translationKey('Heading.RobuxBalance', TranslationNamespace.Wallet),
              )}
            </span>
            <div className='flex items-center gap-xsmall'>
              <RobuxIcon fontSize='large' style={RobuxIconStyle} />
              {workspaceRobuxBalance.isLoading ? (
                <Skeleton
                  animate
                  variant='text'
                  width={96}
                  height={28}
                  style={RobuxSkeletonStyle}
                />
              ) : (
                <span className='content-emphasis' style={BalanceNumberStyle}>
                  {formattedRobux ??
                    tPendingTranslation(
                      'Unavailable',
                      'Fallback shown when the Robux balance is unavailable.',
                      translationKey('Label.RobuxBalanceUnavailable', TranslationNamespace.Wallet),
                    )}
                </span>
              )}
            </div>
          </div>
          <Button asChild variant='Standard' size='Medium' className='width-full'>
            <Link href={BuyRobuxHref} target='_blank' rel='noopener noreferrer'>
              {tPendingTranslation(
                'Buy Robux',
                'Button that opens the Robux purchase page.',
                translationKey('Action.BuyRobux', TranslationNamespace.Wallet),
              )}
            </Link>
          </Button>
        </WalletCardSlot>
      </WalletCardCarousel>

      <OverviewSection
        title={tPendingTranslation(
          'Analytics in last 7 days',
          'Heading for recent Roblox Wallet analytics.',
          translationKey('Heading.WalletAnalytics', TranslationNamespace.Wallet),
        )}
        body={tPendingTranslation(
          'Once you start earning or spending, your charts will appear here.',
          'Empty state shown before Roblox Wallet analytics are available.',
          translationKey('Description.EmptyWalletAnalytics', TranslationNamespace.Wallet),
        )}
        lightSrc={svgHref(LineChartIllustrationLight)}
        darkSrc={svgHref(LineChartIllustrationDark)}
      />
      <OverviewSection
        title={
          showNewTransactionLinks ? (
            <Link href={transactionHref}>
              {tPendingTranslation(
                'Transactions',
                'Link to the wallet transactions experience.',
                translationKey('Action.WalletTransactions', TranslationNamespace.Wallet),
              )}
            </Link>
          ) : (
            tPendingTranslation(
              'Recent transactions',
              'Heading for recent Roblox Wallet transactions.',
              translationKey('Heading.RecentWalletTransactions', TranslationNamespace.Wallet),
            )
          )
        }
        body={tPendingTranslation(
          'Once you start earning or spending, your transactions will appear here.',
          'Empty state shown before Roblox Wallet transactions are available.',
          translationKey('Description.EmptyWalletTransactions', TranslationNamespace.Wallet),
        )}
        lightSrc={svgHref(CashIllustrationLight)}
        darkSrc={svgHref(CashIllustrationDark)}
      />

      {availableAmount && isTransferCopyReady ? (
        <WalletTransferDialog
          open={isTransferOpen}
          onOpenChange={setIsTransferOpen}
          airwallexEnvironment={process.env.targetEnvironment === 'production' ? 'prod' : 'demo'}
          sourceWallet={{ label: sourceLabel }}
          maxWithdrawAmount={availableAmount}
          currencyScale={FiatCurrencyScale}
          copy={transferCopy}
          walletTarget={walletTarget}
        />
      ) : null}
    </div>
  );
};

export default ActiveOverviewView;
