'use client';

import React, { useState } from 'react';
import { Badge, Button } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import InfoTooltip from '@modules/creator-wallets/components/InfoTooltip';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { UpcomingWalletPayoutMock } from '../types/maturedOverview';
import BalanceNumber, { DISPLAY_FONT_CLASS } from './BalanceNumber';
import FinanceActionSkeleton from './FinanceActionSkeleton';
import PaymentPausedDialog from './PaymentPausedDialog';

export type PayoutPausedReason = 'taxIncomplete' | 'taxTreaty' | 'taxUnderReview';

type UpcomingWalletPayoutCardProps = {
  payout: Pick<UpcomingWalletPayoutMock, 'status' | 'amountUsd'> & { estimatedArrival?: Date };
  /** Why a paused payout is paused. @default 'taxIncomplete' */
  pausedReason?: PayoutPausedReason;
  canManageActions?: boolean;
  isManageActionsLoading?: boolean;
};

const formatArrival = (date: Date, locale: Locale): string =>
  date.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const PayoutAmount = ({ value }: { value: string }) => <BalanceNumber>{value}</BalanceNumber>;

const PAUSED_BADGE_CLASS =
  '!content-[var(--ALPHA-Color-AlertStandard-Foreground,#FD7968)] [&>span]:!content-[var(--ALPHA-Color-AlertStandard-Foreground,#FD7968)]';

const UnavailablePayoutAmount = ({ formatter }: { formatter: Intl.NumberFormat }) => {
  const parts = formatter.formatToParts(0);
  const currencyIndex = parts.findIndex(({ type }) => type === 'currency');
  const amountIndex = parts.findIndex(({ type }) => type === 'integer');
  const symbol = <BalanceNumber>{parts[currencyIndex]?.value}</BalanceNumber>;
  const unavailable = (
    <span className={`text-heading-large content-muted ${DISPLAY_FONT_CLASS} [font-weight:400]`}>
      —
    </span>
  );

  return (
    <div className='flex items-baseline gap-xsmall'>
      {currencyIndex < amountIndex ? symbol : unavailable}
      {currencyIndex < amountIndex ? unavailable : symbol}
    </div>
  );
};

const UpcomingWalletPayoutCard: React.FC<UpcomingWalletPayoutCardProps> = ({
  payout,
  pausedReason = 'taxIncomplete',
  canManageActions = true,
  isManageActionsLoading = false,
}) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { locale } = useLocalization();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const resolvedLocale =
    locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);
  const currencyFormatter = React.useMemo(
    () =>
      new Intl.NumberFormat(resolvedLocale, {
        style: 'currency',
        currency: 'USD',
      }),
    [resolvedLocale],
  );
  const title = tPendingTranslation(
    'Upcoming wallet payout',
    'Title of the card showing the creator’s next wallet payout',
    translationKey('Heading.UpcomingWalletPayout', TranslationNamespace.Wallet),
  );
  const titleTooltip = tPendingTranslation(
    'Your final payout may differ from this estimate.',
    'Tooltip explaining that the upcoming wallet payout is an estimate',
    translationKey('Description.UpcomingWalletPayoutEstimate', TranslationNamespace.Wallet),
  );

  if (payout.status === 'paused' && pausedReason === 'taxUnderReview') {
    return (
      <div className='flex height-full flex-col justify-between gap-medium'>
        <div className='flex items-start justify-between gap-small'>
          <div className='flex flex-col gap-small'>
            <span className='text-title-medium content-muted'>{title}</span>
            <UnavailablePayoutAmount formatter={currencyFormatter} />
          </div>
          <Badge
            label={tPendingTranslation(
              'Paused',
              'Status shown when daily wallet payouts are paused',
              translationKey('Label.Paused', TranslationNamespace.Wallet),
            )}
            variant='Warning'
            size='Small'
            shape='Pill'
            icon='icon-filled-triangle-exclamation'
          />
        </div>
        <span className='text-label-small content-default'>
          {tPendingTranslation(
            "Your tax information is under review. This may take several days. Payouts resume automatically once it's validated.",
            'Explains that wallet payouts are paused while the creator’s tax information is reviewed',
            translationKey('Description.PayoutPausedTaxReview', TranslationNamespace.Wallet),
          )}
        </span>
      </div>
    );
  }

  if (payout.status === 'paused') {
    const isTreaty = pausedReason === 'taxTreaty';
    return (
      <>
        <div className='flex height-full flex-col justify-between gap-medium'>
          <div className='flex items-start justify-between gap-small'>
            <div className='flex flex-col gap-small'>
              <span className='text-title-medium content-muted'>{title}</span>
              <UnavailablePayoutAmount formatter={currencyFormatter} />
            </div>
            <Badge
              label={tPendingTranslation(
                'Paused',
                'Status shown when daily wallet payouts are paused',
                translationKey('Label.Paused', TranslationNamespace.Wallet),
              )}
              variant={isTreaty ? 'Warning' : 'Alert'}
              size='Small'
              shape='Pill'
              icon='icon-filled-triangle-exclamation'
              className={isTreaty ? undefined : PAUSED_BADGE_CLASS}
            />
          </div>
          <div className='flex width-full flex-col [gap:var(--size-250)]'>
            <span
              className={`text-label-small ${isTreaty ? 'content-system-warning' : 'content-system-alert'}`}>
              {tPendingTranslation(
                'Payout paused based on your tax information.',
                'Alert explaining that the creator’s daily wallet payout is paused because of an issue with their tax information',
                translationKey(
                  'Description.PayoutPausedTaxInformation',
                  TranslationNamespace.Wallet,
                ),
              )}
            </span>
            {isManageActionsLoading ? (
              <FinanceActionSkeleton />
            ) : canManageActions ? (
              <Button
                variant='Standard'
                size='Medium'
                className='width-full'
                onClick={() => setDialogOpen(true)}>
                {tPendingTranslation(
                  'View issue',
                  'Button that opens details about a paused wallet payout',
                  translationKey('Action.ViewPayoutIssue', TranslationNamespace.Wallet),
                )}
              </Button>
            ) : null}
          </div>
        </div>
        <PaymentPausedDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          reason={isTreaty ? 'taxTreaty' : 'taxIncomplete'}
        />
      </>
    );
  }

  if (payout.status === 'none') {
    return (
      <div className='flex height-full flex-col justify-between gap-medium'>
        <div className='flex min-width-0 flex-col gap-small'>
          <span className='text-title-medium content-muted'>{title}</span>
          <PayoutAmount value={currencyFormatter.format(0)} />
        </div>
        <span className='text-label-small content-muted'>
          {tPendingTranslation(
            "You haven't earned any Robux yet since the last payout.",
            'Empty-state message when no Robux has been earned since the previous wallet payout',
            translationKey('Description.NoRobuxSinceTheLastPayout', TranslationNamespace.Wallet),
          )}
        </span>
      </div>
    );
  }

  return (
    <div className='flex height-full flex-col justify-between gap-medium'>
      <div className='flex min-width-0 flex-col gap-small'>
        <div className='flex items-center gap-xsmall'>
          <span className='text-title-medium content-muted'>{title}</span>
          <InfoTooltip
            position='bottom-start'
            title={titleTooltip}
            ariaLabel={titleTooltip}
            contentClassName='text-wrap text-truncate-none no-clip text-align-x-left max-width-[200px]'
            iconAriaLabel={titleTooltip}
            iconClassName='content-muted cursor-help'
          />
        </div>
        <PayoutAmount value={currencyFormatter.format(payout.amountUsd)} />
      </div>
      <div className='flex flex-col gap-xsmall'>
        {payout.estimatedArrival && (
          <span className='text-label-small content-muted'>
            {tPendingTranslation(
              'Estimated arrival: {date}',
              'Estimated arrival date for an upcoming wallet payout; {date} is a localized date',
              translationKey('Label.EstimatedPayoutArrival', TranslationNamespace.Wallet),
              { date: formatArrival(payout.estimatedArrival, resolvedLocale) },
            )}
          </span>
        )}
        <span className='text-label-small content-muted'>
          {tPendingTranslation(
            'Earnings land in your available balance.',
            'Explains where an upcoming wallet payout will be deposited',
            translationKey('Description.PayoutDestination', TranslationNamespace.Wallet),
          )}
        </span>
      </div>
    </div>
  );
};

export default withTranslation(UpcomingWalletPayoutCard, [TranslationNamespace.Wallet]);
