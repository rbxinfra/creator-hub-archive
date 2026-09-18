import { type FC, useMemo } from 'react';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import { Alert, Button, Icon, ProgressCircle, VisuallyHidden } from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useWalletTransactionLabels from '../../hooks/useWalletTransactionLabels';
import type {
  FiatTransaction,
  TransactionSource,
  TransactionSourceKind,
  VirtualTransaction,
} from '../../types';
import { formatFixedPointCurrency } from '../../utils/fixedPointFormatting';
import {
  CopyableTransactionId,
  TransactionDetailRow,
  formatTransactionDate,
  formatTransactionDateTime,
} from '../shared/TransactionDetailsPrimitives';
import TransactionDetailsSheet from '../shared/TransactionDetailsSheet';

export interface WalletTransactionDetailsSheetProps {
  open: boolean;
  transaction: FiatTransaction | null;
  transactions: readonly FiatTransaction[];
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
  platform: 'icon-filled-robux',
};

const SourceIcon: FC<{ source: TransactionSource }> = ({ source }) => (
  <span
    className={`${source.kind === 'user' ? 'radius-circle' : 'radius-small'} flex size-600 shrink-0 items-center justify-center bg-shift-300`}>
    <Icon name={SourceIcons[source.kind]} size='Small' aria-hidden='true' />
  </span>
);

const PayoutPreviewRow: FC<{ transaction: VirtualTransaction; locale: Locale }> = ({
  transaction,
  locale,
}) => {
  const formattedAmount = formatFixedPointCurrency(transaction.amount, locale);
  const amountParts = SignedAmountPattern.exec(formattedAmount);
  return (
    <div className='flex items-center justify-between gap-medium stroke-default padding-y-small [&:not(:first-child)]:[border-top-style:solid] [&:not(:first-child)]:[border-top-width:1px]'>
      <div className='flex min-width-0 flex-col'>
        <span className='text-label-small content-emphasis'>{transaction.type}</span>
        <span className='text-body-small content-default'>
          {formatTransactionDate(transaction.issuedAt, locale)}
        </span>
      </div>
      <span className='flex shrink-0 items-center gap-xsmall text-body-small content-default'>
        {amountParts?.[1]}
        <Icon name='icon-regular-robux' size='XSmall' aria-hidden='true' />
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
  <div className='flex items-center justify-between gap-medium stroke-default padding-y-small [&:not(:first-child)]:[border-top-style:solid] [&:not(:first-child)]:[border-top-width:1px]'>
    <div className='flex min-width-0 flex-col'>
      <span className='text-label-small content-emphasis'>{label}</span>
      <span className='text-body-small content-default'>
        {formatTransactionDate(transaction.issuedAt, locale)}
      </span>
    </div>
    <span className='shrink-0 text-body-small content-default'>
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
  transactions,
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
  const recentTransactions = useMemo(
    () =>
      transaction
        ? transactions
            .filter(
              (candidate) =>
                candidate.id !== transaction.id &&
                (transaction.source.id
                  ? candidate.source.id === transaction.source.id
                  : candidate.source.displayName === transaction.source.displayName),
            )
            .slice(0, MaxPreviewTransactions)
        : [],
    [transaction, transactions],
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
      <section className='flex flex-col gap-medium bg-shift-200 padding-medium radius-medium'>
        <span className='text-heading-small content-emphasis'>
          {formatFixedPointCurrency(transaction.amount, activeLocale)}
        </span>
        <div>
          <TransactionDetailRow
            label={tPendingTranslation(
              'From',
              'Wallet transaction source label',
              translationKey('Label.Source', TranslationNamespace.Wallet),
            )}>
            <SourceIcon source={transaction.source} />
            <span className='text-truncate-end'>{transaction.source.displayName}</span>
          </TransactionDetailRow>
          <TransactionDetailRow
            label={tPendingTranslation(
              'Type',
              'Wallet transaction type label',
              translationKey('Label.Type', TranslationNamespace.Wallet),
            )}>
            {movementLabel(transaction.movementType)}
          </TransactionDetailRow>
          <TransactionDetailRow
            label={tPendingTranslation(
              'Status',
              'Wallet transaction status label',
              translationKey('Label.Status', TranslationNamespace.Wallet),
            )}>
            {statusLabel(transaction.status)}
          </TransactionDetailRow>
          <TransactionDetailRow
            label={tPendingTranslation(
              'Date issued',
              'Wallet transaction issue date label',
              translationKey('Label.DateIssued', TranslationNamespace.Wallet),
            )}>
            {formatTransactionDateTime(transaction.issuedAt, activeLocale)}
          </TransactionDetailRow>
          {transaction.paidAt && (
            <TransactionDetailRow
              label={tPendingTranslation(
                'Date paid',
                'Wallet transaction paid date label',
                translationKey('Label.DatePaid', TranslationNamespace.Wallet),
              )}>
              {formatTransactionDateTime(transaction.paidAt, activeLocale)}
            </TransactionDetailRow>
          )}
          <TransactionDetailRow label={idLabel}>
            <CopyableTransactionId label={idLabel} value={transaction.id} />
          </TransactionDetailRow>
        </div>
      </section>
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
        <section className='flex flex-col gap-medium bg-shift-200 padding-medium radius-medium'>
          <div>
            <h3 className='text-title-large content-emphasis margin-none'>{payoutHeading}</h3>
            <p className='text-body-small content-default margin-none'>
              {tPendingTranslation(
                '{count} Robux transactions',
                'Count of Robux transactions that funded a wallet payout',
                translationKey('Label.RelatedRobuxTransactionCount', TranslationNamespace.Wallet),
                {
                  count: String(transaction.relatedVirtualTransactionCount ?? 0),
                },
              )}
            </p>
          </div>
          {payoutLoading ? (
            <ProgressCircle
              variant='Indeterminate'
              ariaLabel={tPendingTranslation(
                'Loading payout sources',
                'Wallet payout sources loading label',
                translationKey('Loading.PayoutSources', TranslationNamespace.Wallet),
              )}
            />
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
            <>
              <div>{payoutRows}</div>
              {payoutHasNextPage && !onViewRelatedRobux && (
                <Button
                  variant='Standard'
                  size='Small'
                  className='width-full'
                  onClick={onLoadMorePayoutSources}>
                  {tPendingTranslation(
                    'Load more',
                    'Load more wallet payout sources',
                    translationKey('Action.LoadMorePayouts', TranslationNamespace.Wallet),
                  )}
                </Button>
              )}
              {onViewRelatedRobux && (
                <Button
                  variant='Standard'
                  size='Small'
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
              )}
            </>
          )}
        </section>
      )}
      {recentTransactions.length > 0 && (
        <section className='flex flex-col gap-medium bg-shift-200 padding-medium radius-medium'>
          <div>
            <h3 className='text-title-large content-emphasis margin-none'>
              {tPendingTranslation(
                'Recent transactions',
                'Heading for recent wallet transactions from the same source',
                translationKey('Heading.WalletRecentTransactions', TranslationNamespace.Wallet),
              )}
            </h3>
            <p className='text-body-small content-default margin-none'>
              {tPendingTranslation(
                'From {sourceName}',
                'Wallet transaction source subtitle',
                translationKey('Label.WalletTransactionsFromSource', TranslationNamespace.Wallet),
                { sourceName: transaction.source.displayName },
              )}
            </p>
          </div>
          <div>
            {recentTransactions.map((recent) => (
              <RecentPreviewRow
                key={recent.id}
                transaction={recent}
                locale={activeLocale}
                label={movementLabel(recent.movementType)}
              />
            ))}
          </div>
          <Button
            variant='Standard'
            size='Small'
            className='width-full'
            onClick={() => onViewAllRecent(transaction.source)}>
            {tPendingTranslation(
              'View all',
              'View all wallet transactions from a source',
              translationKey('Action.ViewAllWalletFromSource', TranslationNamespace.Wallet),
            )}
          </Button>
        </section>
      )}
    </TransactionDetailsSheet>
  );
};

export default WalletTransactionDetailsSheet;
