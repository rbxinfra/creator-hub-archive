'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import type {
  InitiateWithdrawalResponse,
  MoneyAttos,
  WalletTarget,
} from '@rbx/creator-wallets/core';
import { getWalletAmountBucket, moneyAttosToNumber } from '@rbx/creator-wallets/core';
import {
  WalletTransferDialog,
  type WalletTransferTelemetryEvent,
} from '@rbx/creator-wallets/transfer';
import { Button, Icon, Skeleton, Snackbar } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { PreferentialRateProduct } from '@modules/clients/paymentsGateway';
import { useWalletBalance } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import { useWalletTelemetry } from '@modules/creator-wallets/hooks/useWalletTelemetry';
import {
  useWithdrawalResult,
  type WithdrawalOutcome,
} from '@modules/creator-wallets/hooks/useWithdrawalResult';
import { useWorkspaceRobuxBalance } from '@modules/creator-wallets/hooks/useWorkspaceRobuxBalance';
import {
  logWalletBuyRobuxClick,
  logWalletBuyRobuxDialogViewed,
  logWalletBuyRobuxPurchaseStarted,
  logWalletBuyRobuxResult,
  logWalletError,
  logWalletOverviewViewed,
  logWalletRecentTransactionsViewAllClick,
  logWalletTransferEvent,
  logWalletWithdrawalProviderResult,
  logWalletWithdrawClick,
} from '@modules/creator-wallets/utils/walletTelemetry';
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
import {
  preferentialRateProductsKey,
  usePreferentialRateProducts,
} from '../usePreferentialRateProducts';
import { useUpcomingWalletPayout } from '../useUpcomingWalletPayout';
import { useWalletTransferCopy } from '../useWalletTransferCopy';
import { AvailableBalanceSkeleton } from '../WalletBalanceSkeletons';
import WalletCardCarousel, { WalletCardSlot } from '../WalletCardCarousel';
import WalletRfiAlert from '../WalletRfiAlert';

const TRANSACTIONS_HREF = '/dashboard/transactions';
const BUY_ROBUX_HREF = getBuyRobuxUrl(BUY_ROBUX_CTX_CREATOR_HUB);
const FIAT_CURRENCY_SCALE = 2;

type MaturedOverviewViewProps = {
  showNewTransactionLinks: boolean;
  walletTarget?: WalletTarget;
  /** Shows the upcoming payout as paused for this reason instead of the estimate. */
  payoutPausedReason?: PayoutPausedReason;
  /** Set while it is not yet known whether the payout is paused; the payout card shows its skeleton. */
  isPayoutStatusLoading?: boolean;
  /** Recipients can be managed, but withdrawals stay locked until the wallet is verified. */
  isWithdrawalLocked?: boolean;
  /** Set when account security is off; Transfer stays locked until it is back on. */
  onTurnOnAccountSecurity?: () => void;
  /** Set while the wallet cannot fund purchases; Buy Robux stays disabled until resolved. */
  isBuyRobuxLocked?: boolean;
  /** Set while the wallet cannot withdraw; Transfer stays disabled until resolved. */
  isTransferLocked?: boolean;
  /** Set while the creator has a request for information to answer in the RFI Center. */
  hasOpenRfi?: boolean;
};

const MaturedOverviewView: React.FC<MaturedOverviewViewProps> = ({
  showNewTransactionLinks,
  walletTarget,
  payoutPausedReason,
  isPayoutStatusLoading = false,
  isWithdrawalLocked = false,
  onTurnOnAccountSecurity,
  isBuyRobuxLocked = false,
  isTransferLocked = false,
  hasOpenRfi = false,
}) => {
  const queryClient = useQueryClient();
  const track = useWalletTelemetry();
  const hasLoggedOverviewRef = useRef(false);
  useEffect(() => {
    if (!hasLoggedOverviewRef.current) {
      hasLoggedOverviewRef.current = true;
      track(logWalletOverviewViewed, {});
    }
  }, [track]);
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
  // Close the dialog when locked so it stays closed once the lock lifts.
  const [wasBuyRobuxLocked, setWasBuyRobuxLocked] = useState(isBuyRobuxLocked);
  if (wasBuyRobuxLocked !== isBuyRobuxLocked) {
    setWasBuyRobuxLocked(isBuyRobuxLocked);
    if (isBuyRobuxLocked) {
      setIsBuyRobuxOpen(false);
    }
  }
  const [wasTransferLocked, setWasTransferLocked] = useState(isTransferLocked);
  if (wasTransferLocked !== isTransferLocked) {
    setWasTransferLocked(isTransferLocked);
    if (isTransferLocked) {
      setWithdrawOpen(false);
    }
  }
  const transferLockedNoticeId = useId();
  /**
   * `key` is bumped for each transfer result so the Snackbar
   * (Figma 29244:734845) re-mounts and re-fires its enter animation
   * + auto-dismiss timer for back-to-back submissions.
   */
  const [transferResult, setTransferResult] = useState<{
    outcome: WithdrawalOutcome;
    key: number;
  } | null>(null);
  const dismissTransferResult = useCallback(() => setTransferResult(null), []);
  /** Parameters of the dialog's `withdrawal_result` success event, joined to the provider's answer. */
  const submittedTransferRef = useRef<WalletTransferTelemetryEvent['params'] | null>(null);
  const showTransferResult = useCallback(
    (outcome: WithdrawalOutcome) => {
      refetchWalletBalance().catch(() => undefined);
      queryClient
        .invalidateQueries({ queryKey: transactionHistoryKeys.all })
        .catch(() => undefined);
      setTransferResult({ outcome, key: Date.now() });
    },
    [queryClient, refetchWalletBalance],
  );
  const handleTransferResult = useCallback(
    (outcome: WithdrawalOutcome) => {
      track(logWalletWithdrawalProviderResult, {
        outcome,
        transferId: submittedTransferRef.current?.transfer_id,
        amountBucket: submittedTransferRef.current?.amount_bucket,
      });
      showTransferResult(outcome);
    },
    [showTransferResult, track],
  );
  const { isWaiting: isWaitingForTransferResult, waitForResult: waitForTransferResult } =
    useWithdrawalResult(walletTarget, handleTransferResult);
  const handleTransferSubmitted = useCallback(
    (_amount: MoneyAttos, { moneyMovementIntentId }: InitiateWithdrawalResponse) => {
      // Runs now as well as on the result, which never arrives if the creator leaves the overview.
      queryClient
        .invalidateQueries({ queryKey: transactionHistoryKeys.all })
        .catch(() => undefined);
      if (moneyMovementIntentId === undefined) {
        // The withdrawal was initiated, but without an id its result cannot be read.
        track(logWalletError, { stage: 'withdrawal_result_missing_id' });
        showTransferResult('accepted');
        return undefined;
      }
      // The generated type says number, but the int64 arrives as a string; it is kept opaque.
      // Returning the wait keeps the transfer dialog open until the provider answers.
      return waitForTransferResult(String(moneyMovementIntentId));
    },
    [queryClient, showTransferResult, track, waitForTransferResult],
  );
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
    enabled: canBuyRobux && !isGroupWallet && !isBuyRobuxLocked,
  });
  const { data: listing } = preferentialProducts;
  // Disabling the query stops fetches but keeps the cached listing, so the lock must also clear it.
  const buyRobuxListing =
    !isGroupWallet &&
    !isBuyRobuxLocked &&
    listing &&
    listing.products.length > 0 &&
    listing.limitResetsAt
      ? { ...listing, limitResetsAt: listing.limitResetsAt }
      : undefined;
  const awaitingPurchaseReturn = useRef(false);
  const handlePurchaseStarted = useCallback(
    ({ price, currencyCode }: PreferentialRateProduct) => {
      awaitingPurchaseReturn.current = true;
      track(logWalletBuyRobuxPurchaseStarted, {
        amountBucket: currencyCode === 'USD' ? getWalletAmountBucket(price) : undefined,
      });
    },
    [track],
  );
  const handlePurchaseResult = useCallback(
    (outcome: 'success') => track(logWalletBuyRobuxResult, { outcome }),
    [track],
  );
  const handleBuyRobuxClick = useCallback(() => track(logWalletBuyRobuxClick, {}), [track]);
  const openBuyRobux = useCallback(() => {
    handleBuyRobuxClick();
    track(logWalletBuyRobuxDialogViewed, {});
    setIsBuyRobuxOpen(true);
  }, [handleBuyRobuxClick, track]);
  const openWithdraw = useCallback(() => {
    track(logWalletWithdrawClick, {});
    setWithdrawOpen(true);
  }, [track]);
  const handleRecentTransactionsClick = useCallback(
    () => track(logWalletRecentTransactionsViewAllClick, {}),
    [track],
  );
  const handleTransferTelemetry = useCallback(
    (event: WalletTransferTelemetryEvent) => {
      if (event.name === 'withdrawal_result' && event.params.outcome === 'success') {
        submittedTransferRef.current = event.params;
      }
      track(logWalletTransferEvent, event);
    },
    [track],
  );
  // Checkout opens in a new tab and the app disables refetch on focus, so refresh on every return
  // once a purchase has started: the creator may come back before finishing checkout.
  const refreshAfterPurchase = useCallback(() => {
    if (!awaitingPurchaseReturn.current) {
      return;
    }
    refetchWalletBalance().catch(() => undefined);
    refetchWorkspaceRobux().catch(() => undefined);
    queryClient.invalidateQueries({ queryKey: transactionHistoryKeys.all }).catch(() => undefined);
    queryClient.invalidateQueries({ queryKey: preferentialRateProductsKey }).catch(() => undefined);
  }, [queryClient, refetchWalletBalance, refetchWorkspaceRobux]);
  useEventListener('focus', refreshAfterPurchase);
  const usdBalance = useMemo(
    () =>
      walletBalance.data?.balances?.find(({ availableAmount }) => availableAmount !== undefined) ??
      null,
    [walletBalance.data?.balances],
  );
  const availableBalance = moneyAttosToNumber(usdBalance?.availableAmount);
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

  // Upcoming payouts exist only for the creator's own wallet, so group wallets omit the card.
  const upcomingPayout = useUpcomingWalletPayout({ enabled: !isGroupWallet });
  const { refetch: refetchUpcomingPayout } = upcomingPayout;
  // A disabled query still returns the personal wallet's cached data, so groups never read it.
  const payouts = isGroupWallet ? undefined : upcomingPayout.data;
  const isWalletRestricted = payouts?.walletRestricted === true;
  // A restricted wallet outranks a tax pause found locally, so that pause waits for the read.
  const isPayoutReadSettled = payouts !== undefined || upcomingPayout.isError;
  const refreshUpcomingPayout = useCallback(() => {
    refetchUpcomingPayout().catch(() => undefined);
  }, [refetchUpcomingPayout]);
  const wasPayoutPaused = useRef(Boolean(payoutPausedReason));
  useEffect(() => {
    if (!isGroupWallet && wasPayoutPaused.current && !payoutPausedReason) {
      refreshUpcomingPayout();
    }
    wasPayoutPaused.current = Boolean(payoutPausedReason);
  }, [isGroupWallet, payoutPausedReason, refreshUpcomingPayout]);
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
        {hasOpenRfi ? <WalletRfiAlert /> : null}
        {onTurnOnAccountSecurity ? (
          <AccountSecurityOffAlert onTurnOn={onTurnOnAccountSecurity} />
        ) : null}
        {payouts?.payoutsPaused && !isWalletRestricted ? <PayoutsPausedAlert /> : null}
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
              {isFinanceActionsPermissionLoading ? (
                <FinanceActionSkeleton />
              ) : canManageFinanceActions && !isFinanceActionsPermissionError ? (
                <div className='flex width-full flex-col gap-small'>
                  {isTransferLocked ? (
                    <span id={transferLockedNoticeId} className='text-label-small content-default'>
                      {tPendingTranslation(
                        "You can't transfer from your wallet right now.",
                        'Explains above a disabled Transfer button that the wallet cannot send money right now. The reason is intentionally not given.',
                        translationKey(
                          'Description.WalletTransferUnavailable',
                          TranslationNamespace.Wallet,
                        ),
                      )}
                    </span>
                  ) : null}
                  <Button
                    variant='Emphasis'
                    size='Medium'
                    isLoading={isWaitingForTransferResult}
                    isDisabled={
                      walletBalanceUnavailable ||
                      onTurnOnAccountSecurity !== undefined ||
                      isTransferLocked ||
                      isWaitingForTransferResult
                    }
                    className='width-full'
                    aria-describedby={isTransferLocked ? transferLockedNoticeId : undefined}
                    onClick={openWithdraw}>
                    {tPendingTranslation(
                      'Transfer',
                      'Button for transferring between wallets.',
                      translationKey('Action.WalletTransfer', TranslationNamespace.Wallet),
                    )}
                  </Button>
                </div>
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
            {isFinanceActionsPermissionLoading ||
            (!isBuyRobuxLocked && preferentialProducts.isLoading) ? (
              <FinanceActionSkeleton />
            ) : isBuyRobuxLocked ? (
              <Button variant='Standard' size='Medium' isDisabled className='width-full'>
                {buyRobuxLabel}
              </Button>
            ) : canBuyRobux && buyRobuxListing ? (
              <Button
                variant='Standard'
                size='Medium'
                className='width-full'
                onClick={openBuyRobux}>
                {buyRobuxLabel}
              </Button>
            ) : canBuyRobux ? (
              <Button asChild variant='Standard' size='Medium' className='width-full'>
                <Link
                  href={BUY_ROBUX_HREF}
                  target='_blank'
                  rel='noopener noreferrer'
                  onClick={handleBuyRobuxClick}>
                  {buyRobuxLabel}
                </Link>
              </Button>
            ) : null}
          </WalletCardSlot>

          {isGroupWallet ? null : (
            <WalletCardSlot
              variant='Standard'
              className='!bg-surface-0 !stroke-thin !stroke-emphasis'
              contentClassName='gap-medium'>
              {isPayoutStatusLoading || (payoutPausedReason && !isPayoutReadSettled) ? (
                <UpcomingWalletPayoutCard variant='loading' />
              ) : payoutPausedReason && !isWalletRestricted ? (
                // Separate keys so the paused card's dialog state doesn't carry over to the active card.
                <UpcomingWalletPayoutCard
                  key='paused'
                  variant='paused'
                  pausedReason={payoutPausedReason}
                  canManageActions={canManageFinanceActions}
                  isManageActionsLoading={isFinanceActionsPermissionLoading}
                />
              ) : upcomingPayout.isError ||
                (payouts?.estimateUnavailable && payouts.inReviewUsd === 0) ? (
                <UpcomingWalletPayoutCard variant='error' onRetry={refreshUpcomingPayout} />
              ) : !payouts ? (
                <UpcomingWalletPayoutCard variant='loading' />
              ) : (
                <UpcomingWalletPayoutCard key='active' variant='payouts' payouts={payouts} />
              )}
            </WalletCardSlot>
          )}
        </WalletCardCarousel>
      </div>

      <RecentWalletAnalytics />

      {showNewTransactionLinks ? (
        <div className='flex width-full flex-col gap-large'>
          <OverviewSectionHeading
            href={transactionHref}
            onClick={handleRecentTransactionsClick}
            title={tPendingTranslation(
              'Recent transactions',
              'Heading for recent Roblox Wallet transactions.',
              translationKey('Heading.RecentWalletTransactions', TranslationNamespace.Wallet),
            )}
          />
          <RecentWalletTransactions groupId={walletTarget?.groupId} />
        </div>
      ) : null}

      {buyRobuxListing ? (
        <BuyRobuxDialog
          open={isBuyRobuxOpen}
          onOpenChange={setIsBuyRobuxOpen}
          products={buyRobuxListing.products}
          purchasedRobux={buyRobuxListing.purchasedRobux}
          limitRobux={buyRobuxListing.limitRobux}
          limitResetsAt={buyRobuxListing.limitResetsAt}
          onPurchaseStarted={handlePurchaseStarted}
          onPurchaseResult={handlePurchaseResult}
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
          onTelemetryEvent={handleTransferTelemetry}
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
          onSubmitted={handleTransferSubmitted}
        />
      ) : null}
      {transferResult !== null ? (
        <Snackbar
          key={transferResult.key}
          icon={
            transferResult.outcome === 'accepted'
              ? 'icon-regular-circle-check'
              : 'icon-regular-circle-x'
          }
          title={
            transferResult.outcome === 'accepted'
              ? tPendingTranslation(
                  'Transfer initiated.',
                  'Confirmation shown after a creator wallet transfer is submitted',
                  translationKey('Message.TransferInitiated', TranslationNamespace.Wallet),
                )
              : tPendingTranslation(
                  'Transfer failed.',
                  'Shown after a creator wallet transfer is rejected or could not be confirmed. No reason is given.',
                  translationKey('Message.TransferFailed', TranslationNamespace.Wallet),
                )
          }
          onClose={dismissTransferResult}
        />
      ) : null}
    </div>
  );
};

export default withTranslation(MaturedOverviewView, [TranslationNamespace.Wallet]);
