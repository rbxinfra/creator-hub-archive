'use client';

import React, {
  useCallback,
  useMemo,
  useState,
  type FunctionComponent,
  type ReactElement,
} from 'react';
import {
  Badge,
  Button,
  Divider,
  Icon,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Skeleton,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import BalanceNumber, { DISPLAY_FONT_CLASS } from './BalanceNumber';
import FinanceActionSkeleton from './FinanceActionSkeleton';
import PaymentPausedDialog from './PaymentPausedDialog';
import type { PayoutEstimate, UpcomingWalletPayouts } from './useUpcomingWalletPayout';

export type PayoutPausedReason = 'taxIncomplete' | 'taxTreaty' | 'taxUnderReview';

type UpcomingWalletPayoutCardProps =
  | { variant: 'loading' }
  | { variant: 'error'; onRetry: () => void }
  | {
      variant: 'paused';
      /** Why this creator's payout is paused. */
      pausedReason: PayoutPausedReason;
      canManageActions?: boolean;
      isManageActionsLoading?: boolean;
    }
  | { variant: 'payouts'; payouts: UpcomingWalletPayouts };

/** Which view the title dropdown shows. Kept in component state, so it resets on reload. */
type PayoutView = 'next' | 'upcoming';

const PAUSED_BADGE_CLASS =
  '!content-[var(--ALPHA-Color-AlertStandard-Foreground,#FD7968)] [&>span]:!content-[var(--ALPHA-Color-AlertStandard-Foreground,#FD7968)]';

const TITLE_CLASS = 'text-title-medium content-default';
const FOOTNOTE_CLASS = 'text-body-small content-default';
const CARD_LAYOUT_CLASS = 'flex height-full flex-col justify-between gap-medium';

const resolveLocale = (locale: Locale | null | undefined): Locale =>
  locale === Locale.SimplifiedChineseJV ? Locale.SimplifiedChinese : (locale ?? Locale.English);

const usePayoutFormatting = () => {
  const { locale } = useLocalization();
  const resolvedLocale = resolveLocale(locale);
  return useMemo(() => {
    const currency = new Intl.NumberFormat(resolvedLocale, { style: 'currency', currency: 'USD' });
    const date = new Intl.DateTimeFormat(resolvedLocale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return { currency, formatDate: (value: Date) => date.format(value) };
  }, [resolvedLocale]);
};

const usePayoutCopy = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return useMemo(
    () => ({
      nextWalletPayout: tPendingTranslation(
        'Next wallet payout',
        "Title of the card showing the creator's next wallet payout; also the dropdown option that switches the card to that view",
        translationKey('Heading.NextWalletPayout', TranslationNamespace.Wallet),
      ),
      upcomingPayouts: tPendingTranslation(
        'Upcoming payouts',
        'Title of the wallet payout card while it lists every upcoming payout; also the dropdown option that switches the card to that view',
        translationKey('Heading.UpcomingPayouts', TranslationNamespace.Wallet),
      ),
      payoutViewMenu: tPendingTranslation(
        'Choose which payouts to show',
        'Accessible label for the menu that switches the wallet payout card between the next payout and all upcoming payouts',
        translationKey('Label.PayoutViewMenu', TranslationNamespace.Wallet),
      ),
      estimatedArrival: tPendingTranslation(
        'Estimated arrival',
        'Label for the estimated transfer arrival.',
        translationKey('Label.EstimatedArrival', TranslationNamespace.Wallet),
      ),
      nextPayout: tPendingTranslation(
        'Next payout',
        'Row label for the next upcoming wallet payout in the list of upcoming payouts',
        translationKey('Label.NextPayout', TranslationNamespace.Wallet),
      ),
      followingPayout: tPendingTranslation(
        'Following payout',
        'Row label for the wallet payout after the next one in the list of upcoming payouts',
        translationKey('Label.FollowingPayout', TranslationNamespace.Wallet),
      ),
      stillInReview: tPendingTranslation(
        'Still in review',
        'Row label for earnings that are still being reviewed before they are scheduled into a wallet payout',
        translationKey('Label.StillInReview', TranslationNamespace.Wallet),
      ),
      stillInReviewDetail: tPendingTranslation(
        'Joins a future payout once cleared',
        'Explains that earnings still in review are added to a later wallet payout once the review clears',
        translationKey('Description.StillInReviewJoinsPayout', TranslationNamespace.Wallet),
      ),
      payoutDestination: tPendingTranslation(
        'Earnings land in your available balance. Estimates shown are after any applicable tax withholding.',
        'Explains where an upcoming wallet payout is deposited and that the estimate is after tax withholding',
        translationKey('Description.PayoutDestinationPostTax', TranslationNamespace.Wallet),
      ),
      noRobuxYet: tPendingTranslation(
        "You haven't earned any Robux yet since the last payout.",
        'Empty-state message when no Robux has been earned since the previous wallet payout',
        translationKey('Description.NoRobuxSinceTheLastPayout', TranslationNamespace.Wallet),
      ),
      unavailable: tPendingTranslation(
        'Unavailable',
        'Fallback when a wallet amount is unavailable.',
        translationKey('Label.AmountUnavailable', TranslationNamespace.Wallet),
      ),
      loadFailed: tPendingTranslation(
        'Failed to load balance, please try again.',
        'Message shown in the wallet payout card when the upcoming payout estimate could not be loaded',
        translationKey('Description.PayoutEstimateLoadFailed', TranslationNamespace.Wallet),
      ),
      retry: tPendingTranslation(
        'Retry',
        'Button that retries loading finance overview data.',
        translationKey('Action.RetryFinanceOverview', TranslationNamespace.Wallet),
      ),
      paused: tPendingTranslation(
        'Paused',
        'Status shown when daily wallet payouts are paused',
        translationKey('Label.Paused', TranslationNamespace.Wallet),
      ),
      walletPayoutsPaused: tPendingTranslation(
        'Payouts to your wallet are currently paused.',
        'Alert explaining that payouts to the creator’s wallet are paused; the reason is not shown and the creator cannot resolve it from the card',
        translationKey('Description.WalletPayoutsPaused', TranslationNamespace.Wallet),
      ),
      taxReview: tPendingTranslation(
        "Your tax information is under review. This may take several days. Payouts resume automatically once it's validated.",
        'Explains that wallet payouts are paused while the creator’s tax information is reviewed',
        translationKey('Description.PayoutPausedTaxReview', TranslationNamespace.Wallet),
      ),
      taxPaused: tPendingTranslation(
        'Payout paused based on your tax information.',
        'Alert explaining that the creator’s daily wallet payout is paused because of an issue with their tax information',
        translationKey('Description.PayoutPausedTaxInformation', TranslationNamespace.Wallet),
      ),
      viewIssue: tPendingTranslation(
        'View issue',
        'Button that opens details about a paused wallet payout',
        translationKey('Action.ViewPayoutIssue', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );
};

type PayoutCopy = ReturnType<typeof usePayoutCopy>;

const BelowMinimumFootnote: FunctionComponent<{
  currency: Intl.NumberFormat;
  minimumUsd: number;
}> = ({ currency, minimumUsd }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return (
    <span className={FOOTNOTE_CLASS}>
      {tPendingTranslation(
        "Payout sent once you've earned at least {amount}. Estimates shown are after any applicable tax withholding.",
        'Explains that a wallet payout below the minimum is held until earnings reach it; {amount} is the localized minimum, such as $1.00',
        translationKey('Description.PayoutBelowMinimum', TranslationNamespace.Wallet),
        { amount: currency.format(minimumUsd) },
      )}
    </span>
  );
};

const UnavailablePayoutAmount: FunctionComponent<{ currency: Intl.NumberFormat }> = ({
  currency,
}) => {
  const parts = currency.formatToParts(0);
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

const PausedBadge: FunctionComponent<{ label: string; tone: 'Alert' | 'Warning' }> = ({
  label,
  tone,
}) => (
  <Badge
    label={label}
    variant={tone}
    size='Small'
    shape='Pill'
    // A red Alert badge takes the error icon, matching Foundation's Alert; the warning triangle
    // stays with the yellow Warning tone.
    icon={tone === 'Alert' ? 'icon-filled-circle-x' : 'icon-filled-triangle-exclamation'}
    className={tone === 'Alert' ? PAUSED_BADGE_CLASS : undefined}
  />
);

/** Title with no amount, for states where the card has no estimate to show. */
const PausedHeader: FunctionComponent<{
  copy: PayoutCopy;
  currency: Intl.NumberFormat;
  tone: 'Alert' | 'Warning';
}> = ({ copy, currency, tone }) => (
  <div className='flex items-start justify-between gap-small'>
    <div className='flex flex-col gap-small'>
      <span className={TITLE_CLASS}>{copy.nextWalletPayout}</span>
      <UnavailablePayoutAmount currency={currency} />
    </div>
    <PausedBadge label={copy.paused} tone={tone} />
  </div>
);

const PayoutViewSwitcher: FunctionComponent<{
  copy: PayoutCopy;
  view: PayoutView;
  onViewChange: (view: PayoutView) => void;
}> = ({ copy, view, onViewChange }) => {
  const [open, setOpen] = useState(false);
  const selectNext = useCallback(() => {
    onViewChange('next');
    setOpen(false);
  }, [onViewChange]);
  const selectUpcoming = useCallback(() => {
    onViewChange('upcoming');
    setOpen(false);
  }, [onViewChange]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        {/*
          The title is the trigger, so the Utility button drops its padding, fixed height and the
          vertical padding of its inner label span, which would otherwise offset the 20px title row.
        */}
        <Button
          variant='Utility'
          size='Small'
          className='self-start !padding-none !height-fit content-default [&>span>span]:!padding-y-none'>
          <span className='flex items-center gap-xsmall'>
            <span className={TITLE_CLASS}>
              {view === 'next' ? copy.nextWalletPayout : copy.upcomingPayouts}
            </span>
            <Icon name='icon-regular-chevron-small-down' size='Medium' />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='start'
        sideOffset={4}
        ariaLabel={copy.payoutViewMenu}
        onOpenAutoFocus={(event) => {
          const isTouchDevice = window.matchMedia?.('(pointer: coarse)')?.matches;
          const isKeyboard = document.activeElement?.matches(':focus-visible');
          if (isTouchDevice && !isKeyboard) {
            event.preventDefault();
            return;
          }
          if (event.currentTarget instanceof HTMLElement) {
            const selectedItem = event.currentTarget.querySelector<HTMLElement>(
              '[role="menuitemcheckbox"][aria-checked="true"]',
            );
            if (selectedItem) {
              event.preventDefault();
              selectedItem.focus();
            }
          }
        }}>
        <Menu size='Medium' className='min-width-[225px]'>
          <MenuSection>
            <MenuItem
              value='next'
              title={copy.nextWalletPayout}
              isChecked={view === 'next'}
              onSelect={selectNext}
            />
            <MenuItem
              value='upcoming'
              title={copy.upcomingPayouts}
              isChecked={view === 'upcoming'}
              onSelect={selectUpcoming}
            />
          </MenuSection>
        </Menu>
      </PopoverContent>
    </Popover>
  );
};

const NextPayoutView: FunctionComponent<{
  title: ReactElement;
  payout: PayoutEstimate;
  copy: PayoutCopy;
}> = ({ title, payout, copy }) => {
  const { currency, formatDate } = usePayoutFormatting();
  return (
    <div className={CARD_LAYOUT_CLASS}>
      <div className='flex min-width-0 flex-col gap-small'>
        {title}
        <BalanceNumber>{currency.format(payout.amountUsd)}</BalanceNumber>
      </div>
      <div className='flex flex-col gap-small'>
        {payout.estimatedArrival && (
          <div className='flex flex-col gap-medium'>
            <div className='flex items-center justify-between gap-small text-label-small'>
              <span className='content-muted'>{copy.estimatedArrival}</span>
              <span className='content-emphasis'>{formatDate(payout.estimatedArrival)}</span>
            </div>
            <Divider />
          </div>
        )}
        {/* Without the wallet's minimum, the footnote can't name it, so it keeps the default copy. */}
        {payout.isBelowMinimum && payout.minimumUsd !== undefined ? (
          <BelowMinimumFootnote currency={currency} minimumUsd={payout.minimumUsd} />
        ) : (
          <span className={FOOTNOTE_CLASS}>{copy.payoutDestination}</span>
        )}
      </div>
    </div>
  );
};

type PayoutRow = { key: string; label: string; detail?: string; amount: string };

const UpcomingPayoutsView: FunctionComponent<{
  title: ReactElement;
  payouts: UpcomingWalletPayouts;
  copy: PayoutCopy;
}> = ({ title, payouts, copy }) => {
  const { currency, formatDate } = usePayoutFormatting();
  const rows: PayoutRow[] = [];
  if (payouts.estimateUnavailable) {
    rows.push({ key: 'estimate', label: copy.nextPayout, amount: copy.unavailable });
  }
  if (payouts.next) {
    rows.push({
      key: 'next',
      label: copy.nextPayout,
      detail: payouts.next.estimatedArrival && formatDate(payouts.next.estimatedArrival),
      amount: currency.format(payouts.next.amountUsd),
    });
  }
  if (payouts.following) {
    rows.push({
      key: 'following',
      label: copy.followingPayout,
      detail: payouts.following.estimatedArrival && formatDate(payouts.following.estimatedArrival),
      amount: currency.format(payouts.following.amountUsd),
    });
  }
  // Hidden at $0. With no payouts either, the card shows the no-earnings state instead.
  if (payouts.inReviewUsd > 0) {
    rows.push({
      key: 'review',
      label: copy.stillInReview,
      detail: copy.stillInReviewDetail,
      amount: currency.format(payouts.inReviewUsd),
    });
  }

  return (
    <div className='flex height-full flex-col gap-large'>
      {title}
      <div className='flex flex-col gap-medium'>
        {rows.map((row, index) => (
          <React.Fragment key={row.key}>
            {index > 0 && <Divider />}
            <div className='flex items-center justify-between gap-small'>
              <div className='flex min-width-0 flex-col gap-xxsmall'>
                <span className='text-label-small content-default'>{row.label}</span>
                {row.detail && <span className='text-body-small content-muted'>{row.detail}</span>}
              </div>
              <span className='text-title-medium content-emphasis'>{row.amount}</span>
            </div>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

const PayoutsCard: FunctionComponent<{ payouts: UpcomingWalletPayouts }> = ({ payouts }) => {
  const [view, setView] = useState<PayoutView>('next');
  const copy = usePayoutCopy();
  const { currency } = usePayoutFormatting();

  if (payouts.walletRestricted) {
    return (
      <div className={CARD_LAYOUT_CLASS}>
        <PausedHeader copy={copy} currency={currency} tone='Alert' />
        <span className='text-label-small content-system-alert'>{copy.walletPayoutsPaused}</span>
      </div>
    );
  }

  const { next, following, inReviewUsd } = payouts;

  if (!next && !following && inReviewUsd === 0) {
    return (
      <div className={CARD_LAYOUT_CLASS}>
        <div className='flex min-width-0 flex-col gap-small'>
          <span className={TITLE_CLASS}>{copy.nextWalletPayout}</span>
          <BalanceNumber>{currency.format(0)}</BalanceNumber>
        </div>
        <span className={FOOTNOTE_CLASS}>{copy.noRobuxYet}</span>
      </div>
    );
  }

  // Without a next payout the "Next wallet payout" view would be empty, so the list is the only
  // view and there is no dropdown. With neither payout, the list holds just the in-review row.
  if (!next) {
    return (
      <UpcomingPayoutsView
        title={<span className={TITLE_CLASS}>{copy.upcomingPayouts}</span>}
        payouts={payouts}
        copy={copy}
      />
    );
  }

  // With only the next payout, the list would repeat it in a single row, so there is no dropdown.
  if (!following && inReviewUsd === 0) {
    return (
      <NextPayoutView
        title={<span className={TITLE_CLASS}>{copy.nextWalletPayout}</span>}
        payout={next}
        copy={copy}
      />
    );
  }

  const switcher = <PayoutViewSwitcher copy={copy} view={view} onViewChange={setView} />;
  return view === 'next' ? (
    <NextPayoutView title={switcher} payout={next} copy={copy} />
  ) : (
    <UpcomingPayoutsView title={switcher} payouts={payouts} copy={copy} />
  );
};

const PausedCard: FunctionComponent<{
  pausedReason: PayoutPausedReason;
  canManageActions: boolean;
  isManageActionsLoading: boolean;
}> = ({ pausedReason, canManageActions, isManageActionsLoading }) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const openDialog = useCallback(() => setDialogOpen(true), []);
  const copy = usePayoutCopy();
  const { currency } = usePayoutFormatting();

  if (pausedReason === 'taxUnderReview') {
    return (
      <div className={CARD_LAYOUT_CLASS}>
        <PausedHeader copy={copy} currency={currency} tone='Warning' />
        <span className='text-label-small content-default'>{copy.taxReview}</span>
      </div>
    );
  }

  const isTreaty = pausedReason === 'taxTreaty';
  return (
    <>
      <div className={CARD_LAYOUT_CLASS}>
        <PausedHeader copy={copy} currency={currency} tone={isTreaty ? 'Warning' : 'Alert'} />
        <div className='flex width-full flex-col [gap:var(--size-250)]'>
          <span
            className={`text-label-small ${isTreaty ? 'content-system-warning' : 'content-system-alert'}`}>
            {copy.taxPaused}
          </span>
          {isManageActionsLoading ? (
            <FinanceActionSkeleton />
          ) : canManageActions ? (
            <Button variant='Standard' size='Medium' className='width-full' onClick={openDialog}>
              {copy.viewIssue}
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
};

/** Skeleton sizes in px, from the Figma "Loading refined" frame, so content lands where they were. */
const SKELETON = {
  title: { width: 168, height: 16 },
  amount: { width: 140, height: 32 },
  description: { width: '100%', height: 12 },
  descriptionShort: { width: 200, height: 12 },
} as const;

const LoadingCard: FunctionComponent = () => (
  <div className={CARD_LAYOUT_CLASS} aria-busy='true'>
    <div className='flex flex-col gap-medium'>
      <Skeleton variant='Text' isAnimated {...SKELETON.title} />
      <Skeleton variant='Rectangle' isAnimated {...SKELETON.amount} />
    </div>
    <div className='flex flex-col gap-small'>
      <Skeleton variant='Text' isAnimated {...SKELETON.description} />
      <Skeleton variant='Text' isAnimated {...SKELETON.descriptionShort} />
    </div>
  </div>
);

const ErrorCard: FunctionComponent<{ onRetry: () => void }> = ({ onRetry }) => {
  const copy = usePayoutCopy();
  return (
    <div className='flex height-full flex-col gap-large'>
      <span className={TITLE_CLASS}>{copy.nextWalletPayout}</span>
      <div role='alert' className='flex grow flex-col items-center justify-center gap-medium'>
        <span className={`${FOOTNOTE_CLASS} text-align-x-center`}>{copy.loadFailed}</span>
        <Button variant='Standard' size='Small' onClick={onRetry}>
          {copy.retry}
        </Button>
      </div>
    </div>
  );
};

const UpcomingWalletPayoutCard: FunctionComponent<UpcomingWalletPayoutCardProps> = (props) => {
  if (props.variant === 'loading') {
    return <LoadingCard />;
  }
  if (props.variant === 'error') {
    return <ErrorCard onRetry={props.onRetry} />;
  }
  if (props.variant === 'paused') {
    return (
      <PausedCard
        pausedReason={props.pausedReason}
        canManageActions={props.canManageActions ?? true}
        isManageActionsLoading={props.isManageActionsLoading ?? false}
      />
    );
  }
  return <PayoutsCard payouts={props.payouts} />;
};

export default withTranslation(UpcomingWalletPayoutCard, [TranslationNamespace.Wallet]);
