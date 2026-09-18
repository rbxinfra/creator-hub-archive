import { type FC, useMemo } from 'react';
import { VirtualTransactionStatus } from '@rbx/client-transaction-history-api/v1';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import {
  Alert,
  Button,
  Icon,
  IconButton,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
  Tooltip,
  TooltipTrigger,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useVirtualTransactionLabels from '../../hooks/useVirtualTransactionLabels';
import type { TransactionSource, VirtualTransaction, WalletPayout } from '../../types';
import { formatFixedPointWholeNumber } from '../../utils/fixedPointFormatting';
import {
  CopyableTransactionId,
  TransactionDetailRow,
  formatTransactionDate,
  formatTransactionDateTime,
} from '../shared/TransactionDetailsPrimitives';
import styles from '../shared/TransactionSheet.module.css';

const MaxRecentTransactions = 3;

const SourceIcons: Record<TransactionSource['kind'], TTailwindIconClass> = {
  user: 'icon-regular-circle-person',
  group: 'icon-regular-circle-person',
  experience: 'icon-regular-controller',
  platform: 'icon-filled-robux',
};

type ResolvedWalletPayout = WalletPayout | { status: 'processing'; transactionId?: undefined };

export interface VirtualTransactionDetailsSheetProps {
  open: boolean;
  transaction: VirtualTransaction | null;
  transactions: readonly VirtualTransaction[];
  loading: boolean;
  error: boolean;
  onOpenChange: (open: boolean) => void;
  onRetry: () => void;
  onViewAll: (source: TransactionSource) => void;
  onViewWalletTransaction?: (walletTransactionId: string) => void;
}

const SourceIcon: FC<{ source: TransactionSource }> = ({ source }) => (
  <span
    className={`${source.kind === 'user' ? 'radius-circle' : 'radius-small'} flex size-600 shrink-0 items-center justify-center bg-shift-300`}>
    <Icon name={SourceIcons[source.kind]} size='Small' aria-hidden='true' />
  </span>
);

const resolveWalletPayout = (transaction: VirtualTransaction): ResolvedWalletPayout | null => {
  if (transaction.amount.direction !== 'credit') {
    return null;
  }
  if (transaction.walletPayout) {
    return transaction.walletPayout;
  }
  if (
    transaction.status === VirtualTransactionStatus.Pending ||
    transaction.status === VirtualTransactionStatus.Cleared
  ) {
    return { status: 'processing' };
  }
  return null;
};

interface WalletPayoutCardProps {
  payout: ResolvedWalletPayout;
  locale: Locale;
  onViewWalletTransaction?: (walletTransactionId: string) => void;
}

const WalletPayoutCard: FC<WalletPayoutCardProps> = ({
  payout,
  locale,
  onViewWalletTransaction,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const walletTransactionIdLabel = tPendingTranslation(
    'Wallet transaction ID',
    'Label for the related wallet transaction identifier',
    translationKey('Label.RelatedWalletTransactionId', TranslationNamespace.Wallet),
  );
  const payoutProcessingDescription = tPendingTranslation(
    'This transaction will receive a wallet transaction ID once it is successfully converted and deposited.',
    'Explanation shown while a wallet payout is processing',
    translationKey('Description.PayoutProcessing', TranslationNamespace.Wallet),
  );

  return (
    <section className='flex flex-col gap-medium bg-shift-200 padding-medium radius-medium'>
      <div>
        <h3 className='text-title-large content-emphasis margin-none'>
          {tPendingTranslation(
            'Wallet Payout',
            'Heading for wallet payout details',
            translationKey('Heading.WalletPayoutDetails', TranslationNamespace.Wallet),
          )}
        </h3>
        <p className='text-body-small content-default margin-none'>
          {payout.status === 'paid'
            ? tPendingTranslation(
                'These Robux earnings were converted and deposited into your wallet.',
                'Description for a completed wallet payout',
                translationKey('Description.WalletPayoutPaid', TranslationNamespace.Wallet),
              )
            : tPendingTranslation(
                'These Robux earnings will be converted and deposited into your wallet.',
                'Description for a wallet payout that is still processing',
                translationKey('Description.WalletPayoutProcessing', TranslationNamespace.Wallet),
              )}
        </p>
      </div>
      <div>
        <TransactionDetailRow label={walletTransactionIdLabel}>
          {payout.status === 'paid' ? (
            <CopyableTransactionId label={walletTransactionIdLabel} value={payout.transactionId} />
          ) : (
            <>
              <span>
                {tPendingTranslation(
                  'Processing',
                  'Status shown while a wallet payout is processing',
                  translationKey('Status.PayoutProcessing', TranslationNamespace.Wallet),
                )}
              </span>
              <Tooltip
                position='bottom-end'
                title={
                  <span className='text-label-small'>
                    {tPendingTranslation(
                      'Payout processing',
                      'Title for wallet payout processing information',
                      translationKey('Heading.PayoutProcessing', TranslationNamespace.Wallet),
                    )}
                  </span>
                }
                description={<span className='text-body-small'>{payoutProcessingDescription}</span>}
                ariaLabel={tPendingTranslation(
                  'Payout processing. {description}',
                  'Accessible wallet payout processing explanation',
                  translationKey('Aria.PayoutProcessing', TranslationNamespace.Wallet),
                  { description: payoutProcessingDescription },
                )}>
                <TooltipTrigger asChild>
                  <IconButton
                    variant='Utility'
                    size='XSmall'
                    icon='icon-regular-circle-i'
                    ariaLabel={tPendingTranslation(
                      'Payout processing information',
                      'Accessible label for opening wallet payout processing information',
                      translationKey('Aria.PayoutProcessingInfo', TranslationNamespace.Wallet),
                    )}
                  />
                </TooltipTrigger>
              </Tooltip>
            </>
          )}
        </TransactionDetailRow>
        {payout.status === 'paid' && payout.paidAt && (
          <TransactionDetailRow
            label={tPendingTranslation(
              'Date paid',
              'Label for the date a wallet payout was completed',
              translationKey('Label.RobuxPayoutDatePaid', TranslationNamespace.Wallet),
            )}>
            {formatTransactionDateTime(payout.paidAt, locale)}
          </TransactionDetailRow>
        )}
      </div>
      {payout.status === 'paid' && (
        <Button
          variant='Standard'
          size='Small'
          className='width-full'
          onClick={() => onViewWalletTransaction?.(payout.transactionId)}>
          {tPendingTranslation(
            'View',
            'Action to view a related wallet transaction',
            translationKey('Action.ViewWalletTransaction', TranslationNamespace.Wallet),
          )}
        </Button>
      )}
    </section>
  );
};

interface RecentTransactionsCardProps {
  source: TransactionSource;
  transactions: readonly VirtualTransaction[];
  locale: Locale;
  onViewAll: (source: TransactionSource) => void;
}

const RecentTransactionsCard: FC<RecentTransactionsCardProps> = ({
  source,
  transactions,
  locale,
  onViewAll,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { typeLabel } = useVirtualTransactionLabels();

  return (
    <section className='flex flex-col gap-medium bg-shift-200 padding-medium radius-medium'>
      <div>
        <h3 className='text-title-large content-emphasis margin-none'>
          {tPendingTranslation(
            'Recent transactions',
            'Heading for recent transactions from the same source',
            translationKey('Heading.RobuxRecentTransactions', TranslationNamespace.Wallet),
          )}
        </h3>
        <p className='text-body-small content-default margin-none'>
          {tPendingTranslation(
            'From {sourceName}',
            'Transaction source label; {sourceName} is a user, group, or experience name',
            translationKey('Label.RobuxTransactionsFromSource', TranslationNamespace.Wallet),
            { sourceName: source.displayName },
          )}
        </p>
      </div>
      <div>
        {transactions.map((transaction) => (
          <div
            key={transaction.id}
            className='flex items-center justify-between gap-medium stroke-default padding-y-small [&:not(:first-child)]:[border-top-style:solid] [&:not(:first-child)]:[border-top-width:1px]'>
            <div className='flex min-width-0 flex-col'>
              <span className='text-label-small content-emphasis'>
                {typeLabel(transaction.type)}
              </span>
              <span className='text-body-small content-default'>
                {formatTransactionDate(transaction.issuedAt, locale)}
              </span>
            </div>
            <span className='flex shrink-0 items-center gap-xsmall text-body-small content-default'>
              {transaction.amount.direction === 'credit' ? '+' : '\u2212'}
              <Icon name='icon-regular-robux' size='XSmall' aria-hidden='true' />
              {formatFixedPointWholeNumber(transaction.amount.magnitude, locale)}
            </span>
          </div>
        ))}
      </div>
      <Button
        variant='Standard'
        size='Small'
        className='width-full'
        onClick={() => onViewAll(source)}>
        {tPendingTranslation(
          'View all',
          'Action to view all transactions from a source',
          translationKey('Action.ViewAllRobuxFromSource', TranslationNamespace.Wallet),
        )}
      </Button>
    </section>
  );
};

const VirtualTransactionDetailsSheet: FC<VirtualTransactionDetailsSheetProps> = ({
  open,
  transaction,
  transactions,
  loading,
  error,
  onOpenChange,
  onRetry,
  onViewAll,
  onViewWalletTransaction,
}) => {
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { typeLabel, statusLabel } = useVirtualTransactionLabels();
  const recentTransactions = useMemo(
    () =>
      transaction
        ? transactions
            .filter(
              (candidate) =>
                candidate.id !== transaction.id &&
                (transaction.source.id !== undefined
                  ? candidate.source.id === transaction.source.id
                  : candidate.source.displayName === transaction.source.displayName),
            )
            .slice(0, MaxRecentTransactions)
        : [],
    [transaction, transactions],
  );

  if (transaction === null) {
    return null;
  }

  const payout = resolveWalletPayout(transaction);
  const transactionIdLabel = tPendingTranslation(
    'Transaction ID',
    'Robux transaction identifier label',
    translationKey('Label.RobuxTransactionId', TranslationNamespace.Wallet),
  );

  return (
    <SheetRoot open={open} onOpenChange={onOpenChange}>
      <SheetContent
        largeScreenVariant='side'
        className={styles.dimmedSheet}
        closeLabel={tPendingTranslation(
          'Close transaction details',
          'Close Robux transaction details sheet',
          translationKey('Aria.CloseRobuxDetails', TranslationNamespace.Wallet),
        )}
        largeScreenClassName={`${styles.sideSheet} margin-[var(--padding-medium)] !margin-left-auto max-height-[calc(100vh-var(--padding-medium)*2)] self-start height-fit radius-large`}>
        <SheetTitle className='[&_.text-heading-small]:!text-title-large'>
          {tPendingTranslation(
            'Transaction details',
            'Robux transaction details sheet title',
            translationKey('Heading.RobuxDetails', TranslationNamespace.Wallet),
          )}
        </SheetTitle>
        <SheetDescription>
          <VisuallyHidden>
            {tPendingTranslation(
              'Details for Robux transaction {transactionId}',
              'Accessible Robux transaction detail description',
              translationKey('Aria.RobuxDetails', TranslationNamespace.Wallet),
              { transactionId: transaction.id },
            )}
          </VisuallyHidden>
        </SheetDescription>
        <SheetBody className='flex min-height-0 flex-col gap-medium padding-bottom-medium'>
          <section className='flex flex-col gap-medium bg-shift-200 padding-medium radius-medium'>
            <div className='flex items-center justify-between'>
              <span className='flex items-center gap-xsmall text-heading-small content-emphasis'>
                {transaction.amount.direction === 'credit' ? '+' : '\u2212'}
                <Icon name='icon-regular-robux' size='Medium' aria-hidden='true' />
                {formatFixedPointWholeNumber(transaction.amount.magnitude, activeLocale)}
              </span>
              {transaction.product && (
                <span className='flex size-900 items-center justify-center bg-shift-300 radius-small'>
                  <Icon name='icon-regular-tshirt' size='Medium' aria-hidden='true' />
                </span>
              )}
            </div>
            <div>
              <TransactionDetailRow
                label={tPendingTranslation(
                  'From',
                  'Label for the source of a Robux transaction',
                  translationKey('Label.RobuxSource', TranslationNamespace.Wallet),
                )}>
                <SourceIcon source={transaction.source} />
                <span className='text-truncate-end'>{transaction.source.displayName}</span>
                {transaction.source.id && (
                  <Icon
                    name='icon-regular-arrow-up-right-from-square'
                    size='XSmall'
                    aria-hidden='true'
                  />
                )}
              </TransactionDetailRow>
              <TransactionDetailRow
                label={tPendingTranslation(
                  'Type',
                  'Robux transaction type label',
                  translationKey('Label.RobuxType', TranslationNamespace.Wallet),
                )}>
                {typeLabel(transaction.type)}
              </TransactionDetailRow>
              {transaction.product && (
                <TransactionDetailRow
                  label={tPendingTranslation(
                    'Description',
                    'Related item for a Robux transaction',
                    translationKey('Label.RobuxItem', TranslationNamespace.Wallet),
                  )}>
                  {transaction.product.displayName}
                  <Icon
                    name='icon-regular-arrow-up-right-from-square'
                    size='XSmall'
                    aria-hidden='true'
                  />
                </TransactionDetailRow>
              )}
              {transaction.location && (
                <TransactionDetailRow
                  label={tPendingTranslation(
                    'Location',
                    'Label for the experience associated with a Robux transaction',
                    translationKey('Label.RobuxLocation', TranslationNamespace.Wallet),
                  )}>
                  {transaction.location.displayName}
                  <Icon
                    name='icon-regular-arrow-up-right-from-square'
                    size='XSmall'
                    aria-hidden='true'
                  />
                </TransactionDetailRow>
              )}
              <TransactionDetailRow
                label={tPendingTranslation(
                  'Status',
                  'Robux transaction status label',
                  translationKey('Label.RobuxStatus', TranslationNamespace.Wallet),
                )}>
                {statusLabel(transaction.status)}
              </TransactionDetailRow>
              <TransactionDetailRow
                label={tPendingTranslation(
                  'Date issued',
                  'Robux transaction issue date label',
                  translationKey('Label.RobuxDate', TranslationNamespace.Wallet),
                )}>
                {formatTransactionDateTime(transaction.issuedAt, activeLocale)}
              </TransactionDetailRow>
              <TransactionDetailRow label={transactionIdLabel}>
                <CopyableTransactionId label={transactionIdLabel} value={transaction.id} />
              </TransactionDetailRow>
            </div>
          </section>
          {loading && (
            <VisuallyHidden>
              <output aria-live='polite'>
                {tPendingTranslation(
                  'Loading transaction details',
                  'Robux transaction details loading label',
                  translationKey('Loading.RobuxDetails', TranslationNamespace.Wallet),
                )}
              </output>
            </VisuallyHidden>
          )}
          {error && (
            <div className='flex flex-col items-start gap-small'>
              <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
                {tPendingTranslation(
                  'Transaction details could not be loaded.',
                  'Robux transaction detail request error',
                  translationKey('Error.RobuxDetails', TranslationNamespace.Wallet),
                )}
              </Alert>
              <Button variant='Standard' size='Small' onClick={onRetry}>
                {tPendingTranslation(
                  'Try again',
                  'Retry a Robux transaction request',
                  translationKey('Action.RetryRobux', TranslationNamespace.Wallet),
                )}
              </Button>
            </div>
          )}
          {payout && (
            <WalletPayoutCard
              payout={payout}
              locale={activeLocale}
              onViewWalletTransaction={onViewWalletTransaction}
            />
          )}
          {recentTransactions.length > 0 && (
            <RecentTransactionsCard
              source={transaction.source}
              transactions={recentTransactions}
              locale={activeLocale}
              onViewAll={onViewAll}
            />
          )}
        </SheetBody>
      </SheetContent>
    </SheetRoot>
  );
};

export default VirtualTransactionDetailsSheet;
