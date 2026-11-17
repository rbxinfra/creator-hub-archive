'use client';

import React, { useCallback } from 'react';
import Link from 'next/link';
import { Button, Card, Link as FoundationLink, Icon, Skeleton } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { RobloxWalletRoute } from '@modules/creator-wallets/consts/robloxWalletRoutes';
import { useWalletTelemetry } from '@modules/creator-wallets/hooks/useWalletTelemetry';
import { useWorkspaceRobuxBalance } from '@modules/creator-wallets/hooks/useWorkspaceRobuxBalance';
import { logWalletNavClick } from '@modules/creator-wallets/utils/walletTelemetry';
import ThemedImage from '@modules/miscellaneous/components/ThemedImage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { BUY_ROBUX_CTX_CREATOR_HUB, getBuyRobuxUrl } from '@modules/miscellaneous/urls/www';
import CashAnalyticsIllustrationDark from '../../images/cashanalytics_dark.svg';
import CashAnalyticsIllustrationLight from '../../images/cashanalytics_light.svg';
import BalanceNumber, { DISPLAY_FONT_CLASS } from '../BalanceNumber';
import FinanceActionSkeleton from '../FinanceActionSkeleton';
import FinanceLoadError from '../FinanceLoadError';
import { useCanManageFinanceActions } from '../useCanManageFinanceActions';
import WalletCardCarousel, { WalletCardSlot } from '../WalletCardCarousel';

const BUY_ROBUX_HREF = getBuyRobuxUrl(BUY_ROBUX_CTX_CREATOR_HUB);

/** Next SVG imports are typed inconsistently (`string` vs `any`); normalize for img src. */
const svgHref = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * Roblox Wallet card uses a slightly larger oversized "$" + em-dash placeholder.
 * Sizes don't map to a single ALPHA token.
 */
const ROBLOX_CASH_DOLLAR_STYLE: React.CSSProperties = {
  fontWeight: 700,
  fontSize: 31,
  lineHeight: '36px',
};
const ROBLOX_CASH_PLACEHOLDER_STYLE: React.CSSProperties = {
  fontWeight: 400,
  fontSize: 34,
  lineHeight: '39px',
  opacity: 0.4,
};

/**
 * Finance Overview — wallet *not yet created* state. Two wallet cards plus a
 * "Roblox Wallet promo" panel that pitches the Roblox Wallet feature set.
 *
 * Typography mapping (Foundation Tailwind ↔ ALPHA tokens):
 *   - Card headers ("Roblox Wallet", "Robux balance") : text-title-medium / content-muted
 *   - Card body ("Your earnings…")                  : text-body-medium  / content-default
 *   - Promo heading                                 : text-heading-small / content-emphasis
 *   - Promo body                                    : text-body-medium   / content-emphasis
 *   - Balance numbers                               : shared BalanceNumber component
 */
const UnverifiedOverviewView: React.FC = () => {
  const { locale } = useLocalization();
  const {
    canManageFinanceActions,
    isFinanceActionsPermissionError,
    isFinanceActionsPermissionLoading,
  } = useCanManageFinanceActions();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const trackWalletEvent = useWalletTelemetry();
  const handleGetStartedClick = useCallback(
    () =>
      trackWalletEvent(logWalletNavClick, {
        entryPoint: 'overview_get_started',
        hasWalletAccount: false,
      }),
    [trackWalletEvent],
  );
  const handleLearnMoreClick = useCallback(
    () =>
      trackWalletEvent(logWalletNavClick, {
        entryPoint: 'overview_learn_more',
        hasWalletAccount: false,
      }),
    [trackWalletEvent],
  );
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);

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
    <div className='flex width-full flex-col [gap:var(--size-800)]'>
      <div className='flex width-full flex-col gap-medium'>
        <WalletCardCarousel previousLabel={previousCardLabel} nextLabel={nextCardLabel}>
          <WalletCardSlot>
            <div className='flex flex-col gap-xsmall'>
              <span className='text-title-medium content-muted'>
                {tPendingTranslation(
                  'Roblox Wallet',
                  'Heading for the Roblox Wallet summary card.',
                  translationKey('Heading.WalletSummaryCard', TranslationNamespace.Wallet),
                )}
              </span>
              <div className='flex items-center gap-xsmall'>
                <span
                  className={`content-emphasis ${DISPLAY_FONT_CLASS}`}
                  style={ROBLOX_CASH_DOLLAR_STYLE}>
                  $
                </span>
                <span
                  className={`content-emphasis ${DISPLAY_FONT_CLASS}`}
                  style={ROBLOX_CASH_PLACEHOLDER_STYLE}>
                  —
                </span>
              </div>
            </div>
            {/* Body copy + CTA are grouped so the description sits 12px above the
              button instead of floating mid-card from `justify-between`. */}
            <div className='flex flex-col gap-medium'>
              <span className='text-body-medium content-default'>
                {tPendingTranslation(
                  'Your earnings, deposited directly as USD',
                  'Description of the Roblox Wallet shown before setup.',
                  translationKey('Description.WalletEarningsUsd', TranslationNamespace.Wallet),
                )}
              </span>
              {isFinanceActionsPermissionLoading ? (
                <FinanceActionSkeleton />
              ) : canManageFinanceActions && !isFinanceActionsPermissionError ? (
                <Button asChild variant='Emphasis' size='Medium' className='width-full'>
                  <Link
                    href={RobloxWalletRoute}
                    onClick={handleGetStartedClick}
                    className='flex items-center justify-center text-align-x-center [text-decoration:none]'>
                    {tPendingTranslation(
                      'Get started',
                      'Button that starts or resumes Roblox Wallet setup.',
                      translationKey('Action.GetStartedWalletSetup', TranslationNamespace.Wallet),
                    )}
                  </Link>
                </Button>
              ) : null}
            </div>
          </WalletCardSlot>

          <WalletCardSlot contentClassName='gap-medium'>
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

      {/* Roblox Wallet promo panel — bordered card with illustration, headline,
          body copy and a Learn more CTA. Replaces the previous locked
          metrics/chart preview that sat behind the overlay. */}
      <Card
        variant='Standard'
        className='!stroke-emphasis !radius-medium [&>div>div]:!padding-x-xxlarge [&>div>div]:![padding-block:var(--size-800)]'>
        <div className='flex flex-col items-center justify-center gap-xxlarge text-align-x-center'>
          <ThemedImage
            lightSrc={svgHref(CashAnalyticsIllustrationLight)}
            darkSrc={svgHref(CashAnalyticsIllustrationDark)}
            alt=''
            className='width-full max-width-[266px] [height:auto] [opacity:0.9]'
          />
          <div className='flex width-full max-width-[548px] flex-col items-center gap-small'>
            <h2 className='margin-none text-heading-small content-emphasis'>
              {tPendingTranslation(
                'Access to business analytics and cash transactions',
                'Heading for the Roblox Wallet benefits panel.',
                translationKey('Heading.WalletBusinessBenefits', TranslationNamespace.Wallet),
              )}
            </h2>
            <span className='text-body-medium content-emphasis'>
              {tPendingTranslation(
                'With Roblox Wallet, you can earn directly in USD and unlock automated payouts.',
                'Description of the Roblox Wallet benefits.',
                translationKey('Description.WalletBusinessBenefits', TranslationNamespace.Wallet),
              )}
            </span>
          </div>
          <FoundationLink asChild color='Emphasis' underline='always'>
            <Link
              href={RobloxWalletRoute}
              onClick={handleLearnMoreClick}
              className='text-label-medium'>
              {tPendingTranslation(
                'Learn more',
                'Button that opens more information about Roblox Wallet.',
                translationKey('Action.LearnMoreWalletOverview', TranslationNamespace.Wallet),
              )}
            </Link>
          </FoundationLink>
        </div>
      </Card>
    </div>
  );
};

export default withTranslation(UnverifiedOverviewView, [TranslationNamespace.Wallet]);
