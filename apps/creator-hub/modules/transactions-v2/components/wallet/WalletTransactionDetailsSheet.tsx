import { type FC, useId, useMemo } from 'react';
import { FiatMovementType, FiatTransactionItemType } from '@rbx/client-transaction-history-api/v1';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Alert, Button, Icon, IconButton, VisuallyHidden } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import InfoTooltip from '@modules/creator-wallets/components/InfoTooltip';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useTransactionSourceLabel from '../../hooks/useTransactionSourceLabel';
import useVirtualTransactionLabels from '../../hooks/useVirtualTransactionLabels';
import useWalletTransactionLabels from '../../hooks/useWalletTransactionLabels';
import type {
  FiatTransaction,
  PayoutRateEarnings,
  TransactionSource,
  TransactionSourceKind,
  VirtualTransaction,
  WalletPayoutEarnings,
} from '../../types';
import {
  formatFixedPointCurrency,
  formatFixedPointCurrencyMagnitude,
  formatFixedPointWholeNumber,
} from '../../utils/fixedPointFormatting';
import {
  CopyableTransactionId,
  TransactionDetailRow,
  TransactionDetailsSection,
  TransactionListRowClassName,
  formatTransactionDate,
  formatTransactionDateTime,
} from '../shared/TransactionDetailsPrimitives';
import TransactionDetailsSheet from '../shared/TransactionDetailsSheet';
import { TransactionListSkeletonRows } from '../shared/TransactionSkeletons';

export interface WalletTransactionDetailsSheetProps {
  open: boolean;
  transaction: FiatTransaction | null;
  recentTransactions: readonly FiatTransaction[];
  recentLoading?: boolean;
  /** The clicked row's source, which the recent transactions were queried by. */
  recentSource?: TransactionSource;
  payoutSources: readonly VirtualTransaction[];
  detailLoading: boolean;
  detailError: boolean;
  payoutLoading: boolean;
  payoutError: boolean;
  payoutHasNextPage: boolean;
  earningsSummary?: WalletPayoutEarnings | null;
  earningsSummaryOpen?: boolean;
  earningsSummaryLoading?: boolean;
  earningsSummaryError?: boolean;
  onEarningsSummaryOpenChange?: (open: boolean) => void;
  onOpenChange: (open: boolean) => void;
  onRetryDetail: () => void;
  onRetryPayoutSources: () => void;
  onLoadMorePayoutSources: () => void;
  onViewAllRecent: (source: TransactionSource) => void;
  onViewRelatedRobux?: () => void;
  /** The movement's other rows, such as a withdrawal's fee, from `transaction.linkedTransactionIds`. */
  linkedTransactions?: readonly FiatTransaction[];
  linkedLoading?: boolean;
  linkedError?: boolean;
  onRetryLinked?: () => void;
  onViewLinked?: (transaction: FiatTransaction) => void;
}

const MaxPreviewTransactions = 3;
const NoLinkedTransactions: readonly FiatTransaction[] = [];
const RatePerRobuxFractionDigits = 4;
const SignedAmountPattern = /^([+\u2212])\s(.+)$/;

const SourceIcons: Record<TransactionSourceKind, TTailwindIconClass> = {
  user: 'icon-regular-circle-person',
  group: 'icon-regular-circle-person',
  experience: 'icon-regular-controller',
  platform: 'icon-filled-tilt',
  beneficiary: 'icon-regular-building-bank',
  unknown: 'icon-regular-circle-question',
};

const SourceIcon: FC<{ source: TransactionSource }> = ({ source }) => (
  <span
    className={`${source.kind === 'user' ? 'radius-circle' : 'radius-small'} flex size-500 shrink-0 items-center justify-center bg-shift-300`}>
    <Icon name={SourceIcons[source.kind]} size='XSmall' aria-hidden='true' />
  </span>
);

const PayoutPreviewRow: FC<{ transaction: VirtualTransaction; locale: Locale }> = ({
  transaction,
  locale,
}) => {
  const { typeLabel } = useVirtualTransactionLabels();
  const formattedAmount = formatFixedPointCurrency(transaction.amount, locale);
  const amountParts = SignedAmountPattern.exec(formattedAmount);
  return (
    <div className={TransactionListRowClassName}>
      <div className='flex min-width-0 flex-col'>
        <span className='text-title-medium content-emphasis'>{typeLabel(transaction.type)}</span>
        <span className='text-body-small content-default'>
          {formatTransactionDate(transaction.issuedAt, locale)}
        </span>
      </div>
      <span className='flex shrink-0 items-center gap-xsmall text-body-medium content-default'>
        {amountParts !== null && <span>{amountParts[1]}</span>}
        <Icon name='icon-regular-robux' size='Small' aria-hidden='true' />
        <span>{amountParts?.[2] ?? formattedAmount}</span>
      </span>
    </div>
  );
};

const RecentPreviewRow: FC<{
  transaction: FiatTransaction;
  locale: Locale;
  label: string;
}> = ({ transaction, locale, label }) => (
  <div className={TransactionListRowClassName}>
    <div className='flex min-width-0 flex-col'>
      <span className='text-title-medium content-emphasis'>{label}</span>
      <span className='text-body-small content-default'>
        {formatTransactionDate(transaction.issuedAt, locale)}
      </span>
    </div>
    <span className='shrink-0 text-body-medium content-default'>
      {formatFixedPointCurrency(transaction.amount, locale)}
    </span>
  </div>
);

const isWithdrawalFee = ({ movementType, itemType }: FiatTransaction): boolean =>
  itemType === FiatTransactionItemType.Fee && movementType === FiatMovementType.Withdrawal;

const LinkedPreviewRow: FC<{
  title: string;
  subtitle: string;
  amount: string;
  feeTooltip?: string;
  viewLabel: string;
  viewAriaLabel: string;
  onView?: () => void;
}> = ({ title, subtitle, amount, feeTooltip, viewLabel, viewAriaLabel, onView }) => (
  <div className='flex flex-col gap-small'>
    <div className={TransactionListRowClassName}>
      <div className='flex min-width-0 flex-col'>
        <span className='text-title-medium content-emphasis'>{title}</span>
        <span className='text-body-small content-default'>{subtitle}</span>
      </div>
      <span className='flex shrink-0 items-center gap-xsmall text-body-medium content-default'>
        <span>{amount}</span>
        {feeTooltip && (
          <InfoTooltip
            position='bottom-end'
            hasBeak
            title={feeTooltip}
            iconAriaLabel={feeTooltip}
          />
        )}
      </span>
    </div>
    {onView && (
      <Button
        variant='Standard'
        size='Medium'
        className='width-full'
        aria-label={viewAriaLabel}
        onClick={onView}>
        {viewLabel}
      </Button>
    )}
  </div>
);

const InlineError: FC<{ message: string; retryLabel: string; onRetry: () => void }> = ({
  message,
  retryLabel,
  onRetry,
}) => (
  <div className='flex flex-col gap-small'>
    <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
      {message}
    </Alert>
    <Button variant='Standard' size='Small' onClick={onRetry}>
      {retryLabel}
    </Button>
  </div>
);

const RobuxValue: FC<{ magnitude: string; locale: Locale }> = ({ magnitude, locale }) => (
  <span className='flex items-center justify-end gap-xsmall text-body-small content-default'>
    <Icon name='icon-regular-robux' size='XSmall' aria-hidden='true' />
    <span>{formatFixedPointWholeNumber(magnitude, locale)}</span>
  </span>
);

const EarningsSummaryCard: FC<{
  id: string;
  summary: WalletPayoutEarnings | null;
  loading: boolean;
  locale: Locale;
}> = ({ id, summary, loading, locale }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const categoryLabels: Record<PayoutRateEarnings['category'], string> = {
    o18: tPendingTranslation(
      'U.S. 18+ rate',
      'Label for wallet payout earnings valued at the U.S. 18+ payout rate',
      translationKey('Label.WalletO18Rate', TranslationNamespace.Wallet),
    ),
    standardRate: tPendingTranslation(
      'Standard rates',
      'Label for wallet payout earnings valued at the standard payout rate',
      translationKey('Label.WalletStandardRate', TranslationNamespace.Wallet),
    ),
  };
  return (
    <div
      id={id}
      className='flex flex-col gap-large stroke-standard stroke-default radius-medium padding-medium margin-bottom-small'>
      {loading || summary === null ? (
        <>
          <VisuallyHidden>
            <output>
              {tPendingTranslation(
                'Loading earnings breakdown',
                'Wallet payout earnings breakdown loading label',
                translationKey('Loading.EarningsSummary', TranslationNamespace.Wallet),
              )}
            </output>
          </VisuallyHidden>
          <TransactionListSkeletonRows count={MaxPreviewTransactions} />
        </>
      ) : (
        <>
          <div className='flex items-center justify-between gap-medium'>
            <span className='text-title-small content-emphasis'>
              {tPendingTranslation(
                'Total revenue',
                'Label for the total Robux behind a wallet payout',
                translationKey('Label.WalletTotalRevenue', TranslationNamespace.Wallet),
              )}
            </span>
            <RobuxValue magnitude={summary.totalRobuxMagnitude} locale={locale} />
          </div>
          {summary.categories.map((category) => (
            <div key={category.category} className='flex justify-between gap-medium'>
              <div className='flex min-width-0 flex-col'>
                <span className='text-title-small content-emphasis'>
                  {categoryLabels[category.category]}
                </span>
                <span className='text-body-small content-default'>
                  {tPendingTranslation(
                    'Earned at {rate}',
                    'Payout rate per Robux for a wallet payout earnings category',
                    translationKey('Label.WalletEarnedAtRate', TranslationNamespace.Wallet),
                    {
                      rate: formatFixedPointCurrencyMagnitude(
                        category.ratePerRobuxMagnitude,
                        category.currency,
                        locale,
                        RatePerRobuxFractionDigits,
                      ),
                    },
                  )}
                </span>
              </div>
              <div className='flex shrink-0 flex-col items-end'>
                <RobuxValue magnitude={category.robuxMagnitude} locale={locale} />
                <span className='text-title-small content-emphasis'>
                  {formatFixedPointCurrencyMagnitude(
                    category.earnedMagnitude,
                    category.currency,
                    locale,
                  )}
                </span>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
};

const WalletTransactionDetailsSheet: FC<WalletTransactionDetailsSheetProps> = ({
  open,
  transaction,
  recentTransactions,
  recentLoading = false,
  recentSource,
  payoutSources,
  detailLoading,
  detailError,
  payoutLoading,
  payoutError,
  payoutHasNextPage,
  earningsSummary = null,
  earningsSummaryOpen = false,
  earningsSummaryLoading = false,
  earningsSummaryError = false,
  onEarningsSummaryOpenChange,
  onOpenChange,
  onRetryDetail,
  onRetryPayoutSources,
  onLoadMorePayoutSources,
  onViewAllRecent,
  onViewRelatedRobux,
  linkedTransactions = NoLinkedTransactions,
  linkedLoading = false,
  linkedError = false,
  onRetryLinked,
  onViewLinked,
}) => {
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  // Table rows carry no linked IDs, so hold the section's place until the details bring them.
  const showLinkedSkeleton =
    linkedLoading ||
    (detailLoading &&
      transaction?.movementType === FiatMovementType.Withdrawal &&
      transaction.linkedTransactionIds === undefined);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { transactionTypeLabel, statusLabel } = useWalletTransactionLabels();
  const sourceLabel = useTransactionSourceLabel();
  const feeNotRefundable = tPendingTranslation(
    "This fee isn't refunded when a withdrawal fails.",
    'Tooltip on a withdrawal fee row explaining that the fee is kept even if the withdrawal fails',
    translationKey('Description.WithdrawalFeeNotRefundable', TranslationNamespace.Wallet),
  );
  const linkedTitle = (linked: FiatTransaction): string =>
    linked.movementType === FiatMovementType.Withdrawal && !isWithdrawalFee(linked)
      ? tPendingTranslation(
          'Withdrawal to {name}',
          'Title of a related wallet withdrawal in a fee details sheet; {name} is the bank account it was sent to',
          translationKey('Label.WithdrawalToDestination', TranslationNamespace.Wallet),
          { name: sourceLabel(linked.source) },
        )
      : transactionTypeLabel(linked);
  const linkedSubtitle = (linked: FiatTransaction): string =>
    linked.paidAt
      ? tPendingTranslation(
          '{status} · {date}',
          'Status and paid date of a related wallet transaction, such as Paid · Oct 10, 2025, 12:21 pm',
          translationKey('Label.LinkedTransactionStatusDate', TranslationNamespace.Wallet),
          {
            status: statusLabel(linked.status),
            date: formatTransactionDateTime(linked.paidAt, activeLocale),
          },
        )
      : statusLabel(linked.status);
  const earningsSummaryId = useId();
  const retryLabel = tPendingTranslation(
    'Try again',
    'Retry a failed wallet transaction request',
    translationKey('Action.RetryTransactionDetails', TranslationNamespace.Wallet),
  );
  const payoutHeading = tPendingTranslation(
    'Payout source',
    'Heading for wallet payout source transactions',
    translationKey('Heading.PayoutSources', TranslationNamespace.Wallet),
  );
  const payoutRows = useMemo(
    () =>
      payoutSources
        .slice(0, MaxPreviewTransactions)
        .map((source) => (
          <PayoutPreviewRow key={source.id} transaction={source} locale={activeLocale} />
        )),
    [activeLocale, payoutSources],
  );
  const recentRows = useMemo(
    () =>
      transaction === null
        ? []
        : recentTransactions
            .filter((candidate) => candidate.id !== transaction.id)
            .slice(0, MaxPreviewTransactions),
    [recentTransactions, transaction],
  );

  if (transaction === null) {
    return null;
  }
  const idLabel = tPendingTranslation(
    'Transaction ID',
    'Wallet transaction identifier label',
    translationKey('Label.TransactionId', TranslationNamespace.Wallet),
  );
  const canExpandEarnings =
    onEarningsSummaryOpenChange !== undefined &&
    transaction.movementType === FiatMovementType.WalletPayout &&
    !earningsSummaryError;
  const showEarnings = canExpandEarnings && earningsSummaryOpen;

  return (
    <TransactionDetailsSheet
      open={open}
      title={tPendingTranslation(
        'Transaction details',
        'Wallet transaction details sheet title',
        translationKey('Heading.TransactionDetails', TranslationNamespace.Wallet),
      )}
      description={tPendingTranslation(
        'Details for transaction {transactionId}',
        'Accessible wallet transaction detail description',
        translationKey('Aria.TransactionDetails', TranslationNamespace.Wallet),
        { transactionId: transaction.id },
      )}
      closeLabel={tPendingTranslation(
        'Close transaction details',
        'Close wallet transaction details sheet',
        translationKey('Aria.CloseDetails', TranslationNamespace.Wallet),
      )}
      onOpenChange={onOpenChange}>
      <TransactionDetailsSection>
        <span className='text-heading-large content-emphasis'>
          {formatFixedPointCurrency(transaction.amount, activeLocale)}
        </span>
        <div>
          <TransactionDetailRow
            labelTone='default'
            label={tPendingTranslation(
              'From',
              'Wallet transaction source label',
              translationKey('Label.Source', TranslationNamespace.Wallet),
            )}>
            <SourceIcon source={transaction.source} />
            <span className='text-truncate-end'>{sourceLabel(transaction.source)}</span>
          </TransactionDetailRow>
          <TransactionDetailRow
            labelTone='default'
            label={tPendingTranslation(
              'Type',
              'Wallet transaction type label',
              translationKey('Label.Type', TranslationNamespace.Wallet),
            )}>
            <span>{transactionTypeLabel(transaction)}</span>
            {isWithdrawalFee(transaction) && (
              <InfoTooltip
                position='bottom-end'
                hasBeak
                title={feeNotRefundable}
                iconAriaLabel={feeNotRefundable}
              />
            )}
          </TransactionDetailRow>
          {transaction.productName && (
            <TransactionDetailRow
              labelTone='default'
              label={tPendingTranslation(
                'Description',
                'Label for the product bought with a wallet purchase, such as a Robux package',
                translationKey('Label.WalletPurchaseDescription', TranslationNamespace.Wallet),
              )}>
              <span className='text-truncate-end'>{transaction.productName}</span>
            </TransactionDetailRow>
          )}
          <TransactionDetailRow
            labelTone='default'
            label={tPendingTranslation(
              'Status',
              'Wallet transaction status label',
              translationKey('Label.Status', TranslationNamespace.Wallet),
            )}>
            {statusLabel(transaction.status)}
          </TransactionDetailRow>
          <TransactionDetailRow
            labelTone='default'
            label={tPendingTranslation(
              'Date issued',
              'Wallet transaction issue date label',
              translationKey('Label.DateIssued', TranslationNamespace.Wallet),
            )}>
            {formatTransactionDateTime(transaction.issuedAt, activeLocale)}
          </TransactionDetailRow>
          {transaction.paidAt && (
            <TransactionDetailRow
              labelTone='default'
              label={tPendingTranslation(
                'Date paid',
                'Wallet transaction paid date label',
                translationKey('Label.DatePaid', TranslationNamespace.Wallet),
              )}>
              {formatTransactionDateTime(transaction.paidAt, activeLocale)}
            </TransactionDetailRow>
          )}
          <TransactionDetailRow labelTone='default' label={idLabel}>
            <CopyableTransactionId label={idLabel} value={transaction.id} />
          </TransactionDetailRow>
        </div>
      </TransactionDetailsSection>
      {(showLinkedSkeleton || linkedError || linkedTransactions.length > 0) && (
        <TransactionDetailsSection
          heading={tPendingTranslation(
            'Related transaction',
            'Heading for the other rows of the same wallet transaction, such as a withdrawal and its fee',
            translationKey('Heading.WalletLinkedTransactions', TranslationNamespace.Wallet),
          )}>
          {showLinkedSkeleton ? (
            <>
              <VisuallyHidden>
                <output>
                  {tPendingTranslation(
                    'Loading related transactions',
                    'Loading label for the other rows of the same wallet transaction',
                    translationKey('Loading.WalletLinkedTransactions', TranslationNamespace.Wallet),
                  )}
                </output>
              </VisuallyHidden>
              <TransactionListSkeletonRows count={transaction.linkedTransactionIds?.length ?? 1} />
            </>
          ) : (
            <div className='flex flex-col gap-large'>
              {linkedTransactions.map((linked) => (
                <LinkedPreviewRow
                  key={linked.id}
                  title={linkedTitle(linked)}
                  subtitle={linkedSubtitle(linked)}
                  amount={formatFixedPointCurrency(linked.amount, activeLocale)}
                  feeTooltip={isWithdrawalFee(linked) ? feeNotRefundable : undefined}
                  viewLabel={tPendingTranslation(
                    'View details',
                    'Button that opens the details of a related wallet transaction',
                    translationKey('Action.ViewLinkedTransaction', TranslationNamespace.Wallet),
                  )}
                  viewAriaLabel={tPendingTranslation(
                    'View details for {title}',
                    'Accessible label for the button that opens a related wallet transaction; {title} is its title, such as Withdrawal - Fee',
                    translationKey('Aria.ViewLinkedTransaction', TranslationNamespace.Wallet),
                    { title: linkedTitle(linked) },
                  )}
                  onView={onViewLinked ? () => onViewLinked(linked) : undefined}
                />
              ))}
              {linkedError && (
                <InlineError
                  message={tPendingTranslation(
                    'Related transactions could not be loaded.',
                    'Error loading the other rows of the same wallet transaction',
                    translationKey('Error.WalletLinkedTransactions', TranslationNamespace.Wallet),
                  )}
                  retryLabel={retryLabel}
                  onRetry={() => onRetryLinked?.()}
                />
              )}
            </div>
          )}
        </TransactionDetailsSection>
      )}
      {transaction.amountBreakdown && (
        <TransactionDetailsSection
          heading={tPendingTranslation(
            'Summary',
            "Heading for the card showing a wallet transaction's subtotal, U.S. tax withholding, and total",
            translationKey('Heading.WalletAmountSummary', TranslationNamespace.Wallet),
          )}>
          <div>
            <TransactionDetailRow
              label={tPendingTranslation(
                'Subtotal',
                "Label for a wallet transaction's amount before U.S. tax withholding",
                translationKey('Label.WalletSubtotal', TranslationNamespace.Wallet),
              )}>
              {formatFixedPointCurrencyMagnitude(
                transaction.amountBreakdown.grossMagnitude,
                transaction.amountBreakdown.currency,
                activeLocale,
              )}
              {canExpandEarnings && (
                <IconButton
                  variant='Utility'
                  size='XSmall'
                  icon={
                    showEarnings
                      ? 'icon-regular-chevron-small-up'
                      : 'icon-regular-chevron-small-down'
                  }
                  ariaLabel={tPendingTranslation(
                    'Show earnings breakdown',
                    "Accessible toggle for a wallet payout's earnings by payout rate",
                    translationKey('Aria.ToggleEarningsSummary', TranslationNamespace.Wallet),
                  )}
                  aria-expanded={showEarnings}
                  aria-controls={earningsSummaryId}
                  onClick={() => onEarningsSummaryOpenChange?.(!showEarnings)}
                />
              )}
            </TransactionDetailRow>
            {showEarnings && (
              <EarningsSummaryCard
                id={earningsSummaryId}
                summary={earningsSummary}
                loading={earningsSummaryLoading}
                locale={activeLocale}
              />
            )}
            <TransactionDetailRow
              label={tPendingTranslation(
                'U.S. tax withholding',
                'Label for the amount of U.S. tax withheld from a wallet transaction',
                translationKey('Label.WalletTaxWithholding', TranslationNamespace.Wallet),
              )}>
              {`\u2212 ${formatFixedPointCurrencyMagnitude(
                transaction.amountBreakdown.withheldMagnitude,
                transaction.amountBreakdown.currency,
                activeLocale,
              )}`}
            </TransactionDetailRow>
            <TransactionDetailRow
              label={tPendingTranslation(
                'Total',
                "Label for a wallet transaction's amount after U.S. tax withholding",
                translationKey('Label.WalletNetTotal', TranslationNamespace.Wallet),
              )}>
              {formatFixedPointCurrencyMagnitude(
                transaction.amountBreakdown.netMagnitude,
                transaction.amountBreakdown.currency,
                activeLocale,
              )}
            </TransactionDetailRow>
          </div>
        </TransactionDetailsSection>
      )}
      {transaction.purchaseBreakdown && (
        <TransactionDetailsSection
          heading={tPendingTranslation(
            'Summary',
            "Heading for the card showing a wallet purchase's subtotal, sales tax, and total",
            translationKey('Heading.WalletPurchaseSummary', TranslationNamespace.Wallet),
          )}>
          <div>
            <TransactionDetailRow
              label={tPendingTranslation(
                'Subtotal',
                "Label for a wallet purchase's price before sales tax",
                translationKey('Label.WalletPurchaseSubtotal', TranslationNamespace.Wallet),
              )}>
              {formatFixedPointCurrencyMagnitude(
                transaction.purchaseBreakdown.subtotalMagnitude,
                transaction.purchaseBreakdown.currency,
                activeLocale,
              )}
            </TransactionDetailRow>
            <TransactionDetailRow
              label={tPendingTranslation(
                'Sales tax',
                'Label for the sales tax added to a wallet purchase',
                translationKey('Label.WalletSalesTax', TranslationNamespace.Wallet),
              )}>
              {`+ ${formatFixedPointCurrencyMagnitude(
                transaction.purchaseBreakdown.taxMagnitude,
                transaction.purchaseBreakdown.currency,
                activeLocale,
              )}`}
            </TransactionDetailRow>
            <TransactionDetailRow
              label={tPendingTranslation(
                'Total',
                "Label for a wallet purchase's price including sales tax",
                translationKey('Label.WalletPurchaseTotal', TranslationNamespace.Wallet),
              )}>
              {formatFixedPointCurrencyMagnitude(
                transaction.amount.magnitude,
                transaction.purchaseBreakdown.currency,
                activeLocale,
              )}
            </TransactionDetailRow>
          </div>
        </TransactionDetailsSection>
      )}
      {detailLoading && (
        <VisuallyHidden asChild>
          <output>
            {tPendingTranslation(
              'Loading transaction details',
              'Wallet transaction details loading label',
              translationKey('Loading.TransactionDetails', TranslationNamespace.Wallet),
            )}
          </output>
        </VisuallyHidden>
      )}
      {detailError && (
        <InlineError
          message={tPendingTranslation(
            'Transaction details could not be loaded.',
            'Wallet transaction detail request error',
            translationKey('Error.TransactionDetails', TranslationNamespace.Wallet),
          )}
          retryLabel={retryLabel}
          onRetry={onRetryDetail}
        />
      )}
      {(transaction.relatedVirtualTransactionCount ?? 0) > 0 && (
        <TransactionDetailsSection
          heading={payoutHeading}
          description={tPendingTranslation(
            '{count} Robux transactions',
            'Count of Robux transactions that funded a wallet payout',
            translationKey('Label.RelatedRobuxTransactionCount', TranslationNamespace.Wallet),
            {
              count: String(transaction.relatedVirtualTransactionCount ?? 0),
            },
          )}
          action={
            !payoutLoading &&
            !payoutError &&
            (onViewRelatedRobux ? (
              <Button
                variant='Standard'
                size='Medium'
                className='width-full'
                aria-label={tPendingTranslation(
                  'View all payout source transactions',
                  'Accessible action to view all Robux transactions for a wallet payout',
                  translationKey('Aria.ViewAllPayoutSource', TranslationNamespace.Wallet),
                )}
                onClick={onViewRelatedRobux}>
                {tPendingTranslation(
                  'View all',
                  'View all Robux transactions related to a wallet payout',
                  translationKey('Action.ViewAllPayoutSource', TranslationNamespace.Wallet),
                )}
              </Button>
            ) : (
              payoutHasNextPage && (
                <Button
                  variant='Standard'
                  size='Medium'
                  className='width-full'
                  onClick={onLoadMorePayoutSources}>
                  {tPendingTranslation(
                    'Load more',
                    'Load more wallet payout sources',
                    translationKey('Action.LoadMorePayouts', TranslationNamespace.Wallet),
                  )}
                </Button>
              )
            ))
          }>
          {payoutLoading ? (
            <>
              <VisuallyHidden>
                <output>
                  {tPendingTranslation(
                    'Loading payout sources',
                    'Wallet payout sources loading label',
                    translationKey('Loading.PayoutSources', TranslationNamespace.Wallet),
                  )}
                </output>
              </VisuallyHidden>
              <TransactionListSkeletonRows count={MaxPreviewTransactions} />
            </>
          ) : payoutError ? (
            <InlineError
              message={tPendingTranslation(
                'Payout sources could not be loaded.',
                'Wallet payout source request error',
                translationKey('Error.PayoutSources', TranslationNamespace.Wallet),
              )}
              retryLabel={retryLabel}
              onRetry={onRetryPayoutSources}
            />
          ) : (
            <div>{payoutRows}</div>
          )}
        </TransactionDetailsSection>
      )}
      {(recentLoading || recentRows.length > 0) && (
        <TransactionDetailsSection
          heading={tPendingTranslation(
            'Recent transactions',
            'Heading for recent wallet transactions from the same source',
            translationKey('Heading.WalletRecentTransactions', TranslationNamespace.Wallet),
          )}
          description={tPendingTranslation(
            'From {sourceName}',
            'Wallet transaction source subtitle',
            translationKey('Label.WalletTransactionsFromSource', TranslationNamespace.Wallet),
            { sourceName: sourceLabel(recentSource ?? transaction.source) },
          )}
          action={
            <Button
              variant='Standard'
              size='Medium'
              className='width-full'
              onClick={() => onViewAllRecent(recentSource ?? transaction.source)}>
              {tPendingTranslation(
                'View all',
                'View all wallet transactions from a source',
                translationKey('Action.ViewAllWalletFromSource', TranslationNamespace.Wallet),
              )}
            </Button>
          }>
          {recentLoading ? (
            <TransactionListSkeletonRows count={MaxPreviewTransactions} />
          ) : (
            <div>
              {recentRows.map((recent) => (
                <RecentPreviewRow
                  key={recent.id}
                  transaction={recent}
                  locale={activeLocale}
                  label={transactionTypeLabel(recent)}
                />
              ))}
            </div>
          )}
        </TransactionDetailsSection>
      )}
    </TransactionDetailsSheet>
  );
};

export default WalletTransactionDetailsSheet;
