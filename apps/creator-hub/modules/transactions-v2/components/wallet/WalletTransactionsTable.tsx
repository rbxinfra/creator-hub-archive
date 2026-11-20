/* oxlint-disable jsx-a11y/prefer-tag-over-role -- TableRow renders a tr; keyboard handling supplies button behavior. */
/* oxlint-disable react/forbid-elements -- Foundation has no control matching the original compact page-size trigger. */
import { type FC, type KeyboardEvent, type ReactElement, useMemo, useState } from 'react';
import NextLink from 'next/link';
import {
  FiatMovementType,
  FiatTransactionItemType,
  FiatTransactionStatus,
} from '@rbx/client-transaction-history-api/v1';
import { dateTimeFormatter } from '@rbx/core';
import {
  Icon,
  IconButton,
  Link,
  Menu,
  MenuItem,
  MenuSection,
  Popover,
  PopoverContent,
  PopoverTrigger,
  StatusBadge,
  type TStatusBadgeVariant,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatDate, formatTime } from '@modules/miscellaneous/utils/dateUtils';
import { PageSizes } from '../../constants/pagination';
import useTransactionSourceLabel from '../../hooks/useTransactionSourceLabel';
import useTransactionThumbnails from '../../hooks/useTransactionThumbnails';
import useWalletTransactionLabels from '../../hooks/useWalletTransactionLabels';
import type { FiatTransaction } from '../../types';
import { formatFixedPointCurrency, formatWholeNumber } from '../../utils/fixedPointFormatting';
import { getPaginationTotal } from '../../utils/paginationTotal';
import {
  getSourceThumbnailTarget,
  getTransactionThumbnailUrl,
} from '../../utils/transactionThumbnails';
import SourceName from '../shared/SourceName';
import SourceThumbnail from '../shared/SourceThumbnail';
import {
  PaginationRangeSkeleton,
  TransactionTableSkeletonRows,
} from '../shared/TransactionSkeletons';

const StatusVariants: Record<FiatTransactionStatus, TStatusBadgeVariant> = {
  [FiatTransactionStatus.Pending]: 'Emphasis',
  [FiatTransactionStatus.Paid]: 'Standard',
  [FiatTransactionStatus.Failed]: 'Alert',
  [FiatTransactionStatus.Refunded]: 'Standard',
  [FiatTransactionStatus.Unknown]: 'Standard',
};

const HeaderCellClass = '!padding-y-[var(--size-300)] !padding-x-[var(--size-500)]';
const BodyCellClass = '!padding-[var(--size-500)]';
const InlineTypeLinkClass =
  'text-body-small text-truncate-end self-start max-width-full [text-underline-offset:auto] [text-underline-position:from-font]';

// Matches formatDate's local timezone so the link day never drifts from the return row's Date issued cell.
const formatReturnMonthDay = (iso: string, locale: Locale): string =>
  dateTimeFormatter(locale).getCustomDateTime(new Date(iso), {
    month: 'short',
    day: 'numeric',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });

const getLinkedWithdrawalTarget = (
  transaction: FiatTransaction,
  locale: Locale,
  returnedOnDateLabel: (date: string) => string,
  viewOriginalTransferLabel: string,
): { id: string; label: string } | undefined => {
  if (
    transaction.movementType !== FiatMovementType.Withdrawal ||
    !transaction.linkedTransactions?.length
  ) {
    return undefined;
  }

  if (transaction.itemType === FiatTransactionItemType.Movement) {
    // Debit corrections are reclaims, not returns. Sort so we don't depend on THA's ordering;
    // the sort is stable, so same-timestamp rows keep THA's tie-break order.
    const newestFirst = [...transaction.linkedTransactions].sort(
      (a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt),
    );
    const returned = newestFirst.find(
      (entry) =>
        entry.itemType === FiatTransactionItemType.Correction &&
        entry.amount.direction === 'credit',
    );
    return returned
      ? {
          id: returned.id,
          label: returnedOnDateLabel(formatReturnMonthDay(returned.issuedAt, locale)),
        }
      : undefined;
  }

  const isFeeOrReturn =
    transaction.itemType === FiatTransactionItemType.Fee ||
    (transaction.itemType === FiatTransactionItemType.Correction &&
      transaction.amount.direction === 'credit');
  if (!isFeeOrReturn) {
    return undefined;
  }

  const originalTransfer = transaction.linkedTransactions.find(
    (entry) => entry.itemType === FiatTransactionItemType.Movement,
  );
  return originalTransfer
    ? { id: originalTransfer.id, label: viewOriginalTransferLabel }
    : undefined;
};

const handleRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, onActivate: () => void) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onActivate();
  }
};

export interface WalletTransactionsTableProps {
  transactions: readonly FiatTransaction[];
  page?: number;
  pageSize?: number;
  hasNextPage?: boolean;
  totalCount?: number;
  isLoading?: boolean;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  getRelatedVirtualHref?: (transaction: FiatTransaction) => string;
  onRelatedVirtualClick?: (transaction: FiatTransaction) => void;
  onLinkedTransactionClick?: (transaction: FiatTransaction, linkedTransactionId: string) => void;
  onTransactionClick?: (transaction: FiatTransaction) => void;
  footer?: ReactElement;
}

const WalletTransactionsTable: FC<WalletTransactionsTableProps> = ({
  transactions,
  page = 1,
  pageSize = 10,
  hasNextPage = false,
  totalCount,
  isLoading = false,
  onPageChange,
  onPageSizeChange,
  getRelatedVirtualHref,
  onRelatedVirtualClick,
  onLinkedTransactionClick,
  onTransactionClick,
  footer,
}) => {
  const [pageSizeOpen, setPageSizeOpen] = useState(false);
  const { locale } = useLocalization();
  const activeLocale = locale ?? Locale.English;
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    transactionTypeLabel,
    relatedRobuxLabel,
    returnedOnDateLabel,
    viewOriginalTransferLabel,
    statusLabel,
  } = useWalletTransactionLabels();
  const sourceLabel = useTransactionSourceLabel();
  const thumbnailUrls = useTransactionThumbnails(transactions);
  const columns = useMemo(
    () => [
      {
        key: 'date',
        label: tPendingTranslation(
          'Date issued',
          'Wallet transaction table date column',
          translationKey('Table.DateIssued', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'source',
        label: tPendingTranslation(
          'From/To',
          'Transaction counterparty filter heading',
          translationKey('Heading.FromTo', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'type',
        label: tPendingTranslation(
          'Type',
          'Wallet transaction table type column',
          translationKey('Table.Type', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'status',
        label: tPendingTranslation(
          'Status',
          'Wallet transaction table status column',
          translationKey('Table.Status', TranslationNamespace.Wallet),
        ),
        align: 'start' as const,
      },
      {
        key: 'amount',
        label: tPendingTranslation(
          'Amount',
          'Wallet transaction table amount column',
          translationKey('Table.Amount', TranslationNamespace.Wallet),
        ),
        align: 'end' as const,
      },
    ],
    [tPendingTranslation],
  );
  // Banking can report several settled balance changes under one transaction ID.
  const rowKeys = useMemo(() => {
    const occurrences = new Map<string, number>();
    return transactions.map(({ id }) => {
      const occurrence = occurrences.get(id) ?? 0;
      occurrences.set(id, occurrence + 1);
      return occurrence === 0 ? id : `${id}:${occurrence}`;
    });
  }, [transactions]);
  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = rangeStart + transactions.length - 1;
  const knownTotal = getPaginationTotal({ rangeEnd, pageSize, hasNextPage, totalCount });
  const lastKnownPage = page + (hasNextPage ? 1 : 0);

  return (
    <div
      className='width-full clip stroke-standard stroke-default radius-medium'
      aria-busy={isLoading}>
      {isLoading && (
        <VisuallyHidden role='status'>
          {tPendingTranslation(
            'Loading wallet transactions',
            'Wallet transaction search loading label',
            translationKey('Loading.Transactions', TranslationNamespace.Wallet),
          )}
        </VisuallyHidden>
      )}
      <div className='scroll-x [&>div]:bg-none'>
        <Table size='Medium' variant='Divided' className='min-width-[800px] [table-layout:fixed]'>
          <colgroup>
            <col className='width-[200px]' />
            <col />
            <col />
            <col className='width-[145px]' />
            <col className='width-[145px]' />
          </colgroup>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHeaderCell key={column.key} align={column.align} className={HeaderCellClass}>
                  <span className='text-label-medium content-emphasis'>{column.label}</span>
                </TableHeaderCell>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className='[&>tr>td]:!height-2000'>
            {isLoading && <TransactionTableSkeletonRows pageSize={pageSize} variant='wallet' />}
            {!isLoading &&
              transactions.map((transaction, index) => {
                const linkedTarget = onLinkedTransactionClick
                  ? getLinkedWithdrawalTarget(
                      transaction,
                      activeLocale,
                      returnedOnDateLabel,
                      viewOriginalTransferLabel,
                    )
                  : undefined;
                return (
                  <TableRow
                    key={rowKeys[index]}
                    isInteractive={onTransactionClick !== undefined}
                    isHoverable={onTransactionClick !== undefined}
                    role={onTransactionClick ? 'button' : undefined}
                    tabIndex={onTransactionClick ? 0 : undefined}
                    aria-label={
                      onTransactionClick
                        ? tPendingTranslation(
                            'View {type} transaction {transactionId}',
                            'Accessible wallet transaction row action; {type} is the row type, such as Withdrawal or Withdrawal - Fee, which tells apart rows that share a transaction ID',
                            translationKey(
                              'Aria.ViewTypedTransaction',
                              TranslationNamespace.Wallet,
                            ),
                            {
                              type: transactionTypeLabel(transaction),
                              transactionId: transaction.id,
                            },
                          )
                        : undefined
                    }
                    className={onTransactionClick ? 'cursor-pointer' : undefined}
                    onClick={onTransactionClick ? () => onTransactionClick(transaction) : undefined}
                    onKeyDown={
                      onTransactionClick
                        ? (event) => handleRowKeyDown(event, () => onTransactionClick(transaction))
                        : undefined
                    }>
                    <TableCell className={BodyCellClass}>
                      <span className='flex flex-col text-body-medium content-default'>
                        <span>{formatDate(transaction.issuedAt, activeLocale)}</span>
                        <span>{formatTime(transaction.issuedAt, activeLocale)}</span>
                      </span>
                    </TableCell>
                    <TableCell className={BodyCellClass}>
                      <span className='flex min-width-0 items-center gap-small'>
                        <SourceThumbnail
                          source={transaction.source}
                          src={getTransactionThumbnailUrl(
                            thumbnailUrls,
                            getSourceThumbnailTarget(transaction.source),
                          )}
                          alt={tPendingTranslation(
                            '{name} avatar',
                            'Accessible source avatar in a wallet transaction row; {name} is the source name',
                            translationKey('Aria.WalletSourceAvatar', TranslationNamespace.Wallet),
                            { name: sourceLabel(transaction.source) },
                          )}
                        />
                        <SourceName source={transaction.source} />
                      </span>
                    </TableCell>
                    <TableCell className={BodyCellClass}>
                      <span className='flex min-width-0 flex-col'>
                        <span className='text-body-medium content-default'>
                          {transactionTypeLabel(transaction)}
                        </span>
                        {linkedTarget && onLinkedTransactionClick && (
                          <Link
                            as='button'
                            type='button'
                            variant='Inline'
                            color='Standard'
                            underline='always'
                            onKeyDown={(event) => event.stopPropagation()}
                            onClick={(event) => {
                              event.stopPropagation();
                              onLinkedTransactionClick(transaction, linkedTarget.id);
                            }}
                            className={InlineTypeLinkClass}>
                            {linkedTarget.label}
                          </Link>
                        )}
                        {(transaction.relatedVirtualTransactionCount ?? 0) > 0 &&
                          (getRelatedVirtualHref ? (
                            <Link
                              asChild
                              variant='Inline'
                              color='Standard'
                              underline='always'
                              className={InlineTypeLinkClass}>
                              <NextLink
                                href={getRelatedVirtualHref(transaction)}
                                onClick={(event) => event.stopPropagation()}
                                onKeyDown={(event) => event.stopPropagation()}>
                                {relatedRobuxLabel(transaction.relatedVirtualTransactionCount ?? 0)}
                              </NextLink>
                            </Link>
                          ) : (
                            <Link
                              as='button'
                              type='button'
                              variant='Inline'
                              color='Standard'
                              underline='always'
                              onKeyDown={(event) => event.stopPropagation()}
                              onClick={(event) => {
                                event.stopPropagation();
                                onRelatedVirtualClick?.(transaction);
                              }}
                              className={InlineTypeLinkClass}>
                              {relatedRobuxLabel(transaction.relatedVirtualTransactionCount ?? 0)}
                            </Link>
                          ))}
                      </span>
                    </TableCell>
                    <TableCell className='!padding-y-[var(--size-250)] !padding-x-[var(--size-500)]'>
                      <StatusBadge
                        label={statusLabel(transaction.status)}
                        variant={StatusVariants[transaction.status]}
                        size='Small'
                        shape='Utility'
                      />
                    </TableCell>
                    <TableCell align='end' className={BodyCellClass}>
                      <span className='text-body-medium content-default text-no-wrap'>
                        {formatFixedPointCurrency(transaction.amount, activeLocale)}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      </div>
      {footer ? (
        <div className='[display:contents]'>{footer}</div>
      ) : (
        <div className='flex items-center justify-end gap-large stroke-default padding-x-large padding-y-large [border-top-style:solid] [border-top-width:1px]'>
          <div className='flex items-center gap-small'>
            <span className='text-label-medium content-emphasis'>
              {tPendingTranslation(
                'Show up to',
                'Label before the number of transactions shown per page',
                translationKey('Pagination.ShowUpTo', TranslationNamespace.Wallet),
              )}
            </span>
            <Popover open={pageSizeOpen} onOpenChange={setPageSizeOpen}>
              <PopoverTrigger asChild>
                <button
                  type='button'
                  aria-label={tPendingTranslation(
                    'Rows per page: {pageSize}',
                    'Accessible wallet table rows per page label',
                    translationKey('Pagination.RowsPerPage', TranslationNamespace.Wallet),
                    { pageSize: formatWholeNumber(pageSize, activeLocale) },
                  )}
                  className='flex height-800 width-[63px] cursor-pointer items-center justify-between bg-action-standard padding-x-medium stroke-none radius-circle focus-visible:outline-focus'>
                  <span className='text-label-medium content-emphasis'>{pageSize}</span>
                  <Icon
                    name='icon-regular-chevron-small-down'
                    size='Large'
                    className='content-emphasis'
                    aria-hidden='true'
                  />
                </button>
              </PopoverTrigger>
              <PopoverContent
                side='bottom'
                align='start'
                sideOffset={4}
                ariaLabel={tPendingTranslation(
                  'Page size options',
                  'Accessible label for wallet transaction page sizes',
                  translationKey('Pagination.PageSizeOptions', TranslationNamespace.Wallet),
                )}>
                <Menu size='Small'>
                  <MenuSection>
                    {PageSizes.map((size) => (
                      <MenuItem
                        key={size}
                        value={String(size)}
                        title={String(size)}
                        onSelect={() => {
                          onPageSizeChange?.(size);
                          setPageSizeOpen(false);
                        }}
                      />
                    ))}
                  </MenuSection>
                </Menu>
              </PopoverContent>
            </Popover>
          </div>
          {isLoading ? (
            <PaginationRangeSkeleton />
          ) : (
            <span className='text-body-medium content-default'>
              {tPendingTranslation(
                '{rangeStart}-{rangeEnd} of {total}',
                'Wallet transaction pagination range',
                translationKey('Pagination.Range', TranslationNamespace.Wallet),
                {
                  rangeStart: formatWholeNumber(rangeStart, activeLocale),
                  rangeEnd: formatWholeNumber(rangeEnd, activeLocale),
                  total: formatWholeNumber(knownTotal, activeLocale),
                },
              )}
            </span>
          )}
          <div className='flex items-center gap-medium'>
            <IconButton
              variant='Utility'
              size='XSmall'
              icon='icon-regular-chevron-large-left-to-line'
              ariaLabel={tPendingTranslation(
                'First page',
                'Wallet transaction first page action',
                translationKey('Pagination.First', TranslationNamespace.Wallet),
              )}
              isDisabled={isLoading || page <= 1}
              onClick={() => onPageChange?.(1)}
            />
            <IconButton
              variant='Utility'
              size='XSmall'
              icon='icon-regular-chevron-large-left'
              ariaLabel={tPendingTranslation(
                'Previous page',
                'Wallet table previous page action',
                translationKey('Pagination.Previous', TranslationNamespace.Wallet),
              )}
              isDisabled={isLoading || page <= 1}
              onClick={() => onPageChange?.(page - 1)}
            />
            <IconButton
              variant='Utility'
              size='XSmall'
              icon='icon-regular-chevron-large-right'
              ariaLabel={tPendingTranslation(
                'Next page',
                'Wallet table next page action',
                translationKey('Pagination.Next', TranslationNamespace.Wallet),
              )}
              isDisabled={isLoading || !hasNextPage}
              onClick={() => onPageChange?.(page + 1)}
            />
            <IconButton
              variant='Utility'
              size='XSmall'
              icon='icon-regular-chevron-large-right-to-line'
              ariaLabel={tPendingTranslation(
                'Last page',
                'Wallet transaction last known page action',
                translationKey('Pagination.Last', TranslationNamespace.Wallet),
              )}
              isDisabled={isLoading || !hasNextPage}
              onClick={() => onPageChange?.(lastKnownPage)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default WalletTransactionsTable;
