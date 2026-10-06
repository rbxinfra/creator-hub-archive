'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import type { WalletTarget } from '@rbx/creator-wallets/core';
import { WalletTransferDialog } from '@rbx/creator-wallets/transfer';
import { Button, Card, Icon, Skeleton } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useWalletBalance } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import { useWorkspaceRobuxBalance } from '@modules/creator-wallets/hooks/useWorkspaceRobuxBalance';
import ThemedImage from '@modules/miscellaneous/components/ThemedImage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { BUY_ROBUX_CTX_CREATOR_HUB, getBuyRobuxUrl } from '@modules/miscellaneous/urls/www';
import CashIllustrationDark from '../../images/cash_dark.svg';
import CashIllustrationLight from '../../images/cash_light.svg';
import LineChartIllustrationDark from '../../images/line_chart_dark.svg';
import LineChartIllustrationLight from '../../images/line_chart_light.svg';
import BalanceNumber from '../BalanceNumber';
import FinanceActionSkeleton from '../FinanceActionSkeleton';
import FinanceActionsPermissionAlert from '../FinanceActionsPermissionAlert';
import FinanceLoadError from '../FinanceLoadError';
import OverviewSectionHeading from '../OverviewSectionHeading';
import { useCanManageFinanceActions } from '../useCanManageFinanceActions';
import { useWalletTransferCopy } from '../useWalletTransferCopy';
import { AvailableBalanceSkeleton, PendingBalanceSkeleton } from '../WalletBalanceSkeletons';
import WalletCardCarousel, { WalletCardSlot } from '../WalletCardCarousel';

const FIAT_CURRENCY_SCALE = 2;
const BUY_ROBUX_HREF = getBuyRobuxUrl(BUY_ROBUX_CTX_CREATOR_HUB);

/** Next SVG imports are typed inconsistently (`string` vs `any`); normalize for img src. */
const svgHref = (value: unknown): string => (typeof value === 'string' ? value : '');

type EmptyStateSectionProps = {
  title: string;
  href?: string;
  body: string;
  /*
    Light/dark illustration sources. Each Figma export bakes in the
    tilted 96×96 rounded-square frame + the icon glyph, so we don't
    construct the frame in JSX — `<ThemedImage>` just swaps the
    appropriate-theme source on a single `<img>`. Decorative
    illustrations, so callers pass `alt=''`.
  */
  illustrationLightSrc: string;
  illustrationDarkSrc: string;
  illustrationAlt: string;
};

/**
 * Bordered empty-state panel used by both the "Analytics in last 7 days" and
 * "Recent transactions" sections (Figma 29235:712072 / 29235:712082).
 *
 * Section heading: ALPHA heading-small (20/24/700/-0.2px).
 * Body: ALPHA body-medium (14/20/400/0).
 */
const EmptyStateSection: React.FC<EmptyStateSectionProps> = ({
  title,
  href,
  body,
  illustrationLightSrc,
  illustrationDarkSrc,
  illustrationAlt,
}) => (
  <div className='flex width-full flex-col gap-xxlarge'>
    {href ? (
      <OverviewSectionHeading href={href} title={title} />
    ) : (
      <h2 className='margin-none text-heading-small content-emphasis'>{title}</h2>
    )}
    <Card
      variant='Standard'
      className='!stroke-emphasis !radius-medium [&>div>div]:!padding-x-xxlarge [&>div>div]:![padding-block:var(--size-800)]'>
      <div className='flex flex-col items-center justify-center gap-large'>
        <ThemedImage
          lightSrc={illustrationLightSrc}
          darkSrc={illustrationDarkSrc}
          alt={illustrationAlt}
          className='block width-[220px] max-width-full [height:auto]'
        />
        <span className='max-width-[480px] text-align-x-center text-body-medium content-default'>
          {body}
        </span>
      </div>
    </Card>
  </div>
);

/**
 * Finance Overview — *active wallet* state. Three cards: account-setup
 * checklist, available USD balance with locked actions, and Robux balance,
 * followed by empty-state placeholders for analytics and recent transactions.
 *
 * Figma: `Creator Wallets MVP` → `MaxWidth=1920px` (29235:712035).
 *
 * Typography mapping (Foundation Tailwind ↔ ALPHA tokens):
 *   - Card 1 heading "Complete account setting": text-heading-small / content-emphasis
 *   - Card 1 task items                        : text-body-medium  / content-emphasis
 *   - Card 2 / 3 header                        : text-title-medium / content-muted
 *   - Card 2 lock-info row                     : text-label-small  / content-default
 *   - Section headings                         : text-heading-small / content-emphasis
 *   - Empty-state body                         : text-body-medium   / content-default
 */
type ActiveOverviewViewProps = {
  showNewTransactionLinks: boolean;
  walletTarget?: WalletTarget;
};

const ActiveOverviewView: React.FC<ActiveOverviewViewProps> = ({
  showNewTransactionLinks,
  walletTarget,
}) => {
  const walletBalance = useWalletBalance(walletTarget);
  const { refetch: refetchWalletBalance } = walletBalance;
  const retryWalletBalance = useCallback(() => {
    refetchWalletBalance().catch(() => undefined);
  }, [refetchWalletBalance]);
  const {
    canManageFinanceActions,
    isFinanceActionsPermissionError,
    isFinanceActionsPermissionLoading,
    retryFinanceActionsPermission,
  } = useCanManageFinanceActions();
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { copy: transferCopy, ready: isTransferCopyReady } = useWalletTransferCopy();
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);
  const balance = React.useMemo(
    () =>
      walletBalance.data?.balances?.find(
        ({ availableAmount, pendingAmount }) =>
          availableAmount !== undefined || pendingAmount !== undefined,
      ),
    [walletBalance.data?.balances],
  );
  const availableAmount = balance?.availableAmount;
  const pendingAmount = balance?.pendingAmount;
  const formatAmount = (amount: typeof availableAmount) =>
    amount
      ? transferCopy.formatMoney(amount)
      : tPendingTranslation(
          'Unavailable',
          'Fallback shown when a wallet balance is unavailable.',
          translationKey('Label.BalanceUnavailable', TranslationNamespace.Wallet),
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
    ? `/dashboard/transactions?tab=wallet&groupId=${encodeURIComponent(walletTarget.groupId)}`
    : '/dashboard/transactions?tab=wallet';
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
  const accountSettingTasks = [
    tPendingTranslation(
      'Set up account security',
      'Account setup checklist item for configuring account security',
      translationKey('Action.SetUpAccountSecurity', TranslationNamespace.Wallet),
    ),
    tPendingTranslation(
      'Complete tax information',
      'Account setup checklist item for completing tax information',
      translationKey('Action.CompleteTaxInformation', TranslationNamespace.Wallet),
    ),
  ];
  /*
    Live Robux balance for the active workspace (personal user vs.
    group), keyed off the top-right "Switch to" account switcher via
    `useCurrentGroup()` inside the hook. While the BEDEV1 currency
    query is in flight we render an inline Skeleton sized to the
    display-font number so the card height doesn't reflow when the
    real value lands.
  */
  const {
    robux: workspaceRobux,
    isLoading: isWorkspaceRobuxLoading,
    isError: isWorkspaceRobuxError,
    refetch: refetchWorkspaceRobux,
  } = useWorkspaceRobuxBalance();
  const formattedRobux =
    workspaceRobux !== null ? workspaceRobux.toLocaleString(resolvedLocale) : '—';

  return (
    <div className='flex width-full flex-col [gap:var(--size-800)]'>
      <div className='flex width-full flex-col gap-medium'>
        {isFinanceActionsPermissionError ? (
          <FinanceActionsPermissionAlert onRetry={retryFinanceActionsPermission} />
        ) : null}
        <WalletCardCarousel previousLabel={previousCardLabel} nextLabel={nextCardLabel}>
          {/* Card 1 — Complete account setting (Figma 29293:810822) */}
          <WalletCardSlot className='!bg-shift-300'>
            <div className='flex flex-col gap-large'>
              <span className='text-heading-small content-emphasis'>
                {tPendingTranslation(
                  'Complete account settings',
                  'Heading for the wallet account setup checklist',
                  translationKey('Heading.CompleteAccountSettings', TranslationNamespace.Wallet),
                )}
              </span>
              <div className='flex flex-col gap-medium'>
                {accountSettingTasks.map((task) => (
                  <div key={task} className='flex items-center gap-small'>
                    <Icon
                      name='icon-regular-circle-check'
                      size='Medium'
                      className='content-muted'
                    />
                    <span className='text-body-medium content-emphasis'>{task}</span>
                  </div>
                ))}
              </div>
            </div>
            {isFinanceActionsPermissionLoading ? (
              <FinanceActionSkeleton />
            ) : canManageFinanceActions && !isFinanceActionsPermissionError ? (
              <Button asChild variant='Emphasis' size='Medium' className='width-full'>
                <Link
                  href='/dashboard/account-information'
                  className='flex width-full items-center justify-center text-align-x-center [text-decoration:none]'>
                  {tPendingTranslation(
                    'Start',
                    'Button that starts account setup from the account checklist.',
                    translationKey('Action.FinishAccountSetup', TranslationNamespace.Wallet),
                  )}
                </Link>
              </Button>
            ) : null}
          </WalletCardSlot>

          {/* Card 2 — Available balance (Figma 29293:810862) */}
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
                <BalanceNumber>{formatAmount(availableAmount)}</BalanceNumber>
              )}
            </div>
            <div className='flex width-full flex-col gap-medium'>
              {walletBalance.isLoading || walletBalance.isSuccess ? (
                <div className='flex items-center gap-xsmall'>
                  <Icon
                    name='icon-regular-circle-i'
                    size='XSmall'
                    className='content-default'
                    aria-hidden='true'
                  />
                  {walletBalance.isLoading ? (
                    <PendingBalanceSkeleton labelClassName='content-default' />
                  ) : (
                    <span className='text-label-small content-default'>
                      {tPendingTranslation(
                        'Pending: {amount}',
                        'Pending wallet amount beneath the available balance.',
                        translationKey('Label.PendingBalanceAmount', TranslationNamespace.Wallet),
                        { amount: formatAmount(pendingAmount) },
                      )}
                    </span>
                  )}
                </div>
              ) : null}
              {/* Single Transfer CTA (Figma 31056:129420) — locked until setup completes. */}
              {isFinanceActionsPermissionLoading ? (
                <FinanceActionSkeleton />
              ) : canManageFinanceActions && !isFinanceActionsPermissionError ? (
                <Button
                  variant='Standard'
                  size='Medium'
                  isDisabled={walletBalance.isError || !availableAmount || !isTransferCopyReady}
                  className='width-full'
                  onClick={() => setIsTransferOpen(true)}>
                  {tPendingTranslation(
                    'Transfer',
                    'Button for transferring between wallets.',
                    translationKey('Action.WalletTransfer', TranslationNamespace.Wallet),
                  )}
                </Button>
              ) : null}
            </div>
          </WalletCardSlot>

          {/* Card 3 — Robux balance (Figma 29293:810876) */}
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
            {isFinanceActionsPermissionLoading ? (
              <FinanceActionSkeleton />
            ) : canManageFinanceActions && !isFinanceActionsPermissionError ? (
              <Button asChild variant='Standard' size='Medium' className='width-full'>
                <Link href={BUY_ROBUX_HREF} target='_blank' rel='noopener noreferrer'>
                  {tPendingTranslation(
                    'Buy Robux',
                    'Button that opens the Robux purchase page.',
                    translationKey('Action.BuyRobux', TranslationNamespace.Wallet),
                  )}
                </Link>
              </Button>
            ) : null}
          </WalletCardSlot>
        </WalletCardCarousel>
      </div>

      {/*
        SVG default-imports resolve to plain URL strings in this
        Next.js setup (PNG imports give `StaticImageData` with `.src`,
        SVG imports do not). Pass the import value directly — using
        `.src` here would resolve to `undefined`.
      */}
      <EmptyStateSection
        title={tPendingTranslation(
          'Analytics in last 7 days',
          'Heading for recent Roblox Wallet analytics.',
          translationKey('Heading.WalletAnalytics', TranslationNamespace.Wallet),
        )}
        href='/dashboard/analytics'
        body={tPendingTranslation(
          'Once you start earning or spending, your charts will appear here.',
          'Empty state shown before Roblox Wallet analytics are available.',
          translationKey('Description.EmptyWalletAnalytics', TranslationNamespace.Wallet),
        )}
        illustrationLightSrc={svgHref(LineChartIllustrationLight)}
        illustrationDarkSrc={svgHref(LineChartIllustrationDark)}
        illustrationAlt=''
      />
      <EmptyStateSection
        title={tPendingTranslation(
          'Recent transactions',
          'Heading for recent Roblox Wallet transactions.',
          translationKey('Heading.RecentWalletTransactions', TranslationNamespace.Wallet),
        )}
        href={showNewTransactionLinks ? transactionHref : undefined}
        body={tPendingTranslation(
          'Once you start earning or spending, your transactions will appear here.',
          'Empty state shown before Roblox Wallet transactions are available.',
          translationKey('Description.EmptyWalletTransactions', TranslationNamespace.Wallet),
        )}
        illustrationLightSrc={svgHref(CashIllustrationLight)}
        illustrationDarkSrc={svgHref(CashIllustrationDark)}
        illustrationAlt=''
      />

      {availableAmount && isTransferCopyReady ? (
        <WalletTransferDialog
          open={isTransferOpen}
          onOpenChange={setIsTransferOpen}
          airwallexEnvironment={process.env.targetEnvironment === 'production' ? 'prod' : 'demo'}
          sourceWallet={{ label: sourceLabel }}
          maxWithdrawAmount={availableAmount}
          currencyScale={FIAT_CURRENCY_SCALE}
          copy={transferCopy}
          walletTarget={walletTarget}
        />
      ) : null}
    </div>
  );
};

export default withTranslation(ActiveOverviewView, [TranslationNamespace.Wallet]);
