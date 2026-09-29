import { type FC, useMemo } from 'react';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Alert, Button, Icon, Skeleton, VisuallyHidden } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useTransactionSourceLabel from '../../hooks/useTransactionSourceLabel';
import useVirtualTransactionLabels from '../../hooks/useVirtualTransactionLabels';
import useWalletTransactionLabels from '../../hooks/useWalletTransactionLabels';
import type {
  FiatTransaction,
  TransactionSource,
  TransactionSourceKind,
  VirtualTransaction,
} from '../../types';
import {
  formatFixedPointCurrency,
  formatFixedPointCurrencyMagnitude,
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
  onOpenChange: (open: boolean) => void;
  onRetryDetail: () => void;
  onRetryPayoutSources: () => void;
  onLoadMorePayoutSources: () => void;
  onViewAllRecent: (source: TransactionSource) => void;
  onViewRelatedRobux?: () => void;
}

const MaxPreviewTransactions = 3;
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
        {amountParts?.[1]}
        <Icon name='icon-regular-robux' size='Small' aria-hidden='true' />
        {amountParts?.[2] ?? formattedAmount}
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
  onOpenChange,
  onRetryDetail,
  onRetryPayoutSources,
  onLoadMorePayoutSources,
  onViewAllRecent,
  onViewRelatedRobux,
}) => {
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { movementLabel, statusLabel } = useWalletTransactionLabels();
  const sourceLabel = useTransactionSourceLabel();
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
            {transaction.source.displayNamePending ? (
              <>
                <Skeleton
                  variant='Text'
                  width={120}
                  height={16}
                  aria-hidden='true'
                  data-testid='beneficiary-name-skeleton'
                />
                <VisuallyHidden>{sourceLabel(transaction.source)}</VisuallyHidden>
              </>
            ) : (
              <span className='text-truncate-end'>{sourceLabel(transaction.source)}</span>
            )}
          </TransactionDetailRow>
          <TransactionDetailRow
            labelTone='default'
            label={tPendingTranslation(
              'Type',
              'Wallet transaction type label',
              translationKey('Label.Type', TranslationNamespace.Wallet),
            )}>
            {movementLabel(transaction.movementType)}
          </TransactionDetailRow>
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
            </TransactionDetailRow>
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
                  label={movementLabel(recent.movementType)}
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
