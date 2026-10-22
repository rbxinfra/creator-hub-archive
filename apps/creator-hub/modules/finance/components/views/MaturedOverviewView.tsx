'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import type { WalletTarget } from '@rbx/creator-wallets/core';
import { moneyAttosToNumber } from '@rbx/creator-wallets/core';
import { WalletTransferDialog } from '@rbx/creator-wallets/transfer';
import { Button, Icon, Skeleton, Snackbar } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import InfoTooltip from '@modules/creator-wallets/components/InfoTooltip';
import { useWalletBalance } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import { useWorkspaceRobuxBalance } from '@modules/creator-wallets/hooks/useWorkspaceRobuxBalance';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { BUY_ROBUX_CTX_CREATOR_HUB, getBuyRobuxUrl } from '@modules/miscellaneous/urls/www';
import { useEventListener } from '@modules/monetization-shared/useEventListener';
import { transactionHistoryKeys } from '@modules/react-query/transactionHistory/transactionHistoryQueries';
import BalanceNumber from '../BalanceNumber';
import BuyRobuxDialog from '../BuyRobuxDialog';
import FinanceActionSkeleton from '../FinanceActionSkeleton';
import FinanceActionsPermissionAlert from '../FinanceActionsPermissionAlert';
import FinanceLoadError from '../FinanceLoadError';
import OverviewSectionHeading from '../OverviewSectionHeading';
import PayoutsPausedAlert from '../PayoutsPausedAlert';
import RecentWalletAnalytics from '../RecentWalletAnalytics';
import RecentWalletTransactions from '../RecentWalletTransactions';
import AccountSecurityOffAlert from '../setup/AccountSecurityOffAlert';
import UpcomingWalletPayoutCard, { type PayoutPausedReason } from '../UpcomingWalletPayoutCard';
import { useCanManageFinanceActions } from '../useCanManageFinanceActions';
import { usePreferentialRateProducts } from '../usePreferentialRateProducts';
import { useUpcomingWalletPayout } from '../useUpcomingWalletPayout';
import { useWalletTransferCopy } from '../useWalletTransferCopy';
import { AvailableBalanceSkeleton, PendingBalanceSkeleton } from '../WalletBalanceSkeletons';
import WalletCardCarousel, { WalletCardSlot } from '../WalletCardCarousel';

const TRANSACTIONS_HREF = '/dashboard/transactions';
const BUY_ROBUX_HREF = getBuyRobuxUrl(BUY_ROBUX_CTX_CREATOR_HUB);
const FIAT_CURRENCY_SCALE = 2;

type MaturedOverviewViewProps = {
  showNewTransactionLinks: boolean;
  walletTarget?: WalletTarget;
  /** Shows the upcoming payout as paused for this reason instead of the estimate. */
  payoutPausedReason?: PayoutPausedReason;
  /** Recipients can be managed, but withdrawals stay locked until the wallet is verified. */
  isWithdrawalLocked?: boolean;
  /** Set when account security is off; Transfer stays locked until it is back on. */
  onTurnOnAccountSecurity?: () => void;
};

const PAUSED_PAYOUT = { status: 'paused', amountUsd: 0 } as const;

const MaturedOverviewView: React.FC<MaturedOverviewViewProps> = ({
  showNewTransactionLinks,
  walletTarget,
  payoutPausedReason,
  isWithdrawalLocked = false,
  onTurnOnAccountSecurity,
}) => {
  const queryClient = useQueryClient();
  const walletBalance = useWalletBalance(walletTarget);
  const { refetch: refetchWalletBalance } = walletBalance;
  const retryWalletBalance = useCallback(() => {
    refetchWalletBalance().catch(() => undefined);
  }, [refetchWalletBalance]);
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { copy: transferCopy, ready: isTransferCopyReady } = useWalletTransferCopy();
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);
  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(resolvedLocale, {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      }),
    [resolvedLocale],
  );
  const {
    canManageFinanceActions,
    isFinanceActionsPermissionError,
    isFinanceActionsPermissionLoading,
    retryFinanceActionsPermission,
  } = useCanManageFinanceActions();
  const pendingBalanceTooltip = tPendingTranslation(
    'Still processing. Not in your available balance yet.',
    'Tooltip explaining that pending wallet funds are still processing and are not yet available',
    translationKey('Description.PendingBalanceNotAvailable', TranslationNamespace.Wallet),
  );
  const sourceWallet = useMemo(
    () => ({
      label: walletTarget?.groupId
        ? tPendingTranslation(
            'Group Roblox Wallet',
            'Label for a group Roblox Wallet.',
            translationKey('Label.GroupWallet', TranslationNamespace.Wallet),
          )
        : tPendingTranslation(
            'Roblox Wallet',
            'Label for a personal Roblox Wallet.',
            translationKey('Label.PersonalWallet', TranslationNamespace.Wallet),
          ),
    }),
    [tPendingTranslation, walletTarget?.groupId],
  );
  const transactionHref = walletTarget?.groupId
    ? `${TRANSACTIONS_HREF}?tab=wallet&groupId=${encodeURIComponent(walletTarget.groupId)}`
    : `${TRANSACTIONS_HREF}?tab=wallet`;
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [isBuyRobuxOpen, setIsBuyRobuxOpen] = useState(false);
  /**
   * Bumped each time a withdrawal is submitted so the Snackbar
   * (Figma 29244:734845) re-mounts and re-fires its enter animation
   * + auto-dismiss timer for back-to-back submissions.
   */
  const [submittedSnackbarKey, setSubmittedSnackbarKey] = useState<number | null>(null);
  /*
    Live balances for the active workspace (personal user vs. group),
    keyed off the top-right "Switch to" account switcher via
    `useCurrentGroup()` inside the hooks.
  */
  const {
    robux: workspaceRobux,
    isLoading: isWorkspaceRobuxLoading,
    isError: isWorkspaceRobuxError,
    refetch: refetchWorkspaceRobux,
  } = useWorkspaceRobuxBalance();
  const isGroupWallet = Boolean(walletTarget?.groupId);
  const canBuyRobux = canManageFinanceActions && !isFinanceActionsPermissionError;
  // Preferential-rate packages are sold to the signed-in creator only; groups use the Buy Robux page.
  const preferentialProducts = usePreferentialRateProducts({
    enabled: canBuyRobux && !isGroupWallet,
  });
  const buyRobuxProducts = isGroupWallet ? [] : (preferentialProducts.data ?? []);
  const awaitingPurchaseReturn = useRef(false);
  const handlePurchaseStarted = useCallback(() => {
    awaitingPurchaseReturn.current = true;
  }, []);
  // Checkout opens in a new tab and the app disables refetch on focus, so refresh on every return
  // once a purchase has started: the creator may come back before finishing checkout.
  const refreshAfterPurchase = useCallback(() => {
    if (!awaitingPurchaseReturn.current) {
      return;
    }
    refetchWalletBalance().catch(() => undefined);
    refetchWorkspaceRobux().catch(() => undefined);
    queryClient.invalidateQueries({ queryKey: transactionHistoryKeys.all }).catch(() => undefined);
  }, [queryClient, refetchWalletBalance, refetchWorkspaceRobux]);
  useEventListener('focus', refreshAfterPurchase);
  const usdBalance = useMemo(
    () =>
      walletBalance.data?.balances?.find(
        ({ availableAmount, pendingAmount }) =>
          availableAmount !== undefined || pendingAmount !== undefined,
      ) ?? null,
    [walletBalance.data?.balances],
  );
  const availableBalance = moneyAttosToNumber(usdBalance?.availableAmount);
  const pendingBalance = moneyAttosToNumber(usdBalance?.pendingAmount);
  const formattedLiveAvailableBalance =
    availableBalance === null
      ? tPendingTranslation(
          'Unavailable',
          'Fallback shown when a wallet balance is unavailable.',
          translationKey('Label.BalanceUnavailable', TranslationNamespace.Wallet),
        )
      : currencyFormatter.format(availableBalance);
  const walletBalanceUnavailable =
    walletBalance.isError || availableBalance === null || !isTransferCopyReady;
  const formattedRobux =
    workspaceRobux !== null ? workspaceRobux.toLocaleString(resolvedLocale) : '—';

  const upcomingPayout = useUpcomingWalletPayout(walletTarget);
  const { refetch: refetchUpcomingPayout } = upcomingPayout;
  const retryUpcomingPayout = useCallback(() => {
    refetchUpcomingPayout().catch(() => undefined);
  }, [refetchUpcomingPayout]);
  const buyRobuxLabel = tPendingTranslation(
    'Buy Robux',
    'Button that opens the Robux purchase page.',
    translationKey('Action.BuyRobux', TranslationNamespace.Wallet),
  );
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

  return (
    <div className='flex width-full max-width-[1085px] flex-col [gap:var(--size-800)]'>
      <div className='flex width-full flex-col gap-medium'>
        {onTurnOnAccountSecurity ? (
          <AccountSecurityOffAlert onTurnOn={onTurnOnAccountSecurity} />
        ) : null}
        {upcomingPayout.data?.payoutsPaused ? <PayoutsPausedAlert /> : null}
        {isFinanceActionsPermissionError ? (
          <FinanceActionsPermissionAlert onRetry={retryFinanceActionsPermission} />
        ) : null}
        <WalletCardCarousel previousLabel={previousCardLabel} nextLabel={nextCardLabel}>
          <WalletCardSlot className='!bg-shift-300' contentClassName='gap-medium'>
            <div className='flex flex-col gap-small'>
              <span className='text-title-medium content-muted'>
                {tPendingTranslation(
                  'Available balance',
                  'Heading for available Roblox Wallet funds.',
                  translationKey('Heading.AvailableWalletBalance', TranslationNamespace.Wallet),
                )}
              </span>
              {walletBalance.isLoading ? (
                <AvailableBalanceSkeleton />
              ) : walletBalance.isError ? (
                <FinanceLoadError onRetry={retryWalletBalance} />
              ) : (
                <BalanceNumber>{formattedLiveAvailableBalance}</BalanceNumber>
              )}
            </div>
            <div className='flex width-full flex-col gap-medium'>
              {walletBalance.isLoading || walletBalance.isSuccess ? (
                <div className='flex items-center gap-xsmall'>
                  {walletBalance.isLoading ? (
                    <PendingBalanceSkeleton labelClassName='content-muted' />
                  ) : (
                    <span className='text-label-small content-muted'>
                      {pendingBalance === null
                        ? tPendingTranslation(
                            'Pending: —',
                            'Pending creator wallet balance when the amount is unavailable',
                            translationKey(
                              'Label.PendingWalletBalanceUnavailable',
                              TranslationNamespace.Wallet,
                            ),
                          )
                        : tPendingTranslation(
                            'Pending: {amount}',
                            'Pending wallet amount beneath the available balance.',
                            translationKey(
                              'Label.PendingBalanceAmount',
                              TranslationNamespace.Wallet,
                            ),
                            { amount: currencyFormatter.format(pendingBalance) },
                          )}
                    </span>
                  )}
                  <InfoTooltip
                    position='right-center'
                    title={pendingBalanceTooltip}
                    ariaLabel={pendingBalanceTooltip}
                    contentClassName='text-wrap text-truncate-none no-clip text-align-x-left max-width-[300px]'
                    iconAriaLabel={pendingBalanceTooltip}
                    iconClassName='content-muted cursor-help'
                  />
                </div>
              ) : null}
              {isFinanceActionsPermissionLoading ? (
                <FinanceActionSkeleton />
              ) : canManageFinanceActions && !isFinanceActionsPermissionError ? (
                <Button
                  variant='Emphasis'
                  size='Medium'
                  isDisabled={walletBalanceUnavailable || onTurnOnAccountSecurity !== undefined}
                  className='width-full'
                  onClick={() => setWithdrawOpen(true)}>
                  {tPendingTranslation(
                    'Transfer',
                    'Button for transferring between wallets.',
                    translationKey('Action.WalletTransfer', TranslationNamespace.Wallet),
                  )}
                </Button>
              ) : null}
            </div>
          </WalletCardSlot>

          <WalletCardSlot className='!bg-shift-300' contentClassName='gap-medium'>
            <div className='flex flex-col gap-small'>
              <span className='text-title-medium content-muted'>
                {tPendingTranslation(
                  'Robux balance',
                  'Heading for the current workspace Robux balance.',
                  translationKey('Heading.RobuxBalance', TranslationNamespace.Wallet),
                )}
              </span>
              <div className='flex items-center gap-xsmall'>
                <Icon name='icon-filled-robux' size='Large' aria-hidden='true' />
                {isWorkspaceRobuxLoading ? (
                  <Skeleton variant='Text' isAnimated className='width-2400 height-700' />
                ) : isWorkspaceRobuxError ? (
                  <FinanceLoadError onRetry={refetchWorkspaceRobux} />
                ) : (
                  <BalanceNumber>{formattedRobux}</BalanceNumber>
                )}
              </div>
            </div>
            {isFinanceActionsPermissionLoading || preferentialProducts.isLoading ? (
              <FinanceActionSkeleton />
            ) : canBuyRobux && buyRobuxProducts.length > 0 ? (
              <Button
                variant='Standard'
                size='Medium'
                className='width-full'
                onClick={() => setIsBuyRobuxOpen(true)}>
                {buyRobuxLabel}
              </Button>
            ) : canBuyRobux ? (
              <Button asChild variant='Standard' size='Medium' className='width-full'>
                <Link href={BUY_ROBUX_HREF} target='_blank' rel='noopener noreferrer'>
                  {buyRobuxLabel}
                </Link>
              </Button>
            ) : null}
          </WalletCardSlot>

          <WalletCardSlot
            variant='Standard'
            className='!bg-surface-0 !stroke-thin !stroke-emphasis'
            contentClassName='gap-medium'>
            {payoutPausedReason ? (
              <UpcomingWalletPayoutCard
                payout={PAUSED_PAYOUT}
                pausedReason={payoutPausedReason}
                canManageActions={canManageFinanceActions}
                isManageActionsLoading={isFinanceActionsPermissionLoading}
              />
            ) : upcomingPayout.isError ? (
              <FinanceLoadError onRetry={retryUpcomingPayout} />
            ) : !upcomingPayout.data ? (
              <Skeleton variant='Text' isAnimated className='width-full height-full' />
            ) : (
              <UpcomingWalletPayoutCard
                payout={upcomingPayout.data}
                canManageActions={canManageFinanceActions}
                isManageActionsLoading={isFinanceActionsPermissionLoading}
              />
            )}
          </WalletCardSlot>
        </WalletCardCarousel>
      </div>

      <RecentWalletAnalytics />

      {showNewTransactionLinks ? (
        <div className='flex width-full flex-col gap-large'>
          <OverviewSectionHeading
            href={transactionHref}
            title={tPendingTranslation(
              'Recent transactions',
              'Heading for recent Roblox Wallet transactions.',
              translationKey('Heading.RecentWalletTransactions', TranslationNamespace.Wallet),
            )}
          />
          <RecentWalletTransactions groupId={walletTarget?.groupId} />
        </div>
      ) : null}

      {buyRobuxProducts.length > 0 ? (
        <BuyRobuxDialog
          open={isBuyRobuxOpen}
          onOpenChange={setIsBuyRobuxOpen}
          products={buyRobuxProducts}
          onPurchaseStarted={handlePurchaseStarted}
        />
      ) : null}
      {usdBalance?.availableAmount && isTransferCopyReady ? (
        <WalletTransferDialog
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          airwallexEnvironment={process.env.targetEnvironment === 'production' ? 'prod' : 'demo'}
          sourceWallet={sourceWallet}
          maxWithdrawAmount={usdBalance.availableAmount}
          currencyScale={FIAT_CURRENCY_SCALE}
          copy={transferCopy}
          walletTarget={walletTarget}
          withdrawalLockedNotice={
            isWithdrawalLocked
              ? tPendingTranslation(
                  'You can send money once your tax information is validated.',
                  'Explains in the transfer dialog that recipients can be added but withdrawals unlock after tax review.',
                  translationKey(
                    'Description.WithdrawalLockedTaxReview',
                    TranslationNamespace.Wallet,
                  ),
                )
              : undefined
          }
          onSubmitted={() => {
            queryClient
              .invalidateQueries({ queryKey: transactionHistoryKeys.all })
              .catch(() => undefined);
            setSubmittedSnackbarKey(Date.now());
          }}
        />
      ) : null}
      {submittedSnackbarKey !== null ? (
        <Snackbar
          key={submittedSnackbarKey}
          title={tPendingTranslation(
            'Transfer initiated.',
            'Confirmation shown after a creator wallet transfer is submitted',
            translationKey('Message.TransferInitiated', TranslationNamespace.Wallet),
          )}
          onClose={() => setSubmittedSnackbarKey(null)}
        />
      ) : null}
    </div>
  );
};

export default withTranslation(MaturedOverviewView, [TranslationNamespace.Wallet]);
