import { type FC, type ReactNode, useMemo } from 'react';
import { VirtualTransactionStatus } from '@rbx/client-transaction-history-api/v1';
import {
  Alert,
  Button,
  Icon,
  IconButton,
  Link,
  Tooltip,
  TooltipTrigger,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useExperienceSourceRootPlaces from '../../hooks/useExperienceSourceRootPlaces';
import useTransactionSourceLabel from '../../hooks/useTransactionSourceLabel';
import useTransactionThumbnails from '../../hooks/useTransactionThumbnails';
import useVirtualTransactionLabels from '../../hooks/useVirtualTransactionLabels';
import type { TransactionSource, VirtualTransaction, WalletPayout } from '../../types';
import { formatFixedPointWholeNumber } from '../../utils/fixedPointFormatting';
import { getLocationUrl, getProductUrl, getSourceUrl } from '../../utils/transactionLinks';
import {
  getSourceThumbnailTarget,
  getTransactionThumbnailUrl,
  isProductThumbnailTarget,
} from '../../utils/transactionThumbnails';
import ProductThumbnail from '../shared/ProductThumbnail';
import SourceThumbnail from '../shared/SourceThumbnail';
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

const MaxRecentTransactions = 3;

type ResolvedWalletPayout = WalletPayout | { status: 'processing'; transactionId?: undefined };

export interface VirtualTransactionDetailsSheetProps {
  open: boolean;
  transaction: VirtualTransaction | null;
  recentTransactions: readonly VirtualTransaction[];
  recentLoading?: boolean;
  /** The clicked row's source, which the recent transactions were queried by. */
  recentSource?: TransactionSource;
  loading: boolean;
  error: boolean;
  onOpenChange: (open: boolean) => void;
  onRetry: () => void;
  onViewAll: (source: TransactionSource) => void;
  onViewWalletTransaction?: (walletTransactionId: string) => void;
}

/** Opens `href` on roblox.com in a new tab; renders the value unlinked when there is no URL. */
const DetailValueLink: FC<{ href: string | undefined; children: ReactNode }> = ({
  href,
  children,
}) =>
  href === undefined ? (
    children
  ) : (
    <Link
      href={href}
      target='_blank'
      rel='noopener noreferrer'
      variant='Inline'
      color='Standard'
      isExternal={false}
      className='flex min-width-0 items-center gap-small'>
      {children}
      <Icon name='icon-regular-arrow-up-right-from-square' size='Small' aria-hidden='true' />
    </Link>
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
    <TransactionDetailsSection
      heading={tPendingTranslation(
        'Wallet Payout',
        'Heading for wallet payout details',
        translationKey('Heading.WalletPayoutDetails', TranslationNamespace.Wallet),
      )}
      description={
        payout.status === 'paid'
          ? tPendingTranslation(
              'These Robux earnings were converted and deposited into your wallet.',
              'Description for a completed wallet payout',
              translationKey('Description.WalletPayoutPaid', TranslationNamespace.Wallet),
            )
          : tPendingTranslation(
              'These Robux earnings will be converted and deposited into your wallet.',
              'Description for a wallet payout that is still processing',
              translationKey('Description.WalletPayoutProcessing', TranslationNamespace.Wallet),
            )
      }
      action={
        payout.status === 'paid' && (
          <Button
            variant='Standard'
            size='Medium'
            className='width-full'
            onClick={() => onViewWalletTransaction?.(payout.transactionId)}>
            {tPendingTranslation(
              'View',
              'Action to view a related wallet transaction',
              translationKey('Action.ViewWalletTransaction', TranslationNamespace.Wallet),
            )}
          </Button>
        )
      }>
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
    </TransactionDetailsSection>
  );
};

interface RecentTransactionsCardProps {
  source: TransactionSource;
  transactions: readonly VirtualTransaction[];
  loading: boolean;
  locale: Locale;
  onViewAll: (source: TransactionSource) => void;
}

const RecentTransactionsCard: FC<RecentTransactionsCardProps> = ({
  source,
  transactions,
  loading,
  locale,
  onViewAll,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { typeLabel } = useVirtualTransactionLabels();
  const sourceLabel = useTransactionSourceLabel();

  return (
    <TransactionDetailsSection
      heading={tPendingTranslation(
        'Recent transactions',
        'Heading for recent transactions from the same source',
        translationKey('Heading.RobuxRecentTransactions', TranslationNamespace.Wallet),
      )}
      description={tPendingTranslation(
        'From {sourceName}',
        'Transaction source label; {sourceName} is a user, group, or experience name',
        translationKey('Label.RobuxTransactionsFromSource', TranslationNamespace.Wallet),
        { sourceName: sourceLabel(source) },
      )}
      action={
        <Button
          variant='Standard'
          size='Medium'
          className='width-full'
          onClick={() => onViewAll(source)}>
          {tPendingTranslation(
            'View all',
            'Action to view all transactions from a source',
            translationKey('Action.ViewAllRobuxFromSource', TranslationNamespace.Wallet),
          )}
        </Button>
      }>
      {loading ? (
        <TransactionListSkeletonRows count={MaxRecentTransactions} />
      ) : (
        <div>
          {transactions.map((transaction) => (
            <div key={transaction.id} className={TransactionListRowClassName}>
              <div className='flex min-width-0 flex-col'>
                <span className='text-title-medium content-emphasis'>
                  {typeLabel(transaction.type)}
                </span>
                <span className='text-body-small content-default'>
                  {formatTransactionDate(transaction.issuedAt, locale)}
                </span>
              </div>
              <span className='flex shrink-0 items-center gap-xsmall text-body-medium content-default'>
                {transaction.amount.direction === 'credit' ? '+' : '\u2212'}
                <Icon name='icon-regular-robux' size='Small' aria-hidden='true' />
                {formatFixedPointWholeNumber(transaction.amount.magnitude, locale)}
              </span>
            </div>
          ))}
        </div>
      )}
    </TransactionDetailsSection>
  );
};

const VirtualTransactionDetailsSheet: FC<VirtualTransactionDetailsSheetProps> = ({
  open,
  transaction,
  recentTransactions,
  recentLoading = false,
  recentSource,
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
  const sourceLabel = useTransactionSourceLabel();
  const linkedTransactions = useMemo(
    () => (transaction === null ? [] : [transaction]),
    [transaction],
  );
  const thumbnailUrls = useTransactionThumbnails(linkedTransactions);
  const experienceRootPlaceIds = useExperienceSourceRootPlaces(linkedTransactions);
  const recentRows = useMemo(
    () =>
      transaction === null
        ? []
        : recentTransactions
            .filter((candidate) => candidate.id !== transaction.id)
            .slice(0, MaxRecentTransactions),
    [recentTransactions, transaction],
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
    <TransactionDetailsSheet
      open={open}
      title={tPendingTranslation(
        'Transaction details',
        'Robux transaction details sheet title',
        translationKey('Heading.RobuxDetails', TranslationNamespace.Wallet),
      )}
      description={tPendingTranslation(
        'Details for Robux transaction {transactionId}',
        'Accessible Robux transaction detail description',
        translationKey('Aria.RobuxDetails', TranslationNamespace.Wallet),
        { transactionId: transaction.id },
      )}
      closeLabel={tPendingTranslation(
        'Close transaction details',
        'Close Robux transaction details sheet',
        translationKey('Aria.CloseRobuxDetails', TranslationNamespace.Wallet),
      )}
      onOpenChange={onOpenChange}>
      <TransactionDetailsSection>
        <div className='flex items-center justify-between gap-medium'>
          <span className='flex items-center gap-xsmall text-heading-large content-emphasis'>
            {transaction.amount.direction === 'credit' ? '+' : '\u2212'}
            <Icon name='icon-regular-robux' size='Large' aria-hidden='true' />
            {formatFixedPointWholeNumber(transaction.amount.magnitude, activeLocale)}
          </span>
          {(transaction.product !== undefined ||
            isProductThumbnailTarget(transaction.thumbnail)) && (
            <ProductThumbnail
              size='Large'
              src={
                isProductThumbnailTarget(transaction.thumbnail)
                  ? getTransactionThumbnailUrl(thumbnailUrls, transaction.thumbnail)
                  : undefined
              }
              alt={tPendingTranslation(
                '{name} thumbnail',
                'Accessible product thumbnail in a Robux transaction row; {name} is the product or transaction type',
                translationKey('Aria.RobuxProductThumbnail', TranslationNamespace.Wallet),
                { name: transaction.product?.displayName ?? typeLabel(transaction.type) },
              )}
            />
          )}
        </div>
        <div>
          <TransactionDetailRow
            labelTone='default'
            label={tPendingTranslation(
              'From',
              'Label for the source of a Robux transaction',
              translationKey('Label.RobuxSource', TranslationNamespace.Wallet),
            )}>
            <DetailValueLink href={getSourceUrl(transaction.source, experienceRootPlaceIds)}>
              <SourceThumbnail
                size='Small'
                source={transaction.source}
                src={getTransactionThumbnailUrl(
                  thumbnailUrls,
                  getSourceThumbnailTarget(transaction.source),
                )}
                alt={tPendingTranslation(
                  '{name} avatar',
                  'Accessible source avatar in a Robux transaction row; {name} is the source name',
                  translationKey('Aria.RobuxSourceAvatar', TranslationNamespace.Wallet),
                  { name: sourceLabel(transaction.source) },
                )}
              />
              <span className='text-truncate-end'>{sourceLabel(transaction.source)}</span>
            </DetailValueLink>
          </TransactionDetailRow>
          <TransactionDetailRow
            labelTone='default'
            label={tPendingTranslation(
              'Type',
              'Robux transaction type label',
              translationKey('Label.RobuxType', TranslationNamespace.Wallet),
            )}>
            {typeLabel(transaction.type)}
          </TransactionDetailRow>
          {transaction.product && (
            <TransactionDetailRow
              labelTone='default'
              label={tPendingTranslation(
                'Description',
                'Related item for a Robux transaction',
                translationKey('Label.RobuxItem', TranslationNamespace.Wallet),
              )}>
              <DetailValueLink href={getProductUrl(transaction)}>
                <span className='text-truncate-end'>{transaction.product.displayName}</span>
              </DetailValueLink>
            </TransactionDetailRow>
          )}
          {transaction.location && (
            <TransactionDetailRow
              labelTone='default'
              label={tPendingTranslation(
                'Location',
                'Label for the experience associated with a Robux transaction',
                translationKey('Label.RobuxLocation', TranslationNamespace.Wallet),
              )}>
              <DetailValueLink href={getLocationUrl(transaction.location)}>
                <span className='text-truncate-end'>{transaction.location.displayName}</span>
              </DetailValueLink>
            </TransactionDetailRow>
          )}
          <TransactionDetailRow
            labelTone='default'
            label={tPendingTranslation(
              'Status',
              'Robux transaction status label',
              translationKey('Label.RobuxStatus', TranslationNamespace.Wallet),
            )}>
            {statusLabel(transaction.status)}
          </TransactionDetailRow>
          <TransactionDetailRow
            labelTone='default'
            label={tPendingTranslation(
              'Date issued',
              'Robux transaction issue date label',
              translationKey('Label.RobuxDate', TranslationNamespace.Wallet),
            )}>
            {formatTransactionDateTime(transaction.issuedAt, activeLocale)}
          </TransactionDetailRow>
          <TransactionDetailRow labelTone='default' label={transactionIdLabel}>
            <CopyableTransactionId label={transactionIdLabel} value={transaction.id} />
          </TransactionDetailRow>
        </div>
      </TransactionDetailsSection>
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
      {(recentLoading || recentRows.length > 0) && (
        <RecentTransactionsCard
          loading={recentLoading}
          source={recentSource ?? transaction.source}
          transactions={recentRows}
          locale={activeLocale}
          onViewAll={onViewAll}
        />
      )}
    </TransactionDetailsSheet>
  );
};

export default VirtualTransactionDetailsSheet;
